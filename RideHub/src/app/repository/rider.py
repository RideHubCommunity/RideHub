from sqlalchemy.orm import Session

from app.models.profile import RiderProfile


def get_rider(db: Session, rider_id: int):
    return db.get(RiderProfile, rider_id)