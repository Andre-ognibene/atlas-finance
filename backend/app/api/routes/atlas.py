from datetime import date, datetime
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.database.session import get_db
from app.models.atlas import Turn
from app.models.user import User
from app.services.atlas import respond


def private(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(prefix="/atlas", tags=["Atlas"], dependencies=[Depends(private)])
PAGE = 25


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")
    month: date | None = None


class Exchange(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    question: str
    answer: str
    month: date
    href: str | None
    created_at: datetime


class History(BaseModel):
    user_id: UUID
    first_name: str
    turns: list[Exchange]
    more: bool


@router.get("/messages", response_model=History)
def history(before: int | None = Query(None, gt=0, le=2**63-1),
            user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(Turn).where(Turn.user_id == user.id)
    if before is not None:
        query = query.where(Turn.id < before)
    turns = db.scalars(query.order_by(Turn.id.desc()).limit(PAGE+1)).all()
    return {
        "user_id": user.id,
        "first_name": user.full_name.strip().partition(" ")[0],
        "turns": turns[:PAGE][::-1],
        "more": len(turns) > PAGE,
    }


@router.post("/messages", response_model=Exchange, status_code=201)
def ask(body: Question, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    today = date.today()
    if body.month and (body.month.day != 1 or body.month.year < 1900 or body.month > today):
        raise HTTPException(422, "Mês inválido")
    # Serialize requests for the same person, including parallel sends and clears.
    db.scalar(select(User.id).where(User.id == user.id).with_for_update())
    previous = db.scalar(select(Turn).where(Turn.user_id == user.id).order_by(Turn.id.desc()).limit(1))
    turn = respond(db, user.id, body.message, today, body.month, previous)
    db.add(turn)
    db.flush()
    result = Exchange.model_validate(turn)
    db.commit()
    return result


@router.delete("/messages", status_code=204)
def clear(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.scalar(select(User.id).where(User.id == user.id).with_for_update())
    db.execute(delete(Turn).where(Turn.user_id == user.id))
    db.commit()
