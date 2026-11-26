from fastapi import APIRouter, status

from app.core.dependencies import Auth, CurrentUser, DbSession
from app.routes.common import errors
from app.schemas.common import SuccessResponse
from app.schemas.user import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserRead,
    UserUpdate,
)
from app.services import auth as auth_service
from app.services import user as user_service


auth_router = APIRouter(prefix="/auth", tags=["Authentication"])
users_router = APIRouter(prefix="/users", tags=["Users"])


@auth_router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    responses=errors(409),
)
def register(body: RegisterRequest, db: DbSession):
    return auth_service.register(db, body)


@auth_router.post(
    "/login",
    response_model=TokenResponse,
    responses=errors(401),
)
def login(body: LoginRequest, db: DbSession):
    return auth_service.login(db, body)


@auth_router.post(
    "/logout",
    response_model=SuccessResponse,
    responses=errors(401),
)
def logout(auth: Auth, db: DbSession):
    auth_service.logout(db, auth)
    return SuccessResponse()


@users_router.get("/me", response_model=UserRead, responses=errors(401))
def get_me(user: CurrentUser):
    return UserRead.model_validate(user)


@users_router.put(
    "/me",
    response_model=UserRead,
    responses=errors(400, 401, 409),
)
def update_me(body: UserUpdate, user: CurrentUser, db: DbSession):
    return user_service.update_me(db, user, body)


@users_router.delete(
    "/me",
    response_model=SuccessResponse,
    responses=errors(401),
)
def delete_me(user: CurrentUser, db: DbSession):
    user_service.delete_me(db, user)
    return SuccessResponse()
