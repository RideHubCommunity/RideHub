from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# SQL Server INT is 32-bit; anything larger would crash the query (500).
MAX_INT = 2_147_483_647

DbId = Annotated[int, Field(ge=1, le=MAX_INT)]
NonNegativeInt = Annotated[int, Field(ge=0, le=MAX_INT)]
Money = Annotated[
    Decimal,
    Field(ge=0, max_digits=10, decimal_places=2, allow_inf_nan=False),
]
PositiveMoney = Annotated[
    Decimal,
    Field(gt=0, max_digits=10, decimal_places=2, allow_inf_nan=False),
]
Url = Annotated[str, Field(min_length=1, max_length=2048)]


def _strip(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError("must not be blank")
    return stripped


def Text(max_length: int | None = None):
    """Required text: trimmed, not blank, and within the DB column size."""
    return Annotated[
        str,
        Field(min_length=1, max_length=max_length),
        AfterValidator(_strip),
    ]


def _to_utc(value: datetime) -> datetime:
    # Naive datetimes are treated as UTC; everything is stored in UTC.
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


UtcDateTime = Annotated[datetime, AfterValidator(_to_utc)]


class OrmSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class InputSchema(BaseModel):
    # Reject unknown fields so typos like "titel" don't silently do nothing.
    model_config = ConfigDict(extra="forbid")


class UpdateSchema(InputSchema):
    """Base for PUT bodies: send only the fields you want to change.

    Optional columns can be cleared with null. Required columns are typed
    without None, so sending null for them is a 422.
    """

    @model_validator(mode="after")
    def _at_least_one_field(self):
        if not self.model_fields_set:
            raise ValueError("Send at least one field to update.")
        return self

    def changes(self) -> dict:
        return self.model_dump(exclude_unset=True)


class UserSummary(OrmSchema):
    id: int
    role: Literal["rider", "shop"]
    display_name: str
    avatar_url: str | None = None
    profile_id: int


class ErrorResponse(BaseModel):
    detail: str


class SuccessResponse(BaseModel):
    success: bool = True


class Pagination(BaseModel):
    model_config = ConfigDict(extra="forbid")

    page: int = Field(default=1, ge=1, le=MAX_INT)
    limit: int = Field(default=20, ge=1, le=100)


class RiderSummary(OrmSchema):
    id: int
    user_id: int
    display_name: str
    profile_picture: str | None = None
