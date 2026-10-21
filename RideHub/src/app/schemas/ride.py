from datetime import date as DateValue, datetime
from typing import Annotated

from pydantic import Field

from app.schemas.common import (
    MAX_INT,
    InputSchema,
    OrmSchema,
    Pagination,
    Text,
    UpdateSchema,
    UtcDateTime,
)


class RideFilters(Pagination):
    location: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
    )
    date: DateValue | None = Field(
        default=None,
        description="Filter upcoming rides by their UTC start date.",
    )


class RideRead(OrmSchema):
    id: int
    organizer_id: int
    title: str
    description: str | None = None
    location: str
    start_time: datetime
    max_riders: int | None = Field(default=None, ge=2)
    participant_count: int = Field(ge=0)
    created_at: datetime

MaxRiders = Annotated[int, Field(ge=2, le=MAX_INT)]


class RideCreate(InputSchema):
    title: Text(200)
    description: str | None = None
    location: Text(200)
    start_time: UtcDateTime
    max_riders: MaxRiders | None = None


class RideUpdate(UpdateSchema):
    title: Text(200) = None
    description: str | None = None
    location: Text(200) = None
    start_time: UtcDateTime = None
    max_riders: MaxRiders | None = None


class RideParticipantRead(OrmSchema):
    id: int
    ride_id: int
    rider_id: int
    joined_at: datetime
