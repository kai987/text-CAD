import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createFileScan, inspectFile, verifyModelFiles } from '../scripts/cad-file-scan.mjs';
import { preparationSnapshot, savePreparationCache } from '../scripts/artifact-preparation-cache.mjs';

const metadata = bytes => ({ bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });

async function directory(t) {
  const root = await mkdtemp(join(tmpdir(), 'cad-file-scan-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('STEP markers can span a read boundary without counting overlap twice or skipping later bytes', async t => {
  const root = await directory(t);
  const path = join(root, 'model.step');
  const bytes = Buffer.alloc(2 ** 21 + 1, 0xff);
  bytes.write('ISO-10303-21;');
  bytes.write('END-ISO-10303-21;', 2 ** 20 - 6);
  await writeFile(path, bytes);
  assert.deepEqual(await inspectFile(path), { ...metadata(bytes), isStep: true, isGlb: false });
  bytes[2 ** 20] ^= 1;
  await writeFile(path, bytes);
  await assert.rejects(verifyModelFiles(root, { 'model.step': metadata(bytes) }, ['model.step'], 'test'), /Invalid test STEP/);
});

test('GLB validation checks magic, version and length even with an updated digest', async t => {
  const root = await directory(t);
  const bytes = Buffer.alloc(20);
  bytes.write('glTF');
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  for (const offset of [0, 4, 8]) {
    const corrupt = Buffer.from(bytes);
    corrupt[offset] ^= 0x80;
    await writeFile(join(root, 'model.glb'), corrupt);
    await assert.rejects(verifyModelFiles(root, { 'model.glb': metadata(corrupt) }, ['model.glb'], 'test'), /Invalid test GLB/);
  }
  await writeFile(join(root, 'model.glb'), bytes);
  await verifyModelFiles(root, { 'model.glb': metadata(bytes) }, ['model.glb'], 'test');
});

test('a scan reuses stable reads, detects equal-size replacements and cannot mask a change during preparation', async t => {
  const root = await directory(t);
  const path = join(root, 'model.step');
  await writeFile(path, 'abcd');
  const scan = createFileScan();
  const initial = await scan(path);
  const inputs = await preparationSnapshot(root, ['model.step'], scan);
  assert.equal(await scan(path), initial);
  await writeFile(path + '.new', 'abce');
  await rename(path + '.new', path);
  assert.notEqual((await scan(path)).sha256, initial.sha256);
  await assert.rejects(savePreparationCache(root, inputs, [], createFileScan()), /inputs changed/);
  await writeFile(path, '');
  assert.deepEqual(await inspectFile(path), { ...metadata(Buffer.alloc(0)), isStep: false, isGlb: false });
});
