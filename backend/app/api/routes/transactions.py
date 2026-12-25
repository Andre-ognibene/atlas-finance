from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    status
)
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.database.session import get_db
from app.models.transaction import TransactionType
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate
)
from app.services.transaction_service import (
    ReferenceNotFoundError,
    TransactionNotFoundError,
    TransactionValidationError,
    create_user_transaction,
    delete_user_transaction,
    get_user_transaction,
    list_user_transactions,
    to_response,
    update_user_transaction
)


router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"]
)


def _not_found(resource: str = "Transaction") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"{resource} not found"
    )


def _invalid(exc: TransactionValidationError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=exc.message
    )


def _reference_not_found(exc: ReferenceNotFoundError) -> HTTPException:
    return _not_found(exc.resource)


@router.post(
    "",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED
)
def create_transaction_endpoint(
    data: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        tx = create_user_transaction(db, current_user.id, data)

    except TransactionValidationError as exc:
        raise _invalid(exc)

    except ReferenceNotFoundError as exc:
        raise _reference_not_found(exc)

    return to_response(tx)


@router.get(
    "",
    response_model=list[TransactionResponse]
)
def list_transactions_endpoint(
    account_id: UUID | None = None,
    category_id: UUID | None = None,
    uncategorized: bool = False,
    type: TransactionType | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="date_from must be before or equal to date_to"
        )

    transactions = list_user_transactions(
        db,
        current_user.id,
        account_id=account_id,
        category_id=category_id,
        uncategorized=uncategorized,
        type_=type.value if type else None,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset
    )

    return [to_response(tx) for tx in transactions]


@router.get(
    "/{transaction_id}",
    response_model=TransactionResponse
)
def get_transaction_endpoint(
    transaction_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return to_response(
            get_user_transaction(db, current_user.id, transaction_id)
        )

    except TransactionNotFoundError:
        raise _not_found()


@router.patch(
    "/{transaction_id}",
    response_model=TransactionResponse
)
def update_transaction_endpoint(
    transaction_id: UUID,
    data: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        tx = update_user_transaction(
            db,
            current_user.id,
            transaction_id,
            data
        )

    except TransactionNotFoundError:
        raise _not_found()

    except TransactionValidationError as exc:
        raise _invalid(exc)

    except ReferenceNotFoundError as exc:
        raise _reference_not_found(exc)

    return to_response(tx)


@router.delete(
    "/{transaction_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_transaction_endpoint(
    transaction_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        delete_user_transaction(db, current_user.id, transaction_id)

    except TransactionNotFoundError:
        raise _not_found()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
