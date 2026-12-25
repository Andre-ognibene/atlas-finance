"""create accounts table

Revision ID: a7d3e9b14c52
Revises: c2f81c0321bf
Create Date: 2026-11-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a7d3e9b14c52'
down_revision: Union[str, Sequence[str], None] = 'c2f81c0321bf'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('accounts',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('user_id', sa.Uuid(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('account_type', sa.String(length=30), nullable=False),
    sa.Column('institution', sa.String(length=100), nullable=True),
    sa.Column('initial_balance', sa.Numeric(precision=14, scale=2), server_default='0.00', nullable=False),
    sa.Column('currency', sa.String(length=3), server_default='BRL', nullable=False),
    sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("account_type IN ('checking', 'savings', 'cash', 'digital_wallet')", name='ck_accounts_account_type'),
    sa.CheckConstraint("currency = 'BRL'", name='ck_accounts_currency'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id', 'name', name='uq_accounts_user_id_name')
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('accounts')
