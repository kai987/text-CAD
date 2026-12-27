import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  advance,
  atAltar,
  bowAmount,
  burner,
  canVisit,
  ground,
  visitArea,
  visitFromSearch,
  visitStops,
} from '../src/temple-path.ts';

const stop = (key) => ({ ...visitStops[key], yaw: 0 });
const close = (n, expected) => assert.ok(Math.abs(n - expected) < 1e-6, `${n} != ${expected}`);

test('all walk links land on accessible ground and reject invalid options', () => {
  for (const [id, { x, z }] of Object.entries(visitStops)) {
    assert.equal(visitFromSearch('?walk=' + id), id);
    assert.ok(canVisit(x, z), id);
    assert.equal(visitArea(stop(id)), id);
  }
  assert.equal(visitArea({ ...stop('entrance'), z: -19 }), 'court');
  assert.equal(visitArea({ ...stop('entrance'), z: 0, x: 19 }), 'court');
  for (const key of ['', 'toString', '__proto__', 'parking']) assert.equal(visitFromSearch('?walk=' + key), null);
});

test('walk the three flights and cross the south sill in both directions without tunnelling through the altar', async () => {
  const plan = JSON.parse(await readFile(new URL('../../models/temple_of_heaven/manifest.json', import.meta.url)));
  const p = stop('court');
  close(ground(p.x, p.z), 0);
  for (const [index, diameter] of plan.model.terraceDiameters.entries()) {
    const landing = diameter / 2 - 1;
    advance(p, 1, 0, p.z - landing);
    close(p.z, landing);
    close(ground(p.x, p.z), [1.7, 3.42, plan.model.terraceHeight][index]);
  }
  advance(p, 1, 0, p.z - 11.86);
  close(ground(p.x, p.z), 6.08);
  advance(p, 1, 0, 8);
  close(ground(p.x, p.z), 5.88);
  assert.equal(visitArea(p), 'hall');
  advance(p, 1, 0, 25);
  assert.equal(visitArea(p), 'altar');
  assert.ok(p.z > -3.66 && p.z < -3.5);
  advance(p, -1, 0, 55 - p.z);
  close(p.z, 55);
});

test('railings, lattice screens, folded doors, pillars and offering tables block walking', () => {
  for (const r of [45.15, 39.65, 34.1]) {
    const coord = (r - 0.35) / Math.SQRT2;
    assert.ok(!canVisit(coord, coord));
    assert.ok(!canVisit(4.24, r + 1));
  }
  for (const [n, r] of [
    [12, 12.04],
    [12, 8.22],
    [4, 4.33],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * 2 * Math.PI) / n;
      assert.ok(!canVisit(r * Math.sin(a), r * Math.cos(a)));
    }
  }
  for (const [x, z] of [
    [0, -11.87],
    [11.87, 0],
    [1.57, 11],
    [-1.57, 11],
    [-5.52, -2.24],
    [5.52, -2.24],
    [0, -5.75],
  ]) {
    assert.ok(!canVisit(x, z));
  }
  const p = { ...stop('entrance'), x: 2 };
  advance(p, 1, 0, 30);
  assert.ok(p.z >= 12);
  const side = { ...stop('hall'), x: 5.52 };
  advance(side, 1, 0, 20);
  assert.ok(side.z > -1.58);
});

test('offering requires facing the actual censer from the front, and a bow returns exactly to rest', () => {
  const p = stop('altar');
  assert.ok(atAltar(p));
  assert.ok(!atAltar({ ...p, yaw: Math.PI }));
  assert.ok(!atAltar({ ...p, pitch: 1 }));
  assert.ok(!atAltar({ ...p, z: burner.z - 5 }));
  assert.ok(!atAltar(stop('hall')));
  for (const [progress, bend] of [
    [0, 0],
    [0.4, 1],
    [0.5, 1],
    [1, 0],
    [2, 0],
  ])
    close(bowAmount(progress), bend);
});
