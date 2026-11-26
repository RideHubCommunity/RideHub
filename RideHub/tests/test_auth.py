from conftest import Account


def test_register_rider_and_shop_create_profiles(client):
    rider = Account(client, "rider", display_name="Niko")
    shop = Account(client, "shop", business_name="Moto Fix", location="Tbilisi")

    assert rider.user["role"] == "rider"
    assert "password" not in rider.user and "password_hash" not in rider.user

    me = client.get("/api/riders/me", headers=rider.headers).json()
    assert me["display_name"] == "Niko"
    assert me["user_id"] == rider.id

    my_shop = client.get("/api/shops/me", headers=shop.headers).json()
    assert my_shop["business_name"] == "Moto Fix"
    assert my_shop["user_id"] == shop.id
    assert my_shop["is_verified"] is False


def test_register_validation_and_duplicates(client):
    body = {"email": "dup@example.com", "password": "password123", "role": "rider",
            "display_name": "A"}
    assert client.post("/api/auth/register", json=body).status_code == 201

    # Same email, different case -> still a duplicate.
    body["email"] = "DUP@example.com"
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 409
    assert r.json() == {"detail": "Email address already registered."}

    # Shop signup needs business_name + location, not display_name.
    r = client.post("/api/auth/register", json={
        "email": "s@example.com", "password": "password123", "role": "shop",
        "display_name": "x"})
    assert r.status_code == 422
    assert isinstance(r.json()["detail"], str)  # flattened 422 format

    r = client.post("/api/auth/register", json={
        "email": "short@example.com", "password": "short", "role": "rider",
        "display_name": "x"})
    assert r.status_code == 422


def test_login_and_token_checks(client, rider):
    r = client.post("/api/auth/login", json={"email": rider.email, "password": "wrong-password"})
    assert r.status_code == 401
    r = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "x"})
    assert r.status_code == 401

    body = client.post("/api/auth/login",
                       json={"email": rider.email, "password": rider.password}).json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == rider.email

    assert client.get("/api/users/me").status_code == 401
    r = client.get("/api/users/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
    assert client.get("/api/users/me", headers=rider.headers).json()["id"] == rider.id


def test_logout_revokes_only_that_token(client, rider):
    other = client.post("/api/auth/login",
                        json={"email": rider.email, "password": rider.password}).json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}

    assert client.post("/api/auth/logout", headers=rider.headers).json() == {"success": True}
    assert client.get("/api/users/me", headers=rider.headers).status_code == 401
    assert client.post("/api/auth/logout", headers=rider.headers).status_code == 401
    assert client.get("/api/users/me", headers=other_headers).status_code == 200


def test_update_me(client, rider, rider2):
    # current_password missing -> 422, wrong -> 400
    assert client.put("/api/users/me", headers=rider.headers,
                      json={"email": "new@example.com"}).status_code == 422
    assert client.put("/api/users/me", headers=rider.headers,
                      json={"email": "new@example.com", "current_password": "nope"}
                      ).status_code == 400
    # email taken -> 409
    assert client.put("/api/users/me", headers=rider.headers,
                      json={"email": rider2.email, "current_password": rider.password}
                      ).status_code == 409

    r = client.put("/api/users/me", headers=rider.headers, json={
        "email": "New@Example.com", "new_password": "brand-new-pass",
        "current_password": rider.password})
    assert r.status_code == 200
    assert r.json()["email"] == "new@example.com"

    assert client.post("/api/auth/login", json={
        "email": "new@example.com", "password": "brand-new-pass"}).status_code == 200


def test_role_guards(client, rider, shop):
    assert client.get("/api/riders/me", headers=shop.headers).status_code == 403
    assert client.get("/api/motorcycles", headers=shop.headers).status_code == 403
    assert client.get("/api/shops/me", headers=rider.headers).status_code == 403
    assert client.post("/api/rides", headers=shop.headers, json={
        "title": "x", "location": "y", "start_time": "2099-01-01T10:00:00Z"}).status_code == 403
