from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Unicode,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Date, Time

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin
from datetime import date as DateValue, time as TimeValue


class Appointment(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "appointments"

    __table_args__ = (
        CheckConstraint(
            "status IN "
            "('pending', 'confirmed', 'declined', 'completed', 'cancelled')",
            name="status",
        ),
        CheckConstraint("final_mileage >= 0", name="final_mileage"),
        CheckConstraint("final_cost >= 0", name="final_cost"),
        ForeignKeyConstraint(
            ["motorcycle_id", "rider_id"],
            ["motorcycles.id", "motorcycles.rider_id"],
        ),
        ForeignKeyConstraint(
            ["service_id", "shop_id"],
            ["mechanic_services.id", "mechanic_services.shop_id"],
        ),
        ForeignKeyConstraint(
            ["availability_id", "shop_id"],
            ["availability_slots.id", "availability_slots.shop_id"],
        ),
        ForeignKeyConstraint(
            ["mechanic_id", "shop_id"],
            ["mechanic_profiles.id", "mechanic_profiles.shop_id"],
        ),
        UniqueConstraint(
            "id",
            "rider_id",
            "shop_id",
            name="uq_appointments_id_rider_shop",
        ),
        UniqueConstraint(
            "id",
            "motorcycle_id",
            name="uq_appointments_id_motorcycle",
        ),
        Index(
            "uq_appointments_reserved_slot",
            "availability_id",
            unique=True,
            mssql_where=text(
                "status IN ('pending', 'confirmed', 'completed')"
            ),
        ),
    )

    rider_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    shop_id: Mapped[int] = mapped_column(
        ForeignKey("mechanic_shops.id"),
        index=True,
    )
    motorcycle_id: Mapped[int] = mapped_column(index=True)
    service_id: Mapped[int] = mapped_column(index=True)
    availability_id: Mapped[int] = mapped_column(index=True)

    mechanic_id: Mapped[int | None] = mapped_column(index=True)
    date: Mapped[DateValue] = mapped_column(Date)
    time: Mapped[TimeValue] = mapped_column(Time)

    notes: Mapped[str | None] = mapped_column(Unicode())
    status: Mapped[str] = mapped_column(
        String(20),
        server_default=text("'pending'"),
    )
    completion_notes: Mapped[str | None] = mapped_column(Unicode())
    final_mileage: Mapped[int | None]
    final_cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))


class Review(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "reviews"

    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="rating"),
        ForeignKeyConstraint(
            ["appointment_id", "rider_id", "shop_id"],
            [
                "appointments.id",
                "appointments.rider_id",
                "appointments.shop_id",
            ],
        ),
    )

    appointment_id: Mapped[int] = mapped_column(unique=True)
    rider_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    shop_id: Mapped[int] = mapped_column(
        ForeignKey("mechanic_shops.id"),
        index=True,
    )
    rating: Mapped[int]
    comment: Mapped[str | None] = mapped_column(Unicode())