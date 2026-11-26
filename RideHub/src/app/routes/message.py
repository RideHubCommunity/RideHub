from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentUser, DbSession
from app.routes.common import PAGINATED_RESPONSE, errors
from app.schemas.common import SuccessResponse
from app.schemas.message import (
    MessageCreate,
    MessageFilters,
    MessageRead,
    MessageReadRequest,
)
from app.services import message as service


router = APIRouter(prefix="/messages", tags=["Messages"])


@router.get(
    "",
    response_model=list[MessageRead],
    responses={**PAGINATED_RESPONSE, **errors(401)},
)
def list_messages(
    response: Response,
    user: CurrentUser,
    db: DbSession,
    filters: Annotated[MessageFilters, Query()],
):
    # Without other_user_id: the inbox. With it: one conversation.
    items, total = service.list_messages(db, user, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "",
    response_model=MessageRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 404),
)
def send_message(body: MessageCreate, user: CurrentUser, db: DbSession):
    return service.send_message(db, user, body)


@router.put("/read", response_model=SuccessResponse, responses=errors(401, 404))
def mark_conversation_read(body: MessageReadRequest, user: CurrentUser, db: DbSession):
    service.mark_conversation_read(db, user, body)
    return SuccessResponse()
