from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.group import Group, GroupMember
from app.repository.common import literal_contains, paginate
from app.schemas.group import GroupFilters


def _group_query():
    members = (
        select(
            GroupMember.group_id,
            func.count(GroupMember.id).label("count"),
        )
        .group_by(GroupMember.group_id)
        .subquery()
    )

    return (
        select(
            Group,
            func.coalesce(
                members.c.count, 0
            ).label("member_count"),
        )
        .outerjoin(
            members,
            members.c.group_id == Group.id,
        )
    )


def list_groups(db: Session, filters: GroupFilters):
    statement = _group_query()

    if filters.search is not None:
        statement = statement.where(
            or_(
                literal_contains(Group.name, filters.search),
                literal_contains(
                    Group.description,
                    filters.search,
                ),
            )
        )

    if filters.location is not None:
        statement = statement.where(
            literal_contains(Group.location, filters.location)
        )

    statement = statement.order_by(
        Group.created_at.desc(),
        Group.id.desc(),
    )

    return paginate(db, statement, filters)


def get_group(db: Session, group_id: int):
    return db.execute(
        _group_query().where(Group.id == group_id)
    ).one_or_none()

def get_membership(db: Session, group_id: int, rider_id: int):
    return db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.rider_id == rider_id,
        )
    )
