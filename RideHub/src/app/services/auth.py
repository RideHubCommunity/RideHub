import math

from datetime import timedelta
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.auth import (
    create_access_token,
    hash_password,
    hash_refresh_token,
    new_refresh_token,
    verify_password,
)
from app.core.dependencies import AuthContext
from app.core.rate_limit import login_limiter
from app.core.settings import settings
from app.models.mechanic import MechanicShop
from app.models.profile import RiderProfile
from app.models.token import RefreshToken, RevokedToken
from app.models.user import User
from app.schemas.user import (
    LoginRequest,
    RiderRegisterRequest,
    ShopRegisterRequest,
    TokenResponse,
    UserRead,
)
from app.services.common import as_utc, commit, conflict, utcnow


EMAIL_TAKEN = "Email address already registered."
SESSION_ENDED = "Your session has ended. Please log in again."


def find_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email))


def register(
    db: Session,
    body: RiderRegisterRequest | ShopRegisterRequest,
) -> UserRead:
    if find_user_by_email(db, body.email) is not None:
        raise conflict(EMAIL_TAKEN)

    user = User(
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
    )
    db.add(user)
    db.flush()  # get user.id for the profile row

    # Signup creates the matching profile in the same transaction.
    if isinstance(body, RiderRegisterRequest):
        db.add(RiderProfile(user_id=user.id, display_name=body.display_name))
    else:
        db.add(
            MechanicShop(
                user_id=user.id,
                business_name=body.business_name,
                location=body.location,
            )
        )

    commit(db, EMAIL_TAKEN)
    db.refresh(user)  # load server-generated created_at
    return UserRead.model_validate(user)


def _issue_tokens(db: Session, user: User, family_id: str) -> tuple[TokenResponse, str]:
    """A new access token, plus a new refresh token in the given login's family."""
    tokens = TokenResponse(
        access_token=create_access_token(user.id, user.role),
        user=UserRead.model_validate(user),
    )

    refresh_token = new_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            family_id=family_id,
            token_hash=hash_refresh_token(refresh_token),
            expires_at=utcnow() + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    commit(db)
    return tokens, refresh_token


def login(db: Session, body: LoginRequest, client_ip: str) -> tuple[TokenResponse, str]:
    # Wrong passwords are counted per email and per computer (app.core.rate_limit).
    limit_key = f"{body.email}|{client_ip}"
    wait = login_limiter.seconds_blocked(limit_key)
    if wait:
        minutes = math.ceil(wait / 60)
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed login attempts. Try again in {minutes} minute{'' if minutes == 1 else 's'}.",
            headers={"Retry-After": str(wait)},
        )

    user = find_user_by_email(db, body.email)

    if not verify_password(body.password, user.password_hash if user else None):
        login_limiter.add_failure(limit_key)
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    login_limiter.clear(limit_key)

    # Remove refresh tokens that have expired anyway. Each login starts a new family.
    db.execute(delete(RefreshToken).where(RefreshToken.expires_at < utcnow()))
    return _issue_tokens(db, user, family_id=uuid4().hex)
    user = find_user_by_email(db, body.email)

    if not verify_password(body.password, user.password_hash if user else None):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Remove refresh tokens that have expired anyway. Each login starts a new family.
    db.execute(delete(RefreshToken).where(RefreshToken.expires_at < utcnow()))
    return _issue_tokens(db, user, family_id=uuid4().hex)


def refresh(db: Session, refresh_token: str | None) -> tuple[TokenResponse, str]:
    if not refresh_token:
        raise HTTPException(status_code=401, detail=SESSION_ENDED)

    row = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(refresh_token)
        )
    )
    if row is None or as_utc(row.expires_at) <= utcnow():
        raise HTTPException(status_code=401, detail=SESSION_ENDED)

    # Mark the token as used. "used_at IS NULL" makes this safe when the same token
    # arrives twice at the same moment: only one of the two requests can win.
    marked = db.execute(
        update(RefreshToken)
        .where(RefreshToken.id == row.id, RefreshToken.used_at.is_(None))
        .values(used_at=utcnow())
    )
    if marked.rowcount == 0:
        # The token was already used once, so a copy of it is being replayed.
        # End that whole login by deleting every token in its family.
        db.execute(delete(RefreshToken).where(RefreshToken.family_id == row.family_id))
        commit(db)
        raise HTTPException(status_code=401, detail=SESSION_ENDED)

    user = db.get(User, row.user_id)
    return _issue_tokens(db, user, row.family_id)


def logout(db: Session, auth: AuthContext, refresh_token: str | None) -> None:
    # End the refresh token's whole login, so the cookie can't be used again.
    if refresh_token:
        family_id = db.scalar(
            select(RefreshToken.family_id).where(
                RefreshToken.token_hash == hash_refresh_token(refresh_token),
                RefreshToken.user_id == auth.user.id,
            )
        )
        if family_id is not None:
            db.execute(delete(RefreshToken).where(RefreshToken.family_id == family_id))

    # Remove rows for tokens that have expired anyway, then revoke this access token.
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < utcnow()))
    db.add(RevokedToken(jti=auth.jti, expires_at=auth.expires_at))
    commit(db, "Token is already logged out.")