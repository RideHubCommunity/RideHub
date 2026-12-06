"""Demo data uses fitting photos, and old databases get them too."""

import importlib.util
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.demo_images import AVATARS, LISTINGS, MOTORCYCLES, POSTS, SHOPS
from app.models.community import Post
from app.models.marketplace import MarketplaceListing
from app.models.mechanic import MechanicShop
from app.models.motorcycle import Motorcycle
from app.models.profile import RiderProfile
from app.seed import seed

ALL_URLS = [*MOTORCYCLES.values(), *SHOPS.values(), *POSTS.values(), *LISTINGS.values(), *AVATARS.values()]


def _all_image_urls(db):
    return [
        *db.scalars(select(Motorcycle.image_url)),
        *db.scalars(select(MechanicShop.image_url)),
        *db.scalars(select(Post.image_url).where(Post.image_url.is_not(None))),
        *db.scalars(select(MarketplaceListing.photo_url)),
        *db.scalars(select(RiderProfile.profile_picture)),
    ]


def test_seed_uses_only_the_chosen_photos(engine):
    with Session(engine) as db:
        seed(db)
        urls = _all_image_urls(db)
    assert urls and all(u in ALL_URLS for u in urls)
    assert not any("picsum" in u for u in urls)
    assert all(u.startswith("https://") and len(u) <= 2048 for u in ALL_URLS)
    # every demo bike and listing has its own photo
    assert len(set(MOTORCYCLES.values())) == len(MOTORCYCLES)
    assert len(set(LISTINGS.values())) == len(LISTINGS)


def _migration():
    path = next(Path("alembic/versions").glob("*_better_demo_images.py"))
    spec = importlib.util.spec_from_file_location("images_migration", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_migration_replaces_old_placeholders_but_keeps_real_uploads(engine):
    with Session(engine) as db:
        seed(db)
        # make it look like a database seeded with the old placeholder pictures
        db.execute(update(Motorcycle).values(image_url="https://picsum.photos/seed/x/800/500"))
        db.execute(update(MechanicShop).values(image_url="https://picsum.photos/seed/1shop/800/500"))
        db.execute(update(Post).where(Post.image_url.is_not(None))
                   .values(image_url="https://picsum.photos/seed/post1/900/600"))
        db.execute(update(MarketplaceListing).values(photo_url="https://picsum.photos/seed/item0/800/600"))
        db.execute(update(RiderProfile).values(profile_picture="https://i.pravatar.cc/300?u=x"))
        # ...where one rider has since uploaded their own bike photo
        mine = db.scalars(select(Motorcycle).where(Motorcycle.model == "MT-07")).one()
        mine.image_url = "https://example.com/my-own-mt07.jpg"
        db.commit()

    with engine.begin() as connection:
        assert _migration().replace_placeholders(connection) > 20

    with Session(engine) as db:
        urls = _all_image_urls(db)
        assert "https://example.com/my-own-mt07.jpg" in urls
        assert not any("picsum" in u or "?u=" in u for u in urls)
        gs = db.scalars(select(Motorcycle).where(Motorcycle.model == "R 1250 GS")).one()
        assert gs.image_url == MOTORCYCLES[("BMW", "R 1250 GS")]
