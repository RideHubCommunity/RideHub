from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentRider, DbSession
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import SuccessResponse
from app.schemas.group import (
    GroupCreate,
    GroupFilters,
    GroupMemberRead,
    GroupRead,
    GroupUpdate,
)
from app.services import group as service


router = APIRouter(prefix="/groups", tags=["Rides & Groups"])


@router.get(
    "",
    response_model=list[GroupRead],
    responses=PAGINATED_RESPONSE,
)
def list_groups(
    response: Response,
    db: DbSession,
    filters: Annotated[GroupFilters, Query()],
):
    items, total = service.list_groups(db, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.get("/{id}", response_model=GroupRead, responses=errors(404))
def get_group(id: ResourceId, db: DbSession):
    return service.get_group(db, id)


@router.post(
    "",
    response_model=GroupRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403),
)
def create_group(body: GroupCreate, rider: CurrentRider, db: DbSession):
    return service.create_group(db, rider, body)


@router.put(
    "/{id}",
    response_model=GroupRead,
    responses=errors(401, 403, 404),
)
def update_group(id: ResourceId, body: GroupUpdate, rider: CurrentRider, db: DbSession):
    return service.update_group(db, rider, id, body)


@router.delete("/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404))
def delete_group(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_group(db, rider, id)
    return SuccessResponse()


@router.post("/{id}/join", response_model=GroupMemberRead, responses=errors(401, 403, 404, 409))
def join_group(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.join_group(db, rider, id)


@router.delete("/{id}/join", response_model=SuccessResponse, responses=errors(401, 403, 404))
def leave_group(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.leave_group(db, rider, id)
    return SuccessResponse()
