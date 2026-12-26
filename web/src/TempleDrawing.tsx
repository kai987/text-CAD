import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, FileText, Maximize, Minus, Plus } from 'lucide-react';
import { asset } from './data';
import { useLanguage } from './LanguageContext';
import DownloadFile from './DownloadFile';
import { sheetPath, sheets, templePDF } from './temple-model';
import type { TempleSheet } from './temple-model';

export const drawingCopy = {
  en: {
    key: {
      hall: ['Central columns · 4', 'Inner ring · 12', 'Eave ring · 12', 'Offering dais', 'South entrance'],
      terraces: ['Lower · Ø 90.3 m', 'Middle · Ø 79.3 m', 'Upper · Ø 68.2 m', 'Roof outline', 'Ceremonial ramp'],
      elevation: ['Gilded finial', 'Blue glazed tiles', 'Inscribed plaque', 'Timber brackets', 'Main portal'],
      section: ['Central caisson', 'Central columns', 'Inner ring', 'Eave ring', 'Offering dais'],
    },
    tabs: ['3D model', 'Floor plans', 'Elevation', 'Section', 'Downloads'],
    names: { hall: 'Hall plan', terraces: 'Terrace plan', elevation: 'South elevation', section: 'Section A–A' },
    fit: 'Fit to window',
    smaller: 'Zoom out',
    bigger: 'Zoom in',
    pdf: 'All four A3 sheets',
    step: '3D CAD assembly',
    solids: '502 named solids · mm · simplified profiles',
    cad: 'Editable dimensions · mm',
    tools: 'Drawing controls',
    sources: 'Source files',
    models: '3D models',
    drawings: 'Plans, elevation and section',
    code: ['Shared geometry', 'Drawing generator', 'A3 sheet layout', 'STEP generator', 'Generate and check CAD'],
    error: 'The drawing could not be loaded.',
    retry: 'Try again',
    waiting: 'Loading drawing…',
    download: 'Download',
    note: 'Visual reconstruction · Chinese and English annotations',
  },
  zh: {
    key: {
      hall: ['龙井柱 · 4 根', '金柱 · 12 根', '檐柱 · 12 根', '供台', '南门'],
      terraces: ['下层 · Ø 90.3 m', '中层 · Ø 79.3 m', '上层 · Ø 68.2 m', '殿顶投影', '御路'],
      elevation: ['鎏金宝顶', '蓝色琉璃瓦', '祈年殿匾额', '斗拱', '南门'],
      section: ['藻井', '龙井柱', '金柱', '檐柱', '供台'],
    },
    tabs: ['三维模型', '平面图', '立面图', '剖面图', '文件下载'],
    names: { hall: '祈年殿平面图', terraces: '祈谷坛总平面图', elevation: '南立面图', section: '东西剖面图 A–A' },
    fit: '适合窗口',
    smaller: '缩小',
    bigger: '放大',
    pdf: '全套四张 A3 图纸',
    step: '三维 CAD 装配体',
    solids: '502 个命名实体 · 毫米 · 简化轮廓',
    cad: '可编辑尺寸 · 毫米',
    tools: '图纸工具',
    sources: '源文件',
    models: '三维模型',
    drawings: '平面、立面和剖面图',
    code: ['共用几何参数', '图纸生成程序', 'A3 图框与标注', 'STEP 生成程序', 'CAD 生成与校验'],
    error: '图纸加载失败。',
    retry: '重试',
    waiting: '正在加载图纸…',
    download: '下载',
    note: '视觉复原 · 图纸采用中英文标注',
  },
  ja: {
    key: {
      hall: ['龍井柱 · 4本', '内周の柱 · 12本', '軒柱 · 12本', '祭壇', '南入口'],
      terraces: ['下層 · Ø 90.3 m', '中層 · Ø 79.3 m', '上層 · Ø 68.2 m', '屋根の投影', '御路'],
      elevation: ['金色の宝頂', '青い瑠璃瓦', '祈年殿の扁額', '組物', '南入口'],
      section: ['中央の藻井', '龍井柱', '内周の柱', '軒柱', '祭壇'],
    },
    tabs: ['3Dモデル', '平面図', '立面図', '断面図', 'ダウンロード'],
    names: { hall: '祈年殿平面図', terraces: '祈穀壇配置図', elevation: '南立面図', section: '東西断面図 A–A' },
    fit: '全体表示',
    smaller: '縮小',
    bigger: '拡大',
    pdf: 'A3 図面全4枚',
    step: '3D CAD アセンブリ',
    solids: '名前付きソリッド502点 · mm · 簡略形状',
    cad: '編集可能な寸法 · mm',
    tools: '図面操作',
    sources: 'ソースファイル',
    models: '3Dモデル',
    drawings: '平面図・立面図・断面図',
    code: ['共通の形状パラメータ', '図面生成', 'A3 図枠と寸法', 'STEP 生成', 'CAD 生成と検証'],
    error: '図面を読み込めません。',
    retry: '再試行',
    waiting: '図面を読み込み中…',
    download: 'ダウンロード',
    note: '鑑賞用の復元モデル · 図面注記は中国語と英語',
  },
};

export function TempleDrawing({ sheet, plan }: { sheet: TempleSheet; plan: (to: 'plan' | 'terraces') => void }) {
  const { locale } = useLanguage();
  const t = drawingCopy[locale];
  const [size, setSize] = useState(0);
  const [compact, setCompact] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const focus = useRef([0.5, 0.5]);
  const index = sheets.indexOf(sheet);
  const title = t.names[sheet];
  useEffect(() => {
    const box = host.current!;
    const observer = new ResizeObserver(() => {
      const small = box.clientWidth < 610;
      setCompact(small);
      const ratio = small ? 303 / 269 : 420 / 297;
      setSize(Math.min(box.clientWidth - 24, (box.clientHeight - 24) * ratio));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const box = host.current!;
    box.scrollLeft = box.scrollWidth * focus.current[0] - box.clientWidth / 2;
    box.scrollTop = box.scrollHeight * focus.current[1] - box.clientHeight / 2;
  }, [size, zoom, phase]);
  function changeZoom(next: number) {
    const box = host.current!;
    focus.current = [
      (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
      (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
    ];
    setZoom(Math.max(1, Math.min(6, next)));
  }
  const url = asset(sheetPath(sheet, 'svg'));
  return (
    <section className="q-sheet" aria-label={title}>
      <div className="q-tools" role="group" aria-label={t.tools}>
        <div className="q-switch">
          {sheet === 'hall' || sheet === 'terraces' ? (
            (['hall', 'terraces'] as const).map((key) => (
              <button key={key} aria-pressed={sheet === key} onClick={() => plan(key === 'hall' ? 'plan' : 'terraces')}>
                {t.names[key]}
              </button>
            ))
          ) : (
            <strong>{title}</strong>
          )}
        </div>
        <div className="q-zoom">
          <button aria-label={t.smaller} title={t.smaller} disabled={zoom <= 1} onClick={() => changeZoom(zoom / 1.5)}>
            <Minus size={16} />
          </button>
          <output>{Math.round(zoom * 100)}%</output>
          <button aria-label={t.bigger} title={t.bigger} disabled={zoom >= 6} onClick={() => changeZoom(zoom * 1.5)}>
            <Plus size={16} />
          </button>
          <button aria-label={t.fit} title={t.fit} onClick={() => changeZoom(1)}>
            <Maximize size={15} />
          </button>
        </div>
        <div className="q-links">
          <a href={asset(templePDF) + '#page=' + (index + 1)} target="_blank" rel="noreferrer" title={t.pdf}>
            <FileText size={15} />
            PDF
          </a>
          <DownloadFile
            compact
            path={sheetPath(sheet, 'dxf')}
            type="DXF"
            locale={locale}
            title={title}
            detail={t.cad}
            revision="T01-D01"
            download={t.download}
          >
            <Download size={15} />
            DXF
          </DownloadFile>
        </div>
      </div>
      <div
        ref={host}
        className="q-scroll"
        data-zoomed={zoom > 1}
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || zoom === 1 || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX + e.currentTarget.scrollLeft, y: e.clientY + e.currentTarget.scrollTop };
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            e.currentTarget.scrollLeft = drag.current.x - e.clientX;
            e.currentTarget.scrollTop = drag.current.y - e.clientY;
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onDoubleClick={() => changeZoom(zoom === 1 ? 2 : 1)}
      >
        {phase === 'loading' && <span role="status">{t.waiting}</span>}
        {phase === 'failed' ? (
          <div role="alert">
            {t.error}{' '}
            <button
              className="outline-button"
              onClick={() => {
                setPhase('loading');
                setAttempt((n) => n + 1);
              }}
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <div className="q-crop" style={{ width: size * zoom, aspectRatio: compact ? '303/269' : '420/297' }}>
            <img
              draggable={false}
              src={attempt ? url + (url.includes('?') ? '&' : '?') + 'retry=' + attempt : url}
              alt={title}
              style={{
                width: compact ? (420 / 303) * 100 + '%' : '100%',
                transform: compact ? 'translate(-1.07143%, -1.51515%)' : undefined,
                visibility: phase === 'ready' ? 'visible' : 'hidden',
              }}
              onLoad={() => setPhase('ready')}
              onError={() => setPhase('failed')}
            />
          </div>
        )}
      </div>
      {compact && (
        <ol className="q-key">
          {t.key[sheet].map((value, n) => (
            <li key={value}>
              <b>{n + 1}</b>
              {value}
            </li>
          ))}
        </ol>
      )}
      <footer>
        <b>
          Q–0{index + 1} &nbsp; / &nbsp; A3 &nbsp; 1:{[125, 500, 200, 200][index]}
        </b>
        <span>{t.note}</span>
      </footer>
    </section>
  );
}
