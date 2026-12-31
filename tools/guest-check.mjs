// Test the guest list, service coverage preview, facilities and admissions in an offline desktop game.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
const batch=process.argv.includes('--batch'),clean=process.argv.includes('--clean'),trails=process.argv.includes('--trails');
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
      const s=${batch||trails}?loadSim(await openStore().unpack(readFileSync('src/content/tidewater.zoo.txt','utf8'))):createSim(creativeZoo());
      if(${batch}){
        for(const b of [...s.state.buildings])if(BUILDINGS[b.def].role==='restroom')s.apply({type:'removeBuilding',id:b.id});
      }else if(!${trails})for(let i=0;i<980;i++)s.step();
      if(${clean}){
        for(const p of [...s.state.staff])if(p.role==='groundskeeper')s.apply({type:'fire',id:p.id});
        s.apply({type:'hire',role:'groundskeeper',...s.state.entrance});
        const bins=s.state.buildings.filter(b=>b.def==='bin');
        bins[0].litterLoad=100;
        const w=s.state.world;
        w.litter[bins[0].y*w.w+bins[0].x]=255;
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
  if(trails){
    const read=()=>page.evaluate(()=>window.menagerie.sim.state.trails?.[0]);
    const mode=name=>dialog.getByRole('button',{name,exact:true});
    const select=(label,value)=>dialog.getByLabel(label,{exact:true}).selectOption(value);
    const stops=()=>dialog.locator('.gt-stop').evaluateAll(es=>es.map(e=>Number(e.dataset.stop)));
    await mode('Trails').click();
    await shot('welcome');
    await select('Trail theme','water');
    await select('Suggested stop count','4');
    await mode('Suggest').click();
    const first=await stops();
    assert.equal(first.length,4);
    await mode('Reverse').click();
    assert.deepEqual(await stops(),[...first].reverse());
    await mode('Move stop 4 earlier').click();
    assert.equal((await stops())[2],first[0]);
    await mode('Remove stop 1').click();
    await select('Add exhibit',String(first[3]));
    assert.equal((await stops())[3],first[3]);
    if(await mode('Shorten route').count()===0)await dialog.locator('.gt-edit-actions .btn').first().click();
    await dialog.getByLabel('Trail name').fill('From kelp to coral');
    await mode('lagoon trail color').click();
    await select('Offer at entrance','featured');
    await select('Path markers','fin');
    await dialog.locator('.gt-needs button').nth(2).click();
    await shot('restrooms');
    const routeBefore=await stops();
    await mode('Plan facilities').click();
    await shot('sites');
    await dialog.locator('.gp-panel .btn-main').click();
    assert.ok((await dialog.locator('.gt-needs button').nth(2).innerText()).includes('All'));
    assert.deepEqual(await stops(),routeBefore);
    await dialog.locator('.gt-needs button').nth(2).click();
    const order=await stops();
    await shot('edit');
    // Click a numbered dot, then the same enclosure after the dot is gone.
    const canvas=dialog.locator('.gt-plan canvas');
    const point=await canvas.evaluate(c=>{
      const w=c.width,h=c.height,data=c.getContext('2d').getImageData(0,0,w,h).data;
      for(let j=0;j<h-33;j++)for(let i=0;i<w-32;i++){
        const lagoon=(x,y)=>{
          const a=4*(x+w*y);
          return data[a]===20&&data[a+1]===123&&data[a+2]===147;
        };
        if(!lagoon(i,j+10)||!lagoon(i+19,j+10)||!lagoon(i+10,j)||!lagoon(i+10,j+19))continue;
        const b=c.getBoundingClientRect();
        return {x:(i+10)*b.width/w,y:(j+10)*b.height/h};
      }
    });
    assert.ok(point);
    await canvas.click({position:point});assert.equal((await stops()).length,3);
    await canvas.click({position:point});assert.equal((await stops()).length,4);
    const published=await stops();
    assert.deepEqual([...published].sort(),[...order].sort());
    await mode('Save trail').click();
    const current=await read();
    assert.equal(current.name,'From kelp to coral');
    assert.equal(current.markers,'fin');
    assert.equal(current.offer,'featured');
    assert.deepEqual(current.stops,published);
    await mode('Pause').click();
    assert.equal((await read()).offer,'pause');
    await shot('pause');
    await mode('Resume').click();
    assert.equal((await read()).offer,'featured');
    await page.keyboard.press('Escape');
    const tally=await page.evaluate(()=>{
      const s=window.menagerie.sim;
      for(let i=0;i<560;i++)s.step();
      return s.state.trails[0].current;
    });
    console.log('Trail guests',tally);
    assert.ok(tally?.joined>0);
    if(!await button('Manage guests').first().isVisible())await page.keyboard.press('Shift+g');
    await button('Manage guests').first().click();
    await mode('Trails').click();
    await shot('report');
    await mode('Last month').click();await mode('This month').click();
    await mode('Follow').click();
    await page.locator('.gt-punch button').first().waitFor();
    await page.waitForFunction(()=>!!window.menagerie.view.scene().getObjectByName('Trail inlays'));
    await shot('card');
    assert.equal(await page.locator('.gt-punch button').count(),4);
    await page.locator('.gt-card .btn').click();
    await mode('Edit trail').click();
    await mode('Retire trail').click();
    await mode('Retire').click();
    assert.equal(await read(),undefined);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!window.menagerie.view.scene().getObjectByName('Trail inlays'));
    assert.deepEqual(errors,[]);
    console.log('Prepared an aquarium walk, changed its order, checked restrooms, saved, paused and followed a family through to the passport.');
  }else if(clean){
    const count=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.filter(b=>b.def==='bin').length);
    const staff=()=>page.evaluate(()=>window.menagerie.sim.state.staff.filter(p=>p.role==='groundskeeper'));
    const before=await count();
    await button('Cleanliness').click();
    await dialog.locator('.cl-board').waitFor();
    await shot('clean');
    await button('Send to clean both').click();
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
    const cleared=await page.evaluate(()=>{
      const s=window.menagerie.sim,w=s.state.world;
      const bin=s.state.buildings.find(b=>b.def==='bin'),tile=bin.y*w.w+bin.x;
      for(let i=0;i<650;i++){
        s.step();
        if(!w.litter[tile]&&!bin.litterLoad)return true;
      }
      return false;
    });
    assert.ok(cleared,'The worker must sweep the wrappers and empty the can');
    assert.deepEqual(errors,[]);
    console.log('Cleared a full can and litter, hired a worker, edited six trash can sites, saved and ended a patrol and undid the order.');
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
    await button('Compare sides').click();
    const months=room.locator('.vs-months button'),sides=room.locator('.vs-table tbody tr');
    assert.equal(await sides.count(),4);
    const record=last=>page.evaluate(({chosen,last})=>{
      const e=window.menagerie.sim.state.exhibits.find(q=>q.name===chosen);
      const data=last?e.watchingLast:e.watching;
      return {saw:data.saw,arrived:last?e.viewersLast:e.viewers,packed:data.packed,plan:e.viewPlan};
    },{chosen,last});
    for(const last of [false,true]){
      const tab=months.nth(Number(last)),{saw,arrived,packed}=await record(last);
      await tab.click();
      assert.equal(await tab.getAttribute('aria-pressed'),'true');
      const copy=await tab.innerText();
      const nice=n=>n.toLocaleString('en-US');
      assert.ok(copy.includes(nice(saw)+' of ')&&copy.includes(nice(packed)+' of '+nice(arrived)));
      await shot(last?'previous':'sides');
    }
    const first=sides.locator('button:enabled').first(),where=await first.innerText();
    await first.click();
    assert.equal((await record(true)).plan.side,['North','East','South','West'].indexOf(where));
    await button('Use any side').click();
    assert.equal((await record(true)).plan,undefined);
    await button('Back to map').click();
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
    await page.getByLabel('Sort exhibits').selectOption('last');
    await sides.first().waitFor();
    await shot('review');
    const prefer=room.getByRole('button',{name:/^Prefer (North|East|South|West)$/});
    // Two sides can tie for the best. Then there is nothing to prefer, and the note says so.
    if(await prefer.count()){
      const aim=await prefer.innerText();
      await prefer.click();
      const choiceName=aim.replace('Prefer ','Favor ');
      assert.equal(await button(choiceName).getAttribute('aria-pressed'),'true');
    }else assert.match(await room.locator('.vs-note').innerText(),/similar/);
    await shot('preferred');
    await page.getByLabel('Sort exhibits').selectOption('packed');
    assert.equal(await months.first().getAttribute('aria-pressed'),'true');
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
