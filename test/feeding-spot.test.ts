import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { feedingSite, openForMeals } from '../src/sim/feeding-spot.ts';
import { hungry, starved } from '../src/sim/animal-mind.ts';
import { automaticFood } from '../src/sim/exhibits.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { habitatPrint, newEnclosure, pinInSketch } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { turnPrint, soundPrint, takeArea } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { field, yard, herd, hire } from './fixture-people.ts';
import { box, ok } from './core-util.ts';

test('a slow turtle leaves enough time to cross a pond for a meal on shore',()=>{
  const s=field(),e=yard(s,8,8,20,12);
  ok(s,{type:'terrain',tiles:box(s,13,9,14,10),terrain:'fresh'});
  const [a]=herd(s,'mata_mata',24.5,14.5,1);
  a.hunger=52;a.energy=a.composure=90;e.food=3;
  ok(s,{type:'feedingSpot',exhibit:e.id,tile:idx(s.state.world,24,8)});
  // Six tiles is already most of two weeks for a turtle, so the short trip is called a little early too.
  a.hunger=62;assert.equal(starved(s,a),false);
  ok(s,{type:'feedingSpot',exhibit:e.id,tile:idx(s.state.world,12,14)});
  assert.equal(starved(s,a),true);
  a.hunger=70;
  assert.equal(hungry(s,a),false,'a long swim does not interrupt a well-fed animal');
  a.hunger=52;
  let previous=0;
  for(let t=0;t<500&&a.hunger<=52;t++){
    previous=e.food;
    s.step();
    assert.ok(a.hunger>10);
  }
  assert.equal(a.act,'eat');
  assert.ok(Math.hypot(a.x-12.5,a.y-14.5)<1);
  assert.ok(Math.abs(previous-e.food-1)<.05);
});

test('a chosen feeding spot is free, predictable and reversible, including when construction displaces it',()=>{
  const s=field(),e=yard(s,8,8,15,12),w=s.state.world;
  const site=idx(w,14,13),original=e.foodAt;
  const choose={type:'feedingSpot',exhibit:e.id,tile:site} as const;
  herd(s,'zebra',9,9,3);
  const before=saveSim(s);
  assert.ok(s.preview(choose).ok);
  assert.equal(s.preview(choose).cost,0);
  assert.equal(saveSim(s),before);
  ok(s,choose);
  assert.equal(e.foodAt,site);assert.equal(e.feedingSpot,site);
  const flight=feedingSite(s,e,site);
  assert.equal(flight.path[0],gateTiles(s,e).in);
  assert.equal(flight.path.at(-1),site);
  const copy=loadSim(saveSim(s));
  assert.equal(copy.d.byId.exhibit(e.id)?.feedingSpot,site);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);assert.equal(s.d.byId.exhibit(e.id)?.foodAt,site);
  for(const cmd of [
    {type:'terrain',tiles:[site],terrain:'fresh'} as const,
    {type:'prop',items:[{def:'acacia',x:14.5,y:13.5}]} as const,
  ]){
    if(cmd.type==='terrain')ok(s,{...cmd,tiles:[site]});
    else ok(s,{...cmd,items:[...cmd.items]});
    const current=s.d.byId.exhibit(e.id)!;
    assert.notEqual(current.foodAt,site);
    assert.equal(current.feedingSpot,site);
    assert.equal(s.preview(choose).ok,false);
    assert.ok(s.undo().ok);
    assert.equal(s.d.byId.exhibit(e.id)?.foodAt,site);
  }
  ok(s,{...choose,tile:null});
  const cleared=s.d.byId.exhibit(e.id)!;
  assert.equal(cleared.feedingSpot,undefined);
  assert.equal(cleared.foodAt,automaticFood(s,cleared));
  assert.equal(cleared.foodAt,original);
});

test('a feeding spot works for staff and residents on the other side of a long enclosure',()=>{
  const s=field(),e=yard(s,12,10,14,12),w=s.state.world;
  const t=idx(w,22,12);
  const group=herd(s,'zebra',15,14,3),worker=hire(s,'keeper',17,24);
  for(const a of group)a.hunger=32;
  let reroute=false,serving=false,arrive=false;
  for(let i=0;i<900&&!arrive;i++){
    s.step();
    if(worker.task.type==='feed'&&worker.state==='walk'&&!reroute){
      ok(s,{type:'feedingSpot',exhibit:e.id,tile:t});reroute=true;
    }
    if(worker.task.type==='feed'&&worker.task.tile===t&&worker.state==='work')serving=true;
    if(group.some(a=>a.act==='eat'&&a.hunger>60&&Math.hypot(a.x-22.5,a.y-12.5)<3))arrive=true;
  }
  assert.ok(reroute&&serving&&arrive,JSON.stringify({reroute,serving,arrive}));
});

test('a pond dividing the herd rules out spots that some members cannot reach',()=>{
  const s=field(),w=s.state.world,e=yard(s,10,10,12,10);
  ok(s,{type:'terrain',tiles:box(s,15,10,2,10),terrain:'fresh'});
  herd(s,'zebra',12,14,1);herd(s,'zebra',19,14,1);
  for(const t of [idx(w,14,13),idx(w,18,13)]){
    assert.match(feedingSite(s,e,t).reason,/cannot reach/);
    assert.equal(s.apply({type:'feedingSpot',exhibit:e.id,tile:t}).ok,false);
  }
  for(const tile of [idx(w,15,14),0,NaN,11.4,-1,1e10])
    assert.equal(s.apply({type:'feedingSpot',exhibit:e.id,tile}).ok,false);
});

test('a trial feeding can be pinned to the original sketch through every turn and mirror, with room to change the paths later',()=>{
  const s=field({freeBuild:true}),before=saveSim(s);
  for(const id of ['giraffe','dolphin','amur_tiger'] as const)for(const flip of [false,true])for(const turn of [0,1,2,3] as const){
    const p=newEnclosure(s,id);p.family=true;p.walk='corner';
    const draft=turnPrint(habitatPrint(s,p)!.print,turn,flip);
    const trial=tryExhibit(s,draft);
    if(typeof trial==='string')assert.fail(trial);
    assert.equal(trial.feed(),'');
    const meal=trial.mealSite();
    assert.ok(meal.tile!==undefined,meal.reason);
    p.feedingSpot=pinInSketch(s,p,draft,turn,flip,meal.tile);
    assert.ok(p.feedingSpot);
    const target=turnPrint(habitatPrint(s,p)!.print,turn,flip);
    assert.equal(target.rooms[0].feedingSpot,meal.tile);
    p.walk='ring';
    const layout=habitatPrint(s,p)!;
    const print=readPrintCode(printCode(turnPrint(layout.print,turn,flip)));
    if(typeof print==='string')assert.fail(print);
    assert.ok(print.rooms[0].feedingSpot!==undefined);
    const built=tryExhibit(s,print);
    if(typeof built==='string')assert.fail(built);
    const live=built.sim,ex=live.state.exhibits[0],w=live.state.world;
    assert.equal(ex.foodAt,ex.feedingSpot);
    assert.ok(openForMeals(live,ex,ex.foodAt));
    const x=Math.floor((w.w-print.w)/2),y=Math.floor((w.h-print.h)/2);
    const photo=takeArea(live,{x,y,w:print.w,h:print.h,exhibit:ex.id});
    if(typeof photo==='string')assert.fail(photo);
    assert.equal(photo.print.rooms[0].feedingSpot,print.rooms[0].feedingSpot);
  }
  assert.equal(saveSim(s),before);
});

test('a corrupted feeding location cannot be imported',()=>{
  const s=field({freeBuild:true}),p=habitatPrint(s,newEnclosure(s,'lion'))!.print;
  for(const t of [p.w*p.h,p.path.findIndex(Boolean),Math.floor(p.plants[0].y)*p.w+Math.floor(p.plants[0].x)]){
    const draft=structuredClone(p);draft.rooms[0].feedingSpot=t;
    assert.ok(!soundPrint(draft));
    assert.equal(typeof readPrintCode(printCode(draft)),'string');
  }
});

test('work elsewhere in the zoo leaves a chosen feeding spot alone while a resident is somewhere awkward',()=>{
  const s=field(),w=s.state.world,e=yard(s,10,10,12,10),site=idx(w,14,13);
  ok(s,{type:'terrain',tiles:box(s,18,10,1,10),terrain:'fresh'});
  const [a]=herd(s,'zebra',12,14,1);
  ok(s,{type:'feedingSpot',exhibit:e.id,tile:site});
  a.x=a.px=20.5;a.y=a.py=14.5;                                  // it has crossed to the far bank, and will come back
  assert.match(feedingSite(s,e,site).reason,/cannot reach/);
  ok(s,{type:'prop',items:[{def:'oak',x:4.5,y:4.5,rot:0,scale:1}]});
  assert.equal(s.d.byId.exhibit(e.id)!.foodAt,site);
  // Work inside still asks again, and taking that back puts the spot back even though the animal is where it was.
  ok(s,{type:'prop',items:[{def:'oak',x:16.5,y:17.5,rot:0,scale:1}]});
  assert.notEqual(s.d.byId.exhibit(e.id)!.foodAt,site);
  assert.ok(s.undo().ok);
  assert.equal(s.d.byId.exhibit(e.id)!.foodAt,site);
});
