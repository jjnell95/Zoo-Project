// Exercise the save store in a disposable offline browser. Force photos to
// fail or finish out of order without depending on graphics hardware speed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const game = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
  const url = 'http://localhost/saves', errors = [];
  page.setDefaultTimeout(180000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body: game, contentType: 'text/html' }) : r.abort());
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'low', music: 0, effects: 0 })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const result = await page.evaluate(async () => {
    const g = window.menagerie;
    g.view.frame = () => {};
    const start = [...document.querySelectorAll('button')].find(el => el.innerText.split('\n')[0].trim() === 'Creative zoo');
    start.click();
    g.setSpeed(0);
    const rename = name => g.sim.apply({ type: 'rename', ref: 'zoo', name });
    const saved = async slot => (await g.saves()).find(m => m.slot === slot)?.zooName;
    rename('No photo');
    g.view.snapshot = () => { throw new Error('Canvas readback unavailable'); };
    const first = await g.save('slot-1').catch(() => ({ ok: false }));
    const jpeg = document.createElement('canvas').toDataURL('image/jpeg');
    const decode = HTMLImageElement.prototype.decode;
    let finish;
    const hold = new Promise(resolve => { finish = resolve; });
    const decoded = [];
    HTMLImageElement.prototype.decode = function () {
      if (this.src !== jpeg) return decode.call(this);
      const job = hold.then(() => decode.call(this));
      decoded.push(job);
      return job;
    };
    g.view.snapshot = () => jpeg;
    rename('Earlier save');
    const earlier = g.save('slot-2');
    rename('Latest save');
    g.view.snapshot = () => '';
    await g.save('slot-2');
    finish();
    await earlier;
    await Promise.all(decoded);
    HTMLImageElement.prototype.decode = decode;
    return { first: first.ok, slot1: await saved('slot-1'), slot2: await saved('slot-2'), photos: decoded.length };
  });
  console.log(result);
  assert.deepEqual(result, { first: true, slot1: 'No photo', slot2: 'Latest save', photos: 1 });
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  assert.equal(await page.evaluate(async () => {
    const g = window.menagerie;
    g.view.frame = () => {};
    await g.load('slot-2');
    return g.sim.state.zooName;
  }), 'Latest save');
  console.log('Manual saves survived unavailable and delayed pictures, including after reload.');

  // Go back to the automatic copy of the zoo being played. The zoo left behind must not be written over it.
  assert.deepEqual(await page.evaluate(async () => {
    const g = window.menagerie, name = n => g.sim.apply({ type: 'rename', ref: 'zoo', name: n });
    name('Before the mistake');
    await g.save();
    const { slot } = (await g.saves()).find(m => m.zooName === 'Before the mistake');
    name('After the mistake');
    await g.load(slot);
    const opened = g.sim.state.zooName;
    await new Promise(done => setTimeout(done, 1000));
    return [opened, (await g.saves()).find(m => m.slot === slot).zooName];
  }), ['Before the mistake', 'Before the mistake']);
  console.log('Going back to an autosave kept it.');

  // Leave just the two manual slots and return to the menu. The newest
  // one should be offered until it is deleted, then the previous one.
  await page.evaluate(async () => {
    const g = window.menagerie;
    for (const m of await g.saves()) if (m.auto) await g.erase(m.slot);
  });
  await page.reload();
  const again = page.locator('.again button');
  await again.filter({ hasText: 'Latest save' }).waitFor();
  await page.getByText('Load game', { exact: true }).click();
  for (const name of ['Latest save', 'No photo']) {
    await page.getByRole('button', { name: 'Delete ' + name + ',' }).click();
    await page.getByRole('button', { name: 'Delete it', exact: true }).click();
    await page.waitForFunction(name => !document.querySelector('.again')?.textContent.includes(name), name);
    assert.equal(await again.count(), name === 'Latest save' ? 1 : 0);
    if (name === 'Latest save') assert.match(await again.textContent(), /No photo/);
  }
  assert.equal(await page.evaluate(async () => (await window.menagerie.saves()).length), 0);
  assert.deepEqual(errors, []);
  console.log('Continue followed the newest remaining save and disappeared after the last deletion.');

  // Open in the live map, save there, and make sure closing the slot picker
  // restores the running map with its own photo and speed.
  const direct = page.getByRole('checkbox', { name: 'Start on live map' });
  assert.equal(await direct.isChecked(), false);
  await direct.check();
  await page.locator('.load-entry .tick').click();
  assert.equal(await direct.isChecked(), false);
  await direct.check();
  await page.evaluate(() => {
    const view = window.menagerie.view, gl = view.gl, compile = gl.compile.bind(gl), frame = view.frame.bind(view);
    window.parkFrames = 0;
    gl.compile = (scene, ...args) => {
      if (scene === view.scene()) window.parkFrames++;
      return compile(scene, ...args);
    };
    view.frame = (...args) => {
      const result = frame(...args);
      if (!args[3] && view.scene()) window.parkFrames++;
      return result;
    };
  });
  await page.locator('.sample-zoo').first().click();
  const map = page.locator('.live-park');
  const clock = () => page.evaluate(() => [window.menagerie.speed(), window.menagerie.sim.state.tick]);
  await map.waitFor();
  const [speed, tick] = await clock();
  assert.equal(speed, 0);
  assert.doesNotMatch(await page.locator('.news-line').textContent(), /Welcome back/);
  await map.getByRole('button', { name: 'Play at 3×' }).click();
  await page.waitForFunction(t => window.menagerie.sim.state.tick > t, tick);
  await map.getByRole('button', { name: 'Save game' }).click();
  const slot = page.locator('.slots .slot-row button.slot').first();
  await slot.waitFor();
  const paused = await clock();
  assert.equal(paused[0], 0);
  await slot.click();
  await page.getByText('Saved in slot 1.', { exact: true }).waitFor();
  assert.deepEqual(await clock(), paused);
  assert.equal(await page.evaluate(async () => {
    const saved = (await window.menagerie.saves()).find(m => m.slot === 'slot-1');
    return saved?.zooName === window.menagerie.sim.state.zooName && saved.thumb?.startsWith('data:image/jpeg');
  }), true);
  await page.keyboard.press('Escape');
  assert.ok(await map.isVisible());
  assert.equal((await clock())[0], 3);
  await map.getByRole('button', { name: 'Pause', exact: true }).click();
  assert.equal(await page.evaluate(() => window.parkFrames), 0, 'Opening and saving the map should not prepare a 3D frame.');
  await map.getByRole('button', { name: 'Find exhibit' }).click();
  await map.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => window.parkFrames > 0);
  assert.equal((await clock())[0], 0);
  assert.deepEqual(errors, []);
  console.log('The live map opened directly and kept running after a save with a map picture.');
} finally {
  await browser.close();
}
