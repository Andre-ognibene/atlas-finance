from app.core.config import settings
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password
)
from app.services.login_limit import Attempt
from app.schemas.auth import (
    LoginRequest,
    TokenResponse
)


DUMMY_HASH = hash_password(
    "atlas-dummy-password-for-timing"
)


class InvalidCredentialsError(Exception):
    pass


def authenticate_user(attempt: Attempt, data: LoginRequest) -> TokenResponse:
    password = data.password.get_secret_value()
    valid = verify_password(password, attempt.password_hash or DUMMY_HASH)
    if not valid or not attempt.is_active or not attempt.user_id or not attempt.password_hash:
        raise InvalidCredentialsError()

    return TokenResponse(
        access_token=create_access_token(attempt.user_id),
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
