import os
import secrets
from pathlib import Path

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
        "http://localhost:5173",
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
    access_token_expire_minutes: int = 60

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
