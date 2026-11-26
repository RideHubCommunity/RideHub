from datetime import date as DateValue, datetime, time as TimeValue
from decimal import Decimal
from typing import Literal

from pydantic import field_serializer

from app.schemas.common import (
    DbId,
    InputSchema,
    Money,
    NonNegativeInt,
    OrmSchema,
    Pagination,
    RiderSummary,
)


AppointmentStatus = Literal["pending", "confirmed", "declined", "completed", "cancelled"]


class ShopSummary(OrmSchema):
    id: int
    user_id: int
    business_name: str
    location: str


class MotorcycleSummary(OrmSchema):
    id: int
    make: str
    model: str
    year: int


class ServiceSummary(OrmSchema):
    id: int
    name: str
    price: Decimal | None = None
    pricing_type: Literal["fixed", "starting_at", "hourly"]

    @field_serializer("price", when_used="json")
    def _price(self, value: Decimal | None) -> float | None:
        return None if value is None else float(value)


class MechanicSummary(OrmSchema):
    id: int
    display_name: str


class AppointmentRead(OrmSchema):
    id: int
    rider_id: int
    shop_id: int
    motorcycle_id: int
    service_id: int
    availability_id: int
    mechanic_id: int | None = None
    date: DateValue
    time: TimeValue
    notes: str | None = None
    status: AppointmentStatus
    completion_notes: str | None = None
    final_mileage: int | None = None
    final_cost: Decimal | None = None
    created_at: datetime
    rider: RiderSummary
    shop: ShopSummary
    motorcycle: MotorcycleSummary
    service: ServiceSummary
    mechanic: MechanicSummary | None = None

    @field_serializer("final_cost", when_used="json")
    def _final_cost(self, value: Decimal | None) -> float | None:
        return None if value is None else float(value)


class AppointmentCreate(InputSchema):
    shop_id: DbId
    motorcycle_id: DbId
    service_id: DbId
    availability_id: DbId
    notes: str | None = None


class AppointmentStatusUpdate(InputSchema):
    # "cancelled" is not allowed here; cancelling uses DELETE.
    status: Literal["confirmed", "declined", "completed"]
    mechanic_id: DbId | None = None
    completion_notes: str | None = None
    final_mileage: NonNegativeInt | None = None
    final_cost: Money | None = None


class AppointmentFilters(Pagination):
    status: AppointmentStatus | None = None
