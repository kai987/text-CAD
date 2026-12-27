// Playwright greps "project file … title tags". Match the spec at the start
// so a test mentioning another file in its title stays in its own suite.
export const matrix = ['desktop', 'mobile'].flatMap(project => {
  const suites = {
    bridge: /bridge(-metadata)?\.spec\.ts /,
    temple: /temple\.spec\.ts /,
    walk: project === 'desktop' ? /walk\.spec\.ts / : /walk(-(actions|rooms))?\.spec\.ts /,
    // The model smoke test lives in viewer.spec.ts alongside house and river.
    apartment: /walk-apartment\.spec\.ts |viewer\.spec\.ts .*@apartment\b/,
  };
  if (project === 'desktop') suites.interactions = /walk-(actions|rooms)\.spec\.ts /;

  const filters = Object.entries(suites).map(([suite, regex]) => ({
    project, suite, flag: '--grep', pattern: `^${project} (?:${regex.source})`,
  }));
  // Include new spec files by default, without duplicating a dedicated suite.
  const pattern = filters.map(filter => filter.pattern).join('|');
  return [...filters, { project, suite: 'viewer', flag: '--grep-invert', pattern }];
});

if (import.meta.main) console.log('matrix=' + JSON.stringify({ include: matrix }));
