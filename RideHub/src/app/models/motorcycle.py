from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Unicode,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class Motorcycle(IdMixin, Base):
    __tablename__ = "motorcycles"

    __table_args__ = (
        CheckConstraint(
            "year BETWEEN 1885 AND 9999",
            name="year",
        ),
        CheckConstraint("mileage >= 0", name="mileage"),
        UniqueConstraint(
            "id",
            "rider_id",
            name="uq_motorcycles_id_rider",
        ),
    )

    rider_id: Mapped[int] = mapped_column(
        ForeignKey("rider_profiles.id"),
        index=True,
    )
    make: Mapped[str] = mapped_column(Unicode(100))
    model: Mapped[str] = mapped_column(Unicode(100))
    year: Mapped[int]
    mileage: Mapped[int] = mapped_column(server_default=text("0"))
    image_url: Mapped[str | None] = mapped_column(Unicode(2048))