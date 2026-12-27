// Run from web/ with the installed Playwright. Discovery needs no Chromium
// or built assets. Compare real test identities, including project and tags.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { matrix } from './browser-matrix.mjs';

function list(...args) {
  const report = JSON.parse(execFileSync('node_modules/.bin/playwright',
    ['test', '--list', '--reporter=json', ...args], { encoding: 'utf8' }));
  function ids(suite) {
    return [
      ...suite.specs.map(spec => spec.id),
      ...(suite.suites ?? []).flatMap(ids),
    ];
  }
  return report.suites.flatMap(ids);
}

const expected = list();
const selected = [];
for (const { project, suite, flag, pattern } of matrix) {
  const tests = list('--project', project, flag, pattern);
  console.log(`${project} / ${suite}: ${tests.length}`);
  assert.ok(tests.length, `Empty browser suite: ${project} / ${suite}`);
  selected.push(...tests);
}
assert.deepEqual(selected.sort(), expected.sort(), 'Each Playwright test must run exactly once per project');
console.log(`Verified the partition of ${expected.length} browser tests.`);
