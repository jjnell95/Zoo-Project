// Test the guest list, service coverage preview, facilities and admissions in an offline desktop game.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
const batch=process.argv.includes('--batch'),clean=process.argv.includes('--clean');
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/guests', body = readFileSync(html), errors = [];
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
      import { creativeZoo } from './src/content/creative.ts';
      import { openStore } from './src/saves.ts';
      import { readFileSync } from 'node:fs';
      import { BUILDINGS } from './src/content/index.ts';
      import { createSim,saveSim,loadSim } from './src/sim/sim.ts';
      const s=${batch}?loadSim(await openStore().unpack(readFileSync('src/content/tidewater.zoo.txt','utf8'))):createSim(creativeZoo());
      if(${batch}){
        for(const b of [...s.state.buildings])if(BUILDINGS[b.def].role==='restroom')s.apply({type:'removeBuilding',id:b.id});
      }else for(let i=0;i<980;i++)s.step();
      if(${clean}){
        for(const p of [...s.state.staff])if(p.role==='groundskeeper')s.apply({type:'fire',id:p.id});
        s.apply({type:'hire',role:'groundskeeper',...s.state.entrance});
        const bins=s.state.buildings.filter(b=>b.def==='bin');
        bins[0].litterLoad=100;
        const w=s.state.world;
        let k=0;
        for(let t=0;t<w.path.length;t++)if(w.path[t]&&!(s.d.buildingAt[t])&&++k%35===0)w.litter[t]=240;
      }
      export const game=saveSim(s);`
  }});
  const {game}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const data='MM1.'+deflateRawSync(game).toString('base64');
  await page.getByText('Load game',{exact:true}).filter({visible:true}).first().click();
  await button('Open a zoo code').click();
  await page.getByLabel('Zoo code',{exact:true}).fill(data);
  await button('Open this code').click();
  await page.waitForSelector('.bar');
  await page.keyboard.press('Shift+g');
  await button('Manage guests').first().click();
  const dialog=page.getByRole('dialog',{name:'Guest management'});
  await dialog.locator('.gm-map canvas').waitFor();
  const total=await page.evaluate(()=>window.menagerie.sim.state.guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1),0));
  assert.ok((await dialog.locator('.gm-top').innerText()).includes(total.toLocaleString('en-US')));
  await shot('coverage');
  await dialog.locator('.gm-layers button').nth(2).click();
  if(clean){
    const count=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.filter(b=>b.def==='bin').length);
    const staff=()=>page.evaluate(()=>window.menagerie.sim.state.staff.filter(p=>p.role==='groundskeeper'));
    const before=await count();
    await button('Cleanliness').click();
    await dialog.locator('.cl-board').waitFor();
    await shot('clean');
    await dialog.getByRole('button',{name:/Send to (sweep|empty)/}).first().click();
    assert.ok((await staff()).some(p=>p.state==='walk'&&['sweep','empty'].includes(p.task.type)));
    await button('Next cleanup').click();
    await button('Hire worker').click();
    assert.equal((await staff()).length,2);
    await button('Fit the paths').click();
    await shot('hire');
    await dialog.getByLabel('Target number of cans').selectOption('6');
    await button('Suggest sites').click();
    await shot('bins');
    await button('Remove site').click();
    await button('Add site').click();
    await button('Build 6 cans').click();
    assert.equal(await count(),before+6);
    assert.match(await dialog.locator('.gm-notice').innerText(),/Built 6/);
    await shot('built');
    await button('Patrols').click();
    await button('Suggest loop').click();
    await dialog.getByLabel('Patrol reach').selectOption('3');
    await shot('route');
    const who=Number(await dialog.getByLabel('Maintenance worker').inputValue());
    assert.ok(await dialog.locator('.cl-stops button').count()>1);
    await button('Remove last stop').click();
    await button('Save patrol').click();
    assert.ok((await staff()).find(p=>p.id===who).patrol.stops.length);
    await button('Back to cleanup').click();
    await button('Patrols').click();
    await dialog.getByLabel('Maintenance worker').selectOption(String(who));
    await button('End patrol').click();
    assert.equal((await staff()).find(p=>p.id===who).patrol,undefined);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    assert.equal(await count(),before);
    assert.deepEqual(errors,[]);
    console.log('Sent and hired workers, edited six trash can sites, saved and ended a patrol and undid the order.');
  }else if(batch){
    const count=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.filter(b=>b.def==='restroom').length);
    const before=await count();
    await button('Plan several').click();
    await dialog.getByLabel('Maximum new sites').fill('12');await page.keyboard.press('Tab');
    await shot('plan');
    const listing=dialog.locator('.gp-sites button[aria-pressed=true]');
    assert.equal(await listing.count(),12);
    await button('Site 2').click();
    await button('Center on site 1').click();
    assert.equal(await listing.count(),11);
    await shot('review');
    await button('Fit the paths').click();
    await dialog.getByLabel('Budget in dollars').fill('31200');await page.keyboard.press('Tab');
    assert.equal(await listing.count(),6);
    await button('Site 3').click();
    assert.equal(await listing.count(),5);
    await shot('budget');
    await dialog.getByRole('button',{name:/Build 5 ·/}).click();
    assert.equal(await count(),before+5);
    assert.match(await dialog.locator('.gm-notice').innerText(),/Built 5/);
    await shot('built');
    assert.deepEqual(errors,[]);
    console.log('Reviewed twelve sites, focused one, set a budget and built five in the service planner.');
  }else{
    await button('Find a gap').click();
    await shot('compare');
    await dialog.getByRole('button',{name:'Exhibits',exact:true}).click();
    await page.getByLabel('Sort exhibits').selectOption('busy');
    const room=dialog.locator('.gx-card');
    await room.locator('canvas').waitFor();
    const chosen=await room.locator('.gm-at b').innerText();
    await shot('stops');
    await button('Quiet').click();
    const choice=room.getByRole('group',{name:'Preferred viewing side'}).locator('button:enabled').nth(1);
    const side=['North','East','South','West'].indexOf(await choice.innerText());
    await choice.click();
    const plan=()=>page.evaluate(name=>window.menagerie.sim.state.exhibits.find(e=>e.name===name)?.viewPlan,chosen);
    assert.deepEqual(await plan(),{pace:'quiet',side});
    await room.locator('summary').click();await shot('quiet');
    await button('Featured').click();
    assert.deepEqual(await plan(),{pace:'featured',side});
    await button('Any side').click();await button('Regular').click();
    assert.equal(await plan(),undefined);
    await button('Facilities').click();
    await page.getByLabel('Find a facility').fill('Lemonade');
    await shot('counter');
    await button('Close doors').click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.buildings.find(b=>b.def==='lemonade').open),false);
    await button('Open doors').click();
    await page.getByLabel('New price').fill('14.50');
    await button('Set price').click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.buildings.find(b=>b.def==='lemonade').price),1.45);
    await button('Gate & tickets').click();
    await page.getByLabel('Guest limit').fill('250');
    await button('Apply limit').click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.guestLimit),250);
    await page.getByLabel('Admission price',{exact:true}).fill('18.50');
    await button('Apply price').click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.admission),1.85);
    await shot('limit');
    await button('Remove limit').click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.guestLimit),undefined);
    await button('Close the gate').click();
    await button('Reopen the gate').click();
    await button('Service map').click();
    await dialog.locator('.gm-layers button').nth(1).click();
    await button('Find a gap').click();
    const count=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.filter(q=>q.def==='drinking_fountain').length);
    const before=await count();
    await dialog.locator('.gm-tools button').first().click();
    await dialog.locator('.gm-fit').waitFor();
    await shot('site');
    assert.equal(await count(),before);
    if(await button('Next site').count())await button('Next site').click();
    await dialog.locator('.gm-offer .btn[title^="Build "]').click();
    assert.equal(await count(),before+1);
    assert.match(await dialog.locator('.gm-notice').innerText(),/built/);
    await shot('built');
    await dialog.locator('.gm-tools button').nth(1).click();
    await button('Place by hand').click();
    assert.equal(await dialog.count(),0);
    await shot('place');
    assert.deepEqual(errors,[]);
    console.log('Compared sites, changed viewing preferences, placed a fountain, updated the lemonade stand and changed the visitor limit through the desktop controls.');
  }
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
