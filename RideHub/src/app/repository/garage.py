from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.appointment import Appointment
from app.models.maintenance import MaintenanceRecord, MaintenanceReminder
from app.models.motorcycle import Motorcycle
from app.models.ride_log import RideLog
from app.repository.common import paginate
from app.schemas.common import Pagination


def list_motorcycles(db: Session, rider_id: int):
    return db.scalars(
        select(Motorcycle)
        .where(Motorcycle.rider_id == rider_id)
        .order_by(Motorcycle.id)
    ).all()


def has_active_appointments(db: Session, motorcycle_id: int) -> bool:
    return db.scalar(
        select(Appointment.id)
        .where(
            Appointment.motorcycle_id == motorcycle_id,
            Appointment.status.in_(["pending", "confirmed"]),
        )
        .limit(1)
    ) is not None


def list_maintenance(db: Session, motorcycle_id: int):
    return db.scalars(
        select(MaintenanceRecord)
        .where(MaintenanceRecord.motorcycle_id == motorcycle_id)
        .order_by(MaintenanceRecord.service_date.desc(), MaintenanceRecord.id.desc())
    ).all()


def list_reminders(db: Session, rider_id: int, motorcycle_id: int | None):
    statement = (
        select(MaintenanceReminder)
        .join(Motorcycle, Motorcycle.id == MaintenanceReminder.motorcycle_id)
        .where(Motorcycle.rider_id == rider_id)
    )
    if motorcycle_id is not None:
        statement = statement.where(MaintenanceReminder.motorcycle_id == motorcycle_id)

    return db.scalars(
        statement.order_by(
            MaintenanceReminder.completed,
            MaintenanceReminder.due_date,
            MaintenanceReminder.id,
        )
    ).all()


def list_ride_logs(
    db: Session,
    rider_id: int,
    motorcycle_id: int | None,
    paging: Pagination,
):
    statement = select(RideLog).where(RideLog.rider_id == rider_id)
    if motorcycle_id is not None:
        statement = statement.where(RideLog.motorcycle_id == motorcycle_id)

    rows, total = paginate(
        db,
        statement.order_by(RideLog.ride_date.desc(), RideLog.id.desc()),
        paging,
    )
    return [row.RideLog for row in rows], total
