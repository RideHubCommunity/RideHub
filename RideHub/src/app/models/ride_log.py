from datetime import date
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    ForeignKeyConstraint,
    Numeric,
    Unicode,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class RideLog(IdMixin, Base):
    __tablename__ = "ride_logs"

    __table_args__ = (
        CheckConstraint("distance >= 0", name="distance"),
        ForeignKeyConstraint(
            ["motorcycle_id", "rider_id"],
            ["motorcycles.id", "motorcycles.rider_id"],
        ),
    )

    rider_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    motorcycle_id: Mapped[int] = mapped_column(index=True)
    title: Mapped[str] = mapped_column(Unicode(200))
    ride_date: Mapped[date] = mapped_column(Date)
    distance: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    notes: Mapped[str | None] = mapped_column(Unicode())