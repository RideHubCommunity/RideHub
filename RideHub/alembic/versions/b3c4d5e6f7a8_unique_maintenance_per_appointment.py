"""at most one maintenance record per appointment

Revision ID: b3c4d5e6f7a8
Revises: 9e8f7a6b5c4d
Create Date: 2026-10-21 06:40:00.000000

Guards against a completed appointment producing two maintenance records
(e.g. two "complete" requests racing). Filtered so manual records
(appointment_id IS NULL) are unaffected.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b3c4d5e6f7a8'
down_revision: Union[str, Sequence[str], None] = '9e8f7a6b5c4d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_index(
        'uq_maintenance_records_appointment',
        'maintenance_records',
        ['appointment_id'],
        unique=True,
        mssql_where=sa.text('appointment_id IS NOT NULL'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(
        'uq_maintenance_records_appointment',
        table_name='maintenance_records',
        mssql_where=sa.text('appointment_id IS NOT NULL'),
    )
