// Shape water on a built, occupied beach and a new enclosure in the offline game.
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
const url = 'http://127.0.0.1/garden', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality:'low', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const result = await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
    resolveDir:process.cwd(),loader:'ts',contents:`
      import { field } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      import { habitatPrint,newEnclosure } from './src/sim/habitat-print.ts';
      import { tryExhibit } from './src/sim/exhibit-trial.ts';
      const park=field({freeBuild:true});
      const {print}=habitatPrint(park,{...newEnclosure(park,'walrus'),width:16,depth:12,foliage:1.21,rocks:.63});
      const trial=tryExhibit(park,print);
      const s=trial.sim;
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
  const position=await page.evaluate(()=>{
    const {view,sim}=window.menagerie,w=sim.state.world;
    const site=sim.state.exhibits[0].tiles.find(q=>!sim.d.buildingAt[q]&&!sim.d.propsAt.get(q)&&
      !sim.state.animals.some(a=>Math.hypot(a.x-q%w.w-.5,a.y-Math.floor(q/w.w)-.5)<2)&&
      Math.hypot(q%w.w+.5-w.w/2,Math.floor(q/w.w)+.5-w.h/2)<3);
    view.focus(w.w/2,w.h/2,26);
    return {x:site%w.w+.5,y:Math.floor(site/w.w)+.5};
  });
  await frames();
  const at=await page.evaluate(({x,y})=>window.menagerie.view.project(x,y),position);
  await page.mouse.click(at.x,at.y);await frames();
  await shot('tank');
  const action=button('Edit terrain').first();
  if(!await action.isVisible())await page.getByText('Habitat',{exact:true}).filter({visible:true}).first().click();
  await action.click();
  const soil=()=>page.evaluate(()=>[...window.menagerie.sim.state.world.terrain]);
  const original=await soil();
  const shape=()=>button('Shape water').click();
  const ui=open.locator('.pool-editor');
  const view=ui.locator('img[alt="Water and shoreline preview"]');
  const count=()=>ui.locator('.pool-layers').innerText();
  await shape();await view.waitFor();
  await button('Cove').click();await button('Rotate water').click();
  await label('Depth profile').selectOption('deep');
  await label('Bank material').selectOption('ice');
  await label('Water coverage').fill('52');
  await frames();
  const totals=await count();
  await shot('live');
  await button('Undo water edit').click();
  assert.notEqual(await count(),totals);
  await button('Redo water edit').click();
  assert.equal(await count(),totals);
  assert.deepEqual(await soil(),original);
  await button('Cancel').click();
  assert.deepEqual(await soil(),original);
  await shape();await view.waitFor();
  await button('Island').click();
  await label('Water coverage').fill('56');
  await label('Depth profile').selectOption('deep');
  await frames();
  await button('Use shoreline').click();
  assert.deepEqual(await soil(),original);
  await button('3D preview').click();await frames();
  await shot('applied');
  await button('Apply terrain').click();await frames();
  assert.notDeepEqual(await soil(),original);
  await page.keyboard.press('Escape');await frames();
  await page.keyboard.press('Shift+l');
  await label('Habitat species').selectOption('capybara');
  await button('Enclosure').click();
  await label('Shape').selectOption('soft');
  await label('Width').fill('15');await label('Depth').fill('11');
  await open.locator('.pz-tabs').getByText('Terrain',{exact:true}).click();
  await shape();await view.waitFor();
  await button('Winding river').click();await label('Bank material').selectOption('marsh');
  await label('Water coverage').fill('36');await frames();await shot('river');
  await button('Turn exhibit right').click();await frames();
  await button('Show water depth').click();await frames();
  const canvas=ui.locator('.ha-grid');
  const rect=await canvas.boundingBox();
  await page.mouse.click(rect.x+rect.width*.43,rect.y+rect.height*.52);
  await frames();await shot('aim');
  await button('Use shoreline').click();
  assert.equal(await label('Pool size').inputValue(),'36');
  await shape();await view.waitFor();
  assert.equal(await label('Bank material').inputValue(),'marsh');
  assert.equal(await button('Winding river').getAttribute('aria-pressed'),'true');
  await button('Twin pools').click();await button('Vary shore').click();await frames();await shot('twin');
  await button('Cancel').click();
  await button('Automatic pool').click();
  assert.ok(await label('Pool position').isVisible());
  assert.deepEqual(errors,[]);
  console.log('Shaped, canceled, undid, redid and applied a walrus shoreline, then repositioned a river on a new 3D plan.');
} catch (e) {
  console.error(errors);
  console.log((await page.locator('body').innerText()).slice(-541));
  await shot('problem').catch(()=>{});
  throw e;
} finally {await browser.close();}
