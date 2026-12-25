
from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    SecretStr,
    field_validator
)


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=255)

    password: SecretStr = Field(
        min_length=1,
        max_length=128
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
