import test from 'node:test';
import assert from 'node:assert/strict';
import type { Sim } from '../src/core/types.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { viewSpotInfo } from '../src/sim/paths.ts';
import { picnicSites, picnicReport, picnicOrder } from '../src/sim/picnic.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { build, field, pave, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

const report=(s:Sim)=>picnicReport(s,visitorReport(s));
function street(){
  const s=field(),{x,y}=s.state.entrance;
  pave(s,x-1,y-45,3,46);
  const stand=build(s,'snack_kiosk',x+2,y-4,1);
  return {s,x,y,stand};
}
test('picnic gaps ignore benches, isolated seats and closed doors and stop at ten steps',()=>{
  const {s,x,y,stand}=street();
  build(s,'bench',x,y-4);
  build(s,'picnic_table',x-2,y-5,3).open=false;
  pave(s,x+5,y-4,1,2);
  build(s,'picnic_table',x+6,y-4,1);
  build(s,'picnic_table',x+2,y-15,1);
  let p=report(s);
  assert.deepEqual(p.gaps.map(q=>q.steps),[11]);
  assert.equal(p.tables.length,1);
  const table=build(s,'picnic_table',x-2,y-12,3);
  p=report(s);
  assert.equal(p.counters[0].steps,10);
  assert.equal(p.gaps.length,0);
  for(let i=0;i<2;i++){
    const g=spawnGroup(s)!;
    Object.assign(g,{state:'walk',goal:{type:'building',id:table.id,tile:p.tables[1].service.door}});
    assert.equal(report(s).busy.length,i);
  }
  stand.open=false;
  assert.equal(report(s).counters.length,0);
});

test('one table can fill two gaps, keep an exhibit view clear and seat a real guest after reload',()=>{
  const {s,x,y,stand}=street();
  const e=yard(s,x-9,y-12,6,7,'glass_wall');
  const before=viewSpotInfo(s,e.id);
  assert(before.length);
  build(s,'snack_kiosk',x+2,y-10,1);
  const far=build(s,'snack_kiosk',x+2,y-39,1);
  const p=report(s),save=saveSim(s);
  const sites=picnicSites(s,p,8),one=picnicOrder(s,p,sites.slice(0,1));
  assert.equal(sites.length,2);
  assert.equal(one.gain.length,2);
  assert.equal(saveSim(s),save);
  assert.equal(picnicOrder(s,p,picnicSites(s,p,1,far.id)).gain.length,1);
  const out=ok(s,one.cmd);
  assert.deepEqual(viewSpotInfo(s,e.id),before);
  assert.equal(report(s).gaps.length,1);
  const next=loadSim(saveSim(s));
  assert.equal(report(next).gaps.length,1);
  assert(s.undo().ok);
  assert.equal(report(s).gaps.length,3);
  const g=spawnGroup(next)!,tile=(y-4)*s.state.world.w+x+1;
  Object.assign(g,{state:'use',x:x+1.5,y:y-3.5,until:0,goal:{type:'building',id:stand.id,tile},path:[],
    hunger:10,thirst:82,bladder:78,energy:74});
  g.visit!.at=tile;
  next.step();
  assert.equal(g.goal.id,out.created![0]);
  for(let i=0;i<52&&g.state!=='rest';i++)next.step();
  assert.equal(g.state,'rest');
  assert.equal(g.visit!.meal,false);
  assert.equal(g.thoughtTone,1);
});

