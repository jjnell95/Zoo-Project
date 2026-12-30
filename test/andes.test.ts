import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { parks } from '../src/ui/parks.ts';
import { openStore } from '../src/saves.ts';
import { readiness } from '../src/sim/readiness.ts';
import { nearestExhibit, stations } from '../src/sim/feedings.ts';
import { tourChallenge } from '../src/sim/tour-challenge.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { sightingStats } from '../src/sim/visiting.ts';
import { STYLES } from '../src/content/architecture.ts';
import { ANDEAN_ANIMALS, ANDES_VENUES } from '../src/content/ids.ts';
import { SPECIES, SPECIES_IDS, TERRAIN } from '../src/content/index.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { naturePlan, planRegion, plansForRegion } from '../src/sim/nature-plans.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { wetAt, tileAt } from '../src/sim/animal-nav.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { glasshouseBonus, shoreMatches } from '../src/sim/garden-visits.ts';
import { field, build, must, pave, smallZoo } from './fixture-people.ts';

test('Andes and Pacific plans match distinct species and all have an activity, food and young',()=>{
  const park=field({freeBuild:true}),original=saveSim(park);
  const labels=new Set<string>();
  for(const id of ANDEAN_ANIMALS){
    assert.ok(animalGroups(SPECIES[id]).includes('Andes & Pacific'));
    assert.equal(SPECIES_IDS.filter(q=>SPECIES[q].latin===SPECIES[id].latin).length,1);
    assert.equal(planRegion(id),'andes');
    assert.ok(plansForRegion('andes').includes(id));
    const recipe=naturePlan(park,id),layout=habitatPrint(park,recipe);
    assert.ok(layout&&layout.area>=layout.need,id);
    const print=readPrintCode(printCode(layout.print));
    if(typeof print==='string')assert.fail(print);
    const t=tryExhibit(park,print);
    if(typeof t==='string')assert.fail(t);
    const family=t.sim.state.animals;
    assert.ok(family.some(a=>a.adoptedYoung),id);
    assert.ok(family.every(a=>a.species===id&&a.suitability>=98),id);
    const beach=id==='south_american_sea_lion';
    if(beach||id==='chilean_flamingo'){
      assert.ok(print.soil.some(soil=>soil&&TERRAIN[soil].water==='salt'));
      assert.ok(!t.sim.state.exhibits[0].tank);
    }
    const a=family.find(q=>!wetAt(t.sim,tileAt(t.sim,q.x,q.y)))??family[0];
    const moves=t.activities(a.id);
    if(id==='kodkod'||id==='southern_viscacha')assert.ok(moves.some(m=>m.key==='slab'),id);
    if(id==='huemul')assert.ok(moves.some(m=>m.key==='browse'));
    const key=beach?'haul':'observe',watch=moves.find(m=>m.key===key);
    assert.ok(watch,id);
    labels.add(watch.label);
    assert.equal(t.perform(a.id,key),'',id);
    for(let i=0;i<25;i++)t.step();
    assert.equal(a.plan,key,id);
    const saved=loadSim(saveSim(t.sim));
    assert.equal(saved.d.byId.animal(a.id)?.plan,key,id);
    assert.equal(t.feed(),'',id);
    const ate=new Set<number>();
    for(let i=0;i<900&&ate.size<family.length;i++){
      t.step();
      for(const q of family)if(q.act==='eat')ate.add(q.id);
    }
    assert.equal(ate.size,family.length,'Reachable meals for every '+id);
  }
  assert.equal(labels.size,ANDEAN_ANIMALS.length);
  assert.equal(saveSim(park),original);
});

test('Each direction of the glasshouse walk earns a full border of six different plants',()=>{
  for(const rot of [0,1,2,3] as const){
    const s=field({freeBuild:true});
    const b=build(s,'cloud_glasshouse',35,20);
    assert.equal(glasshouseBonus(s,b),0);
    must(s,{type:'place',place:'glasshouse_walk',rot,x:15,y:15});
    const house=s.state.buildings.find(q=>q.def==='cloud_glasshouse'&&q!==b)!;
    assert.equal(glasshouseBonus(s,house),6);
  }
});

test('Guest parties use all five valley facilities at a busy zoo without disposable wrappers',()=>{
  const s=smallZoo({services:false,opts:{freeBuild:true}});
  const {x,y}=s.state.entrance;
  pave(s,x-9,y-34,19,1);
  const buildings=[
    build(s,'valley_market',x-3,y-37),
    build(s,'cloud_glasshouse',x+1,y-37),
    build(s,'tide_lab',x-3,y-17,3),
    build(s,'spring_washrooms',x+2,y-7,1),
    build(s,'orchid_court',x+2,y-18,1)
  ];
  must(s,{type:'crowd',size:'packed'});
  let refill=false;
  for(let i=0;i<1450;i++){
    s.step();
    for(const g of s.state.guests){
      if(g.visit?.bottle===32)refill=true;
      assert.equal(g.visit?.snack,0);
    }
    assert.ok(!s.state.world.litter.some(Boolean));
  }
  for(const b of buildings)assert.ok(b.used>0,b.def);
  assert.ok(refill);
  const g=s.state.guests[0];
  g.seen=['huemul','kodkod'];
  assert.equal(shoreMatches(g),0);
  g.seen.push('chilean_flamingo','south_american_sea_lion');
  assert.equal(shoreMatches(g),2);
});

test('Garden Festival is winnable with all six families fed and all five new venues in use',async()=>{
  const park=parks.find(p=>p.name==='Andean Gardens')!,store=openStore();
  assert.ok(park.design&&park.challenge);
  const original=loadSim(await store.unpack(park.code));
  assert.equal(original.state.animals.length,park.animals);
  assert.deepEqual(new Set(original.state.animals.map(a=>a.species)),new Set(ANDEAN_ANIMALS));
  for(const e of original.state.exhibits)
    assert.deepEqual(readiness(original,e.id)!.rows.filter(r=>!r.done).map(r=>r.text),[],e.name);
  assert.equal(stations(original).filter(b=>nearestExhibit(original,b)).length,3);

  let game=loadSim(await store.unpack(await tourChallenge(park.code,park.challenge)));
  assert.ok(game.state.freeBuild&&game.state.design?.staged);
  assert.equal(game.scenario.deadlineMonths,null);
  const fed=new Set<number>(), used=new Set<string>(), seen=new Set<number>();
  assert.ok(!goalProgress(game,game.scenario.goals[0]).done);
  for(const [i,def] of ['valley_market','tide_lab'].entries()){
    const b=game.state.buildings.find(q=>q.def===def)!, style=STYLES[i+1];
    must(game,{type:'renovate',building:b.id,coat:style.paint,facade:{...style.facade}});
  }
  assert.ok(goalProgress(game,game.scenario.goals[0]).done);
  must(game,{type:'growth',target:1000});
  for(let i=1;i<=6*TICKS_PER_MONTH;i++){
    game.step();
    for(const a of game.state.animals)if(a.act==='eat')fed.add(a.id);
    if(i%TICKS_PER_MONTH===0){
      for(const b of game.state.buildings)if(b.used>0)used.add(b.def);
      for(const e of game.state.exhibits)if(sightingStats(e.watchingLast).saw)seen.add(e.id);
      if(i===TICKS_PER_MONTH*2)game=loadSim(saveSim(game));
    }
  }
  assert.equal(game.state.counters.deaths,0);
  assert.ok(original.state.animals.every(a=>fed.has(a.id)));
  assert.deepEqual(ANDES_VENUES.filter(id=>!used.has(id)),[]);
  assert.ok(original.state.exhibits.every(e=>seen.has(e.id)));
  assert.equal(game.state.outcome,'won');
  assert.equal(original.state.growth?.target,500);
});
