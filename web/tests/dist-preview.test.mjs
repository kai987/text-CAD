import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, copyFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

test('the project preview config serves dist with no build-time public/artifacts directory', async t => {
  const web = fileURLToPath(new URL('..', import.meta.url));
  const temp = await mkdtemp(join(tmpdir(), 'cad-dist-preview-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const root = join(temp, 'web');
  await mkdir(join(root, 'scripts'), { recursive: true });
  await mkdir(join(root, 'dist'));
  for (const file of ['package.json', 'vite.config.ts', 'scripts/release-build-meta.mjs']) {
    await copyFile(join(web, file), join(root, file));
  }
  await symlink(join(web, 'node_modules'), join(root, 'node_modules'), 'dir');
  await writeFile(join(root, 'dist/index.html'), '<title>CAD preview</title>');
  for (const base of ['/text-CAD/', '/']) {
    if (base === '/') {
      await mkdir(join(temp, 'docs'));
      await writeFile(join(temp, 'docs/sites-release.json'), '{}');
    }
    const server = await preview({ root, configFile: join(root, 'vite.config.ts'),
      preview: { host: '127.0.0.1', port: 0, strictPort: true } });
    try {
      assert.equal(server.config.base, base);
      const response = await fetch(`http://127.0.0.1:${server.httpServer.address().port}${base}`);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /<title>CAD preview<\/title>/);
    } finally {
      await server.close();
    }
  }
});
