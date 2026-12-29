// Offline UI replay with a real export and re-import.
// CHROMIUM_PATH=/usr/bin/chromium node tools/staff-coverage-check.mjs HTML OUT PARK
import {launch,harness} from './release-browser.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,btn,load,press,label,shot,out,ready,finish}=await harness({browser,width:1366,height:768});
  const map=page.locator('.lp'),desk=page.locator('.guest-manager'),panel=desk.locator('.sc-desk');
  const enter=async()=>{
    await btn('Park office',map).click();
    await btn('Staff coverage',desk).click();
    await panel.waitFor();
  };
  function record(){
    return page.evaluate(()=>{
      const st=window.menagerie.sim.state;
      return {tick:st.tick,enabled:!!st.reliefPosts,records:st.workLog,assign:st.staff.map(p=>[p.id,p.assigned,p.patrol?.stops])};
    });
  }
  try{
    await load(process.argv[4],true);
    const before=await record();
    await enter();
    if(before.enabled)await btn('Turn off standby posts',desk).click();
    await btn('Turn on standby posts',desk).click();
    const after=await record();
    assert.ok(after.enabled);assert.deepEqual(after.assign,before.assign);
    await press('Escape');
    if(await map.locator('.lp-stop input').isChecked())await map.locator('.lp-stop').click();
    await btn('Play at 8×',map).click();
    await page.waitForFunction(t=>window.menagerie.sim.state.tick>=t+220,before.tick,{timeout:90000});
    await btn('Pause',map).click();
    const saved=await record();
    assert.ok(saved.records);
    await enter();
    await shot('Maintenance');
    await label('Work log period').selectOption('last');
    await shot('Work-log');
    await label('Work log period').selectOption('month');
    for(const [i,name] of ['groundskeeper','keeper','aquarist','vet'].entries()){
      await panel.locator('.sc-teams button').nth(i).click();
      const done=await panel.locator('tbody tr :nth-child(3)').allTextContents();
      const jobs=[['sweep','empty','repair'],['feed','clean','capture'],['feed','clean','filter','dive'],['heal','capture']][i];
      assert.deepEqual(done.map(x=>Number(x.replaceAll(',',''))),jobs.map(k=>saved.records.month[name]?.[k]?.done??0));
      if(i===1)await shot('Keepers');
      if(i===3)await shot('Vets');
    }
    await page.setViewportSize({width:390,height:745});
    await shot('Work-phone');
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+3));
    await page.setViewportSize({width:1366,height:768});
    await press('Escape');
    await btn('Save game',map).click();
    const download=page.waitForEvent('download');
    await btn('Download zoo').click();
    const copy=join(out,'active.zoo.txt');
    await (await download).saveAs(copy);
    await page.reload();await ready();
    await load(copy,true);
    assert.deepEqual(await record(),saved);
    writeFileSync(join(out,'work.json'),JSON.stringify({from:before.tick,to:saved.tick,log:saved.records},null,2));
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-450));await shot('Coverage-issue');throw e;}
}finally{await browser.close();}
