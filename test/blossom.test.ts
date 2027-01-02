import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOSSOM_ANIMALS, BLOSSOM_PROPS, BLOSSOM_TERRAIN } from '../src/content/ids.ts';
import { EDGING_IDS, PROPS, soilType } from '../src/content/index.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { colorIndex, colorsFor, inheritColor, offspringColors } from '../src/core/animal-colors.ts';
import { momentOf, observed } from '../src/core/field-moments.ts';
import { depthOf } from '../src/core/tank-depth.ts';
import { blossomPark } from '../src/ui/parks.ts';
import { openStore } from '../src/saves.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { grown } from '../src/sim/animal-memory.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { naturePlan, plansForRegion } from '../src/sim/nature-plans.ts';
import { connected, plantedPaths } from '../src/sim/paths.ts';
import { readiness } from '../src/sim/readiness.ts';
import { stations, nearestExhibit } from '../src/sim/feedings.ts';
import { trailStop, traceTrail } from '../src/sim/trail-planner.ts';
import { birdStatus } from '../src/sim/aviary.ts';
import { doorways } from '../src/sim/gallery.ts';
import { firstGarden, gardenPaths, pathGarden } from '../src/sim/path-gardens.ts';
import { tourChallenge } from '../src/sim/tour-challenge.ts';
import { field, must } from './fixture-people.ts';

const visit=async()=>loadSim(await openStore().unpack(blossomPark.code));

test('Blossom Valley has a complete set of editable habitats, plantings and soil families',()=>{
  const s=field();
  assert.deepEqual(new Set(plansForRegion('blossom')),new Set(BLOSSOM_ANIMALS));
  assert.deepEqual(BLOSSOM_TERRAIN.map(soilType),['lawn','woodland','woodland','lawn','mud','sand','scree','fresh']);
  assert.equal(BLOSSOM_PROPS.length,18);
  assert(BLOSSOM_PROPS.every(id=>PROPS[id].appeal>0));
  for(const id of BLOSSOM_ANIMALS){
    const plan=naturePlan(s,id),p=habitatPrint(s,plan)!.print;
    const copy=readPrintCode(printCode(p));
    if(typeof copy==='string')assert.fail(copy);
    const r=tryExhibit(s,copy);
    if(typeof r==='string')assert.fail(id+' '+r);
    const st=r.sim.state,animals=st.animals;
    assert(animals.length>=2&&animals.every(a=>a.species===id&&a.suitability>=90),id);
    if(st.exhibits[0].tank)assert.equal(st.exhibits[0].salinity,'fresh');
    const target=animals[0];
    assert(!r.perform(target.id,momentOf(id)![0]),id);
    let seen=false;
    for(let i=0;i<200&&!seen;i++){
      r.step();
      seen=observed(target,st.tick,depthOf(r.sim,target.exhibit));
    }
    assert(seen,id);
  }
});

test('all four koi colors survive a portable save and each parent passes on one copy',async()=>{
  const s=await visit(),fish=s.state.animals.filter(a=>a.species==='koi');
  assert.equal(colorsFor('koi').length,4);
  assert.equal(new Set(fish.map(colorIndex)).size,4);
  const baby={...fish[0]};
  inheritColor(baby,s.state.seed,fish[2],fish[3]);
  assert.deepEqual(baby.colors,[2,3]);
  assert.deepEqual(offspringColors(baby,fish[3]),new Map([[2,50],[3,50]]));
  const re=loadSim(saveSim(s));
  assert.deepEqual(re.state.animals.filter(a=>a.species==='koi').map(a=>a.colors),fish.map(a=>a.colors));
});

test('the whole valley opens connected and each of the eight field stars can be earned on opening day',async()=>{
  const s=await visit(),st=s.state,w=st.world;
  assert(st.freeBuild&&st.sandbox&&st.design?.region==='blossom');
  assert.equal(st.exhibits.length,8);
  assert.equal(st.exhibits.filter(e=>e.aviary?.raised).length,3);
  assert.equal(st.exhibits.filter(e=>e.gallery).length,2);
  assert.equal(new Set(stations(s).map(b=>nearestExhibit(s,b))).size,4);
  assert(w.edging?.some(i=>EDGING_IDS[i-1]==='lacquer'));
  w.path.forEach((p,t)=>{if(p)assert(connected(s,t));});
  for(const e of st.exhibits){
    assert.deepEqual(readiness(s,e.id)!.rows.filter(r=>!r.done).map(r=>r.text),[],e.name);
    if(e.aviary)assert.equal(birdStatus(s,e),'');
    if(e.gallery)assert(e.viewPlan?.inside&&doorways(s,e.gallery).every(d=>d.linked&&d.open));
  }
  assert.equal(st.trails?.length,3);
  for(const t of st.trails!)assert(traceTrail(s,t.stops.map(id=>trailStop(s,id))).ready);
  const stars=BLOSSOM_ANIMALS.map(id=>st.animals.find(a=>
    a.species===id&&grown(s,a)&&(id!=='golden_pheasant'||a.sex==='m'))!);
  for(const a of stars)must(s,{type:'animalActivity',id:a.id,key:momentOf(a.species)![0]});
  const seen=new Set<string>();
  for(let i=0;i<180&&seen.size<stars.length;i++){
    s.step();
    for(const a of stars)if(observed(a,st.tick,depthOf(s,a.exhibit)))seen.add(a.species);
  }
  assert.deepEqual(seen,new Set(BLOSSOM_ANIMALS));
});

test('Spring Walk can be won by growing gardens and helping guests finish the trails',async()=>{
  const store=openStore(),p=blossomPark;
  assert(p.challenge);
  let s=loadSim(await store.unpack(await tourChallenge(p.code,p.challenge)));
  assert(!s.state.sandbox&&s.state.freeBuild&&s.state.design?.staged);
  assert(plantedPaths(s)<s.scenario.goals[0].target);
  const {cmd}=pathGarden(s,gardenPaths(s),{...firstGarden,density:'lush'});
  must(s,cmd);
  assert(plantedPaths(s)>=s.scenario.goals[0].target);
  must(s,{type:'growth',target:500});
  const crossed=new Set<number>(),complete=new Set<number>();
  for(let i=0;i<6*TICKS_PER_MONTH&&s.state.outcome==='playing';i++){
    s.step();
    for(const e of s.state.exhibits)if(e.watching?.gallery?.crossed)crossed.add(e.id);
    for(const t of s.state.trails!)if(t.current?.allSeen)complete.add(t.id);
    if(i===2*TICKS_PER_MONTH+120){
      const n=s.state.counters.trailPassports;
      s=loadSim(saveSim(s));
      assert.equal(s.state.counters.trailPassports,n);
    }
  }
  assert.equal(s.state.outcome,'won');
  assert.equal(complete.size,3);
  assert.equal(crossed.size,5);
  assert((s.state.counters.trailPassports??0)>=80);
  assert.equal(s.state.counters.escapes+s.state.counters.deaths,0);
  assert(stations(s).every(b=>b.feeding?.sessions));
  assert.equal((await visit()).state.counters.trailPassports,undefined);
});
