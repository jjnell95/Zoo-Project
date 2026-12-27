// Check planting a working aquarium in an offline game.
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
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'high', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const result = await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
    resolveDir:process.cwd(),loader:'ts',contents:`
      import { field } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      import { habitatPrint,newEnclosure } from './src/sim/habitat-print.ts';
      import { tryExhibit } from './src/sim/exhibit-trial.ts';
      const park=field({freeBuild:true});
      const {print}=habitatPrint(park,{...newEnclosure(park,'hawksbill'),width:12,depth:9,foliage:0,rocks:.34});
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
  const action=button('Plant exhibit').first();
  if(!await action.isVisible())await page.getByText('Habitat',{exact:true}).filter({visible:true}).first().click();
  await action.click();
  const img=open.locator('.eg-stage img');
  await img.evaluate(el=>el.decode());
  await shot('after');
  const imgKey=()=>img.evaluate(el=>el.src.length);
  const full=await imgKey();
  await button('Before').click();await frames();
  assert.notEqual(full,await imgKey());
  await shot('before');
  await button('After').click();
  await label('Planting pattern').selectOption('forage');
  await label('Plant selection').selectOption('vase_sponge');
  await button('Paint beds').click();
  await button('Clear beds').click();
  assert.equal(await button('Add plants').isDisabled(),true);
  await button('3 × 3').click();
  const rect=await label('Exhibit planting grid').boundingBox();
  const reach=(u,v)=>page.mouse.move(rect.x+rect.width*u,rect.y+rect.height*v,{steps:5});
  await reach(.2,.3);await page.mouse.down();await reach(.8,.48);await page.mouse.up();
  assert.equal(await button('Add plants').isEnabled(),true);
  await button('Undo planting stroke').click();
  assert.equal(await button('Add plants').isDisabled(),true);
  await button('Redo planting stroke').click();
  await button('Keep open').click();
  await page.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.4);
  await shot('map');
  await button('3D preview').click();
  await button('Golden hour preview').click();
  await button('Turn exhibit right').click();await frames();
  await shot('beds');
  const total=parseInt(await open.locator('.pz-footer b').first().textContent());
  const props=()=>page.evaluate(()=>window.menagerie.sim.state.props.map(p=>p.def));
  const old=await props();await button('Add plants').click();await frames();
  assert.deepEqual(await props(),[...old,...Array(total).fill('vase_sponge')]);
  await shot('done');
  await page.keyboard.press('Control+z');await frames();
  assert.deepEqual(await props(),old);
  assert.deepEqual(errors,[]);
  console.log('Compared planting, painted two sponge beds, rotated and lit the preview. Built',total,'sponges and undid the entire change.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
