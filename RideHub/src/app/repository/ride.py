from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.ride import RideEvent, RideParticipant
from app.repository.common import literal_contains, paginate
from app.schemas.ride import RideFilters


def _ride_query():
    participants = (
        select(
            RideParticipant.ride_id,
            func.count(RideParticipant.id).label("count"),
        )
        .group_by(RideParticipant.ride_id)
        .subquery()
    )

    return (
        select(
            RideEvent,
            func.coalesce(
                participants.c.count, 0
            ).label("participant_count"),
        )
        .outerjoin(
            participants,
            participants.c.ride_id == RideEvent.id,
        )
    )


def list_rides(db: Session, filters: RideFilters):
    statement = _ride_query().where(
        RideEvent.start_time > datetime.now(timezone.utc)
    )

    if filters.location is not None:
        statement = statement.where(
            literal_contains(
                RideEvent.location,
                filters.location,
            )
        )

    if filters.date is not None:
        start = datetime.combine(
            filters.date,
            time.min,
            tzinfo=timezone.utc,
        )

        statement = statement.where(
            RideEvent.start_time >= start
        )

        if filters.date < date.max:
            statement = statement.where(
                RideEvent.start_time < start + timedelta(days=1)
            )

    statement = statement.order_by(
        RideEvent.start_time,
        RideEvent.id,
    )

    return paginate(db, statement, filters)


def get_ride(db: Session, ride_id: int):
    return db.execute(
        _ride_query().where(RideEvent.id == ride_id)
    ).one_or_none()

def participant_count(db: Session, ride_id: int) -> int:
    return int(
        db.scalar(
            select(func.count(RideParticipant.id)).where(
                RideParticipant.ride_id == ride_id
            )
        )
        or 0
    )


def get_participation(db: Session, ride_id: int, rider_id: int):
    return db.scalar(
        select(RideParticipant).where(
            RideParticipant.ride_id == ride_id,
            RideParticipant.rider_id == rider_id,
        )
    )
