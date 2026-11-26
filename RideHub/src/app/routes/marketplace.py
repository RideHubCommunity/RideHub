from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.dependencies import CurrentUser, DbSession, OptionalUser
from app.routes.common import PAGINATED_RESPONSE, ResourceId, errors
from app.schemas.common import SuccessResponse
from app.schemas.marketplace import (
    ListingCreate,
    ListingUpdate,
    MarketplaceFilters,
    MarketplaceRead,
    SavedListingRead,
)
from app.services import marketplace as service


router = APIRouter(
    prefix="/marketplace",
    tags=["Marketplace"],
)


@router.get(
    "",
    response_model=list[MarketplaceRead],
    responses={**PAGINATED_RESPONSE, **errors(400, 401)},
    # Token is optional here: {} = anonymous allowed.
    openapi_extra={"security": [{}, {"bearerAuth": []}]},
)
def list_listings(
    response: Response,
    db: DbSession,
    filters: Annotated[MarketplaceFilters, Query()],
    user: OptionalUser,
):
    # Public; the token is only used for seller=me.
    items, total = service.list_listings(db, filters, user)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "",
    response_model=MarketplaceRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401),
)
def create_listing(body: ListingCreate, user: CurrentUser, db: DbSession):
    return service.create_listing(db, user, body)


# /saved must be registered before /{id}, otherwise "saved" is read as an id.
@router.get(
    "/saved", response_model=list[MarketplaceRead], responses=errors(401)
)
def list_saved(user: CurrentUser, db: DbSession):
    return service.list_saved(db, user)


@router.get("/{id}", response_model=MarketplaceRead, responses=errors(404))
def get_listing(id: ResourceId, db: DbSession):
    return service.get_listing(db, id)


@router.put(
    "/{id}", response_model=MarketplaceRead, responses=errors(401, 403, 404)
)
def update_listing(id: ResourceId, body: ListingUpdate, user: CurrentUser, db: DbSession):
    return service.update_listing(db, user, id, body)


@router.delete(
    "/{id}", response_model=SuccessResponse, responses=errors(401, 403, 404)
)
def delete_listing(id: ResourceId, user: CurrentUser, db: DbSession):
    service.delete_listing(db, user, id)
    return SuccessResponse()


@router.post(
    "/{id}/save", response_model=SavedListingRead, responses=errors(401, 404, 409)
)
def save_listing(id: ResourceId, user: CurrentUser, db: DbSession):
    return service.save_listing(db, user, id)


@router.delete(
    "/{id}/save", response_model=SuccessResponse, responses=errors(401, 404)
)
def unsave_listing(id: ResourceId, user: CurrentUser, db: DbSession):
    service.unsave_listing(db, user, id)
    return SuccessResponse()
