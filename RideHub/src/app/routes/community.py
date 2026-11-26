from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentUser, DbSession
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import Pagination, SuccessResponse
from app.schemas.community import (
    CommentCreate,
    CommentRead,
    PostCreate,
    PostFilters,
    PostRead,
    PostUpdate,
    ReactionCreate,
    ReactionRead,
)
from app.services import community as service


router = APIRouter(prefix="/posts", tags=["Community"])


@router.get(
    "",
    response_model=list[PostRead],
    responses=PAGINATED_RESPONSE,
)
def list_posts(
    response: Response,
    db: DbSession,
    filters: Annotated[PostFilters, Query()],
):
    items, total = service.list_posts(db, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "",
    response_model=PostRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401),
)
def create_post(body: PostCreate, user: CurrentUser, db: DbSession):
    return service.create_post(db, user, body)


@router.get("/{id}", response_model=PostRead, responses=errors(404))
def get_post(id: ResourceId, db: DbSession):
    return service.get_post(db, id)


@router.put("/{id}", response_model=PostRead, responses=errors(401, 403, 404))
def update_post(id: ResourceId, body: PostUpdate, user: CurrentUser, db: DbSession):
    return service.update_post(db, user, id, body)


@router.delete("/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404))
def delete_post(id: ResourceId, user: CurrentUser, db: DbSession):
    service.delete_post(db, user, id)
    return SuccessResponse()


@router.get(
    "/{id}/comments",
    response_model=list[CommentRead],
    responses={**PAGINATED_RESPONSE, **errors(404)},
)
def list_comments(
    id: ResourceId,
    response: Response,
    db: DbSession,
    paging: Annotated[Pagination, Query()],
):
    items, total = service.list_comments(db, id, paging)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "/{id}/comments",
    response_model=CommentRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 404),
)
def add_comment(id: ResourceId, body: CommentCreate, user: CurrentUser, db: DbSession):
    return service.add_comment(db, user, id, body)


@router.post("/{id}/reactions", response_model=ReactionRead, responses=errors(401, 404))
def react(id: ResourceId, body: ReactionCreate, user: CurrentUser, db: DbSession):
    return service.react(db, user, id, body)


@router.delete(
    "/{id}/reactions", response_model=SuccessResponse, responses=errors(401, 404)
)
def remove_reaction(id: ResourceId, user: CurrentUser, db: DbSession):
    service.remove_reaction(db, user, id)
    return SuccessResponse()
