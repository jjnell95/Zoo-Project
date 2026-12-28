import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx, vEdge } from '../src/core/grid.ts';
import type { Sim, Staff } from '../src/core/types.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { field, herd, hire, must, pave, yard } from './fixture-people.ts';

function onSite(s:Sim,p:Staff,edge:number){
  for(let i=0;i<200&&p.state!=='work';i++)s.step();
  assert.equal(p.state,'work');
  assert.equal(p.task.type,'repair');
  assert.equal(p.task.id,edge);
}

test('A distant breach or a panel about to collapse takes priority over rubbish on a busy path',()=>{
  const s=field({size:[96,96]}),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-5,1,5);
  yard(s,9,9,7,7,'stockade');
  const edge=hEdge(w,12,9),t=idx(w,x,y-2),p=hire(s,'groundskeeper',x,y-2);
  w.litter[t]=255;
  w.barrierCond[edge]=2;
  assert.equal(jobsFor(s,p)[0]?.type,'repair');
  w.barrierCond[edge]=0;
  s.step();
  assert.equal(w.barrier[edge],0);
  assert.equal(jobsFor(s,p)[0]?.type,'repair');
  for(let i=0;i<20&&p.task.type==='none';i++)s.step();
  assert.equal(p.task.type,'repair');
  assert.equal(p.task.id,edge);
});

test('Workers stop obsolete fence jobs when a player repairs, removes or paves over the section',()=>{
  for(const action of ['repair','remove','pave'] as const){
    const s=field(),w=s.state.world;
    yard(s,12,12,6,6,'stockade');
    const edge=hEdge(w,15,12),p=hire(s,'groundskeeper',15,11);
    w.barrierCond[edge]=action==='repair'?45:0;
    onSite(s,p,edge);
    if(action==='pave')pave(s,15,11,1,2);
    else must(s,{type:'barrier',edges:[edge],barrier:action==='repair'?'stockade':null});
    const skill=p.skill,upkeep=s.state.ledger.upkeep,construction=s.state.ledger.construction;
    s.step();
    assert.equal(p.task.type,'none',action);
    assert.equal(p.done,0);
    assert.equal(p.skill,skill);
    assert.equal(s.state.ledger.upkeep,upkeep);
    assert.equal(s.state.ledger.construction,construction);
  }
});

test('An active repair can finish as a rebuild if its panel falls while the worker is there',()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,12,12,6,6,'stockade'),edge=hEdge(w,15,12),p=hire(s,'groundskeeper',15,11);
  w.barrierCond[edge]=45;
  onSite(s,p,edge);
  const code=w.barrier[edge],before=s.state.ledger.construction??0;
  w.barrierCond[edge]=0;s.step();
  assert.equal(w.barrier[edge],0);
  assert.equal(p.task.type,'repair');
  for(let i=0;i<60&&!p.done;i++)s.step();
  assert.equal(p.done,1);
  assert.equal(w.barrier[edge],code);
  assert.equal(s.state.exhibits[0].id,e.id);
  assert.equal((s.state.ledger.construction??0)-before,-8);
});

test('A shared wall repair charges both exhibits for their share, and the zoo just once',()=>{
  const s=field(),w=s.state.world;
  yard(s,12,12,6,6,'stockade');
  yard(s,18,12,6,6,'stockade');
  assert.equal(s.state.exhibits.length,2);
  const edge=vEdge(w,18,14),p=hire(s,'groundskeeper',18,14);
  w.barrierCond[edge]=50;
  onSite(s,p,edge);
  const before=s.state.exhibits.map(e=>e.spent??0),upkeep=s.state.ledger.upkeep??0;
  for(let i=0;i<60&&!p.done;i++)s.step();
  assert.equal(w.barrierCond[edge],100);
  assert.equal((s.state.ledger.upkeep??0)-upkeep,-2);
  assert.deepEqual(s.state.exhibits.map((e,i)=>(e.spent??0)-before[i]),[1,1]);
});

test('Mending one run leaves a separate fence beyond an empty space untouched',()=>{
  const s=field(),w=s.state.world,edge=hEdge(w,15,15);
  must(s,{type:'barrier',barrier:'stockade',edges:[edge,edge+2]});
  w.barrierCond[edge]=20;w.barrierCond[edge+2]=65;
  const p=hire(s,'groundskeeper',15,14);
  onSite(s,p,edge);
  for(let i=0;i<60&&!p.done;i++)s.step();
  assert.equal(w.barrierCond[edge],100);
  assert.ok(w.barrierCond[edge+2]<=65);
});

test('A hedge just strong enough for warthogs needs attention at the first sign of wear',()=>{
  const s=field(),w=s.state.world;
  yard(s,12,12,6,6,'hedge');
  herd(s,'warthog',14,14,2);
  const edge=hEdge(w,15,12),p=hire(s,'groundskeeper',15,11);
  w.barrierCond[edge]=99;
  assert.ok(jobsFor(s,p).some(j=>j.type==='repair'&&j.id===edge));
});

test('A worker mending a standing panel does not reserve a new breach next to it',()=>{
  const s=field(),w=s.state.world;
  yard(s,12,12,6,6,'stockade');
  const edge=hEdge(w,15,12),p=hire(s,'groundskeeper',15,11);
  w.barrierCond[edge]=45;
  onSite(s,p,edge);
  w.barrierCond[edge+1]=0;
  s.step();
  const other=hire(s,'groundskeeper',16,11);
  assert.equal(p.task.id,edge);
  assert.equal(jobsFor(s,other)[0]?.id,edge+1);
});

test('A distant worker checking first can send the neighbour to a broken fence',()=>{
  const s=field(),w=s.state.world;
  yard(s,12,12,6,6,'stockade');
  const edge=hEdge(w,15,12),far=hire(s,'groundskeeper'),near=hire(s,'groundskeeper',15,11);
  w.barrierCond[edge]=0;
  far.until=0;near.until=100;
  for(let i=0;i<4&&near.task.type==='none'&&far.task.type==='none';i++)s.step();
  assert.equal(near.task.type,'repair');
  assert.equal(near.task.id,edge);
  assert.equal(far.task.type,'none');
});

test('one worker reserves only the panels that can be fixed on the same visit', () => {
  const s = field(), w = s.state.world, edge = hEdge(w, 15, 15), corner = vEdge(w, 15, 15);
  const edges = [edge - 1, edge, edge + 2, corner];
  must(s, { type: 'barrier', barrier: 'stockade', edges });
  const first = hire(s, 'groundskeeper', 15, 14);
  w.barrierCond[edge] = 30;
  onSite(s, first, edge);
  const second = hire(s, 'groundskeeper', 14, 15);
  for (const e of edges) w.barrierCond[e] = 25;
  const jobs = jobsFor(s, second);
  assert.deepEqual(new Set(jobs.map(j => j.id)), new Set([corner, edge + 2]));
});
