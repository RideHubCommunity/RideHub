from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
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



class RefreshToken(IdMixin, Base):
    """Refresh tokens. Only a SHA-256 hash of each token is stored.

    Every refresh swaps the token for a new one (rotation), and all tokens from
    one login share a family_id. If a token that was already used comes back,
    someone may have copied it, so the whole family is deleted and that login ends.
    Deleting the account deletes its rows too
    """

    __tablename__ = "refresh_tokens"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )
    family_id: Mapped[str] = mapped_column(String(32), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
    )
    # Set when the token is swapped for a new one. A used token never works again.
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))