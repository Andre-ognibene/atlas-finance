"""Shared login attempt counters."""
from alembic import op
import sqlalchemy as sa

revision = "d73f94b23b10"
down_revision = "491ada3f15ed"


def upgrade():
    op.create_table(
        "login_attempts",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("expires", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
    )
    op.create_index("ix_login_attempts_expires", "login_attempts", ["expires"])


def downgrade():
    op.drop_table("login_attempts")
