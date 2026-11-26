"""seed demo data (riders, shops, bookings, posts, listings...)

Revision ID: 9e8f7a6b5c4d
Revises: 7c1d2e3f4a5b
Create Date: 2026-10-21 06:30:00.000000

Fills an EMPTY database with connected demo data so the app can be tested
right after `alembic upgrade head`. If any users already exist it does
nothing. Dates are relative to the day it runs (bookable slots are always in
the next two weeks).

Every demo account uses the password  Password123!
  riders: giorgi@ / ana@ / luka@ / nino@ / dato@ridehub.test
  shops:  garage@ / saburtalo@ / rustavi@ridehub.test

To get fresh data later:  python -m app.seed --reset
"""
from typing import Sequence, Union

from alembic import context, op
from sqlalchemy import func, select
from sqlalchemy.orm import Session


# revision identifiers, used by Alembic.
revision: str = '9e8f7a6b5c4d'
down_revision: Union[str, Sequence[str], None] = '7c1d2e3f4a5b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def seed_if_empty(connection) -> bool:
    from app.models.user import User
    from app.seed import seed

    # Joins the migration's transaction; seed()'s commit doesn't end it.
    with Session(bind=connection, join_transaction_mode="create_savepoint") as db:
        if db.scalar(select(func.count(User.id))):
            return False
        seed(db)
        return True


def upgrade() -> None:
    """Upgrade schema."""
    if context.is_offline_mode():
        print("-- demo data is not included in --sql output; run: python -m app.seed")
        return
    if seed_if_empty(op.get_bind()):
        print("Seeded demo data. Log in with giorgi@ridehub.test / Password123!")
    else:
        print("Database already has users; demo data not added.")


def downgrade() -> None:
    """Downgrade schema."""
    # Data only: the previous revision's tables stay. To wipe rows use
    #   python -m app.seed --reset   (reseeds) or drop the database.
    pass
