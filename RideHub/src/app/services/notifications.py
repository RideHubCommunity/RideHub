"""The emails RideHub sends about appointments.

- A rider books           -> the shop gets "New booking request".
- The shop confirms,
  declines or completes   -> the rider gets the shop's response.

Each function only builds the Email (it needs the database, so it runs during
the request); routes hand it to core.email.send_email as a background task.
"""

from datetime import datetime, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.email import Email
from app.core.settings import settings
from app.models.mechanic import MechanicShop
from app.models.user import User
from app.schemas.appointment import AppointmentRead


def _email_of(db: Session, user_id: int) -> str | None:
    return db.scalar(select(User.email).where(User.id == user_id))


def _when(appointment: AppointmentRead) -> str:
    # date + time are stored in UTC; show them in the shop's local time.
    start = datetime.combine(appointment.date, appointment.time, tzinfo=timezone.utc)
    local = start.astimezone(ZoneInfo(settings.email_timezone))
    return f"{local:%A, %B} {local.day}, {local.year} at {local:%H:%M} ({settings.email_timezone})"


def _money(value: Decimal | None) -> str:
    return "" if value is None else f"${value:,.2f}"


def _price(appointment: AppointmentRead) -> str:
    service = appointment.service
    if service.price is None:
        return "price on request"
    return {
        "fixed": _money(service.price),
        "starting_at": f"from {_money(service.price)}",
        "hourly": f"{_money(service.price)} per hour",
    }[service.pricing_type]


def _bike(appointment: AppointmentRead) -> str:
    m = appointment.motorcycle
    return f"{m.year} {m.make} {m.model}"


def _link(path: str) -> str:
    return settings.frontend_url.rstrip("/") + path


def _lines(*parts: str | None) -> str:
    return "\n".join(part for part in parts if part is not None) + "\n"


# ---------- to the shop ----------

def booking_requested(db: Session, appointment: AppointmentRead) -> Email | None:
    to = _email_of(db, appointment.shop.user_id)
    if to is None:
        return None

    body = _lines(
        f"Hi {appointment.shop.business_name},",
        "",
        f"{appointment.rider.display_name} has requested an appointment through RideHub.",
        "",
        f"  Service:     {appointment.service.name} ({_price(appointment)})",
        f"  Motorcycle:  {_bike(appointment)}",
        f"  When:        {_when(appointment)}",
        f"  Notes:       {appointment.notes}" if appointment.notes else None,
        "",
        "Please confirm or decline the request here:",
        _link("/workshop/bookings"),
        "",
        "Replying to this email goes straight to the rider.",
        "",
        "- RideHub",
    )
    return Email(
        to=to,
        subject=f"New booking request: {appointment.service.name} on {appointment.date:%b} {appointment.date.day}",
        body=body,
        reply_to=_email_of(db, appointment.rider.user_id),
    )


# ---------- to the rider ----------

def shop_responded(db: Session, appointment: AppointmentRead) -> Email | None:
    builder = {
        "confirmed": _confirmed,
        "declined": _declined,
        "completed": _completed,
    }.get(appointment.status)
    if builder is None:
        return None

    to = _email_of(db, appointment.rider.user_id)
    shop = db.get(MechanicShop, appointment.shop_id)
    if to is None or shop is None:
        return None

    subject, middle = builder(appointment, shop)
    contact = f"{shop.business_name}, {shop.location}" + (f", {shop.phone}" if shop.phone else "")

    body = _lines(
        f"Hi {appointment.rider.display_name},",
        "",
        *middle,
        "",
        f"Shop: {contact}",
        "See your appointments here:",
        _link("/rider/appointments"),
        "",
        "Replying to this email goes straight to the shop.",
        "",
        "- RideHub",
    )
    return Email(to=to, subject=subject, body=body, reply_to=_email_of(db, appointment.shop.user_id))


def _details(appointment: AppointmentRead) -> list[str]:
    return [
        f"  Service:     {appointment.service.name} ({_price(appointment)})",
        f"  Motorcycle:  {_bike(appointment)}",
        f"  When:        {_when(appointment)}",
    ]


def _confirmed(appointment: AppointmentRead, shop: MechanicShop):
    mechanic = appointment.mechanic
    return (
        f"Confirmed: {appointment.service.name} at {shop.business_name}",
        [
            f"Good news: {shop.business_name} has confirmed your appointment.",
            "",
            *_details(appointment),
            f"  Mechanic:    {mechanic.display_name}" if mechanic else None,
            "",
            "If you can't make it, please cancel in RideHub so the slot goes to someone else.",
        ],
    )


def _declined(appointment: AppointmentRead, shop: MechanicShop):
    return (
        f"Declined: {appointment.service.name} at {shop.business_name}",
        [
            f"Unfortunately {shop.business_name} can't take your appointment.",
            "",
            *_details(appointment),
            "",
            "You can book another time or another shop in RideHub:",
            _link("/mechanics"),
        ],
    )


def _completed(appointment: AppointmentRead, shop: MechanicShop):
    return (
        f"Your {appointment.motorcycle.make} {appointment.motorcycle.model} is ready",
        [
            f"{shop.business_name} has finished the work on your {_bike(appointment)}.",
            "",
            f"  Service:     {appointment.service.name}",
            f"  Final cost:  {_money(appointment.final_cost)}" if appointment.final_cost is not None else None,
            f"  Mileage:     {appointment.final_mileage:,} km" if appointment.final_mileage is not None else None,
            f"  Notes:       {appointment.completion_notes}" if appointment.completion_notes else None,
            "",
            "The job has been added to your bike's maintenance history. You can leave the shop a review in RideHub.",
        ],
    )
