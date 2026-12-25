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
from app.models.category import CategoryKind
from app.models.user import User
from app.schemas.category import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate
)
from app.services.category_service import (
    CategoryNameAlreadyExistsError,
    CategoryNotFoundError,
    create_user_category,
    deactivate_user_category,
    get_user_category,
    list_user_categories,
    update_user_category
)


router = APIRouter(
    prefix="/categories",
    tags=["Categories"]
)


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Category not found"
    )


def _name_conflict() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="You already have a category with this name for this type"
    )


@router.post(
    "",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED
)
def create_category_endpoint(
    data: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return create_user_category(db, current_user.id, data)

    except CategoryNameAlreadyExistsError:
        raise _name_conflict()


@router.get(
    "",
    response_model=list[CategoryResponse]
)
def list_categories_endpoint(
    kind: CategoryKind | None = None,
    include_inactive: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return list_user_categories(
        db,
        current_user.id,
        kind.value if kind else None,
        include_inactive
    )


@router.get(
    "/{category_id}",
    response_model=CategoryResponse
)
def get_category_endpoint(
    category_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return get_user_category(db, current_user.id, category_id)

    except CategoryNotFoundError:
        raise _not_found()


@router.patch(
    "/{category_id}",
    response_model=CategoryResponse
)
def update_category_endpoint(
    category_id: UUID,
    data: CategoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return update_user_category(
            db,
            current_user.id,
            category_id,
            data
        )

    except CategoryNotFoundError:
        raise _not_found()

    except CategoryNameAlreadyExistsError:
        raise _name_conflict()


@router.delete(
    "/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def deactivate_category_endpoint(
    category_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        deactivate_user_category(db, current_user.id, category_id)

    except CategoryNotFoundError:
        raise _not_found()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
