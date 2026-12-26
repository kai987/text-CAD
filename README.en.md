# text-CAD · Parametric CAD and interactive 3D models

[简体中文](README.md) · [日本語](README.ja.md) · **English**

Walk through a Japanese home, examine the steelwork of Tokyo’s towers or cut through Beijing’s Hall of Prayer for Good Harvests. Each of the seven models comes with editable drawings, a 3D assembly and a browser viewer.

**[GitHub Pages](https://kai987.github.io/text-CAD/)** · [ChatGPT Sites](https://text-cad-house-viewer.huamengdiqidiguo.chatgpt.site/) · [Latest release](https://github.com/kai987/text-CAD/releases/latest) · [CI](https://github.com/kai987/text-CAD/actions/workflows/pages.yml) · [MIT](LICENSE)

[![North and South Bisan-Seto bridges from sea level](web/e2e/snapshots/desktop/bisan-sea.png)](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea)

## Explore and download

Select a model to open it in 3D. Each ZIP includes GLB, STEP, DXF and vector drawings. You can download any one of them without Git LFS.

| Model | What to explore | Individual files | Bundle |
| --- | --- | --- | --- |
| [Detached house](https://kai987.github.io/text-CAD/?model=house&view=3d) · R22 | Three bedrooms, a storage attic and two parking bays. Compare timber, light steel and reinforced concrete. | [DXF](DXF/house_1f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/house.zip) |
| [2LDK apartment](https://kai987.github.io/text-CAD/?model=apartment&view=3d) · A01 | About 65 m². Walk from the shared corridor through the living area to the south balcony. | [DXF](DXF/apartment_2ldk_plan.dxf) · [STEP](STEP/apartment_2ldk.step) · [GLB](GLB/apartment_2ldk.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/apartment.zip) |
| [Suburban river](https://kai987.github.io/text-CAD/?model=river&view=3d) · RIVER-R01 | Study the banks, paths and footbridge along a 180 m demonstration reach. | [DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/river.zip) |
| [Tokyo Tower](https://kai987.github.io/text-CAD/?model=tokyo-tower&view=3d) · R12 | Inspect the arches, steel connections and both observation decks. | [DXF](DXF/tokyo_tower_steel_nodes.dxf) · [STEP](STEP/tokyo_tower.step) · [GLB](GLB/tokyo_tower.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-tower.zip) |
| [Tokyo Skytree](https://kai987.github.io/text-CAD/?model=tokyo-skytree&view=3d) · R06 | Follow the steel lattice from a triangular base to a circular shaft and the upper gallery. | [DXF](DXF/tokyo_skytree_structure_zones.dxf) · [STEP](STEP/tokyo_skytree.step) · [GLB](GLB/tokyo_skytree.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-skytree.zip) |
| [Seto Ohashi](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d) · BRIDGE-R06 | Explore the North and South Bisan-Seto spans, highway deck, railway and passing boats. | [DXF](DXF/seto_ohashi_elevation.dxf) · [STEP](STEP/seto_ohashi.step) · [GLB](GLB/seto_ohashi.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/seto-ohashi.zip) |
| [Temple of Heaven](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d) · T01-D01 | The Hall of Prayer for Good Harvests and its terraces. Eight views, four A3 sheets and 502 solids. | [DXF](DXF/temple_of_heaven/temple_hall.dxf) · [STEP](STEP/temple_of_heaven/temple_of_heaven.step) · [GLB](models/temple_of_heaven/temple_of_heaven.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/temple-of-heaven.zip) |

**Units and scope.** DXF and STEP use millimetres. GLB uses metres. Residential and river dimensions are illustrative. Landmark details include estimates. Use the models for study and comparison only. Construction, structural checks and regulatory approval require independent work.

## Try the viewer

**Walk through a home.** Start in the [house living room](https://kai987.github.io/text-CAD/?model=house&view=3d&walk=living) or at the [apartment entrance](https://kai987.github.io/text-CAD/?model=apartment&view=3d&walk=entry). Click to look with the mouse and move with WASD. On touchscreens, swipe and hold the arrow buttons. Use F for doors or the attic ladder, L for lights, V for windows and C for curtains. Press Esc once to release the mouse and again to exit.

**Read the hall in section.** Compare the [floor plan](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=plan) and [3D cutaway](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d&camera=cutaway) to see how 28 columns relate to the three roof tiers. The [four A3 sheets](output/pdf/temple_of_heaven/qinian_hall.pdf) cover the hall, terraces, south elevation and east–west section. [Sources and assumptions](models/temple_of_heaven/README.md)

## Run locally

Install Node.js 24, npm, Python 3 (3.13 recommended) and [Git LFS](https://git-lfs.com/). The build reads the full STEP files for both towers and the bridge. In an existing clone, run `git lfs pull` at the repository root.

```sh
git lfs install
git clone https://github.com/kai987/text-CAD.git
cd text-CAD/web
npm ci
npm run dev
```

Open the `/text-CAD/` URL printed by the terminal. From `web/`, run `npm test` for unit tests, then `npm run build` and `npm run preview` for the production build.

## Development and verification

Python generates geometry and drawings. React, TypeScript and Three.js render the viewer. Rust accelerates sections, outlines and selected spatial checks. Running the viewer requires neither the CAD libraries nor a Rust installation.

To verify the existing CAD files, use Python 3.13 and [uv](https://docs.astral.sh/uv/) at the repository root. Set `TEXT_CAD_CJK_FONT` to a TrueType font when regenerating Chinese or Japanese labels.

```sh
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python src/cad_release.py
.venv/bin/python models/temple_of_heaven/cad.py --check
```

[Model notes, development and revision history](docs/guides/README.en.md) · [Regeneration](docs/scoped_cad_generation.md) · [Validation](docs/cad_development_validation.md) · [Browser tests](docs/viewer-quality.md) · [Release packager](tools/package_release.py)
