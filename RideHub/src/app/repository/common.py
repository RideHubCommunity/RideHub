from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.mechanic import MechanicShop
from app.models.profile import RiderProfile
from app.models.user import User
from app.schemas.common import Pagination


def user_cards():
    return (
        select(
            User.id.label("card_user_id"),
            User.role.label("card_role"),
            case(
                (User.role == "rider", RiderProfile.display_name),
                else_=MechanicShop.business_name,
            ).label("card_display_name"),
            case(
                (User.role == "rider", RiderProfile.profile_picture),
                else_=MechanicShop.image_url,
            ).label("card_avatar_url"),
            case(
                (User.role == "rider", RiderProfile.id),
                else_=MechanicShop.id,
            ).label("card_profile_id"),
        )
        .outerjoin(RiderProfile, RiderProfile.user_id == User.id)
        .outerjoin(MechanicShop, MechanicShop.user_id == User.id)
        .subquery()
    )


def paginate(db: Session, statement, paging: Pagination):
    # Remove ordering from the count subquery for SQL Server.
    total = db.scalar(
        select(func.count()).select_from(
            statement.order_by(None).subquery()
        )
    )

    rows = db.execute(
        statement
        .offset((paging.page - 1) * paging.limit)
        .limit(paging.limit)
    ).all()

    return rows, int(total or 0)


def literal_contains(column, value: str):
    # Escape SQL LIKE wildcards, including SQL Server's "[".
    escaped = value.replace("/", "//").replace("%", "/%")
    escaped = escaped.replace("_", "/_").replace("[", "/[")

    return column.ilike(f"%{escaped}%", escape="/")