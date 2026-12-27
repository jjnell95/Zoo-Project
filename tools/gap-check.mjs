// Fit an enclosure between two existing exhibits in an offline game.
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
const url = 'http://127.0.0.1/gap', body = readFileSync(html), errors = [];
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
      import { field,yard,pave } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      const s=field({freeBuild:true});
      yard(s,10,14,10,10,'steel_mesh');
      yard(s,27,14,10,10,'steel_mesh');
      pave(s,10,24,27,1);
      pave(s,s.state.entrance.x,24,1,s.state.entrance.y-23);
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
  await page.evaluate(()=>window.menagerie.view.focus(16,18,32));
  await frames();
  const before=await page.evaluate(()=>window.menagerie.view.project(14.5,18.5));
  await page.mouse.click(before.x,before.y);await frames();
  await button('Build next door').click();
  await label('Habitat species').selectOption('zebra');
  await label('Habitat name').fill('West Meadow');
  await label('Preview animals and select group after building').uncheck();
  await button('Fit a gap').click();
  const grid=label('Park footprint');
  await grid.waitFor();await frames();
  await shot('fit');
  await label('Target tiles').fill('70');
  await label('Target tiles').press('Enter');
  const aim=async (x,y,steps=1)=>{
    const rect=await grid.boundingBox();
    await page.mouse.move(rect.x+rect.width*(x-1+.5)/28,rect.y+rect.height*(y-5+.5)/28,{steps});
  };
  await aim(20,23);await page.mouse.down();await page.mouse.up();
  const report=open.locator('.fg-details');
  assert.match(await report.innerText(),/20 kept/);
  assert.match(await report.innerText(),/7 linked panels/);
  await frames();await shot('gap');
  await button('Erase').click();await aim(22,14);
  await page.mouse.down();await aim(24,14,4);await page.mouse.up();
  assert.match(await open.locator('.pz-footer').innerText(),/67 habitat tiles/);
  await button('Undo footprint stroke').click();
  assert.match(await open.locator('.pz-footer').innerText(),/70 habitat tiles/);
  await button('Redo footprint stroke').click();await frames();await shot('edited');
  await button('Customize').click();
  await label('Habitat name').fill('South Paddock');
  await button('Terrain').click();await frames();await shot('draft');
  await button('Review site').click();
  assert.match(await open.locator('.pz-footer').innerText(),/67 habitat tiles/);
  assert.match(await report.innerText(),/20 kept/);
  await button('Build here').click();
  await frames();await shot('built');
  const room=()=>page.evaluate(()=>window.menagerie.sim.state.exhibits.map(e=>[e.name,e.tiles.length]));
  assert.deepEqual((await room()).map(r=>r[1]).sort((a,b)=>a-b),[67,100,100]);
  assert.ok((await room()).some(([name])=>name==='South Paddock'));
  await page.keyboard.press('Control+z');await frames();
  assert.equal((await room()).length,2);
  assert.deepEqual(errors,[]);
  console.log('Filled a 70-tile gap, shared 20 panels and 7 viewing tiles. Shaped, revised, built and undid a 67-tile exhibit.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
