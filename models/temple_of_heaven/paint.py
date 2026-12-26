"""Original tileable paint, joinery, stone and inscription artwork for Qinian Hall."""

import os
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

GOLD = "#ffda78"
OCHRE = "#c88732"
INK = "#102e43"
JADE = "#00867b"
BLUE = "#10488a"
MINT = "#64d4b7"
CYAN = "#57bed6"
RED = "#a02e21"
IVORY = "#ffefc7"


def line(d, points, col, w):
    d.line(points, fill=col, width=max(1, round(w)), joint="curve")


def dot(d, x, y, r, col):
    d.ellipse((x - r, y - r, x + r, y + r), fill=col)


def wave(d, x, y, r, a, col, w=3):
    pts = []
    for t in np.linspace(0, 1, 64):
        phi = a + t * 2.7 * pi
        pts.append((x + r * (1 - t) * cos(phi), y + r * (1 - t) * sin(phi)))
    line(d, pts, col, w)


def flower(d, x, y, r, n=8):
    for radius, c in [(1, INK), (0.95, GOLD), (0.89, JADE), (0.83, BLUE)]:
        dot(d, x, y, r * radius, c)
    for i in range(n):
        a = i * 2 * pi / n

        def pt(t, u, a=a):
            return (x + r * t * cos(a + u), y + r * t * sin(a + u))

        poly = [pt(0.16, 0), pt(0.51, -2.35 / n), pt(0.79, 0), pt(0.51, 2.35 / n)]
        d.polygon(poly, fill=MINT if i % 2 else CYAN)
        line(d, poly + [poly[0]], GOLD, r * 0.026)
        line(d, [pt(0.23, 0), pt(0.66, 0)], INK, r * 0.023)
    dot(d, x, y, r * 0.23, GOLD)
    dot(d, x, y, r * 0.145, RED)
    dot(d, x, y, r * 0.065, IVORY)


def dragon(d, x, y, r):
    """Coiling gilt-scale motif with a whiskered head, antlers and pearl."""

    def pt(u, v):
        return (x + u * r, y + v * r)

    def curve(coords, c, w):
        line(d, [pt(a, b) for a, b in coords], c, r * w)

    for i in range(13):
        a = i * 2 * pi / 13
        wave(d, *pt(0.82 * cos(a), 0.82 * sin(a)), 0.16 * r, a, JADE, 0.04 * r)
    spine = []
    for t in np.linspace(0, 1, 125):
        a = t * 2.65 * pi + 0.55
        mag = 0.8 - t * 0.55
        spine.append((mag * cos(a), mag * sin(a)))
    for w, c in [(0.21, INK), (0.18, GOLD), (0.13, OCHRE), (0.07, "#bd531e")]:
        curve(spine, c, w)
    for i, (u, v) in enumerate(spine[:-10:2]):
        dot(d, *pt(u, v), r * 0.042, GOLD)
        dot(d, *pt(u, v), r * 0.022, IVORY if i % 2 else OCHRE)
    for sign in [-1, 1]:
        curve(
            [(0, 0), (0.27 * sign, -0.35), (0.49 * sign, -0.35), (0.57 * sign, -0.58)],
            GOLD,
            0.04,
        )
        curve([(0.38 * sign, -0.35), (0.4 * sign, -0.54)], GOLD, 0.035)
        for i in range(4):
            curve(
                [
                    (0.11 * sign, -0.14),
                    (0.45 * sign, (-0.33 + i * 0.12)),
                    (0.33 * sign, (-0.25 + i * 0.12)),
                ],
                OCHRE,
                0.05,
            )
        curve(
            [
                (0.1 * sign, 0.1),
                (0.35 * sign, 0.22),
                (0.6 * sign, 0.07),
                (0.51 * sign, -0.06),
            ],
            IVORY,
            0.015,
        )
    dot(d, *pt(0, -0.13), 0.23 * r, GOLD)
    for sign in [-1, 1]:
        dot(d, *pt(0.12 * sign, -0.105), r * 0.065, INK)
        dot(d, *pt(0.12 * sign, -0.115), r * 0.032, IVORY)
        curve([(0.03 * sign, -0.21), (0.24 * sign, -0.28)], RED, 0.036)
    d.rounded_rectangle(
        (*pt(-0.17, -0.03), *pt(0.17, 0.19)),
        radius=0.08 * r,
        fill=OCHRE,
        outline=GOLD,
        width=max(1, round(r * 0.025)),
    )
    curve([(-0.13, 0.085), (0, 0.125), (0.13, 0.085)], INK, 0.025)
    dot(d, *pt(0.15, 0.45), 0.103 * r, RED)
    dot(d, *pt(0.15, 0.45), 0.065 * r, GOLD)


def frieze():
    im = Image.new("RGB", (1536, 384), BLUE)
    d = ImageDraw.Draw(im)
    for pad, col in [
        (0, INK),
        (5, GOLD),
        (11, JADE),
        (24, MINT),
        (29, INK),
        (34, OCHRE),
        (40, BLUE),
    ]:
        d.rectangle((0, pad, 1535, 383 - pad), fill=col)
    for x in range(0, 1536, 48):
        for y in [18, 365]:
            line(
                d,
                [
                    (x, y + 4),
                    (x + 9, y - 4),
                    (x + 24, y - 4),
                    (x + 33, y + 4),
                    (x + 48, y + 4),
                ],
                GOLD,
                3,
            )
    for side in [-1, 1]:

        def path(points, col, w, side=side):
            line(d, [(768 + side * u, 192 + v) for u, v in points], col, w)

        for flip in [-1, 1]:
            border = [
                (74, flip * 146),
                (182, flip * 116),
                (244, flip * 67),
                (302, flip * 92),
                (358, flip * 53),
                (461, flip * 127),
                (554, flip * 141),
                (631, flip * 101),
                (746, flip * 142),
            ]
            for width, col in [(33, INK), (24, GOLD), (15, JADE), (5, MINT)]:
                path(border, col, width)
            for u in [171, 372, 506, 648]:
                wave(d, 768 + side * u, 192 + flip * 65, 36, flip * pi, CYAN, 5)
            path(
                [
                    (400, flip * 128),
                    (476, flip * 142),
                    (535, flip * 110),
                    (585, flip * 72),
                ],
                GOLD,
                4,
            )
        for u, r in [(256, 65), (570, 83)]:
            flower(d, 768 + side * u, 192, r)
        for u in [176, 339, 435, 478, 683, 728]:
            wave(d, 768 + side * u, 192, 33, side * pi, GOLD, 5)
    dot(d, 768, 192, 154, INK)
    dot(d, 768, 192, 147, GOLD)
    dot(d, 768, 192, 138, "#006960")
    dragon(d, 768, 192, 133)
    return im


def medallion():
    im = Image.new("RGB", (768, 768), INK)
    d = ImageDraw.Draw(im)
    for i in range(4):
        for j in range(4):
            flower(d, 96 + 192 * i, 96 + 192 * j, 90)
    for r, col in [
        (382, GOLD),
        (377, INK),
        (367, JADE),
        (355, GOLD),
        (344, BLUE),
        (247, INK),
        (236, OCHRE),
        (222, GOLD),
        (213, JADE),
        (193, INK),
    ]:
        dot(d, 384, 384, r, col)
    for i in range(24):
        a = pi * i / 12
        flower(d, 384 + 295 * cos(a), 384 + 295 * sin(a), 42, 6)
        wave(d, 384 + 268 * cos(a + 0.128), 384 + 268 * sin(a + 0.128), 17, a, GOLD)
    dragon(d, 384, 384, 188)
    return im


def sign():
    im = Image.new("RGB", (768, 1664), "#573719")
    d = ImageDraw.Draw(im)
    for pad, col in [
        (6, GOLD),
        (15, OCHRE),
        (32, "#743e12"),
        (104, GOLD),
        (112, INK),
        (124, GOLD),
        (136, "#052b60"),
    ]:
        d.rounded_rectangle((pad, pad, 767 - pad, 1663 - pad), radius=32, fill=col)
    for x in [68, 700]:
        for y in range(70, 1610, 96):
            wave(d, x, y, 38, 1, GOLD, 7)
            wave(d, x, y + 40, 25, 4, OCHRE, 4)
    for y in [67, 1597]:
        for x in range(95, 730, 75):
            flower(d, x, y, 35)
    for y in [70, 455, 830, 1209, 1590]:
        for x in [66, 702]:
            dot(d, x, y, 51, INK)
            dragon(d, x, y, 46)
    candidates = [
        os.getenv("QINIAN_FONT", ""),
        Path.home() / "Library/Fonts/STKAITI.TTF",
        "/System/Library/Fonts/Supplemental/Songti.ttc",
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    ]
    fontfile = next((f for f in candidates if f and Path(f).is_file()), None)
    if not fontfile:
        raise RuntimeError("Set QINIAN_FONT to a font containing the characters 祈年殿")
    font = ImageFont.truetype(str(fontfile), 432)
    for c, y in zip("祈年殿", [380, 832, 1278]):
        l, t, r, b = font.getbbox(c)
        for dx, dy, color in [
            (7, 10, "#080f18"),
            (3, 5, OCHRE),
            (0, 0, IVORY),
            (-2, -2, GOLD),
        ]:
            d.text(
                (384 - (l + r) / 2 + dx, y - (t + b) / 2 + dy),
                c,
                font=font,
                fill=color,
                stroke_width=3,
                stroke_fill=color,
            )
    return im


def lattice():
    im = Image.new("RGB", (512, 1024), "#241d20")
    d = ImageDraw.Draw(im)
    for w, col in [(17, "#100e10"), (12, "#7b2119"), (4, "#c95833")]:
        for x in range(-1024, 1025, 128):
            for sign in [-1, 1]:
                line(d, [(x, 0), (x + sign * 1024, 1024)], col, w)
        for y in range(0, 1025, 128):
            line(d, [(0, y), (512, y)], col, w)
    for y in range(0, 1025, 64):
        for x in range(y % 128, 513, 128):
            d.polygon(
                [(x - 25, y), (x, y - 25), (x + 25, y), (x, y + 25)],
                fill=RED,
                outline=GOLD,
                width=3,
            )
            dot(d, x, y, 10, OCHRE)
            dot(d, x, y, 5, GOLD)
    return im


def normalmap(field, strength=1.0):
    dy, dx = np.gradient(field.astype(float))
    vec = np.stack([-dx * strength, dy * strength, np.ones_like(dx)], axis=-1)
    vec /= np.linalg.norm(vec, axis=-1, keepdims=True)
    return Image.fromarray(np.uint8((vec + 1) * 127.5))


def relief():
    field = Image.new("L", (768, 384), 18)
    d = ImageDraw.Draw(field)
    for pad, c in [(6, 165), (16, 70), (24, 130), (34, 40)]:
        d.rounded_rectangle((pad, pad, 767 - pad, 383 - pad), radius=20, fill=c)
    for i in range(6):
        x = 90 + i * 119
        wave(d, x, 103, 58, 0, 175, 13)
        wave(d, x, 283, 58, pi, 168, 13)
    for side in [-1, 1]:
        for x in range(66, 368, 64):
            wave(d, 384 + side * x, 192, 45, side, 194, 11)
    dot(d, 384, 192, 141, 182)
    dot(d, 384, 192, 127, 36)
    for i in range(12):
        a = i * pi / 6
        wave(d, 384 + 94 * cos(a), 192 + 94 * sin(a), 29, a, 191, 9)
    for r, c in [(66, 198), (55, 70), (40, 156), (28, 192)]:
        dot(d, 384, 192, r, c)
    a = np.asarray(field.filter(ImageFilter.GaussianBlur(4))).astype(float)
    b = np.asarray(field.filter(ImageFilter.GaussianBlur(12))).astype(float)
    v = 193 + (a - b) * 0.27 + np.gradient(a)[0] * 2.5 + a * 0.09
    im = Image.fromarray(np.uint8(np.clip(v[:, :, None] * [1.03, 1, 0.93], 0, 255)))
    return im, normalmap(a, 0.095)


def paving():
    rng = np.random.default_rng(772)
    n = 1024
    a = np.zeros((n, n))
    for k, weight in [(32, 5), (128, 3), (1024, 2)]:
        raw = Image.fromarray(rng.normal(0, 1, (k, k)).astype("f"))
        a += weight * np.asarray(raw.resize((n, n), Image.Resampling.BICUBIC))
    v, u = np.indices(a.shape)
    seams = np.minimum(v % 128, (u + (v // 128 % 2) * 64) % 128)
    grout = np.choose(np.minimum(seams, 4), [-83, -39, 15, 4, 0])
    a += rng.normal(0, 6, (8, 8))[v // 128, ((u + (v // 128 % 2) * 64) % n) // 128]
    rgb = (a + grout + 176)[:, :, None] * [1.018, 1, 0.975]
    field = a * 0.016 + np.minimum(seams, 3) * 0.47
    return Image.fromarray(np.uint8(np.clip(rgb, 0, 255))), normalmap(field)


def brocade():
    """Gold tendrils and lotus petals on the four central columns."""
    im = Image.new("RGB", (768, 960), "#992b19")
    d = ImageDraw.Draw(im)
    for i in range(-1, 5):
        for y in range(-240, 961, 240):
            x = 192 * i + (96 if y % 480 else 0)
            for sign in [-1, 1]:
                pts = [
                    (x + sign * (96 * t + 37 * sin(t * 2 * pi)), y + 240 * t)
                    for t in np.linspace(0, 1, 65)
                ]
                line(d, pts, "#772112", 11)
                line(d, pts, OCHRE, 7)
                line(d, pts, GOLD, 2)
                wave(
                    d,
                    x + 78 * sign,
                    y + 111,
                    35,
                    0.3 * pi,
                    OCHRE if sign < 0 else GOLD,
                    4,
                )
                for j in range(3):
                    z = y + 70 + j * 19
                    d.polygon(
                        [
                            (x + sign * 70, z),
                            (x + sign * 29, z - 27),
                            (x + sign * 43, z),
                        ],
                        fill=OCHRE,
                        outline=GOLD,
                    )
            for k in range(12):
                a = k * pi / 6

                def point(t, v=0, a=a, x=x, y=y):
                    return (x + cos(a + v) * t, y + sin(a + v) * t)

                poly = [point(6), point(35, 0.23), point(59), point(35, -0.23)]
                d.polygon(poly, fill="#b95c24", outline=GOLD, width=2)
                line(d, [point(13), point(46)], GOLD, 3)
            dot(d, x, y, 22, OCHRE)
            dot(d, x, y, 17, "#82320d")
            dot(d, x, y, 11, GOLD)
    return im


def materials(g):
    for name, color, rough, metal in [
        ("Azure glaze", "21477e", 0.26, 0.13),
        ("Ridge blue", "2b598d", 0.24, 0.12),
        ("Ink blue", "092444", 0.4, 0),
        ("Gilt bronze", "f6bb44", 0.31, 0.65),
        ("Ochre gold", "d58d2c", 0.44, 0.26),
        ("Lacquer", "b72c1a", 0.45, 0.05),
        ("Oxide", "7f1e13", 0.54, 0),
        ("Rosewood", "4b211a", 0.47, 0.02),
        ("Indigo", "10557b", 0.52, 0),
        ("Malachite", "098275", 0.5, 0),
        ("Turquoise", "32aaac", 0.47, 0),
        ("Chalk", "f6ebd3", 0.6, 0),
        ("Marble", "e6e1d6", 0.78, 0),
        ("Stone shade", "bab5a9", 0.78, 0),
        ("Basalt", "636060", 0.74, 0),
        ("Patina", "40554c", 0.5, 0.45),
    ]:
        g.material(name, color, rough, metal)
    g.material("Cloud scroll", image=frieze())
    g.material("Dragon roundel", image=medallion())
    g.material("Lacquer lattice", image=lattice())
    g.material("Dragon well silk", image=brocade())
    g.material("Qinian Dian", image=sign())
    colour, bump = paving()
    g.material("Flagstone", image=colour, normal=bump, rough=0.88)
    colour, bump = relief()
    g.material("Carved stone", image=colour, normal=bump, rough=0.87)
