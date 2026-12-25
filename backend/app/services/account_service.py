from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.account import Account
from app.repositories.account_repository import (
    create_account,
    get_account_balances_for_user,
    get_account_for_user,
    list_accounts_for_user
)
from app.schemas.account import (
    AccountCreate,
    AccountUpdate
)


UNIQUE_NAME_CONSTRAINT = "uq_accounts_user_id_name"


class AccountNotFoundError(Exception):
    pass


class AccountNameAlreadyExistsError(Exception):
    pass


def _commit_or_raise_conflict(db: Session) -> None:
    try:
        db.commit()

    except IntegrityError as exc:
        db.rollback()

        constraint = getattr(
            getattr(exc.orig, "diag", None),
            "constraint_name",
            None
        )

        if constraint == UNIQUE_NAME_CONSTRAINT:
            raise AccountNameAlreadyExistsError() from exc

        raise


def create_user_account(
    db: Session,
    user_id: UUID,
    data: AccountCreate
) -> Account:

    account = Account(
        user_id=user_id,
        name=data.name,
        account_type=data.account_type.value,
        institution=data.institution,
        initial_balance=data.initial_balance,
        currency=data.currency
    )

    create_account(db, account)
    _commit_or_raise_conflict(db)
    db.refresh(account)

    return account


def list_user_accounts(
    db: Session,
    user_id: UUID,
    include_inactive: bool = False
) -> list[Account]:

    return list_accounts_for_user(
        db,
        user_id,
        include_inactive
    )


def get_user_account(
    db: Session,
    user_id: UUID,
    account_id: UUID
) -> Account:

    account = get_account_for_user(
        db,
        account_id,
        user_id
    )

    # Conta inexistente e conta de outro usuário geram o mesmo erro,
    # para não revelar a existência de IDs alheios.
    if account is None:
        raise AccountNotFoundError()

    return account


def update_user_account(
    db: Session,
    user_id: UUID,
    account_id: UUID,
    data: AccountUpdate
) -> Account:

    account = get_user_account(db, user_id, account_id)

    changes = data.model_dump(exclude_unset=True)

    for field, value in changes.items():
        if field == "account_type":
            value = value.value

        setattr(account, field, value)

    _commit_or_raise_conflict(db)
    db.refresh(account)

    return account


def deactivate_user_account(
    db: Session,
    user_id: UUID,
    account_id: UUID
) -> Account:

    account = get_user_account(db, user_id, account_id)

    account.is_active = False

    db.commit()
    db.refresh(account)

    return account


def get_user_account_balances(
    db: Session,
    user_id: UUID,
    include_inactive: bool = False
) -> list[dict]:

    rows = get_account_balances_for_user(
        db,
        user_id,
        include_inactive
    )

    return [
        {
            "id": account.id,
            "name": account.name,
            "account_type": account.account_type,
            "institution": account.institution,
            "initial_balance": account.initial_balance,
            "current_balance": current_balance,
            "currency": account.currency,
            "is_active": account.is_active,
        }
        for account, current_balance in rows
    ]
