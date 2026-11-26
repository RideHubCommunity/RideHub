from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.appointment import Appointment
from app.models.maintenance import MaintenanceRecord
from app.models.mechanic import AvailabilitySlot, MechanicService, MechanicShop
from app.models.motorcycle import Motorcycle
from app.models.profile import MechanicProfile, RiderProfile
from app.models.user import User
from app.repository import appointment as repository
from app.repository.shop import ACTIVE_STATUSES
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentFilters,
    AppointmentRead,
    AppointmentStatusUpdate,
    MechanicSummary,
    MotorcycleSummary,
    ServiceSummary,
    ShopSummary,
)
from app.schemas.common import RiderSummary
from app.services.common import (
    as_utc,
    bad_request,
    commit,
    conflict,
    forbidden,
    not_found,
    utcnow,
)


SLOT_TAKEN = "This time slot is no longer available."

# Which status changes the shop may make with PUT /status.
ALLOWED_CHANGES = {
    ("pending", "confirmed"),
    ("pending", "declined"),
    ("confirmed", "completed"),
}


def _response(row) -> AppointmentRead:
    appointment = row.Appointment
    mechanic = row.MechanicProfile

    return AppointmentRead(
        id=appointment.id,
        rider_id=appointment.rider_id,
        shop_id=appointment.shop_id,
        motorcycle_id=appointment.motorcycle_id,
        service_id=appointment.service_id,
        availability_id=appointment.availability_id,
        mechanic_id=appointment.mechanic_id,
        date=appointment.date,
        time=appointment.time,
        notes=appointment.notes,
        status=appointment.status,
        completion_notes=appointment.completion_notes,
        final_mileage=appointment.final_mileage,
        final_cost=appointment.final_cost,
        created_at=appointment.created_at,
        rider=RiderSummary.model_validate(row.RiderProfile),
        shop=ShopSummary.model_validate(row.MechanicShop),
        motorcycle=MotorcycleSummary.model_validate(row.Motorcycle),
        service=ServiceSummary.model_validate(row.MechanicService),
        mechanic=None if mechanic is None else MechanicSummary.model_validate(mechanic),
    )


def _read(db: Session, appointment_id: int) -> AppointmentRead:
    return _response(repository.get_appointment_row(db, appointment_id))


def _party(db: Session, user: User) -> tuple[int | None, int | None]:
    """(rider_id, shop_id) for the logged-in user; one of them is None."""
    if user.role == "rider":
        rider_id = db.scalar(select(RiderProfile.id).where(RiderProfile.user_id == user.id))
        return rider_id, None
    shop_id = db.scalar(select(MechanicShop.id).where(MechanicShop.user_id == user.id))
    return None, shop_id


def _visible_appointment(db: Session, user: User, appointment_id: int) -> Appointment:
    appointment = db.get(Appointment, appointment_id)
    if appointment is None:
        raise not_found("Appointment")

    rider_id, shop_id = _party(db, user)
    if appointment.rider_id != rider_id and appointment.shop_id != shop_id:
        raise forbidden("You are not part of this appointment.")
    return appointment


def _claim_status(db: Session, appointment: Appointment, new_status: str) -> None:
    """Change the status only if nobody changed it since we read it.

    UPDATE ... WHERE id = :id AND status = :status_we_read is atomic in the
    database: if two requests race, the second one updates 0 rows and gets a
    409 instead of repeating the side effects (e.g. a second maintenance record).
    """
    expected = appointment.status
    result = db.execute(
        update(Appointment)
        .where(Appointment.id == appointment.id, Appointment.status == expected)
        .values(status=new_status),
        execution_options={"synchronize_session": False},
    )
    if result.rowcount != 1:
        db.rollback()
        raise conflict("This appointment was just changed by someone else. Reload and try again.")
    appointment.status = new_status


# ---------- rider: book ----------

def create_appointment(
    db: Session, rider: RiderProfile, body: AppointmentCreate
) -> AppointmentRead:
    if db.get(MechanicShop, body.shop_id) is None:
        raise not_found("Shop")

    motorcycle = db.get(Motorcycle, body.motorcycle_id)
    if motorcycle is None:
        raise not_found("Motorcycle")
    if motorcycle.rider_id != rider.id:
        raise forbidden("This motorcycle belongs to another rider.")

    service = db.get(MechanicService, body.service_id)
    if service is None:
        raise not_found("Service")
    if service.shop_id != body.shop_id:
        raise bad_request("This service is offered by a different shop.")

    slot = db.get(AvailabilitySlot, body.availability_id)
    if slot is None:
        raise not_found("Time slot")
    if slot.shop_id != body.shop_id:
        raise bad_request("This time slot belongs to a different shop.")

    start = as_utc(slot.start_time)
    if start <= utcnow():
        raise bad_request("This time slot is in the past.")

    taken = db.scalar(
        select(Appointment.id).where(
            Appointment.availability_id == slot.id,
            Appointment.status.in_(ACTIVE_STATUSES),
        )
    )
    if not slot.is_available or taken is not None:
        raise conflict(SLOT_TAKEN)

    appointment = Appointment(
        rider_id=rider.id,
        shop_id=body.shop_id,
        motorcycle_id=motorcycle.id,
        service_id=service.id,
        availability_id=slot.id,
        date=start.date(),
        time=start.time().replace(tzinfo=None),
        notes=body.notes,
        status="pending",
    )
    db.add(appointment)
    slot.is_available = False

    # The filtered unique index on availability_id catches double bookings
    # that race past the check above.
    commit(db, SLOT_TAKEN)
    return _read(db, appointment.id)


# ---------- both roles ----------

def list_my_appointments(db: Session, user: User, filters: AppointmentFilters):
    rider_id, shop_id = _party(db, user)
    if rider_id is None and shop_id is None:
        return [], 0

    rows, total = repository.list_for(
        db, rider_id=rider_id, shop_id=shop_id, filters=filters
    )
    return [_response(row) for row in rows], total


def get_appointment(db: Session, user: User, appointment_id: int) -> AppointmentRead:
    _visible_appointment(db, user, appointment_id)
    return _read(db, appointment_id)


def cancel_appointment(db: Session, user: User, appointment_id: int) -> AppointmentRead:
    appointment = _visible_appointment(db, user, appointment_id)

    if appointment.status not in ("pending", "confirmed"):
        raise conflict(f"A {appointment.status} appointment can't be cancelled.")

    _claim_status(db, appointment, "cancelled")
    slot = db.get(AvailabilitySlot, appointment.availability_id)
    if slot is not None:
        slot.is_available = True

    commit(db)
    return _read(db, appointment.id)


# ---------- shop: confirm / decline / complete ----------

def update_status(
    db: Session,
    shop: MechanicShop,
    appointment_id: int,
    body: AppointmentStatusUpdate,
) -> AppointmentRead:
    appointment = db.get(Appointment, appointment_id)
    if appointment is None:
        raise not_found("Appointment")
    if appointment.shop_id != shop.id:
        raise forbidden("This appointment belongs to another shop.")

    if (appointment.status, body.status) not in ALLOWED_CHANGES:
        raise conflict(
            f"Can't change a {appointment.status} appointment to {body.status}."
        )

    sent = body.model_fields_set
    completion_fields = {"completion_notes", "final_mileage", "final_cost"} & sent
    if completion_fields and body.status != "completed":
        raise bad_request(
            "completion_notes, final_mileage and final_cost are only "
            "accepted with status completed."
        )

    if "mechanic_id" in sent:
        if body.mechanic_id is not None:
            mechanic = db.get(MechanicProfile, body.mechanic_id)
            if mechanic is None or mechanic.shop_id != shop.id:
                raise bad_request("This mechanic is not on your shop's staff.")
        appointment.mechanic_id = body.mechanic_id

    _claim_status(db, appointment, body.status)

    if body.status == "declined":
        slot = db.get(AvailabilitySlot, appointment.availability_id)
        if slot is not None:
            slot.is_available = True

    if body.status == "completed":
        _complete(db, appointment, body)

    commit(db)
    return _read(db, appointment.id)


def _complete(db: Session, appointment: Appointment, body: AppointmentStatusUpdate) -> None:
    appointment.completion_notes = body.completion_notes
    appointment.final_mileage = body.final_mileage
    appointment.final_cost = body.final_cost

    service = db.get(MechanicService, appointment.service_id)

    # The job lands in the rider's maintenance history automatically.
    db.add(
        MaintenanceRecord(
            motorcycle_id=appointment.motorcycle_id,
            appointment_id=appointment.id,
            service_type=service.name,
            service_date=appointment.date,
            mileage=body.final_mileage,
            cost=body.final_cost,
            notes=body.completion_notes,
        )
    )

    motorcycle = db.get(Motorcycle, appointment.motorcycle_id)
    if body.final_mileage is not None and body.final_mileage > motorcycle.mileage:
        motorcycle.mileage = body.final_mileage
