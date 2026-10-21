from datetime import date as DateValue
from typing import Annotated

from fastapi import APIRouter, Body, Query, Response, status

from app.core.dependencies import CurrentRider, CurrentShop, DbSession
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import Pagination, SuccessResponse
from app.schemas.shop import (
    AvailabilityRead,
    AvailabilitySlotCreate,
    MechanicCreate,
    MechanicRead,
    MechanicUpdate,
    ReviewCreate,
    ReviewRead,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    ShopFilters,
    ShopRead,
    ShopUpdate,
)
from app.services import shop as service


router = APIRouter(prefix="/shops", tags=["Mechanic Shops"])


@router.get(
    "",
    response_model=list[ShopRead],
    responses=PAGINATED_RESPONSE,
)
def list_shops(
    response: Response,
    db: DbSession,
    filters: Annotated[ShopFilters, Query()],
):
    items, total = service.list_shops(db, filters)
    response.headers["X-Total-Count"] = str(total)
    return items


# ---------- logged-in shop account ----------
# All /me routes are registered before /{id}; otherwise FastAPI would try
# to read "me" as an id and answer 422.

@router.get("/me", response_model=ShopRead, responses=errors(401, 403))
def get_my_shop(shop: CurrentShop, db: DbSession):
    return service.get_my_shop(db, shop)


@router.put("/me", response_model=ShopRead, responses=errors(401, 403))
def update_my_shop(body: ShopUpdate, shop: CurrentShop, db: DbSession):
    return service.update_my_shop(db, shop, body)


@router.post(
    "/me/mechanics",
    response_model=MechanicRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403),
)
def add_mechanic(body: MechanicCreate, shop: CurrentShop, db: DbSession):
    return service.add_mechanic(db, shop, body)


@router.put(
    "/me/mechanics/{id}",
    response_model=MechanicRead,
    responses=errors(401, 403, 404),
)
def update_mechanic(
    id: ResourceId, body: MechanicUpdate, shop: CurrentShop, db: DbSession
):
    return service.update_mechanic(db, shop, id, body)


@router.delete(
    "/me/mechanics/{id}",
    response_model=SuccessResponse,
    responses=errors(401, 403, 404),
)
def remove_mechanic(id: ResourceId, shop: CurrentShop, db: DbSession):
    service.remove_mechanic(db, shop, id)
    return SuccessResponse()


@router.post(
    "/me/services",
    response_model=ServiceRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403),
)
def add_service(body: ServiceCreate, shop: CurrentShop, db: DbSession):
    return service.add_service(db, shop, body)


@router.put(
    "/me/services/{id}",
    response_model=ServiceRead,
    responses=errors(401, 403, 404),
)
def update_service(
    id: ResourceId, body: ServiceUpdate, shop: CurrentShop, db: DbSession
):
    return service.update_service(db, shop, id, body)


@router.delete(
    "/me/services/{id}",
    response_model=SuccessResponse,
    responses=errors(401, 403, 404, 409),
)
def delete_service(id: ResourceId, shop: CurrentShop, db: DbSession):
    service.delete_service(db, shop, id)
    return SuccessResponse()


@router.put(
    "/me/availability",
    response_model=list[AvailabilityRead],
    responses=errors(400, 401, 403),
)
def replace_availability(
    slots: Annotated[list[AvailabilitySlotCreate], Body()],
    shop: CurrentShop,
    db: DbSession,
):
    return service.replace_availability(db, shop, slots)


# ---------- public ----------

@router.get("/{id}", response_model=ShopRead, responses=errors(404))
def get_shop(id: ResourceId, db: DbSession):
    return service.get_shop(db, id)


@router.get(
    "/{id}/mechanics",
    response_model=list[MechanicRead],
    responses=errors(404),
)
def list_mechanics(id: ResourceId, db: DbSession):
    return service.list_mechanics(db, id)


@router.get(
    "/{id}/services",
    response_model=list[ServiceRead],
    responses=errors(404),
)
def list_services(id: ResourceId, db: DbSession):
    return service.list_services(db, id)


@router.get(
    "/{id}/availability",
    response_model=list[AvailabilityRead],
    responses=errors(404),
)
def list_availability(
    id: ResourceId,
    db: DbSession,
    day: Annotated[
        DateValue | None,
        Query(alias="date", description="Filter by UTC date."),
    ] = None,
):
    return service.list_availability(db, id, day)


@router.get(
    "/{id}/reviews",
    response_model=list[ReviewRead],
    responses={**PAGINATED_RESPONSE, **errors(404)},
)
def list_reviews(
    id: ResourceId,
    response: Response,
    db: DbSession,
    paging: Annotated[Pagination, Query()],
):
    items, total = service.list_reviews(db, id, paging)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "/{id}/reviews",
    response_model=ReviewRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(400, 401, 403, 404, 409),
)
def create_review(
    id: ResourceId, body: ReviewCreate, rider: CurrentRider, db: DbSession
):
    return service.create_review(db, rider, id, body)
