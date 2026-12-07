"""swap the random placeholder photos in the demo data for fitting ones

Revision ID: d5e6f7a8b9c0
Revises: c4d5e6f7a8b9
Create Date: 2026-12-06 03:30:00.000000

The first demo data used random picsum.photos pictures (landscapes, food...)
and random pravatar faces. New seeds use the photos in app.demo_images; this
brings already-seeded databases up to date. Only rows that still have the old
placeholder URL change, so pictures people uploaded themselves stay.
"""
from typing import Sequence, Union

from alembic import context, op
from sqlalchemy import select, update


# revision identifiers, used by Alembic.
revision: str = 'd5e6f7a8b9c0'
down_revision: Union[str, Sequence[str], None] = 'c4d5e6f7a8b9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PICSUM = "https://picsum.photos/%"
PRAVATAR = "https://i.pravatar.cc/300?u=%"


def replace_placeholders(connection) -> int:
    from app.demo_images import AVATARS, LISTINGS, MOTORCYCLES, POSTS, SHOPS
    from app.models.community import Post
    from app.models.marketplace import MarketplaceListing
    from app.models.mechanic import MechanicShop
    from app.models.motorcycle import Motorcycle
    from app.models.profile import RiderProfile
    from app.models.user import User

    def user_id(email):
        return select(User.id).where(User.email == email).scalar_subquery()

    statements = [
        update(Motorcycle)
        .where(Motorcycle.make == make, Motorcycle.model == model, Motorcycle.image_url.like(PICSUM))
        .values(image_url=url)
        for (make, model), url in MOTORCYCLES.items()
    ]
    statements += [
        update(MechanicShop)
        .where(MechanicShop.user_id == user_id(email), MechanicShop.image_url.like(PICSUM))
        .values(image_url=url)
        for email, url in SHOPS.items()
    ]
    statements += [
        update(Post)
        .where(Post.content.like(start + "%"), Post.image_url.like(PICSUM))  # starts have no % or _
        .values(image_url=url)
        for start, url in POSTS.items()
    ]
    statements += [
        update(MarketplaceListing)
        .where(MarketplaceListing.title == title, MarketplaceListing.photo_url.like(PICSUM))
        .values(photo_url=url)
        for title, url in LISTINGS.items()
    ]
    statements += [
        update(RiderProfile)
        .where(RiderProfile.user_id == user_id(email), RiderProfile.profile_picture.like(PRAVATAR))
        .values(profile_picture=url)
        for email, url in AVATARS.items()
    ]
    return sum(connection.execute(s).rowcount for s in statements)


def upgrade() -> None:
    """Upgrade schema."""
    if context.is_offline_mode():
        return
    changed = replace_placeholders(op.get_bind())
    if changed:
        print(f"Replaced {changed} placeholder demo images.")


def downgrade() -> None:
    """Downgrade schema."""
    # Data only; the old pictures were random placeholders.
    pass
