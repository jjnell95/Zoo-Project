// Open a busy park through the file chooser. Read the live numbers
// independently of the report and follow one need to its service map.
// CHROMIUM_PATH=/usr/bin/chromium node tools/comfort-check.mjs HTML OUT PARK
import { launch,harness } from './release-browser.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const browser=await launch();
try{
  const {page,btn,label,load,press,shot,out,finish}=await harness({browser,width:1366,height:768});
  const map=page.locator('.lp'),desk=page.locator('.guest-manager');
  try{
    await load(process.argv[4],true);
    await btn('Park office',map).click();
    const summary=await page.evaluate(()=>{
      const guests=window.menagerie.sim.state.guests;
      const sum=fn=>guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1)*fn(g),0);
      return {tick:window.menagerie.sim.state.tick,n:sum(()=>1),mood:Math.round(sum(g=>g.mood)/sum(()=>1)),
        happy:sum(g=>g.mood>=70),angry:sum(g=>g.mood<40),mixed:sum(g=>g.mood>=40&&g.mood<70),
        leaving:sum(g=>(g.state==='leave'||!!g.visit?.headingOut)&&g.mood<40),
        delayed:sum(g=>g.mood<40&&g.thirst<14&&g.journey?.car===-1&&window.menagerie.sim.state.tick-g.journey.since>=60),
        water:sum(g=>g.mood<40&&g.thirst<14),waiting:sum(g=>g.journey?.car===-1)};
    });
    console.log(summary);
    await btn('Guest mood breakdown',desk).click();
    const panel=desk.locator('.mc-panel');
    const figures=await panel.locator('.mc-summary b').allTextContents();
    const count=s=>Number(s.replace(/\D/g,''));
    assert.deepEqual(figures.map(count),[summary.happy,summary.mixed,summary.angry]);
    assert.ok((await btn('Guest mood breakdown',desk).innerText()).includes(summary.mood+'/100'));
    if(summary.angry)assert.equal(await label('Guests to include').inputValue(),'angry');
    await shot('Mood');
    await label('Guest feedback period').selectOption('cost');
    await panel.locator('summary').click();
    await shot('Exit-surveys');
    await panel.locator('summary').click();
    await label('Guest feedback period').selectOption('now');
    if(summary.water){
      const water=btn('Very thirsty',desk);
      assert.equal(count(await water.locator('strong').innerText()),summary.water);
      await water.click();
      if(summary.delayed>0&&summary.delayed*4>=summary.water){
        assert.match(await panel.locator('.mc-info p').innerText(),/waited at least/);
        await btn('Check waits',desk).click();
        await desk.locator('.gq-queues').waitFor();
        await btn('Guest mood',desk).click();
        assert.equal(await label('Guests to include').inputValue(),'angry');
        assert.equal(await water.getAttribute('aria-pressed'),'true');
      }
      await btn('Drinks map',desk).click();
      await desk.locator('.gm-layers').waitFor();
      assert.match(await desk.locator('.gm-layers button[aria-pressed=true]').innerText(),/Drinks/);
      await shot('Water');
      await btn('Guest mood breakdown',desk).click();
    }
    await label('Guests to include').selectOption('out');
    await page.setViewportSize({width:440,height:740});
    await shot('Mood-phone');
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    await page.setViewportSize({width:1366,height:768});
    await press('Escape');
    await map.waitFor();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.tick),summary.tick);
    writeFileSync(join(out,'survey.json'),JSON.stringify(summary,null,2));
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-450));await shot('Comfort-issue');throw e;}
}finally{await browser.close();}
