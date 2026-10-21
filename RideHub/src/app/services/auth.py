from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.auth import create_access_token, hash_password, verify_password
from app.core.dependencies import AuthContext
from app.models.mechanic import MechanicShop
from app.models.profile import RiderProfile
from app.models.token import RevokedToken
from app.models.user import User
from app.schemas.user import (
    LoginRequest,
    RiderRegisterRequest,
    ShopRegisterRequest,
    TokenResponse,
    UserRead,
)
from app.services.common import commit, conflict, utcnow


EMAIL_TAKEN = "Email address already registered."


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


def login(db: Session, body: LoginRequest) -> TokenResponse:
    user = find_user_by_email(db, body.email)

    if not verify_password(body.password, user.password_hash if user else None):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return TokenResponse(
        access_token=create_access_token(user.id, user.role),
        user=UserRead.model_validate(user),
    )


def logout(db: Session, auth: AuthContext) -> None:
    # Remove rows for tokens that have expired anyway, then revoke this one.
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < utcnow()))
    db.add(RevokedToken(jti=auth.jti, expires_at=auth.expires_at))
    commit(db, "Token is already logged out.")
