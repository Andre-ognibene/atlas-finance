from app.services.login_limit import reserve_attempt, clear_attempts

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status
)

from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User

from app.schemas.user import (
    UserCreate,
    UserResponse
)

from app.schemas.auth import (
    LoginRequest,
    TokenResponse
)

from app.services.user_service import (
    register_user,
    EmailAlreadyRegisteredError
)

from app.services.auth_service import (
    authenticate_user,
    InvalidCredentialsError
)

from app.api.dependencies.auth import (
    get_current_user
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED
)
def register(
    data: UserCreate,
    db: Session = Depends(get_db)
):
    try:
        return register_user(db, data)

    except EmailAlreadyRegisteredError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered"
        )


@router.post(
    "/login",
    response_model=TokenResponse
)
def login(
    data: LoginRequest,
    response: Response,
    db: Session = Depends(get_db)
):
    try:
        attempt = reserve_attempt(db, data.email)
        if attempt is None:
            raise HTTPException(429, "Muitas tentativas", headers={"Retry-After": "60"})
        token = authenticate_user(attempt, data)
        clear_attempts(db, attempt.key)

        response.headers["Cache-Control"] = "no-store"
        response.headers["Pragma"] = "no-cache"

        return token

    except InvalidCredentialsError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"}
        )


@router.get(
    "/me",
    response_model=UserResponse
)
def get_profile(
    current_user: User = Depends(get_current_user)
):
    return current_user
