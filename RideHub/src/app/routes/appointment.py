from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, Response, status

from app.core.dependencies import CurrentRider, CurrentShop, CurrentUser, DbSession
from app.core.email import Email, send_email
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentFilters,
    AppointmentRead,
    AppointmentStatusUpdate,
)
from app.services import appointment as service
from app.services import notifications


router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _queue(background_tasks: BackgroundTasks, email: Email | None) -> None:
    # Sent after the response, so SMTP never slows down or breaks the request.
    if email is not None:
        background_tasks.add_task(send_email, email)


@router.post(
    "",
    response_model=AppointmentRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 403, 404, 409),
)
def create_appointment(
    body: AppointmentCreate,
    rider: CurrentRider,
    db: DbSession,
    background_tasks: BackgroundTasks,
):
    appointment = service.create_appointment(db, rider, body)
    _queue(background_tasks, notifications.booking_requested(db, appointment))
    return appointment


# /me must be registered before /{id}.
@router.get(
    "/me",
    response_model=list[AppointmentRead],
    responses={**PAGINATED_RESPONSE, **errors(401)},
)
def list_my_appointments(
    response: Response,
    user: CurrentUser,
    db: DbSession,
    filters: Annotated[AppointmentFilters, Query()],
):
    items, total = service.list_my_appointments(db, user, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.get(
    "/{id}", response_model=AppointmentRead, responses=errors(401, 403, 404)
)
def get_appointment(id: ResourceId, user: CurrentUser, db: DbSession):
    return service.get_appointment(db, user, id)


@router.delete(
    "/{id}", response_model=AppointmentRead, responses=errors(401, 403, 404, 409)
)
def cancel_appointment(id: ResourceId, user: CurrentUser, db: DbSession):
    return service.cancel_appointment(db, user, id)


@router.put(
    "/{id}/status",
    response_model=AppointmentRead,
    responses=errors(400, 401, 403, 404, 409),
)
def update_status(
    id: ResourceId,
    body: AppointmentStatusUpdate,
    shop: CurrentShop,
    db: DbSession,
    background_tasks: BackgroundTasks,
):
    appointment = service.update_status(db, shop, id, body)
    _queue(background_tasks, notifications.shop_responded(db, appointment))
    return appointment
