from typing import Annotated

from fastapi import Path

from app.schemas.common import ErrorResponse, MAX_INT


ResourceId = Annotated[int, Path(ge=1, le=MAX_INT)]

PAGINATED_RESPONSE = {
    200: {
        "headers": {
            "X-Total-Count": {
                "description": "Total matching items across all pages.",
                "schema": {"type": "integer", "minimum": 0},
            }
        }
    }
}


def errors(*codes: int) -> dict:
    """OpenAPI docs for error responses, e.g. responses=errors(401, 404)."""
    text = {
        400: "Request breaks a business rule",
        401: "Missing or invalid authentication",
        403: "Role or ownership does not allow this action",
        404: "Resource not found",
        409: "Conflicts with existing data or state",
        429: "Too many failed attempts, try again later",
    }
    return {
        code: {"model": ErrorResponse, "description": text[code]}
        for code in codes
    }
