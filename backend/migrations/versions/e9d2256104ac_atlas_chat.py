"""Persist each exchange with its owner's account."""
from alembic import op
import sqlalchemy as sa

revision = "e9d2256104ac"
down_revision = "d73f94b23b10"


def upgrade():
    op.create_table(
        "atlas_turns",
        sa.Column("id", sa.BigInteger, primary_key=True),
        sa.Column("user_id", sa.Uuid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question", sa.String(500), nullable=False),
        sa.Column("answer", sa.Text, nullable=False),
        sa.Column("month", sa.Date, nullable=False),
        sa.Column("intent", sa.String(32), nullable=False),
        sa.Column("category", sa.String(40)),
        sa.Column("href", sa.String(300)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_atlas_owner_turn", "atlas_turns", ["user_id", "id"])


def downgrade():
    op.drop_table("atlas_turns")
