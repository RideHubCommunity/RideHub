from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.common import IdMixin


class RevokedToken(IdMixin, Base):
    """JWT ids (jti) that were logged out before they expired.

    JWTs are stateless, so logout works by remembering the token's id
    until its normal expiry time. Expired rows are cleaned up on logout.
    """

    __tablename__ = "revoked_tokens"

    jti: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
    )
