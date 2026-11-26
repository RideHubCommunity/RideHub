from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.marketplace import MarketplaceListing, SavedListing
from app.repository.common import (
    literal_contains,
    paginate,
    user_cards,
)
from app.schemas.marketplace import MarketplaceFilters


def _listing_query():
    sellers = user_cards()

    return (
        select(MarketplaceListing, *sellers.c)
        .join(
            sellers,
            sellers.c.card_user_id == MarketplaceListing.seller_id,
        )
    )


def list_listings(
    db: Session,
    filters: MarketplaceFilters,
    seller_id: int | None,
):
    statement = _listing_query()

    if filters.search is not None:
        statement = statement.where(
            or_(
                literal_contains(
                    MarketplaceListing.title,
                    filters.search,
                ),
                literal_contains(
                    MarketplaceListing.description,
                    filters.search,
                ),
            )
        )

    if filters.category is not None:
        statement = statement.where(
            func.lower(MarketplaceListing.category)
            == filters.category.lower()
        )

    if filters.condition is not None:
        statement = statement.where(
            MarketplaceListing.condition == filters.condition
        )

    if filters.min_price is not None:
        statement = statement.where(
            MarketplaceListing.price >= filters.min_price
        )

    if filters.max_price is not None:
        statement = statement.where(
            MarketplaceListing.price <= filters.max_price
        )

    if seller_id is not None:
        statement = statement.where(
            MarketplaceListing.seller_id == seller_id
        )

    if filters.sort == "price_asc":
        statement = statement.order_by(MarketplaceListing.price)
    elif filters.sort == "price_desc":
        statement = statement.order_by(
            MarketplaceListing.price.desc()
        )

    statement = statement.order_by(
        MarketplaceListing.created_at.desc(),
        MarketplaceListing.id.desc(),
    )

    return paginate(db, statement, filters)


def get_listing(db: Session, listing_id: int):
    return db.execute(
        _listing_query().where(
            MarketplaceListing.id == listing_id
        )
    ).one_or_none()

def list_saved(db: Session, user_id: int):
    sellers = user_cards()

    return db.execute(
        select(MarketplaceListing, *sellers.c)
        .join(sellers, sellers.c.card_user_id == MarketplaceListing.seller_id)
        .join(SavedListing, SavedListing.listing_id == MarketplaceListing.id)
        .where(SavedListing.user_id == user_id)
        .order_by(SavedListing.saved_at.desc(), SavedListing.id.desc())
    ).all()


def get_saved(db: Session, user_id: int, listing_id: int):
    return db.scalar(
        select(SavedListing).where(
            SavedListing.user_id == user_id,
            SavedListing.listing_id == listing_id,
        )
    )
