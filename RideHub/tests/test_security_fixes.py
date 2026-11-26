"""Regression tests for three reported issues.

1. Predictable JWT key: no signing key may be embedded in the source.
2. Deleting a rider (or bike) left its booked slots marked unavailable.
3. Two requests completing the same appointment created two maintenance records.
"""

import os

import jwt
import pytest
from datetime import datetime, timedelta, timezone
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import settings as settings_module
from app.models.maintenance import MaintenanceRecord
from app.models.mechanic import MechanicShop
from app.schemas.appointment import AppointmentStatusUpdate
from app.services import appointment as appointment_service
from conftest import Account, future


# ---------------------------------------------------------------- 1. JWT key

def test_no_signing_key_in_source():
    source = open(settings_module.__file__, encoding="utf-8").read()
    assert "DEV_JWT_KEY" not in source
    assert not hasattr(settings_module, "DEV_JWT_KEY")


def test_generated_key_is_random_and_persisted(tmp_path):
    path = tmp_path / ".jwt_secret"
    first = settings_module.load_or_create_secret(path)
    assert len(first) >= 64 and path.exists()
    assert settings_module.load_or_create_secret(path) == first  # stable across restarts

    other = settings_module.load_or_create_secret(tmp_path / "other")
    assert other != first  # every machine gets its own key


def test_unset_or_blank_key_uses_generated_file(tmp_path, monkeypatch):
    monkeypatch.setattr(settings_module, "JWT_SECRET_FILE", tmp_path / ".jwt_secret")
    for value in (None, ""):
        if value is None:
            monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
        else:
            monkeypatch.setenv("JWT_SECRET_KEY", value)
        s = settings_module.Settings(_env_file=None)
        assert s.jwt_secret_key.get_secret_value() == (tmp_path / ".jwt_secret").read_text().strip()


def test_short_key_refuses_to_start(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "too-short")
    with pytest.raises(ValueError):
        settings_module.Settings(_env_file=None)


def test_token_signed_with_any_other_key_is_rejected(client, rider):
    forged = jwt.encode(
        {"sub": str(rider.id), "role": "rider", "jti": "x",
         "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        "dev-only-change-me-in-env-0123456789abcdef0123456789abcdef",  # the old embedded key
        algorithm="HS256",
    )
    r = client.get("/api/users/me", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


# ---------------------------------------------------------------- shared setup

def _booking(client):
    shop = Account(client, "shop")
    rider = Account(client, "rider")
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]
    service = client.post("/api/shops/me/services", headers=shop.headers,
                          json={"name": "Oil", "pricing_type": "fixed"}).json()
    slot = client.put("/api/shops/me/availability", headers=shop.headers,
                      json=[{"start_time": future(30), "end_time": future(31)}]).json()[0]
    bike = client.post("/api/motorcycles", headers=rider.headers,
                       json={"make": "Honda", "model": "CB500", "year": 2020}).json()
    r = client.post("/api/appointments", headers=rider.headers, json={
        "shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
        "availability_id": slot["id"]})
    assert r.status_code == 201, r.text
    return shop, rider, shop_id, bike, slot, r.json()


# ---------------------------------------------------------------- 2. slots

def test_deleting_rider_reopens_their_booked_slots(client):
    shop, rider, shop_id, bike, slot, appt = _booking(client)
    client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers,
               json={"status": "confirmed"})
    assert client.get(f"/api/shops/{shop_id}/availability").json() == []

    assert client.delete("/api/users/me", headers=rider.headers).status_code == 200

    open_slots = client.get(f"/api/shops/{shop_id}/availability").json()
    assert [s["id"] for s in open_slots] == [slot["id"]]
    assert open_slots[0]["is_available"] is True


def test_deleting_bike_reopens_future_slot_of_a_completed_job(client):
    shop, rider, shop_id, bike, slot, appt = _booking(client)
    url = f"/api/appointments/{appt['id']}/status"
    client.put(url, headers=shop.headers, json={"status": "confirmed"})
    client.put(url, headers=shop.headers, json={"status": "completed"})  # finished early

    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider.headers).status_code == 200
    assert [s["id"] for s in client.get(f"/api/shops/{shop_id}/availability").json()] == [slot["id"]]


# ---------------------------------------------------------------- 3. race

def test_concurrent_completion_creates_one_record(client, engine):
    shop, rider, shop_id, bike, slot, appt = _booking(client)
    url = f"/api/appointments/{appt['id']}/status"
    client.put(url, headers=shop.headers, json={"status": "confirmed"})

    # Request A loads the confirmed appointment...
    a = Session(engine, autoflush=False, expire_on_commit=False)
    a_shop = a.get(MechanicShop, shop_id)
    from app.models.appointment import Appointment
    stale = a.get(Appointment, appt["id"])  # held, like a live request holds it
    assert stale.status == "confirmed"
    a.commit()  # ends A's read transaction; A keeps its (now stale) objects

    # ...request B completes it in the meantime...
    assert client.put(url, headers=shop.headers, json={"status": "completed"}).status_code == 200

    # ...then A tries to complete the copy it loaded earlier.
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as caught:
        appointment_service.update_status(
            a, a_shop, appt["id"], AppointmentStatusUpdate(status="completed"))
    assert caught.value.status_code == 409
    a.close()

    with Session(engine) as db:
        count = db.scalar(select(func.count(MaintenanceRecord.id)).where(
            MaintenanceRecord.appointment_id == appt["id"]))
    assert count == 1


def test_database_rejects_second_record_for_one_appointment(client, engine):
    shop, rider, shop_id, bike, slot, appt = _booking(client)
    url = f"/api/appointments/{appt['id']}/status"
    client.put(url, headers=shop.headers, json={"status": "confirmed"})
    client.put(url, headers=shop.headers, json={"status": "completed"})

    from sqlalchemy.exc import IntegrityError
    from datetime import date
    with Session(engine) as db:
        db.add(MaintenanceRecord(motorcycle_id=bike["id"], appointment_id=appt["id"],
                                 service_type="dup", service_date=date.today()))
        with pytest.raises(IntegrityError):
            db.commit()
