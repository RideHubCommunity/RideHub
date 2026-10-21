from datetime import datetime
from typing import Annotated

from pydantic import Field

from app.schemas.common import (
    InputSchema,
    OrmSchema,
    Pagination,
    Text,
    UpdateSchema,
)


class GroupFilters(Pagination):
    search: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
    )
    location: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
    )


class GroupRead(OrmSchema):
    id: int
    owner_id: int
    name: str
    description: str | None = None
    location: str | None = None
    member_count: int = Field(ge=0)
    created_at: datetime

class GroupCreate(InputSchema):
    name: Text(150)
    description: str | None = None
    location: Annotated[str, Field(max_length=200)] | None = None


class GroupUpdate(UpdateSchema):
    name: Text(150) = None
    description: str | None = None
    location: Annotated[str, Field(max_length=200)] | None = None


class GroupMemberRead(OrmSchema):
    id: int
    group_id: int
    rider_id: int
    joined_at: datetime
