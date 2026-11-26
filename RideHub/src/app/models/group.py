from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Unicode, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin


class Group(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "groups"

    owner_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(Unicode(150))
    description: Mapped[str | None] = mapped_column(Unicode())
    location: Mapped[str | None] = mapped_column(Unicode(200))


class GroupMember(IdMixin, Base):
    __tablename__ = "group_members"

    __table_args__ = (
        UniqueConstraint(
            "group_id",
            "rider_id",
            name="uq_group_members_group_rider",
        ),
    )

    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id"))
    rider_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=text(
            "TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')"
        ),
    )