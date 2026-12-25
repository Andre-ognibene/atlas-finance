from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.repositories.dashboard_repository import (
    get_expenses_by_category,
    get_monthly_totals,
    get_period_totals
)
from app.repositories.transaction_repository import (
    list_transactions_for_user
)
from app.services.account_service import get_user_account_balances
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

    income, expense = get_period_totals(db, user_id, date_from, date_to)

    balances = get_user_account_balances(db, user_id, include_inactive=False)
    total_balance = sum(
        (a["current_balance"] for a in balances),
        Decimal("0.00")
    )

    by_category = [
        {
            "category_id": category_id,
            "category_name": name or "Sem categoria",
            "total": total,
        }
        for category_id, name, total in get_expenses_by_category(
            db, user_id, date_from, date_to
        )
    ]

    monthly = [
        {"month": month, "income": inc, "expense": exp}
        for month, inc, exp in get_monthly_totals(
            db, user_id, date_from, date_to
        )
    ]

    recent = [
        to_response(tx)
        for tx in list_transactions_for_user(
            db, user_id, limit=RECENT_LIMIT
        )
    ]

    return {
        "period": {"date_from": date_from, "date_to": date_to},
        "total_balance": total_balance,
        "income_total": income,
        "expense_total": expense,
        "net_total": income - expense,
        "expenses_by_category": by_category,
        "monthly": monthly,
        "recent_transactions": recent,
    }
