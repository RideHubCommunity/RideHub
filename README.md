# RideHub

RideHub is a motorcycle platform for riders and motorcycle shops. Riders share posts, log their rides, manage their motorcycles and maintenance, book appointments with shops, and buy or sell parts. Shops list their services and open times, handle bookings and record completed jobs.

We designed the website in Figma first: [RideHub in Figma](https://www.figma.com/files/team/1685870944551408747/folder/661587566?fuid=1685870943181752353)

Where the finished website differs from the design is explained in [DESIGN-NOTES.md](DESIGN-NOTES.md).
How we test RideHub (and how to run the tests) is explained in [TESTING.md](TESTING.md).

The project has three parts: a SQL Server database, a FastAPI backend in the RideHub folder, and a Next.js (React) frontend in the frontend folder.

## Running with Docker

This is the easiest way, because Docker installs and starts everything for you. You only need Docker Desktop.

```powershell
git clone https://github.com/RideHubCommunity/RideHub.git
cd RideHub
copy .env.example .env
```

No Git? Download the ZIP from GitHub, unzip it, open PowerShell in the RideHub folder, and run only the `copy .env.example .env` line.

Open .env and write a database password after `MSSQL_SA_PASSWORD=`. It needs at least 8 characters with upper and lowercase letters, a number and a symbol such as - or !. Then start everything:

```powershell
docker compose up --build
```

The first start takes a few minutes. When the log shows "Uvicorn running", open https://localhost:8443. The demo data is added on the first start. Press Ctrl+C to stop, and run `docker compose up` to start again. Your data stays.

The first time, your browser warns about the certificate, because Caddy, the web server in Docker, creates it locally. You can continue past the warning. To make it go away, copy the certificate with the command below, double-click it, choose Install Certificate, then Current User and the Trusted Root Certification Authorities store, and restart your browser.

```powershell
docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt "$env:USERPROFILE\Downloads\ridehub-local-ca.crt"
```

The API docs are at http://localhost:8000/docs. Booking emails (shop gets new requests, rider gets the shop's answer) land in Mailpit at http://localhost:8025, so nothing reaches real inboxes. To start over with an empty database, or after changing the password in .env, run `docker compose down -v`.

## Running without Docker

You need Git, uv (it installs Python 3.15 for you), Node.js (LTS), SQL Server Express with the default SQLEXPRESS instance, and Microsoft ODBC Driver 18 for SQL Server.

Start the backend from the repository folder:

```powershell
cd RideHub
uv sync
copy .env.example .env
$env:PYTHONPATH = "src"
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload --app-dir src
```

The default settings in .env use your Windows login and localhost\SQLEXPRESS, so you usually don't need to change them. `alembic upgrade head` creates the database and its tables, and `python -m app.seed` adds the demo data. Run the seed only once, and never with --reset unless you want to delete everything.

Then start the frontend in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. Next time, you only need to set PYTHONPATH and run uvicorn with uv run for the backend, and run `npm run dev` for the frontend. After pulling new code, also run `uv sync`, `uv run alembic upgrade head` and `npm install` in case something changed.

If the website says it can't reach the server, the backend isn't running. More details about the backend are in RideHub/README.md.

## Demo accounts

Every demo account uses the password `Password123!`

Riders: giorgi@ridehub.test, ana@ridehub.test, luka@ridehub.test, nino@ridehub.test, dato@ridehub.test and ugur@ridehub.test (a fresh rider with one bike and no history)

Shops: garage@ridehub.test, saburtalo@ridehub.test and rustavi@ridehub.test

## Security

Passwords are stored only as Argon2 hashes. Logging in gives two tokens: an access token that lasts 15 minutes and a refresh token that lasts 7 days. The refresh token is in a cookie that JavaScript can't read (httpOnly, Secure, SameSite=Strict), and the database stores only its hash. When the access token runs out, the website quietly trades the refresh token for a new pair. Each refresh token works only once, and if a used one comes back, that whole login ends, because someone may have copied it. Logging out cancels both tokens on the server. After 5 wrong passwords for the same email from the same computer within 15 minutes, login is blocked for the rest of that time, even with the right password. The website never keeps the password. The backend checks every request against a schema, checks the account's role on each route, and sends user input to the database only as parameters, so it never becomes part of an SQL query. React shows everything users write as plain text, so a post can't inject code.

With Docker, the site runs over HTTPS. Caddy adds security headers, and the Next.js website sends a Content Security Policy with a new random nonce on every page, so only RideHub's own scripts can run. The database and API docs ports only accept connections from the same computer, and passwords stay in .env files that Git ignores.

A few things we would change for a real deployment. The login limit is kept in the backend's memory, which works for one server. Several servers would share it in a store such as Redis. The access token is kept in localStorage because the assignment asks for it. It lasts only 15 minutes, and the longer-lived refresh token is already in a cookie that JavaScript can't read. HSTS is off because on localhost it would affect every local site. Inside Docker the backend uses the sa account instead of a database login with fewer rights.
