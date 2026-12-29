// Run from web/ with the installed Playwright. Discovery needs no Chromium
// or built assets. Compare real test identities, including project and tags.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { browserJobs, browserPlan, matrix, releaseGroups } from './browser-matrix.mjs';

function list(...args) {
  const report = JSON.parse(execFileSync('node_modules/.bin/playwright',
    ['test', '--list', '--reporter=json', ...args], { encoding: 'utf8' }));
  function ids(suite) {
    return [
      ...suite.specs.flatMap(spec => spec.tests.map(test => test.projectName + '/' + spec.id)),
      ...(suite.suites ?? []).flatMap(ids),
    ];
  }
  return report.suites.flatMap(ids);
}

const expected = list().sort();
assert.equal(new Set(expected).size, expected.length, 'Duplicate Playwright identities');
const suiteIds = new Map();
for (const { project, suite, flag, pattern } of matrix) {
  const tests = list('--project', project, flag, pattern);
  console.log(`${project} / ${suite}: ${tests.length}`);
  assert.ok(tests.length, `Empty browser suite: ${project} / ${suite}`);
  suiteIds.set(`${project}/${suite}`, tests);
}
const cadGroups = JSON.parse(execFileSync('python3', ['-B', '-S', '-c',
  'import json; from cad_pipeline import VALIDATION_GROUPS; print(json.dumps(VALIDATION_GROUPS))',
], { cwd: '../src', encoding: 'utf8' }));
const byId = (a, b) => (a.project + '/' + a.suite).localeCompare(b.project + '/' + b.suite);
for (const release of [false, true]) {
  const jobs = browserJobs(release);
  // These are the actual workflow entry points. The planner hosts R10.
  const native = ['tokyo-r10', 'tokyo-r11', 'core', 'artifacts', 'tower-artifacts'];
  const slots = release ? ['build', 'section-parity', ...native] : [...suiteIds.keys()];
  if (release) {
    assert.deepEqual(native.flatMap(releaseGroups).sort(), [...cadGroups].sort(),
      'Each authoritative CAD validation group must run exactly once on main');
  }
  assert.deepEqual(jobs.map(job => job.slot).sort(), slots.sort(), 'Each runner must have exactly one plan');
  const suites = jobs.flatMap(({ slot, label }) => {
    const { first, second } = browserPlan(release, slot);
    if (!release) {
      assert.equal(label, `browser (${first.project}, ${first.suite})`);
      assert.equal(second, undefined, 'PRs retain one job per suite');
    }
    assert.notEqual(second?.suite, 'bridge', 'The native bridge references require a primary checkout');
    if (slot === 'section-parity') assert.notEqual(first.suite, 'bridge', 'Sparse checkout lacks native references');
    return second ? [first, second] : [first];
  });
  assert.deepEqual(suites.sort(byId), [...matrix].sort(byId), 'Job packing must preserve every suite and filter');
  assert.deepEqual(suites.flatMap(s => suiteIds.get(`${s.project}/${s.suite}`)).sort(), expected,
    'Each Playwright test must run exactly once per project');
  if (!release) assert.equal(new Set(jobs.map(job => job.label)).size, jobs.length);
  console.log(`${release ? 'main' : 'PR'}: ${suites.length} suites on ${jobs.length} runners`);
}
console.log(`Verified the partition of ${expected.length} browser tests.`);
