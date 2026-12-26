"""Build one portable ZIP per model from validated, fully hydrated checkout files."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
TEMPLE = "models/temple_of_heaven"
# Select the same current drawings as the viewer, excluding superseded revisions
# and duplicate names. Keep paths relative to the repository for comparison.
MODELS = {
    "house": [
        "GLB/house_3d.glb", "STEP/house_3d.step",
        *[f"DXF/house_{name}.dxf" for name in (
            "1f_plan", "2f_plan", "attic_plan", "site_plan", "structural_scheme")],
        *[f"output/pdf/house_{name}_JP.pdf" for name in (
            "floor_plans_R10", "attic_plan_R06", "site_plan_R05", "structural_scheme_R06")],
        "output/vector/house_1f_plan.svg", "output/vector/house_2f_plan.svg",
        *[f"{ext.upper()}/structure_{system}.{ext}" for system in ("W", "S", "RC") for ext in ("glb", "step")],
    ],
    "apartment": [
        "GLB/apartment_2ldk.glb", "STEP/apartment_2ldk.step", "DXF/apartment_2ldk_plan.dxf",
        "output/pdf/apartment_2ldk_plan.pdf", "output/vector/apartment_2ldk_plan.svg",
    ],
    "temple-of-heaven": [
        f"{TEMPLE}/temple_of_heaven.glb", "STEP/temple_of_heaven/temple_of_heaven.step",
        "output/pdf/temple_of_heaven/qinian_hall.pdf",
    ],
}
for model, stem, sheets in (
    ("river", "river_demo", ("plan", "section")),
    ("tokyo-tower", "tokyo_tower", ("plan", "elevation", "steel_nodes")),
    ("tokyo-skytree", "tokyo_skytree", ("plan", "elevation", "structure_zones")),
    ("seto-ohashi", "seto_ohashi", ("plan", "elevation", "section")),
    ("temple-of-heaven", "temple_of_heaven/temple", ("hall", "terraces", "elevation", "section")),
):
    if model != "temple-of-heaven":
        MODELS[model] = [f"GLB/{stem}.glb", f"STEP/{stem}.step"]
        if model != "river":
            MODELS[model].append(f"output/pdf/{stem}_sheets.pdf")
    for sheet in sheets:
        MODELS[model].extend([f"DXF/{stem}_{sheet}.dxf", f"output/svg/{stem}_{sheet}.svg"])


def checksums():
    hashes = json.loads((ROOT / "output/review/cad_release.json").read_bytes())["artifacts"]
    hashes.update(json.loads((ROOT / TEMPLE / "cad_manifest.json").read_bytes())["sha256"])
    glb = "temple_of_heaven.glb"
    hashes[f"{TEMPLE}/{glb}"] = json.loads((ROOT / TEMPLE / "manifest.json").read_bytes())["sha256"][glb]
    return hashes


def build_zip(dest, paths, hashes):
    # Fixed ZIP metadata makes rebuilding independent of checkout timestamps.
    with ZipFile(dest, "x") as archive:
        for name in sorted(paths):
            entry = ZipInfo(name)
            entry.compress_type = ZIP_DEFLATED
            digest = hashlib.sha256()
            with (ROOT / name).open("rb") as src, archive.open(entry, "w") as out:
                while chunk := src.read(1024 * 1024):
                    digest.update(chunk)
                    out.write(chunk)
            if digest.hexdigest() != hashes[name]:
                raise ValueError(f"Unexpected bytes for {name}. Check Git LFS and CAD hashes.")
        sums = "".join(f"{hashes[name]}  {name}\n" for name in sorted(paths))
        archive.writestr(ZipInfo("SHA256SUMS.txt"), sums)
        archive.writestr(ZipInfo("LICENSE"), (ROOT / "LICENSE").read_bytes())
    with ZipFile(dest) as archive:
        for name in paths:
            with archive.open(name) as src:
                if hashlib.file_digest(src, "sha256").hexdigest() != hashes[name]:
                    raise ValueError(f"Archive verification failed for {name}")
    with dest.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory for the archives and checksums")
    dest = parser.parse_args().output
    dest.mkdir(parents=True, exist_ok=False)
    hashes = checksums()
    sums = []
    for name, paths in sorted(MODELS.items()):
        archive = dest / f"{name}.zip"
        digest = build_zip(archive, paths, hashes)
        print(archive.name, len(paths), archive.stat().st_size, flush=True)
        sums.append(f"{digest}  {archive.name}\n")
    (dest / "SHA256SUMS.txt").write_text("".join(sums), encoding="utf-8")


if __name__ == "__main__":
    main()
