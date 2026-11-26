# RideHub

A social media platform designed to connect motorcycle riders, discover rides, and build riding communities.

There are two kinds of accounts. Riders keep track of their motorcycles, rides and maintenance, book repair appointments, post in the community and buy or sell parts. Repair shops list their services and open times and handle the bookings they receive.

## How to run RideHub on your computer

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

Run this only once. Never add --reset to it, because that deletes everything in the database.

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

## After you pull new code

A teammate may have changed the database tables or added packages. Run these commands before starting. If nothing changed, they do nothing.

In the backend terminal, after activating .venv and setting PYTHONPATH:

```powershell
pip install -r requirements-dev.txt
alembic upgrade head
```

In the frontend terminal, inside the frontend folder:

```powershell
npm install
```

## If something goes wrong

- Activating .venv says "running scripts is disabled on this system". Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.
- The website says "Can't reach the RideHub server". The backend is not running. Start it in its own terminal.
- The backend says "Data source name not found". Install Microsoft ODBC Driver 18 for SQL Server.
- The backend says "Login timeout expired". SQL Server is not running, or it is not called localhost\SQLEXPRESS. Check that "SQL Server (SQLEXPRESS)" is running in Windows Services, or change DB_SERVER in RideHub\.env to your server's name.
- The browser console shows a CORS error. In RideHub\.env, CORS_ORIGINS must include