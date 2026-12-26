# text-CAD · パラメトリックCADと3Dビューアー

[English](README.md) · **日本語** · [简体中文](README.zh.md)

日本の住宅を歩き、東京の塔の鉄骨を拡大し、北京天壇の祈年殿を断面で見ることができます。7モデルすべてに編集可能な図面、3Dデータ、ブラウザー用のビューアーがあります。

**[GitHub Pages](https://kai987.github.io/text-CAD/)** · [ChatGPT Sites](https://text-cad-house-viewer.huamengdiqidiguo.chatgpt.site/) · [最新版をダウンロード](https://github.com/kai987/text-CAD/releases/latest) · [CI](https://github.com/kai987/text-CAD/actions/workflows/pages.yml) · [MIT](LICENSE)

[![海上から見た南・北備讃瀬戸大橋](web/e2e/snapshots/desktop/bisan-sea.png)](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d&camera=sea)

## モデルとダウンロード

モデル名から3D表示を開けます。各ZIPにGLB、STEP、DXF、ベクター図面が入っています。ダウンロードにGit LFSは不要です。

| モデル | 見どころ | 個別ファイル | 一括取得 |
| --- | --- | --- | --- |
| [2階建て戸建て住宅](https://kai987.github.io/text-CAD/?model=house&view=3d) · R22 | 3寝室、小屋裏収納、並列2台の駐車場。木造・軽量鉄骨造・RC造を比較できます。 | [DXF](DXF/house_1f_plan.dxf) · [STEP](STEP/house_3d.step) · [GLB](GLB/house_3d.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/house.zip) |
| [2LDK マンション](https://kai987.github.io/text-CAD/?model=apartment&view=3d) · A01 | 約65 m²。共用廊下から玄関、LDKを通り、南側バルコニーへ。 | [DXF](DXF/apartment_2ldk_plan.dxf) · [STEP](STEP/apartment_2ldk.step) · [GLB](GLB/apartment_2ldk.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/apartment.zip) |
| [近郊の河川](https://kai987.github.io/text-CAD/?model=river&view=3d) · RIVER-R01 | 約180 mのモデル区間。護岸や遊歩道、人道橋の位置を横断図で確認できます。 | [DXF](DXF/river_demo_section.dxf) · [STEP](STEP/river_demo.step) · [GLB](GLB/river_demo.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/river.zip) |
| [東京タワー](https://kai987.github.io/text-CAD/?model=tokyo-tower&view=3d) · R12 | 脚部のアーチ、鉄骨の接合部、2つの展望台を拡大表示できます。 | [DXF](DXF/tokyo_tower_steel_nodes.dxf) · [STEP](STEP/tokyo_tower.step) · [GLB](GLB/tokyo_tower.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-tower.zip) |
| [東京スカイツリー](https://kai987.github.io/text-CAD/?model=tokyo-skytree&view=3d) · R06 | 三角形から円形へ移る鋼管トラスと天望回廊を見渡せます。 | [DXF](DXF/tokyo_skytree_structure_zones.dxf) · [STEP](STEP/tokyo_skytree.step) · [GLB](GLB/tokyo_skytree.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/tokyo-skytree.zip) |
| [瀬戸大橋](https://kai987.github.io/text-CAD/?model=seto-ohashi&view=3d) · BRIDGE-R06 | 南・北備讃瀬戸大橋。上層の道路、下層の鉄道、橋をくぐる船を表示します。 | [DXF](DXF/seto_ohashi_elevation.dxf) · [STEP](STEP/seto_ohashi.step) · [GLB](GLB/seto_ohashi.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/seto-ohashi.zip) |
| [北京天壇・祈年殿](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d) · T01-D01 | 祈年殿と祈谷壇。8つの視点、A3図面4枚、502個のソリッド。 | [DXF](DXF/temple_of_heaven/temple_hall.dxf) · [STEP](STEP/temple_of_heaven/temple_of_heaven.step) · [GLB](models/temple_of_heaven/temple_of_heaven.glb) | [ZIP](https://github.com/kai987/text-CAD/releases/latest/download/temple-of-heaven.zip) |

**単位と用途**　DXFとSTEPはミリメートル、GLBはメートルです。住宅と河川の寸法は仮定値で、ランドマークにも推定部分があります。学習・比較用のモデルです。施工、構造計算、法令適合性の判定には使えません。

## 操作の例

**住宅の見学**　[戸建てのリビング](https://kai987.github.io/text-CAD/?model=house&view=3d&walk=living)または[住戸の玄関](https://kai987.github.io/text-CAD/?model=apartment&view=3d&walk=entry)から始めます。画面をクリックし、マウスで視点を変え、WASDで移動します。スマートフォンではスワイプと方向ボタンを使います。Fでドアや小屋裏のはしご、Lで照明、Vで窓、Cでカーテンを操作できます。Escでマウスを解放し、もう一度押すと見学を終了します。

**祈年殿**　[平面図](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=plan)と[3D断面](https://kai987.github.io/text-CAD/?model=temple-of-heaven&view=3d&camera=cutaway)を見比べると、28本の柱と三重の屋根の関係が分かります。[A3図面4枚](output/pdf/temple_of_heaven/qinian_hall.pdf)には祈年殿平面図、祈谷壇配置図、南立面図、東西断面図を収録しています。[参考資料と前提](models/temple_of_heaven/README.md)

## ローカルで起動

Node.js 24、npm、Python 3（3.13推奨）、[Git LFS](https://git-lfs.com/)を用意します。ビルドには東京の両塔と瀬戸大橋のSTEP本体が必要です。既存のクローンではルートで `git lfs pull` を実行してください。

```sh
git lfs install
git clone https://github.com/kai987/text-CAD.git
cd text-CAD/web
npm ci
npm run dev
```

ターミナルに表示される `/text-CAD/` を開きます。`web/` で `npm test` を実行し、`npm run build` でビルドした後、`npm run preview` で確認できます。

## 開発と検証

Pythonで形状と図面を生成し、React、TypeScript、Three.jsで表示します。Rustは断面、輪郭線、一部の空間検証を高速化します。ビューアーの起動だけならCADライブラリやRustは不要です。

既存のCADファイルはリポジトリのルートでPython 3.13と[uv](https://docs.astral.sh/uv/)を使って検証できます。日本語・中国語の注記を再生成するときは `TEXT_CAD_CJK_FONT` でTrueTypeフォントを指定できます。

```sh
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python src/cad_release.py
.venv/bin/python models/temple_of_heaven/cad.py --check
```

[モデル解説・開発手順・変更履歴](docs/guides/README.ja.md) · [モデル別生成](docs/scoped_cad_generation.md) · [検証手順](docs/cad_development_validation.md) · [ブラウザーテスト](docs/viewer-quality.md) · [配布用ZIPの作成](tools/package_release.py)
