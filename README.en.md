# Parametric Japanese CAD: buildings, landmarks and landscapes

[简体中文](README.md) | [日本語](README.ja.md) | **English**

See [photo comparison, browser regression tests and performance measurement](docs/viewer-quality.md), the [manifest-derived landmark catalog](docs/model-catalog.md), and [staged per-model CAD generation](docs/scoped_cad_generation.md).

A parametric CAD project for creating and comparing Japanese detached houses, 2LDK apartments, Tokyo landmarks, Seto Ohashi and a suburban river. Python generates editable drawings and 3D models; React, TypeScript and Three.js provide the web viewer. Rust handles browser section and outline calculations and part of the Python spatial checks.

**[Online viewer](https://kai987.github.io/text-CAD/)** · [Detached house](https://kai987.github.io/text-CAD/?model=house&view=3d) · [2LDK apartment](https://kai987.github.io/text-CAD/?model=apartment&view=3d) · [Suburban river](https://kai987.github.io/text-CAD/?model=river&view=3d)

## Models and features

| Model | Current scheme and demonstration dimensions | Drawings and models |
| --- | --- | --- |
| Detached house · R22 | 8,190 × 7,280 mm body; 2,800 mm storey height. Three bedrooms, storage attic, south balcony and two side-by-side parking spaces | [1F DXF](DXF/house_1f_plan.dxf) · [2F DXF](DXF/house_2f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) |
| 2LDK apartment · A01 | 7,800 × 8,400 mm outline. Two bedrooms, LDK, bathroom facilities and balcony | [DXF](DXF/apartment_2ldk_plan.dxf) · [STEP](STEP/apartment_2ldk.step) · [GLB](GLB/apartment_2ldk.glb) |
| Suburban river · RIVER-R01 | 180,000 mm north–south projected length; 80,000 mm width. Revetments, paths, footbridge, trees, benches and lighting | [Plan DXF](DXF/river_demo_plan.dxf) · [Section DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) |
| Seto Ohashi twin bridges · BRIDGE-R06 | North and South Bisan-Seto have 990 m and 1,100 m main spans. Inspect the four tower portals, tapered end anchorages, hanger fittings and two-level truss. Watch 24 vehicles, four boats and two four-car trains by day or night. | [From the sea](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea) · [Plan DXF](DXF/seto_ohashi_plan.dxf) · [Elevation DXF](DXF/seto_ohashi_elevation.dxf) · [Section DXF](DXF/seto_ohashi_section.dxf) · [PDF](output/pdf/seto_ohashi_sheets.pdf) · [STEP](STEP/seto_ohashi.step) · [GLB](GLB/seto_ohashi.glb) · [Sources and assumptions](docs/seto_ohashi_R06.md) |
| Tokyo landmarks · Tokyo Tower R12 / Skytree R06 | Tokyo Tower 333 m with 150/250 m decks; Tokyo Skytree 634 m with 350/450 m decks. Exterior reference studies | [Tokyo Tower STEP](STEP/tokyo_tower.step) · [GLB](GLB/tokyo_tower.glb) · [Skytree STEP](STEP/tokyo_skytree.step) · [GLB](GLB/tokyo_skytree.glb) · [Skytree R06 and sources](docs/tokyo_skytree_R06.md) · [Landmark overview](docs/tokyo_landmarks_R01.md) |
| Temple of Heaven, Beijing · T01 | Hall and terrace plans, south elevation, section A–A and eight interactive cameras including open plan, cutaway and isometric views. | [PDF](output/pdf/temple_of_heaven/qinian_hall.pdf) · [DXF](DXF/temple_of_heaven/) · [STEP](STEP/temple_of_heaven/temple_of_heaven.step) · [GLB](models/temple_of_heaven/temple_of_heaven.glb) · [References and generator](models/temple_of_heaven/README.md) |

The viewer supports Chinese, Japanese and English, component selection and visibility, horizontal sections, furnishings, day/night and lighting, and light/dark themes. The house also offers concept comparisons for Tokyo, Osaka, Kyoto and Nagoya with timber W, light steel S and reinforced concrete RC systems. CAD uses millimetres; GLB uses metres and Y-up. DXF retains editable text and dimensions, with SVG and PDF for viewing and printing.

**All models are for concept exploration and learning.** House and river dimensions are demonstration assumptions. Landmarks use published reference controls; shapes and member dimensions without a cited source are illustrative assumptions. Structural capacity, statutory areas, regulatory compliance, river hydraulics and bridge safety are not certified. Current house dimensions and revisions come from the [drawing metadata](output/review/design_manifest.json), rather than the earlier 7,280 × 7,280 mm scheme.

### Explore the detached house

The R22 interior pairs pale oak and warm gray cabinets with linen upholstery, a stone-effect TV wall and timber blinds. A ribbed paper pendant hangs over the dining table. Try **Living room** at night and switch **Indoor lights** off and on to see the wall lighting. Upstairs, each bedroom has its own accent color. The finishes take cues from [Sumitomo Forestry’s oak and gray interior](https://sfc.jp/ie/style/detail/4345) and [Architec Planning’s dining area](https://www.architec-net.jp/works/article.html?id=12181). The STEP contains the colored parts. The GLB also embeds the original material textures.

Choose **Walk through** in the 3D model. Click the scene once, then move the mouse to look around without holding a button. **WASD** moves relative to where you’re looking. Press **Esc** to release the mouse and stay in the room. Press **Esc** again or choose **Exit walk** to restore the model view.

If the browser blocks mouse capture, the camera follows the cursor within the scene. You can also drag to look, turn with **Q/E**, or hold the on-screen arrows to move. On touchscreens, swipe to look around.

**Room controls** are at the top left. On a phone, tap the chevron next to the light switch. Click or tap a pane, curtain, blind, attic vent, wall switch or lamp to operate it. In mouse look, aim the centre dot and click. You can also use these shortcuts.

| Key | Action |
| --- | --- |
| **L** | Switch the current room’s lighting, including its accent lights |
| **V** | Open or close the window or vent nearest the direction you face |
| **C** | Draw or part the curtains, or raise or lower the blinds in that direction |

The living, dining and kitchen area shares a switch. The 14 lighting zones keep their settings as you move or use **Go to**. Changing **Indoor lights** sets all zones together. Leaving the walk resets room changes. The animated hardware is a viewer feature and leaves CAD downloads unchanged.

Doors open as you approach. Click or tap a door or its opening to toggle it. A door you close stays closed until you reopen it or move away. With mouse look active, aim the centre dot and click.

From **Entrance**, walk straight up the first flight, turn left on the landing and double back to the **Upstairs hall**. Stay on the stair side of the hatch and look up. Click the hatch or press **F** to lower the ladder. Choose **Climb up** or press **F** again. In the attic, choose **Climb down** or press **F** to return. Click the ladder or press **R** to stow it. The same actions are available as on-screen buttons. **Go to** still provides a shortcut to each stop.

The [site drawing](DXF/house_site_plan.dxf) shows two 3,000 × 6,000 mm bays and a separate 1,500 mm approach. The demonstration lot extends 1,000 mm farther south. The illustrated [Nissan GT-R R35](https://history.nissan.co.jp/GT-R/R35/1904/www-asia.nissan-cdn.net/content/dam/Nissan/jp/vehicles/gt-r/2203/pdf/gt-r_specsheet.pdf#page=2) and [Toyota Century SUV](https://global.toyota/en/newsroom/toyota/39708909.html) use published body dimensions and wheelbases. Static fit assumes folded mirrors. Door clearance and turning paths remain unverified. The street and distant trees are viewer scenery. The [STEP](STEP/house_3d.step) and [GLB](GLB/house_3d.glb) include the vehicles, finishes and furniture.

### Explore the 2LDK apartment

Choose **Walk through** in the apartment’s 3D view to start in the shared north corridor. Click the entrance or press **F**. Follow the hall to the living area. Open either south slider and part its curtains before walking onto the balcony. Use **Go to** for 13 viewpoints, including both bedrooms, the washroom and storage. The apartment also supports **WASD**, mouse look, touch controls, **L** for room lighting, **V** for windows or sliders and **C** for blinds or curtains.

The nine lighting zones include a shared living, dining and kitchen circuit. The shared corridor, scenery, lights, shades and finishes are walkthrough illustrations. Leaving the tour restores the previous model view. CAD downloads are unchanged.

## Quick start

Local development and normal web builds require **Node.js 24**, npm and **Python 3 (3.13 recommended)** for standard-library consistency checks. Make `python3` available on PATH or set `CAD_ANALYSIS_PYTHON` to its executable. Python CAD libraries and Rust are not required.

Install [Git LFS](https://git-lfs.com/) and run `git lfs install` first. Landmark and bridge STEP files use LFS. For an existing clone, run `git lfs pull` at the repository root before validation or builds. Normal clones restore the complete STEP files; check whether LFS objects are included when downloading a ZIP archive.

```bash
git lfs install
git clone https://github.com/kai987/text-CAD.git
cd text-CAD/web
npm ci
npm run dev
```

Open the `/text-CAD/` URL printed in the terminal. Choose a model and language in the header, then switch between plans, 3D and downloads.

Continue in `web/` to run tests, create a production build and preview it locally.

```bash
npm test
npm run build
npm run preview
```

Run `npm run preview` from `web` to serve the saved `web/dist` on its own. Builds show the 256 MiB deployment budget, remaining space and largest file-size changes. Local comparisons use the last verified local build. CI compares against the report from the previous successful main push when available. The first measurement establishes a baseline.

## Model-specific development checks and bridge display

`.venv/bin/python src/cad_pipeline.py --validate-model --model seto-ohashi` checks selected saved models and shared pipeline and file-format tests in a temporary copy; use `--dry-run` to inspect the selection. It never updates the production release gate, and full validation remains required before publication. [Trilingual workflow](docs/cad_development_validation.md)

The bridge page reads a compact summary derived from the complete component manifest. Full JSON/CAD downloads and source-hash verification remain available. Independent sea and illustrative-terrain controls let you inspect the footing while keeping the water visible.

## Edit parameters and regenerate CAD

Use Python 3.13 and `uv`, running these commands from the repository root. Regenerating drawings requires a CJK TTF font. Where the default macOS font is unavailable, set `TEXT_CAD_CJK_FONT` to the absolute path of an available font.

```bash
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
CADGEN_DAEMON=0 .venv/bin/python src/cad_pipeline.py --regenerate
.venv/bin/python src/cad_pipeline.py --validate
```

Edit parameters in `src/lib/`, review plans and circulation first, then regenerate the 3D model. Run `python3 src/cad_release.py` to check only that existing outputs match the source. Rust rebuild instructions and fallback behavior are in the detailed notes below.

## Source and related material

| Path | Contents |
| --- | --- |
| [`src/lib/`](src/lib/) | House, apartment and river parameters, geometry and drafting |
| [`src/cad_pipeline.py`](src/cad_pipeline.py) | CAD generation, saved-output validation and release hashes |
| [`DXF/`](DXF/) · [`STEP/`](STEP/) · [`GLB/`](GLB/) | Editable drawings, precise solids and named display models |
| [`output/`](output/) | PDF, SVG, assumptions, drawing/component metadata and validation reports |
| [`web/`](web/) | React / TypeScript / Three.js viewer and tests |
| [`rust/section-caps/`](rust/section-caps/) · [`rust/spatial-core/`](rust/spatial-core/) | WebAssembly geometry calculations and optional native Python extension |

[River guide and references](docs/river_demo_R01.md) · [Engineering preparation and area-analysis scope](analysis/README.md) · [Regulatory references](docs/regulations_R07.md) · [MIT license](LICENSE)

Uses upstream [text-to-cad](https://github.com/earthtojake/text-to-cad), with ezdxf for editable architectural text and dimensions. Dependencies and reference materials retain their respective licenses.

## Tokyo Tower and Tokyo Skytree


Two landmark entries use `?model=tokyo-tower&view=3d` and `?model=tokyo-skytree&view=3d`. Both offer 3D, plan, elevation and download views, three interface languages, five component groups and four standard camera views. Each includes STEP, GLB, three editable DXFs and a three-page A3 PDF. See the [trilingual guide](docs/tokyo_landmarks_R01.md) for parameters, official references and assumptions. These are original reference appearance models, not the actual buildings’ original CAD or surveyed construction drawings.

Historical record: the [Tokyo Tower R07 leg, arch and shaft-outline correction](docs/tokyo_tower_R07.md) carries four primary leg assemblies continuously from ground to beneath the Main Deck, with gradual taper and distinct primary/bracing sizes. The arches use separate in-plane chords and triangular webs, while FootTown receives revised wall, glazing and roof treatment. A fitted smooth taper at model GL130–223.55 m updates shaft members and the special deck’s lower supports. R06 deck envelopes, floors, glazing and roofs remain, including the 48-facet circular special deck and 27/28 m Main Deck envelope. The H24 service platform, twin circular antenna arrays with 300 panels, 600 stair rises and 20 steel nodes also remain. Local outline, arch depth, sections and building details are photo-guided fits. Historical H23 roof GL223.55 m, assumed inner floor GL220.55 m and official 250 m visitor guidance remain separate. See the [manifest](output/review/tokyo_tower_manifest.json) for named-part counts and saved-asset hashes. Three editable DXFs and three A3 pages are provided; [R06](docs/tokyo_tower_R06.md) remains archived.

[Skytree R06](docs/tokyo_skytree_R06.md) adds three window bands, silver facade ribs, the recessed roof belt, equipment platforms, and glazed ends on the spiral gallery. Choose **Upper platforms** to inspect the shaft between the observatories. The model retains the [R05 base lattice](docs/tokyo_skytree_R05.md) and the 634 m tip. Local dimensions and equipment positions are photo-based estimates.

Tokyo Tower [R12 exterior study](docs/tokyo_tower_R12.md) adds the FootTown entrance, screened lift shaft, red service galleries, rooftop equipment, more distinct deck window frames and a warm winter night view. Open the **FootTown**, **Main deck** or **Top deck** camera to inspect the changes. The dimensions of these details are estimated from photos.

[R11 Main Deck grid transition](docs/tokyo_tower_R11.md) continues the four-column face grid from model GL40–80 m into the 80–120 m band. It replaces full-face X patterns and dense short horizontals, aligns columns at 80 m and retains required model supports near 114 m separately. R10 whole leg and arch assemblies and the established observation-facility controls carry forward. A trilingual “80 m grid transition” front close-up shows the actual upper and lower grid. Subdivisions, sections and joints remain demonstration assumptions; named part counts follow the [current manifest](output/review/tokyo_tower_manifest.json). [R10](docs/tokyo_tower_R10.md), [R09](docs/tokyo_tower_R09.md) and earlier descriptions remain historical records.

<details>
<summary>Detailed model notes, revision history and Rust development</summary>

## Japanese suburban river demonstration RIVER-R01

An independent river CAD and 3D model includes a curved channel, stone revetments, riverside paths, access stairs, a pedestrian bridge, trees, benches and light fixtures. **Every dimension is a demonstration assumption**: north–south projected length 180000 mm, scene width 80000 mm, water-surface width 18000 mm, bed width 14000 mm and water depth 900 mm; bridge span 38000 mm, bridge width 4000 mm and crest-path width 3000 mm. Flow is assumed from north to south. Hydraulic capacity, bridge strength, foundations and statutory compliance remain unverified.

Planting uses `natural_trees_v1`: all 14 recorded positions and planting radii remain unchanged, with tapered, gently curved trunks, branching and tree-ID-seeded crowns. STEP stores trunks, branches and ellipsoid crown volumes; GLB shows curved leaves and blossom sprays within the same recorded crown bounding boxes and planting radii. The page and download use the same GLB. Each crown remains one mesh; tree shadows update on model or visibility changes, and wheel zoom follows the pointer.

The river viewer now offers persistent Auto / Smooth / Detailed quality settings. Auto switches between sampled distant leaf patches and full nearby foliage by their projected screen size, with hysteresis to avoid repeated switching near the threshold. Compact or touch screens use a lower pixel ratio and shadow resolution; Detailed always displays the full leaves and blossoms. This reduces drawing work: the complete GLB is still preloaded and downloads retain all details.

[Plan DXF](DXF/river_demo_plan.dxf) · [Cross-section DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) · [Chinese, Japanese and English guide, parameters and references](docs/river_demo_R01.md)

Select the river in the local viewer or use `?model=river&view=3d`. Use `view=plan`, `view=section` and `view=files` for its plan, section and downloads. DXF retains editable text and native DIMENSION entities, with A3 plan 1:1000 and section 1:250 layouts. CAD uses millimetres; GLB uses metres/Y-up. Rebuild the full catalog with `CADGEN_DAEMON=0 .venv/bin/python src/cad_pipeline.py --regenerate`.

The house drawing revision comes from `drawing_revision` in the [drawing manifest](output/review/design_manifest.json), and its model revision from `revision` in the [model manifest](output/review/house_3d_assumptions_R01.json). The [apartment manifest](output/review/apartment_2ldk_manifest.json) records independent revisions. R05/R06/R10 download filenames are compatibility paths; title blocks and manifests identify the actual revision. Structural overlays retain their own concept revisions and do not represent completed capacity calculations.

## Viewer and release maintenance

The web build precomputes outlines for the house, apartment and structural overlays, binding the cache to the GLB SHA-256, Three.js version and outline algorithms. Display lines are combined into two opacity batches while preserving named solid selection, visibility and clipping. Missing or stale caches use the geometry Worker; Worker failure falls back to the original algorithms. Section geometry uses batched independent copies, leaving rendering buffers attached. House and apartment generation exports only the final named GLB, removing an intermediate static file that was overwritten. STEP and parametric sources are retained.

On phones, Scene settings starts collapsed and contains day/night, lighting, jurisdiction and structural options. Floor presets scroll horizontally. Collapsing the panel, changing language or resizing retains model settings; desktop settings remain visible. UI revisions come from the model manifests. This viewer update retains the R22 architectural concept.

Local generation and CI validation share one Python unit-test catalog. Both Python and the web build verify the CAD artifact set and hashes. Unregistered exports block publication, and the final release manifest is written only after every check passes.

The viewer draws when its scene changes and pauses on plan/download pages, offscreen, or in a background browser tab. Returning preserves the camera and refreshes the view; preloading continues. The apartment requires only components present in its own file, avoiding a load failure caused by a shared house-light category. CAD URLs include content hashes, and model SHA-256 is checked before parsing. Stale compressed models fall back to the original file; a mismatched original enters recovery. Source links point to the Git commit used for the build.

Download rows show drawing/model revisions and sizes, with progress, cancellation and retry. Size, SHA-256 and format are checked before saving. Browsers without decompression can still download the STEP archive. The circulation report records door/room relationships, furniture envelopes and deployed attic-ladder occupancy; it does not establish safe passage, structural capacity or code compliance. [Analysis methods and limits](analysis/README.md).

## R22 Bathroom fixtures and sliding doors

Show upstairs sliding doors closed, retaining tracks and pulls. Use the same 600×450 mm vanity and mirror in the F1 washroom as upstairs. The 1820 mm tub outer length reaches both clear east/west wall faces; move its shower and mixer to the east wall near the south-east tub corner. Keep R21 attic access and lighting positions. All dimensions are illustrative; waterproofing, plumbing and products remain undesigned.

[中文 / 日本語 / English](docs/bathroom_R22.md)

## History: R21 F2 basin and attic access coordination

Centre the F2 basin on its 800 mm wall with 100 mm at each end. Two 750 mm bedroom sliders now show retracted leaves, tracks and pulls. Shift the attic hatch 535 mm west, retaining 100 mm to the west deck edge; coordinate floor/ceiling openings and access/framing parts. Relocate the hall pendant and add a vanity wall light, bringing the indoor total to 16. All dimensions and lighting remain illustrative.

[中文 / 日本語 / English](docs/upper_layout_R21.md)

## Engineering preparation and space review

A read-only tool adds unfilled inputs for LDK beams, the unsupported balcony and attic framing, limited elastic simple/cantilever beam calculations, and source-bound area recomputation. R22 indoor assigned projection excluding stairs is 95.5102 m², or 80.09% of the two-floor exterior-outline projection. This is neither statutory floor area nor furniture-free walkable area. Building capacity and compliance remain unassessed; RC requires a dedicated model. CAD exports are R22.

[中文 / 日本語 / English guide](analysis/README.md) · [Current analysis report (Chinese)](output/analysis/current/house_review.md)

## R20 Paired vertical attic vents and mirrored inspection ladder

Restore one centred north ridge post, flanked by two 200×450 mm fixed aluminium louvers (total gross apertures 0.18 m²). Reflect the deployed ladder, lid, hinges and guardrail entry about the existing hatch centre, retaining the hatch position. Python also retains an offset 300×600 mm single-opening alternative. Opening counts in Osaka and other jurisdictions remain unconfirmed; this is not approval for paired vents. Structure and safe operation remain undesigned. This paragraph records the historical R20 scheme. [R20 / 中文 / 日本語 / English](docs/attic_layout_R20.md).

R20 and earlier sections are historical. R22 describes the current exports.

## R19 Attic opening references

Keep the centered 600 × 300 mm gross aperture (0.18 m²), now a fixed aluminium louver. Tokyo uses a named Edogawa example; Osaka references approximately 0.2 m² and louver specifications. No numerical Kyoto/Nagoya ceiling is invented. This section records the historical R19 scheme; effective ventilation, fire specification and approval remain pending. [R19 / 日本語 / English](docs/attic_opening_rules_R19.md).

## R18 centred attic north window and lighting

The north attic window moves to the ridge centre. Paired jamb posts, a header and an upper ridge post keep its opening clear in the concept frame. Two short pendants sit below the default 6900 mm attic cut plane and share the Indoor lights switch. Sections, capacity and lighting remain illustrative; this section records the historical R18 scheme. [R18](docs/attic_window_lighting_R18.md).

## R17 wall alignment, bedroom entries and visible lights

Both WC south walls align with the first-floor washroom; clear size 900×1820 mm. The F2 wardrobe enclosure is removed and open storage joins the master (14.760 m² net geometric area). Two separate 750 mm sliders at the hall corner enter the master and north bedroom. Their separation wall remains.

Open ring shades prevent their top caps from hiding the glowing diffusers in overhead views. All 14 indoor lights retain the shared switch. Dimensions, lighting and structure are illustrative. This section records the historical R17 scheme. [R17](docs/wall_lighting_R17.md).

## History: R16 second-floor redesign and indoor lighting

The long central passage joins the two south bedrooms (11.160/12.803 m²). Each bedroom has its own balcony slider. The WC forecourt joins the shared hall with a recessed basin and mirror. North bedroom windows are north 600 mm/east 1800 mm. All bedrooms have a desk, chair and bedside table. Open stairs use 60 mm treads and side stringers, retaining under-stair storage; reduced solid fill does not automatically reduce their footprint.

Fifteen indoor lamps (pendants, stair wall lamps, attic ceiling lamp) have one master switch, independent of furniture, outdoor lights and time of day. Hidden or clipped lamps stop illuminating. Dimensions and brightness are demonstration assumptions; capacity, connections, guards, fire safety, photometry and electrical installation remain unengineered. [R16 details / 中文 / 日本語](docs/interior_R16.md). R15 and earlier sections below are historical; use the manifests above for current exports.

## R15 Under-stair storage and four-person furnishings

The entry handle moves to the left as seen from outside. The enclosed first-floor WC lobby becomes part of the LDK. An 800×1760 mm storage room with a stepped ceiling fits below the upper stair flight. A 2600×1550 mm four-seat L sofa faces the south-wall TV, with a 950×550 mm coffee table, 1600×850 mm dining table and four chairs. The refrigerator is a 900×750 mm side-by-side model. Second-floor rooms and west stair windows remain. All dimensions are demo assumptions; stair capacity, connections and fire separation are unengineered.

[R15 dimensions and scope](docs/interior_R15.md)

Web downloads transport the complete STEP losslessly with gzip and restore a standard .step in supported browsers. Other browsers can extract the compressed download. Local STEP and appearance metadata remain complete.

The web build compresses the six Tokyo Tower and Tokyo Skytree SVG sheets. The viewer verifies the original bytes after decompression. Opening a tower directly on Downloads skips the 3D scene and drawings until a visual tab opens. Large STEP files are verified incrementally during decompression.

To update only the apartment drawing, run `.venv/bin/python src/cad_pipeline.py --regenerate --drawings-only --model apartment` from the repository root. The pipeline checks the saved STEP, GLB, metadata and native inputs before reuse. Geometry changes require a full model export.

Earlier revisions below are historical.

Three south living/main-bedroom/bedroom-2 windows now extend from FL+0 to FL+2200, retaining widths of 2100/1600/1800 mm. The main bed rotates and bedroom-2 bed moves north to retain a 650 mm demonstration approach. Safety glass, sash specifications, waterproofing, headers and thermal performance remain undesigned.

## Earlier proposal R14: mirrored floors and facing kitchen

Both floors are reflected left/right: southwest entrance and northwest stairs. East windows serve the LDK and both east bedrooms; west windows serve stairs only. Existing north/south windows and the full-width 8190×1000 mm south balcony remain. A 600×300 mm top-hung ventilation window is added to the north attic gable, sill at attic FL+850 mm.

The facing kitchen has a 2550×650 mm counter and a 900 mm main rear working aisle, with refrigerator, extractor hood, microwave and appliance cupboard. Foundation supports, entrance path, parking, lights and W/S/RC overlays share the same reflection. Three bedroom areas, the 8190×7280 mm footprint and 2800 mm storey heights remain. All dimensions are demonstration assumptions; products, exhaust ducts, ventilation, capacity and regulatory suitability remain undesigned.

[First-floor DXF](DXF/house_1f_plan.dxf) · [Second-floor DXF](DXF/house_2f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) · [Parameters](src/lib/house_redesign_plan.py)

STEP export losslessly compacts whitespace for the Sites 25 MiB per-file limit. Numbers, named components and appearance metadata are retained and the saved CAD is revalidated.

R13 and earlier sections below are historical; use the revision notes and manifests above for the current scheme.

## Earlier scheme (R13 balcony revision)

R13 retains the approved three-bedroom interiors and changes the south balcony to **8190 × 1000 mm**, with **7990 × 900 mm clear space (7.191 m²)**. Three support posts and their separate footings are removed; the drying rack moves east, clear of the door swing. The 1300 mm-deep entrance porch now projects 300 mm beyond the balcony, with no separate canopy. The R11 lot of 140.4182 m² and two side-by-side parking bays remain. Cantilever capacity, connections, waterproofing and drainage are unengineered; all dimensions are demonstration assumptions.

[Design and references](docs/house_facade_R13.md) · [Two-floor PDF](output/pdf/house_floor_plans_R10_JP.pdf) · [1F DXF](DXF/house_1f_plan.dxf) · [2F DXF](DXF/house_2f_plan.dxf) · [GLB](GLB/house_3d.glb) · [STEP](STEP/house_3d.step)

## Model day/night and outdoor fixtures (R08-3D)

The 3D viewer now switches between day and night independently of the page light/dark theme. The house adds seven named outdoor fixtures: one entrance wall light, two path lights, two garden lights and two gate-post lights. Choose “Night” and enable “Outdoor lights” for warm illumination; switching off retains the fixture geometry. Hidden categories, interior/structural presets and section cuts disable the corresponding sources. Lighting choices persist and can be shared by URL; day/night switching preserves the camera, furniture and section state.

Fixtures are included in STEP/GLB and retain editable parametric source. All sizes, positions and the 3000 K warm appearance are demonstration assumptions; illuminance, circuits, product weatherproof ratings and installation remain undetermined. Confirmed plans, apartment files and R07 structural files remain unchanged. [Parameters, usage and validation](docs/outdoor_lighting_R08.md).

## Four cities and three structural systems (R07)

Added 12 conditional cases: Tokyo / Osaka City / Kyoto City / Nagoya City × timber W / lightweight steel S / reinforced concrete RC. In “Structural scheme”, choose the city and system to inspect distinct named structural geometry, local review references, and download the corresponding STEP, GLB and case JSON. Official references include applicability, sources and verification dates. [Concepts and regeneration](docs/structural_comparison_R07.md) · [Official regulatory references](docs/regulations_R07.md).

Three independent overlays retain the existing building and user-confirmed plans. City selection changes references; it does not fabricate site-dependent member sizing. All sections are demonstration assumptions. Timber wall/connection checks, thin-wall steel buckling/bracing, RC reinforcement/self-weight, foundations and architectural coordination require further design. Capacity, statutory compliance and approval remain undetermined for all 12 cases. This is not construction-ready structural design.

## Structural layout and storage-use demonstration (R06-3D)

The structural layout introduced in R06 is a **demonstration concept**, with no actual building location specified. The 8190 × 7280 mm outline, two 2800 mm storeys and user-confirmed first- and second-floor plans remain. A physical flat ceiling limits the storage-only attic to **1350 mm maximum finished clear height**. Local use classification, statutory area, soil conditions and building approval remain pending. The height is a design target, not regulatory approval.

The separate `structure` root contains columns, beams, sills, attic joists, hatch headers, roof framing and candidate bearing walls. The “Structural scheme” preset shows timber and foundations while hiding finishes, doors/windows, furniture and roof cladding. Normal exterior and interior presets hide the timber proposal to avoid overlapping representations. Every member size is a demonstration assumption; wall candidates do not establish bearing capacity, seismic rating or calculation results. Original perimeter plinths retain their geometry under a separate `foundation` category. Internal foundation supports follow candidate column lines. Loads, materials, sizes, joints, reinforcement and soil capacity remain uncalculated.

Downloads include `DXF/house_structural_scheme.dxf`, `output/pdf/house_structural_scheme_R06_JP.pdf` and `output/review/engineering_inputs_R06.json`. The JSON records pending site, soil, load, material and regulatory inputs; it is not a calculation report. Source and STEP/GLB retain editable named structure. Construction use requires a Japanese architect to complete local compliance review, structural calculations, building approval and construction supervision. The apartment remains independent.

## Foundation, fence and yard (R22-SITE-P02)

Independent `foundation`, `yard` and `fence` groups add a conceptual raft foundation with perimeter stem walls, entrance supports and a lower step, gravel, parking paving and wheel stops, three narrow lawns, two side-by-side parking bays with all shrubs removed, and fences with actual gaps between slats. The exterior preset shows the site; interior presets hide it. Each category can be hidden or viewed alone. Section heights remain measured from the first-floor finished datum, Z=0.

All added dimensions are **demonstration assumptions**: a **10190 × 14780 mm lot (150.6082 m² geometric area)**, outdoor grade at **Z=-500 mm**, a 150 mm raft, 140 mm perimeter stem walls, and two **3000 × 6000 mm side-by-side parking bays**. The 1200 mm-high fence has 24 open panels, 26 posts and 26 footings, with clear southern vehicle/pedestrian openings of 6075/1800 mm. Grade, lower step, existing step, existing porch and entrance floor are at -500/-330/-160/-25/0 mm. Dimensions, planting and materials are editable in `src/lib/site_geometry.py`; reinforcement, bearing capacity and ground treatment have not been designed.

R05 originally contained 537 named bodies after adding the site. The historical export in this section contained 891 named leaf bodies; see current export validation for today’s count. The supplemental `DXF/house_site_plan.dxf` and `output/pdf/house_site_plan_R05_JP.pdf` use A3, a 1:100 site plan and a labelled 1:25 conceptual foundation section, with editable text and dimensions. This historical revision retained the approved floor drawings and updated the attic drawing to R06. [Parameters and scope](docs/site_R11.md).

```bash
.venv/bin/python src/generate_site_plan.py
CADGEN_DAEMON=0 .venv/bin/python src/house_3d.py
.venv/bin/python checks/validate_3d.py
.venv/bin/python checks/validate_site.py
```

## Storage attic (R06-3D)

The attic remains inside the R03 gable envelope, with user-confirmed first- and second-floor boundaries unchanged. The attic interior preset shows floors, lining/knee walls, storage and hatch guardrails. Hide the deployed access ladder separately. It occupies the second-floor hall; hiding it does not simulate mechanical folding.

All dimensions are **demonstration assumptions**: a 3680 × 6880 mm deck, clear 1200 × 650 mm hatch and 24.5384 m² geometric projection after subtracting the opening. The previous 200 mm concept ceiling panel is replaced by a 24 mm subfloor at Z=5576–5600 mm. The 18 mm finish remains at Z=5618 mm. A physical flat ceiling with its underside at Z=6968 mm and 50 mm thickness limits maximum clear height to 1350 mm; deck-edge height is approximately 1233.93 mm. Space above the ceiling is excluded from usable storage. The upper standing area has approximately 1350 mm minimum headroom, showing low storage access only; actual ladder products, safe operation, insulation, ventilation and ceiling suspension remain undesigned.

Parameters are in `src/lib/attic_geometry.py`. Current `DXF/house_attic_plan.dxf` retains editable text and dimensions. The current supplement is `output/pdf/house_attic_plan_R06_JP.pdf`, A3 at 1:50 with an east–west section. The R04 PDF and notes remain historical and do not describe current headroom. The fixed ceiling is only a candidate treatment. Local measurement of the finished ceiling and residual cavity, and storey classification, remain pending; adding a ceiling alone does not establish area or storey exemption. Neither 1350 mm nor 24.5384 m² establishes local regulatory recognition. These attic and floor-plan notes record the earlier scheme; use the manifests above for current revisions.

```bash
.venv/bin/python src/generate_attic_plan.py
CADGEN_DAEMON=0 .venv/bin/python src/house_3d.py
.venv/bin/python checks/validate_3d.py
```

## Contemporary Japanese house exterior (R03-3D)

The house uses warm-white siding, a timber-tone entry door, a charcoal gable roof and black window frames. New named solids include roof standing seams, a ridge cap, bargeboards, soffits, gutters, floor-specific downpipes, a balcony sheltering the entrance and a porch, and individual sill flashings. Continuous siding covers the slab edges. Exterior dimensions, colours and texture repeat sizes are demonstration assumptions. The 8190 × 7280 mm finished building body, two 2800 mm storey heights, user-confirmed room layout and door/window rough openings are retained.

Parametric sources are `src/lib/exterior_geometry.py` and `src/lib/exterior_materials.py`. New components belong to the existing external-wall, door, window and roof categories, with Chinese, Japanese and English names, selection, visibility and section support. STEP contains solids and colours; GLB also embeds original siding and timber textures. [Official Nichiha, KMEW and YKK AP references](references/japanese-house-exterior.md) informed the design; no manufacturer photographs, textures or CAD models are redistributed.

## Furniture and detailed fixtures (R02-3D / A02-3D)

Both layouts now have a “Furniture” checkbox above the 3D canvas, enabled by default. Beds, sofas, coffee tables, dining tables/chairs and TV consoles have individual names under each floor’s `F#:furniture` group. Toggle them together or hide/isolate one floor’s furniture in the component tree. The toggle preserves the active floor, camera and section height; furniture choices also survive view preset, language and theme changes.

`F#:fixtures` includes detailed bathtub interiors, washbasins and taps, mirrors, toilets, washing-machine doors, kitchen sinks and hobs. Wood, fabric, ceramic, metal and glass have distinct colours and surface roughness; a locally generated studio environment supplies reflections. Furniture and fixtures are included in the downloadable STEP / GLB. Existing annotated plans keep their user-confirmed layout and do not change with the 3D furniture toggle.

All shapes are original parametric geometry generated by `src/lib/furniture_geometry.py` and `src/lib/fixture_geometry.py`. Public product information informs dimensions and shape only. No manufacturer model is imported or redistributed, and the geometry does not establish product selection or installation suitability. See [reference sources and scope](references/interior-furnishings.md).

## Loading and controls

Online models use lossless GZIP transport: the house shrinks from 11.85 MB to 4.65 MB and the apartment from 5.21 MB to 2.30 MB (decimal MB). Decompressed bytes match the original GLB exactly. Missing compressed files or browsers without decompression support fall back to the original GLB; downloads retain the original files. Structural overlays also support compression, deadlines and cancellation. This reduces transfer size; it does not establish a rendering frame-rate improvement.

Section controls appear first in the sidebar. Search components by Chinese, Japanese or English names and original IDs, or expand/collapse all groups. Search filters only the list; floor checkboxes still affect the entire floor. On mobile, the component list starts collapsed. Structural notes and parameters open on demand while visibility and selection state remain intact.

## Online viewer

[Open the house CAD viewer](https://kai987.github.io/text-CAD/). Above the canvas, switch between the complete exterior, first-floor interior, and second-floor interior. The component tree controls the visibility of floors, external walls, partitions, slabs, doors, windows, storage, stairs, and the roof. Click a name or a 3D component to highlight it and inspect its name in the selected language. Use “Only” to show only the selected category and the top presets to restore visibility. The browser also supports rotation, zoom, and horizontal section cuts. The plan page initially shows rooms and dimensions, with an option to display the complete A3 sheet. It supports vector zoom and editable DXF downloads. The files page provides STEP, GLB, DXF, PDF, and parameter notes.

On entry, the selected layout’s 3D model and all floor plans load in parallel, including when the initial page is a plan or downloads. Tab changes reuse parsed drawings and retain the 3D camera, section and selection state. Changing layouts releases the previous 3D scene and prepares the new layout. Loading messages remain visible during the first download.

The language selector supports **简体中文, 日本語, and English**. Chinese is the default when no selection has been saved. Your choice is saved in the current browser and restored on your next visit. Interface text updates immediately while preserving the current page, floor, camera, section cut, component visibility and selection, and plan zoom. The web room table uses translated room names. Japanese labels in the original CAD, PDF, and SVG drawings, and original component names, remain unchanged. The links above switch between the repository’s README language versions.

The header’s “Color mode” selector offers Auto, Light, and Dark. The first visit follows the operating system’s appearance, and your choice is saved in the current browser. Auto continues to track system appearance changes. Switching preserves the camera, component visibility and selection, section height, and plan zoom. Dark mode changes the interface and 3D background; the original CAD, PDF, and SVG drawing sheets stay white for readability, and printed files are unchanged.

The web app is in `web/` and uses React, TypeScript, Three.js, and Vite. It does not require the local Python viewer. It reads the generated GLB directly without changing CAD geometry. STEP and DXF are available as original-file downloads. Online plans use SVG converted from the original PDF, with all text converted to glyph outlines so that visitors do not need Japanese or Chinese fonts. The complete sheet content is retained; the focused plan view uses a cropped viewport of the same SVG. Overall dimensions in both directions, room names, door references, door swing arcs, and the north arrow are preserved. The model retains the original `F1`, `F2`, `stairs`, and `roof` nodes and eight component categories within each floor. Original names are restored through the GLTFLoader node-index mapping. Phones support touch rotation and zoom. Browsers that cannot run WebGL show a static preview matching the current preset.

Use Node.js 24 or a later compatible version:

```bash
cd web
npm ci
npm test
npm run dev
# Production build and local preview
npm run build
npm run preview
```

The Rust/WASM geometry core is in `rust/section-caps/`. Section caps and CAD outlines for walls, cladding and gables run in a dedicated Worker by default. Three.js rendering buffers stay on the UI thread; the Worker receives independently copied geometry registered once. Rapid section-height changes retain one running batch and only the latest pending height; stale results are discarded. Switching models terminates the previous Worker. WASM or Worker initialization, communication and calculation failures or timeouts fall back to TypeScript. Existing `section=wasm` links remain compatible; `section=typescript` explicitly selects the original algorithm for comparison and persists across model and plan navigation. Changing the engine does not alter the CAD, plans, camera or component names.

Rust computes in `f64` and returns `f32`. Parity checks cover holes, cabinet caps, stair openings, normals, world transforms and coplanar wall seams. The benchmark uses the current house GLB and its first-floor finished datum, measuring direct TypeScript/WASM section and CAD-outline work separately. Node timings exclude Worker transfer and queueing, network, image decoding and GPU rendering, so they do not establish a browser frame-rate improvement. Run the following in `web/`; ordinary tests and publishing use committed WASM and do not require Rust.

The current model was measured locally with Node 23.7.0 on macOS arm64 after 30 warmup batches and across 150 trials. Each section batch processes 745 opaque meshes at four heights; median time including cap edges was 32.259 ms for TypeScript and 30.781 ms for Rust/WASM. A batch of 24 wall outlines took 2.500 ms and 0.886 ms respectively. These measure direct algorithm calls; UI-thread load also depends on Worker scheduling and rendering.

```bash
npm run bench:sections -- --edges
# Regenerate after changing the Rust core; uses pinned Rust 1.93.0
cargo install wasm-bindgen-cli --version 0.2.114 --locked
npm run build:wasm
npm test
npm run build
```

`build:wasm` runs native Rust tests and generates WASM/JS bindings plus source and output hashes. Ordinary tests and builds reject stale artifacts. A separate Rust workflow runs native tests, Clippy, and WASM compilation. The benchmark accepts `--output /absolute/path/result.json` to save its results.

### Native Rust spatial checks for Python

`rust/spatial-core/` connects to Python through PyO3. A Rust BVH batches bounding-box candidate filtering for furniture footprints, door swings, wardrobe approaches, kitchen working areas, paths and rooms. Shapely/GEOS still evaluates actual overlap areas and room coverage, preserving the existing semantics for boundaries, holes and tiny area thresholds. Structural components likewise use Rust candidate filtering followed by exact BRep intersections in the CAD kernel. Rust does not directly calculate polygon areas or coverage. Parametric modeling, STEP exports and DXF annotations retain the existing Python workflow. Dimensions, clearances and engineering conditions remain demonstration assumptions; switching computation engines does not certify structural or regulatory compliance.

Support checks for beams, columns, foundations and attic components now also use Rust contact candidate filtering, including touching faces and candidates within a 0.001 mm tolerance. The CAD kernel still computes final distances and shared face areas. Each check run caches immutable shapes' bounds and faces and preserves component order. This round compared the complete original reports: all 910 checks for the timber source model and all 2,987 checks for the saved W/S/RC models were identical.

GLB checks now read binary positions, normals and triangle indices directly. Rust validates finite values, index ranges, buffer spans and decoded bounds, which are compared with declared POSITION bounds. The supported profile covers the project's dense float32 triangle exports, interleaved buffers and all three unsigned index widths; sparse, compressed or other primitives produce explicit errors. Zero-area triangles are diagnostic entries. The audit does not assess manifold topology, normal direction or structural safety. The five existing GLBs contain 1,568 meshes, 373,811 vertices and 587,954 triangles; full Rust and independent Python decoder reports match exactly.

Build and verify from the repository root:

```bash
.venv/bin/python src/build_spatial_native.py
.venv/bin/python -m unittest checks/test_native_spatial.py checks/test_furniture_native.py checks/test_structural_native.py checks/test_contact_native.py checks/test_glb_native.py -v
cargo +1.93.0 test --manifest-path rust/spatial-core/Cargo.toml --locked
.venv/bin/python checks/validate_glb_native.py --backend rust --report /tmp/glb-audit.json
.venv/bin/python checks/benchmark_native_spatial.py --output /tmp/spatial.json
.venv/bin/python checks/benchmark_mesh_native.py --output /tmp/mesh-audit.json
```

`TEXT_CAD_SPATIAL_BACKEND` selects the candidate-filtering and GLB numeric-audit backend: `auto` (default; fall back to Python if the native extension is unavailable or cannot process the input), `python` (require Python), or `rust` (require native computation and raise an error on failure without fallback). For example: `TEXT_CAD_SPATIAL_BACKEND=rust .venv/bin/python checks/validate_furniture.py`. The GLB CLI also accepts `--backend`; by default it reads the five models and only writes a report when `--report` is specified. The extension binary is specific to the local platform, architecture and Python version. Local binaries and their source/output hash manifest are ignored by Git. Rebuild after changing the sources or bindings; an extension with a mismatched API, Python version or hashes is not loaded. The loader caches per process, so restart Python after rebuilding.

Local measurements on macOS arm64 with Python 3.13.14 used five warmups and 30 trials. Median times for complete furniture clearance reports include geometry preparation and binding overhead:

| Layout | Original Shapely (ms) | Batched Python (ms) | Rust-filtered GEOS (ms) |
|---|---:|---:|---:|
| House first floor | 3.6260 | 1.1742 | 1.1290 |
| House second floor | 2.2451 | 1.0251 | 1.1511 |
| Apartment | 6.8717 | 2.1705 | 1.7361 |

Small cases are not universally faster: the second-floor hybrid is slightly slower than batched Python. A synthetic test with seed 41007, 10,000 bounding boxes and 100 queries measured medians of 296.1490 ms for Python and 13.4709 ms for Rust, approximately 22 times faster including binding, BVH construction and query overhead. This does not establish a whole-CAD or browser speedup. The [native CI workflow](.github/workflows/rust-spatial.yml) builds the extension, rejects skipped mandatory native checks, then compares complete reports. Consult GitHub Actions for remote run results.

A separate GLB numeric-audit benchmark on the same platform used three warmups and ten trials. Files were read before timing. Median times below include JSON parsing, layout validation, numeric scanning and declared-bound checks; they exclude file reads, CAD generation and GPU rendering:

| GLB file | Python (ms) | Rust (ms) |
|---|---:|---:|
| house_3d.glb | 695.7725 | 32.4407 |
| apartment_2ldk.glb | 507.5495 | 11.0522 |
| structure_W.glb | 15.1299 | 6.3503 |
| structure_S.glb | 37.0454 | 11.6927 |
| structure_RC.glb | 3.5962 | 1.2933 |

This round passed 53 local Python tests, 15 Rust tests, fmt and Clippy under both feature configurations. Contact-filtering report parity is verified; a separate controlled performance benchmark has not been established for that path. CAD, drawings and existing acceptance reports were not regenerated for this migration.

Development and builds copy the current manifest of CAD, drawing, and reference assets from the repository, including vector previews for both floors, and generate a SHA-256 manifest. The production build verifies the copies again. Vector metadata also records the source PDF hash, SVG hashes, and annotation bounds within the crop. Builds fail if the source PDF has changed or an SVG does not match, requiring conversion first. `web/public/artifacts/`, derived data, and `web/dist/` are not committed to Git.

After changing the design, regenerate CAD and PDF and complete the relevant checks before updating vector previews. The converter uses Python locally; the GitHub Pages build reads the committed SVG files directly:

```bash
uv pip install --python .venv/bin/python PyMuPDF==1.26.7
.venv/bin/python web/scripts/generate-plan-svg.py
```

Commit `output/vector/house_1f_plan.svg`, `house_2f_plan.svg`, and `web/src/plan-preview-metadata.json`, then rebuild. The current crop and required labels correspond to the user-confirmed 8190 × 7280 mm demonstration design. Recheck the crop and annotations if the plan dimensions or sheet layout change.

On pushes to `main`, `.github/workflows/pages.yml` installs dependencies, runs model-control tests, checks TypeScript, builds the app, verifies file hashes, and publishes to GitHub Pages. Online dimensions remain demonstration assumptions. Outstanding structural and service-design items are listed below.

## Added 2LDK apartment concept (A01)

[Open the apartment](https://kai987.github.io/text-CAD/?model=apartment&view=3d). The header selector switches between the existing two-storey house and the apartment. The apartment opens with an interior section view and offers whole-unit, ceiling, balcony and fixture controls. Its single-floor plan, downloads, room areas and notes follow the selected model; language and appearance preferences are retained. The apartment also uses the Rust/WASM Worker by default; append `&section=typescript` to compare the original algorithm.

The **7800 × 8400 mm outline (65.52 m²)**, **2800 mm storey height** and **2500 mm clear height** are demonstration assumptions. The 65.52 m² figure is the outer rectangular footprint, **not net internal area or legally defined exclusive area**. Clear room polygons total **56.54 m²**, including furniture footprints. The south balcony slab has a separate **11.70 m²** projected area (7800 × 1500 mm). This is one apartment unit; the complete building, shared corridor and neighbouring units are outside the model.

The north entrance connects through a hallway to two bedrooms, the toilet, wash/changing room and south-facing LDK. The bathroom is accessed through the washroom; storage and the south balcony are accessed from the LDK. Plans include opening dimensions, door directions, clear room dimensions and areas. DXF text and native dimensions remain editable. Orientation, wall thicknesses, furniture, fixtures and opening sizes are assumptions; structure, services and regulatory compliance require further professional review.

- Generator: `src/apartment_2ldk.py`; plan and geometry parameters: `src/lib/apartment_plan.py`, `src/lib/apartment_geometry.py`.
- 3D: `GLB/apartment_2ldk.glb`, `STEP/apartment_2ldk.step`; groups: `F1` (unit interior), `ceiling`, `balcony`, with equipment under `F1:fixtures`.
- Plans: `DXF/apartment_2ldk_plan.dxf`, `output/pdf/apartment_2ldk_plan.pdf`, `output/vector/apartment_2ldk_plan.svg`.
- Parameters and drawing provenance: `output/review/apartment_2ldk_manifest.json`, `output/review/apartment_2ldk_preview.json`.

```bash
.venv/bin/python src/apartment_2ldk.py
.venv/bin/python checks/validate_apartment.py
cd web
npm test
npm run build
```

The apartment is generated and checked independently of the house. Generation requires the Python dependencies in `requirements.txt`; web publication consumes committed CAD, PDF and vector assets.

## Files

- `src/lib/house_plan.py`: shared millimetre parameters, clear room boundaries, walls, door and window openings, furniture placeholders, and assumptions for both floors.
- `src/generate_plans.py`: ezdxf generation of editable TEXT / DIMENSION annotations and house plans, plus a two-page landscape A3 review PDF at 1:50.
- `src/lib/jp_drafting.py`, `src/lib/jp_sheet.py`: adapted layer names, paper text heights and lineweights, and the shared A3 frame, title block, area table, and notes.
- `DXF/001D0PL2-1FPLAN.DXF`, `DXF/002D0PL2-2FPLAN.DXF`: floor plans with filenames adapted to the R02 naming rules.
- `DXF/house_1f_plan.dxf`, `DXF/house_2f_plan.dxf`: R2018 DXF, millimetres, model space at 1:1.
- `output/pdf/house_floor_plans_R10_JP.pdf`: current floor plans, frames, title blocks, area tables, and assumptions. Print at actual A3 size without automatic scaling. The R01 PDF is retained as a historical version.
- `docs/tokyo_cad_standard_mapping_R02.md`: source-standard sections and pages, residential adaptations, and items outside the scope.
- `checks/validate_jp_drafting.py`, `output/review/validation_jp_drafting.json`: checks of saved layers, text heights, colours, lineweights, native dimensions, and paper space.
- `output/review/design_manifest.json`: machine-readable parameters, all assumptions, and room areas.
- `checks/validate_plans.py`: checks of the current layout geometry, doors, stairs, and saved DXF files.
- `output/review/validation.json`: actual check results and unverified items.
- `src/lib/house_geometry.py`: 3D parameters using the user-confirmed plans, wall apertures, slabs, gable roof, doors, windows, and U-shaped stairs.
- `src/house_3d.py`: 3D assembly entry point for regenerating STEP and GLB.
- `STEP/house_3d.step`: precise millimetre solids, named by `F1`, `F2`, `stairs`, `roof`, and component. The adjacent `.step.json` stores CADgen viewer materials and other metadata.
- `GLB/house_3d.glb`: standard glTF 2.0 in metres with Y up, preserving component names and hierarchy for viewing and editing in Blender and other tools.
- `output/review/house_3d_assumptions_R01.json`: 3D demonstration parameters and specific assumptions.
- `checks/validate_3d.py`, `output/review/validation_3d.json`: checks of saved STEP solids and GLB units, names, hierarchy, and related properties.

## Previous plan (R01/R02 history)

Coordinates use X east and Y north. The south entrance and north direction are demonstration assumptions; no site or road information has been supplied.

First floor: an LDK living/dining/kitchen space to the south (20.17 m²), entrance and shoe storage to the southeast, bathroom, wash/changing room and pantry to the north, toilet to the east, and stairs to the northeast. The bathroom is entered through the wash/changing room.

Second floor: main bedroom (10.45 m²), bedroom 2 (L-shaped, exact area 8.895 m²), bedroom 3 (9.17 m²), storage room, toilet, and shared corridor. The toilet is entered from the north side of the corridor without passing through a bedroom. The original drawing labels are 「主寝室」「洋室 2」「洋室 3」「納戸」.

Toilets and stairs align between floors. The northeast U-shaped stairs have 16 risers at 175 mm, 260 mm treads, a clear width of 900 mm per flight, and a 900 mm intermediate landing. The reserved stairwell is 1,900 × 2,720 mm. The second-floor slab has an opening for the complete stairwell.

All visible DXF layers use ACI 7, with geometry inheriting colour through ByLayer and no fixed RGB. CAD viewers display white on dark backgrounds and black on light backgrounds, keeping room labels, door references, and furniture text readable. The PDF uses black lines and text on white. Changing the background does not require regenerating the model.

## R02 drafting-standard adaptation

The drawings adapt common provisions of the [Tokyo Metropolitan Government Construction Bureau CAD Drafting Standard, April 2024](https://www.kensetsu.metro.tokyo.lg.jp/documents/d/kensetsu/000067788). This document governs civil engineering. The house concept adopts its common drafting rules; the mapping record explains each decision and its source section. This does not establish compliance with all residential construction-drawing or electronic-delivery requirements.

Landscape A3 at 1:50 is retained. The standard normally uses A1 but allows other A-series sizes as appropriate. Margins are 7.5 mm on all sides, with a 0.70 mm frame line. A 60 × 45 mm title block sits at the bottom right and uses a Japanese-era date. General geometry uses 0.13 / 0.25 / 0.50 mm lineweights; dimension lines use 0.13 mm. Paper text heights are 3.5 mm for room names, 2.5 mm for dimensions and areas, 1.8 mm for small notes, and 5 mm for titles. Model-space text heights are 50 times their paper heights.

Layers such as `D-STR-WALL` and `D-STR-DIM` follow the responsibility / drawing-object / drafting-element naming structure. The meanings of added residential elements are recorded. Native DIMENSION entities and text remain editable.

The frame and title block are in the DXF’s **`JP_A3_1_50` paper-space layout**, with a locked 1:50 viewport. The PDF shows the complete sheet. The text-to-cad browser viewer displays model space, so it does not show the paper-space frame. Legacy-name DXFs and the DXFs using the adapted naming rules have identical content, and existing viewer links remain usable.

SXF(P21/P2Z), DRAWING.XML, and electronic-delivery folders have not been produced. Existing 3D STEP and GLB files are unchanged. STEP and the SXF(P21) format used for 2D electronic delivery are different formats.

## R01/R02 assumptions and unresolved items (history)

These describe the initial scheme. Use the model catalog and drawing metadata above for current R22 dimensions and room layouts.

1. The 7,280 × 7,280 mm outline and 2,800 mm storey height are user-specified **demonstration assumptions**.
2. External walls at 180 mm and internal walls at 100 mm are placeholders, not a designed timber structure or building assembly.
3. Room annotations use clear dimensions inside walls. Areas include furniture footprints. Stair areas describe the reserved stairwell, including the second-floor opening. The rounded 53.00 m² per floor and 106.00 m² total describe only the geometric outline area and cannot be used directly as statutory building or floor areas.
4. Door widths represent drawn openings before deducting frames. Bedroom doors swing into the rooms. Sliding doors are shown as placeholders that retract into wall pockets; actual pockets, hardware, and clear opening widths require further detailing.
5. The user-confirmed toilet layout is compact at 900 × 1,700 mm. The pantry has a 350 mm shelf placeholder on one side, leaving a 730 mm passage. It is not treated as a main circulation route.
6. The bathroom and wash/changing room are each 4.95 m², retaining the user-confirmed allocation.
7. Furniture, kitchen units, bathtub, sanitary fixtures, and windows are dimensional placeholders, not selected products. Storey height is not clear room height.
8. Additional 3D assumptions: slabs 200 mm thick; door openings 2,100 mm high; large windows with a 900 mm sill and 1,300 mm height; small windows with a 1,500 mm sill and 600 mm height; gable roof pitch 30°, eaves projection 450 mm, and vertical roof thickness 150 mm. These are not finalized construction assemblies.
9. Structure, site constraints, building services, statutory areas, and building-code compliance are unverified. Actual stair headroom must be checked after slabs, beams, and finishes are determined.

The 3D finished-floor datums are Z=0 and 2,800 mm, with slabs below those datums and a provisional clear wall height of 2,600 mm. R06 uses a 24 mm attic subfloor below Z=5600 mm and a separate timber structural proposal. The intermediate landing is 200 mm thick. Each half-flight has seven complete 260 mm treads; the landing and second-floor surface form the respective eighth risers. Stairs use conceptual stepped solids. Handrails, stair beams, and structural connections require further design.

Walls retain the material above doors and below and above windows. Openings reuse the user-confirmed plan positions. 3D door leaves are shown closed, while plan doors show their opening direction. Shoe storage and other cabinets are named dimensional placeholder solids.

## Regenerate and view

```bash
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python src/generate_plans.py
.venv/bin/python checks/validate_plans.py
.venv/bin/python checks/validate_jp_drafting.py
.venv/bin/python src/house_3d.py
.venv/bin/python checks/validate_3d.py
.venv/bin/python -m playwright install chromium
CADGEN_DAEMON=0 .venv/bin/cadgen dxf snapshot DXF/house_1f_plan.dxf output/review/house_1f_cad.png --appearance light
CADGEN_DAEMON=0 .venv/bin/cadgen dxf snapshot DXF/house_2f_plan.dxf output/review/house_2f_cad.png --appearance light
.venv/bin/cadgen viewer --host 127.0.0.1 --json --detach
```

The last command returns the actual viewer URL. Open `URL?file=DXF%2Fhouse_1f_plan.dxf`, `URL?file=DXF%2Fhouse_2f_plan.dxf`, `URL?file=STEP%2Fhouse_3d.step`, or `URL?file=GLB%2Fhouse_3d.glb`. The viewer is read-only. After changing plan or 3D parameters, rerun the corresponding generator and checks. The STEP component tree can show or hide individual floors, walls, slabs, doors, windows, stairs, and the roof.

A background snapshot worker was observed to omit repeated text. The transient-worker commands above generated complete text. Original PDF and DXF TEXT entities have also been checked independently.

Set `TEXT_CAD_CJK_FONT` to the absolute path of a Japanese-capable TTF when generating drawings. The current house floor plans, river, towers and Seto bridge DXFs use the bundled `kst32b` stroke font in LibreCAD. TrueType-capable CAD readers use the TTF recorded in the text style when installed. To print the house plans with their frames and area schedules, use the supplied A3 landscape PDF or the `JP_A3_1_50` layout in a CAD reader that supports paper space.

## text-to-cad workflow

The project follows the official [CAD](https://github.com/earthtojake/text-to-cad/blob/main/skills/cad/SKILL.md) and [DXF](https://github.com/earthtojake/text-to-cad/blob/main/skills/dxf/SKILL.md) guidance, with the runtime pinned to `cadgen[snapshot]==0.7.11`. The referenced upstream source revision is `8d795f56343edce7ef6b9413e02f7a92318f8229`; local reference material is in `.tools/text-to-cad/`.

The official `@dxf` output contract targets manufacturing geometry and converts text to outlines. As authorized by the user, this concept therefore uses ezdxf directly for editable architectural plan text, dimensions, and door/window layers, followed by cadgen checks and viewer review.

## Further design work

These files form a parametric concept model. The actual site, structural system, wall and roof assemblies, door and window products, sliding-door pockets, stair handrails, and building services require further design. The model cannot be used as construction drawings until the relevant professional checks are complete.

### CAD release checks and model recovery

This earlier optimization used R13; R14 subsequently reflects the layout. Key measurements in all three languages are rendered from exported model parameters, including storage heights, stairs, floor-height glazing, wall thicknesses and clear balcony area.

- Rebuild the current house/apartment catalog and validate it: `.venv/bin/python src/cad_pipeline.py --regenerate`.
- Check source/output provenance before validating saved artifacts: `.venv/bin/python src/cad_pipeline.py --validate`.
- Fast publication freshness check: `python3 src/cad_release.py`.

`output/review/cad_release.json` records source/output hashes, tools, font and completed generation/validation steps. Web builds reject stale CAD after source changes, and Pages deployment depends on CAD validation. Runtime timestamps in validation reports are excluded from artifact binding. Configure a licensed CJK TTF with `TEXT_CAD_CJK_FONT=/absolute/path/CJK.ttf`; the existing macOS font remains the default. Saved-artifact checks do not require the authoring font, but regenerating drawings does. R05/R06/R10 download paths remain compatibility aliases; the title blocks and manifests identify the actual revision.

The main model reports download progress and enforces a 60-second deadline across download and parsing. Failures offer retry; cancelled requests and late decode results are discarded. After WebGL recovery, the viewer rebuilds while preserving its camera, component visibility, section, day/night and structural choices. An uninitialized camera from an initial download failure is not restored.

These checks establish concept geometry, file consistency and viewer behavior. They do not certify structural capacity, regulatory compliance or construction readiness.

</details>
