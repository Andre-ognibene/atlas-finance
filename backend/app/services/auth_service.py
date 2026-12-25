
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password
)
from app.repositories.user_repository import (
    get_user_by_email
)
from app.schemas.auth import (
    LoginRequest,
    TokenResponse
)


DUMMY_HASH = hash_password(
    "atlas-dummy-password-for-timing"
)


class InvalidCredentialsError(Exception):
    pass


def authenticate_user(
    db: Session,
    data: LoginRequest
) -> TokenResponse:

    user = get_user_by_email(
        db,
        data.email
    )

    password = data.password.get_secret_value()

    if user is None:
        verify_password(password, DUMMY_HASH)
        raise InvalidCredentialsError()

    if not verify_password(
        password,
        user.password_hash
    ):
        raise InvalidCredentialsError()

    if not user.is_active:
        raise InvalidCredentialsError()

    access_token = create_access_token(
        user.id
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=(
            settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
        )
    )
