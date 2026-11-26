from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import hash_password, verify_password
from app.models.mechanic import MechanicShop
from app.models.profile import RiderProfile
from app.models.user import User
from app.repository import cleanup
from app.schemas.user import UserRead, UserUpdate
from app.services.auth import EMAIL_TAKEN, find_user_by_email
from app.services.common import bad_request, commit, conflict


def update_me(db: Session, user: User, body: UserUpdate) -> UserRead:
    if not verify_password(body.current_password, user.password_hash):
        raise bad_request("Current password is incorrect.")

    if "email" in body.model_fields_set and body.email != user.email:
        if find_user_by_email(db, body.email) is not None:
            raise conflict(EMAIL_TAKEN)
        user.email = body.email

    if "new_password" in body.model_fields_set:
        user.password_hash = hash_password(body.new_password)

    commit(db, EMAIL_TAKEN)
    return UserRead.model_validate(user)


def delete_me(db: Session, user: User) -> None:
    if user.role == "rider":
        rider = db.scalar(select(RiderProfile).where(RiderProfile.user_id == user.id))
        if rider is not None:
            cleanup.delete_rider_account(db, user, rider)
    else:
        shop = db.scalar(select(MechanicShop).where(MechanicShop.user_id == user.id))
        if shop is not None:
            cleanup.delete_shop_account(db, user, shop)

    db.delete(user)
    commit(db)
