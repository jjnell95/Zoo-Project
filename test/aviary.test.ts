import test from 'node:test';
import assert from 'node:assert/strict';
import { must, hire } from './fixture-people.ts';
import { admitted, flightGarden } from './fixture-aviary.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { birdNumbers,birdStatus,admitBirds } from '../src/sim/aviary.ts';
import { walkSpan,walkCost } from '../src/core/aviary.ts';
import { atPortal } from '../src/core/gallery.ts';
import { expandZoo } from '../src/sim/expand.ts';
import { people } from '../src/sim/admissions.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { connected,walkable,stepOpen } from '../src/sim/paths.ts';
import { edgeBetween,idx } from '../src/core/grid.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { pressureAt } from '../src/sim/exposure.ts';

test('construction is quoted, reversible and protects the strip without opening ordinary keeper gates',()=>{
 const {s,e,x,y,cmd,doors}=flightGarden(false),w=s.state.world;
 const before=saveSim(s),money=s.state.money,o=s.preview(cmd);
 assert(o.ok);assert.equal(o.cost,walkCost(w.w,cmd.route));assert.equal(saveSim(s),before);
 must(s,cmd);assert.equal(money-s.state.money,o.cost);
 const after=saveSim(s),from=cmd.route.from,edge=edgeBetween(w,doors[0],from);
 assert(atPortal(s,edge,e.aviary));assert.notEqual(edge,e.gate);
 assert(!s.preview({type:'moveGate',exhibit:e.id,edge}).ok);
 assert(!stepOpen(s,doors[0],from));assert(!walkable(s,from));
 assert(!s.preview({type:'prop',items:[{def:'oak',x:x+.5,y:y-11.5}]}).ok);
 assert(!s.preview({type:'terrain',tiles:[from],terrain:'fresh'}).ok);
 assert(!s.preview({type:'feedingSpot',exhibit:e.id,tile:from}).ok);
 assert(s.undo().ok);assert.equal(before,saveSim(s));assert(s.redo().ok);assert.equal(after,saveSim(s));
});

test('a real in-flight group, separated doors, retirement of the crossing, real bird sightings and peak capacity',()=>{
 const {s,e,doors}=flightGarden(),w=s.state.world;
 assert.equal(birdStatus(s,e),'');
 const g=admitted(s),branch=loadSim(saveSim(s)),count=people(g);
 const inside=walkSpan(w.w,e.aviary!);
 assert(inside.includes(g.visit!.at));
 assert(pressureAt(s,g.x,g.y,3.6,[g])>0);
 const start=s.state.tick;
 assert.equal(saveSim(s),saveSim(branch));
 let crossed=false,watched=0,touched=false;
 for(let i=0;i<390;i++){
   const x=g.x,y=g.y;
   s.step();branch.step();
   const {here,groups,capacity}=birdNumbers(s,e);
   assert(here<=capacity&&groups<=3);
   if(!crossed){
     assert(Math.hypot(g.x-x,g.y-y)<.3);
     if(g.visit?.aviary==='watch'){watched++;if(g.seen.includes('lorikeet'))touched=true;}
     if(!g.visit?.aviary){crossed=true;assert(doors.includes(g.visit!.at));}
   }
 }
 assert(watched>0&&touched&&crossed);
 assert((e.watching?.gallery?.crossed??0)>=count);
 assert((e.watching?.gallery?.saw??0)>=count);
 assert.equal(saveSim(s),saveSim(branch),'continuation from tick '+start);
});

test('a cut exit sends occupants back on foot without admitting others, undo restores the same pending visit',()=>{
 const {s,e,doors}=flightGarden(),g=admitted(s);
 const before=saveSim(s),exit=g.visit!.passage!>0?1:0;
 const ids=s.state.guests.filter(a=>a.visit?.aviary).map(a=>a.id);
 const cmd={type:'path' as const,tiles:[doors[exit]],path:null};
 must(s,cmd);assert.match(birdStatus(s,e),/both vestibules/);
 assert(s.undo().ok);assert.equal(saveSim(s),before);
 assert(s.redo().ok);
 let returned=false;
 for(let i=0;i<330;i++){
   const x=g.x,y=g.y;
   s.step();
   assert(!s.state.guests.some(a=>a.visit?.aviary&&!ids.includes(a.id)));
   if(!returned){
     assert(Math.hypot(g.x-x,g.y-y)<.3);
     if(!g.visit?.aviary){returned=true;assert.equal(g.visit!.at,doors[1-exit]);}
   }
 }
 assert(returned);assert.equal(birdNumbers(s,e).here,0);
});

test('without a valid public exit a paused edit rescues parties on connected pavement and can be undone exactly',()=>{
 for(const how of ['doors','demolish'] as const){
  const {s,e,doors}=flightGarden(),g=admitted(s),before=saveSim(s);
  must(s,how==='doors'?{type:'path',tiles:doors,path:null}:{type:'aviary',exhibit:e.id,route:null});
  assert(!g.visit!.aviary);assert(!g.visit!.off);assert(connected(s,g.visit!.at));
  assert.match(g.thought,/public path/);
  const after=saveSim(s);assert(s.undo().ok);assert.equal(saveSim(s),before);assert(s.redo().ok);assert.equal(saveSim(s),after);
 }
});

test('the bird walk closes for silence, staff, safety, a lost retreat, and an ineligible resident',()=>{
 const {s,e,cmd,adopt,x,y}=flightGarden(false);
 must(s,cmd);assert.match(birdStatus(s,e),/Adopt/);must(s,adopt);
 assert.match(birdStatus(s,e),/keeper/);const k=hire(s,'keeper');
 assert(!birdStatus(s,e));const a=s.d.animalsIn(e.id)[0];
 a.composure=17;assert.match(birdStatus(s,e),/quiet/);a.composure=98;
 must(s,{...cmd,route:{...cmd.route,closed:true}});assert.match(birdStatus(s,e),/director/);assert(s.undo().ok);
 must(s,{type:'bulldoze',what:'props',tiles:e.tiles});assert.match(birdStatus(s,e),/perch/);assert(s.undo().ok);
 assert(!birdStatus(s,e));must(s,{type:'fire',id:k.id});assert.match(birdStatus(s,e),/keeper/);
 hire(s,'keeper');spawnAnimal(s,'penguin','m',x+.5,y-15.5);
 assert.match(birdStatus(s,e),/African penguin is ineligible/);
});

test('a carried guest still trespasses and an oversize party has no permission to go in',()=>{
 const {s,e,x,y}=flightGarden();
 const g=spawnGroup(s)!;
 for(let i=0;i<50&&g.state==='arrive';i++)s.step();
 g.visit!.parties=36;
 assert(!admitBirds(s,e,g));
 g.visit!.parties=1;
 must(s,{type:'moveGuest',id:g.id,x:x+.5,y:y-11.5});
 assert.equal(g.visit?.yard?.exhibit,e.id);assert(!g.visit?.aviary);
 assert.equal(birdNumbers(s,e).here,0);
});

test('an occupied route survives expansion and inconsistent saved paths cannot send guests off it',()=>{
 const {s,e}=flightGarden(),g=admitted(s);
 const wider=expandZoo(s,96);
 const moved=wider.state.guests.find(q=>q.id===g.id)!;
 assert(moved.visit?.aviary);assert(wider.d.byId.exhibit(e.id)!.aviary);
 assert.equal(saveSim(loadSim(saveSim(wider))),saveSim(wider));
 g.path=[idx(s.state.world,2,2)];g.visit!.aviary='exit';g.state='walk';
 const restored=loadSim(saveSim(s)),out=restored.state.guests.find(q=>q.id===g.id)!;
 assert(!out.visit!.aviary);assert(connected(restored,out.visit!.at));assert(!out.path.length);
});


import { takeArea, turnPrint, printCost, soundPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { printZoo } from '../src/sim/print-zoo.ts';
import { glassPassages } from '../src/render/view-gallery.ts';
import { birdBay,birdCurtain,birdLodge } from '../src/render/models-aviary.ts';
import { field } from './fixture-people.ts';

test('a bird walk travels in a blueprint with two distinct vestibules, no visitors and a level route',()=>{
  const {s,x,y,e}=flightGarden();
  admitted(s);
  const p=takeArea(s,{x:x-6,y:y-18,w:12,h:12});
  if(typeof p==='string')return assert.fail(p);
  assert.ok(p.print.rooms[0].aviary);
  for(const rot of [0,1,2,3] as const)for(const flip of [false,true]){
    const print=readPrintCode(printCode(turnPrint(p.print,rot,flip)));
    if(typeof print==='string')return assert.fail(print);
    assert.equal(printCost(print),printCost(p.print));
    assert.equal(glassPassages(printZoo(print)).portals.size,2);
    const c=field();
    must(c,{type:'stamp',x:24,y:22,print,rot:0,flip:false});
    const room=c.state.exhibits[0];
    assert.equal(room.aviary?.style,e.aviary?.style);
    assert.equal(room.aviary?.closed,false);
    assert.equal(birdNumbers(c,room).here,0);
    assert.equal(c.state.animals.length,0);
    assert.equal(glassPassages(c).bays.length,10);
    assert.equal(glassPassages(c).portals.size,2);
    assert.ok(!walkSpan(c.state.world.w,room.aviary!).includes(room.foodAt));
  }
  const broken=structuredClone(p.print);
  broken.rooms[0].aviary!.to--;
  assert.equal(soundPrint(broken),false);
  for(const geo of [birdBay('brass'),birdLodge('lagoon'),birdCurtain()]){
    geo.computeBoundingBox();
    assert(geo.boundingBox!.max.y<1.12);
    assert(geo.boundingBox!.min.y>=-.02);
    assert(Array.from(geo.getAttribute('position').array).every(Number.isFinite));
    geo.dispose();
  }
});

test('new residents show an eligibility warning before purchase and wait until the boardwalk is empty',()=>{
  const {s,x,y,e}=flightGarden();
  const order={type:'buyAnimal' as const,sex:'m' as const,species:'penguin' as const,x:x+.5,y:y-13.5};
  const preview=s.preview(order);
  assert(preview.ok);assert.match(preview.reason!,/suspend admissions/);
  admitted(s);
  assert.match(s.apply(order).reason!,/Close admissions/);
  assert.equal(s.state.animals.length,4);
  must(s,{type:'aviary',exhibit:e.id,route:{...e.aviary!,closed:true}});
  for(let t=0;t<200&&birdNumbers(s,e).here;t++)s.step();
  assert.equal(birdNumbers(s,e).here,0);
  must(s,order);
  must(s,{type:'aviary',exhibit:e.id,route:{...e.aviary!,closed:false}});
  assert.match(birdStatus(s,e),/African penguin is ineligible/);
});
