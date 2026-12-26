"""Simplified, named B-reps in millimetres. X east, Y north, Z up."""

from math import asin, cos, degrees, pi, sin
from pathlib import Path

from build123d import (
    Axis,
    Color,
    Compound,
    Face,
    Location,
    Plane,
    Solid,
    Wire,
    export_step,
    import_step,
)
from hall_geometry import (
    COFFERS,
    DAIS,
    FLOOR,
    PEARL,
    POSTS,
    RAIL_GAP,
    RISERS,
    ROOFS,
    SCREEN,
    STAIR_TREAD,
    STAIR_WIDTH,
    STYLOBATE,
    TABLES,
    TERRACES,
    TOP,
    post_centres,
    profile,
    rail_angles,
)

OUT = Path(__file__).resolve().parents[2] / "STEP/temple_of_heaven/temple_of_heaven.step"
STONE = "E0DACD"
WHITE = "F4F0E2"
RED = "AB3025"
TEAL = "13695F"
INDIGO = "124577"
GOLD = "DDA640"


def tagged(shape, name, colour):
    shape.label = name
    shape.color = Color("#" + colour)
    return shape


def mm(pt):
    return tuple(x * 1000 for x in pt)


def ring(points, sweep=360):
    wire = Wire.make_polygon([mm((r, 0, z)) for r, z in points], close=True)
    return Solid.revolve(Face(wire), sweep, Axis.Z)


def cylinder(r, lo, hi, x=0, y=0):
    return Solid.make_cylinder(1000 * r, 1000 * (hi - lo), Plane(origin=mm((x, y, lo))))


def block(x, y, z, w, d, h):
    return Solid.make_box(*mm((w, d, h)), Plane(origin=mm((x - w / 2, y - d / 2, z))))


def stair(x, width, r, bottom, top, ramp=False):
    edge = r + STAIR_TREAD * RISERS
    # Cross-section in the vertical north plane, then extrude across the flight.
    pts = [(r, bottom), (edge, bottom)]
    if ramp:
        pts.extend([(edge, bottom + 0.08), (r, top + 0.08)])
    else:
        for i in range(RISERS):
            z = bottom + (i + 1) * (top - bottom) / RISERS
            pts.extend([(edge - i * STAIR_TREAD, z), (edge - (i + 1) * STAIR_TREAD, z)])
    face = Face(Wire.make_polygon([mm((x - width / 2, y, z)) for y, z in pts], close=True))
    return Solid.extrude(face, (1000 * width, 0, 0))


def assembly():
    groups = []

    def group(name, pieces):
        groups.append(Compound(label=name, children=pieces))

    platforms = []
    rails = []
    flights = []
    bottom = 0
    for k, (r, top) in enumerate(TERRACES, 1):
        platforms.append(tagged(cylinder(r, bottom, top), f"Terrace_{k}", STONE))
        post_r = r - 0.35
        inset = degrees(asin(RAIL_GAP / post_r))
        # Open quadrant rails stop at the stair edges. Repeat one turned boundary post.
        panel = ring(
            [
                (post_r - 0.086, top),
                (post_r + 0.086, top),
                (post_r + 0.086, top + 0.95),
                (post_r + 0.125, top + 0.95),
                (post_r + 0.125, top + 1.09),
                (post_r - 0.125, top + 1.09),
                (post_r - 0.125, top + 0.95),
                (post_r - 0.086, top + 0.95),
            ],
            90 - 2 * inset,
        )
        post = ring(
            [
                (0, 0),
                (0.155, 0),
                (0.155, 0.2),
                (0.122, 0.2),
                (0.122, 1.2),
                (0.18, 1.31),
                (0.159, 1.49),
                (0.05, 1.63),
                (0, 1.66),
            ]
        )
        for j, direction in enumerate("NWSE"):

            def place(shape, j=j):
                return shape.moved(Location((0, 0, 0), (0, 0, j * 90)))

            stem = f"T{k}_{direction}"
            rails.append(
                tagged(panel.moved(Location((0, 0, 0), (0, 0, 90 + j * 90 + inset))), stem + "_rail", WHITE)
            )
            for n, a in enumerate(rail_angles(r)):
                theta = a + pi / 2 + j * pi / 2
                loc = Location(mm((post_r * cos(theta), post_r * sin(theta), top)))
                rails.append(tagged(post.moved(loc), stem + f"_post_{n:02d}", WHITE))
            if j % 2 == 0:
                half = 1.35
                w = STAIR_WIDTH / 2 - half
                for sign in (-1, 1):
                    flights.append(
                        tagged(
                            place(stair(sign * (half + w / 2), w, r, bottom, top)),
                            stem + f"_steps_{sign:+}",
                            WHITE,
                        )
                    )
                flights.append(tagged(place(stair(0, half * 2, r, bottom, top, True)), stem + "_ramp", STONE))
            else:
                flights.append(tagged(place(stair(0, STAIR_WIDTH, r, bottom, top)), stem + "_steps", WHITE))
        bottom = top
    for i, (r, z) in enumerate(STYLOBATE, 1):
        platforms.append(tagged(cylinder(r, bottom, z), f"Hall_step_{i}", WHITE))
        bottom = z
    group("01_Qigu_altar", platforms)
    group("02_Stairs_and_ramps", flights)
    group("03_Balustrades", rails)
    posts = []
    for key, n, r, lo, hi, radius in POSTS:
        base = ring(
            [(0, 0), (radius * 1.39, 0), (radius * 1.39, 0.16), (radius * 1.24, 0.22), (radius, 0.4), (0, 0.4)]
        )
        shaft = Solid.make_cone(radius * 1000, radius * 948, (hi - lo - 0.4) * 1000)
        for i, (x, y) in enumerate(post_centres(n, r), 1):
            name = f"{key}_{i:02d}"
            posts.append(tagged(base.moved(Location(mm((x, y, lo)))), name + "_foot", WHITE))
            posts.append(tagged(shaft.moved(Location(mm((x, y, lo + 0.4)))), name + "_column", RED))
    group("04_Timber_28", posts)
    facade = []
    opening = 2 * degrees(asin(1.57 / SCREEN))
    for j in range(11):
        start = 270 + 15 + j * 30
        # Each panel terminates at the next post. The portal splits the south bay.
        panel = ring(
            [(SCREEN - 0.08, FLOOR), (SCREEN + 0.08, FLOOR), (SCREEN + 0.08, 10.97), (SCREEN - 0.08, 10.97)], 30
        )
        facade.append(tagged(panel.moved(Location((0, 0, 0), (0, 0, start))), f"Bay_{j + 2:02d}", RED))
    for sign in (-1, 1):
        # Half of the interrupted south bay on either side of the opening.
        strip = ring(
            [(SCREEN - 0.08, FLOOR), (SCREEN + 0.08, FLOOR), (SCREEN + 0.08, 10.97), (SCREEN - 0.08, 10.97)],
            15 - opening / 2,
        )
        angle = 255 if sign < 0 else 270 + opening / 2
        facade.append(tagged(strip.moved(Location((0, 0, 0), (0, 0, angle))), f"Bay_01_{sign:+}", RED))
        facade.append(tagged(block(sign * 1.57, -11.09, FLOOR, 0.16, 1.62, 5.1), f"Open_door_{sign:+}", RED))
    facade.append(tagged(block(0, -11.18, 20.92, 1.9, 0.30, 3.52), "Qinian_tablet", INDIGO))
    group("05_Screen_and_portal", facade)
    roofs = []
    brackets = []
    for i, (e, r, inner, rise, _) in enumerate(ROOFS):
        wall = [12.04, 10.15, 7.67][i]
        low = [10.97, 16.86, 22.29][i]

        def band(rad, lo, hi, th):
            return ring([(rad - th, lo), (rad, lo), (rad, hi), (rad - th, hi)])

        brackets.append(tagged(band(wall, low, low + 0.85, 0.23), f"Architrave_{i + 1}", TEAL))
        brackets.append(
            tagged(
                ring(
                    [
                        (wall - 0.23, low + 0.85),
                        (wall, low + 0.85),
                        (r - 0.28, e - 0.31),
                        (r, e),
                        (r - 0.5, e + 0.08),
                        (wall - 0.23, e - 1.1),
                    ]
                ),
                f"Dougong_envelope_{i + 1}",
                TEAL,
            )
        )
        brackets.append(tagged(band(r, e, e + 0.10, 0.22), f"Fascia_{i + 1}", GOLD))
        pts = profile(i, 16)
        roofs.append(
            tagged(ring(pts + [(x, z - 0.191) for x, z in reversed(pts)]), f"Glazed_roof_{i + 1}", INDIGO)
        )
    roofs.append(
        tagged(ring([(0, 33.47), (1.59, 33.47), (1.43, 33.97), (1.2, 34.24), (0, 34.24)]), "Lotus_base", INDIGO)
    )
    roofs.append(tagged(ring([(0, PEARL[0][1]), *PEARL, (0, TOP)]), "Gilded_finial", GOLD))
    group("06_Painted_eaves", brackets)
    group("07_Three_roofs", roofs)
    ceiling = []
    for i, (a, b, z, h, _) in enumerate(COFFERS, 1):
        ceiling.append(tagged(ring([(a, z + h), (b, z), (b, z + 0.14), (a, z + h + 0.14)]), f"Coffer_{i}", TEAL))
    for i, (r, z, h) in enumerate([(8.29, 13.19, 17.09), (4.48, 19.19, 23.55)], 1):
        ceiling.append(tagged(ring([(r, z), (r + 0.12, z), (r + 0.12, h), (r, h)]), f"Drum_{i}", RED))
    ceiling.append(tagged(cylinder(1.96, 25.94, 26.08), "Caisson", GOLD))
    group("08_Caisson", ceiling)
    y, w, d = DAIS
    pieces = [
        tagged(block(0, y, FLOOR + 0.177 * i, w - 0.36 * i, d - 0.36 * i, 0.177), f"Dais_{i + 1}", STONE)
        for i in range(3)
    ]
    pieces.append(tagged(block(0, 6.55, FLOOR + 0.531, 3.27, 0.26, 2.17), "Offering_screen", RED))
    for i, (x, z, width) in enumerate(TABLES):
        base = FLOOR + (0.531 if i == 0 else 0)
        pieces.append(tagged(block(x, -z, base + 0.85, width, 0.82, 0.15), f"Table_{i + 1}", RED))
        for sign in (-1, 1):
            pieces.append(
                tagged(
                    block(x + sign * (width * 0.5 - 0.13), -z, base, 0.12, 0.66, 0.85),
                    f"Table_{i + 1}_leg_{sign:+}",
                    RED,
                )
            )
    group("09_Offering_dais", pieces)
    return Compound(children=groups, label="Qinian_Hall_T01")


def build():
    root = assembly()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    assert all(p.is_valid and p.volume > 0 for p in root.solids())
    assert export_step(root, OUT, write_pcurves=False, timestamp="2026-12-27T00:00:00")
    recovered = import_step(OUT)
    assert len(recovered.solids()) == len(root.solids())
    assert abs(recovered.bounding_box().max.Z - TOP * 1000) < 0.01
    assert all(p.is_valid and p.volume > 0 for p in recovered.solids())
    print(OUT, len(root.solids()), "solids", OUT.stat().st_size, "bytes")
    return OUT


if __name__ == "__main__":
    build()
