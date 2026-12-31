// Optional browser test. Build the single file first, then use the
// same Playwright and Chromium installation as tools/catalogue.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const game = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const file = 'http://127.0.0.1/play-zoo-director.html';
/** Filters say how many they hold, and that grows with every new species. */
const choose = async (filter, name) => {
  await filter.waitFor();
  const value = await filter.evaluate((el, name) => [...el.options].find((o) => o.text.replace(/ \(\d+\)$/, '') === name)?.value, name);
  assert.notEqual(value, undefined, `No filter called ${name}`);
  await filter.selectOption(value);
};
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
  await checkPlanting(page, click);
  await checkBirds(page, click);
  // The game disables precipitation when reduced motion is requested.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await checkShores(page, click);
  await checkWeather(page);
  await checkCoast(page, click);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

async function checkPlanting(page, click) {
  const tree = (id) => page.locator('[data-coach="item-r:' + id + '"]').click();
  const library = page.getByLabel('Mix library', { exact: true });
  const title = page.getByLabel('Mix name', { exact: true });
  const plants = () => page.evaluate(() => window.menagerie.sim.state.props);
  const defs = ['oak', 'maple', 'birch', 'maidenhair', 'hydrangea', 'wild_rose'];
  const name = 'Autumn walk';
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await click('Creative zoo');
  await page.waitForSelector('.bar');
  await page.keyboard.press('Space');
  await page.keyboard.press('j');
  await tree('oak');
  await click('Custom');
  await title.fill(name);
  for (const id of defs.slice(1)) await page.locator('[data-plant="' + id + '"]').click();
  await click('Lush');
  await click('7 × 7');
  await page.getByLabel('Find a plant or rock').fill('fern');
  for (const [width, height] of [
    [320, 568],
    [531, 320],
    [568, 320],
    [844, 390],
    [390, 844],
    [1536, 864],
  ]) {
    await page.setViewportSize({ width, height });
    const hidden = await page.locator('.mix-editor').evaluate((el) =>
      [...el.querySelectorAll('.mix-storage button, .mix-slot, .mix-brush button, .mix-footer button')]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        })
        .map((b) => b.innerText || b.title),
    );
    assert.deepEqual(hidden, [], 'Planting controls at ' + width + ' × ' + height);
  }
  await page.locator('.mix-editor').getByText('Save', { exact: true }).click();
  await click('Use mix');
  await page.locator('.det h3').getByText(name, { exact: true }).waitFor();
  const before = await plants();
  const location = await page.evaluate(() => {
    const { view, sim } = window.menagerie;
    for (let y = 38; y >= 10; y -= 4)
      for (let x = 18; x < 80; x += 4) {
        const items = [];
        for (let a = -7; a <= 7; a++) for (let b = -5; b <= 5; b++) items.push({ def: 'oak', x: x + a + 0.5, y: y + b + 0.5 });
        const r = sim.preview({ type: 'prop', items });
        if (r.ok && r.planting.length > items.length - 8) {
          view.focus(x + 0.5, y + 0.5, 23);
          return { x: x + 0.5, y: y + 0.5 };
        }
      }
  });
  assert.ok(location, 'Space for a grove');
  await page.waitForFunction(({ x, y }) => {
    const center = window.menagerie.view.center();
    return Math.hypot(center.x - x, center.y - y) < 1;
  }, location);
  const [a, z] = await page.evaluate(({ x, y }) => {
    const { view } = window.menagerie;
    return [view.project(x, y - 1), view.project(x + 5, y - 1)];
  }, location);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(z.x, z.y, { steps: 6 });
  await page.mouse.up();
  const placed = (await plants()).slice(before.length);
  assert.ok(placed.length > 20);
  assert.deepEqual(new Set(placed.map((p) => p.def)), new Set(defs));
  await page.keyboard.press('Control+z');
  assert.deepEqual(await plants(), before);
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await click('Load game');
  await click('Lakeside Wildlife Park');
  await page.waitForSelector('.bar');
  await page.keyboard.press('j');
  await tree('acacia');
  await click('Custom');
  await library.selectOption({ label: name });
  assert.equal(await title.inputValue(), name);
  assert.deepEqual(
    new Set(await page.locator('.mix-tile[aria-pressed="true"]').evaluateAll((nodes) => nodes.map((n) => n.dataset.plant))),
    new Set(defs),
  );
  assert.deepEqual(await page.locator('.mix-brush [aria-pressed="true"]').allTextContents(), ['Lush', '7 × 7']);
  console.log('Mixed planting, small screens, Undo and loading in a second park passed.');
}

async function checkBirds(page, click) {
  // Load the paused tour to make the first flight reproducible at any frame rate.
  const restart = async () => {
    await page.reload();
    await page.waitForSelector('html[data-ready]');
  };
  const flightTab = page.locator('.guide-tabs').getByText('Flight', { exact: true });
  const bird = () =>
    page.evaluate(() => window.menagerie.sim.state.animals.find((a) => a.species === 'hyacinth' && a.act === 'fly'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await restart();
  await click('Load game');
  await click('Canopy Bird Park');
  await page.waitForSelector('.bar');
  await click('Adopt');
  const filter = page.getByLabel('Filter catalog');
  await choose(filter, 'Flying birds');
  await page.locator('[data-coach="item-a:barn_owl"]').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('j');
  await choose(filter, 'Perches');
  await page.locator('[data-coach="item-r:driftwood"]').waitFor();
  await page.locator('[data-coach="item-r:banyan"]').waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const game = window.menagerie;
    for (let n = 0; n < 6; n++) game.sim.step();
    game.view.frame(0.05, 1, true);
  });
  const before = await bird();
  assert.ok(before?.flight && before.z > 0);
  await page.keyboard.press('Shift+m');
  await flightTab.click();
  assert.equal(await page.locator('.guide-row').count(), 31);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await flightTab.getAttribute('aria-pressed'), 'true');
  const target = page.locator('.guide-row').filter({ hasText: 'Hyacinth macaw' }).filter({ hasText: 'Flying' });
  await target.locator('.guide-camera').click();
  await page
    .locator('.wild-label')
    .getByText(/Hyacinth macaw.*Flying/)
    .waitFor();
  await page.getByRole('button', { name: 'Name animal', exact: true }).filter({ visible: true }).first().click();
  await page.locator('.name-row input').fill('Indigo');
  await click('Save name');
  await click('Back to zoo');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.keyboard.press('Control+s');
  await page.locator('.slot-none').first().click();
  await page.getByText(/Saved in slot [1-6]\./).waitFor();
  await restart();
  await click('Load game');
  await page.locator('.slots .slot-row .slot').filter({ hasText: 'Canopy Bird Park' }).last().click();
  await page.waitForSelector('.bar');
  const restored = await bird();
  assert.equal(restored.name, 'Indigo');
  assert.equal(restored.id, before.id);
  assert.deepEqual(restored.flight, before.flight);
  assert.equal(restored.z, before.z);
  await page.evaluate(() => {
    const game = window.menagerie;
    for (let n = 0; n < 32; n++) game.sim.step();
    game.view.frame(0.05, 1, true);
  });
  await page.keyboard.press('Shift+m');
  await page.locator('.guide-tabs').getByText('Named', { exact: true }).click();
  await page.locator('.guide-row').filter({ hasText: 'Indigo' }).locator('.guide-camera').click();
  await page
    .locator('.wild-label')
    .getByText(/Hyacinth macaw.*Perched/)
    .waitFor();
  assert.equal(await page.locator('.wild-label b').textContent(), 'Indigo');
  await restart();
  await click('Zoo tours');
  assert.ok((await page.locator('.tour-choice').count()) >= 12);
  await click('Canopy Bird Park');
  await page.waitForSelector('.bar');
  assert.equal(await page.evaluate(() => window.menagerie.sim.state.zooName), 'Canopy Bird Park');
  console.log('Bird adoption and perch filters, phone flight guide, in-flight naming, saved landing and new tour passed.');
}

async function checkShores(page, click) {
  const restart = async () => {
    await page.reload();
    await page.waitForSelector('html[data-ready]');
  };
  await restart();
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Zoo tours');
  const tours = page.locator('.tour-choices');
  assert.ok((await tours.locator('img').count()) >= 12);
  await tours.locator('img').evaluateAll((list) => Promise.all(list.map((img) => img.decode())));
  assert.ok(await tours.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1366, height: 768 });
  assert.ok(await tours.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await click('Wild Shores');
  await page.waitForSelector('.bar');
  await page.keyboard.press('Space');
  const snapshot = () =>
    page.evaluate(() => {
      const { zooName, animals, exhibits } = window.menagerie.sim.state;
      return [zooName, animals.length, exhibits.length, new Set(animals.map((a) => a.species)).size];
    });
  assert.deepEqual(await snapshot(), ['Wild Shores', 79, 36, 36]);
  await click('Adopt');
  const filter = page.getByLabel('Filter catalog');
  const verify = async (label, species) => {
    await choose(filter, label);
    await page.locator('[data-coach="item-a:' + species + '"]').waitFor();
  };
  await verify('Mammals', 'red_river_hog');
  await verify('Reptiles', 'radiated_tortoise');
  await verify('Snakes', 'king_cobra');
  await verify('Wild Shores', 'panther_chameleon');
  await page.keyboard.press('Escape');
  await page.keyboard.press('u');
  await verify('Marine mammals', 'blue_whale');
  await verify('Invertebrates', 'cuttlefish');
  await verify('Sharks and rays', 'wobbegong');
  await verify('Wild Shores', 'seahorse');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+m');
  const search = page.getByLabel('Search the zoo');
  await search.fill('Potamochoerus porcus');
  await page.locator('.guide-row').filter({ hasText: 'Red river hog' }).first().waitFor();
  await search.fill('snakes');
  await page.locator('.guide-row').filter({ hasText: 'King cobra' }).first().waitFor();
  await search.fill('blue whale');
  await page.locator('.guide-row').filter({ hasText: 'Blue whale' }).first().locator('.guide-camera').click();
  await page
    .locator('.wild-label')
    .getByText(/Blue whale/)
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Name animal', exact: true }).filter({ visible: true }).first().click();
  await page.locator('.name-row input').fill('Marina');
  await click('Save name');
  assert.equal(await page.locator('.wild-label b').textContent(), 'Marina');
  await click('Back to zoo');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.keyboard.press('Control+s');
  await page.locator('.slot-none').first().click();
  await page.getByText(/Saved in slot [1-6]\./).waitFor();
  await restart();
  await click('Load game');
  await page.locator('.slots .slot-row .slot').filter({ hasText: 'Wild Shores' }).last().click();
  await page.waitForSelector('.bar');
  assert.deepEqual(await snapshot(), ['Wild Shores', 79, 36, 36]);
  assert.equal(
    await page.evaluate(() => window.menagerie.sim.state.animals.find((a) => a.named && a.name === 'Marina')?.species),
    'blue_whale',
  );
  console.log('Wild Shores tour, animal filters, scientific names, phone camera and whale save passed.');
}

async function checkWeather(page) {
  // Seed 13 has a wet spell in the second six-day period. In a temperate
  // park the same forecast produces rain in July and snow in January.
  const frames = await page.evaluate(() => {
    const { view, sim } = window.menagerie,
      { gl } = view,
      { tick, seed, startMonth, climate } = sim.state,
      check = gl.debug.checkShaderErrors;
    try {
      gl.debug.checkShaderErrors = true;
      return [6, 0].map((month) => {
        Object.assign(sim.state, { tick: 120, seed: 13, startMonth: month, climate: 'temperate' });
        view.frame(0.1, 1);
        const drops = view.scene().children.find((o) => o.isPoints && o.material.uniforms?.flake);
        return [drops?.visible, drops?.material.uniforms.flake.value, gl.info.render.points > 0, gl.getContext().getError()];
      });
    } finally {
      Object.assign(sim.state, { tick, seed, startMonth, climate });
      gl.debug.checkShaderErrors = check;
    }
  });
  assert.deepEqual(frames, [
    [true, 0, true, 0],
    [true, 1, true, 0],
  ]);
  console.log('Rain and snow rendered without WebGL errors.');
}

async function checkCoast(page, click) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await click('Load game');
  await click('Fossil Coast');
  await page.waitForSelector('.bar');
  assert.deepEqual(await page.evaluate(() => {
    const { zooName, animals, exhibits } = window.menagerie.sim.state;
    return [zooName, animals.length, exhibits.length];
  }), ['Fossil Coast', 83, 32]);
  await page.keyboard.press('i');
  const filter = page.getByLabel('Filter catalog');
  await choose(filter, 'Ancient seas');
  await page.locator('[data-coach="item-a:archelon"]').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('t');
  await page.locator('[data-coach="item-t:swamp"]').click();
  const brush = page.getByLabel('Landscape brush');
  for (const name of ['Cypress swamp', 'Freshwater marsh', 'Arctic tundra', 'Glacier margin', 'Tide pools']) {
    await brush.selectOption({ label: name });
    assert.equal(await brush.inputValue(), name);
  }
  await click('Plant mix');
  await page.locator('[data-coach="item-r:sea_palm"]').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+m');
  await page.getByLabel('Search the zoo').fill('feathered tyrannosaur');
  await page.locator('.guide-camera').first().click();
  const route = page.getByLabel('Camera route');
  await route.selectOption({ label: 'Dinosaurs' });
  // The camera displays the animal's name, species and current action separately.
  const label = page.locator('.wild-label small');
  assert.equal(await label.innerText(), 'Yutyrannus');
  await route.selectOption({ label: 'Ancient seas' });
  const first = await label.innerText();
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await label.innerText(), first);
  await page.setViewportSize({ width: 390, height: 844 });
  await route.selectOption({ label: 'Fossil Coast' });
  assert.match(await page.locator('.wild-route span').innerText(), /\/ 24$/);
  assert.ok(await route.evaluate((el) => el.getBoundingClientRect().right <= innerWidth));
  assert.equal(await page.evaluate(() => window.menagerie.view.gl.getContext().getError()), 0);
  await click('Back to zoo');
  console.log('Fossil Coast routes, fossil search, landscape palettes and tank camera passed.');
}
