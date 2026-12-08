from typing import Annotated

from fastapi import APIRouter, Cookie, Request, Response, status

from app.core.auth import REFRESH_COOKIE, REFRESH_COOKIE_PATH
from app.core.dependencies import Auth, CurrentUser, DbSession
from app.core.settings import settings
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

# The refresh token cookie, if the browser sent one.
RefreshCookie = Annotated[str | None, Cookie(alias=REFRESH_COOKIE)]

# httponly: JavaScript can't read the cookie, so an injected script can't steal it.
# secure: the browser sends it only over HTTPS (browsers make an exception for http://localhost).
# samesite="strict": other websites can't make the browser send it.
COOKIE_OPTIONS = {
    "path": REFRESH_COOKIE_PATH,
    "httponly": True,
    "secure": True,
    "samesite": "strict",
}


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        REFRESH_COOKIE,
        token,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        **COOKIE_OPTIONS,
    )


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
    responses=errors(401, 429),
)
def login(body: LoginRequest, db: DbSession, request: Request, response: Response):
    # The visitor's address. Behind Caddy, uvicorn reads it from X-Forwarded-For.
    client_ip = request.client.host if request.client else "unknown"
    tokens, refresh_token = auth_service.login(db, body, client_ip)
    _set_refresh_cookie(response, refresh_token)
    return tokens


# Swaps the refresh cookie for a new access token and a new refresh cookie.
@auth_router.post(
    "/refresh",
    response_model=TokenResponse,
    responses=errors(401),
)
def refresh(db: DbSession, response: Response, refresh_token: RefreshCookie = None):
    tokens, new_token = auth_service.refresh(db, refresh_token)
    _set_refresh_cookie(response, new_token)
    return tokens


@auth_router.post(
    "/logout",
    response_model=SuccessResponse,
    responses=errors(401),
)
def logout(auth: Auth, db: DbSession, response: Response, refresh_token: RefreshCookie = None):
    auth_service.logout(db, auth, refresh_token)
    response.delete_cookie(REFRESH_COOKIE, **COOKIE_OPTIONS)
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