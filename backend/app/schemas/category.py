from datetime import datetime
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator
)

from app.models.category import CategoryKind


def _clean_name(value: str | None) -> str | None:
    if value is None:
        return None

    value = value.strip()

    if not value:
        raise ValueError("name cannot be blank")

    return value


class CategoryCreate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    name: str = Field(min_length=1, max_length=60)
    kind: CategoryKind

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        return _clean_name(value)


class CategoryUpdate(BaseModel):
    """
    Atualização parcial. O tipo (receita/despesa) não é editável:
    transações existentes dependem dele.
    """

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    name: str | None = Field(default=None, min_length=1, max_length=60)
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        return _clean_name(value)

    @model_validator(mode="after")
    def reject_null_for_required_fields(self):
        for field in ("name", "is_active"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self


class CategoryResponse(BaseModel):
    id: UUID
    name: str
    kind: CategoryKind
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
