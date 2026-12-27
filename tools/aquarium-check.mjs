// Play a full tank invitation in the standalone build with no network.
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
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/flow', body = readFileSync(html), errors = [];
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
      import { field } from './test/fixture-people.ts';
      import { newEnclosure,habitatPrint } from './src/sim/habitat-print.ts';
      import { tryExhibit } from './src/sim/exhibit-trial.ts';
      import { saveSim } from './src/sim/sim.ts';
      const park=field({freeBuild:true});
      const p={...newEnclosure(park,'manta_ray'),toys:['plankton_spring'],variation:0};
      const {sim:s}=tryExhibit(park,habitatPrint(park,p).print);
      s.state.planning=false;
      export const game=saveSim(s);`
  }});
  const {game}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const data='MM1.'+deflateRawSync(game).toString('base64');
  await page.getByText('Load game',{exact:true}).filter({visible:true}).first().click();
  await button('Open a zoo code').click();
  await page.getByLabel('Zoo code',{exact:true}).fill(data);
  await button('Open this code').click();
  await page.waitForSelector('.bar');
  const frames=(n=3)=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
  const site=await page.evaluate(()=>{
    const g=window.menagerie;
    const b=g.sim.state.buildings.find(b=>b.def==='plankton_spring');
    g.view.focus(b.x+.5,b.y+.5,8);
    return b;
  });
  await frames(6);
  const pt=await page.evaluate(b=>window.menagerie.view.project(b.x+.5,b.y+.5,.12),site);
  console.log('Aiming at',site.id,pt.x,pt.y);
  await page.mouse.click(pt.x,pt.y);
  await frames();
  await shot('site');
  await page.waitForSelector('.swim-preview',{timeout:12000});
  const other=site.rot===2?'South':'North';
  await page.getByRole('group',{name:'Preferred swim direction'}).getByRole('button',{name:other}).click();
  await frames();
  const dir=await page.evaluate(id=>window.menagerie.sim.d.byId.building(id)?.rot,site.id);
  assert.notEqual(dir,site.rot);
  const route=page.locator('.swim-preview');
  assert.equal(await route.evaluate(el=>el.scrollWidth>el.clientWidth+2),false);
  const picker=page.getByLabel('Preview a swim',{exact:true});
  const chosen=await picker.selectOption({index:1});
  await shot('bearing');
  await page.getByRole('button',{name:/^Invite .*plankton spring/i}).first().click();
  await frames();
  const visit=await page.evaluate(id=>window.menagerie.sim.d.byId.animal(id)?.current,Number(chosen[0]));
  assert.equal(visit.at,site.id);
  assert.equal(visit.method,'loop');
  await shot('watch');
  assert.deepEqual(errors,[]);
  console.log('Turned the plankton spring and invited a manta ray to the selected site.');
} catch(e){
  console.log(await page.locator('body').innerText().then(t=>t.slice(-734)));
  console.log(errors);
  await shot('problem').catch(()=>{});
  throw e;
} finally { await browser.close(); }

