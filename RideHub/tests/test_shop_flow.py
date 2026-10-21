from conftest import future


def _setup_shop(client, shop):
    mech = client.post("/api/shops/me/mechanics", headers=shop.headers,
                       json={"display_name": "Gio", "years_experience": 8}).json()
    service = client.post("/api/shops/me/services", headers=shop.headers, json={
        "name": "Oil change", "price": "60.00", "pricing_type": "fixed"}).json()
    slots = client.put("/api/shops/me/availability", headers=shop.headers, json=[
        {"start_time": future(48), "end_time": future(49)},
        {"start_time": future(50), "end_time": future(51)},
    ])
    assert slots.status_code == 200, slots.text
    return mech, service, slots.json()


def _bike(client, rider):
    return client.post("/api/motorcycles", headers=rider.headers, json={
        "make": "Honda", "model": "CB500", "year": 2020, "mileage": 10000}).json()


def test_shop_profile_and_staff(client, shop, shop2, rider):
    r = client.put("/api/shops/me", headers=shop.headers, json={
        "phone": "+995 555 000", "business_hours": "Mon-Fri 09:00-18:00",
        "supported_brands": "Honda, Kawasaki"})
    assert r.status_code == 200
    assert r.json()["supported_brands"] == "Honda, Kawasaki"
    assert client.put("/api/shops/me", headers=shop.headers, json={"is_verified": True}).status_code == 422

    mech, service, slots = _setup_shop(client, shop)
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]

    assert [m["display_name"] for m in client.get(f"/api/shops/{shop_id}/mechanics").json()] == ["Gio"]
    assert client.put(f"/api/shops/me/mechanics/{mech['id']}", headers=shop2.headers,
                      json={"bio": "x"}).status_code == 404
    assert client.put(f"/api/shops/me/mechanics/{mech['id']}", headers=shop.headers,
                      json={"bio": "Engines"}).json()["bio"] == "Engines"
    assert client.post("/api/shops/me/mechanics", headers=rider.headers,
                       json={"display_name": "x"}).status_code == 403

    assert client.get(f"/api/shops/{shop_id}/services").json()[0]["price"] == 60.0
    assert len(client.get(f"/api/shops/{shop_id}/availability").json()) == 2

    assert client.get("/api/shops?service=oil").headers["x-total-count"] == "1"
    assert client.get("/api/shops/2147483648").status_code == 422  # beyond SQL Server INT


def test_availability_validation(client, shop):
    bad = [{"start_time": future(10), "end_time": future(9)}]
    assert client.put("/api/shops/me/availability", headers=shop.headers, json=bad).status_code == 400
    past = [{"start_time": "2020-01-01T10:00:00Z", "end_time": "2020-01-01T11:00:00Z"}]
    assert client.put("/api/shops/me/availability", headers=shop.headers, json=past).status_code == 400
    overlap = [{"start_time": future(10), "end_time": future(12)},
               {"start_time": future(11), "end_time": future(13)}]
    assert client.put("/api/shops/me/availability", headers=shop.headers, json=overlap).status_code == 400
    assert client.put("/api/shops/me/availability", headers=shop.headers, json=[]).json() == []


def test_booking_flow_end_to_end(client, shop, shop2, rider, rider2):
    mech, service, slots = _setup_shop(client, shop)
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]
    bike = _bike(client, rider)
    slot = slots[0]

    body = {"shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
            "availability_id": slot["id"], "notes": "Strange noise"}

    assert client.post("/api/appointments", headers=shop.headers, json=body).status_code == 403
    assert client.post("/api/appointments", headers=rider2.headers, json=body).status_code == 403

    r = client.post("/api/appointments", headers=rider.headers, json=body)
    assert r.status_code == 201, r.text
    appt = r.json()
    assert appt["status"] == "pending"
    assert appt["shop"]["business_name"].startswith("Shop")
    assert appt["motorcycle"]["model"] == "CB500"
    assert appt["service"]["name"] == "Oil change"
    assert appt["mechanic"] is None
    assert appt["time"] == slot["start_time"][11:19]

    # slot is taken now
    assert client.post("/api/appointments", headers=rider.headers, json=body).status_code == 409
    assert len(client.get(f"/api/shops/{shop_id}/availability").json()) == 1

    # wrong shop's service -> 400
    other_service = client.post("/api/shops/me/services", headers=shop2.headers,
                                json={"name": "Tyres", "pricing_type": "hourly"}).json()
    assert client.post("/api/appointments", headers=rider.headers, json={
        **body, "service_id": other_service["id"], "availability_id": slots[1]["id"]}).status_code == 400

    aid = appt["id"]
    assert client.get(f"/api/appointments/{aid}", headers=rider2.headers).status_code == 403
    assert client.get(f"/api/appointments/{aid}", headers=shop2.headers).status_code == 403
    assert client.get(f"/api/appointments/{aid}", headers=shop.headers).status_code == 200

    status_url = f"/api/appointments/{aid}/status"
    assert client.put(status_url, headers=rider.headers, json={"status": "confirmed"}).status_code == 403
    assert client.put(status_url, headers=shop2.headers, json={"status": "confirmed"}).status_code == 403
    assert client.put(status_url, headers=shop.headers, json={"status": "completed"}).status_code == 409
    assert client.put(status_url, headers=shop.headers, json={"status": "cancelled"}).status_code == 422
    assert client.put(status_url, headers=shop.headers,
                      json={"status": "confirmed", "final_cost": 10}).status_code == 400

    r = client.put(status_url, headers=shop.headers, json={"status": "confirmed", "mechanic_id": mech["id"]})
    assert r.status_code == 200
    assert r.json()["mechanic"]["display_name"] == "Gio"

    # pending review before completion -> 400
    assert client.post(f"/api/shops/{shop_id}/reviews", headers=rider.headers,
                       json={"appointment_id": aid, "rating": 5}).status_code == 400

    r = client.put(status_url, headers=shop.headers, json={
        "status": "completed", "final_mileage": 10450, "final_cost": "75.00",
        "completion_notes": "Changed oil and filter"})
    assert r.status_code == 200
    assert r.json()["final_cost"] == 75.0

    # completion created a maintenance record and bumped the mileage
    records = client.get(f"/api/motorcycles/{bike['id']}/maintenance", headers=rider.headers).json()
    assert records[0]["appointment_id"] == aid
    assert records[0]["service_type"] == "Oil change"
    assert client.get(f"/api/motorcycles/{bike['id']}", headers=rider.headers).json()["mileage"] == 10450

    assert client.delete(f"/api/appointments/{aid}", headers=rider.headers).status_code == 409

    # reviews
    assert client.post(f"/api/shops/{shop_id}/reviews", headers=rider2.headers,
                       json={"appointment_id": aid, "rating": 5}).status_code == 403
    r = client.post(f"/api/shops/{shop_id}/reviews", headers=rider.headers,
                    json={"appointment_id": aid, "rating": 4, "comment": "Quick"})
    assert r.status_code == 201
    assert r.json()["rider"]["display_name"].startswith("Rider")
    assert client.post(f"/api/shops/{shop_id}/reviews", headers=rider.headers,
                       json={"appointment_id": aid, "rating": 5}).status_code == 409
    shop_row = client.get(f"/api/shops/{shop_id}").json()
    assert shop_row["average_rating"] == 4 and shop_row["review_count"] == 1
    assert client.get("/api/shops?rating=4.5").headers["x-total-count"] == "0"

    # lists split by role
    assert client.get("/api/appointments/me?status=completed",
                      headers=rider.headers).headers["x-total-count"] == "1"
    assert client.get("/api/appointments/me", headers=shop.headers).headers["x-total-count"] == "1"
    assert client.get("/api/appointments/me", headers=shop2.headers).json() == []

    # service in use can't be deleted; mechanic removal keeps the history
    assert client.delete(f"/api/shops/me/services/{service['id']}", headers=shop.headers).status_code == 409
    assert client.delete(f"/api/shops/me/mechanics/{mech['id']}", headers=shop.headers).status_code == 200
    assert client.get(f"/api/appointments/{aid}", headers=rider.headers).json()["mechanic_id"] is None


def test_cancel_and_decline_reopen_the_slot(client, shop, rider):
    mech, service, slots = _setup_shop(client, shop)
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]
    bike = _bike(client, rider)
    body = {"shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
            "availability_id": slots[0]["id"]}

    first = client.post("/api/appointments", headers=rider.headers, json=body).json()

    # a pending booking blocks deleting the bike
    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider.headers).status_code == 409

    r = client.delete(f"/api/appointments/{first['id']}", headers=shop.headers)
    assert r.status_code == 200 and r.json()["status"] == "cancelled"
    assert client.delete(f"/api/appointments/{first['id']}", headers=rider.headers).status_code == 409

    second = client.post("/api/appointments", headers=rider.headers, json=body)
    assert second.status_code == 201  # same slot, bookable again
    r = client.put(f"/api/appointments/{second.json()['id']}/status", headers=shop.headers,
                   json={"status": "declined"})
    assert r.json()["status"] == "declined"
    assert len(client.get(f"/api/shops/{shop_id}/availability").json()) == 2

    # replacing availability keeps rows that old appointments point to (hidden, not deleted)
    new = [{"start_time": future(72), "end_time": future(73)}]
    after = client.put("/api/shops/me/availability", headers=shop.headers, json=new).json()
    visible = client.get(f"/api/shops/{shop_id}/availability").json()
    assert [s["start_time"][:13] for s in visible] == [future(72)[:13]]
    assert any(not s["is_available"] for s in after)

    # no active appointments left -> bike can go, with its history
    assert client.delete(f"/api/motorcycles/{bike['id']}", headers=rider.headers).status_code == 200


def test_booked_slot_survives_replace(client, shop, rider):
    mech, service, slots = _setup_shop(client, shop)
    shop_id = client.get("/api/shops/me", headers=shop.headers).json()["id"]
    bike = _bike(client, rider)
    client.post("/api/appointments", headers=rider.headers, json={
        "shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
        "availability_id": slots[0]["id"]})

    # overlapping the booked slot is rejected
    clash = [{"start_time": slots[0]["start_time"], "end_time": future(60)}]
    assert client.put("/api/shops/me/availability", headers=shop.headers, json=clash).status_code == 400

    after = client.put("/api/shops/me/availability", headers=shop.headers, json=[]).json()
    assert [s["id"] for s in after] == [slots[0]["id"]]
    assert after[0]["is_available"] is False
