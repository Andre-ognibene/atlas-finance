from hashlib import sha256
from typing import NamedTuple
from uuid import UUID

from sqlalchemy import case, delete, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.login_attempt import LoginAttempt
from app.models.user import User


class Attempt(NamedTuple):
    key: str
    user_id: UUID | None
    password_hash: str | None
    is_active: bool | None


def reserve_attempt(db: Session, email: str) -> Attempt | None:
    """Reserve before Argon2 and load credentials in a single round trip."""
    key = sha256(email.lower().encode()).hexdigest()
    expired = LoginAttempt.expires <= func.now()
    # Never delete and upsert the same row in one statement. Lock only
    # available rows for cleanup, so parallel logins don't wait on old keys.
    stale = select(LoginAttempt.key).where(
        expired, LoginAttempt.key != key
    ).limit(100).with_for_update(skip_locked=True)
    cleanup = delete(LoginAttempt).where(LoginAttempt.key.in_(stale)).cte("cleanup")
    insert_attempt = insert(LoginAttempt).values(
        key=key, expires=func.now() + text("interval '60 seconds'"), attempts=1
    )
    reservation = insert_attempt.on_conflict_do_update(
        index_elements=[LoginAttempt.key],
        set_={
            "attempts": case((expired, 1), else_=LoginAttempt.attempts + 1),
            "expires": case((expired, insert_attempt.excluded.expires), else_=LoginAttempt.expires),
        },
        where=expired | (LoginAttempt.attempts < 5),
    ).returning(LoginAttempt.key).cte("reservation")

    statement = (
        select(reservation.c.key, User.id, User.password_hash, User.is_active)
        .select_from(reservation)
        .outerjoin(User, User.email == email)
        .add_cte(cleanup)
    )
    row = db.execute(statement).one_or_none()
    # Release the connection and make the reservation visible before hashing.
    db.commit()
    return Attempt(*row) if row else None


def clear_attempts(db: Session, key: str):
    db.execute(delete(LoginAttempt).where(LoginAttempt.key == key))
    db.commit()
