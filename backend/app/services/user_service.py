
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User
from app.schemas.user import UserCreate
from app.repositories.user_repository import (
    get_user_by_email,
    create_user
)


class EmailAlreadyRegisteredError(Exception):
    pass


def register_user(
    db: Session,
    data: UserCreate
) -> User:

    existing_user = get_user_by_email(
        db,
        data.email
    )

    if existing_user:
        raise EmailAlreadyRegisteredError()

    user = User(
        full_name=data.full_name,
        email=data.email,
        password_hash=hash_password(
            data.password.get_secret_value()
        )
    )

    try:
        create_user(db, user)
        db.commit()

    except IntegrityError as exc:
        db.rollback()

        constraint = getattr(
            getattr(exc.orig, "diag", None),
            "constraint_name",
            None
        )

        if constraint == "uq_users_email":
            raise EmailAlreadyRegisteredError() from exc

        raise

    db.refresh(user)

    return user
