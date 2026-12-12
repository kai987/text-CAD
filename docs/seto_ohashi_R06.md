# 瀬戸大橋 · 南北備讃瀬戸大橋 · BRIDGE-R06

[海上から見る · Sea level](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea&environment=day) · [夜景 · Night](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea&environment=night) · [吊索节点 · Hanger detail](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=hanger) · [A3 PDF](../output/pdf/seto_ohashi_sheets.pdf)

![South anchorage and the four towers from the sea](../web/e2e/snapshots/desktop/bisan-sea.png)

## 日本語

北・南備讃瀬戸大橋の外観検討用モデルです。海上視点では四国側から4基の主塔とBB7Aを見通せます。橋端でモデルを区切り、範囲外の高架橋は省略しました。

- 両端のアンカレイジに傾斜面、打継ぎ、端面のくぼみと支承を追加しました。海上のBB7Aに重なっていた仮の地形を取り除きました。主塔の脚元には防護材と手すりが付きます。
- 定着部456か所で1か所につき2組4本のハンガーロープを表現しました。塔柱を貫通していた8か所は除外しました。側面図の1:100詳細では手前の2本と芯間800 mmの編集可能な寸法を確認できます。
- 主塔の隅角、トラス格点板、上横桁、3区間の接続トラスと軌道の支持部を追加しました。車、電車、遊覧船はWebだけで動きます。遠景ではロープの束を1本の線で表示し、拡大すると4本に戻ります。

## 简体中文

模型仅覆盖北、南备赞濑户大桥。海上视角从四国一侧望向四座主塔。模型在两座桥的端部截止，未延伸到引桥高架段。

- 按施工资料调整两端锚碇的斜面、分层接缝、端部凹槽与支座。移除原来盖住 BB7A 水中基础的示意地形，增加塔脚防护与栏杆。
- 在 456 处节点分别建立两组四肢吊索，去掉了原来穿过塔柱的 8 处吊索。立面图的 1:100 节点详图显示靠前的两肢，800 mm 中心距可编辑。
- 细化主塔转角、桁架节点板、上横梁、三段连接桁架与轨道支承。网页远景将每束吊索简化为一条线，放大后显示四肢。车辆、电车和游船只在网页中运动。

## English

The sea camera looks along the four towers from the Shikoku end. The model stops at the ends of the North and South Bisan-Seto bridges. The adjoining approach viaducts are outside its scope.

- BB1A and BB7A now have battered faces, course joints, end recesses and bearings. The south anchorage stands in water. The tower footings have tidal bands, protective strips and guardrails.
- Each of the 456 hanger stations has two loops represented by four vertical legs. Eight old stations inside the tower columns were removed. The 1:100 elevation detail shows the two near legs and their editable 800 mm centre spacing.
- The tower corners, alternating truss gussets, upper crossbeams, three connecting truss sections and track beds share the CAD geometry. At a distance the viewer substitutes one line per bundle to prevent flicker. Zooming in restores the four legs. Only the viewer animates the vehicles, trains and boats.

## 出典・仮定 · 来源与假设 · Reference limits

| 部位 / Component | 根拠 / Source | Model interpretation |
| --- | --- | --- |
| 主径間 / Main spans | [北橋](https://www.jb-honshi.co.jp/seto-ohashi/shoukai/6kyou5.html) · [南橋](https://www.jb-honshi.co.jp/seto-ohashi/shoukai/6kyou6.html) | 990 m and 1,100 m. Published tower tops remain T.P. +184 m and +194 m. |
| BB1A / BB7A | [Concrete Journal 24(6), p. 22, Figs. 2–3](https://www.jstage.jst.go.jp/article/coj1975/24/6/24_21/_pdf#page=2) | 71 × 54 m and 76 × 55 m body envelopes. The cuts, seats, courses and offsets from the model ends are approximations. |
| ハンガー / Hangers | [本四技報 143, Fig. 1](https://www.jb-honshi.co.jp/corp_index/technology/technical_report/pdf/143.pdf#page=12) · [川田技報, Vol. 8](https://www.kawada.co.jp/technology/gihou/pdf/vol08/08_ronbun04.pdf) | Both bridges use one representative 74 mm diameter from the 68/74 mm rope types. Brackets and bands simplify the South assembly. |
| ライトアップ / Lighting | [JB本四高速](https://www.jb-honshi.co.jp/customer_index/guide/faq/qa_bridge.html) | The 228 cable fixtures, 26 road lamps, tower washes and distant shoreline are illustrative. The actual lighting schedule and circuit layout are outside scope. |

実測・構造計算・施工用途には対応していません。外观模型未经过测绘与结构验算，不用于施工。This appearance study is unsuitable for structural assessment or construction.

[STEP](../STEP/seto_ohashi.step) · [GLB](../GLB/seto_ohashi.glb) · [平面 DXF](../DXF/seto_ohashi_plan.dxf) · [側面 DXF](../DXF/seto_ohashi_elevation.dxf) · [断面 DXF](../DXF/seto_ohashi_section.dxf) · [Parameters](../src/lib/seto_bridge_geometry.py) · [Manifest](../output/review/seto_ohashi_manifest.json) · [R05](seto_ohashi_R05.md)
