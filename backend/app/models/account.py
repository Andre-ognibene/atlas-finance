import enum
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
    Uuid,
    func,
    true
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class AccountType(str, enum.Enum):
    CHECKING = "checking"
    SAVINGS = "savings"
    CASH = "cash"
    DIGITAL_WALLET = "digital_wallet"


_ACCOUNT_TYPES_SQL = ", ".join(
    f"'{account_type.value}'" for account_type in AccountType
)


class Account(Base):
    __tablename__ = "accounts"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "name",
            name="uq_accounts_user_id_name"
        ),
        CheckConstraint(
            f"account_type IN ({_ACCOUNT_TYPES_SQL})",
            name="ck_accounts_account_type"
        ),
        CheckConstraint(
            "currency = 'BRL'",
            name="ck_accounts_currency"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    # O índice único (user_id, name) já cobre consultas por user_id.
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    account_type: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    institution: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    initial_balance: Mapped[Decimal] = mapped_column(
        Numeric(14, 2),
        default=Decimal("0.00"),
        server_default="0.00",
        nullable=False
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        default="BRL",
        server_default="BRL",
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default=true(),
        nullable=False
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
