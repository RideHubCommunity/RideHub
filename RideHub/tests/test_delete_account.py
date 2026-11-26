"""Deleting an account must clean up everything it touches (no FK errors)."""

from conftest import Account, future


def ok(response):
    assert response.status_code < 300, response.text
    return response


def _busy_world(client):
    shop = Account(client, "shop")
    rider = Account(client, "rider")
    other = Account(client, "rider")

    shop_id = ok(client.get("/api/shops/me", headers=shop.headers)).json()["id"]
    mech = ok(client.post("/api/shops/me/mechanics", headers=shop.headers, json={"display_name": "Gio"})).json()
    service = ok(client.post("/api/shops/me/services", headers=shop.headers,
                          json={"name": "Service", "pricing_type": "fixed"})).json()
    slot = ok(client.put("/api/shops/me/availability", headers=shop.headers,
                      json=[{"start_time": future(30), "end_time": future(31)}])).json()[0]

    bike = ok(client.post("/api/motorcycles", headers=rider.headers,
                       json={"make": "BMW", "model": "R1250", "year": 2021})).json()
    appt = ok(client.post("/api/appointments", headers=rider.headers, json={
        "shop_id": shop_id, "motorcycle_id": bike["id"], "service_id": service["id"],
        "availability_id": slot["id"]})).json()
    ok(client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers,
               json={"status": "confirmed", "mechanic_id": mech["id"]}))
    ok(client.put(f"/api/appointments/{appt['id']}/status", headers=shop.headers,
               json={"status": "completed", "final_mileage": 5000}))
    ok(client.post(f"/api/shops/{shop_id}/reviews", headers=rider.headers,
                json={"appointment_id": appt["id"], "rating": 5}))

    ok(client.post("/api/reminders", headers=rider.headers,
                json={"motorcycle_id": bike["id"], "title": "Tyres", "due_mileage": 9000}))
    ok(client.post("/api/ride-logs", headers=rider.headers, json={
        "motorcycle_id": bike["id"], "title": "Loop", "ride_date": "2026-10-01", "distance": 50}))

    ride = ok(client.post("/api/rides", headers=rider.headers,
                       json={"title": "R", "location": "L", "start_time": future(100)})).json()
    ok(client.post(f"/api/rides/{ride['id']}/join", headers=other.headers))
    group = ok(client.post("/api/groups", headers=rider.headers, json={"name": "G"})).json()
    ok(client.post(f"/api/groups/{group['id']}/join", headers=other.headers))
    other_group = ok(client.post("/api/groups", headers=other.headers, json={"name": "G2"})).json()
    ok(client.post(f"/api/groups/{other_group['id']}/join", headers=rider.headers))

    post = ok(client.post("/api/posts", headers=rider.headers, json={"content": "p"})).json()
    ok(client.post(f"/api/posts/{post['id']}/comments", headers=other.headers, json={"content": "c"}))
    ok(client.post(f"/api/posts/{post['id']}/reactions", headers=shop.headers, json={"reaction_type": "like"}))
    other_post = ok(client.post("/api/posts", headers=other.headers, json={"content": "o"})).json()
    ok(client.post(f"/api/posts/{other_post['id']}/comments", headers=rider.headers, json={"content": "c"}))

    listing = ok(client.post("/api/marketplace", headers=rider.headers, json={
        "title": "Part", "price": 10, "condition": "new", "category": "C", "location": "L"})).json()
    ok(client.post(f"/api/marketplace/{listing['id']}/save", headers=other.headers))
    ok(client.post("/api/messages", headers=other.headers,
                json={"recipient_id": rider.id, "listing_id": listing["id"], "content": "hi"}))
    ok(client.post("/api/messages", headers=rider.headers, json={"recipient_id": shop.id, "content": "thanks"}))

    return shop, rider, other, shop_id, bike, other_post


def test_delete_rider_account(client):
    shop, rider, other, shop_id, bike, other_post = _busy_world(client)
    assert client.get(f"/api/shops/{shop_id}").json()["review_count"] == 1
    assert client.get(f"/api/posts/{other_post['id']}").json()["comment_count"] == 1

    assert client.delete("/api/users/me", headers=rider.headers).json() == {"success": True}
    assert client.get("/api/users/me", headers=rider.headers).status_code == 401
    assert client.post("/api/auth/login", json={"email": rider.email,
                                                "password": rider.password}).status_code == 401

    # other people's data is intact; the rider's footprint is gone
    assert client.get(f"/api/posts/{other_post['id']}").json()["comment_count"] == 0
    assert client.get(f"/api/shops/{shop_id}").json()["review_count"] == 0
    assert client.get("/api/messages", headers=shop.headers).json() == []
    assert client.get("/api/marketplace/saved", headers=other.headers).json() == []


def test_delete_shop_account(client):
    shop, rider, other, shop_id, bike, other_post = _busy_world(client)

    assert client.delete("/api/users/me", headers=shop.headers).status_code == 200
    assert client.get(f"/api/shops/{shop_id}").status_code == 404

    # the rider keeps the maintenance record, minus the appointment link
    records = client.get(f"/api/motorcycles/{bike['id']}/maintenance", headers=rider.headers).json()
    assert len(records) == 1 and records[0]["appointment_id"] is None
    assert client.get("/api/appointments/me", headers=rider.headers).json() == []
