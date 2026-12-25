from hashlib import sha256

from sqlalchemy import delete, func, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.login_attempt import LoginAttempt


def reserve_attempt(db: Session, email: str) -> str | None:
    """Reserve before Argon2, including concurrent requests on other workers."""
    key = sha256(email.lower().encode()).hexdigest()
    db.execute(delete(LoginAttempt).where(LoginAttempt.expires <= func.now()))
    query = insert(LoginAttempt).values(
        key=key, expires=func.now() + text("interval '60 seconds'"), attempts=1
    ).on_conflict_do_update(
        index_elements=[LoginAttempt.key],
        set_={"attempts": LoginAttempt.attempts + 1},
        where=LoginAttempt.attempts < 5,
    ).returning(LoginAttempt.key)
    reserved = db.scalar(query)
    db.commit()
    return reserved


def clear_attempts(db: Session, key: str):
    db.execute(delete(LoginAttempt).where(LoginAttempt.key == key))
    db.commit()
