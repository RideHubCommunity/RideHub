"""Deleting rows that other rows depend on.

The account helpers remove everything that belongs to the user;
the caller then deletes the User row itself.

The database has no ON DELETE CASCADE (SQL Server limits cascade paths),
so children are removed here in foreign-key order before the parent.
None of these functions commit; the calling service does.
"""

from datetime import datetime, timezone

from sqlalchemy import delete, or_, select, update
from sqlalchemy.orm import Session

from app.models.appointment import Appointment, Review
from app.models.community import Comment, Post, Reaction
from app.models.group import Group, GroupMember
from app.models.maintenance import MaintenanceRecord, MaintenanceReminder
from app.models.marketplace import MarketplaceListing, SavedListing
from app.models.mechanic import AvailabilitySlot, MechanicService, MechanicShop
from app.models.message import Message
from app.models.motorcycle import Motorcycle
from app.models.profile import MechanicProfile, RiderProfile
from app.models.ride import RideEvent, RideParticipant
from app.models.ride_log import RideLog
from app.models.user import User


def _x(db: Session, statement) -> None:
    # Bulk statements; no need to sync objects already loaded in the session.
    db.execute(statement, execution_options={"synchronize_session": False})


def delete_posts(db: Session, post_ids) -> None:
    _x(db, delete(Reaction).where(Reaction.post_id.in_(post_ids)))
    _x(db, delete(Comment).where(Comment.post_id.in_(post_ids)))
    _x(db, delete(Post).where(Post.id.in_(post_ids)))


def delete_listings(db: Session, listing_ids) -> None:
    _x(db, 
        delete(SavedListing).where(SavedListing.listing_id.in_(listing_ids))
    )
    # Keep the conversation, just drop the link to the deleted listing.
    _x(db, 
        update(Message)
        .where(Message.listing_id.in_(listing_ids))
        .values(listing_id=None)
    )
    _x(db, 
        delete(MarketplaceListing).where(MarketplaceListing.id.in_(listing_ids))
    )


def delete_rides(db: Session, ride_ids) -> None:
    _x(db, delete(RideParticipant).where(RideParticipant.ride_id.in_(ride_ids)))
    _x(db, delete(RideEvent).where(RideEvent.id.in_(ride_ids)))


def delete_groups(db: Session, group_ids) -> None:
    _x(db, delete(GroupMember).where(GroupMember.group_id.in_(group_ids)))
    _x(db, delete(Group).where(Group.id.in_(group_ids)))


def reopen_future_slots(db: Session, appointment_filter) -> None:
    """Free the future slots held by appointments that are about to be deleted.

    Only pending/confirmed/completed appointments hold a slot (the filtered
    unique index guarantees one per slot), so reopening them is safe.
    """
    held = select(Appointment.availability_id).where(
        appointment_filter,
        Appointment.status.in_(["pending", "confirmed", "completed"]),
    )
    _x(db,
        update(AvailabilitySlot)
        .where(
            AvailabilitySlot.id.in_(held),
            AvailabilitySlot.start_time > datetime.now(timezone.utc),
        )
        .values(is_available=True)
    )


def delete_motorcycles(db: Session, motorcycle_ids) -> None:
    appointment_ids = select(Appointment.id).where(
        Appointment.motorcycle_id.in_(motorcycle_ids)
    )
    reopen_future_slots(db, Appointment.motorcycle_id.in_(motorcycle_ids))
    _x(db, delete(Review).where(Review.appointment_id.in_(appointment_ids)))
    _x(db, 
        delete(MaintenanceRecord).where(
            MaintenanceRecord.motorcycle_id.in_(motorcycle_ids)
        )
    )
    _x(db, 
        delete(Appointment).where(Appointment.motorcycle_id.in_(motorcycle_ids))
    )
    _x(db, 
        delete(MaintenanceReminder).where(
            MaintenanceReminder.motorcycle_id.in_(motorcycle_ids)
        )
    )
    _x(db, delete(RideLog).where(RideLog.motorcycle_id.in_(motorcycle_ids)))
    _x(db, delete(Motorcycle).where(Motorcycle.id.in_(motorcycle_ids)))


def _delete_shared_user_data(db: Session, user_id: int) -> None:
    """Posts, comments, reactions, listings, saves and messages."""
    _x(db, delete(Reaction).where(Reaction.user_id == user_id))
    _x(db, delete(Comment).where(Comment.user_id == user_id))
    delete_posts(db, select(Post.id).where(Post.user_id == user_id))

    _x(db, delete(SavedListing).where(SavedListing.user_id == user_id))
    delete_listings(
        db,
        select(MarketplaceListing.id).where(MarketplaceListing.seller_id == user_id),
    )

    _x(db, 
        delete(Message).where(
            or_(Message.sender_id == user_id, Message.recipient_id == user_id)
        )
    )


def delete_rider_account(db: Session, user: User, rider: RiderProfile) -> None:
    delete_motorcycles(
        db, select(Motorcycle.id).where(Motorcycle.rider_id == rider.id)
    )

    _x(db, delete(RideParticipant).where(RideParticipant.rider_id == rider.id))
    delete_rides(db, select(RideEvent.id).where(RideEvent.organizer_id == rider.id))

    _x(db, delete(GroupMember).where(GroupMember.rider_id == rider.id))
    delete_groups(db, select(Group.id).where(Group.owner_id == rider.id))

    _delete_shared_user_data(db, user.id)

    _x(db, delete(RiderProfile).where(RiderProfile.id == rider.id))


def delete_shop_account(db: Session, user: User, shop: MechanicShop) -> None:
    appointment_ids = select(Appointment.id).where(Appointment.shop_id == shop.id)

    _x(db, delete(Review).where(Review.shop_id == shop.id))
    # Riders keep their maintenance history; it just loses the link.
    _x(db, 
        update(MaintenanceRecord)
        .where(MaintenanceRecord.appointment_id.in_(appointment_ids))
        .values(appointment_id=None)
    )
    _x(db, delete(Appointment).where(Appointment.shop_id == shop.id))
    _x(db, delete(MechanicProfile).where(MechanicProfile.shop_id == shop.id))
    _x(db, delete(MechanicService).where(MechanicService.shop_id == shop.id))
    _x(db, delete(AvailabilitySlot).where(AvailabilitySlot.shop_id == shop.id))

    _delete_shared_user_data(db, user.id)

    _x(db, delete(MechanicShop).where(MechanicShop.id == shop.id))
