// CHROMIUM_PATH=/usr/bin/chromium node tools/queues-check.mjs HTML OUT PARK
import { launch,harness } from './release-browser.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,load,btn,press,shot,out,finish}=await harness({browser,width:1366,height:800});
  const live=page.locator('.lp'),desk=page.locator('.guest-manager'),panel=desk.locator('.gq-queues');
  const sample=()=>page.evaluate(()=>{
    const s=window.menagerie.sim.state;
    const sum=f=>s.guests.reduce((n,g)=>n+(f(g)?g.members.length*(g.visit?.parties??1):0),0);
    return {tick:s.tick,waiting:sum(g=>g.journey?.car===-1),aboard:sum(g=>g.journey?.car>=0),
      service:sum(g=>(g.state==='use'||g.state==='rest')&&g.visit?.line),
      journeys:s.guests.map(g=>[g.id,g.journey,g.x,g.y]),lines:s.transport};
  });
  try{
    await load(process.argv[4],true);
    const before=await sample();
    await btn('Park office',live).click();
    const queues=btn('Guest queues',desk);
    assert.equal(Number((await queues.locator('strong').innerText()).replaceAll(',','')),before.waiting+before.service);
    await queues.click();await panel.waitFor();
    const first=panel.locator('.gq-columns h3').first();
    assert((await first.innerText()).includes(before.waiting.toLocaleString('en-US')));
    await shot('Queues');
    await page.setViewportSize({width:390,height:770});
    const [width,scroll]=await panel.evaluate(e=>[e.clientWidth,e.scrollWidth]);
    assert(scroll<=width+2);
    await shot('Queues-small');
    await page.setViewportSize({width:1366,height:800});
    const more=btn('More departures',panel);
    const offered=await more.count();
    if(offered){
      await more.first().click();
      await btn('Cancel',panel).click();
      assert.deepEqual(await sample(),before);
      await more.first().click();
      await shot('Queue-offer');
      await btn('Start frequent service',panel).click();
      const changed=await sample();
      assert.equal(changed.tick,before.tick);
      assert(changed.lines.some((l,i)=>l.frequency==='frequent'&&before.lines[i].frequency!=='frequent'));
      await btn('Undo timetable',panel).click();
      assert.deepEqual(await sample(),before);
    }
    await btn('All facilities',panel).click();
    await desk.locator('.gm-facilities').waitFor();
    await queues.click();await panel.waitFor();
    await btn('Guest mood',panel).click();await desk.locator('.mc-panel').waitFor();
    await press('Escape');await live.waitFor();
    assert.deepEqual(await sample(),before);
    const {tick,waiting,aboard,service}=before,summary={tick,waiting,aboard,service,offered};
    writeFileSync(join(out,'queues.json'),JSON.stringify(summary,null,2));console.log(summary);
    await finish();
  }catch(e){await shot('Queues-issue');throw e;}
}finally{await browser.close();}
