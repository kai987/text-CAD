"""Shared T01 geometry in metres, from the surrounding court datum."""

from math import cos, pi, sin, tau

import numpy as np

SECTOR = tau / 12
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

PEARL = [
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
]

POSTS = [
    ("eave", 12, 12.04, FLOOR, 11.92, 0.378),
    ("gold", 12, 8.22, FLOOR, 17.75, 0.415),
    ("dragon_well", 4, 4.33, FLOOR, FLOOR + 19.2, 0.60),
]

COFFERS = [
    (8.29, 12.07, 11.77, 1.42, 48),
    (4.48, 8.28, 17.09, 2.1, 36),
    (3.5, 4.49, 23.55, 0.96, 24),
    (2.68, 3.5, 24.51, 0.78, 24),
    (1.96, 2.68, 25.29, 0.65, 24),
]

TABLES = [(0, -4.91, 3.44), (-5.52, -2.24, 1.94), (5.52, -2.24, 1.94)]

# Azimuth is positive towards the east from the south entrance.
STAIR_TREAD = 0.405
RISERS = 9
STAIR_WIDTH = 8.36
RAIL_GAP = 4.24
STYLOBATE = [(13.54, 5.38), (13.23, 5.53), (12.92, 5.71), (12.61, FLOOR)]
SCREEN = 11.87
DAIS = (5.75, 5.60, 3.6)


def roof_curve(i, t):
    return 0.47 * t + 0.53 * t ** (2.12 if i == 2 else 1.96)


def rail_angles(r):
    radius = r - 0.35
    start = np.arcsin(RAIL_GAP / radius)
    count = round((pi / 2 - 2 * start) * radius / 1.87)
    return np.linspace(start, pi / 2 - start, count + 1)


def post_centres(count, radius):
    """CAD +X east, +Y north. T01 uses +Z south and +Y up."""

    for j in range(count):
        a = (j + 0.5) * tau / count
        yield radius * sin(a), -radius * cos(a)


def profile(level, samples=24):
    """Undecorated tile bed. The GLB adds the raised rolls and overlaps."""
    eave, outer, inner, rise, _ = ROOFS[level]
    return [
        (
            outer - (outer - inner) * i / samples,
            eave + 0.291 + rise * roof_curve(level, i / samples),
        )
        for i in range(samples + 1)
    ]
