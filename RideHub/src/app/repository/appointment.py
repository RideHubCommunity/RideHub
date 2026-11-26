from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.appointment import Appointment
from app.models.mechanic import MechanicService, MechanicShop
from app.models.motorcycle import Motorcycle
from app.models.profile import MechanicProfile, RiderProfile
from app.repository.common import paginate
from app.schemas.appointment import AppointmentFilters


def _appointment_query():
    return (
        select(
            Appointment,
            RiderProfile,
            MechanicShop,
            Motorcycle,
            MechanicService,
            MechanicProfile,
        )
        .join(RiderProfile, RiderProfile.id == Appointment.rider_id)
        .join(MechanicShop, MechanicShop.id == Appointment.shop_id)
        .join(Motorcycle, Motorcycle.id == Appointment.motorcycle_id)
        .join(MechanicService, MechanicService.id == Appointment.service_id)
        .outerjoin(MechanicProfile, MechanicProfile.id == Appointment.mechanic_id)
    )


def get_appointment_row(db: Session, appointment_id: int):
    return db.execute(
        _appointment_query().where(Appointment.id == appointment_id)
    ).one_or_none()


def list_for(
    db: Session,
    *,
    rider_id: int | None = None,
    shop_id: int | None = None,
    filters: AppointmentFilters,
):
    statement = _appointment_query()

    if rider_id is not None:
        statement = statement.where(Appointment.rider_id == rider_id)
    if shop_id is not None:
        statement = statement.where(Appointment.shop_id == shop_id)
    if filters.status is not None:
        statement = statement.where(Appointment.status == filters.status)

    # Soonest first, which suits both "upcoming" and "requests" pages.
    statement = statement.order_by(
        Appointment.date, Appointment.time, Appointment.id
    )
    return paginate(db, statement, filters)
