from fastapi import APIRouter

from app.core.dependencies import CurrentRider, DbSession
from app.routes.common import ResourceId, errors
from app.schemas.rider import RiderProfileUpdate, RiderRead
from app.services import garage as garage_service
from app.services import rider as service


router = APIRouter(prefix="/riders", tags=["Riders"])


# /me must be registered before /{id}, otherwise "me" is parsed as an id.
@router.get("/me", response_model=RiderRead, responses=errors(401, 403))
def get_my_profile(rider: CurrentRider):
    return RiderRead.model_validate(rider)


@router.put("/me", response_model=RiderRead, responses=errors(401, 403))
def update_my_profile(body: RiderProfileUpdate, rider: CurrentRider, db: DbSession):
    return garage_service.update_my_profile(db, rider, body)


@router.get("/{id}", response_model=RiderRead, responses=errors(404))
def get_rider(id: ResourceId, db: DbSession):
    return service.get_rider(db, id)
