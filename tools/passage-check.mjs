// Build a two-tank aquarium passage and follow the first guests in an offline game.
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
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, offline: true, reducedMotion: 'reduce' });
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
      import { field,pave,yard,herd,must } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      const s=field();
      const a=yard(s,9,10,8,7,'tank_glass','sand'),b=yard(s,17,10,8,7,'tank_glass','sand');
      a.name='Shoal Bay';b.name='Kelp Forest';
      pave(s,8,13,1,6);pave(s,25,13,1,6);
      pave(s,8,19,1,30);pave(s,9,48,20,1);pave(s,28,49,1,4);
      herd(s,'sea_turtle',13.32,11.7,2);herd(s,'reef_shark',20.54,14.5,2);
      const items=[];
      for(let x=9;x<25;x++)for(let y=10;y<17;y++){
        if((x+y*3)%4&&y!==10||y===13&&x!==12)continue;
        const def=x>16?y%2?'seagrass':'kelp':['staghorn_coral','brain_coral','seagrass'][x%3];
        items.push({def,x:x+.52,y:y+.44});
      }
      must(s,{type:'prop',items});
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
    view.focus(16.6,13.5,19);
    return {x:12.5,y:14.5};
  });
  await frames();
  const at=await page.evaluate(({x,y})=>window.menagerie.view.project(x,y),position);
  await page.mouse.click(at.x,at.y);await frames();
  await shot('tank');
  const action=button('Aquarium passage').first();
  if(!await action.isVisible())await page.getByText('Habitat',{exact:true}).filter({visible:true}).first().click();
  const layout=()=>page.evaluate(()=>window.menagerie.sim.state.exhibits.map(e=>e.gallery));
  await action.click();
  const sample=name=>open.getByRole('button',{name,exact:true});
  await sample('Vertical').waitFor();await frames();
  await shot('map');
  await sample('Vertical').click();
  await sample('Next passage').click();
  await sample('Best fit').click();
  await sample('Brass').click();
  await sample('View in 3D').click();
  const image=open.locator('.ha-table>img[src]');
  await image.waitFor();await image.evaluate(el=>el.decode());await frames();await shot('model');
  const size=()=>image.evaluate(el=>el.src.length);
  const first=await size();
  await sample('Before').click();await frames();
  assert.notEqual(await size(),first);
  await sample('Before').click();
  await sample('Golden hour preview').click();await frames();await shot('late');
  await sample('Turn tank left').click();await frames();
  await sample('Map').click();await frames();
  assert.ok(!(await layout()).some(Boolean));
  await sample('Build and continue').click();await frames();
  assert.equal((await layout())[0].style,'brass');
  await shot('next');
  await sample('Build passage').click();await frames();
  const built=await layout();
  assert.equal(built[0].to+1,built[1].from);
  await shot('built');
  await page.keyboard.press('Control+z');await frames();
  assert.ok(!(await layout())[1]);
  await page.keyboard.press('Control+y');await frames();
  assert.deepEqual(await layout(),built);
  await action.click();await frames();
  await shot('review');
  const tick=()=>page.evaluate(()=>window.menagerie.sim.state.tick);
  const clock=await tick();
  await sample('Walk through').click();
  const tour=page.locator('.pg-tour');
  await tour.waitFor();
  const inside=name=>tour.getByRole('button',{name,exact:true});
  await frames();await shot('tour');
  await inside('Kelp Forest').click();await frames();
  await inside('Child height').click();await frames();
  await inside('Change light').click();
  await frames();await shot('child');
  await tour.locator('select').selectOption({index:1});
  await frames();await inside('Pause animals').click();
  await frames();await shot('follow');
  await inside('Look ahead').click();
  await inside('Turn around').click();
  await inside('Step forward').click();await frames();
  await page.mouse.move(600,420);await page.mouse.down();
  await page.mouse.move(382,482,{steps:6});await page.mouse.up();
  await frames();await shot('side');
  await inside('Back to passage').click();await frames();
  assert.deepEqual(await layout(),built);
  assert.equal(await tick(),clock);
  await sample('Manage visits').click();await frames();
  await button('Passage').click();await frames();
  await shot('manage');
  assert.ok(await page.evaluate(()=>window.menagerie.sim.state.exhibits[0].viewPlan?.inside));
  const path=page.locator('.gx-card').getByRole('button',{name:'Aquarium passage',exact:true});
  const point=await path.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const x=r.x+r.width/2,y=r.y+r.height/2;
    return el.contains(document.elementFromPoint(x,y))?{x,y}:null;
  });
  assert.ok(point);
  await page.mouse.click(point.x,point.y);await frames();
  await sample('Remove').click();
  await sample('Remove passage').click();await frames();
  assert.ok(!(await layout())[0]);
  assert.deepEqual(errors,[]);
  console.log('Built, joined, rotated, favored and removed a passage under two adjacent tanks.');
} catch (e) {
  console.error(errors);
  console.log((await page.locator('body').innerText()).slice(-541));
  await shot('problem').catch(()=>{});
  throw e;
} finally {await browser.close();}
