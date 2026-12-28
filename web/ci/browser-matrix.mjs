// Playwright greps "project file … title tags". Match the spec at the start
// so a test mentioning another file in its title stays in its own suite.
export const matrix = ['desktop', 'mobile'].flatMap(project => {
  const desktop = project === 'desktop';
  const suites = {
    // Keep native downloads and the source manifest on the original bridge
    // runner. The animation checks use only the deployed viewer.
    bridge: desktop ? /bridge(-metadata)?\.spec\.ts (?!.*@bridge-motion\b)/ : /bridge(-metadata)?\.spec\.ts /,
    ...(desktop && { interactions: /walk-(actions|rooms)\.spec\.ts / }),
    temple: /temple\.spec\.ts /,
    walk: desktop ? /walk\.spec\.ts / : /walk(-(actions|rooms))?\.spec\.ts /,
    ...(desktop && { 'bridge-motion': /bridge\.spec\.ts .*@bridge-motion\b/ }),
    // The model smoke test lives in viewer.spec.ts alongside house and river.
    apartment: /walk-apartment\.spec\.ts |viewer\.spec\.ts .*@apartment\b/,
  };

  const filters = Object.entries(suites).map(([suite, regex]) => ({
    project, suite, flag: '--grep', pattern: `^${project} (?:${regex.source})`,
  }));
  // Include new spec files by default, without duplicating a dedicated suite.
  const pattern = filters.map(filter => filter.pattern).join('|');
  return [...filters, { project, suite: 'viewer', flag: '--grep-invert', pattern }];
});

// Keep the PR check names stable. On main, pair short suites with longer
// ones to share a runner, Chromium setup and a single verified Pages archive.
// Both bridge suites which read native references must lead their jobs.
const releasePairs = new Map([
  ['desktop/walk', 'mobile/apartment'],
  ['desktop/viewer', 'desktop/bridge-motion'],
  ['desktop/bridge', 'mobile/viewer'],
  ['mobile/temple', 'desktop/apartment'],
  ['mobile/bridge', 'mobile/walk'],
]);

const key = ({ project, suite }) => `${project}/${suite}`;
export function browserJobs(release) {
  const byName = new Map(matrix.map(row => [key(row), row]));
  const paired = new Set(release ? releasePairs.values() : []);
  return matrix.filter(row => !paired.has(key(row))).map(row => {
    const second = release ? byName.get(releasePairs.get(key(row))) : undefined;
    const suffix = second ? ` + (${second.project}, ${second.suite})` : '';
    return { ...row, second, label: `browser (${row.project}, ${row.suite})${suffix}` };
  });
}

if (import.meta.main) {
  const release = process.env.GITHUB_REF === 'refs/heads/main' && process.env.GITHUB_EVENT_NAME !== 'pull_request';
  console.log('matrix=' + JSON.stringify({ include: browserJobs(release) }));
}
