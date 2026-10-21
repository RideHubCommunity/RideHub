from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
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
from app.models.common import CreatedAtMixin, IdMixin


class MarketplaceListing(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "marketplace_listings"

    __table_args__ = (
        CheckConstraint("price > 0", name="price"),
        CheckConstraint(
            "[condition] IN ('new', 'like_new', 'good', 'fair')",
            name="condition",
        ),
        CheckConstraint(
            "status IN ('active', 'sold')",
            name="status",
        ),
    )

    seller_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )
    title: Mapped[str] = mapped_column(Unicode(200))
    description: Mapped[str | None] = mapped_column(Unicode())
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    condition: Mapped[str] = mapped_column(String(20))
    category: Mapped[str] = mapped_column(Unicode(100))
    compatibility: Mapped[str | None] = mapped_column(Unicode(500))
    location: Mapped[str] = mapped_column(Unicode(200))
    photo_url: Mapped[str | None] = mapped_column(Unicode(2048))
    status: Mapped[str] = mapped_column(
        String(20),
        server_default=text("'active'"),
    )


class SavedListing(IdMixin, Base):
    __tablename__ = "saved_listings"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "listing_id",
            name="uq_saved_listings_user_listing",
        ),
    )

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    listing_id: Mapped[int] = mapped_column(
        ForeignKey("marketplace_listings.id"),
        index=True,
    )
    saved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=text(
            "TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')"
        ),
    )