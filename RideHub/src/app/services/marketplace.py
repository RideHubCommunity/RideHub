from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.marketplace import MarketplaceListing, SavedListing
from app.models.user import User
from app.repository import cleanup
from app.repository import marketplace as repository
from app.schemas.marketplace import (
    ListingCreate,
    ListingUpdate,
    MarketplaceFilters,
    MarketplaceRead,
    SavedListingRead,
)
from app.services.common import commit, conflict, forbidden, not_found, user_summary


def _listing_response(row) -> MarketplaceRead:
    listing = row.MarketplaceListing

    return MarketplaceRead(
        id=listing.id,
        seller_id=listing.seller_id,
        seller=user_summary(row),
        title=listing.title,
        description=listing.description,
        price=listing.price,
        condition=listing.condition,
        category=listing.category,
        compatibility=listing.compatibility,
        location=listing.location,
        photo_url=listing.photo_url,
        status=listing.status,
        created_at=listing.created_at,
    )


def list_listings(
    db: Session,
    filters: MarketplaceFilters,
    user: User | None = None,
):
    if filters.seller == "me" and user is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication is required for seller=me.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if (
        filters.min_price is not None
        and filters.max_price is not None
        and filters.min_price > filters.max_price
    ):
        raise HTTPException(
            status_code=400,
            detail="min_price cannot exceed max_price.",
        )

    if filters.seller == "me":
        seller_id = user.id
    elif filters.seller is not None:
        seller_id = int(filters.seller)
    else:
        seller_id = None

    if seller_id is not None and seller_id > 2_147_483_647:
        raise HTTPException(
            status_code=422,
            detail="seller must be a valid SQL Server integer ID.",
        )

    rows, total = repository.list_listings(
        db,
        filters,
        seller_id,
    )

    return [_listing_response(row) for row in rows], total


def get_listing(
    db: Session,
    listing_id: int,
) -> MarketplaceRead:
    row = repository.get_listing(db, listing_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found.",
        )

    return _listing_response(row)


# ---------- writes (login required, riders and shops) ----------

def _own_listing(db: Session, user: User, listing_id: int) -> MarketplaceListing:
    listing = db.get(MarketplaceListing, listing_id)
    if listing is None:
        raise not_found("Listing")
    if listing.seller_id != user.id:
        raise forbidden("You can only change your own listings.")
    return listing


def create_listing(db: Session, user: User, body: ListingCreate) -> MarketplaceRead:
    listing = MarketplaceListing(seller_id=user.id, status="active", **body.model_dump())
    db.add(listing)
    commit(db)
    return get_listing(db, listing.id)


def update_listing(
    db: Session, user: User, listing_id: int, body: ListingUpdate
) -> MarketplaceRead:
    listing = _own_listing(db, user, listing_id)
    for field, value in body.changes().items():
        setattr(listing, field, value)
    commit(db)
    return get_listing(db, listing.id)


def delete_listing(db: Session, user: User, listing_id: int) -> None:
    listing = _own_listing(db, user, listing_id)
    cleanup.delete_listings(db, [listing.id])
    commit(db)


def list_saved(db: Session, user: User) -> list[MarketplaceRead]:
    return [_listing_response(row) for row in repository.list_saved(db, user.id)]


def save_listing(db: Session, user: User, listing_id: int) -> SavedListingRead:
    if db.get(MarketplaceListing, listing_id) is None:
        raise not_found("Listing")
    if repository.get_saved(db, user.id, listing_id) is not None:
        raise conflict("Listing is already saved.")

    saved = SavedListing(user_id=user.id, listing_id=listing_id)
    db.add(saved)
    commit(db, "Listing is already saved.")
    db.refresh(saved)
    return SavedListingRead.model_validate(saved)


def unsave_listing(db: Session, user: User, listing_id: int) -> None:
    if db.get(MarketplaceListing, listing_id) is None:
        raise not_found("Listing")

    saved = repository.get_saved(db, user.id, listing_id)
    if saved is None:
        raise not_found("Saved listing")

    db.delete(saved)
    commit(db)
