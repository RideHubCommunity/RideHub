# RideHub

A social media platform designed to connect motorcycle riders, discover rides, and build riding communities.

There are two kinds of accounts. Riders keep track of their motorcycles, rides and maintenance, book repair appointments, post in the community and buy or sell parts. Repair shops list their services and open times and handle the bookings they receive.

## Run RideHub with Docker

This is the easiest way. Docker runs the database, the backend and the website for you, so you don't need to install Python, Node.js or SQL Server. The commands are for PowerShell.

1. Install Docker Desktop from docker.com and start it.
2. Download the code. The repository is private, so a teammate has to give you access on GitHub first.

```powershell
git clone https://github.com/RideHubCommunity/RideHub.git
cd RideHub
```

3. Create the settings file:

```powershell
copy .env.example .env
```

4. Open .env and write a password after MSSQL_SA_PASSWORD=. Use at least 8 characters with uppercase and lowercase letters, a number and one of these symbols: - _ !. Don't use spaces, quotes, $ or #.
5. Start everything:

```powershell
docker compose up --build
```

The first start downloads about 2 GB and takes 5 to 10 minutes. RideHub is ready when the log shows "Uvicorn running on http://0.0.0.0:8000".

6. Open https://localhost:8443 and log in with one of the demo accounts listed in Step 5 of the next section. The demo data is added automatically on the first start. The address http://localhost:8080 also works: it sends you to the HTTPS address.

To stop RideHub, press Ctrl+C in that terminal. To start it again later, run `docker compose up`. Your data stays.

### The certificate warning

With Docker, the website uses HTTPS. Caddy, the web server inside Docker, creates the certificate on your computer. Your browser doesn't know this certificate yet, so the first time it shows a warning such as "Your connection isn't private". This is expected for a site that only runs on your computer.

You can click Advanced and then Continue to localhost. Or you can make Windows trust the certificate, so the warning goes away:

1. Copy the certificate out of Docker:

```powershell
docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt "$env:USERPROFILE\Downloads\ridehub-local-ca.crt"
```

2. Double-click the file in your Downloads folder and choose Install Certificate.
3. Choose Current User, then "Place all certificates in the following store". Click Browse and pick Trusted Root Certification Authorities.
4. Click Finish, confirm with Yes, and restart your browser.

Only do this on your own computer. To undo it, open "Manage user certificates" from the Start menu and delete Caddy Local Authority under Trusted Root Certification Authorities.

Good to know:

- The API documentation is at http://localhost:8000/docs.
- To look at the database in SQL Server Management Studio, connect to localhost,14330 with SQL Server Authentication, login sa and your password, and tick "Trust server certificate".
- After you pull new code, start with `docker compose up --build`, so Docker rebuilds what changed.
- To start over with an empty database, run `docker compose down -v`. This deletes all data in the Docker database. The next start adds the demo data again.
- If Docker says port 8000 is already in use, stop the backend you started without Docker.
- If you change the password in .env after the first start, also run `docker compose down -v`. SQL Server keeps the password from its very first start.


## Run RideHub without Docker
These steps are for Windows. Type the commands in PowerShell, the default terminal in Windows and in VS Code.

RideHub has three parts:

- a database (SQL Server Express)
- a backend, which is the server (Python and FastAPI, in the RideHub folder inside the repository)
- a frontend, which is the website (React, in the frontend folder)

All three run on your computer. The database runs in the background by itself. The backend and the frontend each need their own terminal.

### Step 1: Install the tools

You only do this once.

1. Git: https://git-scm.com/
2. Python 3.12.2 https://www.python.org/downloads/ (in the installer, tick "Add python.exe to PATH")
3. Node.js, the LTS version: https://nodejs.org/
4. SQL Server Express: https://www.microsoft.com/en-us/sql-server/sql-server-downloads (keep the default instance name, SQLEXPRESS)
5. Microsoft ODBC Driver 18 for SQL Server: https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server (the backend uses it to talk to the database)

### Step 2: Download the code

The repository is private, so a teammate has to give you access on GitHub first. Then run:

```powershell
git clone https://github.com/RideHubCommunity/RideHub.git
cd RideHub
```

This creates a folder called RideHub. This README calls it the repository folder. The backend is in a folder inside it that is also called RideHub.

### Step 3: Set up and start the backend

1. In a terminal in the repository folder, go into the backend folder, create a Python environment and install the packages:

```powershell
cd RideHub
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
```

When the environment is active, the terminal line starts with (.venv).

2. Create the settings file:

```powershell
copy .env.example .env
```

3. Create a secret key for logins:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

Open the new .env file, find the line JWT_SECRET_KEY= and paste the key right after the = sign. Save the file. Leave the other settings as they are. They already point to SQL Server Express on your computer and use your Windows login.

4. Create the database and its tables:

```powershell
$env:PYTHONPATH = "src"
python -m app.core.create_database
alembic upgrade head
```

5. Add the demo accounts and demo data:

```powershell
python -m app.seed
```

6. Start the backend:

```powershell
uvicorn app.main:app --reload --app-dir src
```

7. Open http://localhost:8000/docs in your browser. If a page listing the API opens, the backend works. Leave this terminal open.

### Step 4: Start the frontend

1. Open a second terminal in the repository folder.
2. Go into the frontend folder, install the packages and start the website:

```powershell
cd frontend
npm install
npm run dev
```

3. Open http://localhost:5173 in your browser.

The website expects the backend at http://localhost:8000/api. If your backend runs at a different address, copy frontend\.env.example to frontend\.env and change VITE_API_URL in it.

### Step 5: Log in

Every demo account has the same password: `Password123!`

Riders:

- giorgi@ridehub.test
- ana@ridehub.test
- luka@ridehub.test
- nino@ridehub.test
- dato@ridehub.test

Repair shops:

- garage@ridehub.test (Moto Garage Tbilisi)
- saburtalo@ridehub.test
- rustavi@ridehub.test

You can also create your own account on the Register page.

## Starting RideHub again later

You don't need to install anything again. SQL Server usually starts with Windows. Open two terminals in the repository folder.

First terminal, the backend:

```powershell
cd RideHub
.venv\Scripts\activate
$env:PYTHONPATH = "src"
uvicorn app.main:app --reload --app-dir src
```

Second terminal, the frontend:

```powershell
cd frontend
npm run dev
```

Then open http://localhost:5173.

## If something goes wrong

- Activating .venv says "running scripts is disabled on this system". Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.
- The website says "Can't reach the RideHub server". The backend is not running. Start it in its own terminal.
- The backend says "Data source name not found". Install Microsoft ODBC Driver 18 for SQL Server.
- The backend says "Login timeout expired". SQL Server is not running, or it is not called localhost\SQLEXPRESS. Check that "SQL Server (SQLEXPRESS)" is running in Windows Services, or change DB_SERVER in RideHub\.env to your server's name.
- The browser console shows a CORS error. In RideHub\.env, CORS_ORIGINS must include


## Security

What RideHub does to protect accounts and data:

- With Docker, the website and the API run over HTTPS, and plain HTTP is redirected to HTTPS. The setup without Docker uses HTTP, because it is only meant for development on your own computer.
- Passwords are never stored. The backend saves only an Argon2 hash of each password.
- Logins use tokens that expire after 60 minutes. Logging out cancels the token on the server. The website keeps only the token, never the password, and logs you out as soon as the backend rejects the token.
- The backend checks the data in every request against a fixed schema and rejects unknown fields. Each API route also checks whether the account is a rider or a shop. Member pages on the website only open for logged-in users.
- The backend talks to the database through SQLAlchemy, which sends user input as parameters and never as part of the SQL text. This prevents SQL injection.
- Text that users write is always shown as plain text. React escapes it, and the website never inserts raw HTML.
- With Docker, every response has security headers. The Content Security Policy only lets the browser run scripts from RideHub itself. Other headers stop other sites from showing RideHub in a frame and from seeing full page addresses.
- Passwords and keys stay out of the code. They live in .env files that Git ignores, or the backend generates its login key on each computer.
- In Docker, the database port and the API docs port only accept connections from your own computer.

Known limits:

- The login token is kept in localStorage, as the assignment asks. JavaScript on the page could read it, so this relies on React's escaping and the Content Security Policy. A cookie that JavaScript can't read (an httpOnly cookie) would be safer, but it needs changes to the backend's login.
- HSTS, a header that tells browsers to always use HTTPS, is turned off. On localhost it would force every local website to HTTPS. A real domain should turn it on.
- Inside Docker, the backend logs in as sa, the SQL Server administrator. A real server should use a login that can only reach the RideHub database.