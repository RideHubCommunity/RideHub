from datetime import datetime
from typing import Annotated, Literal, Union

from pydantic import AfterValidator, Field, model_validator

from app.schemas.common import InputSchema, OrmSchema, Text, UpdateSchema


def _normalize_email(value: str) -> str:
    return value.strip().lower()


# Simple check instead of EmailStr, so no extra package is needed.
Email = Annotated[
    str,
    Field(
        max_length=254,
        pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$",
        examples=["rider@example.com"],
    ),
    AfterValidator(_normalize_email),
]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


class RiderRegisterRequest(InputSchema):
    email: Email
    password: NewPassword
    role: Literal["rider"]
    display_name: Text(100)


class ShopRegisterRequest(InputSchema):
    email: Email
    password: NewPassword
    role: Literal["shop"]
    business_name: Text(200)
    location: Text(200)


RegisterRequest = Annotated[
    Union[RiderRegisterRequest, ShopRegisterRequest],
    Field(discriminator="role"),
]


class LoginRequest(InputSchema):
    email: Email
    password: Annotated[str, Field(min_length=1, max_length=128)]


class UserRead(OrmSchema):
    id: int
    email: str
    role: Literal["rider", "shop"]
    created_at: datetime


class TokenResponse(OrmSchema):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class UserUpdate(UpdateSchema):
    email: Email = None
    current_password: Annotated[str, Field(min_length=1, max_length=128)] = None
    new_password: NewPassword = None

    @model_validator(mode="after")
    def _needs_current_password(self):
        if "email" not in self.model_fields_set and "new_password" not in self.model_fields_set:
            raise ValueError("Send email and/or new_password to update.")
        if self.current_password is None:
            raise ValueError(
                "current_password is required to change the email or password."
            )
        return self
