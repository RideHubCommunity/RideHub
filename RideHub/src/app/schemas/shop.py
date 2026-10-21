from datetime import date as DateValue, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, field_serializer

from app.schemas.common import (
    DbId,
    InputSchema,
    Money,
    NonNegativeInt,
    OrmSchema,
    Pagination,
    RiderSummary,
    Text,
    UpdateSchema,
    Url,
    UtcDateTime,
)


class ShopFilters(Pagination):
    location: str | None = Field(
        default=None, min_length=1, max_length=200
    )
    service: str | None = Field(
        default=None, min_length=1, max_length=150
    )
    rating: float | None = Field(default=None, ge=1, le=5)
    date: DateValue | None = Field(
        default=None,
        description="Find shops with a future open slot on this UTC date.",
    )


class ShopRead(OrmSchema):
    id: int
    user_id: int
    business_name: str
    location: str
    description: str | None = None
    phone: str | None = None
    business_hours: str | None = None
    supported_brands: str | None = None
    is_verified: bool
    image_url: str | None = None
    average_rating: float = Field(default=0, ge=0, le=5)
    review_count: int = Field(default=0, ge=0)


class MechanicRead(OrmSchema):
    id: int
    shop_id: int
    display_name: str
    years_experience: int | None = None
    bio: str | None = None


class ServiceRead(OrmSchema):
    id: int
    shop_id: int
    name: str
    description: str | None = None
    price: Decimal | None = None
    pricing_type: Literal["fixed", "starting_at", "hourly"]

    @field_serializer("price", when_used="json")
    def serialize_price(self, value: Decimal | None) -> float | None:
        return None if value is None else float(value)


class AvailabilityRead(OrmSchema):
    id: int
    shop_id: int
    start_time: datetime
    end_time: datetime
    is_available: bool


class ReviewRead(OrmSchema):
    id: int
    appointment_id: int
    rider_id: int
    shop_id: int
    rating: int = Field(ge=1, le=5)
    comment: str | None = None
    created_at: datetime
    rider: RiderSummary

# ---------- shop-account inputs ----------

PricingType = Literal["fixed", "starting_at", "hourly"]


class ShopUpdate(UpdateSchema):
    business_name: Text(200) = None
    description: str | None = None
    location: Text(200) = None
    phone: Annotated[str, Field(max_length=40)] | None = None
    business_hours: Annotated[str, Field(max_length=1000)] | None = None
    supported_brands: Annotated[str, Field(max_length=1000)] | None = None
    image_url: Url | None = None


class MechanicCreate(InputSchema):
    display_name: Text(100)
    years_experience: NonNegativeInt | None = None
    bio: str | None = None


class MechanicUpdate(UpdateSchema):
    display_name: Text(100) = None
    years_experience: NonNegativeInt | None = None
    bio: str | None = None


class ServiceCreate(InputSchema):
    name: Text(150)
    description: str | None = None
    price: Money | None = None
    pricing_type: PricingType


class ServiceUpdate(UpdateSchema):
    name: Text(150) = None
    description: str | None = None
    price: Money | None = None
    pricing_type: PricingType = None


class AvailabilitySlotCreate(InputSchema):
    start_time: UtcDateTime
    end_time: UtcDateTime
    is_available: bool = True


class ReviewCreate(InputSchema):
    appointment_id: DbId
    rating: Annotated[int, Field(ge=1, le=5)]
    comment: str | None = None
