# Temple of Heaven · Hall of Prayer for Good Harvests

[Open the GLB](temple_of_heaven.glb) or select **Temple of Heaven · Beijing** in the 3D viewer. The scene covers the circular prayer hall (祈年殿) and three tiers of the Qigu Altar (祈谷坛). The park, gates and other sanctuaries are outside the model.

## Reference and interpretation

The [Beijing Municipal Park Management Center’s hall description](https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html) gives the building and base heights separately. Those measurements determine the vertical scale here.

| Feature | Model dimensions in metres |
| --- | --- |
| Building above the altar | 31.6 |
| Altar height | 5.2 |
| Top of finial above the court | 36.8 |
| Paving diameters, bottom to top | 90.3, 79.3, 68.2 |
| Four central columns | 19.2 high, 1.2 nominal diameter |
| Inner and outer column rings | 12 columns each |

The [park's overview](https://gygl.beijing.gov.cn/whgy/whgy_wsgc/201912/t20191206_885633.html) gives a different overall height of 38 m. T01 uses the detailed breakdown above and interprets the overview's 32 m diameter as the span across the lower eaves. The marble mouldings and stair flights extend beyond the paving diameters.

The [south façade](https://www.mrsmithworldphotography.com/photograph-of-Temple-of-Heaven-6-Beijing-China/WOF_P033_0017) and [interior photographs](https://insideinside.org/project/temple-of-heaven-beijing-china-1406/) guided proportions and color. The roof curves, tile spacing, timber joinery, stone relief, calligraphy, painted motifs, furnishings and lighting are artistic approximations. The reconstruction is for visual study. It has no survey or engineering certification.

## Architectural drawings · T01-D01

[Four A3 sheets](../../output/pdf/temple_of_heaven/qinian_hall.pdf) · [3D STEP assembly](../../STEP/temple_of_heaven/temple_of_heaven.step) · [Textured GLB](temple_of_heaven.glb)

The prayer hall has a single modeled ceremonial floor. The three roof tiers cover the same space. The second plan locates the hall on the concentric terraces.

| Sheet | Subject | A3 scale | Files |
| --- | --- | --- | --- |
| Q–01 | Hall floor, columns, doors and offering furniture | 1:125 | [DXF](../../DXF/temple_of_heaven/temple_hall.dxf) · [SVG](../../output/svg/temple_of_heaven/temple_hall.svg) |
| Q–02 | Terrace plan, stair axes, ramps and roof projection | 1:500 | [DXF](../../DXF/temple_of_heaven/temple_terraces.dxf) · [SVG](../../output/svg/temple_of_heaven/temple_terraces.svg) |
| Q–03 | South elevation and levels | 1:200 | [DXF](../../DXF/temple_of_heaven/temple_elevation.dxf) · [SVG](../../output/svg/temple_of_heaven/temple_elevation.svg) |
| Q–04 | East–west section A–A looking north | 1:200 | [DXF](../../DXF/temple_of_heaven/temple_section.dxf) · [SVG](../../output/svg/temple_of_heaven/temple_section.svg) |

Print the PDF at 100% on A3 landscape. DXF model space uses millimetres at 1:1. Use the named paper layout for the frame and key. Column footprints and terrace edges are editable circles. Text and dimensions are native entities. Level marks use metres relative to the court. A hyphenated sheet reference identifies the matching view. Dimensions in the drawing are rounded to the nearest millimetre.

The STEP uses millimetres with +X east, +Y north and +Z up. It groups 502 solid bodies by architectural function. The roof beds, screen panels, bracket envelopes, balustrades and furnishings are simplified for CAD editing. The STEP contains separate overlapping parts at joints. It models the massing and spatial layout, with no fabrication or structural specification. The GLB carries the detailed surface artwork and individual tile rolls.

## Viewer and source

- Select **Temple of Heaven** and open **Floor plans**, **Elevation**, **Section** or **Downloads**. The viewer supports Chinese, Japanese and English. Printed sheets have Chinese and English annotation.
- Append `?model=temple-of-heaven&view=plan` to the viewer URL. Other view values are `terraces`, `elevation`, `section`, `files` and `3d`. The drawing toolbar provides zoom, fit, PDF and DXF. Drag to pan when zoomed in.
- In 3D, **Open plan** hides the roofs, brackets and ceiling. **Cutaway** removes the southern half of the hall while retaining the floor and terraces. **Isometric** shows the whole assembly in parallel projection. Set `camera=overhead`, `camera=cutaway` or `camera=iso` in the 3D URL. The original camera keys are `south`, `aerial`, `eaves`, `hall` and `ceiling`.
- The GLB contains eight named layers, shared mesh sectors and embedded textures. Its unit is the metre with +Y up, +Z south and the origin at the court centre. Sky, distant foliage, courtyard, camera presets and lights belong to the viewer.
- All models use [hall_geometry.py](hall_geometry.py). The [GLB manifest](manifest.json) and [drawing manifest](cad_manifest.json) bind the two issues by SHA-256. The T01 drawing package is validated separately from the original R22 CAD catalog.

## First-person visit

Choose **Walk through** to start at the offering table. Use the location menu to visit the terraces, south entrance or hall. To start outside and walk in, append `?model=temple-of-heaven&view=3d&walk=court` to the viewer URL. Other stops are `entrance`, `hall` and `altar`.

- **WASD** moves. Drag or click the scene for mouse look. Arrow keys turn and tilt the camera. On a touchscreen, swipe to look and hold the directional buttons to move.
- Face the central censer at the offering table and click it, choose **Offer incense** or press **I**. **F** returns you to the table.
- The visitor dips both hands into a 44 cm basin, rubs the palms together and rinses. The water rises and ripples around the fingers, then settles as the hands lift. The towel folds over the fingertips and backs of both hands. The hands rub in alternating strokes as the skin loses its wet sheen and the cloth darkens. The visitor then takes three sticks, lights them at a lamp and gently waves out the flame. The view turns gently toward the censer and returns to the original angle after the bow. With both thumbs in front of the incense and the index fingers behind it, the visitor raises all three sticks and bows three times while standing. Each standing bow takes four seconds. The view moves in as the left hand presses each stick straight down into the ash, centre first, then right and left as seen by the visitor. The right hand moves the remaining stick aside as the left hand guides the second stick to the right of the centre ember. Each stick follows one continuous approach and stays in the fingers until seated. The visitor steps back, kneels once and bows three times on the cushion before standing. Each bow takes 4.6 seconds, including pauses at the bottom and between bows.
- Each stick measures **21 cm including its red base**. The sticks are spaced 30 mm apart. All three burn at the same rate for **30 minutes from simultaneous ignition** and go out together at the red bases. **Skip animation** places the sticks immediately and preserves elapsed burn time. If skipped before ignition, the 30-minute timer starts when the sticks appear in the censer. **Offer again** starts a fresh sequence.
- **Bow** or **B** lowers your view and brings it back. With reduced motion enabled, the sticks appear directly in the bowl and burn for the same 30 minutes without animated smoke or camera movement.
- Choose **Exit walk** to restore the previous camera and layers. If the mouse is captured, **Esc** releases it and a second **Esc** leaves the walk.

The gestures are optional, illustrative interactions. They do not reconstruct a documented ceremony or imply permission to offer incense at the monument. The virtual incense is cleared when the walk ends and leaves the downloadable GLB, STEP and drawings unchanged.

The viewer uses an articulated, mirrored hand adapted from the [WebXR input profiles](https://github.com/immersive-web/webxr-input-profiles/tree/main/packages/assets) under the [MIT license](../../web/public/licenses/webxr-hand.txt). The rig bends the thumb and finger joints independently. Each arm follows the grip using a two-segment inverse kinematics solve. The sleeve bends around the elbow, and the wrist skin blends into the palm as the grip turns. The viewer bundles the mesh locally. To regenerate the mesh, run `node web/scripts/prepare-temple-hand.mjs /path/to/right.glb` with `dist/profiles/generic-hand/right.glb` from `@webxr-input-profiles/assets@1.0.20`. The script verifies the source hash before welding seams and subdividing the mesh.

From `web/`, run `node --test tests/temple-contact.test.mjs` to sample the animated meshes for contact with the bowl, lamp, sticks and opposite hand. The tests also check the towel, sleeves and wrist and finger motion in key poses. Water contact is intentional. The collision library runs only in tests.

## Regeneration

Use a Python environment with the repository requirements, including build123d, NumPy, Pillow, ezdxf, ReportLab and pypdf. This issue used build123d 0.11.1. Keep the directory structure when extracting the downloadable package. Run the following commands from the project or extracted package root.

```sh
python3 models/temple_of_heaven/cad.py --check
python3 models/temple_of_heaven/cad.py
```

The first command audits the existing issue without changing it. The second regenerates the DXF, SVG, PDF, STEP and checksums. Set `TEXT_CAD_CJK_FONT` to a compatible TrueType font for the print labels. The default is Arial Unicode on macOS. DXF uses the kst32b style for CJK annotations.

If the shared geometry changes, first rebuild the GLB with `python3 models/temple_of_heaven/generate.py`. Set `QINIAN_FONT` to a local CJK font containing 祈年殿 when STKaiti is unavailable. Changing the font changes the appearance and checksum. No external font is required to view the exported GLB or PDF.

With the full repository, run the viewer checks from the web directory.

```sh
cd web
node --test tests/temple.test.mjs
npm run build
npm run test:e2e -- temple.spec.ts
```
