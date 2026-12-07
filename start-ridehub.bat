@echo off
rem Starts RideHub in Docker: database, backend, website and Mailpit.
cd /d "%~dp0"
docker info >nul 2>&1 && goto run
echo Starting Docker Desktop...
if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe") else (start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe")
:wait
docker info >nul 2>&1 || (timeout /t 3 >nul & goto wait)
:run
echo Docker is running. Building and starting RideHub; the first time takes several minutes...
echo When it is up: website https://localhost:8443   emails http://localhost:8025
docker compose up --build
pause
