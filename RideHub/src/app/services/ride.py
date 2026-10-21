from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.profile import RiderProfile
from app.models.ride import RideEvent, RideParticipant
from app.repository import cleanup
from app.repository import ride as repository
from app.schemas.ride import (
    RideCreate,
    RideFilters,
    RideParticipantRead,
    RideRead,
    RideUpdate,
)
from app.services.common import (
    as_utc,
    bad_request,
    commit,
    conflict,
    forbidden,
    not_found,
    utcnow,
)


def _ride_response(row) -> RideRead:
    ride = row.RideEvent

    return RideRead(
        id=ride.id,
        organizer_id=ride.organizer_id,
        title=ride.title,
        description=ride.description,
        location=ride.location,
        start_time=ride.start_time,
        max_riders=ride.max_riders,
        participant_count=row.participant_count,
        created_at=ride.created_at,
    )


def list_rides(db: Session, filters: RideFilters):
    rows, total = repository.list_rides(db, filters)
    return [_ride_response(row) for row in rows], total


def get_ride(db: Session, ride_id: int) -> RideRead:
    row = repository.get_ride(db, ride_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Ride not found.",
        )

    return _ride_response(row)

# ---------- writes (rider accounts only) ----------

def _own_ride(db: Session, rider: RiderProfile, ride_id: int) -> RideEvent:
    ride = db.get(RideEvent, ride_id)
    if ride is None:
        raise not_found("Ride")
    if ride.organizer_id != rider.id:
        raise forbidden("Only the organizer can change this ride.")
    return ride


def _require_future(start_time) -> None:
    if as_utc(start_time) <= utcnow():
        raise bad_request("start_time must be in the future.")


def create_ride(db: Session, rider: RiderProfile, body: RideCreate) -> RideRead:
    _require_future(body.start_time)

    ride = RideEvent(organizer_id=rider.id, **body.model_dump())
    db.add(ride)
    commit(db)
    return get_ride(db, ride.id)


def update_ride(
    db: Session, rider: RiderProfile, ride_id: int, body: RideUpdate
) -> RideRead:
    ride = _own_ride(db, rider, ride_id)
    changes = body.changes()

    if "start_time" in changes:
        _require_future(changes["start_time"])

    max_riders = changes.get("max_riders")
    if max_riders is not None:
        joined = repository.participant_count(db, ride.id)
        if max_riders < joined:
            raise bad_request(
                f"max_riders cannot be below the {joined} riders already joined."
            )

    for field, value in changes.items():
        setattr(ride, field, value)
    commit(db)
    return get_ride(db, ride.id)


def delete_ride(db: Session, rider: RiderProfile, ride_id: int) -> None:
    ride = _own_ride(db, rider, ride_id)
    cleanup.delete_rides(db, [ride.id])
    commit(db)


def join_ride(db: Session, rider: RiderProfile, ride_id: int) -> RideParticipantRead:
    ride = db.get(RideEvent, ride_id)
    if ride is None:
        raise not_found("Ride")

    if repository.get_participation(db, ride.id, rider.id) is not None:
        raise conflict("You already joined this ride.")
    if as_utc(ride.start_time) <= utcnow():
        raise conflict("This ride has already started.")
    if (
        ride.max_riders is not None
        and repository.participant_count(db, ride.id) >= ride.max_riders
    ):
        raise conflict("This ride is full.")

    participant = RideParticipant(ride_id=ride.id, rider_id=rider.id)
    db.add(participant)
    commit(db, "You already joined this ride.")
    db.refresh(participant)
    return RideParticipantRead.model_validate(participant)


def leave_ride(db: Session, rider: RiderProfile, ride_id: int) -> None:
    if db.get(RideEvent, ride_id) is None:
        raise not_found("Ride")

    participation = repository.get_participation(db, ride_id, rider.id)
    if participation is None:
        raise not_found("Participation")

    db.delete(participation)
    commit(db)
