from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.repository import rider as repository
from app.schemas.rider import RiderRead


def get_rider(db: Session, rider_id: int) -> RiderRead:
    rider = repository.get_rider(db, rider_id)

    if rider is None:
        raise HTTPException(
            status_code=404,
            detail="Rider not found.",
        )

    return RiderRead.model_validate(rider)