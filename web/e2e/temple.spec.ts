import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

// Run the round trip in a fresh browser context. On software WebGL, draining
// the full camera tour can block Chromium's next document navigation.
test('switch from the apartment to Qinian Hall and back through Downloads', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('?model=apartment&view=files&environment=day');
  await page.locator('.language-control select').selectOption('en');
  await page.locator('#model-choice').selectOption('temple-of-heaven');
  await expect(page).toHaveURL(/model=temple-of-heaven/);
  const canvas = page.locator('.temple-scene canvas');
  await expect(canvas).toHaveAttribute('data-render-state', 'idle');
  await page.getByRole('button', { name: 'Downloads', exact: true }).click();
  await expect(canvas).toHaveCount(0);
  await Promise.all([
    page.waitForURL(/model=apartment/, { waitUntil: 'commit' }),
    page.locator('#model-choice').selectOption('apartment'),
  ]);
  await expect(page).toHaveTitle(/Japanese apartment/);
  await expect(page.locator('#model-choice')).toHaveValue('apartment');
  expect(errors).toEqual([]);
});

test('inspect the Qinian Hall timber frame, languages and perspective cameras', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await page.goto('?model=temple-of-heaven&view=3d&environment=day');
  await page.locator('.language-control select').selectOption('en');
  const canvas = page.locator('.temple-scene canvas');
  const idle = () => expect(canvas).toHaveAttribute('data-render-state', 'idle');
  await idle();
  await expect(canvas).toHaveAttribute('data-camera', 'south');
  await expect(canvas).toHaveAccessibleName('Hall of Prayer for Good Harvests');
  await expect(page.locator('.temple-loading')).toHaveCount(0);
  await page.locator('.language-control select').selectOption('zh');
  await expect(canvas).toHaveAccessibleName('祈年殿');
  await page.locator('.language-control select').selectOption('ja');
  await expect(page.locator('.temple-views button').nth(4)).toHaveText('藻井');
  await page.locator('.language-control select').selectOption('en');
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  const toggles = page.locator('.temple-layers input');
  await expect(toggles).toHaveCount(8);
  await toggles.first().uncheck();
  await expect(canvas).toHaveAttribute('data-hidden-layers', 'roofs');
  await idle();
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(canvas).toHaveAttribute('data-hidden-layers', '');
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  for (const [i, name] of ['south', 'aerial', 'eaves', 'hall', 'ceiling'].entries()) {
    await page.locator('.temple-views button').nth(i).click();
    await expect(canvas).toHaveAttribute('data-camera', name);
    await idle();
  }
  await expect(page).toHaveURL(/camera=ceiling/);
  expect(errors).toEqual([]);
});

// Resume at the previous tour's last camera in a fresh context. This keeps
// the projection transition while isolating the costly cutaway and shadows.
test('switch from the ceiling to orthographic views, night lighting and downloads', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await page.addInitScript(() => localStorage.setItem('text-cad.locale', 'en'));
  await page.goto('?model=temple-of-heaven&view=3d&camera=ceiling&environment=day');
  const canvas = page.locator('.temple-scene canvas');
  const idle = () => expect(canvas).toHaveAttribute('data-render-state', 'idle');
  await idle();
  await expect(canvas).toHaveAttribute('data-camera', 'ceiling');
  await expect(canvas).toHaveAttribute('data-projection', 'perspective');
  for (const [i, name] of ['overhead', 'cutaway', 'iso'].entries()) {
    await page
      .locator('.temple-views button')
      .nth(i + 5)
      .click();
    await idle();
    await expect(canvas).toHaveAttribute('data-camera', name);
    await expect(canvas).toHaveAttribute('data-projection', 'orthographic');
    await expect(canvas).toHaveAttribute('data-hidden-layers', i === 0 ? 'roofs,brackets,ceiling' : '');
    await expect(canvas).toHaveAttribute('data-section', i === 1 ? 'north-half' : 'none');
  }
  await page.locator('.scene-time').last().click();
  await expect(canvas).toHaveAttribute('data-environment', 'night');
  await page.locator('.temple-tools button').last().click();
  await expect(canvas).toHaveAttribute('data-camera', 'south');
  await expect(canvas).toHaveAttribute('data-projection', 'perspective');
  await idle();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Downloads', exact: true }).click();
  await expect(canvas).toHaveCount(0);
  await expect(page.locator('.download-file')).toHaveCount(17);
  expect(errors).toEqual([]);
});

test('direct temple downloads avoid loading the renderer and deliver the exact GLB', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('?model=temple-of-heaven&view=files');
  await expect(page.locator('.download-file a.download-row')).toHaveCount(17);
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(requests.filter((path) => /\.glb(\.gz)?$|\/(temple-viewer|ResidentialApp)-.*\.js$/.test(path))).toEqual([]);
  const pending = page.waitForEvent('download');
  await page.locator('.download-file[data-file$=".glb"] .download-row').click();
  const saved = await pending;
  expect(saved.suggestedFilename()).toBe('temple_of_heaven.glb');
  const bytes = await readFile(await saved.path());
  const metadata = await page.request.get('artifacts/models/temple_of_heaven/manifest.json');
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    (await metadata.json()).sha256[saved.suggestedFilename()],
  );
});

test('inspect all four CAD sheets without loading 3D and verify the downloaded issue', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('text-cad.locale', 'en'));
  const requests: string[] = [];
  page.on('request', (r) => requests.push(new URL(r.url()).pathname));
  const issue = await (await page.request.get('artifacts/models/temple_of_heaven/cad_manifest.json')).json();
  await page.goto('?model=temple-of-heaven&view=plan');
  const image = page.locator('.q-scroll img');
  const getFile = async (path: string, selector: string) => {
    const pending = page.waitForEvent('download');
    await page.locator(selector).click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe(path.split('/').pop());
    expect(
      createHash('sha256')
        .update(await readFile(await file.path()))
        .digest('hex'),
    ).toBe(issue.sha256[path]);
  };
  for (const [i, sheet] of ['hall', 'terraces', 'elevation', 'section'].entries()) {
    if (i === 1) await page.getByRole('button', { name: 'Terrace plan' }).click();
    if (i > 1) await page.locator('.nav-tab').nth(i).click();
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new RegExp('temple_' + sheet + '\\.svg'));
    await expect(page.locator('.q-links a[target="_blank"]')).toHaveAttribute(
      'href',
      new RegExp('#page=' + (i + 1) + '$'),
    );
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(page.locator('output')).toHaveText('150%');
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    await page.getByRole('button', { name: 'Fit to window' }).click();
    await expect(page.locator('output')).toHaveText('100%');
    if (info.project.name === 'desktop')
      await getFile('DXF/temple_of_heaven/temple_' + sheet + '.dxf', '.q-links .download-file a');
  }
  await page.reload();
  await expect(image).toHaveAccessibleName('Section A–A');
  await page.getByRole('button', { name: 'Downloads', exact: true }).click();
  for (const file of ['STEP/temple_of_heaven/temple_of_heaven.step', 'output/pdf/temple_of_heaven/qinian_hall.pdf']) {
    await getFile(file, '[data-file="' + file + '"] .download-row');
  }
  expect(requests.filter((p) => /\.glb(\.gz)?$|\/temple-viewer-.*\.js$/.test(p))).toEqual([]);
});

test('walk the hall, offer incense, bow and restore the open plan', async ({ page }, info) => {
  test.setTimeout(210_000);
  const errors = trackErrors(page);
  const touch = info.project.name === 'mobile';
  await page.addInitScript(() => localStorage.setItem('text-cad.locale', 'en'));
  await page.goto('?model=temple-of-heaven&view=3d&camera=overhead&environment=day');
  const canvas = page.locator('.temple-scene canvas');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const pose = async () => JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  await expect(canvas).toHaveAttribute('data-hidden-layers', 'roofs,brackets,ceiling');
  await button('Walk through').click();
  await expect(canvas).toHaveAttribute('data-projection', 'first-person');
  await expect(canvas).toHaveAttribute('data-hidden-layers', '');
  await expect(page).toHaveURL(/walk=altar/);
  await expect(button('Offer incense')).toBeEnabled();
  const initial = await pose();
  expect(initial.area).toBe('altar');
  // Software WebGL can take longer than an entire bow to render a frame.
  // Sample the actual animation at fixed times so no short status is missed.
  const startTime = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: startTime });
  await page.clock.pauseAt(startTime + 60_000);
  // The centre of this eye-level view is on the bowl itself.
  if (touch) await button('Offer incense').tap();
  else await canvas.click();
  const progress = page.locator('.visit-ritual [role="status"]');
  let elapsed = 0;
  const at = async (ms: number, label?: string) => {
    await page.clock.fastForward(ms - elapsed);
    elapsed = ms;
    if (label) await expect(progress).toHaveText(label);
  };
  await at(1_700, 'Cleanse hands');
  await at(3_200, 'Rub palms together');
  await at(6_500, 'Rinse hands');
  await at(9_200, 'Dry hands with a towel');
  for (let i = 0; i < 3; i++) {
    await at(19_100 + i * 4_000, `Bow with incense · ${i + 1} / 3`);
    const bowed = await pose();
    expect(bowed.tilt).toBeLessThan(-0.45);
    await at(21_350 + i * 4_000);
    expect((await pose()).eye).toBeGreaterThan(bowed.eye + 0.1);
  }
  await at(33_100, 'Left hand · Centre');
  await at(35_400, 'Left hand · Right');
  await at(38_000, 'Left hand · Left');
  for (let i = 0; i < 3; i++) {
    await at(43_600 + i * 4_600, `Three bows · ${i + 1} / 3`);
    expect((await pose()).tilt).toBeLessThan(-1);
  }
  await at(58_000);
  await expect(canvas).toHaveAttribute('data-incense', 'lit');
  expect(await pose()).toEqual(initial);
  await expect(button('Offer again')).toBeEnabled();
  if (touch) await button('Bow').tap();
  else await page.keyboard.press('b');
  await at(elapsed + 60);
  await expect(canvas).toHaveAttribute('data-gesture', 'bow');
  await expect(button('Offer again')).toBeDisabled();
  // Manual bows cap the step at 340 ms so a dropped frame cannot skip a bow.
  for (let frame = 0; frame < 8; frame++) await at(elapsed + 300);
  await expect(canvas).toHaveAttribute('data-gesture', 'idle');
  expect(await pose()).toEqual(initial);
  // Ignition is at 14.02 s. Wake the renderer after the smoke timer
  // fires to sample both sides of the 30-minute boundary.
  await at(1_813_900);
  await page.clock.runFor(20);
  await expect(canvas).toHaveAttribute('data-incense', 'lit');
  await page.clock.fastForward(200);
  await page.clock.runFor(20);
  await expect(canvas).toHaveAttribute('data-incense', 'resting');
  await expect(button('Offer incense')).toBeEnabled();
  await page.getByRole('combobox', { name: 'Go to', exact: true }).selectOption('hall');
  await page.clock.fastForward(60);
  await expect(button('Go to altar')).toBeVisible();
  await expect(page).toHaveURL(/walk=hall/);
  const start = await pose();
  const moved = async () => {
    // The first frame starts the motion clock and the next applies the held input.
    await page.clock.fastForward(50);
    await page.clock.fastForward(150);
    expect((await pose()).z).toBeLessThan(start.z - 0.15);
  };
  if (touch) {
    const box = (await button('Forward').boundingBox())!;
    const session = await page.context().newCDPSession(page);
    try {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
      await moved();
    } finally {
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    }
    await button('Exit walk').tap();
  } else {
    await page.keyboard.down('w');
    try {
      await moved();
    } finally {
      await page.keyboard.up('w');
    }
    await page.keyboard.press('Escape');
  }
  await expect(canvas).toHaveAttribute('data-camera', 'overhead');
  await expect(canvas).toHaveAttribute('data-projection', 'orthographic');
  await expect(canvas).toHaveAttribute('data-hidden-layers', 'roofs,brackets,ceiling');
  await expect(canvas).not.toHaveAttribute('data-walk-pose', /.+/);
  await expect(page).not.toHaveURL(/walk=/);
  expect(errors).toEqual([]);
});
