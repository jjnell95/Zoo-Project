// Real clock, regular park UI, no simulation commands or frame overrides.
import {launch,harness} from './release-browser.mjs';
import {buildWalk} from './build-aviary.mjs';
import {controls} from './visit-controls.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const h=await harness({browser,width:1366,height:768,prefs:{quality:'low'}});
  const {page,shot,press,frame,out,finish,ready,load}=h;
  const {pan,site,play,download}=controls(h);
  const read=()=>page.evaluate(()=>{
    const s=window.menagerie.sim.state,e=s.exhibits[0],r=e.aviary,w=s.world;
    return {tick:s.tick,from:r.from,to:r.to,width:w.w,west:w.path[r.from-1],east:w.path[r.to+1],
      inside:s.guests.filter(g=>g.visit?.aviary).map(g=>[g.id,g.visit.aviary,g.visit.passage,g.visit.best,g.visit.at,g.x,g.y]),
      report:e.watching?.gallery,cash:s.money,animals:s.animals.map(a=>a.id)};
  });
  try{
    const resume=process.argv[4];
    if(!resume){
      console.log('Build the walk');
      await buildWalk(h,()=>pan(28,41,821,344));
      const empty=await read();
      assert(empty.east&&empty.west&&empty.inside.length===0);
      console.log('Admit visitors',empty.tick,empty.from,empty.to);
      await play(()=>window.menagerie.sim.state.guests.some(g=>g.visit?.aviary==='watch'&&g.visit.best>0));
    }else await load(join(out,resume+'.zoo.txt'));
    const start=await read(), guest=start.inside.find(v=>v[1]==='watch'&&v[3]>0);
    assert(guest);
    console.log('Watching',start.tick,start.inside);
    const exit=guest[2]>0?start.to+1:start.from-1, entry=guest[2]>0?start.from-1:start.to+1;
    const file=resume?join(out,resume+'.zoo.txt'):await download('in-flight');
    await shot('Walk-occupied');
    const x=exit%start.width+.5,y=Math.floor(exit/start.width)+.5;
    await pan(28,41,822,340);
    await press('x');
    await page.locator('.it-clear[data-key="clear:paths"]').click();
    await site(x,y);await frame();
    const missing=await read(),edge=guest[2]>0?'east':'west';
    assert(!missing[edge]);
    console.log('Closed',edge,missing.inside.length);
    await press('Control+z');assert.deepEqual(await read(),start);
    await press('Control+y');assert.deepEqual(await read(),missing);
    await press('Escape');
    await play(id=>{
      const t=window.menagerie.sim.state;
      const watched=t.guests.find(g=>g.id===id);
      return !watched?.visit?.aviary;
    },guest[0]);
    const landing=await page.evaluate(id=>window.menagerie.sim.state.guests.find(g=>g.id===id)?.visit?.at,guest[0]);
    const end=await read();
    console.log('Landing',landing,'expected',entry,'tick',end.tick);
    assert.equal(landing,entry);
    if(end.inside.length)await play(()=>!window.menagerie.sim.state.guests.some(g=>g.visit?.aviary));
    const cleared=await read();
    assert.equal(cleared.inside.length,0);assert.equal(cleared.report.entered,start.report.entered);
    await shot('Walk-drained');
    await press('Control+z');assert.equal((await read())[edge],start[edge]);
    await play(()=>window.menagerie.sim.state.guests.some(g=>g.visit?.aviary));
    const reopened=await read();
    assert(reopened.report.entered>cleared.report.entered);
    console.log('Resumed admissions',reopened.report.entered);
    await page.reload();await ready();await load(file);
    assert.deepEqual(await read(),start);
    await shot('Walk-reopened');
    console.log('File matched original occupancy');
    writeFileSync(join(out,'walk-controls.json'),JSON.stringify({start,missing,entry,exit,landing,cleared,reopened},null,2));
    await finish();
  }catch(e){await shot('Walk-trouble');throw e;}
}finally{await browser.close();}
