"""Photos used by the demo data (app.seed).

All from Wikimedia Commons under free licences; authors and licences are listed
in IMAGE-CREDITS.md in the backend folder. Each bike is a photo of that actual
model, each listing shows the kind of part being sold, and the two photo posts
show the roads they talk about (Georgian Military Road to Kazbegi, Abano Pass).
"""

_COMMONS = "https://thumb.wikimedia.org/wikipedia/commons/thumb/"


def _thumb(path: str) -> str:
    # path is "<x>/<xy>/<File_name>"; Commons serves a 960 px wide version.
    name = path.rsplit("/", 1)[1]
    return f"{_COMMONS}{path}/960px-{name}"


# (make, model) -> photo of that model
MOTORCYCLES = {
    ("Kawasaki", "Vulcan 900"): _thumb("4/41/Kawasaki_Vulcan_900_%2811498857165%29.jpg"),
    ("Honda", "CB500X"): _thumb("6/6c/2016-Honda-CB500X-right.jpg"),
    ("Yamaha", "MT-07"): _thumb("2/22/Yamaha_MT-07.jpg"),
    ("BMW", "R 1250 GS"): _thumb("0/09/BMW_R_1250_GS_%281%29.jpg"),
    ("KTM", "390 Adventure"): _thumb("8/8f/KTM_390_Adventure_R.jpg"),
    ("Suzuki", "V-Strom 650"): _thumb("2/20/Suzuki_V-Strom_DL650%2C_Blue_Ridge.jpg"),
    ("Yamaha", "YZF-R6"): _thumb("8/8a/Yamaha_YZF-R6_bleue.jpg"),
    ("Yamaha", "Tenere 700"): _thumb("9/92/Tenere_700.jpg"),
}

# shop email -> workshop photo
SHOPS = {
    "garage@ridehub.test": _thumb("a/a1/Hochgurgl-Top_Mountain_Motorcycle_Museum-workshop-01ASD.jpg"),
    "saburtalo@ridehub.test": _thumb("d/d5/Mechanic_repairs_motorcycle_while_enjoying_a_sunny_afternoon.jpg"),
    "rustavi@ridehub.test": _thumb(
        "c/cf/DFC_3998_A_rugged_motorcycle_parked_in_front_of_a_small_well-used_workshop_filled_with_tools_and_spare_parts.jpg"
    ),
}

# start of the post text -> photo
POSTS = {
    "Kazbegi road is open again!": _thumb("8/8a/Georgian_Military_Road_on_May_2013_-_03.jpg"),
    "Tusheti done on the GS.": _thumb("e/e7/2019_-_Tusheti_National_Park_-_the_view_from_Abano_pass.jpg"),
}

# listing title -> photo
LISTINGS = {
    "Akrapovic slip-on exhaust": _thumb("5/51/Akrapovi%C4%8D_exhaust_closeup.jpg"),
    "Touratech crash bars": _thumb("3/38/BMW_R_1250_GS_and_helmet.jpg"),
    "Motul 7100 10W-40, 4 L": _thumb("3/3a/Motor_oil_bottles_variousbrands.jpg"),
    "Shoei NXR2 helmet, size M": _thumb("9/90/Full-Face_Helmet_9274.jpg"),
    # These two originals are smaller than 960 px, so the file itself is used.
    "Pirelli Diablo Rosso IV front tyre": "https://upload.wikimedia.org/wikipedia/commons/5/58/Pirelli_Diablo_Rosso.jpg",
    "BMW GS LED fog lights (pair)": _thumb("9/96/LED_auxiliary_light_kits.jpg"),
    "Textile jacket, women's S": "https://upload.wikimedia.org/wikipedia/commons/d/df/Textile-jackets.jpg",
    "Kawasaki Vulcan stock seat": _thumb("d/d3/06-2024_BMW_K1600GTL_Rear-seat_detail.jpg"),
}

# rider email -> avatar (fixed pravatar.cc picture that fits the person)
AVATARS = {
    email: f"https://i.pravatar.cc/300?img={number}"
    for email, number in {
        "giorgi@ridehub.test": 13,
        "ana@ridehub.test": 32,
        "luka@ridehub.test": 53,
        "nino@ridehub.test": 26,
        "dato@ridehub.test": 12,
        "ugur@ridehub.test": 68,
    }.items()
}
