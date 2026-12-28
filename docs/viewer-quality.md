# ビューアーの比較・回帰テスト・性能計測

[日本語 README](../README.ja.md) · [简体中文](../README.zh.md) · [English](../README.md)

## 写真との比較

東京タワー／東京スカイツリーの3D画面で「写真と比較」を開き、手元の参考画像を選びます。PNG・JPEG・WebP、12 MiB・32メガピクセル・各辺16384 pxまで。画像はブラウザー内で処理し、サーバーに送信・保存しません。

1. 「正面」「側面」など比較する視点を選びます。写真の方向と撮影条件が分かる資料を優先します。
2. 画像の倍率・上下左右・回転・不透明度を調整し、塔脚、展望台、塔頂の輪郭を比較します。チェックボックスで画像を一時的に非表示にもできます。
3. 出典・撮影条件を記入し、「比較条件を保存」でJSON、「比較画像を保存」で合成PNGを保存します。
4. 保存条件を再利用するときは、同じ参考画像を選び、「比較条件を読み込む」でJSONを指定します。モデルID・改訂・モデルのSHA-256と、写真のSHA-256・画素寸法が一致すると、位置合わせ、表示状態、出典、カメラ姿勢・画角を復元します。モデルIDと写真が同じで、改訂やモデルのハッシュだけが異なる場合は、保存時と現在の改訂・ハッシュを表示し、「現在のモデルに写真・カメラ条件を適用」の明示操作を待ちます。適用時に旧モデル側の基準点を解除し、以後のJSONに元の改訂・モデルハッシュを記録します。JSONは128 KiB以下です。旧schema 1も読み込めます。旧記録に画角情報がない場合は、現行のプリセット画角にカメラ姿勢を適用します。
5. 「対応する基準点を追加」で写真上の点、続いてモデル上の対応点を選びます。矢印キーとEnterでも選択でき、最大16組を保存します。写真の点は原画像座標、モデルの点は画面座標として記録し、差をCSS pxと画面対角線に対する割合で表示します。写真の位置合わせを変えると差も更新します。視点や表示サイズを変えた場合は、古い画面座標を使わないよう基準点を解除します。保存JSONを別の縦横比で復元するときは正射影の横幅に合わせて点を移し、画面外のモデル点を除きます。

JSONはモデルの改訂・SHA-256、画像のSHA-256・画素数、実際のカメラ位置・正射影の縦幅、画面寸法、画像変換値と基準点を記録します。写真自体は含みません。元画像とJSONを一緒に保管してください。画像の利用・共有は権利条件に従ってください。

モデルGLと公式案内高さは別に保存します。東京タワーのGL 125/223.55 mを、公式案内150/250 mと同じ基準に自動変換しません。写真の遠近感・レンズ歪み・撮影年代は未補正です。実物への一致や実測精度を証明するものではありません。自動テストの入力画像には本モデル自身の画面を使い、実景との一致の証拠とは扱いません。

## ブラウザー回帰テスト

`web/`で実行します。

```bash
npm ci
npx playwright install chromium
npm run build
npm run test:e2e
```

専用の127.0.0.1:4213で本番ビルドを起動し、デスクトップ1280×900とモバイル390×844を検証します。既存プレビューは再利用しません。Browserプラグインが利用できない環境でも、Playwrightの独立したChromiumで実行できます。

全7モデルの表示、祈年殿の一人称操作と献香の動作、タワーの昼夜・部材・3言語、図面切替、ローカル画像の比較と保存、バッチ化有無の同一視点、東京タワーSTEPの分割復元とSHA-256一致を検証します。復元サイズと分割数は現行の`artifacts/manifest.json`に従います。大きなSTEPを一度復元するため、十分なメモリーと一時保存領域が必要です。

画像基準は`web/e2e/snapshots/`に保存します。固定バージョンのソフトウェア描画・視点・画面寸法で3Dキャンバスを比較します。OS差を考慮した小さな画素差許容があります。基準更新時は理由と差分をレビューし、失敗の解消だけを目的に更新しないでください。

瀬戸大橋R03は船の橋下横断、下層電車の編成間隔、個別の表示切替と追従視点を検証します。
水面は時計の数値だけでなく、実際のPNGが動いて変わること、波の停止時に同じ画面を保つこと、
夜間の色が変わることを比較します。全体停止・画面外・図面切替・OSの動作抑制も対象です。
元GLBの全頂点と表示用バッチの初期姿勢、24車両×4主塔の96通行組合せはNodeで別に検査します。
アンカレイジと公鉄通廊の相交、全線電車包絡、元横桁の突出と修正後の解消はPythonのCAD実体で検査します。

```bash
npm run test:e2e:update
```

CIでは画面とテストだけを変更するPRに限り、CADの7グループを省略できます。PRからは公開しません。同じPRに新しいコミットを追加すると、古い検証は停止します。公開処理はPRと別のキューで順番に実行します。

ブラウザー検証はPRでは12グループを個別に実行します。`main`の公開時は同じ12グループを7台のランナーに割り振り、各ランナーで最大2グループを順に実行します。最初のグループが失敗しても次を実行し、レポートは個別に保存します。どのグループが失敗しても公開を中止します。瀬戸大橋はデスクトップではアニメーション（`@bridge-motion`）と元のCADファイルとの照合（`bridge`）を分け、モバイルではまとめて検証します。

各ランナーでnpmとChromiumのインストールを開始し、並行して同じ`github-pages`アーカイブをダウンロードします。テストの開始前に両方の成功を確認します。CAD用Pythonパッケージはインポート時に必要なモジュールをコンパイルします。

`main`の公開時は、ビルドと並行して[Ubuntuのフォント5パッケージ](../web/ci/browser_fonts.py)をキャッシュします。初回取得は30秒で打ち切ります。PRではビルド時に同じキーを一度照会し、完全一致した場合だけブラウザー検証でキャッシュを読み込みます。PRではフォントの事前取得もキャッシュへの書き込みも行いません。各ランナーでAPTの索引にあるSHA-256と照合し、一致したパッケージだけをオフラインでインストールします。キャッシュの有無にかかわらず、Playwrightの依存関係のインストールは毎回実行します。

振り分けは[ブラウザー検証の一覧](../web/ci/browser-matrix.mjs)で管理します。`web/`で`node ci/check-browser-matrix.mjs`を実行すると、Playwrightが検出した全テストが端末ごとにちょうど1回ずつ割り当てられているか確認できます。失敗時のトレース、画像、HTMLレポートはActionsの`browser-regression-report-<端末>-<グループ>`に保存されます。ローカルの`web/test-results/`と`web/playwright-report/`はGit対象外です。

検証済みの配信用CADファイルと表示用メタデータは、`main`へのプッシュ時だけキャッシュに保存します。[キーの計算](../.github/ci/prepared_key.py)にはGitインデックス上の入力ファイルとLFSポインターを使います。検証日時や検証コードだけの変更ではキーを変えません。`dist/`は毎回ビルドし、圧縮ファイルの復元と容量制限を確認します。

CADの検証グループは`src/cad_pipeline.py`の共通カタログからCIへ渡します。タワーの保存成果物、その他の保存成果物、一般の単体検証、東京タワーR09/R10/R11の実体検証、住宅解析の計7グループを並列実行します。

WebビルドはCADの実行計画と同時に開始できます。どちらも同じSHA-256一覧からGit LFSのキャッシュキーを作ります。書き込みは計画ジョブだけが行い、キャッシュがなければそれぞれがGit LFSから取得します。各グループの前後で同じリリースのソース・成果物ハッシュを照合し、ローカルの`--validate`と再生成時の検証は全カタログを実行します。

断面比較（`section-caps-wasm.test.mjs`）は同じランナー上で、集合住宅（`^apartment `）とそれ以外を別プロセスで並列実行します。どちらかが失敗すると公開を中止します。ほかの単体テストはビルド時に準備した成果物を使います。すべてのCADグループ、Webビルド、単体テスト、両ブラウザー検証の成功後にPagesを公開します。

```bash
# CIと同じグループを読み取り専用で検証する例
.venv/bin/python src/cad_pipeline.py --validate --validation-group tokyo-r11
```

`npm test`の前処理と`npm run build`は同じ成果物準備処理を使います。入力ソース・CAD・配信ヘルパー・依存ロックと、生成済み配信ファイル・表示メタデータのSHA-256がすべて一致する場合、圧縮と輪郭生成を再利用します。完全一致しない場合でも、同じNodeバージョンと圧縮処理で作成したgzipは、元データ、各分割ファイル、展開後のSHA-256を照合して再利用できます。リリース記録、目録、輪郭、表示用メタデータは更新し、CADの鮮度を毎回検証します。端末内の`web/.artifact-preparation-cache.json`はGit対象外です。

## 描画負荷と初期表示

塔の読み込み中は、同じマニフェストから生成した小さな概形を表示します。詳細GLB・平面・立面の先読みは並行して継続します。この概略図はCADや詳細GLBの代用ではありません。

不透明な塔体を材質・高さ帯ごとの表示メッシュにまとめます。元の名前付き部材、形状、分類、20か所の接合部、独立した鋲、STEP/GLBは保持します。

```bash
npm run bench:landmarks -- --samples 3 --output /tmp/landmark-batches.json
```

Node計測は可視メッシュ数、三角形数、結合準備のCPU時間です。FPSやGPU時間ではありません。2026-11-01の東京タワーR07計測では、可視メッシュ5,775個が3,352個に減り、2,440個の対象鋼材が17個の表示メッシュになりました。三角形254,660枚は同じです。これはR07の記録であり、R08以降の現行モデルの値ではありません。「自動」鋲表示や画角でも数値は変わります。

2026-11-01の東京タワーR07・Chromium 156・SwiftShader・デスクトップ正面視点（昼・鋲は自動）では、実際の描画呼出数が5,865から3,442へ約41%減りました。同じ環境で変更前後のキャンバス画素も直接比較しています。これは当該条件での描画呼出数の結果であり、端末一般のFPS改善率ではありません。

実ブラウザーでは`?model=tokyo-tower&view=3d&renderBatching=off`と通常表示を同一視点・昼夜・鋲設定で比較できます。`data-render-calls`は実際のThree.js描画呼出数、`data-render-cpu-ms`はCPU側のrender呼出時間で、GPU完了時間ではありません。転送展開、GLB解析、準備、初回描画の各時間もキャンバスのdatasetに記録します。Rust追加移植は計測結果から判断します。

## 简体中文

新增本地照片叠加、位置/缩放/透明度调整和PNG/JSON导出。照片不会上传；手动对比不代表实测精度。Playwright覆盖桌面/移动端、七种模型、三语言、昼夜、图纸和分块STEP。东京塔仅合并显示网格，保留CAD部件与几何。

完整 CAD 验证分为 7 组，Web 构建可与 CAD 任务规划同时开始。桌面端单独运行濑户大桥动画测试，移动端仍在同一组验证整座桥。公寓与其余模型的剖面对比在同一台运行器上并行执行。所有发布检查通过后才会部署。每个浏览器任务并行安装依赖和下载 Pages 构建包，两者均成功后才运行测试。

PR 的 12 组浏览器检查分别运行。`main` 发布时，同样的 12 组检查分配给 7 台运行器，每台依次运行最多两组。第一组失败后仍执行第二组，各组单独保存报告。

只有 `main` 发布时会并行预取 5 个 Ubuntu 字体包并写入缓存，预取限时 30 秒。PR 构建使用相同的键查询一次，精确命中后，浏览器任务才会读取缓存。各运行器用自己的 APT 索引核对 SHA-256，仅离线安装校验通过的包。无论缓存是否命中，Playwright 都会执行完整的依赖安装。

只有 `main` 写入 CAD 资源缓存。验证时间和验证代码不影响缓存键。完整命中需核对全部输入和输出。部分命中时，构建会检查源文件、分块及解压后的哈希，只复用通过验证的压缩资源，重新生成当前发布记录、清单、轮廓和显示元数据。每次构建仍会检查 CAD 文件与源码是否一致。

濑户大桥另检查船只横穿桥轴、四节列车间距、水波实际像素变化和关闭后的静止，以及昼夜显示。
原生CAD实体检查锚碇通廊、全线电车包络和横梁穿轨的修复；显示批处理保留原GLB顶点与初始姿态。

## English

Device-local photo overlays support alignment and PNG/JSON review exports. Photos are never uploaded; manual comparison does not establish surveyed accuracy. Playwright covers desktop/mobile, seven models, localization, lighting, drawings and reconstructed STEP downloads. Display batching preserves CAD parts and geometry.

The full CAD catalog runs in seven groups. The web build can start alongside CAD planning. Desktop bridge animation tests run separately from native download checks. Mobile keeps the bridge suite together. The apartment and remaining section comparisons run concurrently on one runner. Deployment requires all CAD and web checks to pass. Each browser job installs dependencies while downloading the Pages artifact. Tests require both operations to succeed.

PRs run all 12 browser suites as separate jobs. Releases on `main` distribute the same suites across seven runners. Each runner runs up to two suites in sequence and saves separate reports. A failed first suite still allows the second to run.

Only releases on `main` prefetch and cache the five Ubuntu font packages. The prefetch runs alongside the viewer build with a 30-second timeout. Each PR build looks up the same key once. Browser jobs restore the cache only on an exact hit. Each runner checks SHA-256 against its own APT index before installing cached packages offline. Playwright always runs its full dependency installation.

Only `main` writes prepared CAD assets to the shared cache. Validation timestamps and validation code do not affect the lookup key. Full reuse requires all input and output hashes to match. On a partial match, the build verifies the original files, chunks and decoded hashes before reusing gzip data. It refreshes the release record, manifest, outlines and viewer metadata. CAD freshness checks run every time.

Seto Ohashi additionally covers transverse boat passage, four-car consist spacing, rendered water-pixel changes,
independent water freezing and night colours. Native CAD checks cover anchorage passage, the full railway sweep
and the repaired floorbeam obstruction; display batching retains original GLB vertices and initial poses.
