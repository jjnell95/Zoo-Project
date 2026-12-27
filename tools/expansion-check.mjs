// Run the offline desktop game in an isolated profile. Pass an optional
// directory as the second argument to capture the preview and the new park.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(90000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/expand', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'low', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  await page.getByText('Zoo tours', { exact: true }).filter({ visible: true }).first().click();
  await page.locator('.tour-feature').filter({ hasText: 'Redwood Bay' }).getByText('Edit this zoo').click();
  await page.waitForSelector('.bar');
  await page.keyboard.press('Escape');
  await button('Expand zoo').click();
  await page.getByLabel('New map size').selectOption('256');
  await page.getByLabel('New landscape').selectOption('sierra');
  assert.match(await page.locator('.od-expand').innerText(), /65,536 tiles/);
  await shot('expand');
  await button('Open larger zoo').click();
  await page.waitForFunction(() => window.menagerie.sim.state.world.w === 256);
  const state = await page.evaluate(() => {
    const game = window.menagerie, s = game.sim.state;
    return [s.zooName, s.animals.length, s.exhibits.length, s.world.h, s.design.size,
      s.entrance.x, s.entrance.y, game.speed(), !!s.planning, s.props.some(p => p.wild && p.def === 'sequoia')];
  });
  assert.deepEqual(state, ['Redwood Bay', 68, 30, 256, 256, 128, 253, 0, true, true]);
  await page.locator('.od-expand').waitFor({ state: 'detached' });
  await shot('expanded');
  assert.deepEqual(errors, []);
  console.log('Expanded Redwood Bay to 65,536 tiles with sequoias, all animals and the building plan intact.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
