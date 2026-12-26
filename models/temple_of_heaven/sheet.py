"""One model-space drawing drives editable DXF, vector SVG and A3 PDF.

Geometry is entered in metres, DXF model space uses millimetres. Only the
locked viewport and the two print renderers apply the drawing scale.
"""

import html
import os
from pathlib import Path

import ezdxf
from ezdxf.enums import TextEntityAlignment as Align
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[2]
CJK = Path(os.environ.get("TEXT_CAD_CJK_FONT", "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"))
W, H = 420, 297
INK = "#162E40"
SLATE = "#455F70"
LITE = "#8CA2A7"
GOLD = "#A6702B"
RED = "#A43525"
BLUE = "#1D547D"
TEAL = "#176D70"
PAPER = "#FFFFFF"
GREY = "#E6E8E5"
CREAM = "#FCF9F2"
LAYERS = {
    "frame": ("T-SHEET", 7),
    "note": ("T-NOTES", 7),
    "axis": ("A-GRID", 8),
    "dim": ("A-DIMS", 7),
    "label": ("A-TEXT", 7),
    "post": ("A-COLS", 1),
    "screen": ("A-DOOR", 7),
    "core": ("A-ALTAR", 7),
    "steps": ("A-STAIR", 7),
    "rail": ("A-RAIL", 7),
    "base": ("A-PLINTH", 7),
    "roof": ("A-ROOF", 7),
    "bracket": ("A-BRKT", 7),
    "ceiling": ("A-CEIL", 7),
    "cut": ("A-CUT", 7),
    "detail": ("A-DETAIL", 8),
    "viewport": ("T-VIEW", 7),
}


def coord(pt):
    return tuple(round(n * 1000, 6) for n in pt)


def points(seq):
    return " ".join(f"{x:.3f},{y:.3f}" for x, y in seq)


class Sheet:
    def __init__(self, pdf, key, number, title, zh, scale, origin):
        self.key, self.number, self.title, self.scale, self.origin = key, number, title, scale, origin
        self.pdf = pdf
        if "HallCJK" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("HallCJK", str(CJK)))
        pdf.setPageSize((W * mm, H * mm))
        pdf.bookmarkPage(key)
        pdf.addOutlineEntry(f"Q{number:02}  {title}", key)
        pdf.setLineJoin(1)
        pdf.setLineCap(1)
        self.svg = [
            f'<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" stroke-linejoin="round" stroke-linecap="round"><title>{zh} · {title}</title><rect width="420" height="297" fill="white"/>'
        ]
        doc = self.doc = ezdxf.new("R2018", setup=True)
        doc.units = ezdxf.units.MM
        doc.header["$MEASUREMENT"] = 1
        doc.header["$DIMASSOC"] = 2
        doc.header["$LWDISPLAY"] = True
        doc.styles.new("kst32b", dxfattribs={"font": CJK.name})
        for layer, aci in LAYERS.values():
            doc.layers.new(layer, dxfattribs={"color": aci})
        doc.layers.get("T-VIEW").dxf.plot = 0
        self.m = doc.modelspace()
        self.paper = doc.layouts.get("Layout1")
        doc.layouts.rename("Layout1", f"Q{number:02}_A3_1_{scale}")
        self.paper.page_setup(size=(W, H), margins=(0, 0, 0, 0), units="mm")
        doc.layouts.set_active_layout(self.paper.name)
        doc.ezdxf_metadata()["SCOPE"] = "T01 Qinian Hall. Visual study only. Model space in millimetres."
        self.factor = 1000 / scale
        self.dims = []
        self.frame(zh)

    def map(self, pt):
        return self.origin[0] + pt[0] * self.factor, self.origin[1] - pt[1] * self.factor

    def unmap(self, x, y):
        return (x - self.origin[0]) / self.factor, (self.origin[1] - y) / self.factor

    def space(self, layer):
        return self.paper if layer in ("note", "frame") else self.m

    def pos(self, p, layer):
        return (p[0], H - p[1]) if self.space(layer) is self.paper else coord(p)

    def attr(self, layer, width, dash):
        attr = {
            "layer": LAYERS[layer][0],
            "lineweight": min(
                [9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70, 80], key=lambda n: abs(n - width * 100)
            ),
        }
        if dash:
            attr.update(linetype="DASHED", ltscale=self.scale / 8)
        return attr

    def draw(self, path, stroke, width, fill, dash):
        c = self.pdf
        c.setLineWidth(width * mm)
        if stroke:
            c.setStrokeColor(HexColor(stroke))
        if fill:
            c.setFillColor(HexColor(fill))
        if dash:
            c.setDash(2.3 * mm, 1.3 * mm)
        c.drawPath(path, stroke=int(bool(stroke)), fill=int(bool(fill)))
        if dash:
            c.setDash([])
        return f'stroke="{stroke or "none"}" stroke-width="{width}" fill="{fill or "none"}"' + (
            ' stroke-dasharray="2.3 1.3"' if dash else ""
        )

    def line(
        self, pts, layer="detail", colour=INK, width=0.23, fill=None, closed=False, dash=False, preview=False
    ):
        if not preview:
            self.space(layer).add_lwpolyline(
                [self.pos(p, layer) for p in pts], close=closed, dxfattribs=self.attr(layer, width, dash)
            )
        seq = pts if self.space(layer) is self.paper else [self.map(p) for p in pts]
        path = self.pdf.beginPath()
        for i, (x, y) in enumerate(seq):
            (path.lineTo if i else path.moveTo)(x * mm, (H - y) * mm)
        if closed:
            path.close()
        style = self.draw(path, colour, width, fill, dash)
        self.svg.append(f'<{"polygon" if closed else "polyline"} points="{points(seq)}" {style}/>')

    def rect(self, x1, y1, x2, y2, *args, **kw):
        self.line([(x1, y1), (x2, y1), (x2, y2), (x1, y2)], *args, closed=True, **kw)

    def circle(self, p, r, layer="detail", colour=INK, width=0.23, fill=None, dash=False):
        paper = self.space(layer) is self.paper
        self.space(layer).add_circle(
            self.pos(p, layer), r if paper else r * 1000, dxfattribs=self.attr(layer, width, dash)
        )
        x, y = p if paper else self.map(p)
        rad = r if paper else r * self.factor
        path = self.pdf.beginPath()
        path.circle(x * mm, (H - y) * mm, rad * mm)
        style = self.draw(path, colour, width, fill, dash)
        self.svg.append(f'<circle cx="{x:.3f}" cy="{y:.3f}" r="{rad:.4f}" {style}/>')

    def text(
        self, p, value, size=3.1, align="center", colour=INK, bold=False, angle=0, layer="label", preview=False
    ):
        paper = self.space(layer) is self.paper
        cjk = not value.isascii()
        font = "HallCJK" if cjk else "Helvetica-Bold" if bold else "Helvetica"
        if not preview:
            a = {"left": Align.MIDDLE_LEFT, "right": Align.MIDDLE_RIGHT, "center": Align.MIDDLE_CENTER}[align]
            t = self.space(layer).add_text(
                value,
                dxfattribs={
                    "layer": LAYERS[layer][0],
                    "height": size * 0.74 * (1 if paper else self.scale),
                    "style": "kst32b" if cjk else "Standard",
                    "rotation": angle,
                },
            )
            t.set_placement(self.pos(p, layer), align=a)
        x, y = p if paper else self.map(p)
        c = self.pdf
        c.saveState()
        c.translate(x * mm, (H - y) * mm)
        c.rotate(angle)
        c.setFont(font, size * mm)
        c.setFillColor(HexColor(colour))
        fun = {"center": c.drawCentredString, "left": c.drawString, "right": c.drawRightString}[align]
        fun(0, -size * 0.34 * mm, value)
        c.restoreState()
        anchor = {"center": "middle", "left": "start", "right": "end"}[align]
        self.svg.append(
            f'<text transform="translate({x:.3f} {y:.3f}) rotate({-angle})" y="{size * 0.34:.3f}" text-anchor="{anchor}" fill="{colour}" font-size="{size}" font-weight="{700 if bold else 400}" font-family="Arial, PingFang SC, Noto Sans CJK SC, sans-serif">{html.escape(value)}</text>'
        )

    def note(self, x, y, value, size=3.1, colour=INK, bold=False, align="left"):
        self.text((x, y), value, size, align, colour, bold, layer="note")

    def dim(self, a, b, offset):
        """Aligned native dimensions. Offset is in model metres, measured to the left."""
        sx, sy = a
        ex, ey = b
        vertical = sx == ex
        assert vertical or sy == ey
        length = ey - sy if vertical else ex - sx
        assert length > 0
        self.dims.append(round(length * 1000, 3))
        d = self.m.add_aligned_dim(
            coord(a),
            coord(b),
            distance=offset * 1000,
            dimstyle="EZDXF",
            override={
                "dimtxt": 2.55 * self.scale,
                "dimasz": 1.8 * self.scale,
                "dimgap": 0.72 * self.scale,
                "dimexo": 0.8 * self.scale,
                "dimexe": 1 * self.scale,
                "dimlfac": 1,
                "dimdec": 0,
                "dimlunit": 2,
                "dimtad": 1,
                "dimclrd": 7,
                "dimclre": 7,
                "dimclrt": 7,
            },
            dxfattribs={"layer": "A-DIMS"},
        )
        d.render()
        ux, uy = (0, 1) if vertical else (1, 0)

        def shift(p, u, v):
            return p[0] + ux * u - uy * v, p[1] + uy * u + ux * v

        def seg(seq):
            self.line(seq, "dim", SLATE, 0.16, preview=True)

        f = 1 / self.factor
        side = 1 if offset > 0 else -1
        for base, sign in [(a, 1), (b, -1)]:
            seg([shift(base, 0, 0.9 * f * side), shift(base, 0, offset + 1.1 * f * side)])
            end = shift(base, 0, offset)
            seg([shift(end, 2.1 * f * sign, 0.39 * f), end, shift(end, 2.1 * f * sign, -0.39 * f)])
        seg([shift(a, 0, offset), shift(b, 0, offset)])
        self.text(
            shift(a, length / 2, offset + 2.1 * f),
            f"{round(length * 1000)}",
            3.25,
            colour=INK,
            bold=True,
            angle=90 if vertical else 0,
            preview=True,
        )

    def leader(self, n, point, centre):
        """Numbered pointer from a real location to a label at paper coordinates."""
        x, y = centre
        start = self.map(point)
        direction = 1 if start[0] < x else -1
        self.line(
            [point, self.unmap(x - 9 * direction, y), self.unmap(x - 3.5 * direction, y)], "label", TEAL, 0.22
        )
        self.circle(point, 0.53 / self.factor, "label", TEAL, 0.2, TEAL)
        p = self.unmap(x, y)
        self.circle(p, 3.5 / self.factor, "label", TEAL, 0.32, PAPER)
        self.text(p, str(n), 3.25, colour=TEAL, bold=True)

    def north(self):
        x, y = 281, 30
        self.note(x, y - 9, "N", 3.6, INK, True, "center")
        self.line([(x, y - 5), (x - 3.2, y + 8), (x, y + 5), (x + 3.2, y + 8)], "frame", INK, 0.29, closed=True)
        self.line([(x, y - 5), (x - 3.2, y + 8), (x, y + 5)], "frame", INK, 0.22, fill=INK, closed=True)

    def frame(self, zh):
        self.rect(9, 9, 411, 288, "frame", INK, 0.38)
        self.line([(9, 269), (411, 269)], "frame", INK, 0.36)
        self.line([(303, 9), (303, 288)], "frame", INK, 0.36)
        self.note(16, 278.5, "TEXT-CAD", 4.1, INK, True)
        self.note(46, 278.5, "BEIJING    /    TEMPLE OF HEAVEN", 3.1, SLATE, True)
        self.note(293, 278.5, "MODEL   T01     /     DIMENSIONS IN mm", 2.95, SLATE, True, "right")
        self.note(311, 278.5, "A3    /    1:" + str(self.scale), 3.75, INK, True)
        self.note(402, 278.5, f"Q–{self.number:02}", 5.3, RED, True, "right")
        self.rect(311, 18, 313, 53, "frame", RED, 0.25, RED)
        self.note(319, 21, "天坛   /   北京", 4.4, RED)
        self.note(319, 35, "祈年殿", 10.2, INK)
        self.note(319, 49, "Hall of Prayer for Good Harvests", 4.7, INK, True)
        for y in [61, 90, 212, 240]:
            self.line([(311, y), (403, y)], "frame", LITE, 0.19)
        self.note(311, 70, zh, 5, TEAL)
        self.note(311, 81, self.title, 5.7, INK, True)
        self.note(311, 99, "DRAWING KEY", 3.15, SLATE, True)
        self.note(311, 248, "SCALE AT A3    /    PRINT AT 100%", 2.85, SLATE, True)
        span = 5 if self.scale == 125 else 20 if self.scale == 500 else 10
        step = span * self.factor / 4
        for i in range(4):
            self.rect(
                312 + i * step, 254, 312 + (i + 1) * step, 256.3, "frame", INK, 0.18, INK if i % 2 == 0 else PAPER
            )
        for i in [0, 2, 4]:
            self.note(
                312 + i * step,
                261,
                str(span * i / 4).removesuffix(".0") + (" m" if i == 4 else ""),
                2.9,
                INK,
                False,
                "center",
            )
        self.note(402, 257, "1:" + str(self.scale), 4.2, INK, True, "right")

    def legend(self, rows, note):
        for i, (title, explain) in enumerate(rows):
            y = 113 + 19.9 * i
            self.circle((315, y), 3.5, "frame", TEAL, 0.3)
            self.note(315, y, str(i + 1), 3.25, TEAL, True, "center")
            self.note(323, y, title, 3.85, INK, True)
            self.note(323, y + 6.6, explain, 3.02, SLATE)
        self.note(311, 219, "VISUAL STUDY    /    非施工图", 3.14, RED, True)
        self.note(311, 226, note, 3.03, SLATE)
        self.note(311, 232, "Model-based geometry. No surveyed detail.", 3.03, SLATE)

    def finish(self):
        self.svg.append("</svg>")
        out = []
        for root, ext in [("output/svg", "svg"), ("DXF", "dxf")]:
            path = ROOT / root / "temple_of_heaven" / f"temple_{self.key}.{ext}"
            path.parent.mkdir(exist_ok=True, parents=True)
            out.append(path)
        out[0].write_text("\n".join(self.svg), encoding="utf8")
        centre = coord(self.unmap(156, 139))
        self.paper.add_viewport(
            center=(156, H - 139),
            size=(293, 259),
            view_center_point=centre,
            view_height=259 * self.scale,
            dxfattribs={"layer": "T-VIEW", "status": 2, "flags": 16384},
        )
        self.doc.set_modelspace_vport(height=274 * self.scale, center=centre)
        self.doc.saveas(out[1])
        read = ezdxf.readfile(out[1])
        audit = read.audit()
        assert not audit.errors and not audit.fixes, (self.key, audit.errors, audit.fixes)
        measured = [round(d.get_measurement(), 3) for d in read.modelspace().query("DIMENSION")]
        assert measured == self.dims and measured
        self.pdf.showPage()
        return out
