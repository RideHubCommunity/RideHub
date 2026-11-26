from sqlalchemy import create_engine, text

from app.core.database import build_database_url, engine
from app.core.settings import settings


def create_database() -> None:
    master_engine = create_engine(
        build_database_url("master"),
        isolation_level="AUTOCOMMIT",
    )

    try:
        with master_engine.connect() as connection:
            database_id = connection.scalar(
                text("SELECT DB_ID(:name)"),
                {"name": settings.db_name},
            )

            if database_id is not None:
                print(f"Database already exists: {settings.db_name}")
                return

            # Database identifiers must be quoted rather than bound as values.
            database_name = (
                master_engine.dialect.identifier_preparer
                .quote_identifier(settings.db_name)
            )

            connection.exec_driver_sql(
                f"CREATE DATABASE {database_name}"
            )

            print(f"Created database: {settings.db_name}")
    finally:
        master_engine.dispose()


if __name__ == "__main__":
    create_database()

    with engine.connect() as connection:
        name = connection.scalar(text("SELECT DB_NAME()"))
        print(f"Connected successfully to: {name}")

    engine.dispose()