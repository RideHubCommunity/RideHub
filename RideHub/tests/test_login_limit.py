"""The limit on wrong passwords (app.core.rate_limit)."""

from app.core.rate_limit import LoginLimiter


def log_in(client, email, password):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_five_wrong_passwords_block_the_email_for_a_while(client, rider):
    for _ in range(5):
        assert log_in(client, rider.email, "wrong-password").status_code == 401

    # Now even the right password is refused until the time is up.
    response = log_in(client, rider.email, rider.password)
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Too many failed login attempts.")
    assert 0 < int(response.headers["retry-after"]) <= 15 * 60


def test_a_correct_login_clears_the_count(client, rider):
    for _ in range(4):
        log_in(client, rider.email, "wrong-password")
    assert log_in(client, rider.email, rider.password).status_code == 200

    # The count starts again, so four more mistakes are still allowed.
    for _ in range(4):
        assert log_in(client, rider.email, "wrong-password").status_code == 401
    assert log_in(client, rider.email, rider.password).status_code == 200


def test_other_emails_are_not_blocked(client, rider, rider2):
    for _ in range(5):
        log_in(client, rider.email, "wrong-password")

    assert log_in(client, rider2.email, rider2.password).status_code == 200


def test_unknown_emails_are_limited_the_same_way(client):
    # Same answers as for a real account, so the limit doesn't reveal which emails exist.
    for _ in range(5):
        assert log_in(client, "nobody@example.com", "x").status_code == 401
    assert log_in(client, "nobody@example.com", "x").status_code == 429


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def test_the_block_is_per_computer_and_ends_after_the_window():
    clock = FakeClock()
    limiter = LoginLimiter(max_failures=2, window_seconds=60, clock=clock)

    limiter.add_failure("a@example.com|1.1.1.1")
    limiter.add_failure("a@example.com|1.1.1.1")
    assert limiter.seconds_blocked("a@example.com|1.1.1.1") == 60

    # Another computer trying the same email is not blocked.
    assert limiter.seconds_blocked("a@example.com|2.2.2.2") == 0

    clock.now += 30
    assert limiter.seconds_blocked("a@example.com|1.1.1.1") == 30

    clock.now += 30
    assert limiter.seconds_blocked("a@example.com|1.1.1.1") == 0