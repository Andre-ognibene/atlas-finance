import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Uuid,
    func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class TransactionType(str, enum.Enum):
    INCOME = "income"
    EXPENSE = "expense"
    TRANSFER = "transfer"


_TRANSACTION_TYPES_SQL = ", ".join(
    f"'{item.value}'" for item in TransactionType
)


class Transaction(Base):
    """
    Uma linha por movimentação. Transferências são uma única linha com
    conta de origem (account_id) e de destino (destination_account_id).
    """

    __tablename__ = "transactions"

    __table_args__ = (
        CheckConstraint(
            f"type IN ({_TRANSACTION_TYPES_SQL})",
            name="ck_transactions_type"
        ),
        CheckConstraint(
            "amount > 0",
            name="ck_transactions_amount_positive"
        ),
        CheckConstraint(
            "(type = 'transfer' AND destination_account_id IS NOT NULL "
            "AND destination_account_id <> account_id) "
            "OR (type <> 'transfer' AND destination_account_id IS NULL)",
            name="ck_transactions_destination_matches_type"
        ),
        CheckConstraint(
            "type <> 'transfer' OR category_id IS NULL",
            name="ck_transactions_transfer_has_no_category"
        ),
        Index("ix_transactions_user_id_occurred_on", "user_id", "occurred_on"),
        Index("ix_transactions_account_id", "account_id"),
        Index("ix_transactions_destination_account_id", "destination_account_id"),
        Index("ix_transactions_category_id", "category_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    type: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2),
        nullable=False
    )

    occurred_on: Mapped[date] = mapped_column(
        Date,
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    account_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("accounts.id", ondelete="RESTRICT"),
        nullable=False
    )

    destination_account_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("accounts.id", ondelete="RESTRICT"),
        nullable=True
    )

    category_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )

    account = relationship("Account", foreign_keys=[account_id])
    destination_account = relationship(
        "Account",
        foreign_keys=[destination_account_id]
    )
    category = relationship("Category")
