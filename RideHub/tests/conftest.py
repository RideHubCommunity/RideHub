"""Test setup: runs the real app against a throwaway SQLite database.

The models are written for SQL Server, so a few SQL-Server-only details are
swapped for SQLite equivalents *in memory, for tests only*:
  - the TODATETIMEOFFSET(...) default  -> CURRENT_TIMESTAMP
  - the Latin1_General_100_CI_AS collation on users.email -> none
  - the filtered unique index on appointments -> SQLite partial index

On top of that, every query the app runs is also compiled with the SQL Server
dialect, so T-SQL compile errors (e.g. OFFSET without ORDER BY) fail the tests.
"""

import itertools
import os
import secrets
from datetime import datetime, timedelta, timezone

# A throwaway signing key for the test run (set before the app is imported).
os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(64)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.dialects import mssql
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (registers every table)
from app.core.database import Base
from app.core.dependencies import get_db
from app.main import app
from app.core.rate_limit import login_limiter

def _adapt_metadata_for_sqlite() -> None:
    for table in Base.metadata.tables.values():
        for column in table.columns:
            default = column.server_default
            if default is not None and "TODATETIMEOFFSET" in str(default.arg):
                default.arg = text("CURRENT_TIMESTAMP")
            collation = getattr(column.type, "collation", None)
            if collation:
                column.type.collation = None
        for index in table.indexes:
            where = index.dialect_options["mssql"].get("where")
            if where is not None:
                index.dialect_options["sqlite"]["where"] = where


_adapt_metadata_for_sqlite()
_MSSQL = mssql.dialect()

@pytest.fixture(autouse=True)
def fresh_login_limit():
    # Every test starts with no wrong passwords remembered.
    login_limiter.reset()

@pytest.fixture()
def engine():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")
        # pysqlite doesn't emit BEGIN itself, which breaks SAVEPOINTs;
        # SQLAlchemy's documented workaround (SQL Server needs none of this).
        dbapi_connection.isolation_level = None

    @event.listens_for(engine, "begin")
    def _begin(connection):
        connection.exec_driver_sql("BEGIN")

    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture()
def client(engine):
    TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    @event.listens_for(Session, "do_orm_execute")
    def _compiles_for_sql_server(state):
        # Raises if the statement can't be rendered as T-SQL.
        state.statement.compile(dialect=_MSSQL)

    def override_get_db():
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    event.remove(Session, "do_orm_execute", _compiles_for_sql_server)


_counter = itertools.count(1)


def future(hours: int = 48) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).replace(
        minute=0, second=0, microsecond=0
    ).isoformat()


class Account:
    def __init__(self, client, role: str, **extra):
        n = next(_counter)
        self.email = f"{role}{n}@example.com"
        self.password = "password123"
        body = {"email": self.email, "password": self.password, "role": role}
        if role == "rider":
            body["display_name"] = extra.get("display_name", f"Rider {n}")
        else:
            body["business_name"] = extra.get("business_name", f"Shop {n}")
            body["location"] = extra.get("location", "Tbilisi")

        response = client.post("/api/auth/register", json=body)
        assert response.status_code == 201, response.text
        self.user = response.json()

        response = client.post(
            "/api/auth/login", json={"email": self.email, "password": self.password}
        )
        assert response.status_code == 200, response.text
        self.token = response.json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
        self.id = self.user["id"]


@pytest.fixture()
def rider(client):
    return Account(client, "rider")


@pytest.fixture()
def rider2(client):
    return Account(client, "rider")


@pytest.fixture()
def shop(client):
    return Account(client, "shop")


@pytest.fixture()
def shop2(client):
    return Account(client, "shop")
