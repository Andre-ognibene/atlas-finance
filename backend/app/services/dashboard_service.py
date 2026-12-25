from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.repositories.dashboard_repository import (
    get_dashboard_breakdown,
    get_dashboard_status,
)
from app.repositories.transaction_repository import (
    list_transactions_for_user
)
from app.services.transaction_service import to_response


RECENT_LIMIT = 10


def _current_month_bounds(today: date) -> tuple[date, date]:
    start = today.replace(day=1)

    if start.month == 12:
        next_start = start.replace(year=start.year + 1, month=1)
    else:
        next_start = start.replace(month=start.month + 1)

    return start, date.fromordinal(next_start.toordinal() - 1)


def build_dashboard_summary(
    db: Session,
    user_id: UUID,
    date_from: date | None,
    date_to: date | None,
    today: date
) -> dict:

    if date_from is None or date_to is None:
        default_from, default_to = _current_month_bounds(today)
        date_from = date_from or default_from
        date_to = date_to or default_to

    total_balance, has_accounts, has_categories = get_dashboard_status(db, user_id)
    income = expense = Decimal(0)
    monthly = []
    by_category = []
    for row in get_dashboard_breakdown(db, user_id, date_from, date_to):
        if row.month is not None:
            income += row.income
            expense += row.expense
            monthly.append(dict(month=row.month, income=row.income, expense=row.expense))
        elif row.expense:
            by_category.append({
                "category_id": row.category_id,
                "category_name": row.name or "Sem categoria",
                "total": row.expense,
            })

    recent = [
        to_response(tx)
        for tx in list_transactions_for_user(
            db, user_id, limit=RECENT_LIMIT
        )
    ]

    return {
        "has_accounts": has_accounts,
        "has_categories": has_categories,
        "period": {"date_from": date_from, "date_to": date_to},
        "total_balance": total_balance,
        "income_total": income,
        "expense_total": expense,
        "net_total": income - expense,
        "expenses_by_category": by_category,
        "monthly": monthly,
        "recent_transactions": recent,
    }
