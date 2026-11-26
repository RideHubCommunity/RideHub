LISTING = {"title": "Kawasaki exhaust", "price": "150.00", "condition": "good",
           "category": "Exhaust", "location": "Tbilisi"}


def test_marketplace(client, rider, shop):
    r = client.post("/api/marketplace", headers=shop.headers, json=LISTING)
    assert r.status_code == 201
    listing = r.json()
    assert listing["status"] == "active" and listing["description"] is None
    assert listing["seller"]["role"] == "shop" and listing["price"] == 150.0

    assert client.post("/api/marketplace", headers=shop.headers,
                       json={**LISTING, "price": 0}).status_code == 422
    client.post("/api/marketplace", headers=rider.headers, json={**LISTING, "price": "90"})

    # seller=me needs a token; with one it filters to your own listings
    assert client.get("/api/marketplace?seller=me").status_code == 401
    mine = client.get("/api/marketplace?seller=me", headers=shop.headers)
    assert mine.headers["x-total-count"] == "1"
    assert client.get("/api/marketplace?sort=price_asc").json()[0]["price"] == 90.0
    assert client.get("/api/marketplace?min_price=100&max_price=50").status_code == 400
    assert client.get("/api/marketplace", headers={"Authorization": "Bearer junk"}).status_code == 401

    lid = listing["id"]
    assert client.put(f"/api/marketplace/{lid}", headers=rider.headers, json={"price": 1}).status_code == 403
    assert client.put(f"/api/marketplace/{lid}", headers=shop.headers,
                      json={"status": "sold"}).json()["status"] == "sold"

    # saved items (route order: /saved is not read as an id)
    s = client.post(f"/api/marketplace/{lid}/save", headers=rider.headers)
    assert s.status_code == 200 and s.json()["listing_id"] == lid
    assert client.post(f"/api/marketplace/{lid}/save", headers=rider.headers).status_code == 409
    saved = client.get("/api/marketplace/saved", headers=rider.headers)
    assert saved.status_code == 200 and saved.json()[0]["id"] == lid
    assert client.delete(f"/api/marketplace/{lid}/save", headers=rider.headers).status_code == 200
    assert client.delete(f"/api/marketplace/{lid}/save", headers=rider.headers).status_code == 404

    # deleting a saved + messaged listing works
    client.post(f"/api/marketplace/{lid}/save", headers=rider.headers)
    msg = client.post("/api/messages", headers=rider.headers,
                      json={"recipient_id": shop.id, "listing_id": lid, "content": "Still for sale?"})
    assert msg.status_code == 201
    assert client.delete(f"/api/marketplace/{lid}", headers=shop.headers).status_code == 200
    assert client.get("/api/marketplace/saved", headers=rider.headers).json() == []
    conv = client.get(f"/api/messages?other_user_id={shop.id}", headers=rider.headers).json()
    assert conv[0]["listing_id"] is None


def test_messages(client, rider, rider2, shop):
    assert client.post("/api/messages", headers=rider.headers,
                       json={"recipient_id": rider.id, "content": "me"}).status_code == 400
    assert client.post("/api/messages", headers=rider.headers,
                       json={"recipient_id": 9999, "content": "x"}).status_code == 404
    assert client.post("/api/messages", headers=rider.headers,
                       json={"recipient_id": shop.id, "listing_id": 9999, "content": "x"}).status_code == 404

    m = client.post("/api/messages", headers=rider.headers,
                    json={"recipient_id": shop.id, "content": "Can you fit me in Friday?"}).json()
    assert m["sender"]["role"] == "rider" and m["recipient"]["role"] == "shop"
    assert m["is_read"] is False
    client.post("/api/messages", headers=shop.headers, json={"recipient_id": rider.id, "content": "Yes"})
    client.post("/api/messages", headers=rider2.headers, json={"recipient_id": shop.id, "content": "Hi"})

    inbox = client.get("/api/messages", headers=shop.headers)
    assert inbox.headers["x-total-count"] == "3"
    conv = client.get(f"/api/messages?other_user_id={rider.id}", headers=shop.headers)
    assert conv.headers["x-total-count"] == "2"
    assert conv.json()[0]["content"] == "Yes"  # newest first

    assert client.put("/api/messages/read", headers=shop.headers,
                      json={"other_user_id": rider.id}).json() == {"success": True}
    conv = client.get(f"/api/messages?other_user_id={rider.id}", headers=shop.headers).json()
    from_rider = [x for x in conv if x["sender_id"] == rider.id]
    assert all(x["is_read"] for x in from_rider)
    # only messages TO the caller are marked
    assert [x["is_read"] for x in conv if x["sender_id"] == shop.id] == [False]
    assert client.put("/api/messages/read", headers=shop.headers,
                      json={"other_user_id": 9999}).status_code == 404

    # a rider finds the shop's user id on the shop profile to message it
    shop_profile = client.get("/api/shops/me", headers=shop.headers).json()
    assert shop_profile["user_id"] == shop.id
