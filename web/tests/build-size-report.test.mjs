import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareBuildSizes, reportBuildSizes, saveBuildSizes } from '../scripts/build-size-report.mjs';

test('reports exact deployed byte deltas across chunking, added and removed files, and renamed bundles', () => {
  const before = { 'artifacts/STEP/tower.step.gz': 50, 'drawing.pdf': 10, 'assets/app-12345678.js': 5 };
  const after = { 'artifacts/STEP/tower.step.gz.part-001': 40, 'artifacts/STEP/tower.step.gz.part-002': 40,
    'assets/app-87654321.js': 7, 'new.svg': 15 };
  assert.deepEqual(compareBuildSizes(before, after), { delta: 37, changes: [
    { name: 'artifacts/STEP/tower.step', delta: 30 }, { name: 'new.svg', delta: 15 },
    { name: 'drawing.pdf', delta: -10 }, { name: 'assets/app.js', delta: 2 },
  ] });
  assert.deepEqual(compareBuildSizes(after, after), { delta: 0, changes: [] });
});

test('first build, subsequent comparison, and unavailable baseline remain distinguishable', async t => {
  const root = await mkdtemp(join(tmpdir(), 'cad-size-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'baseline.json'), summary = join(root, 'summary.md');
  await reportBuildSizes(file, { 'a.dxf.gz': 200 }, 256, summary);
  await saveBuildSizes(file, { 'a.dxf.gz': 200 });
  await reportBuildSizes(file, { 'a.dxf.gz': 224 }, 256, summary);
  await writeFile(file, '{');
  await reportBuildSizes(file, { 'a.dxf.gz': 225 }, 256, summary);
  const text = await readFile(summary, 'utf8');
  assert.match(text, /First measurement/);
  assert.match(text, /\+24 bytes  a\.dxf/);
  assert.match(text, /Previous size comparison unavailable/);
});
