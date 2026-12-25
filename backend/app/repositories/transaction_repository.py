from datetime import date
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.transaction import Transaction


def _with_relations(statement):
    return statement.options(
        selectinload(Transaction.account),
        selectinload(Transaction.destination_account),
        selectinload(Transaction.category),
    )


def get_transaction_for_user(
    db: Session,
    transaction_id: UUID,
    user_id: UUID
) -> Transaction | None:

    statement = _with_relations(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == user_id
        )
    )

    return db.scalar(statement)


def list_transactions_for_user(
    db: Session,
    user_id: UUID,
    *,
    account_id: UUID | None = None,
    category_id: UUID | None = None,
    uncategorized: bool = False,
    type_: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: int = 50,
    offset: int = 0
) -> list[Transaction]:

    statement = select(Transaction).where(
        Transaction.user_id == user_id
    )

    if account_id is not None:
        # Uma transferência aparece tanto na conta de origem quanto na de destino.
        statement = statement.where(or_(
            Transaction.account_id == account_id,
            Transaction.destination_account_id == account_id
        ))

    if uncategorized:
        statement = statement.where(Transaction.category_id.is_(None))

    if category_id is not None:
        statement = statement.where(Transaction.category_id == category_id)

    if type_ is not None:
        statement = statement.where(Transaction.type == type_)

    if date_from is not None:
        statement = statement.where(Transaction.occurred_on >= date_from)

    if date_to is not None:
        statement = statement.where(Transaction.occurred_on <= date_to)

    statement = (
        _with_relations(statement)
        .order_by(
            Transaction.occurred_on.desc(),
            Transaction.created_at.desc(),
            Transaction.id
        )
        .limit(limit)
        .offset(offset)
    )

    return list(db.scalars(statement))
