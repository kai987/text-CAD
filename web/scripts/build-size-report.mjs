import { appendFile, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

function groupedBytes(files) {
  const groups = new Map();
  for (const [file, bytes] of Object.entries(files)) {
    if (!Number.isSafeInteger(bytes) || bytes < 0) throw new Error(`Invalid byte count for ${file}`);
    // Keep a single comparison row when a CAD file switches transport or chunk count.
    const key = file.startsWith('assets/')
      ? file.replace(/-[A-Za-z0-9_-]{8}(\.[^/.]+)$/, '$1')
      : file.replace(/\.gz(?:\.part-\d+)?$/, '');
    groups.set(key, (groups.get(key) ?? 0) + bytes);
  }
  return groups;
}

export function compareBuildSizes(previous, current) {
  const before = groupedBytes(previous), after = groupedBytes(current);
  const names = new Set([...before.keys(), ...after.keys()]);
  const changes = Array.from(names, name => ({ name, delta: (after.get(name) ?? 0) - (before.get(name) ?? 0) }))
    .filter(row => row.delta !== 0).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.name.localeCompare(b.name));
  return { delta: changes.reduce((sum, row) => sum + row.delta, 0), changes };
}

export async function reportBuildSizes(file, sizes, limit, summaryFile) {
  const total = Object.values(sizes).reduce((sum, bytes) => sum + bytes, 0);
  const mib = bytes => (bytes / 1048576).toFixed(2);
  const signed = bytes => (bytes >= 0 ? '+' : '') + bytes.toLocaleString('en-US');
  const lines = [`Static files: ${mib(total)} MiB of ${mib(limit)} MiB; remaining ${mib(limit - total)} MiB.`];
  let comparison;
  try {
    const prior = JSON.parse(await readFile(file, 'utf8'));
    if (prior.version !== 1 || !prior.files || typeof prior.files !== 'object' || Array.isArray(prior.files)) {
      throw new Error('Unrecognized build-size report.');
    }
    comparison = compareBuildSizes(prior.files, sizes);
  } catch (error) {
    if (error.code === 'ENOENT') lines.push('First measurement: no previous successful build-size report.');
    else lines.push(`Previous size comparison unavailable: ${error.message}`);
  }
  if (comparison) {
    const { delta, changes } = comparison;
    lines.push(`Change from previous successful build: ${signed(delta)} bytes (${mib(delta)} MiB).`);
    for (const { name, delta } of changes.slice(0, 10)) {
      lines.push(`  ${signed(delta)} bytes  ${name} (${mib(delta)} MiB)`);
    }
  }
  console.log(lines.join('\n'));
  if (summaryFile) {
    await appendFile(summaryFile, '### Static build size\n\n' + lines.map(line => '    ' + line).join('\n') + '\n');
  }
}

export async function saveBuildSizes(file, files) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify({ version: 1, files }, null, 2) + '\n', { flag: 'wx' });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
