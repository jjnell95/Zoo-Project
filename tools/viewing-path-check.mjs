// CHROMIUM_PATH=/usr/bin/chromium node tools/viewing-path-check.mjs HTML OUT
import { harness, launch } from './release-browser.mjs';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';

// Flat ground and three unconnected exhibits guarantee the test includes
// a real purchase even if the layouts of the included parks change.
const fixture=await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
  resolveDir:process.cwd(),loader:'ts',contents:`
    import { field, herd, yard } from './test/fixture-people.ts';
    import { saveSim } from './src/sim/sim.ts';
    const s=field();
    for(const [x,y,kind] of [[11,29,'zebra'],[32,22,'giraffe'],[26,37,'capybara']]){
      yard(s,x,y,8,7,'glass_wall');
      herd(s,kind,x+4,y+4,2);
    }
    export const game=saveSim(s);
  `
}});
const {game}=await import('data:text/javascript;base64,'+Buffer.from(fixture.outputFiles[0].contents).toString('base64'));
const data='MM1.'+deflateRawSync(game).toString('base64');

const browser=await launch();
try{
  const {page,btn,shot,finish,frame,press,label}=await harness({browser,width:1080,height:720,density:.75});
  const panel=page.locator('.viewing-path'),tour=page.locator('.gw-tour');
  const state=()=>page.evaluate(()=>{
    const {tick,money,world,props,trails}=window.menagerie.sim.state;
    return {tick,money,paths:world.path.filter(Boolean).length,plants:props.length,trails:trails?.length??0};
  });
  const fit=async locator=>{
    const [client,scroll]=await locator.evaluate(el=>[el.clientWidth,el.scrollWidth]);
    assert(scroll<=client+2,'Overflow '+client+' / '+scroll);
  };
  try{
    await btn('Load game').click();
    await btn('Open a zoo code').click();
    await label('Zoo code').fill(data);
    await btn('Open this code').click();
    await page.locator('.bar').waitFor();
    console.log('Opened the test zoo');
    if(await page.evaluate(()=>window.menagerie.speed()))await press('Space');
    await page.waitForFunction(()=>window.menagerie.speed()===0);
    await page.locator('.bar .cell-exhibits').click();
    await page.locator('.list-body .row-wide').first().click();
    await page.getByRole('tab',{name:'Guests',exact:true}).click();
    await btn('Viewing path').first().click();
    const before=await state();
    await btn('Add nearby',panel).click();
    await btn('Double width',panel).click();
    await label('Path border').selectOption('flowers');
    await panel.getByRole('checkbox',{name:/Return loop/}).check();
    assert.equal(await panel.locator('.vp-list>div').count(),3);
    console.log(before,await panel.innerText());
    await fit(panel.locator('.modal-body'));
    await shot('Viewing-path');
    await page.setViewportSize({width:390,height:800});
    await fit(panel.locator('.modal-body'));
    await shot('Viewing-path-phone');
    await page.setViewportSize({width:1080,height:720});
    await btn('Walk as guest',panel).click();
    await tour.waitFor();await frame(1);await shot('First-view');
    await btn('Next stop',tour).click();
    await frame(1);await shot('Next-view');
    await btn('Child height',tour).click();
    await page.setViewportSize({width:390,height:800});
    await frame(1);await fit(tour);await shot('Guest-phone');
    await page.setViewportSize({width:1080,height:720});
    await btn('Back',tour).click();
    assert.deepEqual(await state(),before);
    await btn('Build & plan trail',panel).click();
    await btn('Save trail').waitFor();
    await shot('Planned-trail');
    const after=await state();
    assert(after.paths>before.paths&&before.plants===after.plants&&after.money<before.money);
    await btn('Save trail').click();
    await btn('Edit trail').waitFor();
    assert.equal((await state()).trails,before.trails+1);
    await btn('Walk as guest').click();
    await tour.waitFor();await frame(2);await press('Escape');
    await btn('Edit trail').waitFor();
    console.log('Added path and saved trail',await state());
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-700));await shot('Viewing-issue');throw e;}
}finally{await browser.close();}
