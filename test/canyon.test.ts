import test from 'node:test';
import assert from 'node:assert/strict';
import canyon from '../src/content/canyon-creek.zoo.txt';
import { CANYON_ANIMALS, SPECIES } from '../src/content/index.ts';
import { FieldStars } from '../src/ui/field-stars.ts';
import { cameraRoutes, SHOWCASE } from '../src/ui/camera-routes.ts';
import { FIELD_TOTAL, momentOf } from '../src/core/field-moments.ts';
import { LIVING_GIANTS,MYTH_ANIMALS,THUNDER_ANIMALS,BLOSSOM_ANIMALS,ISLAND_ANIMALS,AURORA_ANIMALS } from '../src/content/ids.ts';
import { FIELD_ACTIONS } from '../src/core/wildlife.ts';
import { openStore } from '../src/saves.ts';
import { naturePlan, plansForRegion } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { connected } from '../src/sim/paths.ts';
import { guestWalk } from '../src/sim/guest-walk.ts';
import { trailStop, traceTrail } from '../src/sim/trail-planner.ts';
import { stations } from '../src/sim/feedings.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';

test('desert plans survive sharing and let the player request each animal’s signature movement',()=>{
  const s=field(),before=saveSim(s);
  for(const id of CANYON_ANIMALS){
    assert.ok(plansForRegion('desert').includes(id));
    const plan=habitatPrint(s,naturePlan(s,id))!;
    const print=readPrintCode(printCode(plan.print));
    if(typeof print==='string')assert.fail(print);
    const trial=tryExhibit(s,print);
    if(typeof trial==='string')assert.fail(trial);
    const residents=trial.sim.state.animals;
    assert.ok(residents.length>=SPECIES[id].groupMin);
    assert.ok(residents.every(a=>a.species===id&&a.suitability>=98),id);
    const first=residents[0];
    assert.ok(trial.activities(first.id).some(a=>a.label===FIELD_ACTIONS[id]![0]),id);
    assert.equal(trial.perform(first.id,'observe'),'',id);
    trial.step();
    const loaded=loadSim(saveSim(trial.sim));
    assert.equal(loaded.d.byId.animal(first.id)?.plan,'observe',id);
  }
  assert.equal(saveSim(s),before);
});

test('jackrabbits and quail can share a clearing while a bobcat needs a separate home',()=>{
  const s=field(),draft=naturePlan(s,'jackrabbit');
  draft.neighbors=['gambels_quail'];
  draft.groups={...draft.groups,...naturePlan(s,'gambels_quail').groups};
  const layout=habitatPrint(s,draft)!;
  assert.ok(layout.area>=layout.need);
  const trial=tryExhibit(s,layout.print);
  if(typeof trial==='string')assert.fail(trial);
  const family=trial.sim.state.animals;
  assert.deepEqual(new Set(family.map(a=>a.species)),new Set(['jackrabbit','gambels_quail']));
  assert.ok(family.every(a=>a.suitability>=90));
  assert.equal(habitatPrint(s,{...draft,neighbors:['bobcat'],groups:undefined}),null);
});

test('Canyon Creek opens with a complete walk, working talks and guests who see all four exhibits',async()=>{
  const s=loadSim(await openStore().unpack(canyon)),st=s.state;
  const trail=st.trails![0],stops=trail.stops.map(id=>trailStop(s,id));
  assert.deepEqual(new Set(stops.map(p=>s.d.animalsIn(p.id)[0].species)),new Set(CANYON_ANIMALS));
  assert.ok(traceTrail(s,stops).ready);
  assert.equal(guestWalk(s,stops)?.stops.length,4);
  st.world.path.forEach((p,t)=>{if(p)assert.ok(connected(s,t));});
  let finished=0;
  for(let i=0;i<1000;i++){
    s.step();
    finished=Math.max(finished,trail.current?.allSeen??0);
  }
  assert.ok(finished>0);
  assert.equal(st.counters.escapes+st.counters.deaths,0);
  assert.equal(stations(s).filter(b=>b.feeding?.sessions).length,2);
  const restored=loadSim(saveSim(s));
  assert.deepEqual(restored.state.trails,st.trails);
});

test('all four canyon sightings earn stars alongside the existing field book',async()=>{
  const prior=[...LIVING_GIANTS,...MYTH_ANIMALS,...THUNDER_ANIMALS,...BLOSSOM_ANIMALS,...ISLAND_ANIMALS,...AURORA_ANIMALS];
  let stored=JSON.stringify(prior);
  const shelf={getItem:()=>stored,setItem:(_key:string,value:string)=>{stored=value;}};
  const stars=new FieldStars(shelf);
  assert.equal(stars.count,prior.length);
  const s=loadSim(await openStore().unpack(canyon));
  const route=cameraRoutes(s,s.state.animals[0]).get(SHOWCASE)!;
  assert.deepEqual(new Set(route.map(a=>a.species)),new Set(CANYON_ANIMALS));
  for(const animal of route){
    const goal=momentOf(animal.species)!;
    const result=s.apply({type:'animalActivity',id:animal.id,key:goal[0]});
    assert.ok(result.ok,result.reason);
    assert.equal(stars.watch(animal,s.state.tick),undefined);
  }
  for(let i=0;i<60&&stars.count<FIELD_TOTAL;i++){
    s.step();
    for(const a of route)stars.watch(a,s.state.tick);
  }
  assert.equal(new FieldStars(shelf).count,FIELD_TOTAL);
  assert.equal(FIELD_TOTAL,prior.length+CANYON_ANIMALS.length);
});
