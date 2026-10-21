from logging.config import fileConfig

from alembic import context

import app.models  # Registers all 23 models.
from app.core.database import Base, build_database_url, engine


config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=build_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # One-command setup: create the RideHub database first if it doesn't
    # exist yet (connects to "master"; needs CREATE DATABASE permission,
    # which a local SQL Server Express admin has by default).
    try:
        from app.core.create_database import create_database

        create_database()
    except Exception as exc:  # e.g. no rights on master: DB must exist already
        print(f"Skipping automatic database creation: {type(exc).__name__}")

    try:
        with engine.connect() as connection:
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                compare_type=True,
            )

            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()