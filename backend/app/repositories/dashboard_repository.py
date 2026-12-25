from datetime import date
from uuid import UUID

from sqlalchemy import func, literal_column, select, tuple_
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.transaction import Transaction
from app.repositories.account_repository import account_balances_query


def _period_filters(user_id: UUID, date_from: date, date_to: date):
    return (
        Transaction.user_id == user_id,
        Transaction.occurred_on >= date_from,
        Transaction.occurred_on <= date_to,
        # Transferências são movimentos internos e não entram em
        # receitas nem despesas do período.
        Transaction.type != "transfer",
    )


def get_dashboard_status(db: Session, user_id: UUID):
    balances = account_balances_query(user_id).order_by(None).subquery()
    has_categories = select(Category.id).where(
        Category.user_id == user_id, Category.is_active.is_(True)
    ).exists()
    return db.execute(select(
        func.coalesce(func.sum(balances.c.current_balance), 0),
        func.count(balances.c.id) > 0,
        has_categories,
    )).one()


def get_dashboard_breakdown(db: Session, user_id: UUID, start: date, end: date):
    """PostgreSQL groups one scan by month and separately by category."""
    month = func.to_char(Transaction.occurred_on, literal_column("'YYYY-MM'"))
    income = func.sum(Transaction.amount).filter(Transaction.type == "income")
    expense = func.sum(Transaction.amount).filter(Transaction.type == "expense")
    # A null month identifies a category row, including uncategorized expenses.
    return db.execute(
        select(
            month.label("month"), Transaction.category_id, Category.name,
            func.coalesce(income, 0).label("income"),
            func.coalesce(expense, 0).label("expense"),
        )
        .outerjoin(Category, (Category.id == Transaction.category_id) & (Category.user_id == user_id))
        .where(*_period_filters(user_id, start, end))
        .group_by(func.grouping_sets(month, tuple_(Transaction.category_id, Category.name)))
        .order_by(month, expense.desc(), Category.name)
    )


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
