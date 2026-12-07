"""Fill the database with realistic demo data.

Run from the project root:
    $env:PYTHONPATH = "src"
    python -m app.seed            # only if the database is empty
    python -m app.seed --reset    # wipe ALL rows first, then seed

Every seeded account uses the password  Password123!
"""

import argparse
import sys
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (registers every table)
from app.core.auth import hash_password
from app.core.database import Base
from app.demo_images import AVATARS, LISTINGS, MOTORCYCLES, POSTS, SHOPS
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


PASSWORD = "Password123!"

# Tbilisi is UTC+4. Slots are stored in UTC, so 10:00 local = 06:00 UTC.
LOCAL_SLOT_HOURS = [10, 12, 14, 16]
TBILISI_OFFSET = 4


# ---------------------------------------------------------------- reset

def reset(db: Session) -> None:
    """Delete every row in every app table (children before parents)."""
    for table in reversed(Base.metadata.sorted_tables):
        db.execute(delete(table))
    db.commit()


# ---------------------------------------------------------------- helpers

def _utc(day: date, local_hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(local_hour - TBILISI_OFFSET, minute), tzinfo=timezone.utc)


def _days_ago(now: datetime, days: int, hour: int = 12) -> datetime:
    return (now - timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)


# ---------------------------------------------------------------- ugur

UGUR_EMAIL = "ugur@ridehub.test"


def add_ugur(db: Session, password_hash: str, now: datetime) -> User:
    """Test rider Ugur: a fresh account with one bike and no history, ready to book."""
    user = User(email=UGUR_EMAIL, password_hash=password_hash, role="rider",
                created_at=_days_ago(now, 2))
    db.add(user)
    db.flush()
    profile = RiderProfile(
        user_id=user.id, display_name="Ugur", location="Tbilisi",
        riding_experience="4 years", bio="Test account.",
        profile_picture=AVATARS[UGUR_EMAIL],
    )
    db.add(profile)
    db.flush()
    db.add(Motorcycle(rider_id=profile.id, make="Yamaha", model="Tenere 700", year=2021,
                      mileage=26400, image_url=MOTORCYCLES[("Yamaha", "Tenere 700")]))
    db.flush()
    return user


def ensure_ugur(db: Session) -> bool:
    """Add Ugur to a database that was seeded before he existed. True if added."""
    if db.scalar(select(User.id).where(User.email == UGUR_EMAIL)) is not None:
        return False
    add_ugur(db, hash_password(PASSWORD), datetime.now(timezone.utc))
    db.commit()
    return True


# ---------------------------------------------------------------- seed

def seed(db: Session) -> dict:
    now = datetime.now(timezone.utc)
    today = now.date()
    pw = hash_password(PASSWORD)  # hash once; every demo account shares it

    # ----- accounts -----------------------------------------------------
    def rider(email, name, location, experience, bio, days_ago):
        user = User(email=email, password_hash=pw, role="rider", created_at=_days_ago(now, days_ago))
        db.add(user)
        db.flush()
        profile = RiderProfile(
            user_id=user.id, display_name=name, location=location,
            riding_experience=experience, bio=bio,
            profile_picture=AVATARS[email],
        )
        db.add(profile)
        db.flush()
        return user, profile

    def shop(email, name, location, phone, hours, brands, verified, description, days_ago):
        user = User(email=email, password_hash=pw, role="shop", created_at=_days_ago(now, days_ago))
        db.add(user)
        db.flush()
        profile = MechanicShop(
            user_id=user.id, business_name=name, location=location, phone=phone,
            business_hours=hours, supported_brands=brands, is_verified=verified,
            description=description,
            image_url=SHOPS[email],
        )
        db.add(profile)
        db.flush()
        return user, profile

    giorgi_u, giorgi = rider("giorgi@ridehub.test", "Giorgi B.", "Vake, Tbilisi", "8 years",
                             "Cruiser guy. Weekend rides to Kazbegi whenever the road is open.", 120)
    ana_u, ana = rider("ana@ridehub.test", "Ana K.", "Saburtalo, Tbilisi", "3 years",
                       "Commuting on an MT-07, slowly getting into touring.", 95)
    luka_u, luka = rider("luka@ridehub.test", "Luka M.", "Mtskheta", "12 years",
                         "Adventure riding, gravel roads, camping.", 80)
    nino_u, nino = rider("nino@ridehub.test", "Nino T.", "Rustavi", "1 year",
                         "New rider, learning a lot. Looking for group rides.", 40)
    dato_u, dato = rider("dato@ridehub.test", "Dato G.", "Batumi", "5 years",
                         "Sport bikes and track days.", 25)

    garage_u, garage = shop(
        "garage@ridehub.test", "Moto Garage Tbilisi", "Vake, Tbilisi", "+995 555 10 20 30",
        "Mon-Fri 10:00-19:00, Sat 10:00-15:00", "Honda, Yamaha, Kawasaki, Suzuki", True,
        "Full-service motorcycle workshop. Japanese bikes are our specialty.", 200)
    sabur_u, sabur = shop(
        "saburtalo@ridehub.test", "Saburtalo Moto Service", "Saburtalo, Tbilisi", "+995 555 40 50 60",
        "Mon-Sat 09:00-18:00", "BMW, KTM, Triumph, Ducati", True,
        "European bikes, diagnostics and electrical work.", 150)
    rustavi_u, rustavi = shop(
        "rustavi@ridehub.test", "Rustavi Bike Works", "Rustavi", "+995 555 70 80 90",
        "Tue-Sun 11:00-20:00", "All brands", False,
        "Small friendly shop. Tyres, chains and quick fixes.", 30)

    add_ugur(db, pw, now)

    riders = [giorgi, ana, luka, nino, dato]
    rider_users = [giorgi_u, ana_u, luka_u, nino_u, dato_u]

    # ----- mechanics ----------------------------------------------------
    def mechanics(shop_row, people):
        rows = [MechanicProfile(shop_id=shop_row.id, display_name=n, years_experience=y, bio=b)
                for n, y, b in people]
        db.add_all(rows)
        db.flush()
        return rows

    garage_mechs = mechanics(garage, [
        ("Irakli", 15, "Head mechanic. Carburettors and engine rebuilds."),
        ("Sandro", 6, "Suspension and brakes."),
        ("Levan", 3, "Tyres, chains, general service."),
    ])
    sabur_mechs = mechanics(sabur, [
        ("Tamar", 10, "BMW certified, electronics and diagnostics."),
        ("Beka", 7, "KTM and Husqvarna specialist."),
    ])
    rustavi_mechs = mechanics(rustavi, [("Zura", 20, "Has fixed everything with two wheels.")])

    # ----- services -----------------------------------------------------
    def services(shop_row, items):
        rows = [MechanicService(shop_id=shop_row.id, name=n, description=d,
                                price=None if p is None else Decimal(p), pricing_type=t)
                for n, d, p, t in items]
        db.add_all(rows)
        db.flush()
        return rows

    garage_svc = services(garage, [
        ("Oil change", "Engine oil and filter, up to 4 L.", "90.00", "fixed"),
        ("Brake pads replacement", "Front or rear, pads included.", "120.00", "starting_at"),
        ("Chain and sprocket kit", "Labour; parts quoted separately.", "150.00", "starting_at"),
        ("Full service", "Oil, filters, plugs, valve check, full inspection.", "350.00", "starting_at"),
        ("Diagnostics", "Per hour.", "60.00", "hourly"),
    ])
    sabur_svc = services(sabur, [
        ("Computer diagnostics", "Dealer-level tools for BMW and KTM.", "80.00", "fixed"),
        ("Major service", "Manufacturer schedule service.", "450.00", "starting_at"),
        ("Electrical repair", "Per hour.", "70.00", "hourly"),
        ("Valve clearance check", None, "200.00", "starting_at"),
    ])
    rustavi_svc = services(rustavi, [
        ("Tyre fitting", "Per wheel, balancing included.", "40.00", "fixed"),
        ("Chain clean and adjust", None, "25.00", "fixed"),
        ("General repair", "Per hour.", "45.00", "hourly"),
    ])

    # ----- availability: next 14 days, 4 slots a day on working days ----
    shop_days = {
        garage.id: {0, 1, 2, 3, 4, 5},   # Mon-Sat
        sabur.id: {0, 1, 2, 3, 4, 5},
        rustavi.id: {1, 2, 3, 4, 5, 6},  # Tue-Sun
    }
    future_slots = {garage.id: [], sabur.id: [], rustavi.id: []}
    for shop_id, weekdays in shop_days.items():
        for offset in range(1, 15):
            day = today + timedelta(days=offset)
            if day.weekday() not in weekdays:
                continue
            for hour in LOCAL_SLOT_HOURS:
                slot = AvailabilitySlot(shop_id=shop_id, start_time=_utc(day, hour),
                                        end_time=_utc(day, hour + 2), is_available=True)
                db.add(slot)
                future_slots[shop_id].append(slot)
    db.flush()

    # ----- motorcycles --------------------------------------------------
    def bike(owner, make, model, year, mileage):
        row = Motorcycle(rider_id=owner.id, make=make, model=model, year=year, mileage=mileage,
                         image_url=MOTORCYCLES[(make, model)])
        db.add(row)
        db.flush()
        return row

    vulcan = bike(giorgi, "Kawasaki", "Vulcan 900", 2012, 41200)
    cb500 = bike(giorgi, "Honda", "CB500X", 2021, 9800)
    mt07 = bike(ana, "Yamaha", "MT-07", 2019, 22300)
    gs = bike(luka, "BMW", "R 1250 GS", 2020, 48700)
    duke = bike(luka, "KTM", "390 Adventure", 2022, 15100)
    vstrom = bike(nino, "Suzuki", "V-Strom 650", 2016, 33400)
    r6 = bike(dato, "Yamaha", "YZF-R6", 2018, 18900)

    # ----- appointments -------------------------------------------------
    def past_slot(shop_row, days_ago, local_hour=12):
        day = today - timedelta(days=days_ago)
        slot = AvailabilitySlot(shop_id=shop_row.id, start_time=_utc(day, local_hour),
                                end_time=_utc(day, local_hour + 2), is_available=False)
        db.add(slot)
        db.flush()
        return slot

    def appointment(owner, moto, shop_row, svc, slot, status, *, mechanic=None, notes=None,
                    final_mileage=None, final_cost=None, completion_notes=None, created_days_ago=3):
        start = slot.start_time
        appt = Appointment(
            rider_id=owner.id, shop_id=shop_row.id, motorcycle_id=moto.id, service_id=svc.id,
            availability_id=slot.id, mechanic_id=None if mechanic is None else mechanic.id,
            date=start.date(), time=start.time().replace(tzinfo=None), notes=notes, status=status,
            final_mileage=final_mileage,
            final_cost=None if final_cost is None else Decimal(final_cost),
            completion_notes=completion_notes,
            created_at=min(now, start) - timedelta(days=created_days_ago),
        )
        # Slots stay closed only while an appointment holds them.
        slot.is_available = status in ("declined", "cancelled") and start > now
        db.add(appt)
        db.flush()
        if status == "completed":
            db.add(MaintenanceRecord(
                motorcycle_id=moto.id, appointment_id=appt.id, service_type=svc.name,
                service_date=appt.date, mileage=final_mileage,
                cost=appt.final_cost, notes=completion_notes,
            ))
        return appt

    completed = [
        appointment(giorgi, vulcan, garage, garage_svc[0], past_slot(garage, 60), "completed",
                    mechanic=garage_mechs[2], final_mileage=38900, final_cost="90.00",
                    completion_notes="Oil and filter changed. Rear tyre at ~30%, plan a replacement."),
        appointment(giorgi, vulcan, garage, garage_svc[1], past_slot(garage, 21, 14), "completed",
                    mechanic=garage_mechs[1], final_mileage=40850, final_cost="185.00",
                    completion_notes="Front pads replaced, brake fluid flushed."),
        appointment(ana, mt07, garage, garage_svc[2], past_slot(garage, 35, 10), "completed",
                    mechanic=garage_mechs[0], final_mileage=21700, final_cost="410.00",
                    completion_notes="DID chain + JT sprockets fitted."),
        appointment(luka, gs, sabur, sabur_svc[1], past_slot(sabur, 45), "completed",
                    mechanic=sabur_mechs[0], final_mileage=47000, final_cost="520.00",
                    completion_notes="48,000 km service done early, valves in spec."),
        appointment(nino, vstrom, rustavi, rustavi_svc[0], past_slot(rustavi, 14, 16), "completed",
                    mechanic=rustavi_mechs[0], final_mileage=33100, final_cost="80.00",
                    completion_notes="Both tyres fitted and balanced."),
        appointment(dato, r6, garage, garage_svc[3], past_slot(garage, 10, 12), "completed",
                    mechanic=garage_mechs[0], final_mileage=18700, final_cost="430.00",
                    completion_notes="Full service before track day."),
    ]
    appointment(luka, duke, sabur, sabur_svc[0], past_slot(sabur, 20, 14), "declined",
                notes="Warning light on dash.")
    appointment(ana, mt07, rustavi, rustavi_svc[1], past_slot(rustavi, 7, 12), "cancelled",
                notes="Chain is noisy.")

    # upcoming
    appointment(giorgi, cb500, garage, garage_svc[0], future_slots[garage.id][2], "confirmed",
                mechanic=garage_mechs[2], notes="First service at 10,000 km.")
    appointment(luka, gs, sabur, sabur_svc[0], future_slots[sabur.id][1], "confirmed",
                mechanic=sabur_mechs[0], notes="ABS light comes on sometimes.")
    appointment(ana, mt07, garage, garage_svc[1], future_slots[garage.id][5], "pending",
                notes="Rear brake feels soft.")
    appointment(nino, vstrom, rustavi, rustavi_svc[2], future_slots[rustavi.id][0], "pending",
                notes="Clutch lever is stiff.")
    appointment(dato, r6, sabur, sabur_svc[2], future_slots[sabur.id][6], "pending",
                notes="Quickshifter not working.")
    appointment(luka, duke, garage, garage_svc[4], future_slots[garage.id][9], "pending")

    # bikes reflect their last service
    vulcan.mileage, mt07.mileage = max(vulcan.mileage, 40850), max(mt07.mileage, 21700)

    # ----- reviews (on completed jobs) ----------------------------------
    for appt, rating, comment in [
        (completed[0], 5, "Quick and honest. Told me about the tyre without upselling."),
        (completed[1], 4, "Good work, took a bit longer than promised."),
        (completed[2], 5, "Chain kit fitted perfectly, fair price."),
        (completed[3], 5, "Tamar knows BMWs inside out."),
        (completed[4], 4, "Friendly, cheap, no appointment drama."),
    ]:
        db.add(Review(appointment_id=appt.id, rider_id=appt.rider_id, shop_id=appt.shop_id,
                      rating=rating, comment=comment,
                      created_at=datetime.combine(appt.date, time(18), tzinfo=timezone.utc)))

    # ----- maintenance history the riders logged themselves --------------
    for moto, kind, days_ago, mileage, cost, notes in [
        (vulcan, "Air filter cleaned", 200, 35500, None, "Did it myself."),
        (vulcan, "Battery replaced", 150, 37000, "180.00", "Yuasa YTX14."),
        (cb500, "Chain lube", 9, 9700, None, None),
        (gs, "Tyres (Michelin Anakee)", 90, 45200, "720.00", "Both wheels."),
        (duke, "Oil change", 60, 13800, "70.00", "Motul 7100 10W-50."),
        (vstrom, "Spark plugs", 120, 31000, "60.00", None),
    ]:
        db.add(MaintenanceRecord(motorcycle_id=moto.id, service_type=kind,
                                 service_date=today - timedelta(days=days_ago), mileage=mileage,
                                 cost=None if cost is None else Decimal(cost), notes=notes))

    # ----- reminders ------------------------------------------------------
    for moto, title, due_date, due_km, done in [
        (vulcan, "Rear tyre replacement", today + timedelta(days=20), None, False),
        (vulcan, "Oil change", None, 44000, False),
        (cb500, "First service", None, 10000, False),
        (mt07, "Valve clearance check", None, 40000, False),
        (gs, "Brake fluid", today + timedelta(days=60), None, False),
        (vstrom, "Coolant flush", today - timedelta(days=5), 34000, False),
        (r6, "Chain kit", None, 20000, True),
    ]:
        db.add(MaintenanceReminder(motorcycle_id=moto.id, title=title, due_date=due_date,
                                   due_mileage=due_km, completed=done))

    # ----- riding journal -------------------------------------------------
    for owner, moto, title, days_ago, km, notes in [
        (giorgi, vulcan, "Tbilisi - Kazbegi", 30, "312.5", "Jvari pass was clear, cold at the top."),
        (giorgi, vulcan, "Sighnaghi loop", 16, "248.0", "Kakheti wine road, great tarmac."),
        (giorgi, cb500, "Commute week", 6, "96.4", None),
        (ana, mt07, "Mtskheta evening ride", 12, "58.2", "First ride with the new chain."),
        (ana, mt07, "Borjomi trip", 4, "334.7", "Rain on the way back."),
        (luka, gs, "Tusheti (Abano pass)", 50, "420.0", "Gravel all the way. Bike was perfect."),
        (luka, duke, "Off-road training", 8, "74.0", None),
        (nino, vstrom, "Rustavi - Tbilisi", 3, "42.0", "First highway ride."),
        (dato, r6, "Batumi coast", 2, "88.3", None),
    ]:
        db.add(RideLog(rider_id=owner.id, motorcycle_id=moto.id, title=title,
                       ride_date=today - timedelta(days=days_ago), distance=Decimal(km), notes=notes))

    # ----- group rides ----------------------------------------------------
    def ride(organizer, title, location, days_ahead, local_hour, max_riders, description, joiners):
        event = RideEvent(organizer_id=organizer.id, title=title, location=location,
                          start_time=_utc(today + timedelta(days=days_ahead), local_hour),
                          max_riders=max_riders, description=description,
                          created_at=now - timedelta(days=5))
        db.add(event)
        db.flush()
        for person in joiners:
            db.add(RideParticipant(ride_id=event.id, rider_id=person.id))
        return event

    ride(giorgi, "Sunday ride to Ananuri", "Meeting at Digomi Gulf station", 4, 9, 10,
         "Easy pace, coffee at Ananuri fortress, back by 15:00.", [giorgi, ana, nino])
    ride(luka, "Gravel weekend: Gombori pass", "Tianeti road, km 0", 11, 8, 6,
         "Adventure bikes only. Bring tools and a puncture kit.", [luka, giorgi])
    ride(ana, "Night city ride", "Rike Park", 2, 21, None,
         "Slow ride through the city lights. All bikes welcome.", [ana, nino, dato])
    ride(dato, "Coastal ride Batumi - Sarpi", "Batumi Boulevard", 18, 10, 4,
         "Short and scenic.", [dato])
    ride(giorgi, "Kazbegi season opener", "Mtskheta bridge", -20, 8, 15,
         "Already happened (shows in history only).", [giorgi, luka])

    # ----- groups ---------------------------------------------------------
    for owner, name, location, description, members in [
        (giorgi, "Tbilisi Cruisers", "Tbilisi", "Cruisers and tourers, weekend rides.", [giorgi, ana, nino]),
        (luka, "Georgian Adventure Riders", "Georgia", "Gravel, mountains, camping.", [luka, giorgi, dato]),
        (nino, "New Riders Club", "Rustavi", "Learning together, no question is stupid.", [nino, ana]),
    ]:
        group = Group(owner_id=owner.id, name=name, location=location, description=description,
                      created_at=now - timedelta(days=60))
        db.add(group)
        db.flush()
        db.add_all(GroupMember(group_id=group.id, rider_id=m.id) for m in members)

    # ----- community feed ---------------------------------------------------
    posts = []
    for author, content, days_ago, image in [
        (giorgi_u, "Kazbegi road is open again! Went up yesterday, Jvari pass was clear.", 29, True),
        (ana_u, "New chain and sprockets from Moto Garage, bike feels brand new.", 34, False),
        (garage_u, "We're open Saturdays until 15:00 this month. Book through RideHub!", 20, False),
        (luka_u, "Tusheti done on the GS. 420 km of gravel, zero problems.", 49, True),
        (nino_u, "First highway ride today. Any tips for crosswinds on the Rustavi road?", 3, False),
        (dato_u, "Anyone up for a track day in Rustavi next month?", 2, False),
        (sabur_u, "Reminder: get your brake fluid checked before winter.", 7, False),
        (giorgi_u, "Selling my old Akrapovic, check the marketplace.", 1, False),
    ]:
        post = Post(user_id=author.id, content=content,
                    image_url=next(url for start, url in POSTS.items() if content.startswith(start))
                    if image else None,
                    created_at=_days_ago(now, days_ago, 15))
        db.add(post)
        posts.append(post)
    db.flush()

    for post_i, author, content, hours_later in [
        (0, luka_u, "Was there last week, the snow walls are still huge.", 3),
        (0, ana_u, "Going this weekend then!", 5),
        (1, garage_u, "Thanks Ana! Ride safe.", 2),
        (3, giorgi_u, "Legend. Need to do this next summer.", 4),
        (4, luka_u, "Relax your grip and keep your knees on the tank.", 1),
        (4, giorgi_u, "Stay in the middle of the lane, trucks push a lot of air.", 2),
        (4, ana_u, "Same experience on my first ride, it gets easier!", 6),
        (5, giorgi_u, "Count me in.", 1),
    ]:
        db.add(Comment(post_id=posts[post_i].id, user_id=author.id, content=content,
                       created_at=posts[post_i].created_at + timedelta(hours=hours_later)))

    reactions = {0: [luka_u, ana_u, nino_u, dato_u], 1: [giorgi_u, garage_u], 3: [giorgi_u, ana_u, dato_u],
                 4: [luka_u, giorgi_u, ana_u], 5: [giorgi_u], 2: [ana_u]}
    for post_i, users in reactions.items():
        for user in users:
            db.add(Reaction(post_id=posts[post_i].id, user_id=user.id,
                            reaction_type="love" if user is ana_u else "like",
                            created_at=posts[post_i].created_at + timedelta(hours=1)))

    # ----- marketplace ------------------------------------------------------
    listings = []
    for seller, title, price, condition, category, compat, location, desc, status, days_ago in [
        (giorgi_u, "Akrapovic slip-on exhaust", "650.00", "good", "Exhaust", "Kawasaki Vulcan 900",
         "Tbilisi", "Light scratches, sounds great. With db killer.", "active", 1),
        (luka_u, "Touratech crash bars", "380.00", "like_new", "Protection", "BMW R 1250 GS",
         "Mtskheta", "Used one season, no drops.", "active", 6),
        (garage_u, "Motul 7100 10W-40, 4 L", "95.00", "new", "Oil", None,
         "Tbilisi", "Sealed. Pick up at the shop.", "active", 10),
        (ana_u, "Shoei NXR2 helmet, size M", "900.00", "like_new", "Helmets", None,
         "Tbilisi", "Worn maybe 10 times, comes with pinlock.", "active", 4),
        (dato_u, "Pirelli Diablo Rosso IV front tyre", "250.00", "good", "Tyres", "120/70 ZR17",
         "Batumi", "About 60% tread left.", "active", 3),
        (sabur_u, "BMW GS LED fog lights (pair)", "520.00", "new", "Lighting", "BMW R 1250 GS",
         "Tbilisi", "Original BMW, still in the box.", "active", 15),
        (nino_u, "Textile jacket, women's S", "180.00", "fair", "Gear", None,
         "Rustavi", "Armour included, small tear on the sleeve.", "active", 8),
        (giorgi_u, "Kawasaki Vulcan stock seat", "150.00", "good", "Seats", "Kawasaki Vulcan 900",
         "Tbilisi", "Swapped for a touring seat.", "sold", 40),
    ]:
        listing = MarketplaceListing(seller_id=seller.id, title=title, price=Decimal(price),
                                     condition=condition, category=category, compatibility=compat,
                                     location=location, description=desc, status=status,
                                     photo_url=LISTINGS[title],
                                     created_at=_days_ago(now, days_ago, 10))
        db.add(listing)
        listings.append(listing)
    db.flush()

    for user, listing_i in [(dato_u, 0), (nino_u, 3), (luka_u, 0), (ana_u, 2), (giorgi_u, 1)]:
        db.add(SavedListing(user_id=user.id, listing_id=listings[listing_i].id))

    # ----- messages ---------------------------------------------------------
    def chat(a, b, listing, lines, days_ago):
        start = _days_ago(now, days_ago, 9)
        for i, (from_a, text) in enumerate(lines):
            sender, recipient = (a, b) if from_a else (b, a)
            db.add(Message(sender_id=sender.id, recipient_id=recipient.id,
                           listing_id=None if listing is None else listing.id, content=text,
                           created_at=start + timedelta(minutes=17 * i),
                           # everything is read except the last message
                           is_read=i < len(lines) - 1))

    chat(dato_u, giorgi_u, listings[0], [
        (True, "Hi, is the Akrapovic still available?"),
        (False, "Yes, still have it."),
        (True, "Would you take 550?"),
        (False, "600 and it's yours, I can show it this weekend."),
    ], 1)
    chat(ana_u, garage_u, None, [
        (True, "Hi! Can you check my rear brake on the day I booked? It feels soft."),
        (False, "Sure, Sandro will take a look. Bring it in by 12:00."),
    ], 2)
    chat(nino_u, ana_u, listings[3], [
        (True, "Is the helmet a true M? My head is about 57 cm."),
        (False, "Yes, it fits 57-58 cm well."),
        (True, "Great, can I try it on tomorrow?"),
    ], 3)
    chat(luka_u, sabur_u, None, [
        (True, "ABS light came on again on the highway."),
        (False, "Bring it in on your appointment, we'll read the fault codes."),
    ], 4)

    db.commit()

    return {
        "users": db.scalar(select(func.count(User.id))),
        "appointments": db.scalar(select(func.count(Appointment.id))),
        "slots": db.scalar(select(func.count(AvailabilitySlot.id))),
        "posts": db.scalar(select(func.count(Post.id))),
        "listings": db.scalar(select(func.count(MarketplaceListing.id))),
        "messages": db.scalar(select(func.count(Message.id))),
    }


ACCOUNTS = """
Seeded accounts (password for all: Password123!)
  riders: giorgi@ridehub.test  ana@ridehub.test  luka@ridehub.test
          nino@ridehub.test    dato@ridehub.test
          ugur@ridehub.test    (new test rider, one bike, no history)
  shops:  garage@ridehub.test     (Moto Garage Tbilisi, 3 mechanics)
          saburtalo@ridehub.test  (Saburtalo Moto Service, 2 mechanics)
          rustavi@ridehub.test    (Rustavi Bike Works, 1 mechanic)
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed the RideHub database with demo data.")
    parser.add_argument("--reset", action="store_true",
                        help="delete ALL existing rows before seeding")
    args = parser.parse_args()

    from app.core.database import SessionLocal, engine

    try:
        with SessionLocal() as db:
            has_data = db.scalar(select(func.count(User.id))) > 0
            if has_data and not args.reset:
                print("The database already has users. Run with --reset to wipe it and reseed.")
                sys.exit(1)
            if args.reset:
                reset(db)
                print("Wiped all rows.")
            counts = seed(db)
    finally:
        engine.dispose()

    print("Seeded: " + ", ".join(f"{v} {k}" for k, v in counts.items()))
    print(ACCOUNTS)


if __name__ == "__main__":
    main()
