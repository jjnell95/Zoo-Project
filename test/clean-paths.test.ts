import assert from 'node:assert/strict';
import test from 'node:test';
import { idx, vEdge } from '../src/core/grid.ts';
import { BUILDINGS } from '../src/content/index.ts';
import { canFor, binRange } from '../src/sim/bin-reach.ts';
import { canOrder, cleanPaths } from '../src/sim/clean-paths.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { cleanupRun } from '../src/sim/staff.ts';
import { field, hire, build, pave, smallZoo, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

function promenade(){
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-18,1,19);
  pave(s,x-8,y-8,17,1);
  const t=idx(w,x,y-8);
  return {s,w,x,y,t};
}

test('a snack wrapper can reach a can round a corner, never across a fence or a gap',()=>{
  const {s,w,x,y,t}=promenade();
  const far=build(s,'bin',x-2,y-8),near=build(s,'bin',x+1,y-8);
  assert.equal(canFor(s,t),near);
  assert.equal(canFor(s,t+w.w*2),near);
  assert.equal(canFor(s,t+w.w*3),undefined);
  const edge=vEdge(w,x+1,y-8);
  ok(s,{type:'barrier',edges:[edge],barrier:'steel_mesh'});
  assert.equal(canFor(s,t),far);
  assert.ok(!binRange(s,t).has(t+1));
  assert.ok(s.undo().ok);
  assert.equal(canFor(s,t),near);
  near.litterLoad=100;
  assert.equal(canFor(s,t),far);
  ok(s,{type:'setOpen',building:far.id,open:false});
  assert.equal(canFor(s,t),'full');
  near.litterLoad=0;
  assert.equal(canFor(s,t),near);
  ok(s,{type:'path',tiles:[t],path:null});
  assert.equal(canFor(s,t+w.w),undefined);
});

test('the proposed walking coverage matches the built paths and the order undoes in full',()=>{
  const s=smallZoo(),r=visitorReport(s),before=saveSim(s),cash=s.state.money;
  const c=cleanPaths(s,r),first=c.suggest(3),draft=c.suggest(7,first);
  assert.equal(first.length,3);
  assert.deepEqual(draft.slice(0,3),first);
  assert.equal(draft.length,7);
  const gain=c.gain(draft);
  assert.ok(gain.extra.size>=20);
  assert.equal(saveSim(s),before);
  const result=ok(s,canOrder(s,draft));
  assert.equal(result.cost,7*BUILDINGS.bin.cost);
  assert.equal(s.state.money,cash-result.cost);
  const built=cleanPaths(s,visitorReport(s));
  assert.equal(built.cans.size,c.cans.size+7);
  assert.deepEqual(built.covered,new Set([...c.covered,...gain.extra]));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  assert.deepEqual(cleanPaths(s,visitorReport(s)).covered,built.covered);
});

test('a full or closed can needs attention, not another purchase covering the same paths',()=>{
  const {s,x,y,t}=promenade();
  const b=build(s,'bin',x,y-8);
  b.litterLoad=100;
  const c=cleanPaths(s,visitorReport(s));
  assert.deepEqual(c.full,[t]);
  assert.deepEqual(c.trouble,[t]);
  assert.ok(!c.covered.size&&c.installed.size>0);
  assert.ok(!c.suggest(8).includes(t));
  const order=canOrder(s,[t-5,t]);
  const before=saveSim(s);
  assert.equal(s.apply(order).ok,false);
  assert.equal(s.apply({...order,def:'bench'}).ok,false);
  assert.equal(saveSim(s),before);
});

test('manual dispatch walks to the requested can and resumes after load without changing a patrol assignment',()=>{
  const {s,x,y,t}=promenade();
  const e=yard(s,10,10,7,6,'steel_mesh');
  const can=build(s,'bin',x,y-8);
  can.litterLoad=100;
  const cmd={type:'cleanPath' as const,job:'empty' as const,tile:t};
  assert.match(s.preview(cmd).reason!,/Hire/);
  const p=hire(s,'groundskeeper');
  ok(s,{type:'assign',staff:p.id,exhibits:[e.id]});
  const before=saveSim(s);
  const preview=cleanupRun(s,t,'empty');
  if(typeof preview==='string')assert.fail(preview);
  assert.ok(preview.route.length>=8);
  assert.equal(preview.route.at(-1),t);
  assert.ok(s.preview(cmd).ok);
  assert.equal(saveSim(s),before);
  ok(s,cmd);
  assert.equal(p.task.type,'empty');
  assert.deepEqual(p.path,preview.route);
  assert.match(s.apply(cmd).reason!,/on the way/);
  assert.equal(can.litterLoad,100);
  for(let i=0;i<6;i++)s.step();
  const loaded=loadSim(saveSim(s)),person=loaded.d.byId.staff(p.id)!;
  for(let i=0;i<120;i++)loaded.step();
  assert.equal(loaded.d.byId.building(can.id)?.litterLoad,0);
  assert.deepEqual(person.assigned,[e.id]);
  assert.ok(person.done);
});

test('a sweep may start on light litter and never displaces a colleague or interrupts a job',()=>{
  const {s,w,t,x,y}=promenade();
  const p=hire(s,'groundskeeper',x-5,y-8),other=hire(s,'groundskeeper');
  other.task={type:'repair',id:12,tile:t};other.state='work';other.until=500;
  const call={type:'cleanPath' as const,tile:t,job:'sweep' as const};
  assert.match(s.preview(call).reason!,/clean/);
  w.litter[t]=10;w.litter[t+2]=60;
  ok(s,call);
  assert.equal(p.task.type,'sweep');
  assert.equal(other.task.type,'repair');
  assert.match(s.apply({...call,tile:t+2}).reason!,/busy/);
  assert.match(s.apply({...call,tile:t+1000}).reason!,/path/);
  assert.match(s.apply({...call,job:'empty'}).reason!,/can/);
  for(let i=0;i<65;i++)s.step();
  assert.equal(w.litter[t],0);
});
