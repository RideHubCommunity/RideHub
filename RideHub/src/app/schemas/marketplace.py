from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, field_serializer

from app.schemas.common import (
    InputSchema,
    OrmSchema,
    Pagination,
    PositiveMoney,
    Text,
    UpdateSchema,
    Url,
    UserSummary,
)


ListingCondition = Literal["new", "like_new", "good", "fair"]


class MarketplaceFilters(Pagination):
    search: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
    )
    category: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
    )
    condition: ListingCondition | None = None

    min_price: Decimal | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )
    max_price: Decimal | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    seller: str | None = Field(
        default=None,
        pattern=r"^(me|[1-9][0-9]*)$",
        max_length=10,
        description="Seller user ID, or 'me' for your own listings (needs a token).",
    )

    sort: Literal[
        "newest",
        "price_asc",
        "price_desc",
    ] = "newest"


class MarketplaceRead(OrmSchema):
    id: int
    seller_id: int
    seller: UserSummary
    title: str
    description: str | None = None
    price: Decimal = Field(gt=0)
    condition: ListingCondition
    category: str
    compatibility: str | None = None
    location: str
    photo_url: str | None = None
    status: Literal["active", "sold"]
    created_at: datetime

    @field_serializer("price", when_used="json")
    def serialize_price(self, value: Decimal) -> float:
        return float(value)

class ListingCreate(InputSchema):
    title: Text(200)
    description: str | None = None
    price: PositiveMoney
    condition: ListingCondition
    category: Text(100)
    compatibility: Annotated[str, Field(max_length=500)] | None = None
    location: Text(200)
    photo_url: Url | None = None


class ListingUpdate(UpdateSchema):
    title: Text(200) = None
    description: str | None = None
    price: PositiveMoney = None
    condition: ListingCondition = None
    category: Text(100) = None
    compatibility: Annotated[str, Field(max_length=500)] | None = None
    location: Text(200) = None
    photo_url: Url | None = None
    status: Literal["active", "sold"] = None


class SavedListingRead(OrmSchema):
    id: int
    user_id: int
    listing_id: int
    saved_at: datetime
