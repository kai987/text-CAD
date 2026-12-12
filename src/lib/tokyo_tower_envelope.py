"""Photo-guided Tokyo Tower facade and core refinements, in model GL millimetres.

These are external appearance studies. The continuous lift guides, stair route,
structural controls, historical floor plates and antenna diameters stay fixed.
"""

from math import isfinite, pi, sin, cos
from .tokyo_tower_detail import (
    ORANGE,
    STEEL,
    WHITE,
    _annular_strips,
    _beam,
    _box,
    _edge_panel,
    _octagon,
    _square,
    _upper_frame_levels,
)

OXIDE = "#A43222"
SHADOW = "#36424C"
ALUMINIUM = "#A9B6BE"


def _face(side, x, depth, height):
    """Front face and three quarter-turns around the original tower axis."""
    return (*((x, -depth), (depth, x), (-x, depth), (-depth, -x))[side], height)


def _panel(group, name, side, left, right, depth, z0, z1, thickness, color, role):
    a = _face(side, left, depth, z0)[:2]
    b = _face(side, right, depth, z0)[:2]
    return _edge_panel(group, name, a, b, z0, z1, thickness, color, role=role)


def _core(p, cfg, paint, parts):
    """A silver screened lift below H11, open braced frame and risers above."""
    bottom = p["detail"]["foot_town_roof_mm"]
    main, top = p["deck_specs"]
    radius = cfg["lift_screen_half_mm"]
    # Follow actual landing stations, including the short last panel at the soffit.
    levels = [bottom] + sorted(
        s["bounds"][5] for s in parts if s.get("role") == "stair_landing" and s["bounds"][5] < main["bottom_mm"]
    )
    levels.append(main["bottom_mm"])
    for side in range(4):

        def at(x, z):
            return _face(side, x, radius + 90, z)

        for index, (low, high) in enumerate(zip(levels, levels[1:])):
            key = f"{side}_{index:02d}"
            yield _panel(
                "core",
                "lift_screen_" + key,
                side,
                -radius + 60,
                radius - 60,
                radius,
                low,
                high,
                60,
                "#697F8D",
                "lift_screen",
            )
            yield _beam(
                "core", "lift_belt_" + key, at(-radius, high), at(radius, high), 92, ALUMINIUM, "lift_belt"
            )
            handed = 1 if (index + side) % 2 else -1
            yield _beam(
                "core",
                "lift_lattice_" + key,
                at(-radius * handed, low),
                at(radius * handed, high),
                83,
                ORANGE,
                "lift_lattice",
            )
        for rib in range(-3, 4):
            yield _beam(
                "core",
                f"lift_rib_{side}_{rib + 3}",
                _face(side, radius * rib / 4, radius + 26, bottom),
                _face(side, radius * rib / 4, radius + 26, main["bottom_mm"]),
                38,
                ALUMINIUM,
                "screen_rib",
            )
        yield _beam(
            "core",
            f"lift_corner_{side}",
            at(-radius - 90, bottom),
            at(-radius - 90, main["bottom_mm"]),
            155,
            ORANGE,
            "lift_corner",
        )

    # Tie the alternating landings back to vertical stringer supports. No posts
    # down the centre of the walking surface or across the stair doorway.
    xmin, ymin, _, xmax, ymax, _ = p["detail"]["external_stair_bounds_mm"]
    for index, y in enumerate((ymin, ymax)):
        for edge, x in enumerate((xmin, xmax)):
            yield _beam(
                "core",
                f"stair_outer_post_{index}_{edge}",
                (x, y, bottom),
                (x, y, main["level_mm"]),
                90,
                ORANGE,
                "stair_support",
            )
    for step in parts:
        if step.get("role") != "stair_landing":
            continue
        x0, y0, za, x1, y1, _ = step["bounds"]
        y = y0 if y0 < 0 else y1
        flight = step["flight"]
        yield _beam(
            "core",
            f"stair_landing_bearer_{flight}",
            (x0, y, za - 55),
            (x1, y, za - 55),
            95,
            ORANGE,
            "stair_support",
        )
        if y > 0:
            yield _beam(
                "core",
                f"stair_lift_link_{flight}",
                (radius, y, za - 55),
                (x0, y, za - 55),
                95,
                ORANGE,
                "stair_support",
            )

    # Deliberately keep the upper shaft permeable. The paint crosses each
    # frame station with the outer steel, rather than changing mid-brace.
    upper = [z for z in _upper_frame_levels() if main["top_mm"] <= z < top["bottom_mm"]]
    upper.append(top["bottom_mm"])
    for i, (low, high) in enumerate(zip(upper, upper[1:])):
        color = WHITE if low >= 217000 else paint((low + high) / 2)
        half = cfg["upper_cage_half_mm"]
        for side in range(4):
            a, b = _square(half)[side], _square(half)[(side + 1) % 4]
            key = f"{side}_{i:02d}"
            yield _beam("core", "riser_edge_" + key, (*a, low), (*a, high), 155, color, "riser_frame")
            yield _beam("core", "riser_belt_" + key, (*a, high), (*b, high), 115, color, "riser_frame")
            for n, (x, y) in enumerate(((a, b), (b, a))):
                yield _beam("core", f"riser_lace_{key}_{n}", (*x, low), (*y, high), 93, color, "riser_frame")
            yield _panel(
                "core", "riser_tray_" + key, side, -610, 610, half - 75, low, high, 120, color, "riser_tray"
            )


def _main_deck(p, cfg):
    """Recessed red machinery storey, galleries and roof plant at H11/H12."""
    deck = p["deck_specs"][0]
    roof = deck["top_mm"]
    high = p["detail"]["main_floor_levels_mm"][0] - 300  # underside of the H11 floor
    low = high - cfg["skirt_height_mm"]
    half = cfg["skirt_half_width_mm"]
    for side in range(4):
        yield _panel(
            "decks",
            f"main_skirt_{side}",
            side,
            -half + 80,
            half - 80,
            half,
            low,
            high,
            80,
            OXIDE,
            "equipment_enclosure",
        )
        # The lower gallery sits just inside the four leg assemblies.
        for j, z in enumerate((low + 180, low + 3200)):
            for tier, (offset, depth, thick, height, color) in enumerate(
                ((0, half + 720, 720, 160, OXIDE), (1050, half + 720, 65, 65, ORANGE))
            ):
                yield _panel(
                    "decks",
                    f"main_gallery_{side}_{j}_{tier}",
                    side,
                    -half,
                    half,
                    depth,
                    z + offset,
                    z + offset + height,
                    thick,
                    color,
                    "gallery",
                )
            for n in range(7):
                x = half * (n / 3 - 1)
                yield _beam(
                    "decks",
                    f"main_stanchion_{side}_{j}_{n}",
                    _face(side, x, half + 680, z + 160),
                    _face(side, x, half + 680, z + 1050),
                    43,
                    ORANGE,
                    "gallery_rail",
                )
        for n in range(5):
            x = half * (n / 2 - 1)
            yield _beam(
                "decks",
                f"main_skirt_rib_{side}_{n}",
                _face(side, x, half + 100, low),
                _face(side, x, half + 100, high),
                140,
                ORANGE,
                "skirt_frame",
            )
            if n < 4:
                a, b = (low + 3300, high) if n % 2 == 0 else (high, low + 3300)
                yield _beam(
                    "decks",
                    f"main_skirt_brace_{side}_{n}",
                    _face(side, x, half + 185, a),
                    _face(side, x + half / 2, half + 185, b),
                    116,
                    ORANGE,
                    "skirt_frame",
                )

        # White plant cabinets on a dark plinth with a recessed monitor behind.
        for j, (z0, z1, color) in enumerate(((0, 2400, WHITE), (2400, 3950, "#34576B"), (3950, 4180, SHADOW))):
            yield _panel(
                "decks",
                f"main_monitor_{side}_{j}",
                side,
                -6580,
                6580,
                6700,
                roof + z0,
                roof + z1,
                120,
                color,
                "roof_monitor",
            )
        for col in range(7):
            x = (col - 3) * 2100
            yield _beam(
                "decks",
                f"main_monitor_fin_{side}_{col}",
                _face(side, x, 6730, roof + 2400),
                _face(side, x, 6730, roof + 3950),
                48,
                WHITE,
                "monitor_fin",
            )
        yield _panel(
            "decks",
            f"main_plant_sill_{side}",
            side,
            -7450,
            7450,
            11900,
            roof,
            roof + 250,
            1550,
            OXIDE,
            "roof_plant",
        )
        for bay in range(5):
            x = (bay - 2) * 2940
            yield _panel(
                "decks",
                f"main_cabinet_{side}_{bay}",
                side,
                x - 1420,
                x + 1420,
                11750,
                roof + 250,
                roof + 2110,
                1320,
                WHITE,
                "roof_plant",
            )
            yield _panel(
                "decks",
                f"main_grille_{side}_{bay}",
                side,
                x - 990,
                x + 990,
                11790,
                roof + 1420,
                roof + 1720,
                40,
                STEEL,
                "plant_grille",
            )
        yield _panel(
            "decks",
            f"main_plant_rail_{side}",
            side,
            -7450,
            7450,
            11900,
            roof + 1000,
            roof + 1070,
            60,
            ORANGE,
            "gallery_rail",
        )
        for x in (-7400, 0, 7400):
            yield _beam(
                "decks",
                f"main_plant_post_{side}_{x + 7400}",
                _face(side, x, 11870, roof + 250),
                _face(side, x, 11870, roof + 1000),
                42,
                ORANGE,
                "gallery_rail",
            )

    # A third horizontal division splits each long pane, as on the close-up.
    appearance = p["detail"]["deck_appearance"]
    for level, (za, zb) in enumerate(
        (
            (deck["glass_bottom_mm"], deck["level_mm"] - 350),
            (deck["level_mm"] + 250, roof - appearance["main_roof_fascia_height_mm"] - 120),
        )
    ):
        half = p["detail"]["main_floor_half_widths_mm"][level]
        shape = _octagon(half + 50, appearance["main_chamfer_factor"])
        for i, (a, b) in enumerate(zip(shape, shape[1:] + shape[:1])):
            mid = (za + zb) / 2
            yield _edge_panel(
                "decks",
                f"main_centre_bar_{level}_{i}",
                a,
                b,
                mid - 32,
                mid + 32,
                85,
                WHITE,
                role="window_frame",
            )


def _crown(p, cfg):
    top = p["deck_specs"][1]
    appearance = p["detail"]["deck_appearance"]
    roof = top["top_mm"]
    radius = top["half_width_mm"] * appearance["top_roof_radius_factor"]
    # A shadow line below the bright white coping, with an unfilled centre.
    yield from _annular_strips(
        "decks",
        "top_shadow_rim",
        radius - 200,
        radius + 122,
        roof - 510,
        roof - 132,
        SHADOW,
        "shadow_rim",
        count=appearance["top_facets"],
    )
    high = p["detail"]["antenna_appearance"]["mx_panel_bottom_mm"]
    platform = appearance["top_service_platform_mm"]
    for side in range(4):
        for i, (z0, z1) in enumerate(((roof, platform), (platform, high))):
            r = cfg["head_frame_half_mm"]
            for n in (-1, 1):
                x = n * r
                yield _beam(
                    "decks",
                    f"top_head_post_{side}_{i}_{n + 1}",
                    _face(side, x / 2, r, z0),
                    _face(side, x / 2, r, z1),
                    90,
                    WHITE,
                    "head_frame",
                )
                yield _beam(
                    "decks",
                    f"top_head_web_{side}_{i}_{n + 1}",
                    _face(side, x, r, z0),
                    _face(side, -x, r, z1),
                    95,
                    WHITE,
                    "head_frame",
                )
            yield _panel(
                "decks", f"top_head_tie_{side}_{i}", side, -r, r, r + 80, z1 - 320, z1, 160, WHITE, "head_frame"
            )
            yield _panel(
                "decks",
                f"top_head_vent_{side}_{i}",
                side,
                -r / 2,
                r / 2,
                r - 100,
                z0 + 180,
                z1 - 320,
                100,
                STEEL,
                "head_vent",
            )
        for index in range(3):
            angle = (side * 3 + index) * pi / 6

            def polar(rad, z):
                return (rad * cos(angle), rad * sin(angle), z)

            yield _beam(
                "decks",
                f"top_radial_knee_{side}_{index}",
                polar(2700, roof),
                polar(6040, platform - 130),
                96,
                WHITE,
                "platform_knee",
            )


def _foot_town(p, cfg):
    base = p["detail"]["base_appearance"]
    hx, hy = base["foot_town_width_mm"] / 2, base["foot_town_depth_mm"] / 2
    roof = p["detail"]["foot_town_roof_mm"]
    awning = base["foot_town_canopy_width_mm"] / 2
    reach = base["foot_town_canopy_projection_mm"]
    screen = cfg["entrance_screen_half_mm"]
    # The white panel screen is a secondary skin in front of the bronze facade.
    yield _box(
        "base",
        "entry_screen",
        (-screen, -hy - 460, 4050, screen, -hy - 230, roof - 380),
        "#CCD3D3",
        "entry_screen",
    )
    for n in range(17):
        x = screen * (n / 8 - 1)
        yield _box(
            "base",
            f"entry_fin_{n}",
            (x - 40, -hy - 540, 4050, x + 40, -hy - 460, roof - 380),
            WHITE,
            "entry_trim",
        )
    for n in range(1, 8):
        z = 4050 + (roof - 4430) * n / 8
        yield _box(
            "base",
            f"entry_seam_{n}",
            (-screen, -hy - 495, z - 30, screen, -hy - 460, z + 30),
            WHITE,
            "entry_trim",
        )
    for side in (-1, 1):
        a, b = sorted([side * awning, side * (screen + 4700)])
        yield _box(
            "base", f"entry_wing_{side + 1}", (a, -hy - reach, 3800, b, -hy, 4050), WHITE, "entrance_canopy"
        )
        x = side * (screen + 4000)
        yield _box(
            "base",
            f"entry_column_{side + 1}",
            (x - 140, -hy - reach + 300, 0, x + 140, -hy - reach + 580, 3800),
            ALUMINIUM,
            "entrance_post",
        )
    yield _box(
        "base",
        "entry_lip",
        (-screen - 4700, -hy - reach - 85, 3760, screen + 4700, -hy - reach, 4090),
        WHITE,
        "entry_trim",
    )
    for side in range(4):
        half, depth = (hx, hy) if side % 2 == 0 else (hy, hx)
        yield _panel(
            "base",
            f"parapet_line_{side}",
            side,
            -half,
            half,
            depth + 98,
            roof - 3500,
            roof - 3380,
            98,
            ALUMINIUM,
            "wall_trim",
        )
        for n in range(10):
            x = half * ((n + 0.5) / 5 - 1)
            if side == 0 and abs(x) < screen + 350:
                continue
            for i, (width, offset, color) in enumerate(((320, 70, ALUMINIUM), (245, 100, SHADOW))):
                yield _panel(
                    "base",
                    f"wall_intake_{side}_{n}_{i}",
                    side,
                    x - width,
                    x + width,
                    depth + offset,
                    roof - 1990 - width,
                    roof - 1990 + width,
                    offset if not i else 30,
                    color,
                    "wall_intake",
                )
        for n in range(1, 10):
            point = _face(
                side,
                (half + base["foot_town_roof_overhang_mm"] / 2) * (n / 5 - 1),
                depth + base["foot_town_roof_overhang_mm"] / 2,
                roof,
            )
            yield _beam(
                "base", f"parapet_post_{side}_{n}", point, (*point[:2], roof + 1200), 45, STEEL, "roof_guard"
            )


def refine_envelope(p, parts, paint):
    """Retain the original control set for reproducing earlier revisions."""
    cfg = p["detail"].get("photo_envelope")
    if cfg is None:
        return parts
    if any(type(v) not in (float, int) or not isfinite(v) or v <= 0 for v in cfg.values()):
        raise ValueError("Expected positive, finite envelope dimensions.")
    if not 2200 < cfg["lift_screen_half_mm"] < 4000 or not 9400 < cfg["skirt_half_width_mm"] < 10200:
        raise ValueError("Keep the stair route clear of both lift and skirt.")
    if not 2200 < cfg["upper_cage_half_mm"] < 3200 or cfg["head_frame_half_mm"] >= 3000:
        raise ValueError("Cage must fit within the upper steel frame.")
    if not 4200 < cfg["skirt_height_mm"] < 11000:
        raise ValueError("The two galleries must fit below the Main Deck.")
    if not 7000 < cfg["entrance_screen_half_mm"] < 15500:
        raise ValueError("The entry screen must fit above the canopy wings.")
    if not (cfg["top_bar_radius_mm"] < 150 and cfg["main_bar_radius_mm"] < 150):
        raise ValueError("Window bars cannot cover the viewing panes.")
    refined = []
    for s in parts:
        name = s["name"]
        if name.startswith(("decks:main_mullion_", "decks:top_mullion_")):
            s = dict(s, radius=cfg["main_bar_radius_mm" if ":main_" in name else "top_bar_radius_mm"])
        elif name.startswith(("decks:main_transom_", "decks:top_transom_")):
            # The previous bars lay flush with the panes. Project them beyond the glass.
            sections = []
            for station in s["sections"]:
                factor = 1 + 44 / max(abs(v) for pt in station["points"] for v in pt)
                sections.append(dict(station, points=[[v * factor for v in pt] for pt in station["points"]]))
            s = dict(s, sections=sections)
        elif s.get("role") == "digital_antenna_rail":
            # Recessed dark reveals articulate the five tiers of each bank.
            # Panel shells, published diameters and all bracket contacts stay fixed.
            s = dict(s, color=OXIDE if s["color"] == ORANGE else STEEL)
        elif name.startswith("base:foot_town_upper_cladding_"):
            s = dict(s, color="#563F3C")
        refined.append(s)
    refined.extend(_core(p, cfg, paint, parts))
    refined.extend(_main_deck(p, cfg))
    refined.extend(_crown(p, cfg))
    refined.extend(_foot_town(p, cfg))
    return refined
