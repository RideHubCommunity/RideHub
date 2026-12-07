"""Password hashing and JWT access tokens."""

import uuid
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from app.core.settings import settings


# Argon2 is the current recommended password hash (pwdlib default).
password_hash = PasswordHash.recommended()

# Used to spend the same time verifying when the email doesn't exist,
# so login timing doesn't reveal which emails are registered.
_DUMMY_HASH = password_hash.hash("not-a-real-password")


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str | None) -> bool:
    if hashed is None:
        password_hash.verify(password, _DUMMY_HASH)
        return False

    try:
        return password_hash.verify(password, hashed)
    except Exception:
        return False


def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "role": role,
        "jti": uuid.uuid4().hex,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }

    return jwt.encode(
        payload,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )


def decode_access_token(token: str) -> dict:
    """Return the token payload. Raises jwt.PyJWTError if invalid or expired."""
    return jwt.decode(
        token,
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
        options={"require": ["sub", "jti", "exp"]},
    )

# The refresh token lives in a cookie with this name. The browser sends it only
# to addresses under /api/auth (login, refresh and logout).
REFRESH_COOKIE = "ridehub_refresh"
REFRESH_COOKIE_PATH = "/api/auth"


def new_refresh_token() -> str:
    # 256 random bits, so nobody can guess one.
    return secrets.token_urlsafe(32)


def hash_refresh_token(token: str) -> str:
    # The database keeps only this hash, so a copy of the database can't be used to log in.
    # SHA-256 is enough here because the token is random, unlike a password.
    return hashlib.sha256(token.encode()).hexdigest()