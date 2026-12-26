# text-CAD · 参数化 CAD 与交互式三维模型

**简体中文** · [日本語](README.ja.md) · [English](README.en.md)

在浏览器里走进日本住宅，查看东京两座高塔的钢结构，或剖开北京天坛祈年殿。七个模型都提供可编辑的二维图纸、三维装配体和网页预览。

**[GitHub Pages](https://kai987.github.io/text-CAD/)** · [ChatGPT Sites](https://text-cad-house-viewer.huamengdiqidiguo.chatgpt.site/) · [下载最新版本](https://github.com/kai987/text-CAD/releases/latest) · [CI](https://github.com/kai987/text-CAD/actions/workflows/pages.yml) · [MIT](LICENSE)

[![从海面看南、北备赞濑户大桥](web/e2e/snapshots/desktop/bisan-sea.png)](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea)

## 浏览与下载

点击模型名称打开三维视图。每个 ZIP 都有 GLB、STEP、DXF 和矢量图，可独立下载，无需 Git LFS。

| 模型 | 看点 | 单个文件 | 整套文件 |
| --- | --- | --- | --- |
| [两层一户建](https://kai987.github.io/text-CAD/?model=house&view=3d) · R22 | 三间卧室、储物阁楼、双车位。可切换木造、轻钢和钢筋混凝土方案。 | [DXF](DXF/house_1f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/house.zip) |
| [2LDK 公寓](https://kai987.github.io/text-CAD/?model=apartment&view=3d) · A01 | 约 65 m²。从共用走廊穿过玄关、客餐厅，走到南侧阳台。 | [DXF](DXF/apartment_2ldk_plan.dxf) · [STEP](STEP/apartment_2ldk.step) · [GLB](GLB/apartment_2ldk.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/apartment.zip) |
| [近郊河流](https://kai987.github.io/text-CAD/?model=river&view=3d) · RIVER-R01 | 约 180 m 的示范河段，可对照护岸、步道和人行桥的横断面。 | [DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/river.zip) |
| [东京塔](https://kai987.github.io/text-CAD/?model=tokyo-tower&view=3d) · R12 | 从塔脚拱架放大到钢结构节点，再查看两座展望台。 | [DXF](DXF/tokyo_tower_steel_nodes.dxf) · [STEP](STEP/tokyo_tower.step) · [GLB](GLB/tokyo_tower.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-tower.zip) |
| [东京晴空塔](https://kai987.github.io/text-CAD/?model=tokyo-skytree&view=3d) · R06 | 查看塔身从三角形向圆形过渡的钢管结构和天望回廊。 | [DXF](DXF/tokyo_skytree_structure_zones.dxf) · [STEP](STEP/tokyo_skytree.step) · [GLB](GLB/tokyo_skytree.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-skytree.zip) |
| [濑户大桥](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d) · BRIDGE-R06 | 南、北备赞濑户大桥。观察上下层的公路、铁路和桥下船只。 | [DXF](DXF/seto_ohashi_elevation.dxf) · [STEP](STEP/seto_ohashi.step) · [GLB](GLB/seto_ohashi.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/seto-ohashi.zip) |
| [北京天坛 · 祈年殿](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d) · T01-D01 | 祈年殿与祈谷坛。八个三维视角、四张 A3 图纸和 502 个实体。 | [DXF](DXF/temple_of_heaven/temple_hall.dxf) · [STEP](STEP/temple_of_heaven/temple_of_heaven.step) · [GLB](models/temple_of_heaven/temple_of_heaven.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/temple-of-heaven.zip) |

**图纸与单位**　DXF 和 STEP 使用毫米，GLB 使用米。住宅和河道尺寸是演示假设，地标包含根据资料推定的细节。这些模型适合学习和方案比较，不能用于施工、承载力判定或法规审批。

## 从这里开始

**住宅漫游**　从[一户建客厅](https://kai987.github.io/text-CAD/?model=house&view=3d&walk=living)或[公寓玄关](https://kai987.github.io/text-CAD/?model=apartment&view=3d&walk=entry)开始。点击场景，用鼠标转向、WASD 移动。触屏可滑动转向并按住方向键移动。按 F 操作门或阁楼梯，L 控制房间灯光，V 开窗，C 操作窗帘。按 Esc 释放鼠标，再按一次退出。

**祈年殿**　对照[平面图](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=plan)和[三维剖切](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d&camera=cutaway)，查看 28 根柱子与三重屋面的关系。[四页 A3 图纸](output/pdf/temple_of_heaven/qinian_hall.pdf)含大殿平面、祈谷坛总平面、南立面和东西剖面。[建模依据](models/temple_of_heaven/README.md)

## 本地运行

需要 Node.js 24、npm、Python 3（推荐 3.13）和 [Git LFS](https://git-lfs.com/)。构建网页时要读取东京两座塔和濑户大桥的完整 STEP 文件。已有仓库可在根目录运行 `git lfs pull`。

```sh
git lfs install
git clone https://github.com/kai987/text-CAD.git
cd text-CAD/web
npm ci
npm run dev
```

打开终端显示的 `/text-CAD/` 地址。在 `web/` 下运行 `npm test` 检查网页，运行 `npm run build` 构建，再用 `npm run preview` 预览。

## 开发与验证

Python 生成几何与图纸。React、TypeScript 和 Three.js 负责网页显示。Rust 为剖切、轮廓线和部分空间检查提供加速。只运行网页无需安装 CAD 库或 Rust。

在仓库根目录使用 Python 3.13 和 [uv](https://docs.astral.sh/uv/) 检查现有 CAD 文件。重新生成含中日文标注的图纸时，可用 `TEXT_CAD_CJK_FONT` 指定 TrueType 字体。

```sh
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python src/cad_release.py
.venv/bin/python models/temple_of_heaven/cad.py --check
```

[模型、开发与版本记录](docs/guides/README.md) · [分模型生成](docs/scoped_cad_generation.md) · [验证流程](docs/cad_development_validation.md) · [网页测试](docs/viewer-quality.md) · [打包脚本](tools/package_release.py)
