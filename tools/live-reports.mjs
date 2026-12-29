// CHROMIUM_PATH=/usr/bin/chromium node tools/live-reports.mjs HTML OUT PARK [map]
// Choose a different exhibit, set a target and manage staff on the live map
// without preparing the 3D park. Only an explicit inspection returns to 3D.
import {launch,harness} from './release-browser.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser=await launch();
try{
  const {page,btn,label,frame,load,press,shot,out,finish}=await harness({browser,width:1366,height:768,prefs:{quality:'low'}});
  const logs=[],map=page.locator('.lp'),office=page.locator('.modal.guest-manager'),care=page.locator('.modal.care-rounds');
  const where=async phase=>{
    const details=await page.evaluate(()=>{
      const g=window.menagerie;
      return {tick:g.sim.state.tick,speed:g.speed(),frames:window.drawnPark,limit:g.sim.state.growth?.target,
        dialogs:[...document.querySelectorAll('.veil .modal')].map(o=>o.querySelector('h2')?.textContent),
        layer:document.querySelector('.lp-layers [aria-pressed=true]')?.getAttribute('aria-label'),
        following:document.querySelector('.lp-selection select')?.value,
        emergency:document.querySelector('.lp .lp-stop input')?.checked,
        watch:document.querySelector('.lp-news')?.innerText};
    });
    console.log(phase,details.speed,details.tick,details.layer,details.following,details.frames,details.dialogs.join(' / '));
    logs.push({phase,...details});
    return details;
  };
  try{
    await page.evaluate(()=>{
      const view=window.menagerie.view,gl=view.gl,compile=gl.compile.bind(gl),draw=view.frame.bind(view);
      window.drawnPark=0;
      gl.compile=(scene,...args)=>{if(scene===view.scene())window.drawnPark++;return compile(scene,...args)};
      view.frame=(...args)=>{const result=draw(...args);if(!args[3]&&view.scene())window.drawnPark++;return result;};
    });
    await load(process.argv[4],true);
    await btn('Maintenance',map).click();
    const follow=label('Follow an exhibit');
    const choice=await follow.evaluate(el=>[...el.options].find(o=>o.value!==el.value)?.value);
    assert(choice);await follow.selectOption(choice);
    await map.locator('.lp-stop').click();
    const current=await where('Follow');
    assert.equal(current.emergency,false);
    const check=async(phase,speed)=>{
      const state=await where(phase);
      assert.equal(state.speed,speed);
      assert.equal(state.following,choice);
      assert.equal(state.layer,'Maintenance');
      assert.equal(state.emergency,false);
      return state;
    };
    await btn('Park office',map).click();
    const target=current.limit===8400?8800:8400;
    await label('Guest target').fill(String(target));
    await btn(current.limit?'Update target':'Grow gradually',office).click();
    await btn('Live map',office).click();
    assert.equal((await check('Gate',0)).limit,target);
    assert((await map.locator('.lp-news').innerText()).replaceAll(',','').includes(String(target)));
    await shot('Gate-updated');
    await btn('Play at 3×',map).click();
    await page.waitForFunction(t=>window.menagerie.sim.state.tick>t+4,current.tick);
    await btn('Cleanliness',map).click();
    await office.locator('.cl-spot').waitFor();
    const report=await check('Cleanup',0);
    await frame(5);
    await press('Escape');
    const after=await check('Resume',3);
    assert.ok(after.tick>=report.tick);
    await btn('Pause',map).click();
    await btn('Park office',map).click();
    await btn('Care rounds',office).click();
    await btn('Path cleanup',care).click();
    await office.locator('.cl-spot').waitFor();
    await press('Escape');
    const back=await check('Back from reports',0);
    assert.equal(back.dialogs.length,1);
    await btn('Care rounds',map).click();
    await care.waitFor();
    assert.equal(await label('Choose an exhibit').inputValue(),choice);
    await label('Care task').selectOption({label:'Meal delivery'});
    await frame(3);
    await shot('Map-to-care');
    const before=await check('Selected keeper route',0);
    assert.equal(before.frames,0,'3D work under a management report');
    if(process.argv[5]!=='map'){
      await btn('View exhibit',care).click();
      await map.waitFor({state:'hidden'});
      await page.locator('.inspect').waitFor();
      await frame(2);
      const inspect=await where('Inspect in park');
      assert(inspect.frames>0);
      await page.locator('.back-b').click();
      await care.waitFor();
      await check('Return from 3D',0);
      assert.equal(await label('Choose an exhibit').inputValue(),choice);
      assert.equal(await label('Care task').locator('option:checked').innerText(),'Meal delivery');
      await press('Escape');await check('Back on map',0);
      await press('Escape');
      await page.locator('[data-coach="overlay"]').click();
      await shot('Map-choices');
      await btn('Live map',page.locator('.overs')).click();
      await map.waitFor();
      assert.equal((await where('Map from eye')).speed,0);
    }
    writeFileSync(join(out,'report-navigation.json'),JSON.stringify(logs,null,2));
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-400));await shot('Report-issue');throw e;}
}finally{await browser.close();}
