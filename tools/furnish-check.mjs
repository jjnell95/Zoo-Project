// Furnish or refit a working habitat in an offline game.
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
  const land=process.argv.includes('--land');
  const result = await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
    resolveDir:process.cwd(),loader:'ts',contents:`
      import { field } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      import { habitatPrint,newEnclosure } from './src/sim/habitat-print.ts';
      import { tryExhibit } from './src/sim/exhibit-trial.ts';
      const park=field({freeBuild:true});
      const {print}=habitatPrint(park,{...newEnclosure(park,'${land?'beaver':'clownfish'}'),width:12,depth:9,foliage:.79,rocks:.63});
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
  const walls=process.argv.includes('--walls');
  const action=button(walls?'Tank walls':'Furnish exhibit').first();
  if(!await action.isVisible())await page.getByText('Habitat',{exact:true}).filter({visible:true}).first().click();
  await action.click();

  if(walls){
    const edges=()=>page.evaluate(()=>[...window.menagerie.sim.state.world.barrier].filter(Boolean));
    const original=await edges();
    const target=label('Paint fence sections');
    await target.waitFor();
    const sample=name=>open.getByRole('button',{name,exact:true});
    const submit=sample('Apply walls');
    const status=open.locator('.ef-metrics b').first();
    assert.ok(await submit.isDisabled());
    await shot('start');
    for(const style of ['Reef','Ice','Mangroves','Kelp']){
      await sample(style).click();await frames();
      assert.equal(await status.innerText(),'100%');
      assert.ok(await submit.isEnabled());
      await shot(style);
    }
    await sample('All panels').click();await frames();
    await sample('Coral drop-off').click();
    await sample('All panels').click();await frames();
    assert.equal(await status.innerText(),'0%');
    assert.match(await open.locator('.ef-tip').innerText(),/blocked/);
    await shot('blocked');
    await sample('Brass porthole').click();
    await sample('By paths').click();await frames();
    assert.equal(await status.innerText(),'70%');
    await sample('Undo fence stroke').click();await frames();
    assert.equal(await status.innerText(),'0%');
    await sample('Redo fence stroke').click();await frames();
    assert.equal(await status.innerText(),'70%');
    await shot('portholes');
    await sample('Turn fence right').click();await frames();
    await sample('Glacier face').click();await target.press('Home');await target.press('Space');await frames();
    assert.match(await open.locator('.ef-inspect').innerText(),/Glacier face/);
    await sample('Undo fence stroke').click();
    await sample('Reef').click();await frames();
    await sample('Golden hour preview').click();await frames();
    await shot('proposed');
    assert.deepEqual(await edges(),original);
    await submit.click();await frames();
    const next=await edges();
    assert.notDeepEqual(next,original);
    assert.equal(new Set(next).size,2);
    assert.equal(next.length,original.length);
    await shot('built');
    await page.keyboard.press('Control+z');await frames();
    assert.deepEqual(await edges(),original);
    await page.keyboard.press('Control+y');await frames();
    assert.deepEqual(await edges(),next);
    assert.deepEqual(errors,[]);
    console.log('Restyled a living aquarium, checked guest views, applied, undid and restored it');
  }else{
    const layout=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.map(({id,x,y,rot,def})=>({id,x,y,rot,def})));
    const original=await layout();
    const before=original.find(b=>b.def==='beaver_lodge');
    const sample=name=>open.getByRole('button',{name,exact:true});
    const slot=label('Existing furnishing');
    await slot.waitFor();
    await shot('start');
    if(land){
      assert.ok(before);
      await slot.selectOption(String(before.id));
    }
    await sample('Shelters').click();
    await sample(land?'Hollow cedar':'Sunken amphora').click();
    const pick=open.locator('.rf-places button');
    assert.ok(await pick.count()>1);
    await pick.nth(1).click();
    await sample('Turn item right').click();
    await label('Furnishing map').press('ArrowLeft');
    await pick.first().click();
    const submit=sample(land?'Replace':'Place item');
    assert.equal(await submit.isEnabled(),true);
    await shot('sites');
    await sample('View in 3D').click();
    const image=open.locator('.eg-stage img');
    await image.waitFor();await frames();await image.evaluate(el=>el.decode());
    const key=()=>image.evaluate(el=>el.src.length);
    const n=await key();
    await shot('proposed');
    await sample('Before').click();await frames();
    assert.notEqual(await key(),n);await shot('original');
    await sample('Before').click();await frames();
    assert.equal(await key(),n);
    const view=label('Place furniture on the model');
    await sample('Grid').click();
    const box=await view.boundingBox();
    assert.ok(box&&box.width>100);
    await page.mouse.click(box.x+box.width*.5,box.y+box.height*.515);
    await frames();await shot('direct');
    assert.notEqual(await pick.first().getAttribute('aria-pressed'),'true','click should move the selection off the initial site');
    await pick.first().click();await frames();
    await sample('Turn exhibit right').click();await frames();
    await view.press('ArrowDown');await view.press('Enter');await frames();
    assert.notEqual(await pick.first().getAttribute('aria-pressed'),'true','keyboard placement on rotated model');
    await sample('Turn exhibit left').click();await frames();
    await sample('Grid').click();
    await pick.nth(1).click();await frames();
    assert.ok(await submit.isEnabled());
    assert.notEqual(await key(),n);
    await sample('Golden hour preview').click();await frames();
    await shot('golden');
    assert.deepEqual(await layout(),original);
    await submit.click();await frames();
    const next=await layout();
    assert.equal(next.length,original.length+(land?0:1));
    assert.ok(next.some(b=>b.def===(land?'hollow_cedar':'amphora')));
    if(land)assert.ok(!next.some(b=>b.id===before.id));
    await shot('built');
    await page.keyboard.press('Control+z');await frames();
    assert.deepEqual(await layout(),original);
    await page.keyboard.press('Control+y');await frames();
    assert.deepEqual(await layout(),next);
    assert.deepEqual(errors,[]);
    console.log('Previewed, built, undid and reapplied a shelter for',land?'beavers':'clownfish');
  }
} catch (e) {
  console.error(errors);
  console.log((await page.locator('body').innerText()).slice(-541));
  await shot('problem').catch(()=>{});
  throw e;
} finally {await browser.close();}
