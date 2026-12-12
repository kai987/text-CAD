# 東京タワー / 东京塔 / Tokyo Tower · LANDMARK-R12

[3D](../GLB/tokyo_tower.glb) · [STEP](../STEP/tokyo_tower.step) · [A3 PDF](../output/pdf/tokyo_tower_sheets.pdf) · [DXF 平面 / Plan](../DXF/tokyo_tower_plan.dxf) · [DXF 正立面 / Elevation](../DXF/tokyo_tower_elevation.dxf) · [DXF 鋼接合部 / Connections](../DXF/tokyo_tower_steel_nodes.dxf) · [R11](tokyo_tower_R11.md)

## 日本語

フットタウンの入口には白い格子状の外装と幅の広い庇、側面には換気口と手すり支柱を設けました。中央の昇降路は階段の踊り場に合わせた銀灰色の外装と斜材で覆い、メインデッキ上は赤白の細かい架構で内部が透けて見えるようにしました。

メインデッキでは白い窓枠がガラス面から出ています。下部に赤い設備層と点検通路、屋上に窓付きの小屋と機器を追加しました。トップデッキの濃色の縁、上部の白い架構、円形設備床の放射状の支えも確認できます。夜景は冬の暖色照明を参考にしています。

各部の寸法や色、機器配置は写真を参考にした推定です。高さ333 m、歴史図に基づくGL125 m・223.55 mと、公式案内の150 m・250 mの区別を維持しています。現況測量、製作図、構造検証には使用できません。

## 中文

入口增加浅色格栅屏、加宽雨棚、墙面通风口和屋顶栏杆立柱。银灰色升降机围护按楼梯平台分段，主展望台上方采用透空的红白色交叉支架。

主展望台的白色窗框凸出玻璃，窗下增设深红色设备层和检修通道，屋顶增加带窗的设备间和机柜。特别展望台增加深色檐口、白色支架和设备平台径向斜撑。夜景参考冬季暖色照明。

总高仍为333 m。历史图纸的GL125 m、223.55 m与官方游客导览的150 m、250 m分别标记。新增细部的尺寸、颜色和设备位置由照片估算，不能用于测绘、加工或承载判断。

## English

The FootTown close-up shows the new pale entrance screen and extended canopy. Rotate toward the sides to inspect the vents and roof railings. The lower lift screen follows the stair landings. Above the Main Deck the exposed inner frame follows the outer tower's paint bands.

Use **Main deck** to inspect the two rows of projecting window frames, the recessed red equipment storey, its two access galleries and the rooftop cabinets. **Top deck** shows the dark rim and the white frame supporting the visual transition to the circular service platform. Night mode uses warm uplighting inspired by the winter display.

The model retains the 333 m tip, the historical drawing controls at GL125 m and GL223.55 m, and separate visitor guidance at 150 m and 250 m. The fitted dimensions, equipment layout, colors and lighting are visual estimates. The model is unsuitable for surveying, fabrication or engineering analysis.

## Model and viewer

The [parameters](../src/lib/tokyo_tower_parameters.py) under `detail.photo_envelope` drive the [envelope pass](../src/lib/tokyo_tower_envelope.py) after the existing steel and grid passes. The named parts feed the STEP, GLB and editable projections. The [manifest](../output/review/tokyo_tower_manifest.json) and [drawing record](../output/review/tokyo_tower_drawings.json) identify the sources and output digests. The viewer combines repeated opaque surfaces by finish and group for display. Glass, lamp lenses and steel connection details retain independent handling.

For a direct view, open the viewer with `?model=tokyo-tower&view=3d&camera=main-deck`. Other presets include `foot-town`, `base`, `grid-transition`, `top-deck` and `spire`. Add `&environment=night` for the evening view. The viewer uses orthographic projection, so the apparent proportions differ from a wide-angle street photograph.

## 写真資料 / 照片参考 / Photo references

| Reference | Visible features |
| --- | --- |
| [Tokyo Tower Open Air Stair Walk](https://www.tokyotower.co.jp/plan/open_air_stair/) | Outdoor stair route from FootTown to the Main Deck |
| [Townphoto street photographs](https://townphoto.net/tokyo/tower.html) · [entrance](https://townphoto.net/tokyo/tow/tow36.jpg) | Entrance screen, canopy and dark upper panels |
| [Main Deck detail](https://tokyo-park.net/wp-content/uploads/Tokyo-Tower9-1.jpg) · [2019 photographs](https://mdai.jp/photo/2019tokyo_tower.html) | White frame spacing, red skirt, roof cabinets |
| [Tokyo Tower upper section](https://www.tokyotower.co.jp/plan/towerpedia/img/img_006.jpg) · [IHI view](https://www.ihi.co.jp/technology/techinfo/contents_no/__icsFiles/afieldfile/2024/01/25/09.PNG) | Shaft density, Top Deck edge and upper white steel |
| [Tokyo Tower illumination](https://www.tokyotower.co.jp/lightup/index.html) | Warm winter lighting reference |

Photographs show different dates and viewpoints. Only links are provided. See [R11](tokyo_tower_R11.md) for the existing grid and structural reference history.
