
from sqlalchemy import select
from sqlalchemy.orm import Session
from uuid import UUID

from app.models.user import User


def get_user_by_email(
    db: Session,
    email: str
) -> User | None:

    statement = select(User).where(
        User.email == email
    )

    return db.scalar(statement)


def create_user(
    db: Session,
    user: User
) -> User:

    db.add(user)
    db.flush()

    return user

def get_user_by_id(
    db: Session,
    user_id: UUID
) -> User | None:

    return db.get(User, user_id)

