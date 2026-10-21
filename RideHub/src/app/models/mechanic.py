from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Unicode,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class MechanicShop(IdMixin, Base):
    __tablename__ = "mechanic_shops"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        unique=True,
    )
    business_name: Mapped[str] = mapped_column(Unicode(200))
    description: Mapped[str | None] = mapped_column(Unicode())
    location: Mapped[str] = mapped_column(Unicode(200))
    phone: Mapped[str | None] = mapped_column(Unicode(40))
    business_hours: Mapped[str | None] = mapped_column(Unicode(1000))
    supported_brands: Mapped[str | None] = mapped_column(Unicode(1000))
    is_verified: Mapped[bool] = mapped_column(
        Boolean,
        server_default=text("0"),
    )
    image_url: Mapped[str | None] = mapped_column(Unicode(2048))


class MechanicService(IdMixin, Base):
    __tablename__ = "mechanic_services"

    __table_args__ = (
        CheckConstraint("price >= 0", name="price"),
        CheckConstraint(
            "pricing_type IN ('fixed', 'starting_at', 'hourly')",
            name="pricing_type",
        ),
        UniqueConstraint(
            "id",
            "shop_id",
            name="uq_mechanic_services_id_shop",
        ),
    )

    shop_id: Mapped[int] = mapped_column(
        ForeignKey("mechanic_shops.id"),
        index=True,
    )
    name: Mapped[str] = mapped_column(Unicode(150))
    description: Mapped[str | None] = mapped_column(Unicode())
    price: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    pricing_type: Mapped[str] = mapped_column(String(20))


class AvailabilitySlot(IdMixin, Base):
    __tablename__ = "availability_slots"

    __table_args__ = (
        CheckConstraint(
            "end_time > start_time",
            name="time_range",
        ),
        UniqueConstraint(
            "shop_id",
            "start_time",
            "end_time",
            name="uq_availability_slots_shop_times",
        ),
        UniqueConstraint(
            "id",
            "shop_id",
            name="uq_availability_slots_id_shop",
        ),
    )

    shop_id: Mapped[int] = mapped_column(
        ForeignKey("mechanic_shops.id"),
        index=True,
    )
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    is_available: Mapped[bool] = mapped_column(
        Boolean,
        server_default=text("1"),
    )