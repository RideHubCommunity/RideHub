# RideHub backend

FastAPI + SQLAlchemy + SQL Server. Implements every endpoint in
`ridehub-openapi.yaml` (83 operations), with JWT bearer authentication.

## Quick start (Windows, from the project folder)

Needs: Python 3.15+, SQL Server Express (instance `localhost\SQLEXPRESS`) and
"ODBC Driver 18 for SQL Server". No `.env` is required for that setup.

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload --app-dir src
```

`alembic upgrade head` does everything: creates the `RideHub` database if it
doesn't exist, creates all tables, and fills them with demo data.
Swagger UI: http://localhost:8000/docs

Demo accounts (password `Password123!` for all):

| Role | Emails |
|---|---|
| Riders | giorgi@ridehub.test, ana@ridehub.test, luka@ridehub.test, nino@ridehub.test, dato@ridehub.test, ugur@ridehub.test |
| Shops | garage@ridehub.test, saburtalo@ridehub.test, rustavi@ridehub.test |

### Email notifications

When a rider books, the shop gets an email; when the shop confirms, declines or
completes the job, the rider gets one. Emails go out after the response (FastAPI
background tasks), so a slow or broken mail server never blocks a booking;
failures are logged. Code: `app/core/email.py` (SMTP) and
`app/services/notifications.py` (the messages).

By default (`EMAIL_ENABLED=false`) emails are only printed in the uvicorn log.
To see them in an inbox locally, run Mailpit and turn emails on in `.env`:

```powershell
docker run -d -p 1025:1025 -p 8025:8025 axllent/mailpit
# .env:  EMAIL_ENABLED=true
```

Then open http://localhost:8025. Settings for a real SMTP server are in `.env.example`.

The demo photos (each bike is its actual model, listings show the part being sold) come from Wikimedia Commons; see `IMAGE-CREDITS.md`. `alembic upgrade head` also swaps them into databases seeded with the old random placeholder pictures.

Fresh demo data later (wipes all rows): `$env:PYTHONPATH="src"; uv run python -m app.seed --reset`

### Different SQL Server setup?

Copy `.env.example` to `.env` and change only what differs, e.g. `DB_SERVER=localhost`
for a default instance, or `DB_TRUSTED_CONNECTION=false` plus
`DB_USERNAME`/`DB_PASSWORD` for SQL logins.

### JWT signing key

Every login issues a new, unique token. All tokens are signed with one secret
key that stays on the server. Without the key, nobody can make a token the
server accepts.

- If `JWT_SECRET_KEY` is set (32+ characters), that key is used.
- If not, a random key is generated on first start and saved to `.jwt_secret`
  in the project folder. That file is git-ignored and unique to each machine,
  and it stays the same across restarts, so logins survive `--reload`.
- A key shorter than 32 characters stops the app from starting.

Never commit `.env` or `.jwt_secret`.

## Using auth in Swagger

1. `POST /api/auth/register` (riders send `display_name`; shops send `business_name` + `location`).
2. `POST /api/auth/login` and copy `access_token`.
3. Click **Authorize** and paste the token (no "Bearer " prefix needed).

Access tokens last `ACCESS_TOKEN_EXPIRE_MINUTES` (default 15). Login also sets a
refresh token cookie (`ridehub_refresh`, httpOnly, 7 days by default via
`REFRESH_TOKEN_EXPIRE_DAYS`). `POST /api/auth/refresh` swaps it for a new access
token and a new cookie. Each refresh token works once, and reusing an old one
ends that login. Only a SHA-256 hash of each refresh token is stored, in
`refresh_tokens`. `POST /api/auth/logout` revokes the current access token
(stored in `revoked_tokens` until it would expire) and the refresh tokens of
that login.

Login is limited: after 5 wrong passwords for the same email from the same address
within 15 minutes, `POST /api/auth/login` answers 429 with a `Retry-After` header
(see `app/core/rate_limit.py`).

## Roles

| Dependency | Who | Used by |
|---|---|---|
| `CurrentUser` | any logged-in account | posts, comments, reactions, marketplace, messages, users/me, appointments (view/cancel) |
| `CurrentRider` | rider accounts (403 for shops) | riders/me, motorcycles, maintenance, reminders, ride logs, rides/groups writes, booking, reviews |
| `CurrentShop` | shop accounts (403 for riders) | shops/me/*, appointment status changes |
| `OptionalUser` | token optional | `GET /api/marketplace` (`seller=me`) |

All in `src/app/core/dependencies.py`.

## Layout

```
src/app/
  core/        settings, database, auth (hashing + JWT), dependencies (auth guards)
  models/      SQLAlchemy tables
  schemas/     Pydantic request/response models
  repository/  queries (cleanup.py = deleting rows with dependents)
  services/    business rules + HTTP errors
  routes/      FastAPI routers (thin)
tests/         pytest suite
```

## Tests

```powershell
pytest
```

The tests run the real app against an in-memory SQLite database, so they need
no SQL Server. Every query is also compiled with the SQL Server dialect, which
catches T-SQL errors such as OFFSET without ORDER BY. They do not replace a run
against the real database. See the note at the top of `tests/conftest.py`.

## Behaviour worth knowing

- Every error is `{"detail": "..."}`, including 422 (flattened in `main.py`).
- Datetimes are stored in UTC; inputs with an offset are converted.
- Deletes clean up dependent rows first (no DB cascades). Deleting an account
  removes everything it owns; a shop's deletion keeps riders' maintenance
  records but unlinks them from the deleted appointments.
- `DELETE /api/motorcycles/{id}` → 409 while the bike has pending/confirmed
  appointments. `DELETE /api/shops/me/services/{id}` → 409 if any appointment
  uses the service.
- `PUT /api/shops/me/availability` replaces only open future slots; booked
  slots stay, and slots an old cancelled appointment points to are hidden.
