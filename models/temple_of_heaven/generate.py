"""Rebuild the layered, self-contained GLB of Beijing's Hall of Prayer.

Distances in metres. See README.md for reference dimensions and assumptions.
Run with .venv/bin/python models/temple_of_heaven/generate.py
"""

import hashlib
import json
from math import atan2, cos, pi, sin, sqrt, tan
from pathlib import Path

import numpy as np
from mesh import GLB, TAU, Part, rotation, xyz
from paint import materials

ROOT = Path(__file__).parent
SECTOR = TAU / 12
DECK = 5.2
FLOOR = 5.88
TOP = 36.8
# Lower arris, eave radius, inner radius, rise, number of tile rolls.
ROOFS = [
    (14.10, 16.0, 10.15, 2.55, 384),
    (19.60, 13.91, 7.67, 2.52, 324),
    (24.94, 11.84, 0.99, 9.18, 276),
]
TERRACES = [(45.15, 1.70), (39.65, 3.42), (34.10, DECK)]
GOLD = "Gilt bronze"
BLUE = "Azure glaze"
DARK = "Ink blue"
RED = "Lacquer"
STONE = "Marble"
PAINT = "Cloud scroll"
TEAL = "Malachite"
JADE = "Turquoise"
MEDAL = "Dragon roundel"


def rail_post(part, foot, scale=1.0):
    x, y, z = foot
    part.box(STONE, (x, y + 0.12, z), (0.33, 0.24, 0.33))
    part.box(STONE, (x, y + 0.64 * scale, z), (0.236, 1.04 * scale, 0.236))
    prof = [
        (0.18, 1.12),
        (0.18, 1.19),
        (0.13, 1.215),
        (0.125, 1.26),
        (0.166, 1.30),
        (0.178, 1.45),
        (0.145, 1.51),
        (0.115, 1.54),
        (0.11, 1.59),
        (0.062, 1.64),
        (0.002, 1.66),
    ]
    part.turn(
        STONE,
        [(r, h * scale) for r, h in prof],
        10,
        foot,
        ao=[0.75, 0.91, 0.63, 0.8, 0.92, 1, 1, 0.86, 0.98, 1, 1],
    )


def baluster(part, a, b):
    for mat, base, height, depth in [
        (STONE, 0.125, 0.22, 0.31),
        ("Carved stone", 0.565, 0.67, 0.135),
        ("Stone shade", 0.89, 0.07, 0.17),
        (STONE, 1.0, 0.13, 0.21),
    ]:
        part.beam(
            mat, a + np.array([0, base, 0]), b + np.array([0, base, 0]), height, depth
        )


def terraces(g):
    previous = 0
    for level, (r, y) in enumerate(TERRACES, 1):
        p = Part()
        p.turn(
            STONE,
            [
                (r - 0.16, previous),
                (r - 0.06, previous + 0.16),
                (r - 0.13, previous + 0.32),
                (r - 0.27, previous + 0.42),
                (r - 0.27, y - 0.48),
                (r - 0.16, y - 0.34),
                (r - 0.01, y - 0.24),
                (r, y),
            ],
            320,
            ao=[0.46, 0.78, 0.71, 0.62, 0.58, 0.71, 0.86, 1],
        )
        p.band("Carved stone", r - 0.26, previous + 0.45, y - 0.52, 320, repeat=160)
        for yy in [previous + 0.21, y - 0.21]:
            p.mould(STONE, r - 0.056, yy, 0.068, 320)
        # Courses of square paving, darkened just inside the upper riser.
        inside = TERRACES[level][0] if level < 3 else 13.45
        p.turn(
            "Flagstone",
            [
                (r, y),
                (r - 0.37, y),
                (r - 0.88, y),
                (inside + 1.05, y),
                (inside + 0.28, y),
                (inside - 0.34, y),
            ],
            320,
            paving=True,
            ao=[0.86, 0.65, 0.91, 1, 0.73, 0.48],
        )
        if level == 1:
            p.disk("Stone shade", 0.001, 0, inner=r - 0.16)
        g.attach("terraces", f"platform_{level}", p)

        # Centre and diagonal rails follow the circular edge, interrupted at
        # each of the four stair axes. Straight bays use carved infill panels.
        p = Part()
        radius = r - 0.35
        gap = 4.24
        begin = np.arcsin(gap / radius)
        count = round((pi / 2 - 2 * begin) * radius / 1.87)
        last = None
        for a in np.linspace(begin, pi / 2 - begin, count + 1):
            foot = xyz(a, radius, y)
            rail_post(p, foot)
            if last is not None:
                baluster(p, last, foot)
            last = foot
            # Projecting carved scuppers below the coping.
            p.box("Stone shade", xyz(a, r + 0.096, y - 0.30), (0.19, 0.21, 0.47), a)
            p.box(STONE, xyz(a, r + 0.29, y - 0.24), (0.25, 0.18, 0.34), a)
            p.box("Basalt", xyz(a, r + 0.465, y - 0.29), (0.123, 0.084, 0.012), a)
        g.attach("balustrades", f"carved_gallery_{level}", p, 4)

        tread = 0.405
        rise = (y - previous) / 9
        p = Part()
        for i in range(1, 10):
            h = previous + i * rise
            z = r + (9 - i + 0.5) * tread
            p.box(
                STONE,
                (0, (h + previous) / 2, z),
                (8.36, i * rise, tread),
                ao=0.85 + i * 0.016,
            )
            p.box("Chalk", (0, h - 0.026, z + tread * 0.5), (8.36, 0.053, 0.067))
        p.box(STONE, (0, y - 0.105, r - 0.33), (8.42, 0.201, 0.66))
        for side in [-1, 1]:
            x = side * gap
            last = None
            for i in range(4):
                foot = np.array([x, previous + i * 3 * rise, r + (9 - i * 3) * tread])
                rail_post(p, foot)
                if last is not None:
                    baluster(p, last, foot)
                last = foot
            end = np.array([x, y, sqrt(radius**2 - gap**2)])
            baluster(p, last, end)
            p.beam(
                STONE, [x, previous + 0.13, r + 9 * tread], [x, y + 0.05, r], 0.28, 0.46
            )
        g.attach("terraces", f"nine_steps_{level}", p, 4)
        p = Part()
        for x, w in [(0, 2.42), (-1.28, 0.14), (1.28, 0.14)]:
            z = r + tread * 4.5
            a = atan2(rise, tread)
            mat = "Carved stone" if x == 0 else STONE
            slope = np.array([[1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)]])
            p.box(
                mat,
                (x, (y + previous) / 2 + 0.116 + (x != 0) * 0.04, z),
                (w, 0.18, 9 * np.hypot(tread, rise)),
                basis=slope,
            )
        g.attach("terraces", f"imperial_ramp_{level}", p, 2)
        previous = y

    p = Part()
    p.turn(
        STONE,
        [
            (13.54, 5.2),
            (13.54, 5.38),
            (13.23, 5.39),
            (13.23, 5.53),
            (12.92, 5.54),
            (12.92, 5.71),
            (12.61, 5.72),
            (12.61, FLOOR),
        ],
        240,
    )
    p.disk(STONE, 12.61, FLOOR, inner=11.67)
    p.disk("Basalt", 11.67, FLOOR)
    for r, y in [(13.54, 5.36), (13.23, 5.51), (12.92, 5.69), (12.61, 5.86)]:
        p.mould("Chalk", r, y, 0.031)
    g.attach("terraces", "hall_stylobate", p)


def roof(g, index):
    e, r, inner, rise, pitches = ROOFS[index]
    p = Part()
    half = SECTOR / 2
    pitch = SECTOR / (pitches // 12)
    start = -half - pitch / 2
    # Tight glazed rolls on a continuous, concave swept roof. The seam
    # behind each course sits slightly higher than the previous tile.
    courses = [18, 18, 34][index]
    t = np.linspace(0, 1, courses * 3 + 1)[:, None]
    a = np.linspace(start, start + SECTOR, pitches // 12 * 10 + 1)
    roll = np.maximum(0, np.cos((a + half) * pitches)) ** 0.52
    radius = r - (r - inner) * t
    scale = (radius / r) ** 0.54
    f = 0.47 * t + 0.53 * t ** (2.12 if index == 2 else 1.96)
    seams = np.tile([0.014, 0.002, 0.0], courses).tolist() + [0]
    y = e + 0.291 + rise * f + (0.116 * roll + np.array(seams)[:, None]) * scale
    grid = np.stack([radius * np.sin(a), y, radius * np.cos(a)], axis=-1)
    ao = (0.64 + 0.36 * roll) * (0.96 + 0.04 * np.cos((a + half) * pitches / 3))
    light = np.array([1, 0.85, 0.96] * courses + [1])[:, None]
    p.grid(BLUE, grid, ao=ao * light * np.clip(1.28 - t * 0.56, 0.58, 1))
    p.turn(
        "Ridge blue",
        [
            (r - 0.15, e + 0.075),
            (r + 0.055, e + 0.096),
            (r + 0.055, e + 0.20),
            (r, e + 0.305),
        ],
        128,
        start=start,
        end=start + SECTOR,
    )
    # The exposed circular ends of the cover tiles are recessed in relief.
    for i in range(pitches // 12):
        angle = -half + i * pitch
        for radius, dist, mat, n in [
            (0.094, r + 0.04, "Ridge blue", 12),
            (0.073, r + 0.063, DARK, 12),
            (0.047, r + 0.067, BLUE, 8),
        ]:
            b = np.linspace(0, TAU, n + 1)
            rad = np.array([radius, 0.0005])[:, None]
            pos = np.stack(
                np.broadcast_arrays(rad * np.cos(b), e + 0.277 + rad * np.sin(b), dist),
                axis=-1,
            )
            p.grid(mat, pos @ rotation(angle).T)
        p.box(
            "Ridge blue",
            xyz(angle + pitch / 2, r + 0.055, e + 0.096),
            (0.104, 0.092, 0.055),
            angle + pitch / 2,
        )
    g.attach("roofs", f"glazed_courses_{index + 1}", p, 12)


def cornice(g, i):
    e, r, _, _, pitches = ROOFS[i]
    wall = [12.04, 10.15, 7.67][i]
    low = [11.04, 16.85, 22.50][i]
    p = Part()
    # Continuous fascia and recessed polychrome architraves behind the
    # projecting bracket arms. Deep shadow lines separate the painted bands.
    p.turn(
        DARK,
        [(wall, low), (wall, e - 1.15), (r - 0.22, e - 0.24), (r, e + 0.12)],
        256,
        ao=[0.66, 0.51, 0.52, 0.83],
    )
    for rad, y, h, mat in [
        (wall + 0.02, low, 0.84, PAINT),
        (wall + 0.12, low + 0.88, 0.14, TEAL),
        (wall + 0.12, low + 1.02, 0.17, "Indigo"),
        (r - 0.70, e - 0.63, 0.25, PAINT),
        (r - 0.41, e - 0.39, 0.18, TEAL),
        (r - 0.26, e - 0.24, 0.115, "Chalk"),
        (r - 0.16, e - 0.128, 0.17, "Indigo"),
        (r - 0.04, e + 0.043, 0.062, "Ridge blue"),
    ]:
        p.band(mat, rad, y, y + h, 288, repeat=24 if mat == PAINT else 1)
    for rad, y, mat, h in [
        (wall + 0.1, low + 0.016, GOLD, 0.04),
        (wall + 0.14, low + 0.86, GOLD, 0.028),
        (r - 0.66, e - 0.614, GOLD, 0.024),
        (r - 0.39, e - 0.398, "Oxide", 0.025),
        (r - 0.13, e + 0.012, "Chalk", 0.024),
    ]:
        p.mould(mat, rad, y, h, 240)
    g.attach("brackets", f"painted_beams_{i + 1}", p)

    p = Part()
    count = [7, 6, 5][i]
    step = SECTOR / count
    bay = wall * step
    for j in range(count):
        a = step * j

        def block(mat, w, h, length, distance, y, offset=0.0, ao=1.0, a=a):
            pos = xyz(a, distance, y) + xyz(a + pi / 2, offset, 0)
            p.box(mat, pos, (w, h, length), a, ao=ao)

        # Successive bearing blocks and outstretched, interlocking arms.
        for k in range(3):
            y = low + 0.98 + 0.265 * k
            d = wall + 0.24 + 0.41 * k
            reach = (r - 0.92 - wall) * (0.3 + 0.28 * k)
            width = bay * (0.49 + 0.21 * k)
            block("Indigo" if k != 1 else TEAL, width, 0.143, 0.26, d, y, ao=0.85)
            block("Ochre gold", width, 0.033, 0.28, d, y + 0.061)
            block(
                TEAL if k != 1 else "Indigo",
                0.168,
                0.18,
                reach + 0.45,
                wall + reach / 2 + 0.12,
                y + 0.042,
            )
            block("Chalk", 0.145, 0.108, 0.06, wall + reach + 0.365, y + 0.041)
            block("Indigo", 0.085, 0.066, 0.063, wall + reach + 0.371, y + 0.041)
            for sign in [-1, 1]:
                block(
                    JADE, 0.182, 0.135, 0.204, d, y + 0.118, sign * (width / 2 - 0.08)
                )
                block(GOLD, 0.104, 0.057, 0.22, d, y + 0.142, sign * (width / 2 - 0.08))
        a0 = xyz(a, wall + 0.34, low + 0.85)
        b0 = xyz(a, r - 0.54, e - 0.48)
        p.beam("Indigo", a0, b0, 0.16, 0.166)
        p.beam(TEAL, a0 + [0, 0.135, 0], b0 + [0, 0.135, 0], 0.096, 0.18)
        block("Ochre gold", 0.2, 0.102, 0.19, r - 0.565, e - 0.524)
    for j in range(pitches // 12):
        a = SECTOR * j / (pitches // 12)
        p.beam(
            "Oxide",
            xyz(a, wall + 0.43, e - 1.15),
            xyz(a, r - 0.12, e - 0.12),
            0.105,
            0.094,
            ao=0.82,
        )
        p.box("Chalk", xyz(a, r - 0.097, e - 0.088), (0.128, 0.127, 0.13), a)
        p.box(TEAL, xyz(a, r - 0.023, e - 0.088), (0.104, 0.094, 0.027), a)
        p.box("Ochre gold", xyz(a, r - 0.005, e - 0.088), (0.043, 0.043, 0.022), a)
    g.attach("brackets", f"dougong_and_rafters_{i + 1}", p, 12)


def finial(g):
    p = Part()
    p.turn(
        "Ridge blue", [(1.59, 33.47), (1.43, 33.97), (1.2, 34.22), (0.94, 34.63)], 108
    )
    p.turn(
        GOLD,
        [
            (1.29, 34.24),
            (1.32, 34.41),
            (1.07, 34.62),
            (0.96, 34.68),
            (0.82, 34.79),
            (0.68, 34.91),
            (0.46, 35.00),
            (0.42, 35.18),
            (0.51, 35.27),
            (0.64, 35.47),
            (0.67, 35.72),
            (0.61, 35.97),
            (0.47, 36.19),
            (0.32, 36.32),
            (0.18, 36.39),
            (0.127, 36.50),
            (0.10, 36.64),
            (0.008, TOP),
        ],
        80,
    )
    for radius, y in [
        (1.245, 34.45),
        (0.945, 34.73),
        (0.52, 35.02),
        (0.48, 35.21),
        (0.142, 36.51),
    ]:
        p.mould(GOLD, radius, y, 0.056, 96)
    for j in range(32):
        a = TAU * j / 32
        p.beam("Ochre gold", xyz(a, 1.34, 34.33), xyz(a, 0.86, 34.77), 0.079, 0.073)
        p.beam(GOLD, xyz(a, 1.59, 33.64), xyz(a, 1.29, 34.31), 0.068, 0.054)
    g.attach("roofs", "gilded_lotus_and_pearl", p)


def screen(g):
    # Twelve radial bays. Leave a real sightline through the south doors to
    # the altar, with the opened leaves standing inside the jambs.
    for entrance in (True, False):
        p = Part()
        pitch = SECTOR / 8
        for i in range(8):
            a = (i - 3.5) * pitch
            if entrance and i in [2, 3, 4, 5]:
                continue
            # The primary leaves are tangent to the circular plan.
            w = 11.93 * 2 * tan(pitch / 2)
            p.box("Oxide", xyz(a, 11.87, 8.42), (w + 0.006, 5.08, 0.118), a)
            p.box(
                "Lacquer lattice",
                xyz(a, 11.87, 9.08),
                (w - 0.086, 2.96, 0.153),
                a,
                repeat=(1, 2),
            )
            for sign in [-1, 1]:
                p.box(
                    RED,
                    xyz(a, 11.87, 6.81) + xyz(a + pi / 2, sign * (w - 0.1) / 2, 0),
                    (0.083, 1.58, 0.20),
                    a,
                )
            p.box(RED, xyz(a, 11.87, 6.78), (w - 0.21, 1.16, 0.178), a)
            p.box("Rosewood", xyz(a, 11.87, 10.76), (w - 0.13, 0.168, 0.159), a)
            p.box(RED, xyz(a + pitch / 2, 11.88, 8.45), (0.095, 5.16, 0.238), a)
            p.box(
                "Ochre gold", xyz(a + pitch / 2, 12.005, 9.06), (0.019, 2.95, 0.018), a
            )
            for y in [6.10, 7.47, 10.59, 10.90]:
                p.box(RED, xyz(a, 11.88, y), (w, 0.127, 0.222), a)
                p.box("Ochre gold", xyz(a, 11.998, y + 0.043), (w, 0.014, 0.022), a)
            for y in [6.11, 7.48]:
                for side in [-1, 0, 1]:
                    p.box(
                        GOLD,
                        xyz(a, 12.003, y) + xyz(a + pi / 2, side * 0.223, 0),
                        (0.039, 0.041, 0.032),
                        a,
                    )
        if entrance:
            g.attach("facade", "lattice_bay_01", p)
        else:
            g.attach("facade", "lattice_bay", p, 12, first_sector=1)
    p = Part()
    for side in [-1, 1]:
        x = side * 1.57
        p.box("Oxide", (x, 8.46, 11.1), (0.14, 5.18, 1.62))
        p.box("Lacquer lattice", (x, 9.06, 11.11), (0.16, 2.82, 1.52), repeat=(2, 2))
        p.box(RED, (x, 8.45, 11.88), (0.22, 5.16, 0.31))
        p.box(GOLD, (x, 8.45, 12.045), (0.044, 5.14, 0.03))
        for h in [6.11, 7.49, 10.6]:
            p.box(RED, (x, h, 11.11), (0.22, 0.155, 1.54))
    p.box(RED, (0, 5.98, 11.86), (3.17, 0.20, 0.34))
    p.box(PAINT, (0, 10.8, 11.84), (3.26, 0.44, 0.28))
    p.band("Oxide", 12.045, 10.98, 11.12)
    g.attach("facade", "south_portal", p)


def timber(g):
    for group, count, r, bottom, top, radius in [
        ("eave", 12, 12.04, FLOOR, 11.92, 0.378),
        ("gold", 12, 8.22, FLOOR, 17.75, 0.415),
        ("dragon_well", 4, 4.33, FLOOR, FLOOR + 19.2, 0.60),
    ]:
        p = Part()
        h = top - bottom
        center = (0, bottom, r)
        p.turn(
            STONE,
            [
                (radius * 1.39, 0),
                (radius * 1.39, 0.16),
                (radius * 1.24, 0.22),
                (radius * 1.18, 0.34),
                (radius, 0.40),
            ],
            32,
            center,
            ao=[0.42, 0.64, 0.85, 0.92, 0.69],
        )
        p.turn(
            "Dragon well silk" if count == 4 else RED,
            [
                (radius, 0.36),
                (radius, 0.63),
                (radius * 0.967, h * 0.6),
                (radius * 0.948, h - 0.56),
                (radius * 0.948, h),
            ],
            48,
            center,
            ao=[0.36, 0.79, 1, 0.58, 0.26],
            repeat=2,
            vertical_pitch=2.33,
        )
        for y, s, t, mat in [
            (0.36, 1.08, 0.047, "Rosewood"),
            (0.48, 1.06, 0.044, GOLD),
            (h - 0.74, 1.0, 0.032, GOLD),
            (h - 0.59, 1.016, 0.107, TEAL),
            (h - 0.48, 1.035, 0.03, GOLD),
        ]:
            p.band(mat, radius * s, y, y + t, 48, center=center)
        p.box(TEAL, (0, top - 0.04, r), (2.75 * radius, 0.26, 2.56 * radius))
        if group == "gold":
            p.beam(PAINT, xyz(0, r, top - 0.77), xyz(SECTOR, r, top - 0.77), 0.37, 0.32)
            for side in [-1, 1]:
                p.beam(
                    PAINT,
                    (0, top - 0.21, r),
                    (side * 1.13, top - 0.82, r - 0.12),
                    0.24,
                    0.20,
                )
                p.beam(
                    GOLD,
                    (0, top - 0.29, r),
                    (side * 1.13, top - 0.90, r - 0.12),
                    0.044,
                    0.212,
                )
            for sign in [-1, 1]:
                p.box(TEAL, (sign * 0.92, top - 0.27, r), (0.25, 0.41, 0.32))
                p.box(GOLD, (sign * 0.92, top - 0.46, r), (0.29, 0.05, 0.36))
        p.box(PAINT, (0, top + 0.17, r), (4.7 * radius, 0.32, 2.35 * radius))
        g.attach("timber", group + "_column", p, count, pi / count)
    # Two concentric upper drums supporting the overhanging tiles.
    for tier, (r, b, t) in enumerate([(10.15, 16.71, 17.79), (7.67, 22.22, 23.18)]):
        p = Part()
        for j in range(24):
            a = j * TAU / 24
            p.box(TEAL, xyz(a, r + 0.15, (b + t) / 2), (0.178, t - b + 0.08, 0.19), a)
            p.box(GOLD, xyz(a, r + 0.255, (b + t) / 2), (0.036, t - b, 0.028), a)
        p.band(PAINT, r + 0.048, b, t, 240, repeat=18)
        g.attach("brackets", "drum_" + str(tier + 1), p)


def tablet(g):
    p = Part()
    # Below the outer ends of the top rafters, clear of both tiled roofs.
    z = 11.18
    y = 22.68
    p.box("Rosewood", (0, y, z - 0.14), (1.90, 3.52, 0.30))
    p.box("Qinian Dian", (0, y, z + 0.04), (1.82, 3.46, 0.091))
    for side in [-1, 1]:
        p.box(GOLD, (side * 0.92, y, z + 0.04), (0.052, 3.53, 0.14))
        p.box(GOLD, (0, y + side * 1.74, z + 0.04), (1.89, 0.056, 0.14))
        for h in [-1.59, -1.14, -0.72, -0.26, 0.19, 0.65, 1.07, 1.53]:
            p.box(
                "Ochre gold", (side * 0.96, y + h, z), (0.104, 0.29, 0.128), side * 0.27
            )
        for h in [22.86, 24.20]:
            p.beam(
                "Rosewood", (side * 0.7, h, z - 0.08), (side * 0.7, h, 7.57), 0.14, 0.15
            )
    g.attach("facade", "south_inscription", p)


def hall_floor(p):
    """Bake contact shading around the post bases and offering dais."""
    r = np.array(
        [
            0.001,
            1.13,
            2.18,
            2.9,
            3.42,
            3.71,
            4.1,
            4.33,
            4.75,
            4.98,
            5.31,
            5.94,
            6.6,
            7.32,
            7.76,
            8.22,
            8.68,
            8.95,
            9.31,
            10.74,
            11.22,
            11.66,
            11.9,
        ]
    )[:, None]
    a = np.linspace(0, TAU, 289)
    x, z = r * np.sin(a), r * np.cos(a)
    feet = []
    for count, radius, size in [(4, 4.33, 0.83), (12, 8.22, 0.57), (12, 12.04, 0.52)]:
        for i in range(count):
            phi = (i + 0.5) * TAU / count
            feet.append(np.hypot(x - radius * sin(phi), z - radius * cos(phi)) - size)
    feet.append(np.maximum(abs(x) - 2.8, abs(z + 5.75) - 1.8))
    clearance = np.maximum(0.0, np.min(feet, axis=0))
    shade = (0.28 + 0.65 * (1.0 - np.exp(-clearance * 3.7))) * np.clip(
        (12.42 - r) * 0.77, 0.3, 1.0
    )
    pos = np.stack((x, np.full_like(x, FLOOR + 0.012), z), axis=-1)
    p.grid(
        "Flagstone", pos[::-1], pos[::-1][:, :, [0, 2]] / 4, ao=shade[::-1], wrap=True
    )
    p.mould("Ochre gold", 2.17, FLOOR + 0.02, 0.022)
    p.disk("Stone shade", 2.15, FLOOR + 0.022, inner=1.13)
    p.mould("Ochre gold", 1.13, FLOOR + 0.031, 0.022)
    p.disk(STONE, 1.12, FLOOR + 0.025)


def interior(g):
    p = Part()
    # Overhead rings step up from a low peripheral ambulatory into the
    # central lantern. The textured faces point down toward the visitor.
    for i, (r0, r1, base, height, count) in enumerate(
        [
            (8.29, 12.07, 11.77, 1.42, 48),
            (4.48, 8.28, 17.09, 2.1, 36),
            (3.5, 4.49, 23.55, 0.96, 24),
            (2.68, 3.5, 24.51, 0.78, 24),
            (1.96, 2.68, 25.29, 0.65, 24),
        ]
    ):
        rings = [2, 4, 1, 1, 1][i]
        for row in range(rings):
            a, b = row / rings, (row + 1) / rings
            r = r0 + (r1 - r0) * a
            y = base + height * (1 - a)
            p.turn(
                MEDAL,
                [(r, y), (r0 + (r1 - r0) * b, base + height * (1 - b))],
                count * 6,
                repeat=count,
                ao=[0.47, 0.78],
            )
            p.mould(GOLD, r, y - 0.027, 0.05, 144)
        for j in range(count):
            a = j * TAU / count
            p.beam(
                TEAL,
                xyz(a, r0, base + height - 0.05),
                xyz(a, r1, base - 0.05),
                0.119,
                0.109,
            )
        p.mould("Ochre gold", r1, base - 0.06, 0.072, 144)
    for r, low, high in [(8.29, 13.19, 17.09), (4.48, 19.19, 23.55)]:
        p.band(PAINT, r, low, low + 0.71, 192, repeat=16)
        p.band(
            "Lacquer lattice",
            r,
            low + 0.71,
            high - 0.78,
            288,
            repeat=48 if r > 6 else 24,
            ao=[0.38, 0.61],
        )
        p.band(PAINT, r, high - 0.78, high, 192, repeat=16)
        for j in range(24):
            a = (j + 0.5) * TAU / 24
            p.box(
                TEAL, xyz(a, r - 0.036, (low + high) / 2), (0.148, high - low, 0.124), a
            )
            p.box(
                "Ochre gold",
                xyz(a, r - 0.106, (low + high) / 2),
                (0.038, high - low, 0.025),
                a,
            )
            for side in [-1, 1]:
                p.beam(
                    PAINT,
                    xyz(a, r - 0.09, high - 0.22),
                    xyz(a + 0.15 * side, r - 0.09, high - 0.75),
                    0.24,
                    0.17,
                )
        for h in [low + 0.70, high - 0.75]:
            p.mould(GOLD, r, h, 0.042, 144)
    # A polar disk with Cartesian UVs makes the central roundel legible
    # from the floor without a singularity in the dragon motif.
    a = np.linspace(0, TAU, 128)
    r = np.array([0.001, 2.02])[:, None]
    crown = np.stack(np.broadcast_arrays(r * np.sin(a), 25.94, r * np.cos(a)), axis=-1)
    p.grid(MEDAL, crown, uv=0.5 + crown[:, :, [0, 2]] / 4.04)
    p.mould(GOLD, 1.99, 25.88, 0.083, 160)
    p.turn(
        GOLD,
        [(0.065, 25.37), (0.166, 25.55), (0.17, 25.69), (0.10, 25.81), (0.28, 25.94)],
        32,
    )
    for a in np.arange(4) * pi / 2:
        for y in [18.98, 23.32]:
            p.box(PAINT, xyz(a, 3.06, y), (6.12, 0.59, 0.58), a, repeat=(2, 1))
            p.box(PAINT, xyz(a, 3.06, y - 0.32), (6.12, 0.065, 0.61), a, repeat=(3, 1))
            for sign in [-1, 1]:
                p.box(
                    "Ochre gold",
                    xyz(a, 3.06 + sign * 0.297, y - 0.36),
                    (6.12, 0.044, 0.045),
                    a,
                )
    g.attach("ceiling", "painted_caisson", p)

    p = Part()
    hall_floor(p)
    # A schematic offering dais and ceremonial objects, based on the hall
    # rather than representing a documented arrangement for a specific rite.
    for i in range(3):
        p.box(
            STONE,
            (0, FLOOR + 0.09 + i * 0.177, -5.75),
            (5.6 - i * 0.36, 0.18, 3.6 - i * 0.36),
            ao=0.47 + 0.16 * i,
        )
        p.box(
            "Chalk",
            (0, FLOOR + 0.16 + i * 0.177, -3.94 - i * 0.18),
            (5.65 - i * 0.36, 0.044, 0.09),
        )
    p.box("Rosewood", (0, 7.45, -6.55), (3.27, 2.17, 0.26))
    p.box("Dragon well silk", (0, 7.47, -6.39), (3.11, 1.97, 0.076), repeat=(3, 1))
    p.box("Ochre gold", (0, 7.71, -6.29), (0.62, 1.82, 0.15))
    p.box("Rosewood", (0, 7.71, -6.21), (0.51, 1.74, 0.052))
    p.box(MEDAL, (0, 8.71, -6.5), (1.17, 1.16, 0.18))
    for side in [-1, 1]:
        p.box(GOLD, (side * 1.58, 7.47, -6.27), (0.078, 2.18, 0.095))
        p.box(PAINT, (side * 1.88, 7.37, -6.16), (0.54, 1.86, 0.088), -side * 0.74)
        for k in range(4):
            p.box(
                GOLD,
                (side * (0.52 + k * 0.27), 8.59, -6.32),
                (0.058, 0.32 - k * 0.052, 0.082),
            )
    for x, z, w in [(0, -4.91, 3.44), (-5.52, -2.24, 1.94), (5.52, -2.24, 1.94)]:
        h = 6.42 if x == 0 else FLOOR
        for side in [-1, 1]:
            for depth in [-0.28, 0.28]:
                p.box(
                    "Oxide",
                    (x + side * (w / 2 - 0.13), h + 0.45, z + depth),
                    (0.119, 0.9, 0.119),
                )
        p.box(RED, (x, h + 0.93, z), (w, 0.15, 0.82))
        p.box("Ochre gold", (x, h + 0.8, z), (w - 0.25, 0.1, 0.73))
        p.box(PAINT, (x, h + 0.68, z + 0.3), (w - 0.32, 0.21, 0.1), repeat=(3, 1))
        for side in [-1, 1]:
            p.box("Rosewood", (x + side * w * 0.5, h + 1.025, z), (0.093, 0.19, 0.83))
        p.turn(
            "Patina",
            [(0.15, 1), (0.15, 1.07), (0.26, 1.22), (0.22, 1.32), (0.25, 1.36)],
            28,
            (x, h, z),
        )
        for side in [-1, 1]:
            center = (x + side * w * 0.32, h, z)
            p.turn(
                GOLD,
                [
                    (0.15, 1),
                    (0.14, 1.04),
                    (0.046, 1.12),
                    (0.042, 1.49),
                    (0.15, 1.52),
                    (0.16, 1.56),
                ],
                28,
                center,
            )
            p.band(RED, 0.05, 1.555, 1.79, 18, center=center)
    g.attach("interior", "offering_dais", p)


def build():
    notes = {
        "landmarkId": "temple-of-heaven",
        "revision": "T01",
        "unit": "metre",
        "location": "Beijing",
        "scope": "Hall of Prayer for Good Harvests and Qigu altar. Interpretive reconstruction.",
        "height": TOP,
        "terraceHeight": DECK,
        "terraceDiameters": [r * 2 for r, y in TERRACES],
        "columns": [4, 12, 12],
        "south": "+Z",
        "reference": "https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html",
    }
    g = GLB(notes)
    materials(g)
    terraces(g)
    screen(g)
    timber(g)
    for i in range(3):
        cornice(g, i)
        roof(g, i)
    finial(g)
    tablet(g)
    interior(g)
    target = ROOT / "temple_of_heaven.glb"
    g.save(target)
    files = [target, ROOT / "generate.py", ROOT / "paint.py", ROOT / "mesh.py"]
    manifest = {
        "model": notes,
        "sha256": {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files},
    }
    (ROOT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    build()
