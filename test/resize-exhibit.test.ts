import assert from 'node:assert/strict';
import test from 'node:test';
import { hEdge, vEdge } from '../src/core/grid.ts';
import { BARRIERS } from '../src/content/index.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { adjacentRooms, afterTrade, boundaryPlan, roomReview } from '../src/sim/boundary-plan.ts';
import { redraw, type ResizeOrder } from '../src/sim/resize-exhibit.ts';
import { exhibitRoom } from '../src/sim/suitability.ts';
import { field, herd, yard, box, pave } from './fixture-people.ts';
import { ok } from './core-util.ts';

function district(tank=false){
  const s=field(),w=s.state.world;
  pave(s,7,20,19,1);
  const wall=tank?'tank_glass':'steel_mesh';
  const a=yard(s,8,12,8,8,wall),b=yard(s,16,12,8,8,wall);
  const order:ResizeOrder={type:'resizeExhibit',exhibit:a.id,next:b.tiles[0],take:box(s,16,12,1,8),give:[]};
  return {s,w,a,b,wall,order};
}

test('trade an entire divider once, reusing moved panels, both names, plans and the guest path',()=>{
  for(const tank of [true,false]){
    const {s,w,a,b,order}=district(tank);
    a.name='Fern';b.name='Brook';
    a.intended=tank?'sea_otter':'zebra';
    b.intended=tank?'sea_otter':'giraffe';
    const [left]=herd(s,a.intended,11.5,15.5,1);
    const [right]=herd(s,b.intended,22.5,16.5,1);
    const before=saveSim(s),proposal=redraw(s,order);
    assert.ok(typeof proposal!=='string',String(proposal));
    assert.equal(proposal.moved.size,8);
    assert.equal(proposal.shared,8);
    assert.equal(s.preview(order).cost,0);
    assert.equal(saveSim(s),before);
    ok(s,order);
    const check=(park:typeof s)=>{
      const homes=park.state.exhibits;
      assert.deepEqual(homes.map(e=>[e.id,e.name,e.tiles.length,e.tank,e.intended]),
        [[a.id,'Fern',72,tank,a.intended],[b.id,'Brook',56,tank,b.intended]]);
      assert.equal(park.d.byId.animal(left.id)?.exhibit,a.id);
      assert.equal(park.d.byId.animal(right.id)?.exhibit,b.id);
      assert.equal(park.state.counters.escapes,0);
      assert.equal(park.state.world.barrier[vEdge(w,16,15)],0);
      assert.ok(park.state.world.barrier[vEdge(w,17,15)]);
      assert.ok(box(park,7,20,19,1).every(t=>park.state.world.path[t]));
    };
    check(s);check(loadSim(saveSim(s)));
    assert.ok(s.undo().ok);
    assert.deepEqual(s.state.exhibits.map(e=>e.tiles.length),[64,64]);
    assert.ok(s.redo().ok);
    check(s);
  }
});

test('expand into a strip between habitats and continue a shared wall without buying the same panels twice',()=>{
  const s=field(),a=yard(s,8,10,6,7,'steel_mesh'),b=yard(s,15,10,5,7,'steel_mesh');
  const order:ResizeOrder={type:'resizeExhibit',exhibit:a.id,take:box(s,14,10,1,7),give:[]};
  const plan=redraw(s,order);
  assert.ok(typeof plan!=='string',String(plan));
  assert.equal(plan.shared,7);
  assert.equal(plan.build.size,2);
  assert.equal(plan.remove.length,7);
  const money=s.state.money;
  const out=ok(s,order);
  assert.equal(out.cost,-2.5*BARRIERS.steel_mesh.cost);
  assert.equal(s.state.money,money-out.cost);
  assert.deepEqual(s.state.exhibits.map(e=>e.tiles.length),[49,35]);
  assert.ok(b.tiles.every(t=>s.d.exhibitAt[t]===b.id));
});

test('safeguard residents on both sides of the trade, including after an animal walks onto the new land',()=>{
  const {s,a,b,order}=district();
  const [animal]=herd(s,'zebra',16.5,16.5,1);
  const before=saveSim(s);
  assert.match(s.apply(order).reason!,/move away/);
  assert.equal(saveSim(s),before);
  animal.px=animal.x=20.5;
  ok(s,order);
  const [newcomer]=herd(s,'zebra',16.5,13.5,1);
  s.step();
  assert.match(s.undo().reason!,/move away/);
  assert.equal(newcomer.exhibit,a.id);
  assert.equal(animal.exhibit,b.id);
  newcomer.x=newcomer.px=11.5;
  assert.ok(s.undo().ok);
  assert.equal(newcomer.exhibit,a.id);
  assert.equal(a.tiles.length,64);
});

test('reject a split, a blocked gate, lost food, borrowed land and a path in the new enclosure',()=>{
  const {s,w,a,order}=district();
  for(const [change,issue] of [
    [{take:box(s,17,12,1,8)},/connected/],
    [{next:undefined,take:box(s,11,20,1,1)},/guest path/],
    [{next:undefined,take:order.take},/two selected/],
    [{give:order.take},/two selected/],
    [{take:[-1]},/zoo land/],
    [{take:[],give:[]},/paint/],
    [{take:box(s,16,12,8,8)},/between/],
  ] as const){
    const state=saveSim(s);
    const result=s.apply({...order,...change} as ResizeOrder);
    assert.equal(result.ok,false);
    assert.match(result.reason!,issue);
    assert.equal(saveSim(s),state);
  }
  a.feedingSpot=a.tiles[0];
  const trim:ResizeOrder={type:'resizeExhibit',exhibit:a.id,give:[a.tiles[0]],take:[]};
  assert.match(s.preview(trim).reason!,/feeding spot/);
  delete a.feedingSpot;
  a.gateManual=true;a.gate=hEdge(w,8,12);
  assert.match(s.preview(trim).reason!,/service gate/);
});

test('room labels include the full planned mixed group and actual ages once residents arrive',()=>{
  const {s,a}=district();
  a.intended='zebra';
  a.groups={zebra:{females:10,males:1,youngMales:1,youngFemales:0}};
  const need=exhibitRoom(s,a);
  assert.equal(need.grown,101);
  assert.ok(need.now<need.grown);
  a.community=['zebra','giraffe'];
  assert.ok(exhibitRoom(s,a).now>need.now);
  const [calf]=herd(s,'giraffe',13,14,1);
  calf.born=s.state.tick;
  assert.ok(exhibitRoom(s,a).now>need.now);
});

test('find a narrow strip automatically along a path and around a corner between neighbouring habitats',()=>{
  const s=field(),a=yard(s,8,8,7,8,'steel_mesh'),b=yard(s,17,8,5,8,'steel_mesh');
  pave(s,8,17,7,1);
  const p=boundaryPlan(s,a),empty=new Map<number,number>();
  assert.deepEqual(adjacentRooms(s,a),[]);
  assert.deepEqual(p.gaps(),new Set([...box(s,15,8,2,8),...box(s,8,16,7,1)]));
  const fill=p.paint(empty,p.gaps(),a.id);
  ok(s,p.order(fill));
  assert.deepEqual(adjacentRooms(s,a).map(q=>[q.room.id,q.length]),[[b.id,8]]);
  const pair=boundaryPlan(s,a,b);
  const out=pair.strip(empty,1,true);
  assert.deepEqual(new Set(out.keys()),new Set(box(s,17,8,1,8)));
  assert.equal(pair.strip(out,1,false).size,0);
  assert.equal(pair.strip(out,0,false).size,out.size);
});

test('fit a group against a shared wall while leaving the other group its adult space',()=>{
  const {s,a,b}=district();
  a.intended='zebra';
  a.groups={zebra:{females:11,males:1,youngMales:0,youngFemales:0}};
  b.intended='peafowl';
  const p=boundaryPlan(s,a,b),fit=p.fit();
  assert.ok(fit.size>0);
  assert.ok(p.area(a,fit)>=exhibitRoom(s,a).grown);
  assert.ok(p.area(b,fit)>=exhibitRoom(s,b).grown);
  ok(s,p.order(fit));
  assert.equal(a.tiles.length,64+fit.size);
  assert.equal(b.tiles.length,64-fit.size);
});

test('the compact and full-length choices preserve a usable wall and predict the actual views and care',()=>{
  for(const mode of ['enough','balance'] as const){
    const s=field(),a=yard(s,10,14,10,10,'steel_mesh','pasture'),b=yard(s,20,14,10,10,'steel_mesh','tall_grass');
    const {x,y}=s.state.entrance;
    pave(s,9,24,22,1);pave(s,x,25,1,y-24);
    a.intended='zebra';b.intended='peafowl';
    a.groups={zebra:{females:11,males:1,youngMales:0,youngFemales:0}};
    herd(s,'peafowl',27,19,3);
    const plan=boundaryPlan(s,a,b);
    const fit=plan.fit(mode);
    assert.equal(fit.size,mode==='balance'?50:1);
    const cmd=plan.order(fit),change=redraw(s,cmd);
    assert.ok(typeof change!=='string',String(change));
    const state=saveSim(s);
    const forecast=afterTrade(s,cmd,change);
    assert.equal(state,saveSim(s));
    ok(s,cmd);
    for(const e of [a,b]){
      const now=roomReview(s,e);
      assert.deepEqual(now,forecast.get(e.id));
      assert.ok(now.views.length>0);
    }
  }
});

test('moving the glass preserves kelp in salt water and never strands it on land or in fresh water',()=>{
  const {s,a,b,order}=district(true);
  a.salinity=b.salinity='salt';
  ok(s,{type:'prop',items:[{def:'kelp',x:16.5,y:14.5}]});
  const release:ResizeOrder={type:'resizeExhibit',exhibit:b.id,give:order.take,take:[]};
  const t=box(s,16,14,1,1)[0];
  assert.match(s.preview(release).reason!,/kelp/);
  a.salinity='fresh';
  assert.match(s.preview(order).reason!,/kelp/);
  const blocked=boundaryPlan(s,a,b);
  assert.match(blocked.block(t)!,/kelp/);
  assert.ok(!blocked.strip(new Map(),1,true).has(t));
  a.salinity='salt';
  ok(s,order);
  assert.equal(s.d.exhibitAt[t],a.id);
  assert.equal(s.d.propsAt.get(t)![0].def,'kelp');
});

test('a redraw must retain part of the original enclosure so it keeps its identity',()=>{
  const {s,a}=district();
  a.name='Jasmine';
  const before=saveSim(s);
  const order:ResizeOrder={type:'resizeExhibit',exhibit:a.id,give:[...a.tiles],take:box(s,8,4,8,8)};
  assert.match(s.apply(order).reason!,/Keep part of Jasmine/);
  assert.equal(saveSim(s),before);
});
