from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import case, func, literal_column, select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.transaction import Transaction


def _period_filters(user_id: UUID, date_from: date, date_to: date):
    return (
        Transaction.user_id == user_id,
        Transaction.occurred_on >= date_from,
        Transaction.occurred_on <= date_to,
        # Transferências são movimentos internos e não entram em
        # receitas nem despesas do período.
        Transaction.type != "transfer",
    )


def get_period_totals(
    db: Session,
    user_id: UUID,
    date_from: date,
    date_to: date
) -> tuple[Decimal, Decimal]:

    income = func.sum(case(
        (Transaction.type == "income", Transaction.amount),
        else_=0
    ))
    expense = func.sum(case(
        (Transaction.type == "expense", Transaction.amount),
        else_=0
    ))

    row = db.execute(
        select(
            func.coalesce(income, 0),
            func.coalesce(expense, 0)
        ).where(*_period_filters(user_id, date_from, date_to))
    ).one()

    return row[0], row[1]


def get_expenses_by_category(
    db: Session,
    user_id: UUID,
    date_from: date,
    date_to: date
):

    total = func.sum(Transaction.amount).label("total")

    statement = (
        select(
            Transaction.category_id,
            Category.name,
            total
        )
        .select_from(Transaction)
        .outerjoin(Category, Category.id == Transaction.category_id)
        .where(
            *_period_filters(user_id, date_from, date_to),
            Transaction.type == "expense"
        )
        .group_by(Transaction.category_id, Category.name)
        .order_by(total.desc())
    )

    return list(db.execute(statement).all())


def get_monthly_totals(
    db: Session,
    user_id: UUID,
    date_from: date,
    date_to: date
):

    # Literal SQL (não bind): o Postgres precisa reconhecer a mesma
    # expressão no SELECT e no GROUP BY.
    month = func.to_char(
        Transaction.occurred_on,
        literal_column("'YYYY-MM'")
    )
    income = func.sum(case(
        (Transaction.type == "income", Transaction.amount),
        else_=0
    ))
    expense = func.sum(case(
        (Transaction.type == "expense", Transaction.amount),
        else_=0
    ))

    statement = (
        select(month.label("month"), income.label("income"),
               expense.label("expense"))
        .where(*_period_filters(user_id, date_from, date_to))
        .group_by(month)
        .order_by(month)
    )

    return list(db.execute(statement).all())


def report_rows(db: Session, user_id: UUID, start: date, end: date):
    """One aggregate per day, category and kind, independent of list pagination."""
    return db.execute(
        select(
            Transaction.occurred_on.label("day"), Transaction.type.label("kind"),
            Transaction.category_id, Category.name, func.sum(Transaction.amount).label("total"),
            func.count().label("entries"),
        )
        .outerjoin(Category, (Category.id == Transaction.category_id) & (Category.user_id == user_id))
        .where(*_period_filters(user_id, start, end))
        .group_by(Transaction.occurred_on, Transaction.type, Transaction.category_id, Category.name)
        .order_by(Transaction.occurred_on, Transaction.category_id)
    )
