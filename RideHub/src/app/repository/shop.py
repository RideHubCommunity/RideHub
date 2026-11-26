from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import Float, case, cast, func, select
from sqlalchemy.orm import Session

from app.models.appointment import Appointment, Review
from app.models.mechanic import (
    AvailabilitySlot,
    MechanicService,
    MechanicShop,
)
from app.models.profile import MechanicProfile, RiderProfile
from app.repository.common import literal_contains
from app.schemas.common import Pagination
from app.schemas.shop import ShopFilters

ACTIVE_STATUSES = ["pending", "confirmed", "completed"]


def _shop_query():
    ratings = (
        select(
            Review.shop_id,
            func.avg(cast(Review.rating, Float)).label("average_rating"),
            func.count(Review.id).label("review_count"),
        )
        .group_by(Review.shop_id)
        .subquery()
    )

    average = func.coalesce(ratings.c.average_rating, 0.0)

    statement = (
        select(
            MechanicShop,
            average.label("average_rating"),
            func.coalesce(
                ratings.c.review_count, 0
            ).label("review_count"),
        )
        .outerjoin(
            ratings,
            ratings.c.shop_id == MechanicShop.id,
        )
    )

    return statement, average


def _open_slots(day: date | None = None):
    reserved = (
        select(Appointment.id)
        .where(
            Appointment.availability_id == AvailabilitySlot.id,
            Appointment.status.in_(ACTIVE_STATUSES),
        )
        .correlate(AvailabilitySlot)
        .exists()
    )

    statement = select(AvailabilitySlot).where(
        # SQL Server has no "IS 1"; == becomes "= 1", which every database accepts.
        AvailabilitySlot.is_available == True,  # noqa: E712
        AvailabilitySlot.start_time > datetime.now(timezone.utc),
        ~reserved,
    )

    if day is not None:
        start = datetime.combine(
            day, time.min, tzinfo=timezone.utc
        )
        statement = statement.where(
            AvailabilitySlot.start_time >= start
        )

        if day < date.max:
            statement = statement.where(
                AvailabilitySlot.start_time
                < start + timedelta(days=1)
            )

    return statement


def list_shops(db: Session, filters: ShopFilters):
    statement, average = _shop_query()

    if filters.location is not None:
        statement = statement.where(
            literal_contains(MechanicShop.location, filters.location)
        )

    if filters.service is not None:
        matching_service = (
            select(MechanicService.id)
            .where(
                MechanicService.shop_id == MechanicShop.id,
                literal_contains(MechanicService.name, filters.service),
            )
            .exists()
        )
        statement = statement.where(matching_service)

    if filters.rating is not None:
        statement = statement.where(
            average >= filters.rating
        )

    if filters.date is not None:
        matching_slot = (
            _open_slots(filters.date)
            .where(
                AvailabilitySlot.shop_id == MechanicShop.id
            )
            .exists()
        )
        statement = statement.where(matching_slot)

    total = db.scalar(
        select(func.count()).select_from(statement.subquery())
    )

    rows = db.execute(
        statement
        .order_by(MechanicShop.id)
        .offset((filters.page - 1) * filters.limit)
        .limit(filters.limit)
    ).all()

    return rows, int(total or 0)


def get_shop(db: Session, shop_id: int):
    statement, _ = _shop_query()

    return db.execute(
        statement.where(MechanicShop.id == shop_id)
    ).one_or_none()


def shop_exists(db: Session, shop_id: int) -> bool:
    return db.scalar(
        select(MechanicShop.id).where(
            MechanicShop.id == shop_id
        )
    ) is not None


def list_mechanics(db: Session, shop_id: int):
    return db.scalars(
        select(MechanicProfile)
        .where(MechanicProfile.shop_id == shop_id)
        .order_by(MechanicProfile.id)
    ).all()


def list_services(db: Session, shop_id: int):
    return db.scalars(
        select(MechanicService)
        .where(MechanicService.shop_id == shop_id)
        .order_by(MechanicService.id)
    ).all()


def list_availability(
    db: Session, shop_id: int, day: date | None
):
    return db.scalars(
        _open_slots(day)
        .where(AvailabilitySlot.shop_id == shop_id)
        .order_by(
            AvailabilitySlot.start_time,
            AvailabilitySlot.id,
        )
    ).all()


def list_reviews(
    db: Session, shop_id: int, paging: Pagination
):
    total = db.scalar(
        select(func.count(Review.id)).where(
            Review.shop_id == shop_id
        )
    )

    rows = db.execute(
        select(Review, RiderProfile)
        .join(
            RiderProfile,
            RiderProfile.id == Review.rider_id,
        )
        .where(Review.shop_id == shop_id)
        .order_by(Review.created_at.desc(), Review.id.desc())
        .offset((paging.page - 1) * paging.limit)
        .limit(paging.limit)
    ).all()

    return rows, int(total or 0)


def service_in_use(db: Session, service_id: int) -> bool:
    return db.scalar(
        select(Appointment.id)
        .where(Appointment.service_id == service_id)
        .limit(1)
    ) is not None


def future_slots(db: Session, shop_id: int, now: datetime):
    """All of a shop's future slots with two flags:

    booked      - held by a pending / confirmed / completed appointment
    referenced  - used by any appointment (so the row can't be deleted)
    """
    booked = (
        select(Appointment.id)
        .where(
            Appointment.availability_id == AvailabilitySlot.id,
            Appointment.status.in_(ACTIVE_STATUSES),
        )
        .correlate(AvailabilitySlot)
        .exists()
    )
    referenced = (
        select(Appointment.id)
        .where(Appointment.availability_id == AvailabilitySlot.id)
        .correlate(AvailabilitySlot)
        .exists()
    )

    rows = db.execute(
        select(AvailabilitySlot)
        .add_columns(
            # CASE WHEN EXISTS(...) is valid in a SQL Server select list;
            # a bare EXISTS(...) is not.
            case((booked, 1), else_=0).label("booked"),
            case((referenced, 1), else_=0).label("referenced"),
        )
        .where(
            AvailabilitySlot.shop_id == shop_id,
            AvailabilitySlot.start_time > now,
        )
        .order_by(AvailabilitySlot.start_time, AvailabilitySlot.id)
    ).all()

    return [
        (row.AvailabilitySlot, bool(row.booked), bool(row.referenced))
        for row in rows
    ]
