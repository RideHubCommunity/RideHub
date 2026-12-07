"""add the ugur@ridehub.test demo rider to already-seeded databases

Revision ID: c4d5e6f7a8b9
Revises: b3c4d5e6f7a8
Create Date: 2026-12-06 03:00:00.000000

New databases get Ugur from the normal seed (app.seed). This migration only
adds him to databases that were seeded before he existed, and only if they
hold the demo data (giorgi@ridehub.test), so a real database never gets a
test account. Password: Password123!
"""
from typing import Sequence, Union

from alembic import context, op
from sqlalchemy import select
from sqlalchemy.orm import Session


# revision identifiers, used by Alembic.
revision: str = 'c4d5e6f7a8b9'
down_revision: Union[str, Sequence[str], None] = 'b3c4d5e6f7a8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def add_ugur_if_demo(connection) -> bool:
    from app.models.user import User
    from app.seed import ensure_ugur

    # Joins the migration's transaction, like the seed migration.
    with Session(bind=connection, join_transaction_mode="create_savepoint") as db:
        if db.scalar(select(User.id).where(User.email == "giorgi@ridehub.test")) is None:
            return False
        return ensure_ugur(db)


def upgrade() -> None:
    """Upgrade schema."""
    if context.is_offline_mode():
        return
    if add_ugur_if_demo(op.get_bind()):
        print("Added demo rider ugur@ridehub.test / Password123!")


def downgrade() -> None:
    """Downgrade schema."""
    # Data only. Delete the account from Settings in the app if you don't want it.
    pass
