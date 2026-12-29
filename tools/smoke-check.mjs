// Open everything once in the built game and fail on the first complaint: the moving title stage on wide and tall screens,
// tours and scenarios with the clock running, and every tab of the catalog. SMOKE_ALL=1 opens every zoo there is, which takes a
// quarter of an hour without a graphics card. The other browser checks ask for less
// motion, which leaves the title stage out. Usage: npm run build && node tools/smoke-check.mjs [html] [part of a job's name]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync(process.argv[2] ?? 'dist/zoo-director.html'), url = 'http://localhost/smoke';
const wide = { width: 1100, height: 720 }, tall = { width: 390, height: 780 }, small = { width: 760, height: 520 };

/** A page of the game, a job to do in it, and nothing on the console afterwards. */
async function visit(name, viewport, job, quality = 'auto') {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  });
  const start = Date.now(), errors = [];
  let where = 'opening';
  try {
    const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' });
    page.setDefaultTimeout(180000);
    page.on('pageerror', e => errors.push(`${where}: ${(e.stack ?? String(e)).split('\n').slice(0, 3).join(' ')}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${where}: ${m.text().slice(0, 250)}`); });
    await page.route('**/*', r => (r.request().url() === url ? r.fulfill({ body: html, contentType: 'text/html' }) : r.abort()));
    // A steady clock: on a slow machine the game rightly swaps the moving stage for the painted cover.
    await page.addInitScript(() => { const real = requestAnimationFrame.bind(window); let now = performance.now(); window.requestAnimationFrame = f => real(() => f(now += 16)); });
    await page.addInitScript(quality => localStorage.setItem('mm-prefs', JSON.stringify({ quality, music: 0, effects: 0 })), quality);
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const frames = n => page.evaluate(n => new Promise(done => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); }), n);
    const words = async () => {
      const bad = await page.evaluate(() => { const w = document.createTreeWalker(document.getElementById('ui'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (/\bundefined\b|\bNaN\b|\[object /.test(w.currentNode.nodeValue)) return w.currentNode.nodeValue.slice(0, 200); return ''; });
      if (bad) errors.push(`${where} reads “${bad}”`);
    };
    const step = async (what, f) => { where = what; const t = Date.now(); await f(); await words(); if (process.env.SMOKE_TIMES) console.log(' ', what, Date.now() - t); assert.deepEqual(errors.slice(0, 3), []); };
    await job({ page, step, frames });
    console.log(`${name}: passed in ${Math.round((Date.now() - start) / 1000)} s.`);
  } catch (e) {
    throw new Error(`${name}, ${where}: ${errors.length} complaints. ${errors[0] ?? e.message}`, { cause: e });
  } finally { await browser.close(); }
}
const press = (page, text) => page.locator('button').filter({ hasText: text }).filter({ visible: true }).first().click();

const title = async ({ page, step, frames }) => step('the moving title', async () => {
  await press(page, 'Meet the animals');
  await page.waitForFunction(() => window.menagerie.front.ready(), null, { timeout: 120000 }).catch(() => { throw new Error('The stage never came up.'); });
  await frames(30);
  assert.ok(await page.locator('.front.live').isVisible(), 'The live stage is not shown.');
});
/** To the title page by the menu, as a player goes from one zoo to the next. */
const back = async page => {
  const out = page.locator('button').filter({ hasText: 'Main menu' }).filter({ visible: true });
  for (let i = 0; i < 6 && !(await out.count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
  await out.first().click(); await page.getByText('Go to the main menu?').waitFor(); await out.last().click();
  await page.waitForFunction(() => !document.querySelector('.mm.playing'));
};
/** Each card of a gallery on the title page, opened and left running for a moment. */
const parks = (menu, cards, share, open) => async ({ page, step, frames }) => {
  await press(page, menu);
  const all = await page.locator(cards).evaluateAll(l => l.map(e => (e.querySelector('b, h3') ?? e).innerText.trim().split('\n')[0]));
  assert.ok(all.length > 9, `Only ${all.length} under ${menu}`);
  const most = process.env.SMOKE_ALL ? all.length : 2;
  for (const [i, name] of all.entries()) if (i % 2 === share && i < most) await step(name, async () => {
    if (i !== share) { await back(page); await press(page, menu); }
    await page.locator(cards).nth(i).click();
    if (open) await press(page, open);
    await page.waitForSelector('.mm.playing');
    const tick = await page.evaluate(() => { const g = window.menagerie; g.setSpeed(1); return g.sim.state.tick; });
    await frames(12);
    assert.ok(await page.evaluate(was => window.menagerie.sim.state.tick > was, tick), 'The clock does not run.');
    if (menu === 'Zoo tours' && i === 0) {
      await page.keyboard.press('Shift+p');
      const clock = () => page.evaluate(() => [window.menagerie.speed(),window.menagerie.sim.state.tick]);
      const office = page.locator('.po');
      await office.waitFor();
      const [paused, before] = await clock();
      assert.equal(paused, 0);
      await office.getByRole('button', {name:'Live map'}).click();
      const map = page.locator('.live-park');
      await map.waitFor();
      assert.equal((await clock())[0], 1);
      await map.getByRole('button', {name:'Maintenance'}).click();
      await map.getByRole('button', {name:'Play at 8×'}).click();
      await frames(8);
      await map.getByRole('button', {name:'Save game'}).click();
      await page.locator('.slots .slot-row').first().waitFor();
      assert.equal((await clock())[0], 0);
      await page.keyboard.press('Escape');
      assert.equal((await clock())[0], 8);
      await map.getByRole('button', {name:'Pause',exact:true}).click();
      const [speed, after] = await clock();
      assert.equal(speed, 0);
      assert.ok(after > before, 'The live map must run the park.');
      await page.keyboard.press('Escape');
      await map.waitFor({state:'hidden'});
      assert.deepEqual(await clock(), [0,after], 'Leaving the map must keep the chosen speed.');
    }
  });
};
const catalog = async ({ page, step, frames }) => {
  await press(page, 'Creative zoo');
  await page.waitForFunction(() => window.menagerie.sim);
  for (const panel of ['Build', 'Adopt', 'Buildings', 'Staff']) {
    await page.locator('button').filter({ hasText: new RegExp(`^\\s*${panel}\\s*$`) }).filter({ visible: true }).first().click();
    await page.locator('.panel:not(.list)').filter({ visible: true }).first().waitFor();
    const tabs = page.locator('.panel:not(.list) [role=tab]').filter({ visible: true }), n = await tabs.count(); let cards = 0;
    for (let i = 0; i < Math.max(1, n); i++) await step(`${panel} ${i + 1}`, async () => {
      if (n) await tabs.nth(i).click();
      const item = page.locator('.panel:not(.list) .grid .it').first(); if (await item.count()) { cards++; await item.click(); }
      await frames(4);
    });
    // The staff have one tab and no strip. A new zoo has nothing yet in one tab of the buildings.
    assert.ok((panel === 'Staff' || n > 4) && cards >= Math.max(1, n - 1), `${panel}: ${n} tabs, ${cards} with something in them`);
  }
};

const TOUR = '.tour-choices button:has-text("animals")', jobs = [
  ['Title, wide', wide, title], ['Title, tall', tall, title], ['Catalog', small, catalog, 'low'],
  ['Tours, even', small, parks('Zoo tours', TOUR, 0), 'low'], ['Tours, odd', small, parks('Zoo tours', TOUR, 1), 'low'],
  ['Scenarios, even', small, parks('Scenarios', '.mapcard', 0, 'Play'), 'low'], ['Scenarios, odd', small, parks('Scenarios', '.mapcard', 1, 'Play'), 'low'],
].filter(j => j[0].includes(process.argv[3] ?? ''));
assert.ok(jobs.length, `No job is called ${process.argv[3]}`);
// Software rendering takes a core each.
const failed = []; await Promise.all(Array.from({ length: Math.min(3, availableParallelism()) }, async () => { for (let j; (j = jobs.shift());) try { await visit(...j); } catch (e) { failed.push(e); console.error(e.message); } }));
if (failed.length) process.exit(1);
console.log('Everything opens.');
