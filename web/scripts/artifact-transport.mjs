import { readFile, readdir, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { relative, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip, createGunzip, gzipSync, gunzipSync } from 'node:zlib';

export const STATIC_FILE_LIMIT = 25 * 1024 * 1024;
export const STATIC_BUILD_LIMIT = 256 * 1024 * 1024;
export const MAX_ARTIFACT_CHUNKS = 32;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const metadata = bytes => ({ bytes: bytes.length, sha256: sha(bytes) });
const valid = entry => entry && Number.isSafeInteger(entry.bytes) && entry.bytes > 0
  && typeof entry.sha256 === 'string' && /^[0-9a-f]{64}$/.test(entry.sha256);

function canCompress(source, size, limit) {
  // Only the tower viewer resolves its drawings via the verified transport catalog.
  const towerDrawing = /^output\/svg\/tokyo_(?:tower_(?:plan|elevation|steel_nodes)|skytree_(?:plan|elevation|structure_zones))\.svg$/.test(source);
  const gzipCapable = towerDrawing || /\.(?:step|glb|dxf)$/i.test(source);
  if (size > limit && !gzipCapable) {
    throw new Error(`Oversized artifact has no gzip-capable reader: ${source}`);
  }
  return gzipCapable;
}

/** Logical original names remain in the catalog even when only gzip is hosted. */
export function artifactTransport(source, bytes, limit = STATIC_FILE_LIMIT) {
  if (!bytes.length) throw new Error(`Empty artifact: ${source}`);
  const gzipCapable = canCompress(source, bytes.length, limit);
  const gzipRequired = bytes.length > limit || source === 'STEP/house_3d.step'
    || /^STEP\/tokyo_(tower|skytree)\.step$/.test(source);
  const original = metadata(bytes);
  const raw = () => ({ files: [[source, bytes]], records: { [source]: original } });
  if (!gzipCapable) return raw();
  const compressed = gzipSync(bytes, { level: 9 });
  if (!gzipRequired && compressed.length >= bytes.length) return raw();
  if (!gunzipSync(compressed).equals(bytes)) throw new Error(`Artifact transport round-trip failed: ${source}`);
  return compressedTransport(source, original, compressed, limit);
}

// Limit memory to the encoded payload and streaming buffers, even for a
// multi-hundred-MiB STEP. Compare the decoded stream to the approved input.
async function verifyGzip(name, parts, expectedBytes, expectedHash) {
  const hash = createHash('sha256');
  let size = 0;
  await pipeline(Readable.from(parts), createGunzip({ chunkSize: 256 * 1024 }), async decoded => {
    for await (const chunk of decoded) {
      size += chunk.length;
      if (size > expectedBytes) throw new Error(`Restored artifact differs: ${name}`);
      hash.update(chunk);
    }
  });
  if (size !== expectedBytes || hash.digest('hex') !== expectedHash) throw new Error(`Restored artifact differs: ${name}`);
}

export async function fileArtifactTransport(source, path, { bytes, sha256 }, limit = STATIC_FILE_LIMIT) {
  if (bytes <= limit) return artifactTransport(source, await readFile(path), limit);
  canCompress(source, bytes, limit);
  const compressed = await pipeline(
    createReadStream(path, { highWaterMark: 1024 * 1024 }),
    createGzip({ level: 9, chunkSize: 256 * 1024 }),
    async encoded => {
      const chunks = [];
      let size = 0;
      for await (const chunk of encoded) {
        size += chunk.length;
        if (size > limit * MAX_ARTIFACT_CHUNKS) throw new Error(`Artifact exceeds the chunked static transport limit: ${source}`);
        chunks.push(chunk);
      }
      return Buffer.concat(chunks, size);
    },
  );
  await verifyGzip(source, [compressed], bytes, sha256);
  return compressedTransport(source, { bytes, sha256 }, compressed, limit);
}

function compressedTransport(source, original, compressed, limit) {
  const encodedName = `${source}.gz`;
  const encoded = { ...metadata(compressed), decodedBytes: original.bytes, decodedSha256: original.sha256 };
  const files = [];
  const records = { [source]: { ...original, transport: 'gzip' } };
  if (compressed.length > limit) {
    if (source.endsWith('.glb')) throw new Error(`Viewer gzip exceeds the static file limit: ${source}`);
    const count = Math.ceil(compressed.length / limit);
    if (count > MAX_ARTIFACT_CHUNKS) throw new Error(`Artifact exceeds the chunked static transport limit: ${source}`);
    const size = Math.ceil(compressed.length / count);
    const parts = Array.from({ length: count }, (_, index) => compressed.subarray(index * size, Math.min((index + 1) * size, compressed.length))).map((payload, index) => {
      const path = `${encodedName}.part-${String(index + 1).padStart(3, '0')}`;
      const entry = metadata(payload); files.push([path, payload]); records[path] = entry;
      return { path, ...entry };
    });
    records[encodedName] = { ...encoded, transport: 'chunks', parts };
  } else {
    files.push([encodedName, compressed]); records[encodedName] = encoded;
  }
  return {
    files, records,
  };
}

/** Expanded file contents, rather than archive compression, consume hosting quota. */
export async function measureStaticFiles(directory) {
  const entries = [];
  async function visit(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = resolve(folder, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) entries.push([relative(directory, path).split(sep).join('/'), (await stat(path)).size]);
      else throw new Error(`Unsupported static build entry: ${path}`);
    }
  }
  await visit(directory);
  return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
}

export function checkStaticBuildBudget(sizes, limit = STATIC_BUILD_LIMIT) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Invalid static build byte limit.');
  const values = Object.values(sizes);
  const bytes = values.reduce((total, size) => total + size, 0);
  if (bytes > limit) throw new Error(`Expanded static build exceeds hosting byte limit: ${bytes} > ${limit}.`);
  return { bytes, files: values.length, limitBytes: limit };
}

export async function verifyStaticBuildBudget(directory, limit = STATIC_BUILD_LIMIT) {
  return checkStaticBuildBudget(await measureStaticFiles(directory), limit);
}

/** Verify every physical payload and each logical original-to-gzip binding. */
export async function verifyArtifactTransports(directory, manifest, limit = STATIC_FILE_LIMIT) {
  const checked = new Set();
  async function payload(name) {
    const entry = manifest[name];
    if (!valid(entry) || (entry.transport !== undefined && entry.transport !== 'chunks')) throw new Error(`Invalid payload record: ${name}`);
    const buffers = [];
    if (entry.transport === 'chunks') {
      if (!name.endsWith('.gz') || !Array.isArray(entry.parts) || entry.parts.length < 2 || entry.parts.length > MAX_ARTIFACT_CHUNKS
        || !valid({ bytes: entry.decodedBytes, sha256: entry.decodedSha256 })) throw new Error(`Invalid chunk transport: ${name}`);
      for (const [index, part] of entry.parts.entries()) {
        const expectedName = `${name}.part-${String(index + 1).padStart(3, '0')}`;
        const actual = manifest[expectedName];
        if (!valid(part) || part.path !== expectedName || !valid(actual) || actual.transport !== undefined
          || actual.bytes !== part.bytes || actual.sha256 !== part.sha256 || actual.decodedBytes !== undefined
          || actual.decodedSha256 !== undefined) throw new Error(`Missing or inconsistent chunk binding: ${name}`);
        buffers.push(...await payload(expectedName));
      }
      if (await stat(resolve(directory, name)).then(() => true, error => {
        if (error.code === 'ENOENT') return false; throw error;
      })) throw new Error(`Chunked artifact unexpectedly has a physical copy: ${name}`);
    } else {
      const bytes = await readFile(resolve(directory, name));
      if (bytes.length > limit) throw new Error(`Published asset exceeds the static file limit: ${name}`);
      buffers.push(bytes);
    }
    const hash = createHash('sha256');
    let size = 0;
    for (const bytes of buffers) { size += bytes.length; hash.update(bytes); }
    if (size !== entry.bytes || hash.digest('hex') !== entry.sha256) throw new Error(`Published asset differs: ${name}`);
    if (entry.decodedBytes !== undefined || entry.decodedSha256 !== undefined) {
      if (!name.endsWith('.gz') || !Number.isSafeInteger(entry.decodedBytes) || entry.decodedBytes <= 0
        || typeof entry.decodedSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.decodedSha256)) {
        throw new Error(`Invalid decoded artifact record: ${name}`);
      }
      await verifyGzip(name, buffers, entry.decodedBytes, entry.decodedSha256);
      const original = manifest[name.slice(0, -3)];
      if (!valid(original) || original.bytes !== entry.decodedBytes || original.sha256 !== entry.decodedSha256) {
        throw new Error(`Logical artifact binding differs: ${name}`);
      }
    }
    checked.add(name);
    return buffers;
  }
  for (const [name, entry] of Object.entries(manifest)) {
    if (!valid(entry)) throw new Error(`Invalid artifact record: ${name}`);
    if (checked.has(name)) continue;
    if (entry.transport === undefined || entry.transport === 'chunks') { await payload(name); continue; }
    if (entry.transport !== 'gzip') throw new Error(`Unknown artifact transport: ${name}`);
    const encoded = manifest[`${name}.gz`];
    if (!valid(encoded) || (encoded.transport !== undefined && encoded.transport !== 'chunks') || encoded.decodedBytes !== entry.bytes
      || encoded.decodedSha256 !== entry.sha256) throw new Error(`Missing or inconsistent gzip binding: ${name}`);
    if (!checked.has(`${name}.gz`)) await payload(`${name}.gz`);
    try { await stat(resolve(directory, name)); }
    catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    throw new Error(`Gzip-only artifact unexpectedly has a raw copy: ${name}`);
  }
  return [...checked].filter(name => manifest[name].transport === undefined).length;
}
