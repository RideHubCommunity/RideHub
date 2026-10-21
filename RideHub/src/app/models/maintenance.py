from datetime import date
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    Unicode,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class MaintenanceRecord(IdMixin, Base):
    __tablename__ = "maintenance_records"

    __table_args__ = (
        CheckConstraint("mileage >= 0", name="mileage"),
        CheckConstraint("cost >= 0", name="cost"),
        ForeignKeyConstraint(
            ["appointment_id", "motorcycle_id"],
            ["appointments.id", "appointments.motorcycle_id"],
        ),
        # At most one record per appointment. Filtered, because SQL Server
        # treats NULLs as equal in a plain unique index.
        Index(
            "uq_maintenance_records_appointment",
            "appointment_id",
            unique=True,
            mssql_where=text("appointment_id IS NOT NULL"),
        ),
    )

    motorcycle_id: Mapped[int] = mapped_column(
        ForeignKey("motorcycles.id"),
        index=True,
    )
    appointment_id: Mapped[int | None] = mapped_column(index=True)
    service_type: Mapped[str] = mapped_column(Unicode(150))
    service_date: Mapped[date] = mapped_column(Date)
    mileage: Mapped[int | None]
    cost: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    notes: Mapped[str | None] = mapped_column(Unicode())


class MaintenanceReminder(IdMixin, Base):
    __tablename__ = "maintenance_reminders"

    __table_args__ = (
        CheckConstraint(
            "due_date IS NOT NULL OR due_mileage IS NOT NULL",
            name="due_target",
        ),
        CheckConstraint("due_mileage >= 0", name="due_mileage"),
    )

    motorcycle_id: Mapped[int] = mapped_column(
        ForeignKey("motorcycles.id"),
        index=True,
    )
    title: Mapped[str] = mapped_column(Unicode(200))
    due_date: Mapped[date | None] = mapped_column(Date)
    due_mileage: Mapped[int | None]
    completed: Mapped[bool] = mapped_column(
        Boolean,
        server_default=text("0"),
    )