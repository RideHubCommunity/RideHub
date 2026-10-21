from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentRider, DbSession
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import SuccessResponse
from app.schemas.ride import (
    RideCreate,
    RideFilters,
    RideParticipantRead,
    RideRead,
    RideUpdate,
)
from app.services import ride as service


router = APIRouter(prefix="/rides", tags=["Rides & Groups"])


@router.get(
    "",
    response_model=list[RideRead],
    responses=PAGINATED_RESPONSE,
)
def list_rides(
    response: Response,
    db: DbSession,
    filters: Annotated[RideFilters, Query()],
):
    items, total = service.list_rides(db, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.get("/{id}", response_model=RideRead, responses=errors(404))
def get_ride(id: ResourceId, db: DbSession):
    return service.get_ride(db, id)


@router.post(
    "",
    response_model=RideRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 403),
)
def create_ride(body: RideCreate, rider: CurrentRider, db: DbSession):
    return service.create_ride(db, rider, body)


@router.put(
    "/{id}",
    response_model=RideRead,
    responses=errors(400, 401, 403, 404),
)
def update_ride(id: ResourceId, body: RideUpdate, rider: CurrentRider, db: DbSession):
    return service.update_ride(db, rider, id, body)


@router.delete("/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404))
def delete_ride(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_ride(db, rider, id)
    return SuccessResponse()


@router.post("/{id}/join", response_model=RideParticipantRead, responses=errors(401, 403, 404, 409))
def join_ride(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.join_ride(db, rider, id)


@router.delete("/{id}/join", response_model=SuccessResponse, responses=errors(401, 403, 404))
def leave_ride(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.leave_ride(db, rider, id)
    return SuccessResponse()
