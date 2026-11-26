from datetime import date

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.appointment import Appointment, Review
from app.models.mechanic import AvailabilitySlot, MechanicService, MechanicShop
from app.models.profile import MechanicProfile, RiderProfile
from app.repository import shop as repository
from app.schemas.common import Pagination, RiderSummary
from app.schemas.shop import (
    AvailabilityRead,
    AvailabilitySlotCreate,
    MechanicCreate,
    MechanicRead,
    MechanicUpdate,
    ReviewCreate,
    ReviewRead,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    ShopFilters,
    ShopRead,
    ShopUpdate,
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


def _shop_response(row) -> ShopRead:
    shop, average_rating, review_count = row

    return ShopRead.model_validate(shop).model_copy(
        update={
            "average_rating": float(average_rating),
            "review_count": int(review_count),
        }
    )


def _require_shop(db: Session, shop_id: int) -> None:
    if not repository.shop_exists(db, shop_id):
        raise HTTPException(
            status_code=404,
            detail="Shop not found.",
        )


def list_shops(db: Session, filters: ShopFilters):
    rows, total = repository.list_shops(db, filters)
    return [_shop_response(row) for row in rows], total


def get_shop(db: Session, shop_id: int) -> ShopRead:
    row = repository.get_shop(db, shop_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Shop not found.",
        )

    return _shop_response(row)


def list_mechanics(
    db: Session, shop_id: int
) -> list[MechanicRead]:
    _require_shop(db, shop_id)

    return [
        MechanicRead.model_validate(item)
        for item in repository.list_mechanics(db, shop_id)
    ]


def list_services(
    db: Session, shop_id: int
) -> list[ServiceRead]:
    _require_shop(db, shop_id)

    return [
        ServiceRead.model_validate(item)
        for item in repository.list_services(db, shop_id)
    ]


def list_availability(
    db: Session, shop_id: int, day: date | None
) -> list[AvailabilityRead]:
    _require_shop(db, shop_id)

    return [
        AvailabilityRead.model_validate(item)
        for item in repository.list_availability(
            db, shop_id, day
        )
    ]


def list_reviews(
    db: Session, shop_id: int, paging: Pagination
):
    _require_shop(db, shop_id)
    rows, total = repository.list_reviews(db, shop_id, paging)

    items = [
        ReviewRead(
            id=review.id,
            appointment_id=review.appointment_id,
            rider_id=review.rider_id,
            shop_id=review.shop_id,
            rating=review.rating,
            comment=review.comment,
            created_at=review.created_at,
            rider=RiderSummary.model_validate(rider),
        )
        for review, rider in rows
    ]

    return items, total

# ---------- shop account (/shops/me) ----------

def get_my_shop(db: Session, shop: MechanicShop) -> ShopRead:
    return get_shop(db, shop.id)


def update_my_shop(db: Session, shop: MechanicShop, body: ShopUpdate) -> ShopRead:
    for field, value in body.changes().items():
        setattr(shop, field, value)
    commit(db)
    return get_shop(db, shop.id)


def _own_mechanic(db: Session, shop: MechanicShop, mechanic_id: int) -> MechanicProfile:
    mechanic = db.get(MechanicProfile, mechanic_id)
    # Another shop's mechanic looks the same as a missing one from here.
    if mechanic is None or mechanic.shop_id != shop.id:
        raise not_found("Mechanic")
    return mechanic


def add_mechanic(db: Session, shop: MechanicShop, body: MechanicCreate) -> MechanicRead:
    mechanic = MechanicProfile(shop_id=shop.id, **body.model_dump())
    db.add(mechanic)
    commit(db)
    return MechanicRead.model_validate(mechanic)


def update_mechanic(
    db: Session, shop: MechanicShop, mechanic_id: int, body: MechanicUpdate
) -> MechanicRead:
    mechanic = _own_mechanic(db, shop, mechanic_id)
    for field, value in body.changes().items():
        setattr(mechanic, field, value)
    commit(db)
    return MechanicRead.model_validate(mechanic)


def remove_mechanic(db: Session, shop: MechanicShop, mechanic_id: int) -> None:
    mechanic = _own_mechanic(db, shop, mechanic_id)
    # Appointments keep their history without the assigned mechanic.
    db.execute(
        update(Appointment)
        .where(Appointment.mechanic_id == mechanic.id)
        .values(mechanic_id=None),
        execution_options={"synchronize_session": False},
    )
    db.delete(mechanic)
    commit(db)


def _own_service(db: Session, shop: MechanicShop, service_id: int) -> MechanicService:
    service = db.get(MechanicService, service_id)
    if service is None or service.shop_id != shop.id:
        raise not_found("Service")
    return service


def add_service(db: Session, shop: MechanicShop, body: ServiceCreate) -> ServiceRead:
    service = MechanicService(shop_id=shop.id, **body.model_dump())
    db.add(service)
    commit(db)
    return ServiceRead.model_validate(service)


def update_service(
    db: Session, shop: MechanicShop, service_id: int, body: ServiceUpdate
) -> ServiceRead:
    service = _own_service(db, shop, service_id)
    for field, value in body.changes().items():
        setattr(service, field, value)
    commit(db)
    return ServiceRead.model_validate(service)


def delete_service(db: Session, shop: MechanicShop, service_id: int) -> None:
    service = _own_service(db, shop, service_id)
    if repository.service_in_use(db, service.id):
        raise conflict(
            "This service is used by appointments, so it can't be deleted. "
            "Edit it instead."
        )
    db.delete(service)
    commit(db)


MAX_SLOTS_PER_REQUEST = 500


def replace_availability(
    db: Session, shop: MechanicShop, slots: list[AvailabilitySlotCreate]
) -> list[AvailabilityRead]:
    """Replace the shop's OPEN future slots with `slots`.

    Booked slots (pending / confirmed / completed appointments) are kept.
    Open slots that an old cancelled/declined appointment still points to
    can't be deleted, so they are hidden (is_available = false) instead.
    """
    if len(slots) > MAX_SLOTS_PER_REQUEST:
        raise bad_request(f"Send at most {MAX_SLOTS_PER_REQUEST} slots at once.")

    now = utcnow()
    wanted = sorted(slots, key=lambda s: s.start_time)

    for slot in wanted:
        if slot.end_time <= slot.start_time:
            raise bad_request("Each slot's end_time must be after its start_time.")
        if slot.start_time <= now:
            raise bad_request("Slots must start in the future.")
    for earlier, later in zip(wanted, wanted[1:]):
        if later.start_time < earlier.end_time:
            raise bad_request("Slots in the request overlap each other.")

    existing = repository.future_slots(db, shop.id, now)
    by_times = {
        (as_utc(slot.start_time), as_utc(slot.end_time)): (slot, booked, referenced)
        for slot, booked, referenced in existing
    }

    booked_ranges = [key for key, (_, booked, _) in by_times.items() if booked]
    for slot in wanted:
        key = (slot.start_time, slot.end_time)
        if key in by_times and by_times[key][1]:
            continue  # same as a booked slot: nothing to do
        for start, end in booked_ranges:
            if slot.start_time < end and start < slot.end_time:
                raise bad_request(
                    "A slot overlaps a time that is already booked."
                )

    wanted_keys = {(s.start_time, s.end_time): s for s in wanted}

    for key, (slot, booked, referenced) in by_times.items():
        if booked:
            continue
        if key in wanted_keys:
            slot.is_available = wanted_keys[key].is_available
        elif referenced:
            slot.is_available = False
        else:
            db.delete(slot)

    for key, item in wanted_keys.items():
        if key not in by_times:
            db.add(
                AvailabilitySlot(
                    shop_id=shop.id,
                    start_time=item.start_time,
                    end_time=item.end_time,
                    is_available=item.is_available,
                )
            )

    commit(db, "Two slots have the same start and end time.")

    return [
        AvailabilityRead.model_validate(slot)
        for slot, _, _ in repository.future_slots(db, shop.id, now)
    ]


# ---------- reviews (rider accounts) ----------

def create_review(
    db: Session, rider: RiderProfile, shop_id: int, body: ReviewCreate
) -> ReviewRead:
    _require_shop(db, shop_id)

    appointment = db.get(Appointment, body.appointment_id)
    if appointment is None:
        raise not_found("Appointment")
    if appointment.rider_id != rider.id:
        raise forbidden("You can only review your own appointments.")
    if appointment.shop_id != shop_id:
        raise forbidden("This appointment was not at this shop.")
    if appointment.status != "completed":
        raise bad_request("You can only review a completed appointment.")
    if db.scalar(select(Review.id).where(Review.appointment_id == appointment.id)):
        raise conflict("This appointment has already been reviewed.")

    review = Review(
        appointment_id=appointment.id,
        rider_id=rider.id,
        shop_id=shop_id,
        rating=body.rating,
        comment=body.comment,
    )
    db.add(review)
    commit(db, "This appointment has already been reviewed.")
    db.refresh(review)

    return ReviewRead(
        id=review.id,
        appointment_id=review.appointment_id,
        rider_id=review.rider_id,
        shop_id=review.shop_id,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
        rider=RiderSummary.model_validate(rider),
    )
