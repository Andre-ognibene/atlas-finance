from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.category import Category


def create_category(db: Session, category: Category) -> Category:
    # Sem flush: o INSERT roda no commit do service, dentro do
    # tratamento de conflito de nome duplicado.
    db.add(category)

    return category


def get_category_for_user(
    db: Session,
    category_id: UUID,
    user_id: UUID
) -> Category | None:

    statement = select(Category).where(
        Category.id == category_id,
        Category.user_id == user_id
    )

    return db.scalar(statement)


def list_categories_for_user(
    db: Session,
    user_id: UUID,
    kind: str | None = None,
    include_inactive: bool = False
) -> list[Category]:

    statement = select(Category).where(
        Category.user_id == user_id
    )

    if kind is not None:
        statement = statement.where(Category.kind == kind)

    if not include_inactive:
        statement = statement.where(Category.is_active.is_(True))

    statement = statement.order_by(
        Category.kind,
        Category.name,
        Category.id
    )

    return list(db.scalars(statement))
