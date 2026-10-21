from conftest import future


def test_posts_comments_reactions(client, rider, shop):
    r = client.post("/api/posts", headers=rider.headers, json={"content": "First ride!"})
    assert r.status_code == 201
    post = r.json()
    assert post["author"]["display_name"].startswith("Rider")
    assert post["author"]["role"] == "rider"
    assert post["comment_count"] == 0

    assert client.post("/api/posts", json={"content": "anon"}).status_code == 401
    assert client.post("/api/posts", headers=rider.headers, json={"content": "   "}).status_code == 422

    # shops can post too; their card shows the business name
    shop_post = client.post("/api/posts", headers=shop.headers, json={"content": "Open Sunday"}).json()
    assert shop_post["author"]["role"] == "shop"
    assert shop_post["author"]["display_name"].startswith("Shop")

    pid = post["id"]
    assert client.put(f"/api/posts/{pid}", headers=shop.headers, json={"content": "x"}).status_code == 403
    assert client.put(f"/api/posts/{pid}", headers=rider.headers,
                      json={"content": "Edited"}).json()["content"] == "Edited"

    c = client.post(f"/api/posts/{pid}/comments", headers=shop.headers, json={"content": "Nice"})
    assert c.status_code == 201
    assert c.json()["author"]["role"] == "shop"
    assert client.post("/api/posts/999/comments", headers=shop.headers,
                       json={"content": "x"}).status_code == 404

    r1 = client.post(f"/api/posts/{pid}/reactions", headers=shop.headers, json={"reaction_type": "like"})
    assert r1.status_code == 200
    r2 = client.post(f"/api/posts/{pid}/reactions", headers=shop.headers, json={"reaction_type": "love"})
    assert r2.json()["id"] == r1.json()["id"] and r2.json()["reaction_type"] == "love"

    got = client.get(f"/api/posts/{pid}").json()
    assert got["comment_count"] == 1 and got["reaction_count"] == 1

    feed = client.get("/api/posts?sort=popular")
    assert feed.headers["x-total-count"] == "2"
    assert feed.json()[0]["id"] == pid

    assert client.delete(f"/api/posts/{pid}/reactions", headers=shop.headers).status_code == 200
    assert client.delete(f"/api/posts/{pid}/reactions", headers=shop.headers).status_code == 404

    # deleting a post with comments works (children removed first)
    client.post(f"/api/posts/{pid}/reactions", headers=rider.headers, json={"reaction_type": "like"})
    assert client.delete(f"/api/posts/{pid}", headers=shop.headers).status_code == 403
    assert client.delete(f"/api/posts/{pid}", headers=rider.headers).status_code == 200
    assert client.get(f"/api/posts/{pid}").status_code == 404


def test_rides(client, rider, rider2, shop):
    base = {"title": "Sunday ride", "location": "Mtskheta", "start_time": future(), "max_riders": 2}

    assert client.post("/api/rides", headers=rider.headers,
                       json={**base, "start_time": "2020-01-01T10:00:00Z"}).status_code == 400
    r = client.post("/api/rides", headers=rider.headers, json=base)
    assert r.status_code == 201
    ride = r.json()
    assert ride["participant_count"] == 0

    rid = ride["id"]
    j = client.post(f"/api/rides/{rid}/join", headers=rider2.headers)
    assert j.status_code == 200 and j.json()["ride_id"] == rid
    assert client.post(f"/api/rides/{rid}/join", headers=rider2.headers).status_code == 409
    assert client.post(f"/api/rides/{rid}/join", headers=rider.headers).status_code == 200
    third = client.post("/api/auth/register", json={
        "email": "third@example.com", "password": "password123", "role": "rider", "display_name": "T"})
    assert third.status_code == 201
    t = client.post("/api/auth/login", json={"email": "third@example.com", "password": "password123"}).json()
    full = client.post(f"/api/rides/{rid}/join", headers={"Authorization": f"Bearer {t['access_token']}"})
    assert full.status_code == 409 and "full" in full.json()["detail"]
    assert client.post(f"/api/rides/{rid}/join", headers=shop.headers).status_code == 403

    assert client.get(f"/api/rides/{rid}").json()["participant_count"] == 2
    assert client.put(f"/api/rides/{rid}", headers=rider2.headers, json={"title": "x"}).status_code == 403
    assert client.put(f"/api/rides/{rid}", headers=rider.headers, json={"max_riders": 2}).status_code == 200
    assert client.put(f"/api/rides/{rid}", headers=rider.headers,
                      json={"start_time": "2020-01-01T00:00:00Z"}).status_code == 400

    assert client.delete(f"/api/rides/{rid}/join", headers=rider2.headers).status_code == 200
    assert client.delete(f"/api/rides/{rid}/join", headers=rider2.headers).status_code == 404

    # time zones are stored as UTC
    tz_ride = client.post("/api/rides", headers=rider.headers, json={
        **base, "start_time": "2099-06-01T14:00:00+04:00"}).json()
    assert tz_ride["start_time"].startswith("2099-06-01T10:00:00")

    assert client.delete(f"/api/rides/{rid}", headers=rider.headers).status_code == 200
    assert client.get(f"/api/rides/{rid}").status_code == 404


def test_groups(client, rider, rider2):
    r = client.post("/api/groups", headers=rider.headers,
                    json={"name": "Tbilisi Cruisers", "location": "Tbilisi"})
    assert r.status_code == 201
    gid = r.json()["id"]

    assert client.post(f"/api/groups/{gid}/join", headers=rider2.headers).json()["group_id"] == gid
    assert client.post(f"/api/groups/{gid}/join", headers=rider2.headers).status_code == 409
    assert client.get(f"/api/groups/{gid}").json()["member_count"] == 1
    assert client.get("/api/groups?search=cruis").headers["x-total-count"] == "1"
    # LIKE wildcards are matched literally
    assert client.get("/api/groups?search=%25").headers["x-total-count"] == "0"

    assert client.put(f"/api/groups/{gid}", headers=rider2.headers, json={"name": "x"}).status_code == 403
    assert client.put(f"/api/groups/{gid}", headers=rider.headers,
                      json={"description": "We ride"}).json()["description"] == "We ride"
    assert client.delete(f"/api/groups/{gid}", headers=rider.headers).status_code == 200
    assert client.get(f"/api/groups/{gid}").status_code == 404
