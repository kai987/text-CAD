"""Draw the T01 hall and terrace plans, south elevation and section A-A."""

from math import cos, pi, sin, sqrt, tau

from hall_geometry import (
    COFFERS,
    DAIS,
    DECK,
    FLOOR,
    PEARL,
    POSTS,
    RAIL_GAP,
    RISERS,
    ROOFS,
    SCREEN,
    SECTOR,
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
from reportlab.pdfgen.canvas import Canvas
from sheet import (
    BLUE,
    CREAM,
    GOLD,
    GREY,
    INK,
    LITE,
    PAPER,
    RED,
    ROOT,
    SLATE,
    TEAL,
    Sheet,
)

PDF = ROOT / "output/pdf/temple_of_heaven/qinian_hall.pdf"
MIST = "#E8F1F2"
LACQUER = "#BB4C38"
GLAZE = "#31658D"
BISQUE = "#E6DBC8"


def polar(a, r):
    return sin(a) * r, -cos(a) * r


def hall(pdf):
    p = Sheet(pdf, "hall", 1, "Hall floor plan", "祈年殿平面图", 125, (155, 138))
    p.north()
    for i, (r, _) in enumerate(STYLOBATE):
        p.circle((0, 0), r, "base", INK if not i else SLATE, 0.35 if not i else 0.17, CREAM)
    p.circle((0, 0), SCREEN, "screen", SLATE, 0.23, PAPER)
    for i in range(6):
        a = (i + 0.5) * SECTOR
        p.line([polar(a, -12.04), polar(a, 12.04)], "axis", LITE, 0.14, dash=True)
    for key, n, r, b, top, w in POSTS:
        p.circle((0, 0), r, "axis", LITE, 0.18, dash=True)
    for low, high in [(-13.65, -9.87), (-8.2, -5.1), (-3.79, -2.3), (2.3, 3.85), (7.7, 9.22), (9.97, 13.6)]:
        p.line([(0, low), (0, high)], "axis", LITE, 0.16, dash=True)
    p.line([(-14.6, 0), (14.6, 0)], "axis", TEAL, 0.26, dash=True)
    for x in (-14.7, 14.7):
        p.circle((x, 0), 0.46, "cut", TEAL, 0.36, PAPER)
        p.text((x, 0), "A", 3.4, colour=TEAL, bold=True)
        p.line([(x, -0.48), (x, -1.64)], "cut", TEAL, 0.37)
        p.line([(x, -0.48), (x - 0.23, -0.97), (x + 0.23, -0.97)], "cut", TEAL, 0.25, TEAL, True)
    # 12 bays of eight leaves each. Four swing clear of the south threshold.
    delta = SECTOR / 8
    for i in range(96):
        if i in (0, 1, 94, 95):
            continue
        pts = [polar((i + di) * delta, SCREEN + dr) for di, dr in [(0, -0.11), (0, 0.11), (1, 0.11), (1, -0.11)]]
        p.line(pts, "screen", RED, 0.23, "#F3CFC0", True)
    for sign in (-1, 1):
        x = sign * 1.57
        p.rect(x - 0.08, -11.88, x + 0.08, -10.26, "screen", RED, 0.38, LACQUER)
        p.line(
            [(x - sign * 1.5 * cos(a * pi / 48), -11.82 + 1.5 * sin(a * pi / 48)) for a in range(25)],
            "screen",
            SLATE,
            0.13,
            dash=True,
        )
    for key, n, r, _, _, w in POSTS:
        for x, y in post_centres(n, r):
            p.circle((x, y), w * 1.39, "base", SLATE, 0.18, GREY)
            p.circle((x, y), w, "post", INK, 0.33, RED if n == 4 else LACQUER)
            for u, v in [(1, 0), (0, 1)]:
                p.line(
                    [(x - w * u * 0.62, y - w * v * 0.62), (x + w * u * 0.62, y + w * v * 0.62)],
                    "axis",
                    PAPER,
                    0.15,
                )
    y, w, d = DAIS
    for i in range(3):
        p.rect(
            -w / 2 + i * 0.18,
            y - d / 2 + i * 0.18,
            w / 2 - i * 0.18,
            y + d / 2 - i * 0.18,
            "core",
            SLATE,
            0.22,
            CREAM,
        )
    p.rect(-1.64, 6.42, 1.64, 6.68, "core", RED, 0.22, RED)
    for x, z, w in TABLES:
        p.rect(x - w / 2, -z - 0.41, x + w / 2, -z + 0.41, "core", GOLD, 0.26, BISQUE)
        for dx in [-0.32, 0, 0.32]:
            p.circle((x + w * dx, -z), 0.14 if dx else 0.24, "core", INK, 0.18, CREAM)
    p.circle((0, 0), 2.17, "core", GOLD, 0.33, CREAM)
    p.circle((0, 0), 1.13, "core", GOLD, 0.18)
    p.text((0, 0.12), "祈年殿", 3.8, colour=INK)
    p.text((0, -0.48), "HALL", 2.45, colour=SLATE, bold=True)
    p.text((0, 9.60), "NORTH  /  北", 2.95, colour=SLATE, bold=True)
    p.text((0, -8.66), "SOUTH ENTRY", 3.1, colour=SLATE, bold=True)
    p.text((0, -9.31), "南门", 3.35, colour=RED)
    for k, pt, label in [
        (1, (3.06, 3.06), (222, 46)),
        (2, polar(5 * pi / 12, 8.22), (279, 97)),
        (3, polar(pi / 4, 12.04), (280, 217)),
        (4, (-1.72, 6.52), (57, 57)),
        (5, (-1.57, -11.15), (59, 228)),
    ]:
        p.leader(k, pt, label)
    p.dim((-13.54, 0), (13.54, 0), 14.81)
    p.dim((0, -12.04), (0, 12.04), 16.18)
    p.dim((-1.57, -11.88), (1.57, -11.88), -3.02)
    u = POSTS[-1][2] / sqrt(2)
    p.dim((-u, -u), (u, -u), -2.33)
    p.legend(
        [
            ("龙井柱   /   Central columns", "4 posts     Ø 1200     Height 19200"),
            ("金柱   /   Inner ring", "12 posts     Axis radius 8220"),
            ("檐柱   /   Outer ring", "12 posts     Axis radius 12040"),
            ("供台   /   Offering dais", "Three steps facing the south portal"),
            ("南门   /   South entrance", "Jamb centrelines 3140 apart"),
        ],
        "Floor +5.880 m. See Q–04 for section A–A.",
    )
    return p


def terraces(pdf):
    p = Sheet(pdf, "terraces", 2, "Terrace plan", "祈谷坛总平面图", 500, (155, 138))
    p.north()
    for k, (r, z) in enumerate(TERRACES):
        p.circle((0, 0), r, "base", INK, 0.38, [GREY, "#F2EEE6", CREAM][k])
        for j in range(4):
            a0 = j * pi / 2
            a = rail_angles(r)
            for rr in (r - 0.45, r - 0.25):
                p.line([polar(a0 + t, rr) for t in a], "rail", SLATE, 0.15)
            for theta in a:
                p.circle(polar(a0 + theta, r - 0.35), 0.26, "rail", INK, 0.15, PAPER)

            def pt(x, y, theta=a0):
                return x * cos(theta) + y * sin(theta), x * sin(theta) - y * cos(theta)

            half = STAIR_WIDTH / 2
            run = STAIR_TREAD * RISERS
            p.line(
                [pt(x, y) for x, y in [(-half, r - 0.7), (half, r - 0.7), (half, r + run), (-half, r + run)]],
                "steps",
                SLATE,
                0.22,
                PAPER,
                True,
            )
            for step in range(RISERS):
                y = r + step * STAIR_TREAD
                p.line([pt(-half, y), pt(half, y)], "steps", SLATE, 0.13)
            if j % 2 == 0:
                p.line(
                    [pt(x, y) for x, y in [(-1.35, r), (1.35, r), (1.35, r + run), (-1.35, r + run)]],
                    "steps",
                    GOLD,
                    0.19,
                    BISQUE,
                    True,
                )
            for sign in (-1, 1):
                p.line([pt(sign * RAIL_GAP, r - 0.62), pt(sign * RAIL_GAP, r + run)], "rail", INK, 0.33)
                for i in range(4):
                    p.circle(pt(sign * RAIL_GAP, r + 3 * i * STAIR_TREAD), 0.21, "rail", INK, 0.15)
    p.line([(-32, 0), (32, 0)], "axis", LITE, 0.16, dash=True)
    for a, b in [(-32, -28.4), (-25.6, 23.6), (26.4, 32)]:
        p.line([(0, a), (0, b)], "axis", LITE, 0.16, dash=True)
    for r, fill in [(ROOFS[0][1], MIST), (ROOFS[1][1], "#D0E3EB"), (ROOFS[2][1], "#9BBECC")]:
        p.circle((0, 0), r, "roof", BLUE, 0.37, fill)
    for i in range(96):
        a = tau * i / 96
        p.line([polar(a, 1.12), polar(a, 16)], "roof", BLUE, 0.11)
    p.circle((0, 0), 1.39, "roof", GOLD, 0.28, GOLD)
    for k, pt, label in [
        (1, polar(2.28, 45.15), (261, 55)),
        (2, polar(1.8, 39.65), (269, 106)),
        (3, polar(1.03, 34.10), (267, 193)),
        (4, polar(-2.28, 13.91), (60, 65)),
        (5, (0, -42), (62, 232)),
    ]:
        p.leader(k, pt, label)
    p.dim((-45.15, 0), (45.15, 0), 56)
    p.dim((0, -39.65), (0, 39.65), 61.5)
    p.dim((-34.10, 0), (34.10, 0), -56)
    p.text((0, -27), "SOUTH    /    南", 3.4, colour=INK, bold=True)
    p.text((0, 25), "NORTH    /    北", 3.4, colour=INK, bold=True)
    p.legend(
        [
            ("下层   /   Lower terrace", "Ø 90300     Level +1.700 m"),
            ("中层   /   Middle terrace", "Ø 79300     Level +3.420 m"),
            ("上层   /   Upper terrace", "Ø 68200     Level +5.200 m"),
            ("殿顶   /   Roof projection", "Three concentric eaves and finial"),
            ("御路   /   Central ramp", "North and south stair axes"),
        ],
        "Diameters exclude stairs and mouldings.",
    )
    return p


def roof(p, i, cut):
    e, r, _, _, pitches = ROOFS[i]
    prof = profile(i, 32)
    if cut:
        for s in [-1, 1]:
            rim = [(s * x, y) for x, y in prof]
            p.line(rim + [(x, y - 0.20) for x, y in reversed(rim)], "cut", BLUE, 0.39, GLAZE, True)
            for k in range(0, len(rim), 2):
                x, y = rim[k]
                p.line([(x, y), (x, y + 0.087)], "roof", GOLD, 0.22)
        return
    # Project the front semicircle of tile rolls. Curves follow the same rise
    # as the surface of revolution in the 3D model.
    outline = [(-x, y) for x, y in prof] + list(reversed(prof)) + [(r, e), (-r, e)]
    p.line(outline, "roof", INK, 0.33, GLAZE, True)
    for j in range(-pitches // 4 + 1, pitches // 4):
        a = tau * j / pitches
        p.line([(x * sin(a), y) for x, y in prof[::2]], "roof", INK if j % 2 else "#B3D3DB", 0.11)
    for h in [0, 0.22]:
        p.line([(-r, e + h), (r, e + h)], "roof", BLUE, 0.36)
    for j in range(-pitches // 4 + 1, pitches // 4):
        p.circle((r * sin(tau * j / pitches), e + 0.115), 0.068, "roof", BLUE, 0.12, GREY)


def levels(p, cut):
    # Aligned coordinates appear in the native file, not just the sheet.
    for level, limit in [(0, 19.1), (DECK, 19.1), *((e, r) for e, r, *_ in ROOFS), (TOP, 0)]:
        p.line([(limit + 0.1, level), (23.6, level)], "axis", LITE, 0.15, dash=True)
        p.line([(21.6, level), (21.3, level + 0.56), (21.9, level + 0.56)], "dim", TEAL, 0.23, TEAL, True)
        p.text((21.45, level + 1.13), f"+{level:.3f}", 3.08, colour=TEAL, bold=True)
    p.dim((23.9, 0), (23.9, DECK), -1.15)
    p.dim((23.9, DECK), (23.9, TOP), -1.15)
    p.dim((23.9, 0), (23.9, TOP), -2.92)
    lower, radius, *_ = ROOFS[0]
    p.dim((-radius, lower), (radius, lower), 41 - lower)
    if cut:
        p.dim((12.01, FLOOR), (12.01, 11.92), -2.36)


def eaves(p, i, cut):
    e, r, *_ = ROOFS[i]
    lo = [10.97, 16.86, 22.29][i]
    x = [12.04, 10.15, 7.67][i]
    if not cut:
        p.rect(-x, lo, x, e, "bracket", INK, 0.26, TEAL)
        p.rect(-x, lo + 0.09, x, lo + 0.79, "bracket", GOLD, 0.22, BLUE)
        for k in range(-14, 14):
            m = x * sin((k + 0.5) * pi / 28)
            p.line(
                [(m - 0.29, lo + 0.435), (m, lo + 0.20), (m + 0.29, lo + 0.435), (m, lo + 0.66)],
                "detail",
                "#E3C582",
                0.13,
                closed=True,
            )
        p.rect(-r + 0.51, e - 0.57, r - 0.51, e, "bracket", INK, 0.17, TEAL)
        for k in range(-20, 21):
            dx = sin(pi * k / 42)
            p.line([(dx * (x + 0.11), lo + 0.81), (dx * (r - 0.43), e - 0.52)], "bracket", INK, 0.24)
            p.line([(dx * (r - 0.44), e - 0.55), (dx * (r - 0.04), e - 0.04)], "detail", "#BAD8CE", 0.22)
    for s in (-1, 1):
        p.line(
            [
                (s * (x - 0.21), lo),
                (s * x, lo),
                (s * x, lo + 0.83),
                (s * (r - 0.56), e - 0.6),
                (s * r, e - 0.19),
                (s * r, e + 0.1),
                (s * (x - 0.21), e - 1.02),
            ],
            "cut" if cut else "bracket",
            INK,
            0.26,
            TEAL,
            True,
        )
        for j in range(3):
            y = lo + 0.82 + j * 0.245
            p.rect(s * (x - 0.1), y, s * (x + 0.36 + j * 0.51), y + 0.18, "bracket", INK, 0.18, "#65A3A1")
    if cut:
        for sign in [-1, 1]:
            p.rect(sign * (r - 0.18), e - 0.14, sign * r, e + 0.1, "cut", GOLD, 0.21, GOLD)
    else:
        p.rect(-r, e - 0.16, r, e, "roof", INK, 0.22, GOLD)


def front(p):
    p.rect(-SCREEN, FLOOR, SCREEN, 11.08, "screen", RED, 0.25, LACQUER)
    for i in range(-24, 24):
        a, b = (SCREEN * sin(j * tau / 96) for j in [i, i + 1])
        if b - a < 0.12:
            continue
        p.rect(a, 7.58, b, 10.56, "screen", INK, 0.18, "#73352E")
        p.rect(a + 0.04, 6.19, b - 0.04, 7.38, "screen", RED, 0.14, "#C76142")
        if b - a > 0.39:
            for k in range(6):
                y = 7.58 + k * 0.49
                p.line(
                    [(a, y + 0.245), ((a + b) / 2, y + 0.49), (b, y + 0.245), ((a + b) / 2, y)],
                    "detail",
                    "#CBA377",
                    0.1,
                    closed=True,
                )
    for h in [6.03, 7.49, 10.65]:
        p.rect(-SCREEN, h, SCREEN, h + 0.105, "screen", GOLD, 0.15, BISQUE)
    p.rect(-1.57, FLOOR, 1.57, 10.64, "screen", RED, 0.42, "#34353A")
    p.rect(-1.04, 6.2, 1.04, 7.46, "core", GOLD, 0.19, RED)
    p.rect(-1.57, 10.64, 1.57, 10.98, "screen", INK, 0.15, BLUE)
    for x, y in post_centres(12, 12.04):
        if y > 0:
            continue
        p.rect(x - 0.37, FLOOR, x + 0.37, 11.2, "post", RED, 0.33, RED)
        p.rect(x - 0.46, FLOOR, x + 0.46, FLOOR + 0.36, "base", SLATE, 0.18, GREY)
    for i in reversed(range(3)):
        roof(p, i, False)
        eaves(p, i, False)
    p.rect(-0.96, 20.92, 0.96, 24.44, "screen", GOLD, 0.52, INK)
    for i, c in enumerate("祈年殿"):
        p.text((0, 23.76 - i * 1.075), c, 4.33, colour="#FFE39E", bold=True)


def section(p):
    # East-west cut at Y=0. Project the columns north of the cut at their
    # exact abscissae. Paired line weights distinguish cut from projection.
    for i in reversed(range(3)):
        roof(p, i, True)
        eaves(p, i, True)
    for r0, r1, z, h, _ in COFFERS:
        for s in (-1, 1):
            p.line(
                [(s * r0, z + h), (s * r1, z), (s * r1, z + 0.19), (s * r0, z + h + 0.19)],
                "ceiling",
                TEAL,
                0.32,
                TEAL,
                True,
            )
    for r, z, h in [(8.29, 13.19, 17.09), (4.48, 19.19, 23.55)]:
        for s in (-1, 1):
            p.rect(s * r, z, s * (r + 0.17), h, "ceiling", TEAL, 0.27, TEAL)
            for i in range(1, 9):
                p.line(
                    [(s * (r - 0.09), z + i * (h - z) / 9), (s * (r + 0.23), z + i * (h - z) / 9)],
                    "detail",
                    GOLD,
                    0.14,
                )
    p.rect(-1.96, 25.94, 1.96, 26.12, "ceiling", TEAL, 0.24, TEAL)
    p.line([(-0.26, 25.95), (0, 25.39), (0.26, 25.95)], "ceiling", GOLD, 0.24, GOLD, True)
    for s in [-1, 1]:
        p.rect(s * 11.76, FLOOR, s * 11.98, 11.2, "cut", INK, 0.39, INK)
    for z in [18.98, 23.32]:
        p.rect(-3.06, z - 0.31, 3.06, z + 0.29, "bracket", INK, 0.23, TEAL)
        p.line([(-3.06, z - 0.18), (3.06, z - 0.18)], "bracket", GOLD, 0.19)
    for key, count, r, lo, hi, w in POSTS:
        for x, y in post_centres(count, r):
            if y < 0:
                continue
            p.rect(x - w, lo + 0.4, x + w, hi, "post", RED, 0.23, LACQUER if count == 4 else "#EDC2AB")
            p.rect(x - 1.39 * w, lo, x + 1.39 * w, lo + 0.4, "base", INK, 0.18, GREY)
            for h in [hi - 0.58, hi - 0.78]:
                p.line([(x - w, h), (x + w, h)], "detail", GOLD, 0.18)
            p.rect(x - w * 1.4, hi - 0.15, x + w * 1.4, hi + 0.12, "bracket", INK, 0.16, TEAL)
    for i in range(3):
        p.rect(
            -2.8 + 0.18 * i, FLOOR + 0.177 * i, 2.8 - 0.18 * i, FLOOR + 0.177 * (i + 1), "core", SLATE, 0.14, GREY
        )
    p.rect(-1.65, 6.42, 1.65, 8.57, "core", GOLD, 0.27, BISQUE)
    p.rect(-0.41, 6.42, 0.41, 8.61, "core", RED, 0.23, RED)
    for x, _, w in TABLES:
        z = 6.42 if x == 0 else FLOOR
        p.rect(x - w / 2, z + 0.83, x + w / 2, z + 1, "core", RED, 0.24, RED)
        for s in [-1, 1]:
            p.rect(x + s * (w / 2 - 0.16), z, x + s * (w / 2 - 0.05), z + 0.83, "core", RED, 0.16, LACQUER)
    p.dim((3.66, FLOOR), (3.66, FLOOR + 19.2), -1.25)
    p.text((0, 14), "祈年殿", 4.2, colour=TEAL)
    p.text((0, 13.07), "HALL", 2.84, colour=SLATE, bold=True)


def vertical(pdf, cut):
    key = "section" if cut else "elevation"
    p = Sheet(
        pdf,
        key,
        4 if cut else 3,
        "Section A–A" if cut else "South elevation",
        "东西剖面图" if cut else "南立面图",
        200,
        (155, 233),
    )
    for lo, hi in [(0, 12.36), (14.65, 38.55)]:
        p.line([(0, lo), (0, hi)], "axis", LITE, 0.14, dash=True)
    p.line([(-22, 0), (22, 0)], "base", INK, 0.52)
    z = 0
    for i, (r, level) in enumerate(TERRACES):
        p.rect(-19.1, z, 19.1, level, "base", INK, 0.24, ["#D3DCDB", "#E2E9E6", "#EFF1EA"][i])
        for h in [z + 0.24, level - 0.26]:
            p.line([(-19.1, h), (19.1, h)], "base", SLATE, 0.13)
        if not cut:
            for k in range(1, RISERS):
                y = z + (level - z) * k / RISERS
                for s in [-1, 1]:
                    p.line([(s * 1.35, y), (s * 4.18, y)], "steps", SLATE, 0.1)
            for x in [-4.18, -1.35, 1.35, 4.18]:
                p.line([(x, z), (x, level)], "steps", INK, 0.24)
        else:
            for j in range(46):
                x = -18.9 + j * 0.8
                p.line([(x, z + 0.25), (x + 0.72, level - 0.25)], "cut", LITE, 0.12)
        z = level
    for s in [-1, 1]:
        x = s * 19.1
        p.line([(x, 0), (x, 2.19), (x - 0.42, 2.3), (x + 0.42, 2.75), (x, 2.91), (x, DECK)], "cut", INK, 0.31)
        if not cut:
            p.rect(s * 4.25, DECK, s * 19.1, DECK + 1.04, "rail", SLATE, 0.15, CREAM)
            for i in range(9):
                x = s * (4.25 + 1.85 * i)
                p.rect(x - 0.12, DECK, x + 0.12, DECK + 1.26, "rail", SLATE, 0.14, GREY)
                p.circle((x, DECK + 1.39), 0.17, "rail", SLATE, 0.14, GREY)
    for r, h in STYLOBATE:
        p.rect(-r, z, r, h, "base", SLATE, 0.16, GREY)
        z = h
    (section if cut else front)(p)
    p.line(
        [(-1.59, 33.47), (-1.43, 33.97), (-1.2, 34.24), (1.2, 34.24), (1.43, 33.97), (1.59, 33.47)],
        "roof",
        INK,
        0.23,
        GLAZE,
        True,
    )
    p.line([(-r, z) for r, z in PEARL] + list(reversed(PEARL)), "roof", GOLD, 0.32, "#E1AE50", True)
    levels(p, cut)
    if cut:
        items = [
            ((0, 25.94), (53, 68)),
            ((-3.06, 16.25), (34, 137)),
            ((-7.94, 11.55), (36, 167)),
            ((-11.63, 9.67), (39, 177)),
            ((0, 7.2), (33, 193)),
        ]
        rows = [
            ("藻井   /   Central caisson", "Underside +25.940 m"),
            ("龙井柱   /   Dragon-well posts", "4 central posts     Height 19200"),
            ("金柱   /   Inner posts", "12 posts     Top +17.750 m"),
            ("檐柱   /   Eave posts", "12 posts     Top +11.920 m"),
            ("供台   /   Offering dais", "North of the cut, seen in projection"),
        ]
    else:
        items = [
            ((-0.65, 35.7), (65, 47)),
            ((-8, 26.77), (46, 79)),
            ((-1, 22.65), (43, 109)),
            ((-12.19, 12.62), (37, 154)),
            ((-1.51, 8.9), (37, 182)),
        ]
        rows = [
            ("宝顶   /   Gilded finial", "Summit +36.800 m above court"),
            ("琉璃瓦   /   Blue glazed tiles", "Three curved roof surfaces"),
            ("匾额   /   Inscribed plaque", "Faces south over the entrance"),
            ("斗拱   /   Bracket clusters", "Interlocking arms beneath each eave"),
            ("南门   /   Main portal", "Central leaves shown open"),
        ]
    for i, (point, lab) in enumerate(items, 1):
        p.leader(i, point, lab)
    p.text(
        (0, -2.32),
        "SECTION A–A    /    LOOKING NORTH" if cut else "SOUTH    /    MAIN ENTRANCE",
        3.8,
        colour=SLATE,
        bold=True,
    )
    p.text((0, -4.12), "Terraces continue on both sides     •     Full extents on Q–02", 3.2, colour=SLATE)
    p.legend(rows, "Levels in metres from court datum +0.000.")
    return p


def build():
    PDF.parent.mkdir(exist_ok=True, parents=True)
    pdf = Canvas(str(PDF), pageCompression=1, invariant=1)
    pdf.setTitle("天坛祈年殿  |  Hall of Prayer for Good Harvests")
    pdf.setAuthor("text-CAD")
    files = [PDF]
    for fn in [hall, terraces, lambda c: vertical(c, False), lambda c: vertical(c, True)]:
        page = fn(pdf)
        files.extend(page.finish())
        print(page.key, page.dims)
    pdf.save()
    return files


if __name__ == "__main__":
    build()
