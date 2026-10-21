from typing import Annotated

from pydantic import Field

from app.schemas.common import RiderSummary, Text, UpdateSchema, Url


class RiderRead(RiderSummary):
    bio: str | None = None
    location: str | None = None
    riding_experience: str | None = None


class RiderProfileUpdate(UpdateSchema):
    display_name: Text(100) = None
    bio: str | None = None
    location: Annotated[str, Field(max_length=200)] | None = None
    profile_picture: Url | None = None
    riding_experience: Annotated[str, Field(max_length=100)] | None = None
