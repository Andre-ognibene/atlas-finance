from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator
)

from app.models.transaction import TransactionType


def _clean_description(value: str | None) -> str | None:
    if value is None:
        return None

    value = value.strip()

    return value or None


class TransactionCreate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    type: TransactionType
    amount: Decimal = Field(
        gt=0,
        max_digits=14,
        decimal_places=2
    )
    occurred_on: date
    description: str | None = Field(default=None, max_length=255)
    account_id: UUID
    destination_account_id: UUID | None = None
    category_id: UUID | None = None

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return _clean_description(value)

    @model_validator(mode="after")
    def check_shape(self):
        if self.type is TransactionType.TRANSFER:
            if self.destination_account_id is None:
                raise ValueError("transfers require destination_account_id")

            if self.category_id is not None:
                raise ValueError("transfers cannot have a category")

        elif self.destination_account_id is not None:
            raise ValueError(
                "only transfers can have destination_account_id"
            )

        return self


class TransactionUpdate(BaseModel):
    """
    Atualização parcial. Os campos são validados em conjunto com o
    estado atual da transação pelo service.
    """

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    type: TransactionType | None = None
    amount: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=14,
        decimal_places=2
    )
    occurred_on: date | None = None
    description: str | None = Field(default=None, max_length=255)
    account_id: UUID | None = None
    destination_account_id: UUID | None = None
    category_id: UUID | None = None

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return _clean_description(value)

    @model_validator(mode="after")
    def reject_null_for_required_fields(self):
        for field in ("type", "amount", "occurred_on", "account_id"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self


class TransactionResponse(BaseModel):
    id: UUID
    type: TransactionType
    amount: Decimal
    occurred_on: date
    description: str | None
    account_id: UUID
    account_name: str
    destination_account_id: UUID | None
    destination_account_name: str | None
    category_id: UUID | None
    category_name: str | None
    created_at: datetime
    updated_at: datetime
