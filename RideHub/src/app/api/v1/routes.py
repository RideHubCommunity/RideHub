from fastapi import APIRouter

from app.routes.appointment import router as appointment_router
from app.routes.auth import auth_router, users_router
from app.routes.community import router as community_router
from app.routes.garage import (
    maintenance_router,
    motorcycles_router,
    ride_logs_router,
)
from app.routes.group import router as group_router
from app.routes.marketplace import router as marketplace_router
from app.routes.message import router as message_router
from app.routes.ride import router as ride_router
from app.routes.rider import router as rider_router
from app.routes.shop import router as shop_router
from app.schemas.common import ErrorResponse


api_router = APIRouter(
    prefix="/api",
    responses={
        422: {
            "model": ErrorResponse,
            "description": "Request data failed validation.",
        }
    },
)

# Same order as the tags in ridehub-openapi.yaml.
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(rider_router)
api_router.include_router(motorcycles_router)
api_router.include_router(community_router)
api_router.include_router(ride_router)
api_router.include_router(group_router)
api_router.include_router(ride_logs_router)
api_router.include_router(maintenance_router)
api_router.include_router(shop_router)
api_router.include_router(appointment_router)
api_router.include_router(marketplace_router)
api_router.include_router(message_router)
