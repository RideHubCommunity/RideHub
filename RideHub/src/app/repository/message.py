from sqlalchemy import and_, or_, select, update
from sqlalchemy.orm import Session

from app.models.message import Message
from app.repository.common import paginate, user_cards
from app.schemas.message import MessageFilters


def _message_query():
    senders = user_cards()
    recipients = user_cards()

    statement = (
        select(
            Message,
            *[c.label(f"s_{c.name}") for c in senders.c],
            *[c.label(f"r_{c.name}") for c in recipients.c],
        )
        .join(senders, senders.c.card_user_id == Message.sender_id)
        .join(recipients, recipients.c.card_user_id == Message.recipient_id)
    )
    return statement


def list_messages(db: Session, user_id: int, filters: MessageFilters):
    statement = _message_query()

    if filters.other_user_id is None:
        statement = statement.where(
            or_(Message.sender_id == user_id, Message.recipient_id == user_id)
        )
    else:
        other = filters.other_user_id
        statement = statement.where(
            or_(
                and_(Message.sender_id == user_id, Message.recipient_id == other),
                and_(Message.sender_id == other, Message.recipient_id == user_id),
            )
        )

    statement = statement.order_by(Message.created_at.desc(), Message.id.desc())
    return paginate(db, statement, filters)


def get_message_row(db: Session, message_id: int):
    return db.execute(
        _message_query().where(Message.id == message_id)
    ).one_or_none()


def mark_read(db: Session, user_id: int, other_user_id: int) -> None:
    db.execute(
        update(Message)
        .where(
            Message.sender_id == other_user_id,
            Message.recipient_id == user_id,
            Message.is_read == False,  # noqa: E712
        )
        .values(is_read=True),
        execution_options={"synchronize_session": False},
    )
