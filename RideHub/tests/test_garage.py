from datetime import date, timedelta


def _bike(client, account, **extra):
    body = {"make": "Kawasaki", "model": "Vulcan 900", "year": 2012, **extra}
    r = client.post("/api/motorcycles", headers=account.headers, json=body)
    assert r.status_code == 201, r.text
    return r.json()


def test_rider_profile(client, rider):
    r = client.put("/api/riders/me", headers=rider.headers,
                   json={"bio": "Sunday rider", "location": "Tsavkisi"})
    assert r.status_code == 200
    assert r.json()["bio"] == "Sunday rider"

    # null clears optional fields; required ones can't be null
    assert client.put("/api/riders/me", headers=rider.headers,
                      json={"bio": None}).json()["bio"] is None
    assert client.put("/api/riders/me", headers=rider.headers,
                      json={"display_name": None}).status_code == 422
    assert client.put("/api/riders/me", headers=rider.headers, json={}).status_code == 422
    assert client.put("/api/riders/me", headers=rider.headers,
                      json={"unknown": 1}).status_code == 422

    profile_id = client.get("/api/riders/me", headers=rider.headers).json()["id"]
    assert client.get(f"/api/riders/{profile_id}").json()["location"] == "Tsavkisi"


def test_motorcycle_crud_and_ownership(client, rider, rider2):
    bike = _bike(client, rider, mileage=15000)
    assert bike["mileage"] == 15000
    assert _bike(client, rider)["mileage"] == 0

    assert len(client.get("/api/motorcycles", headers=rider.headers).json()) == 2
    assert client.get(f"/api/motorcycles/{bike['id']}", headers=rider2.headers).status_code == 403
    assert client.get("/api/motorcycles/999", headers=rider.headers).status_code == 404

    r = client.put(f"/api/motorcycles/{bike['id']}", headers=rider.headers, json={"mileage": 16000})
    assert r.json()["mileage"] == 16000
    assert client.put(f"/api/motorcycles/{bike['id']}", headers=rider.headers,
                      json={"year": 1800}).status_code == 422

    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider2.headers).status_code == 403
    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider.headers).json() == {"success": True}
    assert client.get(f"/api/motorcycles/{bike['id']}", headers=rider.headers).status_code == 404


def test_maintenance_records(client, rider, rider2):
    bike = _bike(client, rider)
    url = f"/api/motorcycles/{bike['id']}/maintenance"

    tomorrow = (date.today() + timedelta(days=2)).isoformat()
    assert client.post(url, headers=rider.headers,
                       json={"service_type": "Oil", "service_date": tomorrow}).status_code == 400

    r = client.post(url, headers=rider.headers, json={
        "service_type": "Oil change", "service_date": "2026-09-01",
        "mileage": 12000, "cost": "45.50"})
    assert r.status_code == 201
    record = r.json()
    assert record["cost"] == 45.5 and record["appointment_id"] is None

    assert client.get(url, headers=rider2.headers).status_code == 403
    assert len(client.get(url, headers=rider.headers).json()) == 1

    rid = record["id"]
    assert client.put(f"/api/maintenance/{rid}", headers=rider.headers,
                      json={"notes": "synthetic"}).json()["notes"] == "synthetic"
    assert client.get(f"/api/maintenance/{rid}", headers=rider2.headers).status_code == 403
    assert client.delete(f"/api/maintenance/{rid}", headers=rider.headers).status_code == 200
    assert client.get(f"/api/maintenance/{rid}", headers=rider.headers).status_code == 404


def test_reminders(client, rider, rider2):
    bike = _bike(client, rider)

    # needs due_date or due_mileage
    assert client.post("/api/reminders", headers=rider.headers,
                       json={"motorcycle_id": bike["id"], "title": "Chain"}).status_code == 422
    assert client.post("/api/reminders", headers=rider2.headers,
                       json={"motorcycle_id": bike["id"], "title": "x", "due_mileage": 1}
                       ).status_code == 403
    assert client.post("/api/reminders", headers=rider.headers,
                       json={"motorcycle_id": 999, "title": "x", "due_mileage": 1}
                       ).status_code == 404

    r = client.post("/api/reminders", headers=rider.headers,
                    json={"motorcycle_id": bike["id"], "title": "Oil", "due_mileage": 20000})
    assert r.status_code == 201
    reminder = r.json()
    assert reminder["completed"] is False

    # can't remove the only due target
    assert client.put(f"/api/reminders/{reminder['id']}", headers=rider.headers,
                      json={"due_mileage": None}).status_code == 422
    assert client.put(f"/api/reminders/{reminder['id']}", headers=rider.headers,
                      json={"completed": True}).json()["completed"] is True

    assert len(client.get(f"/api/reminders?motorcycle_id={bike['id']}", headers=rider.headers).json()) == 1
    assert client.get("/api/reminders", headers=rider2.headers).json() == []
    assert client.delete(f"/api/reminders/{reminder['id']}", headers=rider2.headers).status_code == 403
    assert client.delete(f"/api/reminders/{reminder['id']}", headers=rider.headers).status_code == 200


def test_ride_logs(client, rider, rider2):
    bike = _bike(client, rider)
    other_bike = _bike(client, rider2)

    future = (date.today() + timedelta(days=3)).isoformat()
    base = {"motorcycle_id": bike["id"], "title": "Kakheti loop", "ride_date": "2026-10-01",
            "distance": "212.5"}

    assert client.post("/api/ride-logs", headers=rider.headers,
                       json={**base, "ride_date": future}).status_code == 400
    assert client.post("/api/ride-logs", headers=rider.headers,
                       json={**base, "motorcycle_id": other_bike["id"]}).status_code == 403

    for _ in range(3):
        assert client.post("/api/ride-logs", headers=rider.headers, json=base).status_code == 201

    r = client.get("/api/ride-logs?limit=2", headers=rider.headers)
    assert r.headers["x-total-count"] == "3"
    assert len(r.json()) == 2
    assert r.json()[0]["distance"] == 212.5

    log_id = r.json()[0]["id"]
    assert client.get(f"/api/ride-logs/{log_id}", headers=rider2.headers).status_code == 403
    assert client.put(f"/api/ride-logs/{log_id}", headers=rider.headers,
                      json={"motorcycle_id": other_bike["id"]}).status_code == 403
    assert client.put(f"/api/ride-logs/{log_id}", headers=rider.headers,
                      json={"distance": 10}).json()["distance"] == 10
    assert client.get(f"/api/ride-logs?motorcycle_id={other_bike['id']}",
                      headers=rider.headers).json() == []

    # deleting the bike removes its logs too
    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider.headers).status_code == 200
    assert client.get("/api/ride-logs", headers=rider.headers).headers["x-total-count"] == "0"
