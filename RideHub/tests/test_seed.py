from sqlalchemy.orm import Session

from app.seed import PASSWORD, reset, seed


def _login(client, email):
    r = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_seed_data_works_through_the_api(client, engine):
    with Session(engine) as db:
        counts = seed(db)
    assert counts["users"] == 8 and counts["appointments"] == 14

    giorgi = _login(client, "giorgi@ridehub.test")
    garage = _login(client, "garage@ridehub.test")

    assert client.get("/api/shops").headers["x-total-count"] == "3"
    shop = client.get("/api/shops/me", headers=garage).json()
    assert shop["review_count"] >= 3 and shop["average_rating"] > 4
    assert len(client.get(f"/api/shops/{shop['id']}/availability").json()) > 10
    assert len(client.get(f"/api/shops/{shop['id']}/mechanics").json()) == 3

    mine = client.get("/api/appointments/me", headers=giorgi).json()
    assert {a["status"] for a in mine} == {"completed", "confirmed"}
    pending = client.get("/api/appointments/me?status=pending", headers=garage).json()
    assert len(pending) == 2

    # the shop can act on a seeded request
    r = client.put(f"/api/appointments/{pending[0]['id']}/status", headers=garage,
                   json={"status": "confirmed"})
    assert r.status_code == 200

    bikes = client.get("/api/motorcycles", headers=giorgi).json()
    vulcan = next(b for b in bikes if b["model"] == "Vulcan 900")
    history = client.get(f"/api/motorcycles/{vulcan['id']}/maintenance", headers=giorgi).json()
    assert any(r["appointment_id"] for r in history) and len(history) >= 4
    assert client.get("/api/ride-logs", headers=giorgi).headers["x-total-count"] == "3"
    assert len(client.get("/api/reminders", headers=giorgi).json()) == 3

    assert client.get("/api/rides").headers["x-total-count"] == "4"  # upcoming only
    assert client.get("/api/groups").headers["x-total-count"] == "3"
    assert client.get("/api/posts").headers["x-total-count"] == "8"
    assert client.get("/api/marketplace").headers["x-total-count"] == "8"
    assert len(client.get("/api/marketplace?seller=me", headers=giorgi).json()) == 2
    assert client.get("/api/messages", headers=giorgi).headers["x-total-count"] == "4"

    # reset wipes everything and seeding again works
    with Session(engine) as db:
        reset(db)
        assert seed(db)["users"] == 8


def test_seed_migration_runs_inside_the_migration_transaction(engine):
    """alembic runs upgrade() in one transaction; the seed must join it."""
    import importlib.util
    from pathlib import Path
    from sqlalchemy import func, select
    from app.models.user import User

    path = next(Path("alembic/versions").glob("*_seed_demo_data.py"))
    spec = importlib.util.spec_from_file_location("seed_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    # rolled back with the outer transaction -> nothing left behind
    with engine.connect() as connection:
        transaction = connection.begin()
        assert migration.seed_if_empty(connection) is True
        transaction.rollback()
    with Session(engine) as db:
        assert db.scalar(select(func.count(User.id))) == 0

    # committed by the outer transaction -> data is there; second run is a no-op
    with engine.begin() as connection:
        assert migration.seed_if_empty(connection) is True
    with engine.begin() as connection:
        assert migration.seed_if_empty(connection) is False
    with Session(engine) as db:
        assert db.scalar(select(func.count(User.id))) == 8
