export const templeId = 'temple-of-heaven';
export const templeNames = { en: 'Temple of Heaven · Beijing', zh: '北京天坛 · 祈年殿', ja: '北京天壇 · 祈年殿' };
export const templeFolder = 'models/temple_of_heaven/';
export const templeFile = templeFolder + 'temple_of_heaven.glb';
export const views = ['south', 'aerial', 'eaves', 'hall', 'ceiling'] as const;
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
export type TempleSettings = { view: TempleView; night: boolean; hidden: TempleLayer[]; reset: number; label: string };
export function templeUrl(current: string) {
  const url = new URL(current);
  const time = url.searchParams.get('environment');
  url.search = '?model=' + templeId + '&view=3d';
  if (time === 'day' || time === 'night') url.searchParams.set('environment', time);
  return url.href;
}
