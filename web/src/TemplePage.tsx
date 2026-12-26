import ModelSelect from './ModelSelect';
import { useEffect, useRef, useState } from 'react';
import { Layers, Moon, RotateCcw, Sun } from 'lucide-react';
import { asset, repository } from './data';
import { loadDownloadManifest, type ArtifactManifest } from './download-resource';
import { useLanguage } from './LanguageContext';
import { useTheme } from './ThemeContext';
import { isLocale, languageNames, locales } from './localization';
import { isThemePreference } from './theme-preferences';
import { initialSceneLighting, saveSceneLighting, sceneLightingUrl } from './scene-lighting-settings';
import { layers, templeFolder, templeId, templeNames, views } from './temple-model';
import type { TempleLayer, TempleSettings, TempleView } from './temple-model';
import type { createTempleViewer } from './temple-viewer';
import DownloadFile from './DownloadFile';
import './temple.css';

const words = {
  en: {
    hall: 'Hall of Prayer for Good Harvests',
    place: 'Temple of Heaven · Beijing',
    parts: 'Layers',
    all: 'Show all',
    views: ['South', 'Aerial', 'Eaves', 'Interior', 'Caisson'],
    layers: [
      'Tiled roofs and finial',
      'Painted brackets',
      'Doors and plaque',
      '28 pillars',
      'Coffered ceiling',
      'Altar and floor',
      'Marble terraces',
      'Balustrades',
    ],
    description:
      'A visual reconstruction of the prayer hall and its three-tiered altar. The 36.8 m overall height includes the 5.2 m terraces. Roof curves, painted motifs, furnishings and light are interpretations.',
    files: ['Textured 3D model', 'Model generator', 'Mesh builder', 'Decorative artwork', 'Dimensions and checksums'],
    formats: [
      'Self-contained GLB · metres · Y up',
      'Python · run with mesh.py and paint.py',
      'Python · indexed geometry',
      'Python · painted patterns and stone relief',
      'JSON · T01',
    ],
    source: 'Beijing Municipal Park Management Center',
    loading: 'Loading the hall…',
    error: 'The hall could not be loaded.',
    retry: 'Try again',
  },
  ja: {
    hall: '祈年殿',
    place: '天壇公園 · 北京',
    parts: '部材表示',
    all: 'すべて表示',
    views: ['南面', '鳥瞰', '軒下', '殿内', '藻井'],
    layers: [
      '瑠璃瓦と宝頂',
      '彩色された組物',
      '扉と扁額',
      '28本の柱',
      '格天井と藻井',
      '祭壇と床',
      '三層の基壇',
      '石の欄干',
    ],
    description:
      '祈年殿と三層の祈穀壇を再現した鑑賞用モデルです。全高36.8 mには基壇5.2 mを含みます。屋根の曲線、彩画、調度、照明には推定を含みます。',
    files: ['テクスチャ付き3Dモデル', 'モデル生成', 'メッシュ生成', '彩画と装飾', '寸法とチェックサム'],
    formats: [
      'GLB · メートル · Y軸が上',
      'Python · mesh.py、paint.py と一緒に実行',
      'Python · 形状データ',
      'Python · 彩画と石彫',
      'JSON · T01',
    ],
    source: '北京市公園管理センター',
    loading: '祈年殿を読み込み中…',
    error: 'モデルを読み込めませんでした。',
    retry: '再試行',
  },
  zh: {
    hall: '祈年殿',
    place: '天坛公园 · 北京',
    parts: '部件显示',
    all: '显示全部',
    views: ['南立面', '鸟瞰', '斗拱', '殿内', '藻井'],
    layers: ['蓝瓦与宝顶', '斗拱与彩画', '门窗与匾额', '28 根木柱', '天花与藻井', '祭台与地面', '三层祈谷坛', '石雕栏杆'],
    description:
      '本模型展示天坛祈年殿与三层祈谷坛。总高 36.8 米，含 5.2 米台基。屋面曲线、彩画纹饰、陈设和灯光均为视觉复原。',
    files: ['带纹理的三维模型', '模型生成程序', '网格构建程序', '彩画与装饰', '尺寸与校验值'],
    formats: [
      '独立 GLB · 米 · Y 轴向上',
      'Python · 与 mesh.py 和 paint.py 一同运行',
      'Python · 三维几何',
      'Python · 彩画与石雕纹样',
      'JSON · T01',
    ],
    source: '北京市公园管理中心',
    loading: '正在加载祈年殿…',
    error: '无法加载祈年殿模型。',
    retry: '重试',
  },
};
const files = ['temple_of_heaven.glb', 'generate.py', 'mesh.py', 'paint.py', 'manifest.json'];


export default function TemplePage() {
  const { locale, copy: base, setLocale } = useLanguage();
  const { preference, setPreference } = useTheme();
  const copy = words[locale];
  const [download, setDownload] = useState(() => new URLSearchParams(location.search).get('view') === 'files');
  const [view, setView] = useState<TempleView>(() => {
    const camera = new URLSearchParams(location.search).get('camera');
    return views.find((v) => v === camera) ?? 'south';
  });
  const [lighting, setLighting] = useState(() => {
    try {
      return initialSceneLighting(location.search, window.localStorage);
    } catch {
      return initialSceneLighting(location.search);
    }
  });
  const [manifest, setManifest] = useState<ArtifactManifest | null>(null);
  useEffect(() => {
    if (!download || manifest) return;
    let active = true;
    void loadDownloadManifest(asset('manifest.json')).then((value) => {
      if (active) setManifest(value);
    });
    return () => {
      active = false;
    };
  }, [download, manifest]);
  const [hidden, setHidden] = useState<TempleLayer[]>([]);
  const [show, setShow] = useState(false);
  const [reset, setReset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'error' | 'ready'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createTempleViewer> | null>(null);
  const night = lighting.environment === 'night';
  const latest = useRef<TempleSettings>({ view, night, hidden, reset, label: copy.hall });
  useEffect(() => {
    latest.current = { view, night, hidden, reset, label: copy.hall };
    viewer.current?.update(latest.current);
  }, [view, night, hidden, reset, copy]);
  useEffect(() => {
    document.title = templeNames[locale] + ' · text-CAD';
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.description);
  }, [locale, copy]);
  useEffect(() => {
    try {
      saveSceneLighting(window.localStorage, lighting);
    } catch {
      /* session only */
    }
    const url = new URL(sceneLightingUrl(location.href, lighting));
    url.searchParams.set('view', download ? 'files' : '3d');
    if (view === 'south') url.searchParams.delete('camera');
    else url.searchParams.set('camera', view);
    history.replaceState(null, '', url);
  }, [download, lighting, view]);
  useEffect(() => {
    if (download || !host.current) return;
    const container = host.current;
    let active = true;
    setPhase('loading');
    const fail = (error: unknown) => {
      if (!active) return;
      console.error('Temple of Heaven', error);
      setPhase('error');
    };
    // Direct download links don't need Three.js or a WebGL context.
    void import('./temple-viewer').then(({ createTempleViewer }) => {
      if (active) viewer.current = createTempleViewer(container, latest.current, () => setPhase('ready'), fail);
    }).catch(fail);
    return () => {
      active = false;
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, [attempt, download]);
  const tabs = base.app.tabs;
  return (
    <div className="app-shell temple-app">
      <a className="skip-link" href="#main-content">
        {base.app.skip}
      </a>
      <header className="app-header">
        <a className="wordmark" href={import.meta.env.BASE_URL} aria-label={base.app.home}>
          text-CAD
        </a>
        <nav aria-label={base.app.nav}>
          <button
            className={'nav-tab' + (!download ? ' active' : '')}
            aria-current={!download ? 'page' : undefined}
            onClick={() => setDownload(false)}
          >
            {tabs['3d']}
          </button>
          <button
            className={'nav-tab' + (download ? ' active' : '')}
            aria-current={download ? 'page' : undefined}
            onClick={() => setDownload(true)}
          >
            {tabs.files}
          </button>
        </nav>
        <div className="header-actions">
          <label className="theme-control">
            <span className="sr-only">{base.theme.label}</span>
            <select
              value={preference}
              onChange={(e) => {
                if (isThemePreference(e.target.value)) setPreference(e.target.value);
              }}
            >
              <option value="system">{base.theme.system}</option>
              <option value="light">{base.theme.light}</option>
              <option value="dark">{base.theme.dark}</option>
            </select>
          </label>
          <label className="language-control">
            <span className="sr-only">{base.app.language}</span>
            <select
              value={locale}
              onChange={(e) => {
                if (isLocale(e.target.value)) setLocale(e.target.value);
              }}
            >
              {locales.map((id) => (
                <option key={id} value={id}>
                  {languageNames[id]}
                </option>
              ))}
            </select>
          </label>
          <a href={repository} className="repo-link" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </header>
      <div className="model-switcher">
        <label htmlFor="model-choice">{base.models.label}</label>
        <ModelSelect value={templeId} />
        {!download && (
          <div className="scene-environment">
            {(['day', 'night'] as const).map((time, i) => (
              <button
                key={time}
                className={'scene-time' + (lighting.environment === time ? ' selected' : '')}
                aria-label={base.sceneLighting[time]}
                aria-pressed={lighting.environment === time}
                onClick={() => setLighting((s) => ({ ...s, environment: time }))}
              >
                {i === 0 ? <Sun size={15} /> : <Moon size={15} />}
                <span>{base.sceneLighting[time]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <main id="main-content">
        {download ? (
          <div className="downloads-page">
            <header>
              <h1>{locale === 'en' ? templeNames[locale] + ' · ' + copy.hall : templeNames[locale]}</h1>
              <p>{copy.description}</p>
            </header>
            <div className="download-list">
              {files.map((name, i) => (
                <DownloadFile
                  key={name}
                  path={templeFolder + name}
                  type={name.split('.').at(-1)!.toUpperCase()}
                  locale={locale}
                  title={copy.files[i]}
                  detail={copy.formats[i]}
                  manifest={manifest}
                  revision="T01"
                  download={tabs.files}
                />
              ))}
            </div>
            <section className="assumptions">
              <a
                href="https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html"
                target="_blank"
                rel="noreferrer"
              >
                {copy.source}
              </a>
            </section>
          </div>
        ) : (
          <section className="temple-stage" aria-label={base.model.region} data-night={night}>
            <div className="temple-scene" ref={host} />
            <div className="temple-title">
              <span>{copy.place}</span>
              <h1>{copy.hall}</h1>
            </div>
            <div className="temple-tools">
              <button aria-label={copy.parts} title={copy.parts} aria-expanded={show} onClick={() => setShow((v) => !v)}>
                <Layers size={17} />
                <span>{copy.parts}</span>
              </button>
              <button
                aria-label={base.model.reset}
                title={base.model.reset}
                onClick={() => {
                  setView('south');
                  setReset((v) => v + 1);
                  setHidden([]);
                  setShow(false);
                }}
              >
                <RotateCcw size={17} />
              </button>
            </div>
            {show && (
              <section className="temple-layers">
                {layers.map((id, i) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(id)}
                      onChange={() => setHidden((old) => (old.includes(id) ? old.filter((h) => h !== id) : [...old, id]))}
                    />
                    {copy.layers[i]}
                  </label>
                ))}
                <button className="outline-button" onClick={() => setHidden([])}>
                  {copy.all}
                </button>
              </section>
            )}
            {phase !== 'ready' && (
              <div className="temple-loading" role={phase === 'error' ? 'alert' : 'status'}>
                {phase === 'loading' ? (
                  copy.loading
                ) : (
                  <>
                    {copy.error}{' '}
                    <button className="outline-button" onClick={() => setAttempt((v) => v + 1)}>
                      {copy.retry}
                    </button>
                  </>
                )}
              </div>
            )}
            <div className="temple-views" role="group" aria-label={base.presets.region}>
              {views.map((id, i) => (
                <button
                  key={id}
                  aria-pressed={id === view}
                  onClick={() => {
                    setView(id);
                    setReset((r) => r + 1);
                    setShow(false);
                  }}
                >
                  {copy.views[i]}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
