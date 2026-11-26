from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.group import Group, GroupMember
from app.models.profile import RiderProfile
from app.repository import cleanup
from app.repository import group as repository
from app.schemas.group import (
    GroupCreate,
    GroupFilters,
    GroupMemberRead,
    GroupRead,
    GroupUpdate,
)
from app.services.common import commit, conflict, forbidden, not_found


def _group_response(row) -> GroupRead:
    group = row.Group

    return GroupRead(
        id=group.id,
        owner_id=group.owner_id,
        name=group.name,
        description=group.description,
        location=group.location,
        member_count=row.member_count,
        created_at=group.created_at,
    )


def list_groups(db: Session, filters: GroupFilters):
    rows, total = repository.list_groups(db, filters)
    return [_group_response(row) for row in rows], total


def get_group(db: Session, group_id: int) -> GroupRead:
    row = repository.get_group(db, group_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Group not found.",
        )

    return _group_response(row)

# ---------- writes (rider accounts only) ----------

def _own_group(db: Session, rider: RiderProfile, group_id: int) -> Group:
    group = db.get(Group, group_id)
    if group is None:
        raise not_found("Group")
    if group.owner_id != rider.id:
        raise forbidden("Only the group owner can change this group.")
    return group


def create_group(db: Session, rider: RiderProfile, body: GroupCreate) -> GroupRead:
    group = Group(owner_id=rider.id, **body.model_dump())
    db.add(group)
    commit(db)
    return get_group(db, group.id)


def update_group(
    db: Session, rider: RiderProfile, group_id: int, body: GroupUpdate
) -> GroupRead:
    group = _own_group(db, rider, group_id)
    for field, value in body.changes().items():
        setattr(group, field, value)
    commit(db)
    return get_group(db, group.id)


def delete_group(db: Session, rider: RiderProfile, group_id: int) -> None:
    group = _own_group(db, rider, group_id)
    cleanup.delete_groups(db, [group.id])
    commit(db)


def join_group(db: Session, rider: RiderProfile, group_id: int) -> GroupMemberRead:
    if db.get(Group, group_id) is None:
        raise not_found("Group")
    if repository.get_membership(db, group_id, rider.id) is not None:
        raise conflict("You are already a member of this group.")

    member = GroupMember(group_id=group_id, rider_id=rider.id)
    db.add(member)
    commit(db, "You are already a member of this group.")
    db.refresh(member)
    return GroupMemberRead.model_validate(member)


def leave_group(db: Session, rider: RiderProfile, group_id: int) -> None:
    if db.get(Group, group_id) is None:
        raise not_found("Group")

    membership = repository.get_membership(db, group_id, rider.id)
    if membership is None:
        raise not_found("Membership")

    db.delete(membership)
    commit(db)
