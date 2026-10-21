from datetime import datetime

from app.schemas.common import DbId, InputSchema, OrmSchema, Pagination, Text, UserSummary


class MessageRead(OrmSchema):
    id: int
    sender_id: int
    recipient_id: int
    sender: UserSummary
    recipient: UserSummary
    listing_id: int | None = None
    content: str
    created_at: datetime
    is_read: bool


class MessageCreate(InputSchema):
    recipient_id: DbId
    listing_id: DbId | None = None
    content: Text()


class MessageFilters(Pagination):
    other_user_id: DbId | None = None


class MessageReadRequest(InputSchema):
    other_user_id: DbId
