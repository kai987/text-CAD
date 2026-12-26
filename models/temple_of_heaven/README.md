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

## Inspect and rebuild

- Choose **South**, **Aerial**, **Eaves**, **Interior** or **Caisson**. Drag to orbit, scroll or pinch to zoom. Use **Layers** to hide the tiled roofs or inspect the timber frame.
- The viewer accepts `?model=temple-of-heaven&view=3d&camera=ceiling`. Other camera keys are `south`, `aerial`, `eaves` and `hall`. The lighting setting accepts `environment=day` or `environment=night`.
- The GLB contains eight named layers, shared radial mesh sectors and embedded textures. It uses metres with +Y up, +Z south and the origin at the court centre. Sky, distant foliage, courtyard approaches, camera presets and lighting belong to the viewer.
- The generator uses Python 3.10+, NumPy, Pillow and a local font containing 祈年殿. T01 uses STKaiti for those three glyphs. Set `QINIAN_FONT` to the path of a compatible CJK font if needed. A different font changes the appearance and checksum. A viewer needs no font files to open the model.

To regenerate the model and the [SHA-256 manifest](manifest.json), run from the repository root in a Python environment with those dependencies.

```sh
python3 models/temple_of_heaven/generate.py
cd web
node --test tests/temple.test.mjs
npm run build
npm run test:e2e -- temple.spec.ts
```

The web build verifies the stored GLB and the three Python sources before packaging them. The visualization has its own manifest and does not change the CAD drawing release.
