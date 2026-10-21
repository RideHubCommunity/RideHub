from sqlalchemy import MetaData, create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.settings import settings


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_name)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )

def build_database_url(database_name: str | None = None) -> URL:
    options = {
        "driver": settings.db_driver,
        "Encrypt": "yes" if settings.db_encrypt else "no",
        "TrustServerCertificate": (
            "yes" if settings.db_trust_server_certificate else "no"
        ),
    }

    username = None
    password = None

    if settings.db_trusted_connection:
        options["Trusted_Connection"] = "yes"
    else:
        username = settings.db_username
        password = settings.db_password.get_secret_value()

        if not username or not password:
            raise ValueError(
                "SQL Authentication requires DB_USERNAME and DB_PASSWORD."
            )

    return URL.create(
        drivername="mssql+pyodbc",
        host=settings.db_server,
        database=database_name or settings.db_name,
        username=username,
        password=password,
        query=options,
    )


engine = create_engine(
    build_database_url(),
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
)