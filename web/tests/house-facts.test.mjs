import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHouseFacts, renderFacts } from '../src/house-facts.ts';
import { houseAssumptionsForFacts } from '../src/house-assumptions.ts';
const model = JSON.parse(await readFile(new URL('../../output/review/house_3d_assumptions_R01.json', import.meta.url), 'utf8'));
test('all languages use actual CAD storage heights and derived balcony clear area', () => {
  const facts = createHouseFacts(model), copy = houseAssumptionsForFacts(facts);
  assert.equal(facts.balconyClearArea, 7.191);
  for (const locale of ['zh', 'ja', 'en']) {
    assert.ok(copy[locale].some(line => /1800.*2000/.test(line)));
    assert.ok(copy[locale].some(line => line.includes('7.191')));
    assert.ok(copy[locale].every(line => !/\{\w+\}/.test(line)));
  }
});
test('modified source facts propagate into all translations without editing strings', () => {
  const changed = structuredClone(model);
  Object.assign(changed.geometry_parameters, { storage_cabinet_height: 1950, window_frame_depth: 80 });
  Object.assign(changed.plan_parameters, { balcony_depth: 1200, south_living_window_width: 2300 });
  const facts = createHouseFacts(changed), copy = houseAssumptionsForFacts(facts);
  assert.equal(facts.balconyClearArea, 8.789);
  for (const locale of ['zh', 'ja', 'en']) {
    assert.ok(copy[locale].some(line => /1800.*1950/.test(line)));
    assert.ok(copy[locale].some(line => /2300\/1600\/1800/.test(line)));
    assert.ok(copy[locale].some(line => /80/.test(line) && /窗框|窓枠|Window frames/.test(line)));
  }
});
test('missing or invalid CAD facts cannot silently substitute stale constants', () => {
  const invalid = structuredClone(model); delete invalid.geometry_parameters.storage_cabinet_height;
  assert.throws(() => createHouseFacts(invalid), /Missing CAD fact/);
  assert.throws(() => renderFacts('{unknown}', {}), /Unknown CAD fact/);
});

test('translated dimensions follow the 1200 mm balcony and 700 mm kitchen variant independently of sill height', () => {
  const variant = structuredClone(model);
  Object.assign(variant.plan_parameters, { balcony_depth: 1200, kitchen_depth: 700, south_window_sill: 75, stair_landing: 950 });
  Object.assign(variant.plan_measurements, { rear_aisle: 850, porch_exposed: 100, balcony_clear_depth: 1100 });
  const notes = houseAssumptionsForFacts(createHouseFacts(variant));
  for (const locale of ['zh', 'ja', 'en']) {
    const lines = notes[locale];
    assert.ok(lines.some(line => line.includes('7990 × 1100 mm')));
    assert.ok(lines.some(line => /1300 mm.*100 mm/.test(line)));
    assert.ok(lines.some(line => /2550×700 mm.*850 mm/.test(line)));
    assert.ok(lines.some(line => line.includes('1900 × 2770 mm')));
    assert.ok(lines.every(line => !/9075 mm|13075 mm|3075 mm|2550×650/.test(line)));
  }
  variant.plan_parameters.balcony_depth = 1500;
  assert.equal(createHouseFacts(variant).porchExposed, 0);
});
