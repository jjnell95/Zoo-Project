import assert from 'node:assert/strict';
import test from 'node:test';
import { field, must } from './fixture-people.ts';
import { SPECIES } from '../src/content/index.ts';
import { colorIndex } from '../src/core/animal-colors.ts';
import type { Command, SpeciesId } from '../src/core/types.ts';
import { suggestedGroup } from '../src/sim/adoption.ts';
import { balanceRow, layoutRow, newRow, rowHabitat } from '../src/sim/exhibit-row.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { tileOf } from '../src/sim/derive.ts';

function district(freeBuild=false){
  const s=field({freeBuild});
  const savanna=rowHabitat(s,'zebra');
  savanna.width=savanna.depth=14;
  savanna.neighbors=['giraffe'];
  savanna.groups={zebra:suggestedGroup('zebra',true),giraffe:suggestedGroup('giraffe',true)};
  const row=newRow(savanna);
  for(const id of ['tiger','archerfish','sea_otter'] as const)row.plots.push({design:rowHabitat(s,id),side:0});
  balanceRow(row);
  const layout=layoutRow(s,row);
  assert.ok(typeof layout!=='string',String(layout));
  must(s,{type:'stamp',x:5,y:5,print:layout.print,rot:0});
  const ex=(id:SpeciesId)=>s.state.exhibits.find(q=>q.intended===id)!;
  const exhibits=s.state.exhibits.map(e=>({id:e.id,colors:e.intended==='tiger'?{tiger:1}:undefined}));
  const cmd:Extract<Command,{type:'adoptPlans'}>={type:'adoptPlans',exhibits};
  return {s,ex,cmd};
}

test('one arrival for a whole walk reserves separate tiles, colours and family relationships',()=>{
  const {s,ex,cmd}=district();
  const before=saveSim(s),money=s.state.money;
  const check=s.preview(cmd);
  assert.equal(saveSim(s),before);
  assert.ok(check.ok,check.reason);
  const result=must(s,cmd);
  assert.deepEqual(check.spots,result.spots);
  assert.equal(result.cost,check.cost);
  assert.equal(result.cost,money-s.state.money);
  assert.equal(result.cost,s.state.animals.reduce((sum,a)=>sum+SPECIES[a.species].cost,0));
  assert.equal(new Set(s.state.animals.map(a=>tileOf(s.state.world,a))).size,result.created!.length);
  assert.deepEqual(s.state.animals.map(({x,y})=>({x,y})),check.spots);
  assert.equal(s.state.animals.length,12);
  const copy=loadSim(saveSim(s));
  const tigers=copy.d.animalsIn(ex('tiger').id);
  assert.equal(tigers.length,2);
  assert.ok(tigers.every(a=>colorIndex(a)===1));
  const herd=copy.d.animalsIn(ex('zebra').id);
  for(const id of ['zebra','giraffe']){
    const child=herd.find(a=>a.species===id&&a.adoptedYoung)!;
    assert.ok(child.dam);
    assert.equal(copy.d.byId.animal(child.dam)!.species,id);
  }
  assert.equal(copy.preview(cmd).ok,false);
  assert.equal(copy.apply(cmd).ok,false);
  assert.equal(copy.state.money,s.state.money);
});

test('a failed final group, stale exhibit or a shortfall leaves the entire order untouched',()=>{
  const {s,cmd}=district();
  const before=saveSim(s),{exhibits}=cmd;
  const cost=s.preview(cmd).cost;
  const first=exhibits[0],last=exhibits.at(-1)!;
  for(const list of [[],[first,first],[first,{id:0}],[first,{...last,colors:{tiger:0}}],
    [...exhibits.slice(0,-1),{...last,colors:{sea_otter:999}}]]){
    assert.equal(s.apply({...cmd,exhibits:list}).ok,false);
    assert.equal(saveSim(s),before);
  }
  s.state.money=cost-1;
  assert.ok(exhibits.every(entry=>s.preview({...cmd,exhibits:[entry]}).ok));
  const short=saveSim(s);
  const out=s.apply(cmd);
  assert.equal(out.ok,false);assert.equal(out.cost,cost);
  assert.equal(saveSim(s),short);
  s.state.money=cost;
  must(s,cmd);
  assert.equal(s.state.money,0);
});

test('selecting some exhibits skips current residents, including a companion adopted first',()=>{
  const {s,ex,cmd}=district(true),zebra=ex('zebra');
  const {cmd:single}=plannedArrival(s,zebra,'giraffe');
  const parents=must(s,single!).created!;
  const request={...cmd,exhibits:[{id:zebra.id},{id:ex('sea_otter').id}]};
  const made=must(s,request).created!;
  assert.equal(made.length,5);
  assert.deepEqual(s.d.animalsIn(zebra.id).filter(a=>a.species==='giraffe').map(a=>a.id),parents);
  assert.equal(s.d.animalsIn(ex('tiger').id).length,0);
  assert.equal(s.d.animalsIn(ex('archerfish').id).length,0);
  assert.equal(must(s,cmd).created!.length,5);
  assert.equal(s.state.animals.length,12);
});
