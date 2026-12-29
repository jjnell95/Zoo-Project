// CHROMIUM_PATH=/usr/bin/chromium node tools/routes-check.mjs HTML OUT PARK
// Compare UI actions with file state. All interaction uses the game's controls.
import { launch,harness } from './release-browser.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const browser=await launch();
try {
  const {page,btn,label,load,press,shot,out,finish}=await harness({browser,width:1366,height:768});
  const map=page.locator('.lp'),desk=page.locator('.guest-manager'),panel=desk.locator('.gr-routes');
  try{
    await load(process.argv[4],true);
    const data=await page.evaluate(()=>{
      const st=window.menagerie.sim.state, occupied=new Set(st.animals.map(a=>a.exhibit));
      const rows=st.exhibits.filter(e=>occupied.has(e.id));
      const hit=rows.filter(e=>e.watching?.saw||e.watchingLast?.saw);
      return {tick:st.tick,occupied:rows.length,seen:hit.length,last:rows.filter(e=>e.watchingLast?.saw).length,offer:st.explorerMaps??'off'};
    });
    console.log(data);
    const check=async name=>{
      const result=await page.locator(name).evaluate(e=>[e.clientWidth,e.scrollWidth]);
      assert.ok(result[1]<=result[0]+3,name+' overflow '+result.join(' '));
    };
    await btn('Guests',map).click();
    await shot('Live-guests');
    await btn('Guest mood',map).click();
    await desk.locator('.mc-panel').waitFor();
    await press('Escape');
    await btn('Sightings',map).click();
    await shot('Live-sightings');
    const visible=data.seen+' / '+data.occupied;
    assert.ok((await btn('Sightings',map).innerText()).includes(visible));
    await btn('Guest routes',map).click();
    await panel.waitFor();
    assert.equal(await label('Exhibit on route').inputValue(),await label('Follow an exhibit').inputValue());
    assert.ok((await panel.locator('.gr-summary').innerText()).includes(visible));
    await label('Sighting period').selectOption('2');
    assert.ok((await panel.locator('.gr-summary').innerText()).includes(data.last+' / '+data.occupied));
    await label('Sighting period').selectOption('0');
    await label('Filter guest routes').selectOption('1');
    if(data.occupied>data.seen){
      assert.equal(await label('Exhibit on route').locator('option').count(),data.occupied-data.seen);
      if(data.occupied-data.seen>1)await btn('Next exhibit on map',desk).click();
    }else await label('Filter guest routes').selectOption('0');
    await btn('Many · 68%',desk).click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.explorerMaps),'many');
    await shot('Guest-routes');
    await check('.gr-routes');
    await page.setViewportSize({width:414,height:760});
    await shot('Guest-routes-phone');
    await check('.gr-routes');
    await page.setViewportSize({width:1366,height:768});
    const choice=await label('Exhibit on route').inputValue();
    await btn('Viewing sides',desk).click();
    await label('Viewing policy').waitFor();
    await shot('Guest-route-detail');
    await press('Escape');
    await btn('Park office',map).click();
    await btn('Guest routes',desk).click();
    await panel.waitFor();
    await btn('Some · 28%',panel).click();
    await btn('Off',panel).click();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.explorerMaps),undefined);
    if(await btn('Start trail here',panel).count()){
      await btn('Start trail here',panel).click();
      await page.locator('.gt-trails').waitFor();
      await shot('Guest-route-trail');
    }
    await press('Escape');
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.tick),data.tick);
    writeFileSync(join(out,'routes.json'),JSON.stringify({...data,choice},null,2));
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-450));await shot('Routes-issue');throw e;}
}finally{await browser.close();}
