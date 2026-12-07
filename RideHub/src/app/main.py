import logging
from contextlib import asynccontextmanager
from time import perf_counter

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.api.v1.routes import api_router
from app.core.database import engine
from app.core.settings import settings


logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    engine.dispose()


app = FastAPI(
    title="RideHub API",
    version="1.0.0",
    lifespan=lifespan,
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request,
    exc: RequestValidationError,
):
    messages = [
        f"{'.'.join(str(part) for part in error['loc'])}: "
        f"{error['msg']}"
        for error in exc.errors()
    ]

    return JSONResponse(
        status_code=422,
        content={"detail": "; ".join(messages)},
    )


@app.exception_handler(IntegrityError)
async def integrity_error_handler(
    request: Request,
    exc: IntegrityError,
):
    # Safety net: services check uniqueness/ownership first and
    # use services.common.commit(), so this should rarely be reached.
    logger.warning("Integrity error: %s", type(exc.orig).__name__)

    return JSONResponse(
        status_code=409,
        content={"detail": "Request conflicts with existing data."},
    )


@app.exception_handler(SQLAlchemyError)
async def database_error_handler(
    request: Request,
    exc: SQLAlchemyError,
):
    logger.error(
        "Database operation failed: %s",
        type(exc).__name__,
    )

    return JSONResponse(
        status_code=500,
        content={"detail": "A database error occurred."},
    )


@app.middleware("http")
async def log_requests(request: Request, call_next):
    started = perf_counter()
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    finally:
        logger.info(
            "%s %s -> %s (%.1f ms)",
            request.method,
            request.url.path,
            status_code,
            (perf_counter() - started) * 1000,
        )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    # Lets the browser send the refresh cookie in local development (website on 3000, API on 8000).
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["X-Total-Count"],
)

app.include_router(api_router)