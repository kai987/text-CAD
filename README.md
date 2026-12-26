# 日本建筑、地标与景观参数化 CAD

**简体中文** | [日本語](README.ja.md) | [English](README.en.md)

新增[照片对比、浏览器回归测试与性能测量](docs/viewer-quality.md)，[地标共用目录](docs/model-catalog.md)从CAD清单生成，并支持[按模型隔离生成CAD](docs/scoped_cad_generation.md)。

用于制作和比较日本一户建、2LDK公寓、东京地标、濑户大桥及近郊河流的参数化CAD项目。Python生成可编辑图纸和三维模型，React、TypeScript和Three.js提供网页查看器。Rust负责浏览器剖切与轮廓计算，以及Python端的部分空间检查。

**[在线查看器](https://kai987.github.io/text-CAD/)** · [一户建](https://kai987.github.io/text-CAD/?model=house&view=3d) · [2LDK公寓](https://kai987.github.io/text-CAD/?model=apartment&view=3d) · [近郊河流](https://kai987.github.io/text-CAD/?model=river&view=3d)

## 模型与功能

| 模型 | 当前方案与演示尺寸 | 图纸与模型 |
| --- | --- | --- |
| 一户建 · R22 | 主体8,190 × 7,280 mm，层高2,800 mm。三卧室、储物阁楼、南侧阳台、两个并列车位 | [一层DXF](DXF/house_1f_plan.dxf) · [二层DXF](DXF/house_2f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) |
| 2LDK公寓 · A01 | 外轮廓7,800 × 8,400 mm。两间卧室、LDK、厨卫与阳台 | [DXF](DXF/apartment_2ldk_plan.dxf) · [STEP](STEP/apartment_2ldk.step) · [GLB](GLB/apartment_2ldk.glb) |
| 近郊河流 · RIVER-R01 | 南北投影长度180,000 mm、宽80,000 mm。护岸、步道、人行桥、树木、长椅与照明 | [平面DXF](DXF/river_demo_plan.dxf) · [横断面DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) |
| 濑户大桥双桥 · BRIDGE-R06 | 北桥、南桥主跨分别为 990 m、1,100 m。可查看四座主塔、两端锚碇、吊索节点与公铁双层桁架，切换昼夜观察 24 辆车、4 艘游船和两列四节电车。 | [海上视角](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea) · [平面DXF](DXF/seto_ohashi_plan.dxf) · [立面DXF](DXF/seto_ohashi_elevation.dxf) · [横断面DXF](DXF/seto_ohashi_section.dxf) · [PDF](output/pdf/seto_ohashi_sheets.pdf) · [STEP](STEP/seto_ohashi.step) · [GLB](GLB/seto_ohashi.glb) · [来源与假设](docs/seto_ohashi_R06.md) |
| 东京地标 · 东京塔 R12 / 晴空塔 R06 | 东京塔333 m、展望台150/250 m；晴空塔634 m、展望台350/450 m。参考外观模型 | [东京塔STEP](STEP/tokyo_tower.step) · [GLB](GLB/tokyo_tower.glb) · [晴空塔STEP](STEP/tokyo_skytree.step) · [GLB](GLB/tokyo_skytree.glb) · [晴空塔R06与来源](docs/tokyo_skytree_R06.md) · [地标总览](docs/tokyo_landmarks_R01.md) |
| 北京天坛 · T01 | 祈年殿平面、祈谷坛总平面、南立面、东西剖面及八种三维视角，包括敞顶俯视、剖切和等轴测。 | [PDF](output/pdf/temple_of_heaven/qinian_hall.pdf) · [DXF](DXF/temple_of_heaven/) · [STEP](STEP/temple_of_heaven/temple_of_heaven.step) · [GLB](models/temple_of_heaven/temple_of_heaven.glb) · [参数、参考资料与生成程序](models/temple_of_heaven/README.md) |

查看器支持中、日、英三种语言，提供构件选择和显隐、水平剖切、家具、昼夜与照明、浅色和深色主题。住宅还可比较东京、大阪、京都、名古屋及W造、轻钢S造、RC造的概念方案。CAD使用毫米，GLB使用米、Y轴向上。DXF保留可编辑文字和尺寸，SVG和PDF用于查看与打印。

**全部模型用于方案演示与学习。** 住宅与河流尺寸为演示假设；地标引用公开的主要控制尺寸，未列出来源的外形与构件尺寸为示意假设。不代表结构承载、法定面积、法规适用、河流水理或桥梁安全已经验证。当前住宅尺寸和改订以[图纸元数据](output/review/design_manifest.json)为准，与早期7,280 × 7,280 mm方案不同。

### 一户建第一人称漫游

R22 室内采用浅橡木和暖灰色柜体，搭配亚麻质感沙发、石纹电视背景墙和木百叶帘。餐桌上方设置和纸风格吊灯，二楼三间卧室分别使用不同的点缀色。切换到夜间的客厅，开关室内灯即可对比墙面的间接照明效果。设计参考了[住友林业的木质与灰色搭配](https://sfc.jp/ie/style/detail/4345)和[アーキテックプランニング的餐厅案例](https://www.architec-net.jp/works/article.html?id=12181)。STEP 保留构件颜色，GLB 还内嵌了原创材质纹理。

在三维模型中选择「**第一人称漫游**」，单击场景即可移动鼠标环视，无需按住鼠标。用 **WASD** 按当前朝向行走。按一次 **Esc** 释放鼠标并停留在原地，再按一次 **Esc** 或选择「退出漫游」即可恢复原视图。

如果浏览器不允许锁定鼠标，视角会在三维场景范围内跟随光标。也可拖动环视或用 **Q/E** 左右转向。触屏设备上，长按屏幕箭头移动，滑动屏幕环视。

使用左上角的**房间控制**面板，手机上点击灯光开关旁的按钮即可展开。也可直接点击窗户、窗帘、百叶帘、阁楼换气窗、墙壁开关或灯具。鼠标环视时，将屏幕中央的白点对准目标后单击。

| 快捷键 | 操作 |
| --- | --- |
| **L** | 开关当前房间的照明，包括氛围灯 |
| **V** | 开关最接近视线方向的窗户或换气窗 |
| **C** | 开合该方向的窗帘或升降百叶帘 |

客厅、餐厅和厨房共用一组开关。行走或通过「前往」切换位置时，14 个照明分区分别保持设置。切换「室内灯光」可以统一开关所有分区。退出漫游后，各房间的设置会重置。可动部件仅用于漫游，下载的 CAD 文件保持原样。

靠近门时会自动开门。点击门扇或门洞可以开关门，手动关门后，门会保持关闭，直到你重新打开或走远。用鼠标环视时，将屏幕中央的白点对准目标后单击。

从「入户门」直行上楼，在平台向左折返即可进入「**二楼走廊**」。站在靠近楼梯的一侧，抬头点击天花板上的检修口或按 **F** 放下阁楼梯。选择「爬上阁楼」或再按 **F** 上楼。在阁楼里选择「下到二楼」或按 **F** 返回，再点击梯子或按 **R** 收起。以上操作都可以使用屏幕按钮完成，也可通过「**前往**」直接跳转到各处。

[配置图](DXF/house_site_plan.dxf)标出两个并列的 3,000 × 6,000 mm 车位和独立的 1,500 mm 入户步道。演示地块向南延长了 1,000 mm。[日产 GT-R R35](https://history.nissan.co.jp/GT-R/R35/1904/www-asia.nissan-cdn.net/content/dam/Nissan/jp/vehicles/gt-r/2203/pdf/gt-r_specsheet.pdf#page=2) 和 [丰田 Century SUV](https://global.toyota/en/newsroom/toyota/39708909.html) 使用厂家公布的车身尺寸与轴距，外形为简化示意。静态停放按后视镜折叠计算，车门开启及转弯轨迹尚未验证。道路与远处树木仅在漫游时显示，车辆、室内装修及家具均包含在 [STEP](STEP/house_3d.step) 和 [GLB](GLB/house_3d.glb) 中。

### 2LDK 公寓第一人称漫游

在公寓三维视图里选择「**第一人称漫游**」，从北侧公共走廊开始。点击入户门或按 **F** 开门，沿走廊进入客餐厅。打开南侧任一组移门和对应窗帘，即可走到阳台。「**前往**」提供 13 个位置，包括两间卧室、洗面脱衣室和储物间。支持鼠标环视和触屏操作，也可用 **WASD** 移动，**L** 开关房间灯光，**V** 开关窗户或阳台移门，**C** 开合窗帘或升降卷帘。

公寓有 9 个照明分区，客厅、餐厅和厨房共用一组。公共走廊、窗外景观、灯具、窗帘和饰面仅用于漫游演示。退出漫游后恢复原视图，下载的 CAD 文件保持不变。

## 快速开始

本地开发和普通Web构建需要 **Node.js 24**、npm和用于标准库一致性检查的 **Python 3（推荐3.13）**。确保PATH中有`python3`，或用`CAD_ANALYSIS_PYTHON`指定解释器；无需安装Python CAD依赖或Rust。

首次使用前请安装[Git LFS](https://git-lfs.com/)，执行`git lfs install`；仓库的地标和大桥STEP由LFS保存。已有克隆先在仓库根目录执行`git lfs pull`，再验证或构建。普通克隆会自动还原完整STEP；下载ZIP时请另行确认LFS对象已包含。

```bash
git lfs install
git clone https://github.com/kai987/text-CAD.git
cd text-CAD/web
npm ci
npm run dev
```

打开终端显示的 `/text-CAD/` 地址，在页头选择模型和语言，然后切换平面、三维及文件下载。

测试、生产构建和本地预览继续在 `web/` 中执行。

```bash
npm test
npm run build
npm run preview
```

在 `web` 中运行 `npm run preview` 可直接查看已生成的 `web/dist`。构建时会显示 256 MiB 发布容量上限、剩余空间和占用变化最大的文件。默认对比上一次通过校验的本地构建；CI 使用上一次成功推送到 main 时保存的容量记录。首次运行时建立基线。

## 开发用模型检查与桥梁显示

`.venv/bin/python src/cad_pipeline.py --validate-model --model seto-ohashi` 在临时副本中运行所选模型及公共基础测试；`--dry-run`可查看范围。该模式不更新生产发布记录，发布前仍保留完整验证。[三语使用说明](docs/cad_development_validation.md)

桥梁页面改用从完整构件清单派生的轻量摘要，完整JSON、CAD下载和来源哈希校验保留。海面与岛屿地形可独立显示，隐藏示意地形后仍能保留水面查看基脚。

## 参数编辑与CAD重建

使用Python 3.13和`uv`，以下命令在仓库根目录执行。重新生成图纸需要CJK TTF字体；无法使用默认macOS字体的环境，应将可用字体的绝对路径设置到`TEXT_CAD_CJK_FONT`。

```bash
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
CADGEN_DAEMON=0 .venv/bin/python src/cad_pipeline.py --regenerate
.venv/bin/python src/cad_pipeline.py --validate
```

修改`src/lib/`内的参数后，先确认平面与动线，再重建三维模型。只检查已有产物与源码是否对应，可执行`python3 src/cad_release.py`。Rust重建方式和回退机制见下方详细说明。

## 源码与相关资料

| 路径 | 内容 |
| --- | --- |
| [`src/lib/`](src/lib/) | 住宅、公寓、河流的参数、几何与制图处理 |
| [`src/cad_pipeline.py`](src/cad_pipeline.py) | CAD生成、保存物验证和发布哈希记录 |
| [`DXF/`](DXF/) · [`STEP/`](STEP/) · [`GLB/`](GLB/) | 可编辑图纸、精确实体与具名显示模型 |
| [`output/`](output/) | PDF、SVG、假设、图纸与构件元数据、验证报告 |
| [`web/`](web/) | React / TypeScript / Three.js查看器与测试 |
| [`rust/section-caps/`](rust/section-caps/) · [`rust/spatial-core/`](rust/spatial-core/) | WebAssembly几何计算与可选Python原生扩展 |

[河流说明与参考来源](docs/river_demo_R01.md) · [结构计算准备与面积分析范围](analysis/README.md) · [法规参考资料](docs/regulations_R07.md) · [MIT许可证](LICENSE)

使用上游[text-to-cad](https://github.com/earthtojake/text-to-cad)，建筑图纸的可编辑文字与尺寸由ezdxf生成。依赖库及参考资料遵循各自来源的许可证。

## 东京塔与东京晴空塔


模型选择器新增两个地标，分别使用 `?model=tokyo-tower&view=3d` 和 `?model=tokyo-skytree&view=3d`。支持3D、平面、立面和下载，中日英界面、五类部件显隐和四个标准视角。每塔提供STEP、GLB、三张可编辑DXF和三页A3 PDF；参数、官方依据与示意范围见[三语说明](docs/tokyo_landmarks_R01.md)。这两份是本项目原创的参考外观模型，并非原建筑CAD或实测施工图。

历史记录：东京塔 [R07 塔脚、拱架与塔身轮廓修正](docs/tokyo_tower_R07.md) 将四组主要支腿从地面连续延伸至主展望台下方，平缓收分并区分主材与腹杆；四面拱架采用立面内分开的上下弦、三角腹杆与局部连接，FootTown调整墙面、开窗和屋顶。模型GL130–223.55m的塔身采用平滑收分拟合，相关杆件及特别展望台下方承托随轮廓调整。R06展望台外壳、楼板、玻璃和屋顶保留，包括48面圆形特别展望台及主台27/28m双层外形；H24环形维护平台、双组共300片环形天线、600级外阶梯和20处钢结构节点也保持。局部轮廓、拱深、截面和建筑细部为照片引导的拟合；历史H23屋顶GL223.55m、假设内部楼板220.55m与官方250m案内值分列。部件数量与保存资产哈希见[清单](output/review/tokyo_tower_manifest.json)，提供三张DXF和三页A3图纸；[R06](docs/tokyo_tower_R06.md)保留为历史说明。

[晴空塔 R06](docs/tokyo_skytree_R06.md) 细化三道玻璃窗、银色外墙竖肋、屋顶凹槽、设备平台和螺旋回廊两端的玻璃。选择**塔身设备平台**可查看两座展望台之间的设备。保留 [R05 塔脚格构](docs/tokyo_skytree_R05.md) 和634 m塔高。局部尺寸与设备位置根据照片估算。

东京塔 [R12 外观细化](docs/tokyo_tower_R12.md) 增加入口格栅、升降机围护、红色设备层和屋顶机柜，优化展望台窗框与冬季暖色夜景。选择“入口近景”“主展望台”或“特别展望台”查看。新增细部尺寸按照片估算。

[R11 主展望台下方面格网衔接](docs/tokyo_tower_R11.md) 将模型GL80–120m区段续接为与40–80m相同的四列网格，替换旧整面大X与过密短横杆，并在80m边界对齐节点。必要的114m模型支承独立保留；R10整体主脚、拱架和展望台等既有控制继续使用。新增三语“80 m 格网衔接”正面近景，直接查看实际上下网格。分格、截面和接合仍为演示假设，具名部件数以[当前清单](output/review/tokyo_tower_manifest.json)为准。[R10](docs/tokyo_tower_R10.md)、[R09](docs/tokyo_tower_R09.md)及更早说明保留为历史。

<details>
<summary>模型详细说明、改订历史与Rust开发步骤</summary>

## 日本近郊河流示范段 RIVER-R01

新增独立的河流 CAD 与 3D 模型，包含弯曲河道、石护岸、两岸步道、亲水阶梯、人行桥、树木、长椅和灯具。**全部尺寸均为演示假设**：南北投影长度180000 mm、场景宽80000 mm、水面宽18000 mm、水底宽14000 mm、水深900 mm；人行桥跨38000 mm、宽4000 mm，堤顶步道宽3000 mm。河流方向暂设为北向南，桥梁、水理、地基与法规均待核定。

植栽细节采用 `natural_trees_v1`：14株的位置与记录占地半径保留，树干渐细弯曲并具有分枝，树冠形状由树编号固定。STEP保存树干、枝条和椭球簇树冠体量；GLB在相同记录的树冠包围盒及植栽半径内显示弯曲叶片与花簇，网页与下载使用同一GLB。叶冠每株合成一个网格，地面树影仅在模型或显隐变化时重新计算，滚轮可朝指针位置放大细节。

河流查看器新增“自动 / 流畅 / 精细”画质选项，并保存到本机。自动模式按树冠的屏幕尺寸切换远景抽样叶片和近景完整叶片，带切换缓冲以避免缩放时反复跳变；小屏幕或触控设备使用较低像素倍率与阴影分辨率。精细模式始终显示完整叶花。此优化减少绘制量；网页仍预加载完整 GLB，下载文件保留全部细节。

[河川平面 DXF](DXF/river_demo_plan.dxf) · [横断面 DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) · [中日英说明、参数与参考来源](docs/river_demo_R01.md)

本地查看器选择河流，或使用 `?model=river&view=3d`；平面、横断面与文件页分别使用 `view=plan`、`view=section`、`view=files`。DXF保留可编辑文字和原生DIMENSION，A3平面1:1000、横断面1:250；CAD为毫米，GLB为米/Y-up。完整重建使用 `CADGEN_DAEMON=0 .venv/bin/python src/cad_pipeline.py --regenerate`。

当前一户建的图纸与模型版本分别以 [图纸清单](output/review/design_manifest.json) 的 `drawing_revision` 和 [模型清单](output/review/house_3d_assumptions_R01.json) 的 `revision` 为准；公寓版本在 [公寓清单](output/review/apartment_2ldk_manifest.json) 中独立记录。R05/R06/R10下载文件名是兼容路径，实际版本见图签和清单。结构叠加层保留独立的概念版本，不表示已完成承重计算。

## 查看器与发布维护

网页构建时为住宅、公寓和结构叠加模型预生成轮廓线，缓存绑定 GLB 的 SHA-256、Three.js 版本和轮廓算法。显示时按两种透明度合并轮廓绘制，保留原部件的名称、选取、显隐和剖切；缓存缺失或失效时由几何 Worker 计算，Worker 失败后使用原算法回退。剖切几何以独立副本批量传输，渲染缓冲区不被转移。住宅和公寓仅导出最终带命名层级的 GLB，省去会被覆盖的临时静态文件；STEP 和参数化源码保留。

手机上的「场景设置」默认折叠，包含昼夜、灯光、城市和结构选项；常用楼层视图可横向滑动选择。折叠、语言切换及屏宽变化保留模型设置，桌面直接显示设置项。界面版本读取模型清单，本次查看器更新沿用 R22 建筑方案。

本地生成与 CI 保存物检查共用 Python 单元测试清单。Python 和网页构建同时核对 CAD 产物集合及哈希；新增未登记文件会阻止发布，全部检查通过后才写入发布清单。

浏览器仅在场景发生变化时绘制；切到平面图、下载页、画布离屏或浏览器后台时暂停绘制，返回时保留视角并更新。预加载仍继续。公寓查看器只要求公寓文件实际包含的部件，避免共享住宅灯具分类导致加载失败。CAD资源URL携带内容哈希，模型在解析前校验SHA-256；过期压缩模型会尝试原始文件，原始文件不符则进入重试。源码下载链接固定到本次构建的Git提交。

下载列表显示图纸/模型版本及文件大小，支持进度、取消、失败重试；保存前校验大小、SHA-256及格式。不支持解压的浏览器仍可下载STEP压缩包。几何动线报告新增门与房间关联、家具包络及阁楼检修梯展开占用，不能据此推定通行安全或承重/法规合格。[分析方法与边界](analysis/README.md)。

## R22 卫浴与推拉门

二楼推拉门改为关闭状态，保留轨道和拉手；一楼洗面脱衣室使用与二楼相同的600×450 mm盆柜及镜子。浴缸外缘长度1820 mm抵浴室东西内墙，喷头和混水组件移至东墙、靠浴缸东南角。阁楼检修口和照明保持R21位置。所有尺寸为演示假设，防水、给排水与产品选型待设计。

[中文 / 日本語 / English](docs/bathroom_R22.md)

## 历史记录（R21 二层洗面与阁楼检修口）

二楼洗面台沿800 mm墙面居中，两端各留100 mm；两卧室750 mm推拉门显示打开的门扇、轨道及拉手。阁楼检修口向西移535 mm，距储物板面西侧100 mm，床板及吊顶开口、梯子、盖板、护栏和边梁同步移动；二楼走廊吊灯同步避让，洗面墙新增壁灯。共16盏室内灯，尺寸与照明均为演示假设。

[中文 / 日本語 / English](docs/upper_layout_R21.md)

## 承重计算准备与空间统计

新增只读分析工具，为LDK梁、无柱阳台和阁楼床组建立未填写的工程输入，提供简支/悬臂单梁弹性计算和来源绑定的面积复算。R22排除楼梯区的室内分配面积为95.5102㎡，占两层外轮廓投影80.09%；不是法定面积或扣除家具的通行面积。整体承重和法规结果仍为空，RC要求专用模型。当前CAD导出为R22。

[中文 / 日本語 / English 使用说明](analysis/README.md) · [当前分析报告](output/analysis/current/house_review.md)

## R20 阁楼双竖长换气口与镜像检修梯

北侧采用屋脊柱左右各一处200×450 mm固定铝百叶（洞口合计0.18㎡），恢复单根居中屋脊柱；检修梯、盖板、铰链及护栏入口围绕原检修口中心镜像，检修口位置不变。Python参数另保留一处300×600 mm偏心竖长百叶备选。大阪等地的开口数量仍待核定，双窗不是法规批准；结构与安全操作未设计。本段记录R20历史方案。 [R20 / 中文 / 日本語 / English](docs/attic_layout_R20.md).

R20及更早段落为历史记录，以R22当前输出为准。

## R19 阁楼换气口法规参考

保留居中600×300 mm洞口（0.18㎡），改为固定铝百叶。四地分别记录参考规则与待核定项：东京仅采用江户川区例，大阪市约0.2㎡及百叶规格，京都与名古屋不填造窗面积上限。本节记录R19历史方案；有效通风、防火和建筑确认仍待审查。 [R19 / 日本語 / English](docs/attic_opening_rules_R19.md).

## R18 阁楼居中北窗与照明

阁楼北窗移至屋脊中心；概念北侧屋脊支柱改为窗两侧支柱、上方过梁和上部支柱，避开窗洞。阁楼南北各设一盏短吊灯，发光面位于默认6900 mm剖切线以下，统一由“室内灯光”控制。截面、承载和照明均为演示假设，本节记录R18历史方案。 [R18](docs/attic_window_lighting_R18.md).

## R17 墙线、卧室入口与灯具修正

两层厕所南墙与一层洗面区齐平，净尺寸900×1820 mm。二层衣柜围墙取消，改为主卧内开放收纳（主卧净几何面积14.760㎡）；公共厅转角设两樘750 mm推拉门，分别进入主卧与北卧室。两卧室之间仍有隔墙。

灯罩改为贯通环形，避免顶盖遮挡从上方观看的发光面；14盏室内灯仍可一键开关。尺寸、照明和结构均为演示假设。本节记录R17历史方案。 [R17](docs/wall_lighting_R17.md).

## 历史方案（R16 二层空间与室内照明）

二层中央长走廊并入两间南向卧室（11.160/12.803㎡），阳台改由两卧室各自的玻璃推拉门进入。厕所前隔间并入公共厅，增加凹入式洗手盆与镜子；北向卧室北窗600 mm、东窗1800 mm。三卧室配书桌、椅子及床边桌。楼梯改为60 mm开放踏板与侧梁，保留楼梯下储物间；减少实体填充，并不自动减少投影面积。

新增15盏室内灯：普通房间吊灯、楼梯壁灯、阁楼吸顶灯。“室内灯光”一键开关独立于家具、室外灯和昼夜；隐藏或切掉的灯停止照明。所有尺寸和亮度均为演示假设，承载、连接、栏护、防火、照度和电路未设计。[R16说明 / 日本語 / English](docs/interior_R16.md)。以下R15及更早段落是历史记录，当前导出以顶部清单为准。

## R15 一层收纳与四人家具布局

玄关门把手移至室外正视左侧，取消独立厕所前厅并入LDK；上跑楼梯下新增800×1760 mm储物间与阶梯顶。配置2600×1550 mm四人L型沙发、相对的南墙电视、950×550 mm茶几、1600×850 mm四人餐桌及四把椅子；冰箱改为900×750 mm双开门。二层户型和西侧楼梯窗保留。所有尺寸是演示假设，楼梯承载、连接及防火未设计。

[R15尺寸与范围](docs/interior_R15.md)

网页通过无损 gzip 传输完整 STEP，支持的浏览器下载后还原为标准 .step；不支持的浏览器可解压下载文件。本地 STEP 及颜色侧文件保持完整。

网页版压缩东京塔和东京晴空塔的六张 SVG 图纸，解压后校验原始内容。直接进入塔的下载页时，切换到模型或图纸标签后才加载三维场景和图纸。大型 STEP 文件在解压过程中分段校验。

仅更新公寓图纸时，可在仓库根目录运行 `.venv/bin/python src/cad_pipeline.py --regenerate --drawings-only --model apartment`。复用前会校验 STEP、GLB、元数据及三维生成输入。修改几何形状后需重新生成完整模型。

下列早期版本记录保留作历史参考。

## 历史方案（R14 左右镜像与対面式厨房）

R14按用户要求镜像一、二层，玄关移到西南、楼梯移到西北。东侧为客厅和两个临东卧室设窗，西侧仅保留楼梯窗；南北侧原窗及南侧全宽8190×1000 mm阳台保留。阁楼北侧新增600×300 mm上悬换气窗，窗台为阁楼FL+850 mm。

厨房改为2550×650 mm的対面式工作台，主操作通道900 mm，补齐冰箱、吸油烟机、微波炉和电器柜。基础支承、入口步道、两车位布局、灯具及W/S/RC叠加层统一镜像；三个卧室面积、8190×7280 mm主体和2800 mm层高保持。所有尺寸为演示假设，实际设备、排烟管路、换气量、结构与法规仍待设计。

[一层DXF](DXF/house_1f_plan.dxf) · [二层DXF](DXF/house_2f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) · [R14参数化源码](src/lib/house_redesign_plan.py)

STEP导出会无损去除多余排版空白，以适配Sites单文件25 MiB限制；保留数值、具名部件及外观元数据，并重新校验保存后的CAD。

以下R13及更早章节记录历史改动；当前方案以顶部版本说明及清单为准。

## 历史方案（R13 一米无柱阳台）

R13沿用已确认的三卧室室内平面，将南侧阳台改为 **8190 × 1000 mm**，净空间 **7990 × 900 mm（7.191㎡）**，取消三根支撑柱及独立基础，并将晾衣架移到东段避开阳台门。玄关平台深1300 mm，外沿300 mm不再被阳台覆盖；独立雨棚仍取消。敷地保留R11的140.4182㎡及两个并列车位。悬挑阳台的承载、连接、防水和排水尚未设计，全部尺寸为演示假设。

南侧客厅、主卧和卧室2的三樘窗改为落地窗，原宽2100/1600/1800 mm保持，窗框从FL+0至FL+2200；主卧床旋转、卧室2床北移，窗前保留650 mm演示检查范围。安全玻璃、框型、防水、过梁与节能规格待设计。

[方案与参考来源](docs/house_facade_R13.md) · [两层PDF](output/pdf/house_floor_plans_R10_JP.pdf) · [一层DXF](DXF/house_1f_plan.dxf) · [二层DXF](DXF/house_2f_plan.dxf) · [GLB](GLB/house_3d.glb) · [STEP](STEP/house_3d.step)

## 模型昼夜与室外灯具（R08-3D）

三维查看器新增白天／夜晚场景，独立于网页深浅主题；一户建新增7盏具名室外灯具：玄关壁灯、两盏步道灯、两盏庭院灯和两盏门柱灯。开启夜晚与「室外灯光」可查看暖色照明，关闭灯光保留实体灯具；隐藏分类、内部／结构预设和剖切会关闭相应光源。照明设置保留并可通过URL分享，昼夜切换保留视角、家具与剖切状态。

灯具包含在STEP／GLB中，参数化源码可编辑。全部尺寸、位置和3000 K暖色效果为演示假设；照度、电路、产品防水等级和施工安装仍待核定。确认平面、公寓和R07结构文件保持。[参数、使用与校验记录](docs/outdoor_lighting_R08.md)。

## 四地与三种结构比较（R07）

新增东京／大阪市／京都市／名古屋市 × 木结构W／轻钢S／钢筋混凝土RC，共12套可切换的条件方案。「结构方案」中选择城市与结构体系，可查看不同的具名结构几何、地方审核条件，下载对应STEP、GLB和独立JSON。官方法规参考包含适用范围、出处与核查日期。[方案与生成方法](docs/structural_comparison_R07.md) · [官方法规依据](docs/regulations_R07.md)。

三套结构是独立叠加层，原建筑及确认平面保持。城市改变法规参考，未提供地块与荷载时不虚构不同的截面计算。全部构件尺寸仍为演示假设；W的壁量和连接、轻钢的屈曲与支撑、RC的配筋与自重、三种体系的基础及空间协调均待设计。12份方案的承载、法规适合和建筑确认结果均未核定。本版不属于可施工的结构设计。

## 结构布置与储物用途演示（R06-3D）

R06 引入的结构布置为**演示方案**，未指定实际建房地点。保持8190 × 7280 mm外轮廓、两层2800 mm层高及已确认的一、二层平面。阁楼采用纯储物用途，新增实体平天花使最高完成净高为 **1350 mm**；所在地用途认定、法定面积、地盘条件和建筑确认仍待核定。1350 mm只是设计目标，不表示已获法规认可。

新增独立 `structure` 根组与柱、梁、土台、阁楼搁栅、开口边梁、屋架、候选承重墙七类节点。网页「结构方案」预设显示木构件与基础，隐藏饰面、门窗、家具及屋面；完整外观与内部预设默认隐藏木构件，以免两套表示重叠。所有结构尺寸均为演示假设，候选墙不代表承重能力、抗震等级或计算结果。原周圈基座归入 `foundation` 独立分类并保留原几何。基础增加与候选柱线对应的内部支承；荷载、材料、截面、节点、配筋和地基承载尚未计算。

下载包含 `DXF/house_structural_scheme.dxf`、`output/pdf/house_structural_scheme_R06_JP.pdf` 和 `output/review/engineering_inputs_R06.json`。后者记录未确定的地块、地盘、荷载、材料与法规输入；不是计算书。源码和STEP/GLB保留可修改的命名结构。要用于施工，需要日本建筑士完成所在地规则适配、结构计算、确认申请及施工监理。公寓模型保持独立。

## 地基、围栏与院子（R22-SITE-P02）

新增独立 `foundation`、`yard`、`fence` 分组：概念贝塔基础底板与周圈立墙、入口支承和低阶、砂石院子、停车铺装与车挡、三侧窄草坪、两个并列车位，已移除灌木，以及有真实空隙的横栅围栏。完整外观显示外构；内部预设隐藏外构，也可展开分类独立隐藏或单独查看。剖切高度始终以一层完成面 Z=0 为基准。

新增尺寸均为**演示假设**：地块 **10190 × 14780 mm（几何面积150.6082㎡）**，室外地面 **Z=-500 mm**，概念底板厚150 mm、周圈立墙宽140 mm，并列两个车位，每位 **3000 × 6000 mm**。围栏地上高1200 mm，共24片透空面板、26根柱及26个柱脚；南侧车口净宽6075 mm、行人开口1800 mm。入口地面、低阶、原台阶、原门廊、玄关标高依次为-500／-330／-160／-25／0 mm。尺寸、植栽及材料均可在 `src/lib/site_geometry.py` 修改，基础不代表已设计的配筋、承载或地盘处理方案。

R05最初添加场地时有537个具名实体；本节历史导出含891个具名叶实体，当前数量以导出校验报告为准。另附 `DXF/house_site_plan.dxf` 和 `output/pdf/house_site_plan_R05_JP.pdf`：A3、配置图1:100、概念基础断面1:25，保留可编辑文字和尺寸。本节记录的两层平面保持；阁楼图当时更新为R06。[参数与范围记录](docs/site_R11.md)。

```bash
.venv/bin/python src/generate_site_plan.py
CADGEN_DAEMON=0 .venv/bin/python src/house_3d.py
.venv/bin/python checks/validate_3d.py
.venv/bin/python checks/validate_site.py
```

## 储物阁楼（R06-3D）

阁楼保持在R03切妻屋顶内，已确认的一、二层房间边界不变。「阁楼内部」预设显示楼板、内衬与低墙、收纳及入口护栏；可独立隐藏展开状态的检修梯。梯子占用二层走廊，隐藏只关闭展示，不模拟折叠机械。

全部尺寸为**演示假设**：板面3680 × 6880 mm、净检修口1200 × 650 mm、扣除开口后几何投影24.5384㎡。原200 mm概念顶板已替换为Z=5576–5600 mm的24 mm下地板，18 mm饰面完成面仍为Z=5618 mm。实体平天花底面Z=6968 mm、厚50 mm，将最高完成净高限制为1350 mm；两侧边缘约1233.93 mm。平顶上方空间不列为可用储物空间。上口站位最低净高约1350 mm，仅表达低净高检修关系，实际梯具、安全操作、保温通风和天花吊挂仍待设计。

参数源为 `src/lib/attic_geometry.py`。当前 `DXF/house_attic_plan.dxf` 保留可编辑文字与尺寸；当前补充图为 `output/pdf/house_attic_plan_R06_JP.pdf`，A3、1:50、含东西剖面。R04 PDF及其记录保留为历史版本，不能代表当前净高。固定平顶仅为候选做法，完成天花及上方残余空腔的计量、楼层认定须当地确认，不能认定增设天花即可免计面积或楼层。1350 mm和24.5384㎡均不构成所在地法规认定；本节的阁楼及平面变更为历史记录，当前版本见顶部清单。

```bash
.venv/bin/python src/generate_attic_plan.py
CADGEN_DAEMON=0 .venv/bin/python src/house_3d.py
.venv/bin/python checks/validate_3d.py
```

## 日式新建一户建外立面（R03-3D）

一户建采用暖白挂板、木色入户门、深灰切妻屋面和黑色窗框。新增屋面立缝、屋脊盖板、破风、檐底、檐沟、分层落水管、覆盖玄关的扩展阳台与平台以及独立窗台水切；楼板外缘由连续外饰面包覆。外装尺寸、颜色与材质重复尺度均为演示假设，保留8190 × 7280 mm主体完成外轮廓、两层2800 mm层高及已确认的平面与门窗毛洞。

参数化源码在 `src/lib/exterior_geometry.py` 和 `src/lib/exterior_materials.py`。新增部件分别归入现有外墙、门、窗及屋顶分类，支持中日英名称、点选、隐藏与剖切；STEP包含实体与颜色，GLB另内嵌原创挂板及木纹材质。参考 [Nichiha、KMEW与YKK AP官方资料](references/japanese-house-exterior.md)，未再分发厂商图片、纹理或CAD模型。

## 家具与精细设备（R02-3D / A02-3D）

两套户型的三维画布上方均有「显示家具」选项，默认开启。床、沙发、茶几、餐桌椅和电视柜在每层 `F#:furniture` 下独立命名；可以统一开关，也能通过部件树按楼层隐藏或单独查看。开关保持当前楼层、视角和剖切高度，切换视图预设、语言或主题时保留家具选择。

`F#:fixtures` 细化了浴缸内胆、洗面盆与龙头、镜面、马桶、洗衣机舱门、厨房水槽和灶具。木材、布料、陶瓷、金属及玻璃使用不同颜色和表面粗糙度，网页用本地生成的环境光表现反光。家具和设备都包含在可下载的 STEP / GLB 中；原有标注平面图保留已确认布局，不随三维家具开关变化。

所有形状由 `src/lib/furniture_geometry.py`、`src/lib/fixture_geometry.py` 原创参数化生成，公开产品资料只用于尺寸和形态参考，未导入或再分发厂商模型，不代表实物选型或可安装性。参考来源及使用边界见 [家具与设备参考](references/interior-furnishings.md)。

## 加载与控制优化

在线模型采用无损 GZIP 传输：一户建从 11.85 MB 降至 4.65 MB，公寓从 5.21 MB 降至 2.30 MB（十进制 MB）。解压后与原始 GLB 字节完全一致；压缩资源不可用或浏览器不支持解压时自动使用原始 GLB，下载链接继续提供原始文件。结构叠加层同样支持压缩与超时取消。此优化减少传输量，不代表渲染帧率提升。

剖切控制置于侧栏顶部；部件支持中日英名称及原始编号搜索、全部展开和折叠。搜索只筛选列表，楼层勾选仍作用于整个楼层。手机默认折叠部件列表，结构说明和方案参数可按需展开，已有显示及选择状态保留。

## 在线查看

[打开房屋 CAD 查看页](https://kai987.github.io/text-CAD/)。画布上方可直接切换完整外观／一层内部／二层内部。部件树支持楼层、外墙、内隔墙、楼板、门、窗、收纳柜、楼梯和屋顶的显示与隐藏；点击名称或三维实体可高亮并查看所选语言的部件名，“单独”按钮隔离选定分类，顶部预设恢复显示。浏览器还支持旋转、缩放和水平剖切。平面页默认展示房间与尺寸，可切换完整 A3 图框，支持矢量放大和下载可编辑 DXF；文件页提供 STEP、GLB、DXF、PDF 和参数说明。

进入页面时并行加载当前户型的三维模型及全部楼层平面图；从平面页或下载页进入也会准备三维场景。标签切换复用已解析图纸并保留三维视角、剖切和选择状态。切换户型时释放旧三维场景并预加载新户型，首次下载期间显示加载提示。

页面语言选择器支持**简体中文、日本語、English**。没有已保存选择时默认显示中文；选择保存在当前浏览器，下次访问恢复。切换后界面文案立即更新，保留当前页、楼层、视角、剖切、部件显示与选择以及平面缩放状态。网页房间表使用所选语言的房间名；原始 CAD、PDF、SVG 图纸中的日语标注及原始部件名保持不变。上方链接可切换本仓库 README 的语言版本。

页头的「颜色模式」提供系统／浅色／深色。首次访问跟随操作系统外观，选择保存在当前浏览器；选择「系统」时持续跟随系统外观变化。切换保留视角、部件显示与选择、剖切高度和平面缩放。深色模式调整界面和三维背景；原始 CAD、PDF 和 SVG 图纸的纸面保持白色，便于阅读，打印文件保持不变。

网页位于 `web/`，使用 React、TypeScript、Three.js 和 Vite；不依赖本地 Python 查看器。它直接读取已生成的 GLB，不改变 CAD 几何。STEP 和 DXF 提供原始文件下载，在线平面使用从原始 PDF 转换的 SVG，全部文字转为字形轮廓，不依赖访问者的中日文字体。完整纸面内容不变，平面范围采用同一 SVG 的裁切视口；两向总尺寸、房间名、门号、门弧和北向箭头均保留。模型内部保留原始 `F1`、`F2`、`stairs` 和 `roof` 及楼层内的八类节点，并通过 GLTFLoader 节点索引映射恢复原始名称。手机支持触摸旋转和缩放；浏览器无法运行 WebGL 时显示与当前预设匹配的静态预览。

使用 Node.js 24 或更新的兼容版本：

```bash
cd web
npm ci
npm test
npm run dev
# 生产构建与本地预览
npm run build
npm run preview
```

Rust/WASM 几何核心位于 `rust/section-caps/`。剖切封口和墙体／挂板／山墙的 CAD 轮廓线默认在专用 Worker 中计算；原始 Three.js 顶点缓冲区保持在界面线程，Worker 使用独立副本，几何只注册一次。快速拖动剖切滑块时只保留一个计算批次和最新待处理高度，过期结果不会应用；切换户型会终止旧 Worker。WASM、Worker 初始化、通信或计算超时失败时自动回退到 TypeScript。`section=wasm` 链接仍兼容；`section=typescript` 可显式使用原算法做诊断比较，切换户型与图纸页时保留该参数。原始 CAD、平面、视角和构件命名不因计算后端变化而改变。

Rust 使用 `f64` 计算、`f32` 输出，并与原算法对照检查孔洞、收纳柜封口、楼梯开口、法线、坐标变换及墙体共面接缝。基准使用当前房屋 GLB，并以一层完成面为剖切基准；分别测量直接 TypeScript／WASM 剖切和 CAD 轮廓线。Node 测量不包含 Worker 传输、排队、网络、图片解码或 GPU 渲染，不能推断页面帧率。以下命令在 `web/` 运行；普通测试和发布使用已提交的 WASM，不要求安装 Rust。

当前模型的本地 Node 23.7.0／macOS arm64 基准（30次预热、150次测量）：每个剖切批次处理745个不透明网格和4个高度，含封口边线的中位耗时 TypeScript 32.259 ms、Rust/WASM 30.781 ms；24个墙体轮廓线的中位耗时为2.500 ms和0.886 ms。此结果测量直接算法调用；界面线程负担的变化还取决于 Worker 调度和绘制。

```bash
npm run bench:sections -- --edges
# 修改 Rust 核心后重建；工具链固定为 Rust 1.93.0
cargo install wasm-bindgen-cli --version 0.2.114 --locked
npm run build:wasm
npm test
npm run build
```

`build:wasm` 执行原生 Rust 测试并生成 WASM／JS绑定及源码和产物哈希。普通测试和构建拒绝过期产物；独立 Rust 工作流执行原生测试、Clippy 和 WASM 编译。基准脚本支持 `--output /绝对路径/result.json` 保存结果。

### Python 原生 Rust 空间检查

`rust/spatial-core/` 通过 PyO3 接入 Python，以 Rust BVH 批量筛选家具占地与门扇、柜前、厨房、通道及房间的包围盒候选；实际重叠面积和房间覆盖关系继续由 Shapely／GEOS 判断，以保持已有的边界、孔洞和微小面积阈值语义。结构构件也先由 Rust 筛选候选，再交给 CAD 内核做精确 BRep 相交检查。Rust 不直接计算多边形面积或覆盖关系；参数化建模、STEP 导出和 DXF 标注继续使用现有 Python 流程。尺寸、净距和工程条件仍是演示假设，计算后端不构成结构或法规认证。

梁柱、基础及阁楼构件的支承检查现也使用 Rust 接触候选筛选，包含恰好贴合的面和 0.001 mm 容差内的候选；最终距离与共同面面积仍由 CAD 内核计算。每次检查缓存不可变形体的边界和面，并保持原构件顺序。本轮对比中，木结构源码的 910 项检查和保存的 W／S／RC 模型的 2,987 项检查与原版完整报告逐项一致。

GLB 检查现直接读取二进制顶点、法线与三角形索引，由 Rust 验证有限数值、索引范围、缓冲区跨度及真实边界，并与声明的 POSITION 边界核对。支持项目当前导出的稠密 float32 三角网格、交错缓冲区及三种无符号索引宽度；稀疏、压缩或其他图元会明确报错。零面积三角形作为诊断记录；该检查不判断流形性、法线方向或结构安全。五个现有 GLB 共 1,568 个网格、373,811 个顶点、587,954 个三角形，Rust 与独立 Python 解码报告完全一致。

在仓库根目录构建和验证：

```bash
.venv/bin/python src/build_spatial_native.py
.venv/bin/python -m unittest checks/test_native_spatial.py checks/test_furniture_native.py checks/test_structural_native.py checks/test_contact_native.py checks/test_glb_native.py -v
cargo +1.93.0 test --manifest-path rust/spatial-core/Cargo.toml --locked
.venv/bin/python checks/validate_glb_native.py --backend rust --report /tmp/glb-audit.json
.venv/bin/python checks/benchmark_native_spatial.py --output /tmp/spatial.json
.venv/bin/python checks/benchmark_mesh_native.py --output /tmp/mesh-audit.json
```

候选筛选和 GLB 数值检查的后端由 `TEXT_CAD_SPATIAL_BACKEND` 指定：`auto`（默认，原生扩展不可用或无法处理输入时回退 Python）、`python`（强制 Python）和 `rust`（严格使用原生计算，失败时报告错误，不回退）。例如：`TEXT_CAD_SPATIAL_BACKEND=rust .venv/bin/python checks/validate_furniture.py`。GLB CLI 也支持 `--backend`，默认只读检查五个模型；只有显式指定 `--report` 才写报告。扩展二进制与当前平台、架构和 Python 版本绑定；本地二进制及记录源码、产物哈希的清单均由 Git 忽略。源码或绑定发生变化后必须重新构建；API、Python 版本或哈希不匹配的扩展不会加载。加载器按进程缓存，因此重建后还需重启 Python 进程。

本地 macOS arm64／Python 3.13.14 基准预热5次、测量30次；完整家具净距报告的中位耗时如下，包含几何准备与绑定开销：

| 户型 | 原版 Shapely（ms） | 批处理 Python（ms） | Rust 筛选＋GEOS（ms） |
|---|---:|---:|---:|
| 一户建一层 | 3.6260 | 1.1742 | 1.1290 |
| 一户建二层 | 2.2451 | 1.0251 | 1.1511 |
| 公寓 | 6.8717 | 2.1705 | 1.7361 |

小场景并非普遍提速：二层的 Rust 混合方案比批处理 Python 稍慢。固定种子41007的合成测试包含10,000个包围盒和100次查询，Python 中位耗时296.1490 ms，Rust 13.4709 ms（约22倍），包含绑定、BVH构建与查询；该结果不代表完整 CAD 流程或浏览器提速。[原生 CI 工作流](.github/workflows/rust-spatial.yml)构建扩展，要求原生验证门槛不得跳过，再执行完整报告对照测试；远程运行结果请查看 GitHub Actions。

GLB 数值检查另在同一平台预热3次、测量10次。输入文件在计时前读取；以下中位耗时包括 JSON 解析、布局验证、数值扫描及声明边界核对，不含文件读取、CAD 建模或 GPU 绘制：

| GLB 文件 | Python（ms） | Rust（ms） |
|---|---:|---:|
| house_3d.glb | 695.7725 | 32.4407 |
| apartment_2ldk.glb | 507.5495 | 11.0522 |
| structure_W.glb | 15.1299 | 6.3503 |
| structure_S.glb | 37.0454 | 11.6927 |
| structure_RC.glb | 3.5962 | 1.2933 |

本轮本地验证通过53项 Python 测试、15项 Rust 测试、fmt 和两种功能配置的 Clippy。接触筛选的报告一致性已确认，尚未单独建立受控性能基准。CAD、图纸和既有验收报告未因本轮迁移而重新生成。

开发和构建时从仓库复制资产清单中的 CAD、图纸及说明文件（含两层矢量预览），并生成 SHA-256 清单；生产构建再次核对副本。矢量元数据还记录来源 PDF 的哈希、SVG 哈希和裁切内的标注边界；源 PDF 变化或 SVG 不匹配时拒绝构建，要求先重新转换。`web/public/artifacts/`、派生数据和 `web/dist/` 不提交到 Git。

修改方案后先重建 CAD、PDF 并完成对应检查，再更新矢量预览；转换工具在本地使用 Python，GitHub Pages 构建直接读取已提交的 SVG：

```bash
uv pip install --python .venv/bin/python PyMuPDF==1.26.7
.venv/bin/python web/scripts/generate-plan-svg.py
```

提交 `output/vector/house_1f_plan.svg`、`house_2f_plan.svg` 与 `web/src/plan-preview-metadata.json` 后重新构建。当前裁切范围及必需标签对应用户已确认的8190 × 7280毫米演示方案；若平面尺寸或纸面排版改变，需要重新核对裁切和标注。

`.github/workflows/pages.yml` 在 `main` 推送时执行安装、模型控制测试、TypeScript 检查、构建和文件哈希检查，然后发布到 GitHub Pages。在线尺寸仍是演示假设，现有结构和管线待定项见下文。

## 新增日本 2LDK 公寓（A01）

[直接打开公寓](https://kai987.github.io/text-CAD/?model=apartment&view=3d)。页头可在原两层一户建与公寓之间切换；公寓默认显示室内剖视，提供完整户型、天花、阳台及厨卫设备的独立显示控制。单层平面、下载文件、房间面积和说明均随户型切换；语言与明暗偏好保留。公寓同样默认使用 Rust/WASM Worker；`&section=typescript` 可切换原算法进行比较。

公寓外轮廓 **7800 × 8400 mm（65.52㎡）**、层高 **2800 mm**、净高 **2500 mm**均为演示假设。65.52㎡是外轮廓矩形面积，**不是室内净面积或法定专有面积**。房间净边界合计 **56.54㎡**（含家具占地），南侧阳台板投影 **11.70㎡**（7800 × 1500 mm）单独列出。公寓为单个住户的方案，不包含整栋楼、公共走廊或邻户。

北侧玄关经厅廊到两间卧室、厕所、洗面脱衣室和南侧 LDK；浴室经洗面脱衣室进入，LDK 通向收纳和南阳台。图纸记录门窗尺寸、开启方向、房间净尺寸及面积，DXF 保留可编辑文字和原生尺寸。所有朝向、墙厚、家具设备和门窗尺寸均为方案假设，结构、设备管线及建筑法规仍待专业核查。

- 参数化入口：`src/apartment_2ldk.py`；平面与几何参数：`src/lib/apartment_plan.py`、`src/lib/apartment_geometry.py`。
- 三维：`GLB/apartment_2ldk.glb`、`STEP/apartment_2ldk.step`；节点为 `F1`（单元室内）、`ceiling`、`balcony`，厨卫占位为 `F1:fixtures`。
- 平面：`DXF/apartment_2ldk_plan.dxf`、`output/pdf/apartment_2ldk_plan.pdf`、`output/vector/apartment_2ldk_plan.svg`。
- 参数及图面追踪：`output/review/apartment_2ldk_manifest.json`、`output/review/apartment_2ldk_preview.json`。

```bash
.venv/bin/python src/apartment_2ldk.py
.venv/bin/python checks/validate_apartment.py
cd web
npm test
npm run build
```

公寓独立生成与检查，不需重新生成一户建。生成器需要 `requirements.txt` 中的 Python 依赖；网页发布只读取已提交的 CAD、PDF 与矢量资产。

## 文件

- `src/lib/house_plan.py`：两层共享的毫米参数、房间净边界、墙体、门窗、家具占位和假设。
- `src/generate_plans.py`：用 ezdxf 生成可编辑的 TEXT / DIMENSION 标注与房屋平面；同时输出两页 A3 横向、1:50 的审阅 PDF。
- `src/lib/jp_drafting.py`、`src/lib/jp_sheet.py`：规范式图层、纸面字高与线宽，以及共用的 A3 图框、表题栏、面积表和注记。
- `DXF/001D0PL2-1FPLAN.DXF`、`DXF/002D0PL2-2FPLAN.DXF`：R02 规范式文件名的两层平面。
- `DXF/house_1f_plan.dxf`、`DXF/house_2f_plan.dxf`：R2018、毫米、模型空间 1:1。
- `output/pdf/house_floor_plans_R10_JP.pdf`：当前两层平面、图框、表题栏、面积表和假设。打印时使用 A3 实际尺寸，不要自动缩放。R01 PDF 保留为历史版本。
- `docs/tokyo_cad_standard_mapping_R02.md`：所引用基准的章节、页码、住宅准用方式和未覆盖项。
- `checks/validate_jp_drafting.py`、`output/review/validation_jp_drafting.json`：保存后图层、字高、色彩、线宽、原生尺寸及纸空间的检查。
- `output/review/design_manifest.json`：机器可读参数、所有假设与房间面积。
- `checks/validate_plans.py`：针对当前布局的几何、门、楼梯和真实 DXF 文件检查。
- `output/review/validation.json`：实际检查结果及尚未验证的内容。
- `src/lib/house_geometry.py`：复用确认平面的三维参数、墙体开洞、楼板、切妻屋根、门窗和 U 型楼梯。
- `src/house_3d.py`：三维装配入口，重建 STEP 与 GLB。
- `STEP/house_3d.step`：毫米制精确实体，按 `F1`、`F2`、`stairs`、`roof` 及部件命名。旁边的 `.step.json` 保存 CADgen 查看器材质等元数据。
- `GLB/house_3d.glb`：米制、Y 向上的标准 glTF 2.0；保留部件名称与层级，可在 Blender 等工具中查看和编辑。
- `output/review/house_3d_assumptions_R01.json`：三维演示参数和具体假设。
- `checks/validate_3d.py`、`output/review/validation_3d.json`：保存后的 STEP 实体和 GLB 单位、名称、层级等检查。

## 旧版方案（R01/R02，历史记录）

坐标 X 向东、Y 向北。南入口和北向都是演示假设，尚无地块或道路资料。

一层：南侧 LDK（20.17 m²），东南玄关和鞋柜，北侧浴室、洗面脱衣及食品库，东侧厕所，东北楼梯。浴室通过洗面脱衣室进入。

二层：主卧（10.45 m²）、卧室2（L形，精确面积8.895 m²）、卧室3（9.17 m²）、储藏室、厕所和公共走道。厕所从走道北侧进入，不穿过卧室。原始图纸房间名分别为「主寝室」「洋室 2」「洋室 3」「納戸」。

两层厕所与楼梯对齐。东北 U 形梯：16 个踢面、175 mm/级、260 mm 踏面、每跑 900 mm 净宽、900 mm 中间平台，梯间预留 1900 × 2720 mm。二层楼板为整个梯间设置开口。

DXF 的全部可见图层使用 ACI 7，图形以 ByLayer 继承颜色，不指定固定 RGB；CAD 查看器在深色背景显示白色、浅色背景显示黑色。房间标注、门编号及家具文字均清晰可见。PDF 使用白底黑色线条和文字。改变背景无需重新生成模型。

## R02 制图基准准用

依据[東京都建設局 CAD製図基準（令和6年4月）](https://www.kensetsu.metro.tokyo.lg.jp/documents/d/kensetsu/000067788)的共通项目调整图面。该文件针对土木工程，本住宅方案采用其共通制图规则；具体判断和章节依据见对应记录，不表示住宅施工图或电子纳品全部合规。

纸面保留 A3 横向、1:50；基准默认 A1，也允许按需要选用 A 列尺寸。四边余白 7.5 mm、轮廓线 0.70 mm，右下使用 60 × 45 mm 表题栏和和历日期。一般图形线宽为 0.13／0.25／0.50 mm，尺寸线 0.13 mm；室名纸面字高 3.5 mm、尺寸和面积 2.5 mm、小注记 1.8 mm、标题 5 mm。模型空间文字高度为纸面高度 × 50。

图层采用 `D-STR-WALL`、`D-STR-DIM` 等责任主体／图面对象／作图要素命名，住宅追加要素的含义已记录。原生 DIMENSION 和文字仍可编辑。

图框和表题栏在 DXF 的 **`JP_A3_1_50` 纸空间布局**中，带锁定的 1:50 视口；PDF 显示完整纸面。text-to-cad 浏览器查看器显示模型空间，因此查看器中不显示纸空间图框。旧名 DXF 与规范式文件名 DXF 内容相同，已有查看器链接仍可使用。

本次未输出 SXF(P21/P2Z)、DRAWING.XML 或电子纳品目录。现有三维 STEP、GLB 保持不变；STEP 与二维电子纳品用的 SXF(P21) 是不同格式。

## R01/R02 历史假设与待定项

以下记录早期方案，当前R22尺寸与房间布局以顶部模型目录和图纸元数据为准。

1. 外轮廓 7280 × 7280 mm、层高 2800 mm 是用户指定的**演示假设**。
2. 外墙 180 mm、内墙 100 mm 是占位参数，不代表已设计的木结构或建筑构造。
3. 所有房间标注使用墙内净尺寸。面积包含家具占地。楼梯显示的是梯间预留面积；二层含楼板开口。53.00 m²/层、106.00 m²合计只表示外轮廓几何面积，不能直接作为法定建筑/楼面面积。
4. 门宽表示绘制开口，尚未扣除门框。卧室门向室内开，移门以墙内门袋收纳占位；真实门袋构造、五金和开口净宽待深化。
5. 已确认方案的厕所为900 × 1700 mm，偏紧凑。食品库采用单侧搁架，占位350 mm，剩余通道730 mm；不作为主通行路线。
6. 浴室和洗面脱衣室各4.95 m²，保留确认方案的分配。
7. 家具、厨具、浴缸、卫生器具和窗户均为尺度占位，不是选定产品。层高不等于室内净高。
8. 三维额外演示假设：楼板厚200 mm、门洞高2100 mm；大窗窗台900/窗高1300 mm，小窗窗台1500/窗高600 mm；切妻屋根坡度30°、屋檐450 mm、竖向屋面厚150 mm。它们均不是已确定的施工构造。
9. 结构、地块约束、设备管线、法规定义面积及建筑法规尚未验证。楼梯的真实头部净空须在楼板、梁和完成面确定后校核。

三维完成面基准为 Z=0、2800 mm，楼板置于基准面以下；墙体净高暂定2600 mm。R06阁楼下地板厚24 mm，顶面Z=5600 mm，独立木构件表达结构方案。中间平台厚200 mm；各半梯7个完整260 mm踏面，平台和二层地坪形成各自第8个踢面。楼梯采用概念阶梯实体，扶手、梯梁和结构连接待深化。

墙体保留门上过梁区和窗上下墙体，门窗位置复用确认平面。三维门扇以关闭位置表达；平面门扇展示开启方向。鞋柜及收纳柜为有名称的尺度占位实体。

## 重建与查看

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

最后一个命令返回真实查看器 URL。分别打开 `URL?file=DXF%2Fhouse_1f_plan.dxf`、`URL?file=DXF%2Fhouse_2f_plan.dxf`、`URL?file=STEP%2Fhouse_3d.step` 或 `URL?file=GLB%2Fhouse_3d.glb`。查看器只读；修改平面参数或三维参数后重新运行对应生成器及检查。STEP 的部件树可以分别显示或隐藏各楼层、墙体、楼板、门窗、楼梯和屋顶。

本次发现后台快照任务有漏绘重复文字的情况，使用上面的临时工作进程生成快照后文字完整。PDF和DXF原始TEXT均已独立核查。

生成图纸时，可将 `TEXT_CAD_CJK_FONT` 设为支持日文的 TTF 字体绝对路径。住宅现行一、二层、河流、两座塔和濑户大桥的 DXF 在 LibreCAD 中使用自带的日文线体 `kst32b`。支持 TrueType 的 CAD 软件可使用文字样式所记录的 TTF，接收端需安装该字体。打印带图框和面积表的住宅平面图，可使用随附的 A3 横向 PDF，或在支持图纸空间的 CAD 中使用 `JP_A3_1_50` 布局。

## text-to-cad 工作流

采用官方 [CAD](https://github.com/earthtojake/text-to-cad/blob/main/skills/cad/SKILL.md) 和 [DXF](https://github.com/earthtojake/text-to-cad/blob/main/skills/dxf/SKILL.md) 指引，运行时固定 `cadgen[snapshot]==0.7.11`。读取的上游源代码版本为 `8d795f56343edce7ef6b9413e02f7a92318f8229`，本地参考位于 `.tools/text-to-cad/`。

由于官方 `@dxf` 输出合同针对制造几何、文字转为轮廓，本方案按照用户许可直接用 ezdxf 实现建筑平面的可编辑文字、尺寸和门窗图层，再使用 cadgen 检查及查看器进行审阅。

## 后续深化

当前文件是参数化方案模型。实际地块、结构体系、墙屋面层次、门窗产品、门袋、楼梯扶手及设备管线仍需深化；相关专业核查完成前不能作为施工图。

### CAD 发布验收与加载恢复

本优化阶段的几何版本为 R13，后续 R14 改为镜像布局；关键尺寸的三语说明从导出模型参数生成，包括收纳柜高度、楼梯、落地窗、墙厚和阳台净面积。

- 重生成当前一户建、公寓和相关图纸并验收：`.venv/bin/python src/cad_pipeline.py --regenerate`。
- 先检查源码/产物绑定，再验证保存物：`.venv/bin/python src/cad_pipeline.py --validate`。
- 快速检查发布是否过期：`python3 src/cad_release.py`。

`output/review/cad_release.json` 记录源码、导出物哈希、工具链、字体及已通过的生成/验证流程。修改 CAD 源码后，Web 构建会拒绝旧产物；Pages 发布也依赖 CAD 验收作业。报告的运行时间字段不参与产物绑定。生成字体可用 `TEXT_CAD_CJK_FONT=/绝对路径/CJK.ttf` 配置，默认沿用 macOS 字体。字体验收与保存物检查不需要安装同一字体；重生成图纸需要提供允许使用的 CJK TTF。保留 R05/R06/R10 下载路径作为兼容别名，实际版本以图框和 manifest 为准。

主模型显示下载进度，下载和解析共用 60 秒期限；失败后可重试，旧请求会取消，迟到的解析结果会释放。WebGL 恢复后重建查看器并恢复此前的视角、部件显示、剖切、昼夜及结构选择。初次下载失败不恢复未初始化的相机。

这些检查只证明概念几何、文件一致性和查看器行为，不证明结构承载、建筑法规或施工可行性。

</details>
