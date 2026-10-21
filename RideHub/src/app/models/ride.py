from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Unicode,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin


class RideEvent(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "ride_events"

    __table_args__ = (
        CheckConstraint("max_riders >= 2", name="max_riders"),
    )

    organizer_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    title: Mapped[str] = mapped_column(Unicode(200))
    description: Mapped[str | None] = mapped_column(Unicode())
    location: Mapped[str] = mapped_column(Unicode(200))
    start_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
    )
    max_riders: Mapped[int | None]


class RideParticipant(IdMixin, Base):
    __tablename__ = "ride_participants"

    __table_args__ = (
        UniqueConstraint(
            "ride_id",
            "rider_id",
            name="uq_ride_participants_ride_rider",
        ),
    )

    ride_id: Mapped[int] = mapped_column(ForeignKey("ride_events.id"))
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