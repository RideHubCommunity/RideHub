from collections.abc import Generator
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import decode_access_token
from app.core.database import SessionLocal
from app.models.mechanic import MechanicShop
from app.models.profile import RiderProfile
from app.models.token import RevokedToken
from app.models.user import User


def get_db() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        yield session


DbSession = Annotated[Session, Depends(get_db)]


# scheme_name matches "bearerAuth" in the OpenAPI file, so Swagger's
# Authorize button works. auto_error=False lets us send our own 401
# in the usual {"detail": "..."} format.
bearer_scheme = HTTPBearer(scheme_name="bearerAuth", auto_error=False)


def _unauthorized(detail: str = "Not authenticated.") -> HTTPException:
    return HTTPException(
        status_code=401,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


@dataclass
class AuthContext:
    user: User
    jti: str
    expires_at: datetime


def _resolve_token(db: Session, token: str) -> AuthContext:
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise _unauthorized("Invalid or expired token.")

    revoked = db.scalar(
        select(RevokedToken.id).where(RevokedToken.jti == payload["jti"])
    )
    if revoked is not None:
        raise _unauthorized("Token has been logged out.")

    user = db.get(User, user_id)
    if user is None:
        # The account was deleted after this token was issued.
        raise _unauthorized("Invalid or expired token.")

    return AuthContext(
        user=user,
        jti=payload["jti"],
        expires_at=datetime.fromtimestamp(payload["exp"], tz=timezone.utc),
    )


def get_auth_context(
    db: DbSession,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(bearer_scheme)
    ],
) -> AuthContext:
    if credentials is None:
        raise _unauthorized()
    return _resolve_token(db, credentials.credentials)


def get_current_user(
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> User:
    return context.user


def get_optional_user(
    db: DbSession,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(bearer_scheme)
    ],
) -> User | None:
    """For public endpoints that do a little more when logged in.

    No token -> None. A token that is present but invalid is still a 401,
    so the client finds out its token is broken.
    """
    if credentials is None:
        return None
    return _resolve_token(db, credentials.credentials).user


Auth = Annotated[AuthContext, Depends(get_auth_context)]
CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def get_current_rider(db: DbSession, user: CurrentUser) -> RiderProfile:
    if user.role != "rider":
        raise HTTPException(
            status_code=403,
            detail="Only rider accounts can do this.",
        )

    rider = db.scalar(
        select(RiderProfile).where(RiderProfile.user_id == user.id)
    )
    if rider is None:
        raise HTTPException(
            status_code=403,
            detail="Rider profile is missing for this account.",
        )
    return rider


def get_current_shop(db: DbSession, user: CurrentUser) -> MechanicShop:
    if user.role != "shop":
        raise HTTPException(
            status_code=403,
            detail="Only shop accounts can do this.",
        )

    shop = db.scalar(
        select(MechanicShop).where(MechanicShop.user_id == user.id)
    )
    if shop is None:
        raise HTTPException(
            status_code=403,
            detail="Shop profile is missing for this account.",
        )
    return shop


CurrentRider = Annotated[RiderProfile, Depends(get_current_rider)]
CurrentShop = Annotated[MechanicShop, Depends(get_current_shop)]
