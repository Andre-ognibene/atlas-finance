from enum import Enum
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.transaction import Transaction, TransactionType
from app.repositories.account_repository import get_account_for_user
from app.repositories.category_repository import get_category_for_user
from app.repositories.transaction_repository import (
    get_transaction_for_user,
    list_transactions_for_user
)
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate
)


class TransactionNotFoundError(Exception):
    pass


class TransactionValidationError(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class ReferenceNotFoundError(Exception):
    """Conta ou categoria inexistente ou de outro usuário."""

    def __init__(self, resource: str):
        super().__init__(resource)
        self.resource = resource


FIELDS = (
    "type",
    "amount",
    "occurred_on",
    "description",
    "account_id",
    "destination_account_id",
    "category_id",
)


def _plain(value):
    return value.value if isinstance(value, Enum) else value


def _validate_state(db: Session, user_id: UUID, state: dict) -> None:
    kind = state["type"]
    account_id = state["account_id"]
    destination_id = state["destination_account_id"]
    category_id = state["category_id"]

    origin = get_account_for_user(db, account_id, user_id)
    if origin is None:
        raise ReferenceNotFoundError("Account")
    if not origin.is_active:
        raise TransactionValidationError("Origin account is inactive")

    if kind == TransactionType.TRANSFER.value:
        if destination_id is None:
            raise TransactionValidationError(
                "Transfers require a destination account"
            )
        if destination_id == account_id:
            raise TransactionValidationError(
                "Origin and destination accounts must be different"
            )
        if category_id is not None:
            raise TransactionValidationError("Transfers cannot have a category")

        destination = get_account_for_user(db, destination_id, user_id)
        if destination is None:
            raise ReferenceNotFoundError("Account")
        if not destination.is_active:
            raise TransactionValidationError(
                "Destination account is inactive"
            )
        return

    if destination_id is not None:
        raise TransactionValidationError(
            "Only transfers can have a destination account"
        )

    if category_id is not None:
        category = get_category_for_user(db, category_id, user_id)
        if category is None:
            raise ReferenceNotFoundError("Category")
        if not category.is_active:
            raise TransactionValidationError("Category is inactive")
        if category.kind != kind:
            raise TransactionValidationError(
                "Category type does not match the transaction type"
            )


def to_response(tx: Transaction) -> TransactionResponse:
    return TransactionResponse(
        id=tx.id,
        type=tx.type,
        amount=tx.amount,
        occurred_on=tx.occurred_on,
        description=tx.description,
        account_id=tx.account_id,
        account_name=tx.account.name,
        destination_account_id=tx.destination_account_id,
        destination_account_name=(
            tx.destination_account.name
            if tx.destination_account else None
        ),
        category_id=tx.category_id,
        category_name=tx.category.name if tx.category else None,
        created_at=tx.created_at,
        updated_at=tx.updated_at,
    )


def create_user_transaction(
    db: Session,
    user_id: UUID,
    data: TransactionCreate
) -> Transaction:

    state = {
        "type": _plain(data.type),
        "amount": data.amount,
        "occurred_on": data.occurred_on,
        "description": data.description,
        "account_id": data.account_id,
        "destination_account_id": data.destination_account_id,
        "category_id": data.category_id,
    }

    _validate_state(db, user_id, state)

    tx = Transaction(user_id=user_id, **state)
    db.add(tx)
    db.commit()
    db.refresh(tx)

    return tx


def list_user_transactions(
    db: Session,
    user_id: UUID,
    **filters
) -> list[Transaction]:

    return list_transactions_for_user(db, user_id, **filters)


def get_user_transaction(
    db: Session,
    user_id: UUID,
    transaction_id: UUID
) -> Transaction:

    tx = get_transaction_for_user(db, transaction_id, user_id)

    if tx is None:
        raise TransactionNotFoundError()

    return tx


def update_user_transaction(
    db: Session,
    user_id: UUID,
    transaction_id: UUID,
    data: TransactionUpdate
) -> Transaction:

    tx = get_user_transaction(db, user_id, transaction_id)

    changes = data.model_dump(exclude_unset=True)
    state = {field: getattr(tx, field) for field in FIELDS}
    state["type"] = tx.type

    for field, value in changes.items():
        state[field] = _plain(value)

    # Campos que só fazem sentido em certos tipos são zerados quando o
    # tipo muda, a menos que o cliente tenha enviado um valor explícito.
    if state["type"] != TransactionType.TRANSFER.value:
        if "destination_account_id" not in changes:
            state["destination_account_id"] = None
    elif "category_id" not in changes:
        state["category_id"] = None

    _validate_state(db, user_id, state)

    for field, value in state.items():
        setattr(tx, field, value)

    db.commit()
    db.refresh(tx)

    return tx


def delete_user_transaction(
    db: Session,
    user_id: UUID,
    transaction_id: UUID
) -> None:

    tx = get_user_transaction(db, user_id, transaction_id)

    db.delete(tx)
    db.commit()
