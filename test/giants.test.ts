import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVING_GIANTS, MYTH_ANIMALS, THUNDER_ANIMALS } from '../src/content/ids.ts';
import { momentOf, observed } from '../src/core/field-moments.ts';
import { depthOf } from '../src/core/tank-depth.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { birdStatus } from '../src/sim/aviary.ts';
import { doorways } from '../src/sim/gallery.ts';
import { firstGarden, gardenPaths, pathGarden } from '../src/sim/path-gardens.ts';
import { connected } from '../src/sim/paths.ts';
import { readiness } from '../src/sim/readiness.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { tourChallenge } from '../src/sim/tour-challenge.ts';
import { trailStop, traceTrail } from '../src/sim/trail-planner.ts';
import { fieldSubject } from '../src/ui/camera-routes.ts';
import { mythicPark, riverPark, thunderPark } from '../src/ui/parks.ts';
import { must } from './fixture-people.ts';

for(const [park,ids] of [[mythicPark,MYTH_ANIMALS],[thunderPark,THUNDER_ANIMALS],[riverPark,LIVING_GIANTS]] as const){
  test(park.name+' opens every passage and offers each field star',async()=>{
    const s=loadSim(await openStore().unpack(park.code)),st=s.state;
    assert.deepEqual(new Set(st.animals.map(a=>a.species)),new Set<string>(ids));
    st.world.path.forEach((p,t)=>{if(p)assert(connected(s,t));});
    for(const e of st.exhibits){
      assert.deepEqual(readiness(s,e.id)!.rows.filter(r=>!r.done).map(r=>r.text),[],e.name);
      if(e.tank)assert(e.gallery&&e.viewPlan?.inside&&doorways(s,e.gallery).every(d=>d.linked&&d.open));
      else assert(e.aviary?.raised&&!birdStatus(s,e));
    }
    assert.equal(st.trails?.length,3);
    for(const t of st.trails!)assert(traceTrail(s,t.stops.map(id=>trailStop(s,id))).ready);
    const stars=ids.map(id=>fieldSubject(s,id)!);
    for(const a of stars)must(s,{type:'animalActivity',id:a.id,key:momentOf(a.species)![0]});
    const seen=new Set<string>();
    for(let i=0;i<250&&seen.size<stars.length;i++){
      s.step();
      for(const a of stars)if(observed(a,st.tick,depthOf(s,a.exhibit)))seen.add(a.species);
    }
    assert.deepEqual(seen,new Set<string>(ids));
  });

  test(park.name+' challenge counts crossings and can be won after reloading',async()=>{
    const store=openStore(),challenge=park.challenge!;
    let s=loadSim(await store.unpack(await tourChallenge(park.code,challenge)));
    const first=challenge.tasks[0];
    if(first.species){
      const herd=s.state.animals.filter(a=>a.species===first.species);
      for(let k=herd.length;k<first.target;k++){
        const {x,y}=herd[0];
        must(s,{type:'buyAnimal',species:first.species,x,y,sex:'f'});
      }
    }else{
      must(s,pathGarden(s,gardenPaths(s),{...firstGarden,density:'lush',style:'orchid'}).cmd);
    }
    must(s,{type:'growth',target:460});
    const crossed=new Set<number>(),finished=new Set<number>();
    for(let i=0;i<7*TICKS_PER_MONTH&&s.state.outcome==='playing';i++){
      s.step();
      for(const e of s.state.exhibits)if(e.watching?.gallery?.crossed)crossed.add(e.id);
      for(const t of s.state.trails!)if(t.current?.allSeen)finished.add(t.id);
      if(i===TICKS_PER_MONTH+100){
        const {glassCrossings,raisedCrossings}=s.state.counters;
        s=loadSim(saveSim(s));
        assert.equal(s.state.counters.glassCrossings,glassCrossings);
        assert.equal(s.state.counters.raisedCrossings,raisedCrossings);
      }
    }
    assert.equal(s.state.outcome,'won');
    assert.equal(crossed.size,ids.length);
    assert.equal(finished.size,3);
    assert.equal(s.state.counters.escapes+s.state.counters.deaths,0);
  });
}
