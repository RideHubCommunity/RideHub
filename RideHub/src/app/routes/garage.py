"""Rider-only: garage, maintenance, reminders and the riding journal.

Every endpoint here needs a rider token (shop accounts get 403).
"""

from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentRider, DbSession
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import SuccessResponse
from app.schemas.garage import (
    MaintenanceRecordCreate,
    MaintenanceRecordRead,
    MaintenanceRecordUpdate,
    MotorcycleCreate,
    MotorcycleRead,
    MotorcycleUpdate,
    ReminderCreate,
    ReminderFilters,
    ReminderRead,
    ReminderUpdate,
    RideLogCreate,
    RideLogFilters,
    RideLogRead,
    RideLogUpdate,
)
from app.services import garage as service


motorcycles_router = APIRouter(prefix="/motorcycles", tags=["Motorcycles"])
maintenance_router = APIRouter(tags=["Maintenance"])
ride_logs_router = APIRouter(prefix="/ride-logs", tags=["Riding Journal"])


# ---------- motorcycles ----------

@motorcycles_router.get("", response_model=list[MotorcycleRead], responses=errors(401, 403))
def list_motorcycles(rider: CurrentRider, db: DbSession):
    return service.list_motorcycles(db, rider)


@motorcycles_router.post(
    "",
    response_model=MotorcycleRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403),
)
def create_motorcycle(body: MotorcycleCreate, rider: CurrentRider, db: DbSession):
    return service.create_motorcycle(db, rider, body)


@motorcycles_router.get(
    "/{id}", response_model=MotorcycleRead, responses=errors(401, 403, 404)
)
def get_motorcycle(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.get_motorcycle(db, rider, id)


@motorcycles_router.put(
    "/{id}", response_model=MotorcycleRead, responses=errors(401, 403, 404)
)
def update_motorcycle(
    id: ResourceId, body: MotorcycleUpdate, rider: CurrentRider, db: DbSession
):
    return service.update_motorcycle(db, rider, id, body)


@motorcycles_router.delete(
    "/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404, 409)
)
def delete_motorcycle(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_motorcycle(db, rider, id)
    return SuccessResponse()


# ---------- maintenance records ----------

@maintenance_router.get(
    "/motorcycles/{id}/maintenance",
    response_model=list[MaintenanceRecordRead],
    responses=errors(401, 403, 404),
)
def list_maintenance(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.list_maintenance(db, rider, id)


@maintenance_router.post(
    "/motorcycles/{id}/maintenance",
    response_model=MaintenanceRecordRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 403, 404),
)
def create_maintenance(
    id: ResourceId, body: MaintenanceRecordCreate, rider: CurrentRider, db: DbSession
):
    return service.create_maintenance(db, rider, id, body)


@maintenance_router.get(
    "/maintenance/{id}",
    response_model=MaintenanceRecordRead,
    responses=errors(401, 403, 404),
)
def get_maintenance(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.get_maintenance(db, rider, id)


@maintenance_router.put(
    "/maintenance/{id}",
    response_model=MaintenanceRecordRead,
    responses=errors(400, 401, 403, 404),
)
def update_maintenance(
    id: ResourceId, body: MaintenanceRecordUpdate, rider: CurrentRider, db: DbSession
):
    return service.update_maintenance(db, rider, id, body)


@maintenance_router.delete(
    "/maintenance/{id}",
    response_model=SuccessResponse,
    responses=errors(401, 403, 404),
)
def delete_maintenance(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_maintenance(db, rider, id)
    return SuccessResponse()


# ---------- reminders ----------

@maintenance_router.get(
    "/reminders", response_model=list[ReminderRead], responses=errors(401, 403)
)
def list_reminders(
    rider: CurrentRider,
    db: DbSession,
    filters: Annotated[ReminderFilters, Query()],
):
    return service.list_reminders(db, rider, filters.motorcycle_id)


@maintenance_router.post(
    "/reminders",
    response_model=ReminderRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403, 404),
)
def create_reminder(body: ReminderCreate, rider: CurrentRider, db: DbSession):
    return service.create_reminder(db, rider, body)


@maintenance_router.put(
    "/reminders/{id}", response_model=ReminderRead, responses=errors(401, 403, 404)
)
def update_reminder(
    id: ResourceId, body: ReminderUpdate, rider: CurrentRider, db: DbSession
):
    return service.update_reminder(db, rider, id, body)


@maintenance_router.delete(
    "/reminders/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404)
)
def delete_reminder(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_reminder(db, rider, id)
    return SuccessResponse()


# ---------- ride logs ----------

@ride_logs_router.get(
    "",
    response_model=list[RideLogRead],
    responses={**PAGINATED_RESPONSE, **errors(401, 403)},
)
def list_ride_logs(
    response: Response,
    rider: CurrentRider,
    db: DbSession,
    filters: Annotated[RideLogFilters, Query()],
):
    items, total = service.list_ride_logs(db, rider, filters.motorcycle_id, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@ride_logs_router.post(
    "",
    response_model=RideLogRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 403),
)
def create_ride_log(body: RideLogCreate, rider: CurrentRider, db: DbSession):
    return service.create_ride_log(db, rider, body)


@ride_logs_router.get("/{id}", response_model=RideLogRead, responses=errors(401, 403, 404))
def get_ride_log(id: ResourceId, rider: CurrentRider, db: DbSession):
    return service.get_ride_log(db, rider, id)


@ride_logs_router.put(
    "/{id}", response_model=RideLogRead, responses=errors(400, 401, 403, 404)
)
def update_ride_log(id: ResourceId, body: RideLogUpdate, rider: CurrentRider, db: DbSession):
    return service.update_ride_log(db, rider, id, body)


@ride_logs_router.delete(
    "/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404)
)
def delete_ride_log(id: ResourceId, rider: CurrentRider, db: DbSession):
    service.delete_ride_log(db, rider, id)
    return SuccessResponse()
