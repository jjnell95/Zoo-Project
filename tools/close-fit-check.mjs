// Check the desktop habitat designer and fence snapping in an offline game.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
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
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/compact', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'high', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const result = await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
    resolveDir:process.cwd(),loader:'ts',contents:`
      import { field,yard } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      const s=field({freeBuild:true});
      yard(s,10,14,10,10,'steel_mesh');
      export const game=saveSim(s);`
  }});
  const {game}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const data='MM1.'+deflateRawSync(game).toString('base64');
  await page.getByText('Load game',{exact:true}).filter({visible:true}).first().click();
  await button('Open a zoo code').click();
  await page.getByLabel('Zoo code',{exact:true}).fill(data);
  await button('Open this code').click();
  await page.waitForSelector('.bar');
  const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const open=page.locator('.habitat-designer'),label=name=>open.getByLabel(name,{exact:true});
  await page.keyboard.press('Shift+l');
  await label('Habitat species').selectOption('zebra');
  await button('Enclosure').click();
  await label('Shape').selectOption('box');
  const w=Number(await label('Width').inputValue()),d=Number(await label('Depth').inputValue());
  await open.getByText('Paths',{exact:true}).click();
  await button('Compact layout').click();
  await open.locator('.kit-board img').waitFor();
  await frames();await shot('layout');
  await button('Place habitat').click();
  await page.evaluate(()=>window.menagerie.view.focus(20,19,33));
  await frames();
  const p=await page.evaluate(([x,y])=>window.menagerie.view.project(x,y),[21+w/2,14+(d+1)/2]);
  const join=page.locator('button.join-walls:visible').first();
  assert.equal(await join.getAttribute('aria-pressed'),'true');
  await join.click();
  await page.mouse.move(p.x,p.y);await frames();
  await shot('gap');
  await join.click();
  await page.mouse.move(p.x,p.y);await frames();
  await shot('contact');
  await page.mouse.click(p.x,p.y);await frames();
  const rooms=()=>page.evaluate(()=>{const s=window.menagerie.sim.state;
    return s.exhibits.map(e=>[e.tiles.length,Math.min(...e.tiles.map(t=>t%s.world.w))]);});
  assert.deepEqual(await rooms(),[[100,10],[w*d,20]]);
  await page.keyboard.press('Escape');await frames();await shot('neighbors');
  await page.keyboard.press('Control+z');await frames();
  assert.deepEqual(await rooms(),[[100,10]]);
  assert.deepEqual(errors,[]);
  console.log('Joined the two walls across a one-tile gap, kept two separate exhibits and undid placement.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
