"""Motorcycles, maintenance records, reminders and ride logs (rider-only)."""

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import Field, field_serializer, model_validator

from app.schemas.common import (
    DbId,
    InputSchema,
    Money,
    NonNegativeInt,
    OrmSchema,
    Pagination,
    Text,
    UpdateSchema,
    Url,
)


Year = Annotated[int, Field(ge=1885, le=9999)]
Distance = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2, allow_inf_nan=False),
]


# ---------- motorcycles ----------

class MotorcycleRead(OrmSchema):
    id: int
    rider_id: int
    make: str
    model: str
    year: int
    mileage: int
    image_url: str | None = None


class MotorcycleCreate(InputSchema):
    make: Text(100)
    model: Text(100)
    year: Year
    mileage: NonNegativeInt = 0
    image_url: Url | None = None


class MotorcycleUpdate(UpdateSchema):
    make: Text(100) = None
    model: Text(100) = None
    year: Year = None
    mileage: NonNegativeInt = None
    image_url: Url | None = None


# ---------- maintenance records ----------

class MaintenanceRecordRead(OrmSchema):
    id: int
    motorcycle_id: int
    appointment_id: int | None = None
    service_type: str
    service_date: date
    mileage: int | None = None
    cost: Decimal | None = None
    notes: str | None = None

    @field_serializer("cost", when_used="json")
    def _cost(self, value: Decimal | None) -> float | None:
        return None if value is None else float(value)


class MaintenanceRecordCreate(InputSchema):
    service_type: Text(150)
    service_date: date
    mileage: NonNegativeInt | None = None
    cost: Money | None = None
    notes: str | None = None


class MaintenanceRecordUpdate(UpdateSchema):
    service_type: Text(150) = None
    service_date: date = None
    mileage: NonNegativeInt | None = None
    cost: Money | None = None
    notes: str | None = None


# ---------- reminders ----------

class ReminderRead(OrmSchema):
    id: int
    motorcycle_id: int
    title: str
    due_date: date | None = None
    due_mileage: int | None = None
    completed: bool


class ReminderCreate(InputSchema):
    motorcycle_id: DbId
    title: Text(200)
    due_date: date | None = None
    due_mileage: NonNegativeInt | None = None

    @model_validator(mode="after")
    def _needs_due_target(self):
        if self.due_date is None and self.due_mileage is None:
            raise ValueError("Provide due_date, due_mileage, or both.")
        return self


class ReminderUpdate(UpdateSchema):
    title: Text(200) = None
    due_date: date | None = None
    due_mileage: NonNegativeInt | None = None
    completed: bool = None


class ReminderFilters(InputSchema):
    motorcycle_id: DbId | None = None


# ---------- ride logs ----------

class RideLogFilters(Pagination):
    motorcycle_id: DbId | None = None


class RideLogRead(OrmSchema):
    id: int
    rider_id: int
    motorcycle_id: int
    title: str
    ride_date: date
    distance: Decimal
    notes: str | None = None

    @field_serializer("distance", when_used="json")
    def _distance(self, value: Decimal) -> float:
        return float(value)


class RideLogCreate(InputSchema):
    motorcycle_id: DbId
    title: Text(200)
    ride_date: date
    distance: Distance
    notes: str | None = None


class RideLogUpdate(UpdateSchema):
    motorcycle_id: DbId = None
    title: Text(200) = None
    ride_date: date = None
    distance: Distance = None
    notes: str | None = None
