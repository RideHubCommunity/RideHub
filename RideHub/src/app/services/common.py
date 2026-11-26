from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.schemas.common import UserSummary


def user_summary(row) -> UserSummary:
    return UserSummary(
        id=row.card_user_id,
        role=row.card_role,
        display_name=row.card_display_name,
        avatar_url=row.card_avatar_url,
        profile_id=row.card_profile_id,
    )


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime) -> datetime:
    # SQL Server returns aware datetimes; some drivers return naive UTC.
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found.")


def forbidden(detail: str) -> HTTPException:
    return HTTPException(status_code=403, detail=detail)


def bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=400, detail=detail)


def conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=409, detail=detail)


def commit(db: Session, conflict_detail: str = "Request conflicts with existing data.") -> None:
    """Commit, turning unique/foreign-key violations into a 409.

    The services check the common cases first; this covers races
    (e.g. two riders booking the same slot at the same moment).
    """
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise conflict(conflict_detail)
