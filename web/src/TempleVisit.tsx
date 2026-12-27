import { ArrowUp, ArrowLeft, ArrowDown, ArrowRight, ChevronDown, Footprints, MapPin, X } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { visitStops, type VisitStop } from './temple-path';
import { bowCount, type Stage } from './temple-ritual';
import type { VisitAction, VisitState } from './temple-walk';

export const visitCopy = {
  en: {
    skip: 'Skip animation',
    stages: {
      wash: 'Cleanse hands',
      rub: 'Rub palms together',
      rinse: 'Rinse hands',
      dry: 'Dry hands with a towel',
      take: 'Take three sticks',
      light: 'Light and gently wave',
      raise: 'Raise to brow level',
      salute: 'Bow with incense',
      centre: 'Left hand · Centre',
      right: 'Left hand · Right',
      left: 'Left hand · Left',
      kneel: 'Three bows',
    } satisfies Record<Stage, string>,
    enter: 'Walk through',
    exit: 'Exit walk',
    mode: 'First person',
    jump: 'Go to',
    stops: { court: 'Marble terraces', entrance: 'South entrance', hall: 'Inside the hall', altar: 'Offering table' },
    approach: 'Go to altar',
    offer: 'Offer incense',
    bow: 'Bow',
    bowing: 'Bowing…',
    lit: 'Incense lit',
    move: 'WASD to walk',
    look: 'Drag to look · Click to capture mouse',
    unlock: 'Esc to release mouse',
    touch: 'Swipe to look · Hold arrows to walk',
    directions: ['Forward', 'Left', 'Back', 'Right'],
    repeat: 'Offer again',
    actions: 'Virtual gestures',
  },
  zh: {
    skip: '跳过动画',
    stages: {
      wash: '净手 · 双手入水',
      rub: '净手 · 交替揉洗',
      rinse: '净手 · 清水冲洗',
      dry: '用毛巾擦手',
      take: '请香三支',
      light: '点香 · 轻晃熄火',
      raise: '举香齐眉 · 默愿',
      salute: '持香鞠躬',
      centre: '左手插香 · 中',
      right: '左手插香 · 右',
      left: '左手插香 · 左',
      kneel: '叩拜',
    } satisfies Record<Stage, string>,
    enter: '漫游',
    exit: '退出漫游',
    mode: '第一人称',
    jump: '前往',
    stops: { court: '祈谷坛', entrance: '南门', hall: '祈年殿内', altar: '供案前' },
    approach: '前往供案',
    offer: '上香',
    bow: '鞠躬',
    bowing: '鞠躬中…',
    lit: '已上香',
    move: 'WASD 移动',
    look: '拖动转向 · 点击锁定鼠标',
    unlock: 'Esc 释放鼠标',
    touch: '滑动转向 · 按住方向键移动',
    directions: ['前进', '向左', '后退', '向右'],
    repeat: '再次上香',
    actions: '虚拟礼仪',
  },
  ja: {
    skip: '動作をスキップ',
    stages: {
      wash: '手を清める',
      rub: '両手をこすり洗いする',
      rinse: '手をすすぐ',
      dry: '手ぬぐいで手を拭く',
      take: '線香を三本取る',
      light: '火をつけて静かに振る',
      raise: '眉の高さに捧げる',
      salute: '線香を持ってお辞儀',
      centre: '左手で立てる · 中央',
      right: '左手で立てる · 右',
      left: '左手で立てる · 左',
      kneel: '拝礼',
    } satisfies Record<Stage, string>,
    enter: '見学する',
    exit: '見学を終了',
    mode: '一人称視点',
    jump: '移動先',
    stops: { court: '祈穀壇', entrance: '南門', hall: '祈年殿の内部', altar: '供物台の前' },
    approach: '供物台へ',
    offer: '香を供える',
    bow: '一礼する',
    bowing: '一礼中…',
    lit: '献香しました',
    move: 'WASDで移動',
    look: 'ドラッグで視点移動 · クリックでマウスを固定',
    unlock: 'Escでマウスを解放',
    touch: 'スワイプで視点移動 · 矢印の長押しで移動',
    directions: ['前進', '左へ', '後退', '右へ'],
    repeat: 'もう一度供える',
    actions: '仮想体験',
  },
};

function Censer() {
  return (
    <svg
      aria-hidden="true"
      width="25"
      height="25"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 15h20M6 15q0 7 8 7t8-7M10 22l-1 2m9-2 1 2M10 15 8 7m6 8V6m4 9 2-8" />
      <path d="M7 4h.1M14 3h.1M21 4h.1" strokeWidth="2" />
    </svg>
  );
}
function Bow() {
  return (
    <svg
      aria-hidden="true"
      width="25"
      height="25"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="20.5" cy="12" r="3.2" />
      <path d="m6 24 1-9 4-6.5q1.5-2.5 5-.5m-2 3 1 6 4 3M4 6q0 3 2 5M3 11l3 1 1-3" />
    </svg>
  );
}

type Props = {
  state: VisitState;
  go: (id: VisitStop | null) => void;
  move: (code: string, down: boolean) => void;
  act: (action: VisitAction | 'skip') => void;
};
const directions = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];

export default function TempleVisit({ state, go, move, act }: Props) {
  const { locale } = useLanguage();
  const t = visitCopy[locale];
  const near = state.area === 'altar',
    busy = !!state.action;
  return (
    <>
      <div className="visit-location">
        <MapPin size={19} aria-hidden />
        <div>
          <span>{t.mode}</span>
          <strong>{t.stops[state.area]}</strong>
        </div>
        <ChevronDown size={16} aria-hidden />
        <select
          aria-label={t.jump}
          value=""
          disabled={busy}
          onChange={(e) => {
            go(e.currentTarget.value as VisitStop);
            e.currentTarget.blur();
          }}
        >
          <option value="" disabled>
            {t.jump}
          </option>
          {(Object.keys(visitStops) as VisitStop[]).map((id) => (
            <option key={id} value={id}>
              {t.stops[id]}
            </option>
          ))}
        </select>
      </div>
      <button className="visit-exit" onClick={() => go(null)}>
        <X size={17} />
        {t.exit}
      </button>
      {state.look === 'locked' && <span className="visit-aim" aria-hidden />}
      {state.stage ? (
        <div className="visit-ritual">
          <span role="status">
            {t.stages[state.stage]}
            {state.bow > 0 && ` · ${state.bow} / ${bowCount}`}
          </span>
          <button type="button" onClick={() => act('skip')}>
            {t.skip}
          </button>
        </div>
      ) : (
        <>
          <div className="visit-pad" role="group" aria-label={t.mode}>
            {[ArrowUp, ArrowLeft, ArrowDown, ArrowRight].map((Icon, i) => (
              <button
                type="button"
                key={directions[i]}
                aria-label={t.directions[i]}
                disabled={busy}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  move(directions[i], true);
                }}
                onLostPointerCapture={() => move(directions[i], false)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') move(directions[i], true);
                }}
                onKeyUp={() => move(directions[i], false)}
                onBlur={() => move(directions[i], false)}
              >
                <Icon size={22} />
              </button>
            ))}
          </div>
          <div className="visit-actions" role="group" aria-label={t.actions}>
            <button
              type="button"
              disabled={busy}
              onClick={() => (near ? act('offer') : go('altar'))}
              aria-keyshortcuts={near ? 'I' : 'F'}
            >
              {near ? <Censer /> : <Footprints size={20} />}
              {near ? (state.lit ? t.repeat : t.offer) : t.approach}
              <kbd aria-hidden>{near ? 'I' : 'F'}</kbd>
            </button>
            <button type="button" disabled={busy} onClick={() => act('bow')} aria-keyshortcuts="B">
              <Bow />
              {state.action === 'bow' ? t.bowing : t.bow}
              <kbd aria-hidden>B</kbd>
            </button>
          </div>
          <div className="visit-help">
            <span className="visit-desktop">
              {t.move}　·　{state.look === 'drag' ? t.look : t.unlock}
            </span>
            <span className="visit-touch">{t.touch}</span>
          </div>
          <span className="sr-only" role="status">
            {state.action === 'bow' ? t.bowing : state.lit ? t.lit : ''}
          </span>
        </>
      )}
    </>
  );
}
