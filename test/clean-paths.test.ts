import assert from 'node:assert/strict';
import test from 'node:test';
import { idx, vEdge } from '../src/core/grid.ts';
import { BUILDINGS } from '../src/content/index.ts';
import { binAhead,canFor, binRange } from '../src/sim/bin-reach.ts';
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

test('visitors see an upcoming can on their own path without using it remotely or across a fence',()=>{
  const {s,w,x,y,t}=promenade(),can=build(s,'bin',x+8,y-8);
  const way=Array.from({length:8},(_,i)=>t+i+1);
  assert.equal(canFor(s,t),undefined);
  assert.ok(binAhead(s,t,way));
  assert.equal(can.litterLoad,0);
  assert.equal(binAhead(s,t,[way[6],way[7]]),false);
  can.open=false;assert.equal(binAhead(s,t,way),false);
  can.open=true;can.litterLoad=100;assert.equal(binAhead(s,t,way),false);
  can.litterLoad=0;
  ok(s,{type:'barrier',edges:[vEdge(w,x+3,y-8)],barrier:'steel_mesh'});
  assert.equal(binAhead(s,t,way),false);
});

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
  near.litterLoad=62;
  assert.equal(canFor(s,t),near);
  near.litterLoad=86;
  assert.equal(canFor(s,t),far,'use the emptier bin a step farther along');
  far.litterLoad=90;
  assert.equal(canFor(s,t),near,'neither has much room');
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

test('one wrapper is enough for an automatic sweep, even after the worker stops to rest',()=>{
  const {s,w,t,x,y}=promenade();
  const p=hire(s,'groundskeeper',x,y-8);
  p.until=s.state.tick+70;
  w.litter[t]=21;       // one guest
  w.litter[t+1]=30;     // two guests
  w.litter[t-5]=1;      // a remnant from an older zoo
  for(let i=0;i<36;i++)s.step();
  assert.equal(w.litter[t],0);
  assert.equal(w.litter[t+1],0);
  for(let i=0;i<100;i++)s.step();
  assert.equal(w.litter[t-5],0);
  assert.deepEqual(cleanPaths(s,visitorReport(s)).trouble,[]);
});

test('a full can and wrappers share a single automatic visit, including through save and load',()=>{
  const {s,w,t,x,y}=promenade();
  const b=build(s,'bin',x,y-8);
  const team=[hire(s,'groundskeeper'),hire(s,'groundskeeper')];
  b.litterLoad=100;w.litter[t]=140;w.litter[t-1]=66;
  for(let i=0;i<16;i++)s.step();
  const busy=team.filter(p=>p.task.type==='empty'||p.task.type==='sweep');
  assert.equal(busy.length,1);
  assert.equal(busy[0].task.tile,t);
  assert.match(s.preview({type:'cleanPath',job:'sweep',tile:t}).reason!,/on the way/);
  const back=loadSim(saveSim(s));
  for(let i=0;i<110;i++)back.step();
  assert.equal(back.d.byId.building(b.id)!.litterLoad,0);
  assert.deepEqual(cleanPaths(back,visitorReport(back)).trouble,[]);
  assert.equal(back.state.staff.reduce((n,p)=>n+p.done,0),1);
});

test('the broom crosses adjoining paths but cannot reach through a fence',()=>{
  const {s,w,t,x,y}=promenade();
  ok(s,{type:'barrier',edges:[vEdge(w,x+1,y-8)],barrier:'steel_mesh'});
  const p=hire(s,'groundskeeper',x,y-8);
  w.litter[t]=150;w.litter[t-1]=50;w.litter[t+1]=21;
  ok(s,{type:'cleanPath',job:'sweep',tile:t});
  for(let i=0;i<40&&!p.done;i++)s.step();
  assert.equal(p.done,1);
  assert.equal(w.litter[t],0);
  assert.equal(w.litter[t-1],0);
  assert.equal(w.litter[t+1],21);
  for(let i=0;i<100;i++)s.step();
  assert.equal(w.litter[t+1],0);
});

test('bulldozing the target ends the trip and releases the worker for another job',()=>{
  for(const job of ['empty','sweep'] as const){
    const {s,w,x,y,t}=promenade();
    const p=hire(s,'groundskeeper');
    if(job==='empty')build(s,'bin',x,y-8).litterLoad=100;
    else w.litter[t]=100;
    ok(s,{type:'cleanPath',job,tile:t});
    s.step();
    assert.equal(p.state,'walk');
    ok(s,{type:'path',path:null,tiles:[t]});
    s.step();
    assert.equal(p.task.type,'none');
    assert.equal(p.done,0);
    w.litter[t+w.w*6]=21;
    for(let i=0;i<50;i++)s.step();
    assert.equal(w.litter[t+w.w*6],0);
    assert.equal(p.done,1);
  }
});

test('an available local worker gets the wrapper before a distant worker can claim it',()=>{
  const {s,w,x,y,t}=promenade();
  const far=hire(s,'groundskeeper',x,y-18),local=hire(s,'groundskeeper',x+7,y-8);
  far.until=0;
  local.until=70;
  // The worker at the other end of the park checks the job list first.
  s.state.tick=(3-far.id%4+4)%4;
  w.litter[t+7]=30;
  for(let i=0;i<32;i++)s.step();
  assert.equal(w.litter[t+7],0);
  assert.equal(local.done,1);
  assert.equal(far.done,0);
});
