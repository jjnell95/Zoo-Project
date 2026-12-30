// CHROMIUM_PATH=/usr/bin/chromium node tools/exit-check.mjs HTML OUT PARK
// Use a running park with two months of survey data and thirsty departures.
import {launch,harness} from './release-browser.mjs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,btn,label,load,press,shot,finish}=await harness({browser,width:1366,height:768});
  const desk=page.locator('.guest-manager'),panel=desk.locator('.mc-panel'),survey=panel.locator('.mc-survey');
  const period=label('Exit month'),cause=label('Setbacks before leaving');
  const center=()=>survey.evaluate(el=>el.scrollIntoView({block:'center'}));
  try{
    await load(process.argv[4],true);
    await btn('Park office',page.locator('.lp')).click();
    await btn('Guest mood breakdown',desk).click();
    await panel.locator('summary').click();
    await center();
    for(const k of ['now','last']){
      const rows=await page.evaluate(k=>window.menagerie.sim.state.guestSurvey[k==='now'?'month':'last'].issues,k);
      const [key,n,angry,pts]=rows.find(r=>r[0]==='thirst');
      await period.selectOption(k);
      await cause.selectOption(key);
      assert.equal(await cause.locator('option').count(),rows.length);
      const [who,lost]=await survey.locator('strong').allTextContents();
      assert.deepEqual(who.match(/[0-9,]+/g).map(s=>Number(s.replaceAll(',',''))),[angry,n]);
      assert.equal(lost,(pts/n).toFixed(1));
      await shot('Departures-'+k);
    }
    await btn('Drinks map',survey).click();
    await desk.locator('.gm-layers').waitFor();
    assert.match(await desk.locator('.gm-layers button[aria-pressed=true]').innerText(),/Drinks/);
    await btn('Guest mood breakdown',desk).click();
    assert.ok(await cause.isVisible());
    assert.equal(await period.inputValue(),'last');
    assert.equal(await cause.inputValue(),'thirst');
    await page.setViewportSize({width:390,height:768});
    await center();
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    await shot('Departures-small');
    await press('Escape');
    await page.locator('.lp').waitFor();
    await finish();
  }catch(e){await shot('Exit-trouble');throw e;}
}finally{await browser.close();}
