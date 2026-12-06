"""Booking emails: shop hears about new requests, rider hears the shop's answer."""

import importlib.util
from pathlib import Path

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core import email as email_module
from app.core.settings import settings
from app.models.motorcycle import Motorcycle
from app.models.profile import RiderProfile
from app.models.user import User
from app.seed import PASSWORD, UGUR_EMAIL, seed
from conftest import future


class FakeSMTP:
    """Stands in for smtplib.SMTP and keeps every message it is given."""

    sent = []
    fail = False

    def __init__(self, host, port, timeout=None):
        if FakeSMTP.fail:
            raise ConnectionRefusedError("mail server down")
        self.host, self.port = host, port

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def starttls(self, context=None):
        pass

    def login(self, username, password):
        pass

    def send_message(self, message):
        FakeSMTP.sent.append(message)


@pytest.fixture()
def outbox(monkeypatch):
    FakeSMTP.sent = []
    FakeSMTP.fail = False
    monkeypatch.setattr(email_module.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(settings, "email_enabled", True)
    monkeypatch.setattr(settings, "smtp_security", "none")
    return FakeSMTP.sent


def _book(client, shop, rider, hours=48):
    service = client.post("/api/shops/me/services", headers=shop.headers, json={
        "name": "Oil change", "price": "60.00", "pricing_type": "fixed"}).json()
    slot = client.put("/api/shops/me/availability", headers=shop.headers, json=[
        {"start_time": future(hours), "end_time": future(hours + 1)}]).json()[0]
    bike = client.post("/api/motorcycles", headers=rider.headers, json={
        "make": "Honda", "model": "CB500", "year": 2020, "mileage": 10000}).json()
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]
    r = client.post("/api/appointments", headers=rider.headers, json={
        "shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
        "availability_id": slot["id"], "notes": "Strange noise"})
    assert r.status_code == 201, r.text
    return r.json()


def test_booking_emails_the_shop(client, shop, rider, outbox):
    appt = _book(client, shop, rider)

    assert len(outbox) == 1
    mail = outbox[0]
    assert mail["To"] == shop.email
    assert mail["Reply-To"] == rider.email
    assert mail["Subject"].startswith("New booking request: Oil change")
    body = mail.get_content()
    assert appt["rider"]["display_name"] in body
    assert "2020 Honda CB500" in body and "Strange noise" in body and "$60.00" in body
    assert "/workshop/bookings" in body


@pytest.mark.parametrize("status, subject", [
    ("confirmed", "Confirmed: Oil change"),
    ("declined", "Declined: Oil change"),
])
def test_shop_response_emails_the_rider(client, shop, rider, outbox, status, subject):
    appt = _book(client, shop, rider)
    outbox.clear()

    r = client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers,
                   json={"status": status})
    assert r.status_code == 200, r.text

    assert len(outbox) == 1
    mail = outbox[0]
    assert mail["To"] == rider.email
    assert mail["Reply-To"] == shop.email
    assert mail["Subject"].startswith(subject)
    assert "/rider/appointments" in mail.get_content()


def test_completed_job_emails_the_rider(client, shop, rider, outbox):
    appt = _book(client, shop, rider)
    client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers,
               json={"status": "confirmed"})
    outbox.clear()

    r = client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers, json={
        "status": "completed", "final_cost": "75.50", "final_mileage": 10250,
        "completion_notes": "Oil and filter done."})
    assert r.status_code == 200, r.text

    assert len(outbox) == 1
    body = outbox[0].get_content()
    assert outbox[0]["Subject"] == "Your Honda CB500 is ready"
    assert "$75.50" in body and "10,250 km" in body and "Oil and filter done." in body


def test_no_email_for_rejected_requests_or_cancellations(client, shop, shop2, rider, outbox):
    appt = _book(client, shop, rider)
    outbox.clear()

    # another shop can't touch it -> no email
    assert client.put(f"/api/appointments/{appt['id']}/status", headers=shop2.headers,
                      json={"status": "confirmed"}).status_code == 403
    # rider cancels -> not a shop response, no email
    assert client.delete(f"/api/appointments/{appt['id']}", headers=rider.headers).status_code == 200
    assert outbox == []


def test_booking_still_works_when_the_mail_server_is_down(client, shop, rider, outbox):
    FakeSMTP.fail = True
    appt = _book(client, shop, rider)
    assert appt["status"] == "pending"
    assert outbox == []


def test_emails_are_only_logged_when_disabled(client, shop, rider, outbox, monkeypatch):
    monkeypatch.setattr(settings, "email_enabled", False)
    _book(client, shop, rider)
    assert outbox == []


def test_times_are_shown_in_the_configured_time_zone(client, shop, rider, outbox):
    appt = _book(client, shop, rider)
    body = outbox[0].get_content()
    assert "(Asia/Tbilisi)" in body
    utc_hour = int(appt["time"][:2])
    assert f"at {(utc_hour + 4) % 24:02d}:00" in body  # Tbilisi is UTC+4


# ---------- ugur test account ----------

def test_ugur_can_log_in_and_book(client, engine):
    with Session(engine) as db:
        seed(db)

    r = client.post("/api/auth/login", json={"email": UGUR_EMAIL, "password": PASSWORD})
    assert r.status_code == 200, r.text
    ugur = {"Authorization": f"Bearer {r.json()['access_token']}"}

    bikes = client.get("/api/motorcycles", headers=ugur).json()
    assert [b["model"] for b in bikes] == ["Tenere 700"]
    assert client.get("/api/appointments/me", headers=ugur).json() == []

    shop = client.get("/api/shops?limit=1").json()[0]
    service = client.get(f"/api/shops/{shop['id']}/services").json()[0]
    slot = client.get(f"/api/shops/{shop['id']}/availability").json()[0]
    r = client.post("/api/appointments", headers=ugur, json={
        "shop_id": shop["id"], "motorcycle_id": bikes[0]["id"],
        "service_id": service["id"], "availability_id": slot["id"]})
    assert r.status_code == 201, r.text


def _ugur_migration():
    path = next(Path("alembic/versions").glob("*_add_ugur_test_account.py"))
    spec = importlib.util.spec_from_file_location("ugur_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    return migration


def test_ugur_migration_adds_him_to_old_demo_databases_only(engine):
    migration = _ugur_migration()

    # empty / real database: nothing added
    with engine.begin() as connection:
        assert migration.add_ugur_if_demo(connection) is False

    # demo database seeded before Ugur existed
    with Session(engine) as db:
        seed(db)
        user = db.scalar(select(User).where(User.email == UGUR_EMAIL))
        profile = db.scalar(select(RiderProfile).where(RiderProfile.user_id == user.id))
        db.execute(delete(Motorcycle).where(Motorcycle.rider_id == profile.id))
        db.delete(profile)
        db.flush()
        db.delete(user)
        db.commit()

    with engine.begin() as connection:
        assert migration.add_ugur_if_demo(connection) is True
    with engine.begin() as connection:
        assert migration.add_ugur_if_demo(connection) is False  # second run is a no-op
    with Session(engine) as db:
        assert db.scalar(select(func.count(User.id)).where(User.email == UGUR_EMAIL)) == 1
