import type { VisitStop } from './temple-path';

export const templeId = 'temple-of-heaven';
export const templeNames = { en: 'Temple of Heaven · Beijing', zh: '北京天坛 · 祈年殿', ja: '北京天壇 · 祈年殿' };
export const templeFolder = 'models/temple_of_heaven/';
export const templeFile = templeFolder + 'temple_of_heaven.glb';
export const views = ['south', 'aerial', 'eaves', 'hall', 'ceiling', 'overhead', 'cutaway', 'iso'] as const;
export type TempleView = (typeof views)[number];
export const layers = [
  'roofs',
  'brackets',
  'facade',
  'timber',
  'ceiling',
  'interior',
  'terraces',
  'balustrades',
] as const;
export type TempleLayer = (typeof layers)[number];
export type TempleSettings = {
  walk: VisitStop | null;
  view: TempleView;
  night: boolean;
  hidden: TempleLayer[];
  reset: number;
  label: string;
};
export function templeUrl(current: string) {
  const url = new URL(current);
  const time = url.searchParams.get('environment');
  url.search = '?model=' + templeId + '&view=3d';
  if (time === 'day' || time === 'night') url.searchParams.set('environment', time);
  return url.href;
}

export const sheets = ['hall', 'terraces', 'elevation', 'section'] as const;
export type TempleSheet = (typeof sheets)[number];
export type TemplePageId = '3d' | 'files' | 'plan' | Exclude<TempleSheet, 'hall'>;

export function templePage(search: string): TemplePageId {
  const id = new URLSearchParams(search).get('view');
  if (id === 'plan' || id === 'hall' || id === '1f') return 'plan';
  if (id === 'terraces' || id === 'section' || id === 'elevation' || id === 'files') return id;
  return '3d';
}

export const sheetPath = (sheet: TempleSheet, format: 'svg' | 'dxf') =>
  (format === 'svg' ? 'output/svg' : 'DXF') + '/temple_of_heaven/temple_' + sheet + '.' + format;
export const templePDF = 'output/pdf/temple_of_heaven/qinian_hall.pdf';
export const templeSTEP = 'STEP/temple_of_heaven/temple_of_heaven.step';
export const cadIndex = templeFolder + 'cad_manifest.json';
export const cadSources = ['hall_geometry.py', 'drawings.py', 'sheet.py', 'solids.py', 'cad.py'];
export const cadFiles = [
  templePDF,
  templeSTEP,
  ...sheets.flatMap((key) => [sheetPath(key, 'svg'), sheetPath(key, 'dxf')]),
  ...cadSources.map((name) => templeFolder + name),
  templeFolder + 'manifest.json',
];
