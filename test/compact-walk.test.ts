import assert from 'node:assert/strict';
import test from 'node:test';
import { newDesign } from '../src/content/zoo-design.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { fillWalk, fitWalk, walkWishes, type WalkBox, type WalkFit } from '../src/sim/compact-walk.ts';
import { plannedArrival, starterArea } from '../src/sim/community.ts';
import { balanceRow, layoutRow, newRow, rowHabitat, type ExhibitRow } from '../src/sim/exhibit-row.ts';
import { gridFor } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, must } from './fixture-people.ts';

function walk(s:Sim,...ids:SpeciesId[]){
  const row=newRow(rowHabitat(s,ids[0]));
  for(const id of ids.slice(1))row.plots.push({design:rowHabitat(s,id),side:0});
  balanceRow(row);
  return row;
}
function plan(value:WalkFit|string){
  if(typeof value==='string')throw Error(value);
  return value;
}
const fit=(s:Sim,row:ExhibitRow,options?:Partial<WalkBox>)=>plan(fitWalk(s,row,{width:40,depth:40,...options}));

test('an aquarium and a safari fit a smaller block without sacrificing furniture or habitat care',()=>{
  const s=field({freeBuild:true}),row=walk(s,'zebra','lion','archerfish','clownfish');
  const before=structuredClone(row),state=saveSim(s),base=layoutRow(s,row);
  if(typeof base==='string')throw Error(base);
  const q=fit(s,row,{width:12,depth:15}),{print,homes,panels}=q.layout;
  assert.ok(q.fits&&panels.length>0&&q.resized>0);
  assert.deepEqual(row,before);
  assert.equal(saveSim(s),state);
  assert.deepEqual(q.before,{w:18,h:15});
  assert.ok(print.w<=12&&print.h<=15);
  assert.equal(q.layout.omitted,0);
  const stands=(p:typeof print)=>p.stands.map(b=>b.def).sort();
  for(const [i,home] of homes.entries()){
    assert.ok(home.area>=home.need);
    const forecast=plannedCare(s,home.print);
    for(const [id,a] of plannedCare(s,base.homes[i].print))assert.ok(forecast.get(id)!.score>=a.score-1e-6);
    const next=stands(home.print);
    for(const k of stands(base.homes[i].print)){
      const j=next.indexOf(k);assert.ok(j>=0,k);next.splice(j,1);
    }
  }
  assert.deepEqual(stands(print),homes.flatMap(h=>stands(h.print)).sort());
  const coded=readPrintCode(printCode(print));
  if(typeof coded==='string')throw Error(coded);
  for(const rot of [0,1,2,3] as const)for(const flip of [false,true]){
    const target=field({freeBuild:true});
    must(target,{type:'stamp',x:5,y:6,rot:0,print:turnPrint(coded,rot,flip)});
    const reopened=loadSim(saveSim(target));
    assert.equal(reopened.state.exhibits.length,4);
    for(const e of reopened.state.exhibits){
      const {cmd,reason}=plannedArrival(reopened,e,e.intended!);
      assert.ok(cmd,reason);must(reopened,cmd);
    }
  }
});

test('mature herds, mixed groups and optional spare land stay in the calculation for every side',()=>{
  const s=field({freeBuild:true}),row=walk(s,'zebra','zebra','river_otter');
  const herd=row.plots[0].design,mixed=row.plots[1].design;
  herd.groups={zebra:{females:9,males:3,youngMales:0,youngFemales:0}};
  mixed.neighbors=['giraffe'];
  mixed.groups={zebra:{females:4,males:2,youngMales:1,youngFemales:2},giraffe:{females:2,males:1,youngMales:0,youngFemales:1}};
  const q=fit(s,row,{keepSides:true,extra:20});
  assert.deepEqual(q.row.plots.map(p=>p.side),row.plots.map(p=>p.side));
  const {homes,print}=q.layout;
  assert.equal(homes[0].need,101);
  assert.equal(homes[1].need,starterArea(['zebra','giraffe'],mixed.groups));
  for(const home of homes)assert.ok(home.area>=Math.ceil(home.need*1.2));
  must(s,{type:'stamp',x:6,y:6,rot:1,flip:true,print});
  const zoo=loadSim(saveSim(s));
  for(const e of zoo.state.exhibits){
    for(const id of e.community??[e.intended!]){
      const {cmd,reason}=plannedArrival(zoo,e,id);
      assert.ok(cmd,reason);must(zoo,cmd);
    }
  }
  const saved=loadSim(saveSim(zoo)),combo=saved.state.exhibits.find(e=>e.community)!;
  assert.deepEqual(combo.groups,mixed.groups);
  assert.equal(saved.d.animalsIn(combo.id).length,13);
  assert.equal(saved.state.animals.filter(a=>a.species==='zebra').length,21);
  assert.match(String(fitWalk(s,row,{width:40,depth:40,fixed:[0]})),/more tiles/);
});

test('a hand-drawn footprint and a pinned exhibit survive rotation while an impossible box gets an alternative',()=>{
  const s=field({freeBuild:true}),row=walk(s,'capybara','beaver','moose','river_otter');
  const q=row.plots[0],p=q.design;
  q.mirror=true;
  p.shape='oval';p.width=11;p.depth=9;p.drawing=gridFor(p);
  p.drawing.tiles[4]=0;
  row.straight=true;
  const before=structuredClone(row);
  const best=fit(s,row,{width:8,depth:8,fixed:[2]});
  assert.ok(!best.fits);
  assert.deepEqual(best.fixed,[0,2]);
  for(const i of best.fixed){
    assert.deepEqual(best.row.plots[i].design,before.plots[i].design);
    assert.equal(best.row.plots[i].mirror,before.plots[i].mirror);
  }
  const {w,h}=best.layout.print;
  const other=fit(s,row,{width:w,depth:h,fixed:[2]});
  assert.ok(other.fits);
  const {print}=other.layout;
  must(s,{type:'stamp',x:6,y:6,rot:3,print});
  assert.equal(s.state.exhibits.find(e=>e.intended==='capybara')!.tiles.length,p.drawing.tiles.reduce((n,x)=>n+x,0));
  assert.deepEqual(row,before);
  for(const width of [0,NaN,1.5,41]){
    assert.match(String(fitWalk(s,row,{width,depth:40})),/Choose a space/);
  }
});

test('lamps, bins, benches and signs stay in a narrow pair of frontages',()=>{
  const s=field({freeBuild:true}),row=walk(s,'clownfish','yellow_tang','blue_ring','archerfish');
  row.wide=true;
  for(const q of row.plots)q.design.lamps=true;
  const q=fit(s,row,{width:11,depth:19}),{print}=q.layout;
  assert.ok(q.fits);
  assert.equal(q.layout.omitted,0);
  assert.equal(print.stands.filter(b=>b.def==='lamp').length,8);
  for(const def of ['exhibit_sign','bench','bin'])assert.equal(print.stands.filter(b=>b.def===def).length,4);
  must(s,{type:'stamp',x:6,y:6,rot:1,print});
});

test('fill from wishlist skips present species, including residents in a mixed herd, and obeys the plot limits',()=>{
  const s=field({freeBuild:true}),row=walk(s,'zebra');
  row.plots[0].design.neighbors=['giraffe'];
  s.state.design={...newDesign(),size:56,wishlist:['giraffe','mallard','zebra','pintail','clownfish','moose','bison']};
  const original=structuredClone(row);
  assert.deepEqual(walkWishes(s,row),['mallard','pintail','clownfish','moose','bison']);
  const q=plan(fillWalk(s,row,{width:16,depth:15}));
  assert.ok(q.fits);
  assert.ok(q.row.plots.length>1&&q.row.plots.length<6);
  assert.equal(q.row.plots[1].design.species,'mallard');
  assert.deepEqual(q.row.plots[0].design.neighbors,['giraffe']);
  assert.ok(q.layout.print.w<=16&&q.layout.print.h<=15);
  assert.deepEqual(row,original);
  assert.equal(plan(fillWalk(s,row,{width:40,depth:40})).row.plots.length,6);
  assert.equal(plan(fillWalk(s,row,{width:4,depth:4})).row.plots.length,1);
});
