import os
import secrets
from pathlib import Path
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]

# <project root>/.env, no matter which folder the app is started from.
ENV_FILE = PROJECT_ROOT / ".env"

# Used only when JWT_SECRET_KEY isn't set: a random key generated on first
# start and kept on this machine (git-ignored), so tokens survive restarts
# but no key ever lives in the source code.
JWT_SECRET_FILE = PROJECT_ROOT / ".jwt_secret"
MIN_SECRET_LENGTH = 32


def load_or_create_secret(path: Path) -> str:
    try:
        existing = path.read_text(encoding="utf-8").strip()
        if len(existing) >= MIN_SECRET_LENGTH:
            return existing
    except FileNotFoundError:
        pass

    key = secrets.token_urlsafe(64)
    path.write_text(key + "\n", encoding="utf-8")
    try:
        os.chmod(path, 0o600)  # owner-only where the OS supports it
    except OSError:
        pass
    return key


class Settings(BaseSettings):
    # Reads the project's .env directly, so it also works outside VS Code.
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    db_server: str = r"localhost\SQLEXPRESS"
    db_name: str = "RideHub"
    db_driver: str = "ODBC Driver 18 for SQL Server"

    cors_origins: list[str] = [
        "http://localhost:3000",
    ]

    db_trusted_connection: bool = True
    db_username: str = ""
    db_password: SecretStr = SecretStr("")

    db_encrypt: bool = True
    db_trust_server_certificate: bool = True

    # JWT signing key. Set JWT_SECRET_KEY (32+ characters), e.g.
    #   python -c "import secrets; print(secrets.token_urlsafe(64))"
    # If it's not set, a random per-machine key is generated (see above).
    jwt_secret_key: SecretStr | None = None
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # ---- Email notifications ----
    # Off by default: emails are written to the log instead of being sent, so
    # the app runs without a mail server. Docker Compose turns it on and points
    # it at Mailpit (a fake inbox at http://localhost:8025).
    email_enabled: bool = False
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    # "none" (Mailpit, local), "starttls" (port 587, e.g. Gmail) or "ssl" (port 465)
    smtp_security: Literal["none", "starttls", "ssl"] = "none"
    smtp_timeout_seconds: float = 10
    email_from: str = "RideHub <no-reply@ridehub.test>"
    # Used for the links inside emails and to show appointment times in local time.
    frontend_url: str = "http://localhost:3000"
    email_timezone: str = "Asia/Tbilisi"

    @field_validator("email_timezone")
    @classmethod
    def _check_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError(f"EMAIL_TIMEZONE {value!r} is not a known time zone, e.g. Asia/Tbilisi.")
        return value

    @field_validator("jwt_secret_key", mode="before")
    @classmethod
    def _check_secret(cls, value):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None  # unset or "JWT_SECRET_KEY=" -> generated key
        raw = value.get_secret_value() if isinstance(value, SecretStr) else str(value)
        if len(raw) < MIN_SECRET_LENGTH:
            raise ValueError(
                f"JWT_SECRET_KEY must be at least {MIN_SECRET_LENGTH} characters. "
                "Remove it to use an auto-generated key."
            )
        return raw

    @model_validator(mode="after")
    def _fill_secret(self):
        if self.jwt_secret_key is None:
            self.jwt_secret_key = SecretStr(load_or_create_secret(JWT_SECRET_FILE))
        return self

settings = Settings()
