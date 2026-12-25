from uuid import UUID

from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.transaction import Transaction


def create_account(
    db: Session,
    account: Account
) -> Account:

    # Sem flush: o INSERT deve rodar no commit do service,
    # dentro do tratamento de conflito de nome duplicado.
    db.add(account)

    return account


def get_account_for_user(
    db: Session,
    account_id: UUID,
    user_id: UUID
) -> Account | None:

    statement = select(Account).where(
        Account.id == account_id,
        Account.user_id == user_id
    )

    return db.scalar(statement)


def list_accounts_for_user(
    db: Session,
    user_id: UUID,
    include_inactive: bool = False
) -> list[Account]:

    statement = select(Account).where(
        Account.user_id == user_id
    )

    if not include_inactive:
        statement = statement.where(
            Account.is_active.is_(True)
        )

    statement = statement.order_by(
        Account.name,
        Account.id
    )

    return list(db.scalars(statement))


def account_balances_query(
    user_id: UUID,
    include_inactive: bool = False
):
    """
    Saldo atual = initial_balance + movimentações.
    Receita e transferência recebida somam; despesa e transferência
    enviada subtraem. Cada transação entra no máximo uma vez por conta,
    pois origem e destino nunca são a mesma conta.
    """

    movement = case(
        (
            and_(Transaction.type == "income",
                 Transaction.account_id == Account.id),
            Transaction.amount
        ),
        (
            and_(Transaction.type == "expense",
                 Transaction.account_id == Account.id),
            -Transaction.amount
        ),
        (
            and_(Transaction.type == "transfer",
                 Transaction.account_id == Account.id),
            -Transaction.amount
        ),
        (
            and_(Transaction.type == "transfer",
                 Transaction.destination_account_id == Account.id),
            Transaction.amount
        ),
        else_=0,
    )

    current_balance = (
        Account.initial_balance
        + func.coalesce(func.sum(movement), 0)
    ).label("current_balance")

    statement = (
        select(Account, current_balance)
        .select_from(Account)
        .outerjoin(
            Transaction,
            or_(
                Transaction.account_id == Account.id,
                Transaction.destination_account_id == Account.id
            )
        )
        .where(Account.user_id == user_id)
        .group_by(Account.id)
        .order_by(Account.name, Account.id)
    )

    if not include_inactive:
        statement = statement.where(Account.is_active.is_(True))

    return statement


def get_account_balances_for_user(
    db: Session,
    user_id: UUID,
    include_inactive: bool = False
):
    return list(db.execute(account_balances_query(user_id, include_inactive)).all())
