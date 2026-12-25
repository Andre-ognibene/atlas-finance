from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator
)

from app.models.account import AccountType


def _empty_to_none(value: str | None) -> str | None:
    if value is None:
        return None

    value = value.strip()

    return value or None


class AccountCreate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    name: str = Field(
        min_length=1,
        max_length=100
    )

    account_type: AccountType

    institution: str | None = Field(
        default=None,
        max_length=100
    )

    initial_balance: Decimal = Field(
        default=Decimal("0.00"),
        max_digits=14,
        decimal_places=2
    )

    currency: Literal["BRL"] = "BRL"

    @field_validator("institution")
    @classmethod
    def normalize_institution(cls, value: str | None) -> str | None:
        return _empty_to_none(value)


class AccountUpdate(BaseModel):
    """
    Atualização parcial. O saldo inicial e a moeda não são editáveis:
    o saldo atual é derivado deles somados às movimentações.
    """

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid"
    )

    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=100
    )

    account_type: AccountType | None = None

    institution: str | None = Field(
        default=None,
        max_length=100
    )

    is_active: bool | None = None

    @field_validator("institution")
    @classmethod
    def normalize_institution(cls, value: str | None) -> str | None:
        return _empty_to_none(value)

    @model_validator(mode="after")
    def reject_null_for_required_fields(self):
        for field in ("name", "account_type", "is_active"):
            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(f"{field} cannot be null")

        return self


class AccountResponse(BaseModel):
    id: UUID
    name: str
    account_type: AccountType
    institution: str | None
    initial_balance: Decimal
    currency: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AccountBalanceResponse(BaseModel):
    id: UUID
    name: str
    account_type: AccountType
    institution: str | None
    initial_balance: Decimal
    current_balance: Decimal
    currency: str
    is_active: bool


class AccountBalancesResponse(BaseModel):
    accounts: list[AccountBalanceResponse]
    total_balance: Decimal
