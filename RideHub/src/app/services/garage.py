from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.maintenance import MaintenanceRecord, MaintenanceReminder
from app.models.motorcycle import Motorcycle
from app.models.profile import RiderProfile
from app.models.ride_log import RideLog
from app.repository import cleanup
from app.repository import garage as repository
from app.schemas.common import Pagination
from app.schemas.garage import (
    MaintenanceRecordCreate,
    MaintenanceRecordRead,
    MaintenanceRecordUpdate,
    MotorcycleCreate,
    MotorcycleRead,
    MotorcycleUpdate,
    ReminderCreate,
    ReminderRead,
    ReminderUpdate,
    RideLogCreate,
    RideLogRead,
    RideLogUpdate,
)
from app.schemas.rider import RiderProfileUpdate, RiderRead
from app.services.common import (
    bad_request,
    commit,
    conflict,
    forbidden,
    not_found,
    utcnow,
)


# ---------- rider profile ----------

def update_my_profile(
    db: Session, rider: RiderProfile, body: RiderProfileUpdate
) -> RiderRead:
    for field, value in body.changes().items():
        setattr(rider, field, value)
    commit(db)
    return RiderRead.model_validate(rider)


# ---------- ownership helpers ----------

def _own_motorcycle(db: Session, rider: RiderProfile, motorcycle_id: int) -> Motorcycle:
    motorcycle = db.get(Motorcycle, motorcycle_id)
    if motorcycle is None:
        raise not_found("Motorcycle")
    if motorcycle.rider_id != rider.id:
        raise forbidden("This motorcycle belongs to another rider.")
    return motorcycle


def _garage_motorcycle(db: Session, rider: RiderProfile, motorcycle_id: int) -> Motorcycle:
    """For ride logs: a missing or someone else's bike is simply 'not yours'."""
    motorcycle = db.get(Motorcycle, motorcycle_id)
    if motorcycle is None or motorcycle.rider_id != rider.id:
        raise forbidden("Motorcycle is not in your garage.")
    return motorcycle


def _not_in_future(day, what: str) -> None:
    if day > utcnow().date():
        raise bad_request(f"{what} cannot be in the future.")


# ---------- motorcycles ----------

def list_motorcycles(db: Session, rider: RiderProfile) -> list[MotorcycleRead]:
    return [
        MotorcycleRead.model_validate(m)
        for m in repository.list_motorcycles(db, rider.id)
    ]


def create_motorcycle(
    db: Session, rider: RiderProfile, body: MotorcycleCreate
) -> MotorcycleRead:
    motorcycle = Motorcycle(rider_id=rider.id, **body.model_dump())
    db.add(motorcycle)
    commit(db)
    return MotorcycleRead.model_validate(motorcycle)


def get_motorcycle(db: Session, rider: RiderProfile, motorcycle_id: int) -> MotorcycleRead:
    return MotorcycleRead.model_validate(_own_motorcycle(db, rider, motorcycle_id))


def update_motorcycle(
    db: Session, rider: RiderProfile, motorcycle_id: int, body: MotorcycleUpdate
) -> MotorcycleRead:
    motorcycle = _own_motorcycle(db, rider, motorcycle_id)
    for field, value in body.changes().items():
        setattr(motorcycle, field, value)
    commit(db)
    return MotorcycleRead.model_validate(motorcycle)


def delete_motorcycle(db: Session, rider: RiderProfile, motorcycle_id: int) -> None:
    motorcycle = _own_motorcycle(db, rider, motorcycle_id)

    if repository.has_active_appointments(db, motorcycle.id):
        raise conflict(
            "This motorcycle has pending or confirmed appointments. "
            "Cancel them before deleting it."
        )

    # Removes its maintenance history, reminders, ride logs and past
    # (completed / declined / cancelled) appointments with their reviews.
    cleanup.delete_motorcycles(db, [motorcycle.id])
    commit(db)


# ---------- maintenance records ----------

def _own_record(db: Session, rider: RiderProfile, record_id: int) -> MaintenanceRecord:
    record = db.get(MaintenanceRecord, record_id)
    if record is None:
        raise not_found("Maintenance record")
    _own_motorcycle(db, rider, record.motorcycle_id)
    return record


def list_maintenance(
    db: Session, rider: RiderProfile, motorcycle_id: int
) -> list[MaintenanceRecordRead]:
    _own_motorcycle(db, rider, motorcycle_id)
    return [
        MaintenanceRecordRead.model_validate(r)
        for r in repository.list_maintenance(db, motorcycle_id)
    ]


def create_maintenance(
    db: Session,
    rider: RiderProfile,
    motorcycle_id: int,
    body: MaintenanceRecordCreate,
) -> MaintenanceRecordRead:
    _own_motorcycle(db, rider, motorcycle_id)
    _not_in_future(body.service_date, "service_date")

    record = MaintenanceRecord(motorcycle_id=motorcycle_id, **body.model_dump())
    db.add(record)
    commit(db)
    return MaintenanceRecordRead.model_validate(record)


def get_maintenance(db: Session, rider: RiderProfile, record_id: int) -> MaintenanceRecordRead:
    return MaintenanceRecordRead.model_validate(_own_record(db, rider, record_id))


def update_maintenance(
    db: Session, rider: RiderProfile, record_id: int, body: MaintenanceRecordUpdate
) -> MaintenanceRecordRead:
    record = _own_record(db, rider, record_id)
    changes = body.changes()
    if "service_date" in changes:
        _not_in_future(changes["service_date"], "service_date")

    for field, value in changes.items():
        setattr(record, field, value)
    commit(db)
    return MaintenanceRecordRead.model_validate(record)


def delete_maintenance(db: Session, rider: RiderProfile, record_id: int) -> None:
    db.delete(_own_record(db, rider, record_id))
    commit(db)


# ---------- reminders ----------

def _own_reminder(db: Session, rider: RiderProfile, reminder_id: int) -> MaintenanceReminder:
    reminder = db.get(MaintenanceReminder, reminder_id)
    if reminder is None:
        raise not_found("Reminder")
    _own_motorcycle(db, rider, reminder.motorcycle_id)
    return reminder


def list_reminders(
    db: Session, rider: RiderProfile, motorcycle_id: int | None
) -> list[ReminderRead]:
    return [
        ReminderRead.model_validate(r)
        for r in repository.list_reminders(db, rider.id, motorcycle_id)
    ]


def create_reminder(db: Session, rider: RiderProfile, body: ReminderCreate) -> ReminderRead:
    _own_motorcycle(db, rider, body.motorcycle_id)
    reminder = MaintenanceReminder(**body.model_dump(), completed=False)
    db.add(reminder)
    commit(db)
    return ReminderRead.model_validate(reminder)


def update_reminder(
    db: Session, rider: RiderProfile, reminder_id: int, body: ReminderUpdate
) -> ReminderRead:
    reminder = _own_reminder(db, rider, reminder_id)
    changes = body.changes()

    due_date = changes.get("due_date", reminder.due_date)
    due_mileage = changes.get("due_mileage", reminder.due_mileage)
    if due_date is None and due_mileage is None:
        raise HTTPException(
            status_code=422,
            detail="A reminder needs a due_date, a due_mileage, or both.",
        )

    for field, value in changes.items():
        setattr(reminder, field, value)
    commit(db)
    return ReminderRead.model_validate(reminder)


def delete_reminder(db: Session, rider: RiderProfile, reminder_id: int) -> None:
    db.delete(_own_reminder(db, rider, reminder_id))
    commit(db)


# ---------- ride logs ----------

def _own_ride_log(db: Session, rider: RiderProfile, log_id: int) -> RideLog:
    log = db.get(RideLog, log_id)
    if log is None:
        raise not_found("Ride-log entry")
    if log.rider_id != rider.id:
        raise forbidden("This ride-log entry belongs to another rider.")
    return log


def list_ride_logs(
    db: Session,
    rider: RiderProfile,
    motorcycle_id: int | None,
    paging: Pagination,
):
    logs, total = repository.list_ride_logs(db, rider.id, motorcycle_id, paging)
    return [RideLogRead.model_validate(log) for log in logs], total


def create_ride_log(db: Session, rider: RiderProfile, body: RideLogCreate) -> RideLogRead:
    _garage_motorcycle(db, rider, body.motorcycle_id)
    _not_in_future(body.ride_date, "ride_date")

    log = RideLog(rider_id=rider.id, **body.model_dump())
    db.add(log)
    commit(db)
    return RideLogRead.model_validate(log)


def get_ride_log(db: Session, rider: RiderProfile, log_id: int) -> RideLogRead:
    return RideLogRead.model_validate(_own_ride_log(db, rider, log_id))


def update_ride_log(
    db: Session, rider: RiderProfile, log_id: int, body: RideLogUpdate
) -> RideLogRead:
    log = _own_ride_log(db, rider, log_id)
    changes = body.changes()

    if "motorcycle_id" in changes:
        _garage_motorcycle(db, rider, changes["motorcycle_id"])
    if "ride_date" in changes:
        _not_in_future(changes["ride_date"], "ride_date")

    for field, value in changes.items():
        setattr(log, field, value)
    commit(db)
    return RideLogRead.model_validate(log)


def delete_ride_log(db: Session, rider: RiderProfile, log_id: int) -> None:
    db.delete(_own_ride_log(db, rider, log_id))
    commit(db)
