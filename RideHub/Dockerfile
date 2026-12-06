# The RideHub backend: FastAPI, plus Microsoft's ODBC driver to reach SQL Server.
# Debian 12 ("bookworm"), because Microsoft publishes the ODBC driver for it.
FROM python:3.15-slim-bookworm

# Install ODBC Driver 18 from Microsoft's package repository.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && curl -fsSL -o /tmp/packages-microsoft-prod.deb https://packages.microsoft.com/config/debian/12/packages-microsoft-prod.deb \
    && dpkg -i /tmp/packages-microsoft-prod.deb \
    && rm /tmp/packages-microsoft-prod.deb \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18 \
    && rm -rf /var/lib/apt/lists/*

# Print logs straight away, skip .pyc files, and find the app package in src/.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH=/app/src

WORKDIR /app

# Packages first: Docker reuses this step when only the code changes, so rebuilds are fast.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Run as a normal user, not root. It owns /app so the backend can save its
# generated login key (.jwt_secret) there.
RUN useradd --create-home ridehub && chown -R ridehub:ridehub /app
USER ridehub

EXPOSE 8000

# On every start: create or update the database and its tables, add the demo data
# if the database has no users yet, then start the API.
CMD ["sh", "-c", "alembic upgrade head && (python -m app.seed || echo 'Demo data skipped: the database already has users.') && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --app-dir src"]