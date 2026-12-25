from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.category import Category
from app.repositories.category_repository import (
    create_category,
    get_category_for_user,
    list_categories_for_user
)
from app.schemas.category import CategoryCreate, CategoryUpdate


UNIQUE_CATEGORY_CONSTRAINT = "uq_categories_user_id_kind_name"


class CategoryNotFoundError(Exception):
    pass


class CategoryNameAlreadyExistsError(Exception):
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

        if constraint == UNIQUE_CATEGORY_CONSTRAINT:
            raise CategoryNameAlreadyExistsError() from exc

        raise


def create_user_category(
    db: Session,
    user_id: UUID,
    data: CategoryCreate
) -> Category:

    category = Category(
        user_id=user_id,
        name=data.name,
        kind=data.kind.value
    )

    create_category(db, category)
    _commit_or_raise_conflict(db)
    db.refresh(category)

    return category


def list_user_categories(
    db: Session,
    user_id: UUID,
    kind: str | None = None,
    include_inactive: bool = False
) -> list[Category]:

    return list_categories_for_user(
        db,
        user_id,
        kind,
        include_inactive
    )


def get_user_category(
    db: Session,
    user_id: UUID,
    category_id: UUID
) -> Category:

    category = get_category_for_user(db, category_id, user_id)

    # Inexistente e de outro usuário geram o mesmo erro.
    if category is None:
        raise CategoryNotFoundError()

    return category


def update_user_category(
    db: Session,
    user_id: UUID,
    category_id: UUID,
    data: CategoryUpdate
) -> Category:

    category = get_user_category(db, user_id, category_id)

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(category, field, value)

    _commit_or_raise_conflict(db)
    db.refresh(category)

    return category


def deactivate_user_category(
    db: Session,
    user_id: UUID,
    category_id: UUID
) -> Category:

    category = get_user_category(db, user_id, category_id)

    category.is_active = False

    db.commit()
    db.refresh(category)

    return category
