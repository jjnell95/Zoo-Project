import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { PATAGONIA_ANIMALS } from '../src/content/ids.ts';
import { parks } from '../src/ui/parks.ts';
import { openStore } from '../src/saves.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { connected } from '../src/sim/paths.ts';
import { editOpening } from '../src/sim/opening.ts';
import { tourChallenge } from '../src/sim/tour-challenge.ts';
import { hasAward } from '../src/sim/awards.ts';
import { inGrounds } from '../src/sim/admissions.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { readiness } from '../src/sim/readiness.ts';
import { nearestExhibit, stations } from '../src/sim/feedings.ts';
import { must } from './fixture-people.ts';

test('Southern Skies opens with staffed exhibits, connected trails and separate, replayable Ranger Days rules',async()=>{
  const p=parks.find(park=>park.name==='Southern Skies')!;
  assert.ok(p.design&&p.challenge);
  const store=openStore(),tour=loadSim(await store.unpack(p.code));
  const dayOne=saveSim(tour);
  assert.ok(tour.state.sandbox&&tour.state.freeBuild);
  assert.equal(tour.state.trails?.length,2);
  assert.equal(tour.state.design?.region,'patagonia');
  assert.equal(tour.state.growth?.target,500);
  assert.ok(PATAGONIA_ANIMALS.every(id=>tour.state.animals.some(a=>a.species===id)));
  assert.equal(new Set(stations(tour).map(b=>nearestExhibit(tour,b))).size,3);
  tour.state.world.path.forEach((v,i)=>{if(v)assert.ok(connected(tour,i),String(i));});
  for(const e of tour.state.exhibits){
    assert.deepEqual(readiness(tour,e.id)!.rows.filter(r=>!r.done).map(r=>r.text),[],e.name);
    for(const a of tour.d.animalsIn(e.id))assert.equal(e.standing?.[a.species]?.extra,'ask');
  }
  const challenge=await tourChallenge(p.code,p.challenge);
  let game=loadSim(await store.unpack(challenge));
  assert.equal(game.state.sandbox,false);
  assert.equal(game.scenario.deadlineMonths,null);
  assert.ok(game.state.freeBuild&&game.state.design?.staged);
  assert.deepEqual(game.scenario.goals.map(g=>g.kind),['exhibit_quality','ranger_pins','attendance','guest_happiness']);
  assert.equal(game.state.growth?.limit,100);
  must(game,{type:'growth',target:1000});
  for(let i=1;i<=6*TICKS_PER_MONTH;i++){
    game.step();
    if(i===3*TICKS_PER_MONTH){
      assert.ok((game.state.counters.rangerPins??0)>0);
      game=loadSim(saveSim(game));
    }
    if(i%20===0){
      assert.ok(inGrounds(game.state)<=game.state.growth!.limit);
      assert.ok(game.state.animals.every(a=>a.hunger>10&&!a.escaped));
    }
  }
  assert.equal(game.state.outcome,'won');
  assert.ok(hasAward(game.state, 'steppe'));
  assert.ok(hasAward(game.state, 'rangers'));
  assert.equal(hasAward(game.state, 'high_season'),false);
  assert.ok(game.scenario.goals.every(g=>goalProgress(game,g).done));
  assert.equal(game.state.counters.deaths,0);
  assert.equal(game.state.counters.rangerPins,game.state.buildings.find(b=>b.def==='ranger_club')?.pins);
  assert.ok(game.state.buildings.some(b=>b.def==='wildlife_studio'&&b.gallery?.length));
  const again=editOpening(game);
  assert.equal(again.state.growth?.target,500);
  assert.equal(again.state.counters.rangerPins,undefined);
  assert.equal(saveSim(loadSim(await store.unpack(p.code))),dayOne);
});
