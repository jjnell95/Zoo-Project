import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { validWorkMonth } from '../src/core/work-log.ts';
import { reliefPlan,postRoles } from '../src/sim/relief-posts.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { field,smallZoo,pave,hire,must } from './fixture-people.ts';

test('a nearby colleague can take a litter job beyond three tiles with a short walk while the first caller is still free',()=>{
  const s=field(),w=s.state.world,tile=idx(w,15,14);
  pave(s,10,14,34,1);
  const first=hire(s,'groundskeeper',37,14),near=hire(s,'groundskeeper',23,14);
  near.until=100; first.until=0;
  w.litter[tile]=50;
  s.state.tick=4-first.id%4;
  tickStaff(s);
  assert.equal(near.task.type,'sweep');
  assert.equal(near.task.tile,tile);
  assert.notEqual(first.task.type,'sweep');
  assert.ok(near.path.length<=8);
});

test('standby spreads rovers on accessible paths while named beats stay intact and calls interrupt the walk',()=>{
  const s=field(),st=s.state,w=st.world,{x,y}=st.entrance;
  pave(s,x,y-38,1,38);
  pave(s,x-18,y-16,37,1);
  const a=hire(s,'groundskeeper',x,y-4),b=hire(s,'groundskeeper',x,y-4),assigned=hire(s,'groundskeeper',x,y-9);
  const left=idx(w,x-18,y-16);
  must(s,{type:'pathPatrol',staff:assigned.id,stops:[left],reach:3});
  const before=saveSim(s);
  assert.ok(!s.apply({type:'reliefPosts',enabled:1 as unknown as boolean}).ok);
  assert.ok(s.preview({type:'reliefPosts',enabled:true}).ok);
  const plan=reliefPlan(s,'groundskeeper');
  assert.equal(saveSim(s),before);
  assert.deepEqual(plan.free.map(p=>p.id),[a.id,b.id]);
  assert.equal(new Set(plan.posts.map(p=>p.tile)).size,2);
  for(const e of plan.posts)assert.ok(w.path[e.tile]&&e.tile!==left);
  must(s,{type:'reliefPosts',enabled:true});
  for(let n=0;n<16;n++){st.tick++;tickStaff(s);}
  assert.ok([a,b].every(p=>p.task.type==='patrol'));
  assert.notEqual(a.task.tile,b.task.tile);
  assert.deepEqual(assigned.patrol?.stops,[left]);
  const t=idx(w,x,y-10);w.litter[t]=120;
  for(let n=0;n<16;n++){st.tick++;tickStaff(s);}
  assert.ok([a,b].some(p=>p.task.type==='sweep')||w.litter[t]===0);
  must(s,{type:'reliefPosts',enabled:false});
  for(let n=0;n<90;n++){st.tick++;tickStaff(s);}
  assert.equal(w.litter[t],0);
  assert.ok(!st.reliefPosts);
  assert.deepEqual(assigned.patrol?.stops,[left]);
});

test('work logs count a completed sweep once, separate the time spent walking, and roll over once at month end',()=>{
  const s=field(),st=s.state,{x,y}=st.entrance;
  pave(s,x,y-35,1,35);
  const p=hire(s,'groundskeeper',x,y-5),tile=idx(st.world,x,y-28);
  st.world.litter[tile]=80;
  must(s,{type:'cleanPath',tile,job:'sweep'});
  for(let i=0;i<8;i++)s.step();
  const part=loadSim(saveSim(s));
  for(let i=0;i<90;i++){s.step();part.step();}
  assert.equal(saveSim(s),saveSim(part));
  const row=st.workLog!.month.groundskeeper!.sweep!;
  assert.equal(row.done,1);
  assert.equal(p.done,1);
  assert.ok(row.walk>0&&row.work>0);
  assert.ok(validWorkMonth(st.workLog!.month));
  assert.ok(!validWorkMonth({groundskeeper:{sweep:{...row,work:-1}}}));
  assert.ok(!validWorkMonth({vet:{sweep:row}}));
  st.tick=TICKS_PER_MONTH-1;s.step();
  assert.deepEqual(st.workLog!.last.groundskeeper!.sweep,row);
  assert.equal(st.workLog!.month.groundskeeper?.sweep,undefined);
});

test('standby resumes deterministically in a running park without undoing existing keeper assignments',()=>{
  const s=smallZoo(),st=s.state;
  const p=hire(s,'keeper',st.entrance.x,st.entrance.y);
  const e=st.exhibits.find(q=>!q.tank)!;
  must(s,{type:'assign',staff:p.id,exhibits:[e.id]});
  must(s,{type:'reliefPosts',enabled:true});
  for(let i=0;i<290;i++)s.step();
  const resumed=loadSim(saveSim(s));
  assert.ok(resumed.state.reliefPosts);
  for(const role of postRoles)assert.deepEqual(reliefPlan(s,role).posts,reliefPlan(resumed,role).posts);
  for(let i=0;i<330;i++){s.step();resumed.step();}
  assert.equal(saveSim(s),saveSim(resumed));
  assert.deepEqual(s.d.byId.staff(p.id)?.assigned,[e.id]);
});
