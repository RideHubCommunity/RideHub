from sqlalchemy import Boolean, ForeignKey, Index, Unicode, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin


class Message(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "messages"

    __table_args__ = (
        Index(
            "ix_messages_conversation",
            "sender_id",
            "recipient_id",
            "created_at",
        ),
    )

    sender_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    recipient_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    listing_id: Mapped[int | None] = mapped_column(
        ForeignKey("marketplace_listings.id"),
        index=True,
    )
    content: Mapped[str] = mapped_column(Unicode())
    is_read: Mapped[bool] = mapped_column(
        Boolean,
        server_default=text("0"),
    )