from sqlalchemy import CheckConstraint, String, Unicode
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import CreatedAtMixin, IdMixin


class User(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "users"

    __table_args__ = (
        CheckConstraint(
            "role IN ('rider', 'shop')",
            name="role",
        ),
    )

    email: Mapped[str] = mapped_column(
        Unicode(254, collation="Latin1_General_100_CI_AS"),
        unique=True,
    )
    password_hash: Mapped[str] = mapped_column(String(512))
    role: Mapped[str] = mapped_column(String(20))