// Photograph the actual offline game, including its normal panels. All clock
// control lives in this test. No special screenshot path in the shipped game.
// node tools/visual-review.mjs [directory] [html] [comma-separated shot numbers]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { makeSheet } from './visual-sheet.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out = '.shots/review', file = 'dist/zoo-director.html', list] = process.argv;
const enabled = new Set(list?.split(',').map(Number));
const want = (...indices) => !list || indices.some(i => enabled.has(i));
const html = readFileSync(file);
const url = 'http://127.0.0.1/zoo-review';
const shots = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

async function session(action, viewport = desktop, title = false) {
  const page = await browser.newPage({
    viewport, offline: true, deviceScaleFactor: 1, reducedMotion: title ? 'no-preference' : 'reduce',
    hasTouch: viewport === phone, isMobile: viewport === phone, locale: 'en-US',
  });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 500)); });
  await page.route('**/*', route => {
    if (route.request().url() === url) return route.fulfill({ contentType: 'text/html', body: html });
    errors.push('Network access ' + route.request().url().slice(0, 120));
    return route.abort();
  });
  await page.addInitScript(() => {
    // The simulation has its own seed. Seed the renderer's ephemeral effects too.
    let seed = 84127;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 0x100000000);
    localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'high', music: 0, effects: 0, handTip: true }));
  });
  const started = Date.now();
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const readyMs = Date.now() - started;
  const models = await page.evaluate(() => performance.getEntriesByType('measure')
    .filter(e => e.name.startsWith('zoo-model/')).map(e => e.name.slice(10)).sort());
  if (process.env.EXPECT_MODELS) assert.equal(models.length,Number(process.env.EXPECT_MODELS));
  // The animation loop still updates the UI. Render exactly the requested
  // frames and stop the game clock before it can step past the opening.
  await page.evaluate(() => {
    const game = window.menagerie;
    const { view } = game;
    view.hold(0);
    const set = game.setSpeed;
    game.setSpeed = () => set(0);
    const frame = view.frame.bind(view);
    view.frame = () => {};
    // Let finite geometry and skeleton queues drain while drawing a
    // reference. Keep system time for the UI and the separate benchmark.
    const capture = fn => (...args) => {
      const start = performance.now();
      performance.now = () => start;
      try { return fn(...args); }
      finally { delete performance.now; }
    };
    view.setSim = capture(view.setSim.bind(view));
    window.renderReview = capture((count = 1, simulate = false) => {
      for (let i = 0; i < count; i++) {
        if (simulate) game.sim.step();
        frame(.1, 1, false);
      }
    });
  });
  const click = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().click();
  const start = async (...steps) => {
    for (const label of steps) await click(label);
    await page.waitForSelector('.bar');
    await page.mouse.move(-20, -20);
  };
  const focus = async (x, y, span, count = 3) => {
    await page.evaluate(([x,y,span,count]) => {
      const { view } = window.menagerie;
      view.focus(x,y,span);
      window.renderReview(count);
    }, [x,y,span,count]);
  };
  const snap = async (name, frames = 0) => {
    if (!want(Number(name.split('-')[0]))) {
      // Subsequent views see the same pose even when collecting a subset.
      if (frames) await page.evaluate(n => window.renderReview(n), frames);
      return;
    }
    if (name !== '09-build') await page.mouse.move(-20, -20);
    const state = await page.evaluate(async frames => {
      await document.fonts.ready;
      const { sim, view } = window.menagerie;
      if (frames) window.renderReview(frames);
      // Flush commands, permit the UI to finish a refresh and decode the
      // actual portraits. CSS transitions finish at screenshot time.
      const gl = view.gl.getContext();
      gl.finish();
      await Promise.all(Array.from(document.images).filter(i => i.src && i.offsetWidth).map(i => i.decode()));
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      const s = sim?.state;
      let skins = 0, ripples = 0;
      view.scene()?.traverse(o => {
        if (o.isSkinnedMesh && o.visible) skins++;
        if (o.name === 'Surface ripples' && o.visible) ripples += o.count;
      });
      return {
        width: innerWidth, height: innerHeight, zoo: s?.zooName, seed: s?.seed, tick: s?.tick,
        month: s && (s.startMonth + Math.floor(s.tick / 600)) % 12 + 1,
        skins, ripples, camera: s && view.center(), glError: gl.getError(), calls: view.info.render.calls,
        triangles: view.info.render.triangles, ...view.info.memory,
      };
    }, frames);
    assert.equal(state.glError, 0);
    if (models.includes('giraffe') && ['06-wildlife','20-pacing'].includes(name))
      assert.ok(state.skins > 0,'Missing close-up rig');
    if (models.length && ['18-wading','19-surface'].includes(name)) assert.ok(state.ripples > 0,'Missing surface contact');
    assert.deepEqual(errors, []);
    const png = await page.screenshot({ path: join(out, name + '.png'), animations: 'disabled',
      // Don't freeze a one-off welcome toast or a floating sale halfway through fading out.
      style: '.news,.floaters{visibility:hidden!important}',
    });
    const hash = createHash('sha256').update(png).digest('hex');
    shots.push({ name, ...state, models, hash, readyMs });
    console.log(name, state.seed ?? 'menu', state.tick ?? '', state.triangles, hash.slice(0, 10));
  };
  try {
    await action({ page, click, start, focus, snap });
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(errors);
    await page.screenshot({ path: join(out, 'error.png') }).catch(() => {});
    throw e;
  } finally {
    await page.close();
  }
}

async function inspectGiraffe(page) {
  // Use the actual scene hit test and normal mouse selection path.
  const point = await page.evaluate(() => {
    const { sim, view } = window.menagerie;
    const a = sim.state.animals.find(a => a.species === 'giraffe' && a.sex === 'm');
    for (const h of [.72, .6, .85, 1, .4]) {
      const { x, y } = view.project(a.x, a.y, h);
      const hit = view.pick(x,y).ref;
      if (hit?.type === 'animal' && hit.id === a.id) return { x,y };
    }
  });
  assert.ok(point, 'The Suncrest giraffe must be selectable');
  await page.mouse.click(point.x, point.y);
  await page.waitForSelector('.inspect[data-kind="animal"]');
}

try {
  if (want(1)) await session(async ({snap}) => snap('01-menu'), desktop, true);
  if (want(2,4,5,6,7,8,9,14,15,16)) await session(async ({page, click, start, focus, snap}) => {
    await start('Creative zoo');
    assert.equal(await page.evaluate(() => window.menagerie.sim.state.seed), 3612);
    await focus(46.5, 65.5, 32, 5);
    await snap('02-suncrest');
    if (!want(4,5,6,7,8,9,14,15,16)) return;
    await focus(57.5, 75, 16);
    await snap('05-marine');
    await focus(45.5, 79.5, 7.7);
    await snap('14-cafe');
    await focus(38, 75.5, 10.5);
    await snap('15-wetland');
    await focus(55, 60, 13);
    await snap('16-dinosaurs');
    if (!want(4,6,7,8,9)) return;
    await focus(39, 61, 15.5);
    await snap('04-savanna');
    if (!want(6,7,8,9)) return;
    await click('Adopt');
    await page.locator('[data-coach="item-a:giraffe"]').click();
    await snap('07-adoption', 2);
    await page.locator('.panel:visible > .head [aria-label="Close"]').click();
    if (!want(6,8,9)) return;
    await focus(38, 49, 16);
    await click('Build');
    await page.locator('[data-coach="item-b:chain_link"]').click();
    await page.mouse.move(790, 320);
    await page.mouse.down();
    await page.mouse.move(1110, 370, { steps: 6 });
    await snap('09-build', 2);
    if (!want(6,8)) return;
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.locator('.panel:visible > .head [aria-label="Close"]').click();
    await focus(39, 61, 10);
    await inspectGiraffe(page);
    await snap('08-inspector', 4);
    // The original build only checked the feet. Keep it usable as a baseline.
    const clear = await page.evaluate(() => {
      const { sim, view } = window.menagerie;
      if (!view.animalBounds) return true;
      const a = sim.state.animals.find(a => a.species === 'giraffe' && a.sex === 'm');
      const box = view.animalBounds(a.id);
      const panel = document.querySelector('.inspect[data-kind="animal"]').getBoundingClientRect();
      return box && box.r < panel.left && box.t >= 0 && box.b < innerHeight;
    });
    assert.ok(clear, 'The animal should be clear of its inspector');
    if (!want(6)) return;
    await click('Close-up');
    await page.waitForSelector('.wild-label');
    await snap('06-wildlife', 7);
  });
  if (want(3,10,13)) await session(async ({ page, start, focus, snap }) => {
    await start('Scenarios', 'Into the Rainforest', 'Play');
    await focus(24, 36, 13, 6);
    await snap('03-rainforest');
    if (want(10,13)) {
      // Use a real scenario with recorded income, unlike Creative's unlimited funds.
      await page.evaluate(() => {
        const { sim } = window.menagerie;
        while (sim.state.tick < 1340) sim.step();
        window.renderReview(4);
      });
      await page.keyboard.press('Shift+z');
      await page.waitForSelector('.book[data-page="zoo"]');
      await snap('10-management');
      await page.locator('.book').getByText('Money', { exact: true }).first().click();
      await page.waitForSelector('.ledger');
      await snap('13-finances');
    }
  });
  if (want(11,17)) await session(async ({ page, start, click, focus, snap }) => {
    await start('Creative zoo');
    await focus(40.5, 61.5, 12, 5);
    await snap('11-mobile');
    await click('Adopt');
    await page.waitForSelector('.panel .it');
    await snap('17-mobile-adoption');
  }, phone);
  if (want(12)) await session(async ({ start, focus, snap }) => {
    await start('Load game', 'Atlas Gardens');
    await focus(62, 72, 54, 9);
    await snap('12-atlas');
  });
  if (want(18,19,20)) await session(async ({page,start,snap}) => {
    await start('Creative zoo');
    // The same movements at the same real simulation ticks. Allow the last
    // 1.1 seconds to settle the walk cycle, height and ripples in each view.
    for (const [name,x,y,span,tick] of [
      ['18-wading',37.85,74.16,5.6,46],
      ['19-surface',76.56,60.74,6.45,60],
      ['20-pacing',40.74,60.14,7.2,119],
    ]) {
      await page.evaluate(([x,y,span,tick]) => {
        const {sim,view}=window.menagerie;
        while (sim.state.tick<tick-11) sim.step();
        view.focus(x,y,span);
        window.renderReview(3);
        window.renderReview(tick-sim.state.tick,true);
      },[x,y,span,tick]);
      await snap(name);
    }
  });
  shots.sort((a,b) => a.name.localeCompare(b.name));
  assert.ok(shots.length > 0 && (!list || shots.length === enabled.size), 'Unknown or missing shot');
  const manifest = {
    bytes: html.length, sha256: createHash('sha256').update(html).digest('hex'),
    browser: browser.version(), quality: 'high', effectSeed: 84127, shots,
  };
  writeFileSync(join(out, 'shots.json'), JSON.stringify(manifest, null, 2) + '\n');
  await makeSheet(browser, out, shots);
} finally {
  await browser.close();
}
