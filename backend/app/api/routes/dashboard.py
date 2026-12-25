from app.schemas.dashboard import ExpenseReport
from app.services.reports import build_report
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.dashboard import DashboardSummaryResponse
from app.services.dashboard_service import build_dashboard_summary


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse
)
def dashboard_summary_endpoint(
    date_from: date | None = None,
    date_to: date | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="date_from must be before or equal to date_to"
        )

    return build_dashboard_summary(
        db,
        current_user.id,
        date_from,
        date_to,
        today=date.today()
    )


@router.get("/report", response_model=ExpenseReport)
def report_endpoint(
    month: str | None = None,
    months: int = 1,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    try:
        anchor = date.fromisoformat(month + "-01") if month is not None else today.replace(day=1)
        if (month is not None and anchor.isoformat()[:7] != month) or anchor.year < 2 or anchor > today or months not in (1, 3, 6, 12):
            raise ValueError
    except ValueError:
        raise HTTPException(422, "Escolha um mês válido até o atual e um intervalo de 1, 3, 6 ou 12 meses.")
    return build_report(db, current_user.id, anchor, months, today)
