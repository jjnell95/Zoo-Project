// After deck-fixture.ts. Play on the ordinary clock and issue commands
// only through visible controls. Repeat individual cases with trailing IDs.
import {launch,harness} from './release-browser.mjs';
import {controls} from './visit-controls.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser=await launch(), cases=process.argv.slice(4);
try{
  const h=await harness({browser,prefs:{quality:'low'},width:1366,height:768});
  const {page,out,load,press,frame,shot,finish,btn,ready}=h;
  const {play,download,site}=controls(h);
  const session=()=>page.evaluate(()=>{
    const t=window.menagerie.sim.state,b=t.buildings.find(b=>b.def==='encounter'),f=b.feeding,d=f?.deck;
    const guide=t.staff.find(p=>p.id===f?.guide),a=t.animals.find(a=>a.id===f?.animal);
    return {tick:t.tick,food:t.exhibits[0].food,tile:f?.tile,width:t.world.w,
      mode:d?.phase,offers:d?.total,refused:d?.refused,canceled:d?.canceled,result:d?.last,queue:d?.queue,
      animal:f?.animal,guide:f?.guide,guideJob:guide?.task.type,position:guide?[guide.x,guide.y]:null,
      actor:a?.plan,browsing:t.animals.filter(a=>a.plan==='handfeed').length,
      consumed:t.animals.map(a=>a.browsedAt??null),used:b.used,fee:b.price,income:b.income,
      visitors:t.guests.filter(g=>g.visit?.feeding).map(g=>g.id),sessions:f?.sessions,until:f?.until};
  });
  const select=async()=>{
    await site(28.25,44.43,.4);
    await page.locator('.deck-card').waitFor({timeout:22000});
  };
  const checkRelease=end=>{
    assert.deepEqual([end.guide,end.animal,end.queue.length,end.until,end.visitors.length,end.browsing,end.income],[0,0,0,0,0,0,0]);
  };
  const checkOffer=start=>{
    assert.equal(start.mode,'offering');assert(start.guide>0&&start.animal>0);
    assert.equal(start.guideJob,'talk');assert.equal(start.actor,'handfeed');
    assert.deepEqual([start.queue.length,new Set(start.queue).size,start.offers,start.income],[2,2,0,0]);
  };
  const finishDay=()=>play(()=>window.menagerie.sim.state.tick>=214,null,3);
  // The normal daily spoilage precedes feeding. These fixtures have no
  // keeper and no regular meals in the time covered by the session.
  const checkFood=(start,end)=>{
    let meals=start.food;
    for(let tick=start.tick+1;tick<=end.tick;tick++){
      if(tick%20===7)meals=meals<.05?0:meals*.985;
      if(end.consumed.includes(tick))meals-=.2;
    }
    assert(Math.abs(meals-end.food)<.00001,'Stock, including daily spoilage: '+meals+' vs '+end.food);
  };
  let file;
  for(const run of cases.length?cases:['talk','cancel','access','absent','unavailable','ration']){
    console.log('Begin',run);
    try{
      if(await page.locator('.bar').isVisible()){await page.reload();await ready();}
      const interrupted=run==='cancel'||run==='access';
      await load(interrupted?(file??join(out,'browse126.zoo.txt')):join(out,run+'.zoo.txt'));
      const initial=await session();
      let active,end;
      if(run==='talk'){
        await select();
        await btn('Giraffe browse deck').click();
        await frame(2);
        const wait=await session();
        assert.equal(wait.mode,'waiting');
        await press('Escape');
        await play(()=>window.menagerie.sim.state.buildings.find(b=>b.def==='encounter')?.feeding?.deck?.phase==='offering');
        active=await session();
        checkOffer(active);
        console.log('At rail',active.tick,active.animal,active.guide,active.queue);
        file=await download('offer-clock');
        await select();
        await btn('Cancel session').scrollIntoViewIfNeeded();
        await shot('At-rail');
        await press('Escape');
        await finishDay();end=await session();checkRelease(end);
        assert.equal(end.result,'shared');
        assert.equal(end.sessions,1);assert.equal(end.offers,1);
        assert.equal(end.consumed.filter(Boolean).length,1);
        checkFood(active,end);
        assert(end.used>0);
      }else if(interrupted){
        checkOffer(initial);
        if(run==='cancel'){
          await select();await btn('Cancel session').click();
          assert.equal((await session()).result,'canceled');
        } else {
          await press('x');await page.locator('.it-clear[data-key="clear:paths"]').click();
          await site(initial.tile%initial.width+.5,Math.floor(initial.tile/initial.width)+.5);
          assert.equal(await page.evaluate(t=>window.menagerie.sim.state.world.path[t],initial.tile),0);
        }
        await press('Escape');
        await finishDay();
        end=await session();checkRelease(end);
        assert.equal(end.result,run==='cancel'?'canceled':'access');
        assert.deepEqual([end.offers,end.sessions,end.canceled,end.used],[0,0,1,0]);
        checkFood(initial,end);
      }else{
        await play(()=>window.menagerie.sim.state.tick>=120,null,3);
        active=await session();
        assert.equal(active.result,{absent:'staff',unavailable:'declined',ration:'ration'}[run]);
        if(run==='absent')checkRelease(active);
        else {assert.equal(active.mode,'talk');assert(active.guide>0&&!active.animal);}
        await select();
        await page.locator('.deck-card').scrollIntoViewIfNeeded();
        await shot('Deck-'+run);await press('Escape');
        await finishDay();
        end=await session();checkRelease(end);
        assert(!end.offers&&!end.consumed.some(Boolean));
        if(run==='absent')assert(!end.used&&!end.sessions);
        else assert.equal(end.refused,1);
      }
      console.log('Finished',run,end.tick,end.result,end.used,end.offers,end.income);
      writeFileSync(join(out,'controls-'+run+'.json'),JSON.stringify({initial,active,end},null,2));
    }catch(e){console.log(await session().catch(()=>null));await shot('Deck-trouble');throw e;}
  }
  await finish();
}finally{await browser.close();}
