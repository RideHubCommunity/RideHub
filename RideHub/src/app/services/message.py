from sqlalchemy.orm import Session

from app.models.marketplace import MarketplaceListing
from app.models.message import Message
from app.models.user import User
from app.repository import message as repository
from app.schemas.common import UserSummary
from app.schemas.message import (
    MessageCreate,
    MessageFilters,
    MessageRead,
    MessageReadRequest,
)
from app.services.common import bad_request, commit, not_found


def _card(row, prefix: str) -> UserSummary:
    return UserSummary(
        id=getattr(row, f"{prefix}_card_user_id"),
        role=getattr(row, f"{prefix}_card_role"),
        display_name=getattr(row, f"{prefix}_card_display_name"),
        avatar_url=getattr(row, f"{prefix}_card_avatar_url"),
        profile_id=getattr(row, f"{prefix}_card_profile_id"),
    )


def _response(row) -> MessageRead:
    message = row.Message
    return MessageRead(
        id=message.id,
        sender_id=message.sender_id,
        recipient_id=message.recipient_id,
        sender=_card(row, "s"),
        recipient=_card(row, "r"),
        listing_id=message.listing_id,
        content=message.content,
        created_at=message.created_at,
        is_read=message.is_read,
    )


def list_messages(db: Session, user: User, filters: MessageFilters):
    rows, total = repository.list_messages(db, user.id, filters)
    return [_response(row) for row in rows], total


def send_message(db: Session, user: User, body: MessageCreate) -> MessageRead:
    if body.recipient_id == user.id:
        raise bad_request("You can't send a message to yourself.")
    if db.get(User, body.recipient_id) is None:
        raise not_found("Recipient")
    if body.listing_id is not None and db.get(MarketplaceListing, body.listing_id) is None:
        raise not_found("Listing")

    message = Message(
        sender_id=user.id,
        recipient_id=body.recipient_id,
        listing_id=body.listing_id,
        content=body.content,
        is_read=False,
    )
    db.add(message)
    commit(db)
    return _response(repository.get_message_row(db, message.id))


def mark_conversation_read(db: Session, user: User, body: MessageReadRequest) -> None:
    if db.get(User, body.other_user_id) is None:
        raise not_found("User")

    repository.mark_read(db, user.id, body.other_user_id)
    commit(db)
