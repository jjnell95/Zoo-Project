import { canopySubject,railView } from '../src/sim/canopy-view.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { flightGarden,admitted } from './fixture-aviary.ts';
import { herd,hire,must,field } from './fixture-people.ts';
import { canopyHeight, CANOPY_RISE, walkSpan } from '../src/core/aviary.ts';
import { birdStatus, walkLines } from '../src/sim/aviary.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { guestWalk } from '../src/sim/guest-walk.ts';
import { tourPassage } from '../src/sim/gallery-tour.ts';
import { trailStop } from '../src/sim/trail-planner.ts';
import { takeArea, turnPrint } from '../src/sim/blueprint.ts';
import { printCode,readPrintCode } from '../src/sim/blueprint-code.ts';
import { glassPassages } from '../src/render/view-gallery.ts';
import { birdBay,canopyLift } from '../src/render/models-aviary.ts';
import { walkable } from '../src/sim/paths.ts';

function grove(){
  const t=flightGarden(false);
  const {s,e,x,y,cmd}=t;
  herd(s,'bison',x-1.5,y-13.5,3);
  hire(s,'keeper');
  const order={...cmd,route:{...cmd.route,raised:true as const}};
  return {...t,order};
}

test('a canopy walk replants the whole clump, charges once and preserves its height in a rotated print',()=>{
  const {s,x,y,e,order}=grove(),w=s.state.world;
  const line=walkSpan(w.w,order.route);
  must(s,{type:'prop',items:[{def:'oak',x:x+2.5,y:y-11.5}]});
  const count=s.state.props.length,before=saveSim(s);
  const q=walkLines(s,e,true).find(q=>q.r.from===line[0]&&q.r.to===line.at(-1))!;
  assert.equal(q.move,1);
  const draft=tourPassage(s,e.id,order);
  assert(draft?.route.stops[0].e.aviary?.raised);
  assert.equal(saveSim(s),before);
  const charge=s.preview(order);assert(charge.ok);
  const money=s.state.money;
  must(s,order);
  assert.equal(money-s.state.money,charge.cost);
  assert.equal(s.state.props.length,count);
  assert(line.every(t=>!s.d.propsAt.get(t)?.length&&!walkable(s,t)));
  assert.equal(birdStatus(s,e),'');
  const built=saveSim(s);
  assert(s.undo().ok);assert.equal(saveSim(s),before);
  assert(s.redo().ok);assert.equal(saveSim(s),built);
  const p=takeArea(s,{x:x-6,y:y-18,w:12,h:12});
  if(typeof p==='string')return assert.fail(p);
  const print=readPrintCode(printCode(turnPrint(p.print,1,true)));
  if(typeof print==='string')return assert.fail(print);
  const park=field();
  must(park,{type:'stamp',x:24,y:22,print,rot:0,flip:false});
  assert(park.state.exhibits[0].aviary?.raised);
  const m=glassPassages(park);
  assert.equal(m.portals.size,2);assert(m.bays.every(b=>b.high));
  for(const g of [birdBay('brass',true),canopyLift('pearl')]){
    g.computeBoundingBox();assert(g.boundingBox!.max.y>CANOPY_RISE);
    assert(g.getAttribute('position').array.every(Number.isFinite));g.dispose();
  }
});

test('visitors see land animals from the deck, resume after saving and use the other lift',()=>{
  const {s,e,order,doors}=grove();
  must(s,order);
  const g=admitted(s);
  const loaded=loadSim(saveSim(s));
  assert(loaded.d.byId.exhibit(e.id)?.aviary?.raised);
  assert.equal(loaded.state.guests.find(q=>q.id===g.id)?.visit?.aviary,'watch');
  const exit=doors[g.visit!.passage!>0?1:0];
  for(let i=0;g.visit?.aviary&&i<240;i++)s.step();
  assert.equal(g.visit?.at,exit);
  assert(g.seen.includes('bison'));
  assert((e.watching?.gallery?.crossed??0)>0);
});

test('trail walkthrough takes the lift above a pond and respects closed admissions',()=>{
  const {s,e,order}=grove(),w=s.state.world;
  must(s,{type:'terrain',terrain:'fresh',tiles:[order.route.from+2]});
  must(s,order);
  const rail=trailStop(s,e.id),before=saveSim(s),trip=guestWalk(s,[rail])!;
  const p=trip.point(trip.stops[0].at);
  assert.equal(canopyHeight(w.w,e.aviary!,p.x,p.y),CANOPY_RISE);
  assert.equal(saveSim(s),before);
  must(s,{...order,route:{...order.route,closed:true}});
  const bank=guestWalk(s,[rail])!;
  const q=bank.point(bank.stops[0].at);
  assert.equal(Math.floor(q.y)*w.w+Math.floor(q.x),rail.tile);
});

test('a visitor at a stop sees past the planks and between the posts',()=>{
  const {s,e,order,x,y}=grove();
  must(s,order);
  const herd=s.d.animalsIn(e.id),px=x+.5,py=y-11.5;
  for(const [i,a] of herd.entries()){
    a.x=px;a.y=py+[.12,.4,3.2][i];
  }
  assert.equal(canopySubject(s,e,px,py)?.animal.id,herd[2].id);
  const eye=railView(px,py,true,3.2,false);
  assert(eye.y>py&&eye.y<py+.435&&Math.abs(eye.x-px)>.1);
  assert.equal(canopyHeight(s.state.world.w,order.route,eye.x,eye.y),CANOPY_RISE);
});
