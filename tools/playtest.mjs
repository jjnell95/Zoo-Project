// Optional browser test. Build the single file first, then use the
// same Playwright and Chromium installation as tools/catalogue.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const game = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const file = 'http://127.0.0.1/play-zoo-director.html';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
try {
  // A disposable offline profile uses no saved parks or running server.
  const page = await browser.newPage({ viewport: { width: 1536, height: 864 }, reducedMotion: 'reduce', offline: true });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250));
  });
  // Serve only these bytes from memory on a stable origin for localStorage.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === file) return route.fulfill({ contentType: 'text/html', body: game });
    errors.push('Network request ' + url.slice(0, 140));
    return route.abort();
  });
  const click = (name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
  const named = () => page.evaluate(() => window.menagerie.sim.state.animals.filter((a) => a.named).map((a) => a.name));

  await page.goto(file);
  await page.waitForSelector('html[data-ready]');
  await click('Creative zoo');
  await page.waitForSelector('.bar');
  await page.keyboard.press('Space');
  await click('Adopt');
  await page.locator('[data-coach="item-a:zebra"]').click();
  await click('Group of 3');
  await click('Name on adoption');

  // Project a real free tile into the game canvas, then use the normal
  // mouse and keyboard path for placement, naming, saving and loading.
  const target = await page.evaluate(() => {
    const { view, sim } = window.menagerie,
      w = sim.state.world;
    const herd = sim.state.animals.find((a) => a.species === 'zebra').exhibit;
    const left = document.querySelector('.panel').getBoundingClientRect().right + 35;
    for (const t of sim.d.byId.exhibit(herd).tiles.slice().reverse()) {
      const x = (t % w.w) + 0.5,
        y = Math.floor(t / w.w) + 0.5,
        q = view.project(x, y);
      if (q.x < left || q.x > innerWidth - 80 || q.y < 80 || q.y > innerHeight - 180) continue;
      if (sim.d.buildingAt[t] || sim.d.propsAt.get(t)?.length || sim.state.animals.some((a) => Math.hypot(a.x - x, a.y - y) < 1)) continue;
      const a = view.pick(q.x, q.y);
      if (sim.d.exhibitAt[Math.floor(a.fx) + Math.floor(a.fy) * w.w] !== herd) continue;
      const res = sim.preview({ type: 'buyAnimal', species: 'zebra', sex: 'm', x: a.fx, y: a.fy, group: true });
      if (res.ok) return { x: q.x, y: q.y };
    }
  });
  assert.ok(target, 'An empty, visible place in the zebra exhibit');
  await page.mouse.click(target.x, target.y);
  await page.waitForSelector('.name-row input');
  const names = ['Quill', 'Savannah', 'Juniper'];
  assert.equal(await page.locator('.name-row input').count(), names.length);
  for (const [i, name] of names.entries()) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(name);
  }
  await click('Save names');
  assert.deepEqual(await named(), names);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+m');
  await page.locator('.guide-tabs').getByText('Named', { exact: true }).click();
  assert.equal(await page.locator('.guide-go').count(), 3);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+s');
  await page.locator('.slot-none').first().click();
  await page.getByText('Saved in slot 1.', { exact: true }).waitFor();
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await click('Load game');
  await page.locator('.slots .slot-row .slot').last().click();
  await page.waitForSelector('.bar');
  assert.deepEqual(await named(), names);
  console.log('Group adoption and offline reload passed.');

  await page.keyboard.press('Shift+m');
  await page.locator('.guide-search input').fill('quill');
  await page.locator('.guide-camera').first().click();
  const title = page.locator('.wild-label b');
  await title.waitFor();
  assert.equal(await title.textContent(), names[0]);
  for (const [width, height] of [
    [640, 360],
    [320, 568],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = await page.locator('.wildlife button').evaluateAll((list) =>
      list.map((b) => {
        const r = b.getBoundingClientRect();
        return [r.x, r.y, r.right, r.bottom];
      }),
    );
    assert.ok(
      bounds.length > 0 &&
        bounds.every(([x, y, right, bottom]) => right > x && bottom > y && x >= 0 && y >= 0 && right <= width && bottom <= height),
    );
  }
  await page.getByRole('button', { name: 'Name animal', exact: true }).filter({ visible: true }).first().click();
  await page.locator('.name-row input').fill('Misty');
  // Read the label in the click handler's own frame, before a periodic
  // refresh can mask a stale name.
  const label = await page.getByRole('button', { name: 'Save name', exact: true }).evaluate((b) => {
    b.click();
    return document.querySelector('.wild-label b')?.textContent;
  });
  assert.equal(label, 'Misty');
  await click('Back to zoo');
  assert.deepEqual(await named(), ['Misty', ...names.slice(1)]);
  assert.deepEqual(errors, []);
  console.log('Wildlife camera, phone controls and immediate rename passed.');
} finally {
  await browser.close();
}
