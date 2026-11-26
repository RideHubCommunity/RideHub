from datetime import datetime
from typing import Literal

from pydantic import Field

from app.schemas.common import (
    InputSchema,
    OrmSchema,
    Pagination,
    Text,
    UpdateSchema,
    Url,
    UserSummary,
)


class PostFilters(Pagination):
    sort: Literal["newest", "popular"] = "newest"


class PostRead(OrmSchema):
    id: int
    user_id: int
    author: UserSummary
    content: str
    image_url: str | None = None
    created_at: datetime
    comment_count: int = Field(ge=0)
    reaction_count: int = Field(ge=0)


class CommentRead(OrmSchema):
    id: int
    post_id: int
    user_id: int
    author: UserSummary
    content: str
    created_at: datetime

class PostCreate(InputSchema):
    content: Text()
    image_url: Url | None = None


class PostUpdate(UpdateSchema):
    content: Text() = None
    image_url: Url | None = None


class CommentCreate(InputSchema):
    content: Text()


class ReactionCreate(InputSchema):
    reaction_type: Text(30) = Field(examples=["like"])


class ReactionRead(OrmSchema):
    id: int
    post_id: int
    user_id: int
    reaction_type: str
    created_at: datetime
