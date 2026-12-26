"""Build the Qinian Hall drawing issue and validate the native geometry."""

import argparse
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree

import drawings
import ezdxf
from hall_geometry import POSTS, TERRACES, TOP, post_centres
from pypdf import PdfReader
from sheet import ROOT

HOME = Path(__file__).resolve().parent
ISSUE = HOME / "cad_manifest.json"
SHEETS = {"hall": 125, "terraces": 500, "elevation": 200, "section": 200}
STEP = ROOT / "STEP/temple_of_heaven/temple_of_heaven.step"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def files():
    for path in ["sheet.py", "drawings.py", "solids.py", "cad.py", "manifest.json", "hall_geometry.py"]:
        yield HOME / path
    yield STEP
    yield drawings.PDF
    for key in SHEETS:
        for folder, ext in [("DXF", "dxf"), ("output/svg", "svg")]:
            yield ROOT / folder / "temple_of_heaven" / f"temple_{key}.{ext}"


def inspect():
    glb = json.loads((HOME / "manifest.json").read_text())
    for name, sha in glb["sha256"].items():
        if digest(HOME / name) != sha:
            raise ValueError("Rebuild the textured model with generate.py before issuing drawings.")
    pdf = PdfReader(drawings.PDF)
    assert len(pdf.pages) == len(SHEETS)
    sheets = []
    for i, (key, scale) in enumerate(SHEETS.items()):
        path = ROOT / "DXF/temple_of_heaven" / f"temple_{key}.dxf"
        doc = ezdxf.readfile(path)
        auditor = doc.audit()
        assert doc.units == 4 and not auditor.errors and not auditor.fixes
        viewports = [e for e in doc.layouts.active_layout().query("VIEWPORT") if e.dxf.layer == "T-VIEW"]
        assert len(viewports) == 1 and viewports[0].dxf.flags & 16384
        assert abs(viewports[0].get_scale() - 1 / scale) < 1e-8
        dims = [round(e.get_measurement(), 3) for e in doc.modelspace().query("DIMENSION")]
        assert all(e.dxf.text in ("", "<>") for e in doc.modelspace().query("DIMENSION"))
        if key == "hall":
            columns = doc.modelspace().query('CIRCLE[layer=="A-COLS"]')
            actual = sorted(
                (round(c.dxf.center.x, 3), round(c.dxf.center.y, 3), round(c.dxf.radius, 3)) for c in columns
            )
            expected = sorted(
                (round(x * 1000, 3), round(y * 1000, 3), round(w * 1000, 3))
                for _, n, r, _, _, w in POSTS
                for x, y in post_centres(n, r)
            )
            assert actual == expected and len(columns) == 28
        if key == "terraces":
            assert dims == [round(r * 2000) for r, _ in TERRACES]
        if key in ["elevation", "section"]:
            assert TOP * 1000 in dims
        svg = ElementTree.parse(ROOT / "output/svg/temple_of_heaven" / f"temple_{key}.svg")
        assert svg.getroot().get("viewBox") == "0 0 420 297"
        page = pdf.pages[i]
        assert "祈年殿" in page.extract_text()
        assert abs(float(page.mediabox.width) * 25.4 / 72 - 420) < 0.01
        sheets.append({"key": key, "scale": scale, "dimensions_mm": dims})
    return {
        "revision": "T01-D01",
        "model": glb["model"]["revision"],
        "sheets": sheets,
        "unit": "mm",
        "sha256": {f.relative_to(ROOT).as_posix(): digest(f) for f in files()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Audit existing sheets without rewriting")
    if parser.parse_args().check:
        if inspect() != json.loads(ISSUE.read_text()):
            raise ValueError("Stale drawing issue. Regenerate with cad.py.")
    else:
        from solids import build

        build()
        drawings.build()
        ISSUE.write_text(json.dumps(inspect(), indent=2) + "\n")
    print("Verified hall, terraces, elevation and section.")
