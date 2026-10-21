from sqlalchemy import ForeignKey, String, Unicode, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin


class Post(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "posts"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    content: Mapped[str] = mapped_column(Unicode())
    image_url: Mapped[str | None] = mapped_column(Unicode(2048))


class Comment(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "comments"

    post_id: Mapped[int] = mapped_column(
        ForeignKey("posts.id"),
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    content: Mapped[str] = mapped_column(Unicode())


class Reaction(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "reactions"

    __table_args__ = (
        UniqueConstraint(
            "post_id",
            "user_id",
            name="uq_reactions_post_user",
        ),
    )

    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id"))
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    reaction_type: Mapped[str] = mapped_column(String(30))