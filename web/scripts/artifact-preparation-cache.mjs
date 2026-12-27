import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { verifyArtifactTransports } from './artifact-transport.mjs';

const cachePath = 'web/.artifact-preparation-cache.json';
const schemaVersion = 1;

async function filesUnder(root, directory) {
  const full = resolve(root, directory);
  const entries = await readdir(full, { withFileTypes: true });
  const paths = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) paths.push(...await filesUnder(root, path));
    else if (entry.isFile()) paths.push(path);
    else throw new Error(`Preparation input/output must be a regular file: ${path}`);
  }
  return paths;
}

export async function preparationInputPaths(root, artifacts, release) {
  const scripts = (await filesUnder(root, 'web/scripts')).filter(path => path.endsWith('.mjs'));
  return [...new Set([...artifacts, ...Object.keys(release.sources), ...Object.keys(release.artifacts),
    ...scripts, 'web/package-lock.json', 'web/src/temple-model.ts',
    'web/src/cad-outlines.ts', 'web/src/static-outline-cache.ts'])].sort();
}

export async function preparationSnapshot(root, paths) {
  const snapshot = {};
  for (const path of [...new Set(paths)].sort()) {
    const full = resolve(root, path);
    if (!full.startsWith(resolve(root) + sep) || !(await lstat(full)).isFile()) {
      throw new Error(`Preparation input/output must be inside the repository: ${path}`);
    }
    const hash = createHash('sha256');
    // STEP inputs can exceed 400 MB. Bound memory while reducing stream events.
    for await (const bytes of createReadStream(full, { highWaterMark: 1024 * 1024 })) hash.update(bytes);
    snapshot[path] = hash.digest('hex');
  }
  return snapshot;
}

async function outputSnapshot(root, metadata) {
  return preparationSnapshot(root, [...await filesUnder(root, 'web/public/artifacts'), ...metadata]);
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function readRecord(root) {
  try {
    const record = JSON.parse(await readFile(resolve(root, cachePath), 'utf8'));
    if (record?.schemaVersion === schemaVersion && record.nodeVersion === process.versions.node
        && record.inputs && record.outputs) return record;
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  return null;
}

export async function preparationCacheMatches(root, inputs, metadata) {
  try {
    const record = await readRecord(root);
    if (!record || !same(record.inputs, inputs)) return false;
    return same(record.outputs, await outputSnapshot(root, metadata))
      && same(inputs, await preparationSnapshot(root, Object.keys(inputs)));
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

// A previous release can still supply identical, lossless transports. Never
// reuse its release record, viewer metadata or derived outlines on this path.
export async function reusableTransports(root, inputs, metadata, sources) {
  const record = await readRecord(root);
  const encoder = 'web/scripts/artifact-transport.mjs';
  if (!record || !inputs[encoder] || record.inputs[encoder] !== inputs[encoder]) return new Map();
  const directory = resolve(root, 'web/public/artifacts');
  try {
    if (!same(record.outputs, await outputSnapshot(root, metadata))) return new Map();
    const manifest = JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8'));
    const reusable = new Map();
    for (const source of sources) {
      const original = manifest[source];
      if (original?.transport !== 'gzip' || !inputs[source] || original.sha256 !== inputs[source]
          || record.inputs[source] !== inputs[source]) continue;
      const name = source + '.gz';
      const encoded = manifest[name];
      const entries = { [source]: original };
      // Derive part names from the current catalog, never from cached paths.
      if (encoded?.transport === 'chunks') {
        for (const i of encoded.parts.keys()) {
          const part = name + '.part-' + String(i + 1).padStart(3, '0');
          entries[part] = manifest[part];
        }
      }
      // Match artifactTransport's insertion order, including chunked STEP.
      entries[name] = encoded;
      await verifyArtifactTransports(directory, entries);
      reusable.set(source, entries);
    }
    return reusable;
  } catch (error) {
    // Rebuild from native files if a cache entry cannot be verified.
    console.warn('Ignoring invalid CAD transport cache:', error.message);
    return new Map();
  }
}

// Prefix restores may include drawings retired from the new catalog. Walk
// the runner's generated directory, never a list of paths from the cache.
export async function pruneRestoredArtifacts(root, manifest) {
  const directory = 'web/public/artifacts';
  for (const path of await filesUnder(root, directory)) {
    const name = path.slice(directory.length + 1);
    if (name !== 'manifest.json' && !Object.hasOwn(manifest, name)) await rm(resolve(root, path));
  }
}

export async function savePreparationCache(root, inputs, metadata) {
  if (!same(inputs, await preparationSnapshot(root, Object.keys(inputs)))) {
    throw new Error('Artifact preparation inputs changed while generating outputs.');
  }
  const record = { schemaVersion, nodeVersion: process.versions.node, inputs,
    outputs: await outputSnapshot(root, metadata) };
  const target = resolve(root, cachePath), temporary = `${target}.${randomUUID()}.tmp`;
  await mkdir(dirname(target), { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify(record) + '\n', { flag: 'wx' });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}
