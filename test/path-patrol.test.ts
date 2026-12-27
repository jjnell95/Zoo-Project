import assert from 'node:assert/strict';
import test from 'node:test';
import { idx } from '../src/core/grid.ts';
import { makePlan } from '../src/sim/remix.ts';
import { expandZoo, expansionOffset } from '../src/sim/expand.ts';
import { patrolFor, patrolLayout, suggestPatrol } from '../src/sim/path-patrol.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, hire, build, pave, smallZoo, yard, rim } from './fixture-people.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { ok } from './core-util.ts';

function promenade(){
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-19,1,20);
  pave(s,x-9,y-8,19,1);
  const t=idx(w,x,y-8),p=hire(s,'groundskeeper');
  const stops=[t-3,t+3,t-4*w.w];
  const order={type:'pathPatrol' as const,staff:p.id,stops,reach:3};
  return {s,w,x,y,t,p,stops,order};
}

test('a worker walks the circuit in order, then follows it again after resuming the game',()=>{
  const {s,w,p,stops,order}=promenade(),before=saveSim(s);
  assert.ok(s.preview(order).ok);
  assert.equal(saveSim(s),before);
  ok(s,order);
  const plan=patrolFor(s,p);
  assert.ok(plan);
  assert.equal(plan.length,20);
  // Thirteen tiles across and eleven along the avenue share the junction.
  assert.equal(plan.zone.size,13+11-1);
  const visited:number[]=[];
  let copy:typeof s|undefined;
  for(let i=0;i<365;i++){
    s.step();
    const at=idx(w,Math.floor(p.x),Math.floor(p.y));
    assert.ok(w.path[at]);
    if(visited.at(-1)!==at&&stops.includes(at))visited.push(at);
    if(copy)copy.step();
    if(i===122)copy=loadSim(saveSim(s));
  }
  assert.deepEqual(visited.slice(0,6),[...stops,...stops]);
  assert.deepEqual(copy!.state.staff[0],p);
});

test('keep a patrol in an authored scenario and translate both the stops and a moving worker into a bigger zoo',()=>{
  const {s,w,p,stops,order}=promenade();
  ok(s,order);
  for(let i=0;i<126;i++)s.step();
  const before=saveSim(s);
  const copy=makePlan(s,{staff:true,animals:false,name:'Morning shift'});
  assert.deepEqual(copy.state.staff[0].patrol,{stops,reach:3,next:0});
  assert.notEqual(copy.state.staff[0].patrol!.stops,stops);
  const large=expandZoo(s,96),{dx,dy}=expansionOffset(w.w,96);
  const move=(t:number)=>(Math.floor(t/w.w)+dy)*96+t%w.w+dx;
  const worker=large.d.byId.staff(p.id)!;
  assert.deepEqual(worker.patrol,{stops:stops.map(move),reach:3,next:p.patrol!.next});
  assert.deepEqual(worker.path,p.path.map(move));
  assert.equal(patrolFor(s,p)!.length,patrolFor(large,worker)!.length);
  assert.equal(saveSim(s),before);
});

test('the patrol cleans reachable side paths, leaves unrelated litter and still mends fences',()=>{
  const {s,w,p,t,x,y,order}=promenade();
  yard(s,10,10,7,8,'steel_mesh');
  const edge=rim(s,10,10,7,8)[0];
  w.barrierCond[edge]=40;
  const can=build(s,'bin',x-6,y-8);
  can.litterLoad=95;
  w.litter[t+5]=160;
  w.litter[t+9]=230;
  ok(s,order);
  const jobs=jobsFor(s,p);
  assert.ok(jobs.some(q=>q.type==='empty'&&q.id===can.id));
  assert.ok(jobs.some(q=>q.type==='repair'&&q.id===edge));
  assert.deepEqual(jobs.filter(q=>q.type==='sweep').map(q=>q.tile),[t+5]);
  for(let i=0;i<720;i++)s.step();
  assert.equal(can.litterLoad,0);
  assert.ok(w.barrierCond[edge]>90);
  assert.equal(w.litter[t+5],0);
  assert.ok(w.litter[t+9]>0);
  ok(s,{...order,stops:[]});
  for(let i=0;i<220;i++)s.step();
  assert.equal(w.litter[t+9],0);
});

test('a broken path pauses its patrol and reconnects automatically once the path is back',()=>{
  const {s,p,order,t}=promenade();
  ok(s,order);
  assert.ok(patrolFor(s,p));
  ok(s,{type:'path',tiles:[t+1],path:null});
  assert.equal(patrolFor(s,p),undefined);
  assert.match(s.preview(order).reason!,/Connect stop 2/);
  const loaded=loadSim(saveSim(s));
  assert.deepEqual(loaded.state.staff[0].patrol?.stops,order.stops);
  assert.ok(s.undo().ok);
  assert.ok(patrolFor(s,p));
  assert.ok(s.redo().ok);
  assert.equal(patrolFor(s,p),undefined);
});

test('suggestions form a bounded public walk and never retask another role or accept stale stop numbers',()=>{
  const s=smallZoo(),p=hire(s,'groundskeeper'),vet=hire(s,'vet');
  const r=visitorReport(s),t=r.paths[2],before=saveSim(s);
  const stops=suggestPatrol(s,p,t,6,r.load);
  const layout=patrolLayout(s,stops,6);
  if(typeof layout==='string')assert.fail(layout);
  assert.ok(stops.length>=2&&stops.length<=5);
  assert.equal(stops[0],t);
  assert.ok(layout.length<=68);
  const order={type:'pathPatrol' as const,staff:p.id,stops,reach:6};
  for(const change of [{staff:vet.id},{reach:45},{stops:[t,t]},{stops:[-1]},{stops:r.paths.slice(0,9)}]){
    assert.equal(s.apply({...order,...change}).ok,false);
  }
  assert.equal(saveSim(s),before);
  ok(s,order);
  const expected=stops.slice();
  stops.length=0;
  assert.deepEqual(p.patrol?.stops,expected);
});
