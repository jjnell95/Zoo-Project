// Photograph the actual offline game, including its normal panels. All clock
// control lives in this test. No special screenshot path in the shipped game.
// node tools/visual-review.mjs [directory] [html] [comma-separated shot numbers]
// Views 25–42 add wildlife, catalogue, masonry and live entrance checks. Request by number.
import assert from 'node:assert/strict';
import { wildlifeDetails } from './visual-wildlife.mjs';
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
  const snap = async (name, frames = 0, extra = {}) => {
    // A skipped view still does all of its work, short of keeping the
    // picture. Later views then start from the same pose, panels and browser
    // painting as in a full run and hash the same.
    const keep = want(Number(name.split('-')[0]));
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
      // Panels and the map redraw every 0.2 s of capped frame time (REFRESH
      // in src/ui/ui.ts). Wait one whole period, or a view keeps the map of
      // whichever shot was taken before it and its hash depends on the list.
      const tick = () => new Promise(requestAnimationFrame);
      if (sim) for (let last = await tick(), sum = 0, extra = 2; sum < .2 || extra--;) {
        const now = await tick();
        sum += Math.min(.1, (now - last) / 1000);
        last = now;
      }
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
    const png = await page.screenshot({ path: keep ? join(out, name + '.png') : undefined, animations: 'disabled',
      // Don't freeze a one-off welcome toast or a floating sale halfway through fading out.
      style: '.news,.floaters{visibility:hidden!important}',
    });
    if (!keep) return;
    const hash = createHash('sha256').update(png).digest('hex');
    shots.push({ name, ...state, ...extra, models, hash, readyMs });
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

// One legal planting stroke in a fresh copy of Canopy Bird Park. Leave
// the middle of the toucan habitat open as a flight corridor. Coordinates
// are tile centres or quarter-tile plots. The game sets rotations and scale.
const grove = {
  kapok: [[13.5,16.5],[5.5,22.5],[15.5,19.5]],
  banyan: [[9.5,16.5],[14.5,15.5],[15.5,21.5]],
  mango: [[12.5,16.5],[5.5,18.5],[17.5,15.5]],
  traveller_palm: [[10.5,16.5],[13.5,15.5],[15.5,23.5]],
  cacao: [[7.75,16.75],[12.75,18.25],[5.25,19.75],[14.75,17.25],[7.25,24.25]],
  tree_fern: [[7.75,17.75],[8.25,16.25],[11.75,16.25],[5.25,19.25],[13.75,18.25],[7.75,22.25],[10.75,23.75],[15.25,20.25],[16.75,23.25]],
  banana: [[8.25,17.75],[7.75,18.25],[6.75,19.75],[14.25,16.25],[12.75,15.25],[5.25,21.75],[9.75,23.25],[13.25,20.25]],
  bromeliad: [[7.75,18.75],[6.25,19.25],[7.75,19.25],[10.75,17.25],[13.25,19.25],[14.25,19.25],[14.75,22.25]],
  paradise: [[8.25,17.25],[7.75,16.25],[8.25,18.25],[12.75,17.75],[15.25,22.25]],
  giant_fern: [[7.25,19.25],[7.25,17.25],[8.75,18.75],[10.25,17.25],[11.75,18.25],[13.25,19.75],[13.25,21.25]],
  elephant_ear: [[11.75,18.75],[9.25,17.25],[7.25,18.25],[7.25,17.75],[13.25,18.25],[6.75,19.25],[7.75,22.75]],
  philodendron: [[8.75,16.25],[5.75,19.75],[8.75,18.25],[13.25,18.75],[8.25,23.25]],
  heliconia: [[7.75,17.25],[8.25,16.75],[10.75,17.75],[12.25,18.25],[13.25,23.25]],
  maidenhair: [[5.75,19.25],[8.75,17.25],[9.75,17.25],[11.75,16.75],[12.75,19.25],[8.25,19.75],[6.75,22.25],[13.75,19.25],[13.75,20.25],[8.75,23.25]],
  caladium: [[9.25,17.75],[8.75,19.25],[10.25,17.75],[12.75,18.75],[12.25,19.25],[7.25,18.75],[13.25,21.75]],
  rain_orchid: [[7.25,16.75],[11.25,18.25],[12.75,17.25],[6.25,19.75],[7.75,19.75],[8.25,18.75],[9.75,21.75],[13.75,19.75],[8.75,22.25],[13.25,22.75]],
};
const planting = Object.entries(grove).flatMap(([def,points]) => points.map(([x,y])=>({def,x,y})));

// The in-game guide also routes the player to named individuals indoors,
// underwater or hidden behind vegetation.
async function wildlife(page, name, dx, dy) {
  await page.keyboard.press('Shift+m');
  await page.getByLabel('Search the zoo').fill(name);
  await page.locator('.guide-row').filter({ hasText:name }).first().locator('.guide-camera').click();
  await page.locator('.wild-label').getByText(name, { exact:true }).first().waitFor({timeout:12000});
  await page.evaluate(([dx,dy]) => {
    window.renderReview(4);
    window.menagerie.view.orbit(dx,dy);
    window.renderReview(4);
  },[dx,dy]);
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
  if (want(21)) await session(async ({page,start,focus,snap}) => {
    await start('Load game','Canopy Bird Park');
    const placed = await page.evaluate(items => {
      const { sim } = window.menagerie;
      const n = sim.state.props.length;
      if (sim.state.seed !== 23478 || !sim.apply({ type:'prop',items }).ok) return -1;
      return sim.state.props.length - n;
    },planting);
    assert.equal(placed,planting.length);
    if (process.env.ZOO_GROVE_SAVE) {
      const code = await page.evaluate(() => window.menagerie.exportCode());
      assert.ok(code.length>1000);
      writeFileSync(join(out,'Toucan-Grove.zoo.txt'),code+'\n');
    }
    await focus(9.4,18.7,9.7,6);
    await snap('21-canopy');
  });
  if (want(22)) await session(async ({page,start,focus,snap}) => {
    await start('Creative zoo');
    await focus(45.4,79.85,6.35);
    const guests = await page.evaluate(() => {
      const {sim} = window.menagerie;
      while (sim.state.tick < 203) sim.step();
      window.renderReview(9,true);
      const cafe = sim.state.buildings.find(b=>b.def==='rainforest_cafe');
      return sim.state.guests.filter(g=>g.goal.id===cafe.id && g.state==='use')
        .reduce((n,g)=>n+g.members.length,0);
    });
    assert.ok(guests>0,'The cafe needs customers for this picture');
    await snap('22-terrace');
  });
  if (want(23)) await session(async ({page,start,snap}) => {
    await start('Scenarios','Into the Rainforest','Play');
    await wildlife(page,'Neo',-285,42);
    await snap('23-silverback');
  });
  if (want(24)) await session(async ({page,start,snap}) => {
    await start('Creative zoo');
    await page.evaluate(() => {
      const {sim} = window.menagerie;
      while (sim.state.tick < 52) sim.step();
      window.renderReview(7,true);
    });
    await wildlife(page,'Trixie',0,-136);
    await snap('24-reef');
  });
  if (list) await wildlifeDetails(session, wildlife, enabled);
  if (enabled.has(38)) await session(async ({page,start,focus,snap}) => {
    await start('Creative zoo');
    await focus(55, 60, 13);
    const panel = page.locator('.panel:not(.list)');
    await page.locator('.big-adopt').click();
    await panel.locator('[data-coach=cat-dinos]').click();
    await panel.locator('.head-find').click();
    await panel.locator('.find input').fill('zebra');
    await panel.locator('[data-coach=cat-ocean]').click();
    await page.getByLabel('Filter catalog').selectOption('Ancient seas');
    await snap('38-ancient-seas', 2, {results: await panel.locator('.it-dinos').count()});
  });
  if (enabled.has(39)) await session(async ({page,start,focus,snap}) => {
    await start('Creative zoo');
    await focus(40.5, 61.5, 12, 5);
    await page.locator('.big-adopt').tap();
    await page.getByLabel('Sort catalog').selectOption('abc');
    const card = page.locator('[data-coach="item-a:zebra"]');
    await card.tap();
    await page.locator('.toolcard [aria-label="Animal facts"]').tap();
    await page.locator('.book .head-b').tap();
    await page.locator('.panel .kept').waitFor();
    await snap('39-remembered', 2);
  }, phone);
  if (enabled.has(40)) await session(async ({start,focus,snap}) => {
    await start('Scenarios', 'Snow Zoo', 'Play');
    await focus(39.7, 37.4, 3.75, 6);
    await snap('40-masonry');
  });
  // The entrance is a separate realtime scene. Step by frame so a slow
  // software renderer can show it before falling back to the still cover.
  for (const [index, label, viewport] of [[41, 'portrait', phone], [42, 'landscape', {width:720,height:360}]]) {
    if (!enabled.has(index)) continue;
    await session(async ({page, click, snap}) => {
      // Keep the browser clock for loading and model measurements. Wait
      // for the last native callback to hand the loop to the test clock.
      await page.evaluate(() => {
        const frame = requestAnimationFrame.bind(window);
        window.nextNativeFrame = () => new Promise(frame);
      });
      await page.clock.install();
      await page.evaluate(() => window.nextNativeFrame());
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 600)));
      // The live stage advances the animals while compileAsync polls
      // for shaders. Use Three's synchronous compile in the capture only,
      // so machine load cannot change the number of poses before drawing.
      await page.evaluate(() => {
        const { gl } = window.menagerie.view;
        gl.compileAsync = async (...args) => gl.compile(...args);
      });
      const stageStepMs = 16, stageFrames = 2; // build, then draw
      await page.clock.runFor(2 * stageStepMs);
      await click('Meet the animals');
      await page.mouse.move(-20,-20);
      for (let i = 0; i < stageFrames; i++) await page.clock.runFor(stageStepMs);
      assert.ok(await page.locator('.front.live').isVisible(), 'Live animal stage did not load');
      await snap(index + '-stage-' + label, 0, { stageStepMs, stageFrames });
    }, viewport, 'live');
  }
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
