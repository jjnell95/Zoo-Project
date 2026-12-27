import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS } from '../src/content/index.ts';
import { hEdge, idx } from '../src/core/grid.ts';
import { divider } from '../src/sim/divider.ts';
import type { DivideOrder } from '../src/sim/division.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { roomReview } from '../src/sim/boundary-plan.ts';
import { box, build, field, herd, hire, pave, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

function pen(tank=false){
  const s=field(),w=s.state.world,wall=tank?'tank_glass':'steel_mesh';
  const {x,y}=s.state.entrance;
  pave(s,11,24,22,1);pave(s,x,25,1,y-24);
  const a=yard(s,12,14,10,10,wall,tank?undefined:'pasture');
  a.name='Acacia Hollow';
  a.intended=tank?'sea_otter':'zebra';
  if(!tank)a.groups={zebra:{females:2,males:1,youngMales:0,youngFemales:0}};
  const order:DivideOrder={type:'divideExhibit',exhibit:a.id,barrier:wall,spare:box(s,12,14,6,10)};
  return {s,w,a,wall,order};
}

test('a smaller home keeps its herd, gate, keeper, plan and name through a split, save and undo',()=>{
  const {s,w,a,order}=pen(),keeper=hire(s,'keeper'),gate=hEdge(w,20,24),food=idx(w,20,22);
  ok(s,{type:'assign',staff:keeper.id,exhibits:[a.id]});
  ok(s,{type:'moveGate',exhibit:a.id,edge:gate});
  ok(s,{type:'feedingSpot',exhibit:a.id,tile:food});
  ok(s,{type:'prop',items:[{def:'acacia',x:13.5,y:15.5}]});
  const herdIds=herd(s,'zebra',19,19,3).map(v=>v.id);
  const before=saveSim(s),cash=s.state.money,plan=divider(s,a);
  const ground=new Set(order.spare),q=plan.candidates(ground).find(q=>q.id==='peafowl');
  assert.ok(q&&q.panels.includes('steel_mesh'));
  const r=plan.review(ground,'steel_mesh',{id:q.id,count:3});
  if(typeof r==='string')assert.fail(r);
  assert.equal(saveSim(s),before);
  assert.equal(r.cost,10*BARRIERS.steel_mesh.cost);
  assert.ok(r.oldRoom.views.length&&r.newRoom.views.length&&r.newRoom.care.has('peafowl'));
  ok(s,r.command);
  const verify=(park:typeof s)=>{
    const [kept,other]=park.state.exhibits;
    assert.equal(park.state.money,cash-r.cost);
    assert.equal(kept.id,a.id);
    assert.equal(kept.name,'Acacia Hollow');
    assert.equal(kept.tiles.length,40);
    assert.deepEqual(other.tiles,order.spare);
    assert.equal(kept.gate,gate);
    assert.ok(kept.gateManual);
    assert.equal(kept.foodAt,food);
    assert.equal(kept.groups?.zebra?.females,2);
    assert.deepEqual(park.d.animalsIn(kept.id).map(v=>v.id),herdIds);
    assert.equal(park.d.animalsIn(other.id).length,0);
    assert.deepEqual(park.d.byId.staff(keeper.id)?.assigned,[kept.id]);
    assert.equal(park.d.propsAt.get(idx(w,13,15))![0].def,'acacia');
    assert.equal(other.intended,'peafowl');
    assert.equal(other.groups?.peafowl?.females,2);
    assert.deepEqual(roomReview(park,other),r.newRoom);
    assert.deepEqual(roomReview(park,kept),r.oldRoom);
  };
  verify(s);verify(loadSim(saveSim(s)));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  verify(s);
  s.step();
  assert.ok(s.undo().ok);
  assert.equal(s.state.exhibits.length,1);
  assert.equal(s.state.exhibits[0].id,a.id);
  assert.equal(s.state.exhibits[0].name,'Acacia Hollow');
  assert.equal(s.d.animalsIn(a.id).length,3);
});

test('both sides of a bent aquarium preserve the water, planting and a suitable plan',()=>{
  for(const salinity of ['fresh','salt'] as const){
    const {s,w,a,order}=pen(true);
    const salt=salinity==='salt',id=salt?'clownfish':'archerfish';
    a.salinity=salinity;
    a.intended=id;
    if(salt)ok(s,{type:'prop',items:[{def:'kelp',x:13.5,y:15.5}]});
    const tiles=new Set([...box(s,12,14,4,10),...box(s,16,14,2,5)]);
    const plan=divider(s,a);
    const choices=plan.candidates(tiles);
    const chosen=choices.find(v=>v.id===id);
    assert.ok(chosen);
    assert.ok(!choices.some(v=>v.id===(salt?'archerfish':'clownfish')));
    assert.ok(!choices.some(v=>v.id==='zebra'));
    assert.match(s.preview({...order,barrier:'steel_mesh'}).reason!,/fence/);
    const result=plan.review(tiles,'tank_glass',chosen);
    if(typeof result==='string')assert.fail(result);
    assert.equal(result.parts.fence.length,12);
    ok(s,result.command);
    assert.deepEqual(s.state.exhibits.map(e=>[e.tank,e.salinity,e.tiles.length,e.intended]),
      [[true,salinity,50,id],[true,salinity,50,id]]);
    assert.equal(s.d.exhibitAt[idx(w,16,18)],result.extra.id);
    assert.equal(s.d.exhibitAt[idx(w,16,19)],a.id);
    if(salt)assert.equal(s.d.propsAt.get(idx(w,13,15))![0].def,'kelp');
    assert.ok(s.undo().ok);
    assert.equal(a.tiles.length,100);
  }
});

test('all the suggested widths leave room for every planned adult, with views on both sides preferred',()=>{
  const {s,a}=pen();
  a.groups!.zebra!.females=5;
  const plan=divider(s,a);
  assert.ok(plan.need>50);
  const suggestions=plan.suggestions(true);
  assert.ok(suggestions.length>=8);
  assert.equal(plan.suggestions().length,4);
  assert.ok(suggestions.every(v=>v.keep.length>=plan.need));
  const best=suggestions[0];
  assert.ok(best.side==='West'||best.side==='East');
  const forecast=plan.review(new Set(best.spare),plan.options[0]);
  if(typeof forecast==='string')assert.fail(forecast);
  assert.ok(forecast.oldRoom.views.length&&forecast.newRoom.views.length);
  a.groups!.zebra!.females=11;
  assert.deepEqual(divider(s,a).suggestions(),[]);
});

test('custom splits must be whole rooms with external gates and intact player choices',()=>{
  const {s,w,a,order}=pen();
  for(const [tiles,why] of [
    [box(s,12,14,3,1),/at least/],
    [box(s,14,16,6,6),/outside edge/],
    [box(s,16,14,1,10),/joined/],
    [[...box(s,12,14,3,3),...box(s,18,14,3,3)],/joined/],
    [[...order.spare,-1],/within/],
    [[...order.spare,order.spare[0]],/ground/],
    [a.tiles,/at least/],
  ] as const){
    const before=saveSim(s);
    assert.match(s.apply({...order,spare:[...tiles]}).reason!,why);
    assert.equal(saveSim(s),before);
  }
  ok(s,{type:'feedingSpot',exhibit:a.id,tile:idx(w,14,22)});
  assert.match(s.preview(order).reason!,/feeding spot/);
  ok(s,{type:'feedingSpot',exhibit:a.id,tile:null});
  ok(s,{type:'moveGate',exhibit:a.id,edge:hEdge(w,15,14)});
  assert.match(s.preview(order).reason!,/service gate/);
});

test('the divider checks bodies again on apply and protects newcomers on a delayed undo',()=>{
  const {s,a,order}=pen();
  const [adult]=herd(s,'zebra',20,19,1);
  assert.ok(s.preview(order).ok);
  adult.x=adult.px=14;
  const before=saveSim(s);
  assert.match(s.apply(order).reason!,/move away/);
  assert.equal(saveSim(s),before);
  adult.px=adult.x=20;
  ok(s,order);
  const [arrival]=herd(s,'peafowl',14,19,1);
  s.step();
  const later=saveSim(s);
  assert.match(s.undo().reason!,/new exhibit/);
  assert.equal(saveSim(s),later);
  assert.equal(adult.exhibit,a.id);
  assert.notEqual(arrival.exhibit,adult.exhibit);
});

test('do not fence across the far half of a custom lure course or through a shelter',()=>{
  const s=field(),a=yard(s,10,10,14,11,'rampart','savanna');
  const b=build(s,'lure_reel',19,14);
  const cmd:DivideOrder={type:'divideExhibit',exhibit:a.id,spare:box(s,10,10,5,11),barrier:'rampart'};
  ok(s,{type:'lureCourse',building:b.id,course:[-8,0]});
  assert.match(s.preview(cmd).reason!,/chase course/);
  build(s,'rock_den',20,17);
  assert.match(s.preview({...cmd,spare:box(s,21,10,3,11)}).reason!,/furnishing/);
});

test('a planned group must match the new room and its fence, even when sent directly',()=>{
  const {s,order}=pen();
  const before=saveSim(s);
  for(const [change,why] of [
    [{species:'clownfish',adults:3},/water/],
    [{species:'peafowl',adults:-5},/group size/],
    [{species:'zebra',adults:12},/more room/],
    [{species:'tiger',adults:1,barrier:'split_rail'},/walls/],
    [{adults:1},/available/],
  ] as const){
    assert.match(s.apply({...order,...change}).reason!,why);
    assert.equal(saveSim(s),before);
  }
});

test('a walk behind a two-tile planting border still guides the preferred divider',()=>{
  const s=field(),a=yard(s,12,14,10,10,'steel_mesh','pasture');
  const {x,y}=s.state.entrance;
  pave(s,24,13,1,14);pave(s,24,27,x-23,1);pave(s,x,28,1,y-27);
  const plan=divider(s,a),q=plan.suggestions()[0];
  assert.equal(plan.front.size,0);
  assert.ok(q.side==='North'||q.side==='South');
  const r=plan.review(new Set(q.spare),plan.options[0]);
  if(typeof r==='string')assert.fail(r);
  assert.ok(r.oldRoom.views.length&&r.newRoom.views.length);
});

test('a fitted corner stays usable when the animals block all four straight cuts',()=>{
  const {s,a}=pen();
  a.intended='peafowl';delete a.groups;
  for(const [x,y] of [[16.5,14.5],[12.5,19.5],[21.5,18.5],[17.5,23.5]])herd(s,'peafowl',x,y,1);
  const plan=divider(s,a);
  assert.equal(plan.suggestions().length,0);
  const [q]=plan.suggestions(true,true);
  assert.equal(q.side,'Corner');
  const spare=new Set(q.spare),first=plan.candidates(spare)[0];
  assert.ok(first);
  const r=plan.review(spare,first.panels[0],first);
  if(typeof r==='string')assert.fail(r);
  ok(s,r.command);
  assert.equal(s.d.animalsIn(a.id).length,4);
  assert.equal(s.d.animalsIn(r.extra.id).length,0);
});
