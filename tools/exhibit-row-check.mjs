// In the offline game, design land exhibits and filtered tanks along the same guest path.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
const mapCheck = process.argv.includes('--map');
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(48000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/row', body = readFileSync(html), errors = [];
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
      import { field,pave } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      import {must} from './test/fixture-people.ts';
      import {newRow,rowHabitat,balanceRow} from './src/sim/exhibit-row.ts';
      import {walkSites} from './src/sim/walk-sites.ts';
      const s=field({freeBuild:true});
      if(${mapCheck}){
        pave(s,28,12,1,s.state.entrance.y-11);
        const row=newRow(rowHabitat(s,'zebra'));
        for(const id of ['lion','archerfish','clownfish'])row.plots.push({design:rowHabitat(s,id),side:0});
        balanceRow(row);
        const [site]=walkSites(s,row,{x:22,y:12,w:15,h:12},{turn:0,rotate:true}).sites;
        must(s,site.cmd);
      }else pave(s,28,22,1,s.state.entrance.y-21);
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
  await label('Habitat name').fill('Long Grass');
  await frames();await shot('designer');
  await button('Exhibit walk').click();
  await label('Walk name').fill('The Water Gardens');
  const row=open.locator('.rw-sheet');
  for(const id of ['lion','archerfish','clownfish']){
    await label('Species to add').selectOption(id);
    await button('Add exhibit').click();
  }
  await button('Balance sides').click();
  if(mapCheck){
    await button('Fit to space').click();await button('Choose site').click();await frames();
    const sheet=row.locator('.ws-sheet'),map=sheet.getByRole('application');
    await shot('suggested');
    await button('Whole zoo').click();await frames();
    const rect=await map.boundingBox(),k=rect.height/56;
    const aim=(x,y)=>page.mouse.move(rect.x+rect.width/2+(x+.5-28)*k,rect.y+(y+.5)*k,{steps:4});
    const box=async(x,y,w,h)=>{
      await aim(x,y);await page.mouse.down();await aim(x+w-1,y+h-1);await page.mouse.up();await frames();
    };
    await box(22,24,6,8);
    assert.ok(await button('Build here').isDisabled());
    await shot('small');
    await box(22,24,15,12);
    console.log(await sheet.innerText());
    assert.match(await sheet.innerText(),/12\s*Panels kept/);
    assert.match(await sheet.innerText(),/12\s*Path tiles reused/);
    await shot('adjoining');
    await button('Center on area').click();await frames();await shot('close');
    await button('Build here').click();
    const chooser=page.getByLabel('Choose exhibit to populate');
    await chooser.waitFor();
    assert.equal(await chooser.locator('option').count(),4);
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.exhibits.length),8);
    await shot('built');
    for(let k=0;k<4;k++){
      await page.locator('.arrivals').getByRole('button',{name:/^Adopt [0-9]/}).click();
      await button('Next exhibit').click();
    }
    assert.match(await page.locator('.rw-arrivals').innerText(),/All groups have arrived/);
    await button('View exhibit').click();await page.keyboard.press('Escape');
    await page.evaluate(()=>window.menagerie.view.focus(29,24,34));await frames();await shot('district');
    assert.deepEqual(errors,[]);
    console.log('A second quartet joins the first with twelve shared panels on the same avenue.');
  }else{
    const stats=row.locator('.rw-stats');
    await frames();await shot('both');
    console.log(await stats.innerText(),await row.locator('.pz-footer').innerText());
    assert.match(await stats.innerText(),/13\s*Shared panels/);
    assert.match(await stats.innerText(),/14\s*Shared path tiles/);
    await button('Fit to space').click();
    const packed=row.locator('.cw-sheet');
    assert.match(await packed.innerText(),/90\s*Tiles saved/);
    await frames();await shot('proposal');
    await button('Current').click();
    assert.match(await packed.innerText(),/18 × 15 tiles/);
    await frames();await shot('current');
    await label('Keep Plains zebra size').check();
    await label('Extra habitat space').selectOption('20');
    assert.match(await packed.innerText(),/Unchanged/);
    await label('Available width').fill('8');await label('Available width').press('Tab');
    await label('Available depth').fill('8');await label('Available depth').press('Tab');
    assert.ok(await button('Apply layout').isDisabled());
    await frames();await shot('tight');
    await packed.getByRole('button',{name:/^Allow /}).click();
    await button('Apply layout').click();
    await button('Undo walk edit').click();
    assert.match(await row.locator('.pz-footer').innerText(),/18 × 15 tiles/);
    await button('Rotate walk right').click();
    await button('Fit to space').click();
    await label('Available width').fill('15');
    await label('Available depth').fill('12');await label('Available depth').press('Tab');
    assert.match(await packed.innerText(),/Proposed 15 × 12/);
    await packed.getByRole('button',{name:'Cancel'}).click();
    await button('Rotate walk left').click();
    await button('Plan view').click();await frames();
    const map=await label('Walk floor plan').boundingBox();
    const u=Math.min(map.width/18,map.height/15);
    const aim=(x,y)=>page.mouse.move(map.x+map.width/2+(x-9)*u,map.y+map.height/2+(y-7.5)*u,{steps:5});
    const order=()=>open.locator('.rw-item').evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label')));
    const before=await order();
    await aim(4,3);await page.mouse.down();await aim(5,11);await page.mouse.up();await frames();
    await shot('swap');
    const after=await order();
    assert.equal(after[0],before[2]);assert.equal(after[2],before[0]);
    await button('Undo walk edit').click();await button('Rotate walk right').click();await frames();
    await shot('plan');
    await button('Rotate walk left').click();await button('3D view').click();
    await label('Double width').check();
    assert.match(await stats.innerText(),/0\s*Shared path tiles/);
    await button('Undo walk edit').click();
    await label('Straight sides').uncheck();
    await label('Walk corners').selectOption('marsh');
    assert.match(await row.innerText(),/Wet meadow · \d+ corner/);
    await frames();await shot('wet-corners');
    await label('Walk corners').selectOption('seats');
    assert.match(await row.innerText(),/Bench bays · \d+ corner/);
    await frames();await shot('benches');
    await button('Undo walk edit').click();
    assert.equal(await label('Walk corners').inputValue(),'marsh');
    await label('Straight sides').check();
    await button('Select Plains zebra').click();
    await button('Move Plains zebra right').click();
    await button('Mirror Plains zebra').click();
    await button('Edit Plains zebra habitat').click();
    assert.equal(await label('Habitat name').inputValue(),'Long Grass');
    await label('Habitat name').fill('Grass and Sky');
    await button('Use in walk').click();
    assert.match(await row.innerText(),/Grass and Sky/);
    await button('Fit to space').click();
    await button('Apply layout').click();
    assert.match(await row.locator('.pz-footer').innerText(),/12 × 15 tiles/);
    await button('Save blueprint').click();
    assert.match(await row.innerText(),/Saved in Blueprints/);
    await frames();await shot('edited');
    await button('Place walk').click();
    await page.evaluate(()=>window.menagerie.view.focus(22,22,34));await frames();
    const p=await page.evaluate(()=>window.menagerie.view.project(22,22.5));
    await page.mouse.move(p.x,p.y);await frames();
    await shot('preview');
    await page.mouse.click(p.x,p.y);await frames();
    await shot('placed');
    const locations=()=>page.evaluate(()=>window.menagerie.sim.state.exhibits.map(e=>[e.name,e.tiles.length,e.salinity]));
    const made=await locations();console.log(made);
    assert.equal(made.length,4);
    assert.ok(made.some(([q])=>q==='Grass and Sky'));
    const menu=page.getByLabel('Choose exhibit to populate');
    await menu.waitFor();
    assert.equal(await menu.locator('option').count(),4);
    const next=button('Next exhibit');
    for(let k=0;k<4;k++){
      await page.locator('.arrivals').getByRole('button',{name:/^Adopt [0-9]/}).click();
      await next.click();
    }
    assert.match(await page.locator('.rw-arrivals').innerText(),/All groups have arrived/);
    await shot('adopted');
    await button('View exhibit').click();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>window.menagerie.view.focus(22,22,26));await frames();
    await shot('walk');
    assert.deepEqual(errors,[]);
    console.log('Edited and placed four exhibits with one path, then adopted each group.');
  }
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
