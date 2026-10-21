from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Unicode,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class RiderProfile(IdMixin, Base):
    __tablename__ = "rider_profiles"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        unique=True,
    )
    display_name: Mapped[str] = mapped_column(Unicode(100))
    bio: Mapped[str | None] = mapped_column(Unicode())
    location: Mapped[str | None] = mapped_column(Unicode(200))
    profile_picture: Mapped[str | None] = mapped_column(Unicode(2048))
    riding_experience: Mapped[str | None] = mapped_column(Unicode(100))


class MechanicProfile(IdMixin, Base):
    __tablename__ = "mechanic_profiles"

    __table_args__ = (
        CheckConstraint(
            "years_experience >= 0",
            name="years_experience",
        ),
        UniqueConstraint(
            "id",
            "shop_id",
            name="uq_mechanic_profiles_id_shop",
        ),
    )

    shop_id: Mapped[int] = mapped_column(
        ForeignKey("mechanic_shops.id"),
        index=True,
    )
    display_name: Mapped[str] = mapped_column(Unicode(100))
    years_experience: Mapped[int | None]
    bio: Mapped[str | None] = mapped_column(Unicode())