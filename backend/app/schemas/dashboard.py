from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel

from app.schemas.transaction import TransactionResponse


class DashboardPeriod(BaseModel):
    date_from: date
    date_to: date


class CategoryExpense(BaseModel):
    category_id: UUID | None
    category_name: str
    total: Decimal


class MonthlyTotal(BaseModel):
    month: str
    income: Decimal
    expense: Decimal


class DashboardSummaryResponse(BaseModel):
    has_accounts: bool
    has_categories: bool
    period: DashboardPeriod
    total_balance: Decimal
    income_total: Decimal
    expense_total: Decimal
    net_total: Decimal
    expenses_by_category: list[CategoryExpense]
    monthly: list[MonthlyTotal]
    recent_transactions: list[TransactionResponse]


class ReportPoint(DashboardPeriod):
    income: Decimal
    expense: Decimal


class Insight(DashboardPeriod):
    title: str
    text: str
    category: str


class ExpenseReport(BaseModel):
    period: DashboardPeriod
    income_total: Decimal
    expense_total: Decimal
    net_total: Decimal
    count: int
    series: list[ReportPoint]
    expenses_by_category: list[CategoryExpense]
    insights: list[Insight]
