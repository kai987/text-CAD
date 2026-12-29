import { createHash } from 'node:crypto';
import { open, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const blockSize = 1024 * 1024;
const stepHeader = Buffer.from('ISO-10303-21;');
const stepFooter = Buffer.from('END-ISO-10303-21;');
const glbHeader = Buffer.from('glTF');

export function hasStepContainerMarkers(header, chunk = header) {
  return Buffer.isBuffer(header) && header.subarray(0, stepHeader.length).equals(stepHeader)
    && chunk.includes(stepFooter);
}

// Keep only the digest, byte count and container checks, even for a 450 MiB STEP.
export async function inspectFile(path) {
  const file = await open(path, 'r');
  try {
    const size = (await file.stat()).size;
    const step = path.endsWith('.step');
    const overlap = step ? stepFooter.length - 1 : 0;
    const block = Buffer.allocUnsafe(Math.max(1, Math.min(size, blockSize)) + overlap);
    const header = Buffer.alloc(stepHeader.length);
    const hash = createHash('sha256');
    let bytes = 0, carry = 0, isStep = false;
    for (;;) {
      const { bytesRead } = await file.read(block, carry, Math.min(blockSize, block.length - carry));
      if (!bytesRead) break;
      const end = carry + bytesRead;
      const chunk = block.subarray(carry, end);
      hash.update(chunk);
      if (bytes < header.length) chunk.copy(header, bytes);
      bytes += bytesRead;
      if (step && !isStep) {
        // A footer may straddle reads. Never include the overlap in the hash.
        isStep = hasStepContainerMarkers(header, block.subarray(0, end));
        carry = Math.min(overlap, end);
        block.copyWithin(0, end - carry, end);
      }
    }
    return {
      bytes, sha256: hash.digest('hex'), isStep,
      isGlb: bytes >= 20 && header.subarray(0, 4).equals(glbHeader)
        && header.readUInt32LE(4) === 2 && header.readUInt32LE(8) === bytes,
    };
  } finally {
    await file.close();
  }
}

// One scan per validation pass. Never carry digests across a build or reuse
// values from a restored cache in place of reading the checked-out files.
export function createFileScan() {
  const files = new Map();
  return async path => {
    const { dev, ino, size, mtimeNs, ctimeNs } = await stat(path, { bigint: true });
    const stamp = [dev, ino, size, mtimeNs, ctimeNs].join('/');
    if (files.get(path)?.stamp !== stamp) files.set(path, { stamp, result: await inspectFile(path) });
    return files.get(path).result;
  };
}

export async function verifyModelFiles(root, bindings, paths, label, scan = inspectFile) {
  if (!bindings || typeof bindings !== 'object' || Array.isArray(bindings)
      || Object.keys(bindings).length !== paths.length || !paths.every(path => Object.hasOwn(bindings, path))) {
    throw new Error(`Invalid ${label} artifact catalog.`);
  }
  for (const path of paths) {
    const expected = bindings[path];
    let actual;
    try { actual = await scan(resolve(root, path)); }
    catch (cause) { throw new Error(`Missing ${label} asset or source: ${path}`, { cause }); }
    if (!expected || Object.keys(expected).length !== 2 || !actual.bytes
        || expected.bytes !== actual.bytes || expected.sha256 !== actual.sha256) {
      throw new Error(`Stale ${label} artifact: ${path}`);
    }
    const step = path.endsWith('.step');
    if (!(step ? actual.isStep : actual.isGlb)) {
      throw new Error(`Invalid ${label} ${step ? 'STEP' : 'GLB'} container.`);
    }
  }
}
