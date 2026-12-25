from decimal import Decimal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status
)
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.account import (
    AccountBalancesResponse,
    AccountCreate,
    AccountResponse,
    AccountUpdate
)
from app.services.account_service import (
    AccountNameAlreadyExistsError,
    AccountNotFoundError,
    create_user_account,
    deactivate_user_account,
    get_user_account,
    get_user_account_balances,
    list_user_accounts,
    update_user_account
)


router = APIRouter(
    prefix="/accounts",
    tags=["Accounts"]
)


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Account not found"
    )


def _name_conflict() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="You already have an account with this name"
    )


@router.post(
    "",
    response_model=AccountResponse,
    status_code=status.HTTP_201_CREATED
)
def create_account_endpoint(
    data: AccountCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return create_user_account(db, current_user.id, data)

    except AccountNameAlreadyExistsError:
        raise _name_conflict()


@router.get(
    "",
    response_model=list[AccountResponse]
)
def list_accounts_endpoint(
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return list_user_accounts(
        db,
        current_user.id,
        include_inactive
    )


@router.get(
    "/balances",
    response_model=AccountBalancesResponse
)
def account_balances_endpoint(
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    accounts = get_user_account_balances(
        db,
        current_user.id,
        include_inactive
    )

    total = sum(
        (a["current_balance"] for a in accounts if a["is_active"]),
        Decimal("0.00")
    )

    return {"accounts": accounts, "total_balance": total}


@router.get(
    "/{account_id}",
    response_model=AccountResponse
)
def get_account_endpoint(
    account_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return get_user_account(db, current_user.id, account_id)

    except AccountNotFoundError:
        raise _not_found()


@router.patch(
    "/{account_id}",
    response_model=AccountResponse
)
def update_account_endpoint(
    account_id: UUID,
    data: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return update_user_account(
            db,
            current_user.id,
            account_id,
            data
        )

    except AccountNotFoundError:
        raise _not_found()

    except AccountNameAlreadyExistsError:
        raise _name_conflict()


@router.delete(
    "/{account_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def deactivate_account_endpoint(
    account_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        deactivate_user_account(db, current_user.id, account_id)

    except AccountNotFoundError:
        raise _not_found()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
