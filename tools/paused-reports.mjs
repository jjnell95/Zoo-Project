// CHROMIUM_PATH=/usr/bin/chromium node tools/paused-reports.mjs HTML OUT PARK
import { launch,harness } from './release-browser.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const browser=await launch();
try{
  const {page,btn,load,frame,press,shot,out,finish}=await harness({browser,width:1366,height:768});
  try{
    await load(process.argv[4]);await frame(3);
    await page.evaluate(()=>{
      const v=window.menagerie.view, draw=v.frame.bind(v);
      window.renders=0;
      v.frame=(...args)=>{
        const result=draw(...args);
        if(v.gl.info.render.calls)window.renders++;
        return result;
      };
    });
    const state=()=>page.evaluate(()=>{
      const game=window.menagerie,g=game.sim.state;
      return {tick:g.tick,edits:game.sim.edits,speed:game.speed(),draws:window.renders,plants:g.props.length};
    });
    const running=process.env.RUNNING==='1';
    if(running)await press('1');
    const log=[],before=await state();
    assert.equal(before.speed,running?1:0);
    const report=async (name,sel,run)=>{
      const panel=page.locator('.modal.'+sel);
      await panel.waitFor();
      const start=await state();
      assert.equal(start.speed,0);
      if(run)await run(panel);
      await frame(9);
      const end=await state();
      assert.equal(end.tick,start.tick);
      assert.equal(end.draws,start.draws,'3D draws while managing '+name);
      await press('Escape');await panel.waitFor({state:'detached'});
      await frame(2);
      if(running)await page.waitForFunction(tick=>window.menagerie.sim.state.tick>tick,start.tick);
      const resumed=await state();
      if(!running)assert.equal(resumed.tick,start.tick);
      assert.equal(resumed.speed,before.speed);
      assert(resumed.draws>end.draws);
      log.push({name,start,end,resumed});
    };
    await press('Shift+p');
    await report('Visitors','guest-manager',async p=>{
      await btn('Garden walk',p).click();
      const go=btn('Build walk',p);
      if(await go.count()&&await go.isEnabled()){
        await go.click();await btn('Undo walk',p).waitFor();
        assert((await state()).edits>before.edits);
      }
    });
    await shot('Back-in-park');
    await press('Shift+e');await btn('Care rounds').click();
    await report('Care','care-rounds');
    await press('Shift+a');await btn('Manage animals').click();
    await report('Animals','herd-manager');
    console.log(log);
    writeFileSync(join(out,'paused.json'),JSON.stringify(log,null,2));
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-360));await shot('Paused-issue');throw e;}
}finally{await browser.close();}
