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

// Main reuses jobs already scheduled in the first wave. Pair short CAD
// checks with longer browser work. Only full checkouts can run bridge tests.
const releaseSlots = {
  build: ['desktop/bridge', 'desktop/viewer'],
  'section-parity': ['desktop/interactions'],
  analysis: ['desktop/temple', 'desktop/apartment'],
  'tokyo-r11': ['mobile/bridge', 'mobile/walk'],
  'tokyo-r09': ['desktop/walk'],
  'tokyo-r10': ['desktop/bridge-motion'],
  core: ['mobile/apartment'],
  artifacts: ['mobile/viewer'],
  'tower-artifacts': ['mobile/temple'],
};

const key = ({ project, suite }) => `${project}/${suite}`;
export function browserJobs(release) {
  if (!release) {
    return matrix.map(row => ({ ...row, slot: key(row), label: `browser (${row.project}, ${row.suite})` }));
  }
  const byName = new Map(matrix.map(row => [key(row), row]));
  return Object.entries(releaseSlots).map(([slot, names]) => {
    if (!names.length || names.length > 2 || names.some(name => !byName.has(name))) {
      throw new Error(`Invalid browser assignment for ${slot}`);
    }
    const [first, second] = names.map(name => byName.get(name));
    return { slot, ...first, second };
  });
}

export function browserPlan(release, slot) {
  const job = browserJobs(release).find(row => row.slot === slot);
  if (!job) throw new Error(`No browser tests assigned to ${slot}`);
  const { project, suite, flag, pattern, second } = job;
  return { first: { project, suite, flag, pattern }, second };
}

if (import.meta.main) {
  const slot = process.argv[2];
  const release = process.env.GITHUB_REF === 'refs/heads/main' && process.env.GITHUB_EVENT_NAME !== 'pull_request';
  if (slot) {
    const { first, second } = browserPlan(release, slot);
    console.log('first=' + JSON.stringify(first));
    console.log('second=' + JSON.stringify(second ?? {}));
  } else {
    console.log('matrix=' + JSON.stringify({ include: browserJobs(release) }));
    const reports = matrix.map(({ project, suite }) => `browser-regression-report-${project}-${suite}`);
    console.log('reports=' + JSON.stringify(reports));
  }
}
