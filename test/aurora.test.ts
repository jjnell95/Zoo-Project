import test from 'node:test';
import assert from 'node:assert/strict';
import { TANK_DEPTH } from '../src/core/types.ts';
import { AURORA_ANIMALS } from '../src/content/ids.ts';
import { tankDepth, depthOf, resizeSwim, TANK_DEPTHS } from '../src/core/tank-depth.ts';
import { momentOf, observed } from '../src/core/field-moments.ts';
import aurora from '../src/content/aurora-sound.zoo.txt';
import { openStore } from '../src/saves.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { exhibitScene, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { printCode,readPrintCode } from '../src/sim/blueprint-code.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { doorways } from '../src/sim/gallery.ts';
import { glassPassages } from '../src/render/view-gallery.ts';
import { connected } from '../src/sim/paths.ts';
import { pierRail } from '../src/render/view-edging.ts';
import { guestWalk } from '../src/sim/guest-walk.ts';
import { trailStop, traceTrail } from '../src/sim/trail-planner.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { link } from '../src/sim/path-link.ts';
import { buildingSpot } from '../src/render/view-objects.ts';
import { groundY } from '../src/core/grid.ts';
import { field, yard, must } from './fixture-people.ts';

const visit=async()=>loadSim(await openStore().unpack(aurora));

test('undoing a new depth at once puts every swimmer back exactly where it was',()=>{
  const s=field(),room=yard(s,10,15,11,9,'tank_glass','sand');
  for(const x of [13.5,15.5])spawnAnimal(s,'dolphin','f',x,18.5);
  for(let i=0;i<60;i++){
    s.step();
    const before=saveSim(s);
    must(s,{type:'tankDepth',exhibit:room.id,depth:5});
    assert.ok(s.undo().ok);
    assert.ok(saveSim(s)===before,`moment ${i}`);
  }
});

test('depth changes only the selected tank and is reversible, including above-water leaps and bottom dwellers',()=>{
  const s=field(),room=yard(s,10,15,11,9,'tank_glass','sand'),other=yard(s,21,15,9,9,'tank_glass','sand');
  const land=yard(s,32,11,8,8,'glass_wall','jungle');
  const fish=spawnAnimal(s,'manta_ray','f',14.5,18.5);
  const depth=()=>depthOf(s,room.id);
  fish.z=1.5;fish.pz=.45;fish.tz=TANK_DEPTH+.31;
  assert.equal(depth(),TANK_DEPTH);
  assert.ok(!s.apply({type:'tankDepth',exhibit:land.id,depth:3}).ok);
  assert.ok(!s.apply({type:'tankDepth',exhibit:other.id,depth:7 as 3}).ok);
  const change={type:'tankDepth',exhibit:room.id,depth:5} as const;
  assert.ok(s.preview(change).ok);
  assert.equal(depth(),TANK_DEPTH);
  must(s,change);
  assert.equal(depth(),5);
  assert.equal(tankDepth(other),TANK_DEPTH);
  const toy=buildingSpot(s,'float_toy',14,18,0);
  assert.equal(toy.y,toy.low);
  assert.equal(toy.y,groundY(s.state.world,14.5,18.5)+5-.09);
  assert.equal(fish.z,resizeSwim(1.5,TANK_DEPTH,5));
  assert.equal(fish.pz,.45);
  assert.ok(Math.abs(fish.tz-5.31)<1e-6);
  assert.ok(s.undo().ok);
  assert.equal(depth(),TANK_DEPTH);
  assert.ok(Math.abs(fish.z-1.5)<1e-6);
  assert.ok(s.redo().ok);
  assert.equal(depth(),5);
  assert.ok(!s.preview(change).ok);
  for(const n of TANK_DEPTHS){
    must(s,{type:'tankDepth',exhibit:room.id,depth:n});
    assert.equal(depthOf(loadSim(saveSim(s)),room.id),n);
    const e=s.d.byId.exhibit(room.id)!;
    const scene=exhibitScene(s,e);
    if(typeof scene==='string')assert.fail(scene);
    const p=readPrintCode(printCode(turnPrint(scene.print,1,true)));
    if(typeof p==='string')assert.fail(p);
    assert.equal(tankDepth(p.rooms[0]),n);
    const invalid=structuredClone(p);
    invalid.rooms[0].tankDepth=-1 as 3;
    assert.ok(!soundPrint(invalid));
  }
});

test('the three new plans can be shared, staffed and inhabited',()=>{
  const s=field();
  for(const id of AURORA_ANIMALS){
    const p=habitatPrint(s,naturePlan(s,id))!.print;
    const share=readPrintCode(printCode(p));
    if(typeof share==='string')assert.fail(share);
    const trial=tryExhibit(s,share);
    if(typeof trial==='string')assert.fail(id+' '+trial);
    const animals=trial.sim.state.animals;
    assert.ok(animals.length>=2);
    assert.ok(animals.every(a=>a.species===id&&a.suitability>=90),id);
    if(id==='bowhead_whale')assert.equal(tankDepth(trial.sim.state.exhibits[0]),4);
    trial.step();
  }
});

test('a deep water swim is not mistaken for a breach and every new field star is attainable',async()=>{
  const s=await visit();
  const animals=AURORA_ANIMALS.map(id=>s.state.animals.find(a=>a.species===id)!);
  const whale=animals[0];
  assert.ok(!observed({...whale,act:'play',z:3.4},0,4));
  for(const a of animals){
    const q=s.apply({type:'animalActivity',id:a.id,key:momentOf(a.species)![0]});
    assert.ok(q.ok,a.species+' '+q.reason);
  }
  const seen=new Set<string>();
  for(let i=0;i<145&&seen.size<3;i++){
    s.step();
    for(const a of animals)if(observed(a,s.state.tick,depthOf(s,a.exhibit)))seen.add(a.species);
  }
  assert.deepEqual(seen,new Set(AURORA_ANIMALS));
});

test('Aurora Sound connects the underwater route to the boardwalk and both meadows',async()=>{
  const s=await visit(),st=s.state,w=st.world,e=st.exhibits.find(e=>e.tank)!;
  assert.equal(tankDepth(e),4);
  assert.equal(e.gallery?.style,'aurora');
  assert.ok(doorways(s,e.gallery!).every(d=>d.linked));
  assert.ok(glassPassages(s).bays.every(p=>p.column===4));
  assert.ok(w.path.some((p,t)=>p&&pierRail(w,t)));
  w.path.forEach((p,t)=>{if(p)assert.ok(connected(s,t),t%w.w+','+Math.floor(t/w.w));});
  const trail=st.trails![0],stops=trail.stops.map(id=>trailStop(s,id));
  assert.ok(traceTrail(s,stops).ready);
  assert.equal(guestWalk(s,stops)?.stops.length,3);
  let completed=0,crossed=0;
  for(let i=0;i<1350;i++){
    s.step();
    completed=Math.max(completed,trail.current?.allSeen??0);
    crossed=Math.max(crossed,e.watching?.gallery?.crossed??0);
  }
  assert.ok(completed>0,'guests finish the trail');
  assert.ok(crossed>0,'guests use both gallery doors');
  assert.equal(st.counters.escapes+st.counters.deaths,0);
});

test('a boardwalk opens both connected galleries and their common arch reaches the deeper rim',()=>{
  const s=field(),w=s.state.world;
  const a=yard(s,9,10,8,7,'tank_glass','sand'),b=yard(s,17,10,8,7,'tank_glass','sand');
  for(const [room,x] of [[a,9],[b,17]] as const){
    const from=13*w.w+x;
    must(s,{type:'gallery',exhibit:room.id,gallery:{from,to:from+7,style:'aurora'}});
  }
  must(s,{type:'tankDepth',exhibit:b.id,depth:5});
  const [door]=doorways(s,a.gallery!);
  assert.ok(door.join&&!door.linked);
  const path=link(s,[door.tile],'boardwalk',false)!;
  assert.equal(path.clearing,0);
  assert.ok(path.tiles.length>0);
  must(s,{type:'path',tiles:path.tiles,path:'boardwalk'});
  assert.ok(doorways(s,a.gallery!).every(q=>q.linked));
  assert.ok(doorways(s,b.gallery!)[0].linked);
  const portals=[...glassPassages(s).portals.values()];
  assert.equal(portals.length,2);
  assert.equal(portals.find(q=>q.m.elements[12]===17)?.column,5);
  assert.ok(s.undo().ok);
  assert.equal(doorways(s,a.gallery!)[0].linked,false);
});
