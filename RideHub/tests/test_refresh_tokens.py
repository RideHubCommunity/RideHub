"""Refresh tokens: the cookie, rotation, replay detection and logout."""

from app.core.auth import decode_access_token
from app.core.settings import settings

COOKIE = "ridehub_refresh"


def log_in(client, account):
    response = client.post(
        "/api/auth/login",
        json={"email": account.email, "password": account.password},
    )
    assert response.status_code == 200, response.text
    return response


def cookie_from(response) -> str:
    # The value of the refresh cookie in the response's Set-Cookie header.
    name, _, rest = response.headers["set-cookie"].partition("=")
    assert name == COOKIE
    return rest.split(";", 1)[0]


def refresh_with(client, token):
    # Sent by hand, because the test client only sends Secure cookies over HTTPS.
    return client.post("/api/auth/refresh", headers={"Cookie": f"{COOKIE}={token}"})


def test_login_sets_a_safe_refresh_cookie(client, rider):
    response = log_in(client, rider)

    cookie = response.headers["set-cookie"].lower()
    for part in ("httponly", "secure", "samesite=strict", "path=/api/auth"):
        assert part in cookie

    # The refresh token is only in the cookie, never in the JSON that JavaScript sees.
    assert set(response.json()) == {"access_token", "token_type", "user"}

    # The access token is short-lived (15 minutes by default).
    payload = decode_access_token(response.json()["access_token"])
    assert payload["exp"] - payload["iat"] == settings.access_token_expire_minutes * 60


def test_refresh_gives_new_tokens_and_rotates_the_cookie(client, rider):
    first = cookie_from(log_in(client, rider))

    response = refresh_with(client, first)
    assert response.status_code == 200
    second = cookie_from(response)
    assert second != first

    # The new access token works.
    headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    assert client.get("/api/users/me", headers=headers).json()["id"] == rider.id

    # The new refresh token works too.
    assert refresh_with(client, second).status_code == 200


def test_reusing_a_refresh_token_ends_only_that_login(client, rider):
    first = cookie_from(log_in(client, rider))
    second = cookie_from(refresh_with(client, first))
    other_login = cookie_from(log_in(client, rider))

    # Someone replays the old token: it is refused, and the newest token
    # from the same login stops working as well.
    assert refresh_with(client, first).status_code == 401
    assert refresh_with(client, second).status_code == 401

    # A separate login, for example on another device, keeps working.
    assert refresh_with(client, other_login).status_code == 200


def test_refresh_needs_a_valid_unexpired_cookie(client, rider, monkeypatch):
    assert client.post("/api/auth/refresh").status_code == 401
    assert refresh_with(client, "made-up-token").status_code == 401

    monkeypatch.setattr(settings, "refresh_token_expire_days", 0)
    expired = cookie_from(log_in(client, rider))
    assert refresh_with(client, expired).status_code == 401


def test_logout_ends_the_refresh_token_and_clears_the_cookie(client, rider):
    response = log_in(client, rider)
    token = cookie_from(response)
    headers = {
        "Authorization": f"Bearer {response.json()['access_token']}",
        "Cookie": f"{COOKIE}={token}",
    }

    response = client.post("/api/auth/logout", headers=headers)
    assert response.status_code == 200
    assert "max-age=0" in response.headers["set-cookie"].lower()

    assert refresh_with(client, token).status_code == 401


def test_deleting_the_account_deletes_its_refresh_tokens(client, rider):
    token = cookie_from(log_in(client, rider))

    assert client.delete("/api/users/me", headers=rider.headers).status_code == 200
    assert refresh_with(client, token).status_code == 401