import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { loadGlbGeometry } from './helpers/load-glb-geometry.mjs';
import { layers, templeFile, templeFolder, templeId, templeUrl } from '../src/temple-model.ts';

const root = new URL('../../', import.meta.url);
const model = await readFile(new URL(templeFile, root));
const document = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString());

test('Qinian Hall embeds all artwork, exact source digests and a portable tangent basis for the stone', async () => {
  const manifest = JSON.parse(await readFile(new URL(templeFolder + 'manifest.json', root)));
  assert.deepEqual(document.asset.extras, manifest.model);
  assert.equal(manifest.model.landmarkId, templeId);
  for (const [name, hash] of Object.entries(manifest.sha256)) {
    const data = await readFile(new URL(templeFolder + name, root));
    assert.equal(createHash('sha256').update(data).digest('hex'), hash, name);
  }
  assert.equal(document.buffers.length, 1);
  assert.equal(document.buffers[0].uri, undefined);
  assert.ok(document.images.length >= 9);
  for (const image of document.images) {
    assert.ok(document.bufferViews[image.bufferView].byteLength > 512);
    assert.equal(image.uri, undefined);
  }
  for (const mesh of document.meshes)
    for (const prim of mesh.primitives) {
      const mat = document.materials[prim.material];
      if (mat.normalTexture) assert.equal(document.accessors[prim.attributes.TANGENT].type, 'VEC4');
      if (mat.pbrMetallicRoughness.baseColorTexture) assert.ok(prim.attributes.TEXCOORD_0 >= 0);
    }
});

test('the exported scene matches the three platforms, roof rings, 28 pillars and open south portal', async () => {
  const { scene } = await loadGlbGeometry(model);
  scene.updateMatrixWorld(true);
  assert.deepEqual(scene.children.map((n) => n.name).sort(), [...layers].sort());
  const bounds = new Box3().setFromObject(scene);
  assert.ok(Math.abs(bounds.max.y - 36.8) < 0.001 && Math.abs(bounds.min.y) < 0.001);
  const columns = scene.getObjectByName('timber').children;
  assert.deepEqual(
    ['dragon_well', 'gold', 'eave'].map((id) => columns.filter((n) => n.name.startsWith(id + '_column_')).length),
    [4, 12, 12],
  );
  const tiles = scene.getObjectByName('roofs').children;
  const bays = scene.getObjectByName('facade').children.filter((node) => node.name.startsWith('lattice_bay_'));
  assert.equal(bays.length, 12);
  for (const [i, bay] of bays.entries()) {
    assert.equal(bay.name, 'lattice_bay_' + String(i + 1).padStart(2, '0'));
    const axis = new Vector3(0, 0, 1).applyQuaternion(bay.quaternion);
    const angle = (i * Math.PI) / 6;
    assert.ok(axis.distanceTo(new Vector3(Math.sin(angle), 0, Math.cos(angle))) < 1e-6);
    if (i === 0) continue;
    for (const [j, mesh] of bay.children.entries()) {
      assert.equal(mesh.geometry, bays[1].children[j].geometry);
      assert.notEqual(mesh.geometry, bays[0].children[j].geometry);
    }
  }
  for (const [i, diameter] of [90.3, 79.3, 68.2].entries()) {
    const tier = scene.getObjectByName('platform_' + (i + 1));
    const platform = new Box3().setFromObject(tier.children.find((m) => m.material.name === 'Flagstone'));
    assert.ok(Math.abs(platform.max.x - platform.min.x - diameter) < 0.002);
    assert.ok(Math.abs(platform.max.y - [1.7, 3.42, 5.2][i]) < 0.002);
    const sectors = tiles.filter((n) => n.name.startsWith('glazed_courses_' + (i + 1) + '_'));
    assert.equal(sectors.length, 12);
    assert.equal(new Set(sectors.map((n) => n.children[0].geometry)).size, 1);
  }
  const ray = (x, y) => new Raycaster(new Vector3(x, y, 25), new Vector3(0, 0, -1), 0, 20).intersectObject(scene);
  assert.equal(ray(0, 8).length, 0);
  assert.ok(ray(2, 8).length);
  for (const y of [21.7, 22.68, 23.66]) assert.equal(ray(0, y)[0].object.material.name, 'Qinian Dian');
});

test('switching to Beijing retains the base path and day/night selection only', () => {
  assert.equal(
    templeUrl('https://example.org/text-CAD/?model=house&walk=living&environment=night&mode=structure'),
    'https://example.org/text-CAD/?model=temple-of-heaven&view=3d&environment=night',
  );
});

test('the Qinian CAD issue binds the editable drawings, projections, common geometry and solid assembly', async () => {
  const { cadFiles, cadIndex, sheets, templePage } = await import('../src/temple-model.ts');
  const issue = JSON.parse(await readFile(new URL(cadIndex, root), 'utf8'));
  assert.deepEqual(Object.keys(issue.sha256).sort(), [...cadFiles].sort());
  assert.equal(issue.model, document.asset.extras.revision);
  assert.equal(issue.unit, 'mm');
  assert.deepEqual(
    issue.sheets.map((s) => s.key),
    [...sheets],
  );
  for (const path of cadFiles) {
    const data = await readFile(new URL(path, root));
    assert.equal(createHash('sha256').update(data).digest('hex'), issue.sha256[path], path);
    if (path.endsWith('.dxf')) assert.match(data.toString(), /\nDIMENSION\r?\n/);
    if (path.endsWith('.svg')) assert.match(data.toString(), /viewBox="0 0 420 297"/);
  }
  assert.deepEqual(issue.sheets[1].dimensions_mm, [90300, 79300, 68200]);
  assert.ok(issue.sheets[3].dimensions_mm.includes(19200));
  for (const view of ['plan', 'terraces', 'elevation', 'section', 'files', '3d'])
    assert.equal(templePage('?view=' + view), view);
  assert.equal(templePage('?view=1f'), 'plan');
  assert.equal(templePage('?view=not-a-sheet'), '3d');
});
