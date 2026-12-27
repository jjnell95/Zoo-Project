import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { field } from './fixture-people.ts';
import { TICKS_PER_MONTH, type SpeciesId } from '../src/core/types.ts';
import { regionalAnimals } from '../src/content/regions.ts';
import { openStore } from '../src/saves.ts';
import { loadSim, saveSim, createSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { editOpening } from '../src/sim/opening.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { parkLandscape, parks } from '../src/ui/parks.ts';
import { readDesignFile } from '../src/ui/design-file.ts';

const park=parks.find(p=>p.name==='Wildwood Reserve')!;
function trial(id:SpeciesId) {
  const p=readPrintCode(readFileSync('docs/wildwood/'+id.replaceAll('_','-')+'.blueprint.txt','utf8').trim());
  if(typeof p==='string')assert.fail(p);
  const t=tryExhibit(field({freeBuild:true}),p);
  if(typeof t==='string')assert.fail(t);
  return t;
}

test('The blank landscape, separate exhibits, staffed building plan and live Wildwood tour agree',async()=>{
  const d=await parkLandscape(park);
  assert.deepEqual(d,readDesignFile(readFileSync('docs/Wildwood-Reserve.zoodesign.json','utf8')));
  const blank=createSim(customGame(d,true));
  assert.equal(blank.state.exhibits.length+blank.state.animals.length,0);
  assert.ok(blank.state.planning&&blank.state.props.length);
  const live=loadSim(await openStore().unpack(park.code));
  const plan=editOpening(live),st=plan.state;
  assert.deepEqual(st.design,d);
  assert.ok(st.planning&&st.staff.length&&!st.tick);
  st.world.path.forEach((p,t)=>{if(p)assert.ok(connected(plan,t));});
  const ids=regionalAnimals(d);
  assert.equal(ids.length,15);
  assert.deepEqual(new Set(st.animals.map(a=>a.species)),new Set(ids));
  for(const id of ids){
    const e=st.exhibits.find(e=>e.intended===id)!;
    assert.ok(viewSpots(plan,e.id).length>=3,id);
    const sketch=naturePlan(blank,id),made=habitatPrint(blank,sketch);
    assert.ok(made,id);
    assert.equal(printCode(made.print),readFileSync('docs/wildwood/'+id.replaceAll('_','-')+'.blueprint.txt','utf8').trim());
    // The group in a working drawing must be independent of the library.
    const group=sketch.groups![id]!,adults=group.females;
    group.females++;
    assert.equal(naturePlan(blank,id).groups![id]?.females,adults);
    const t=trial(id);
    assert.equal(t.sim.state.exhibits[0].name,e.name);
    const expected=plan.d.animalsIn(e.id).map(a=>[a.species,a.sex,!!a.adoptedYoung]);
    assert.deepEqual(t.sim.state.animals.map(a=>[a.species,a.sex,!!a.adoptedYoung]),expected);
    assert.ok(t.sim.state.animals.every(a=>a.suitability>=98),id);
  }
  for(let i=0;i<TICKS_PER_MONTH;i++)live.step();
  assert.equal(live.state.counters.escapes,0);
  assert.equal(live.state.counters.deaths,0);
  assert.equal(saveSim(editOpening(live))===saveSim(plan),true);
});

test('The fly, climb and graze invitations use real, persistent routes and leave previews unchanged',()=>{
  for(const [species,key,action] of [
    ['great_grey_owl','flight','perch'],['binturong','climb','climb'],['addax','graze','eat'],['fallow_deer','graze','eat'],
  ] as const){
    const t=trial(species),s=t.sim,a=s.state.animals[1],cmd={type:'animalActivity',key,id:a.id} as const;
    assert.ok(t.activities(a.id).some(q=>q.key===key),species);
    const before=saveSim(s),check=s.preview(cmd);
    assert.ok(check.ok,check.reason);
    assert.equal(saveSim(s)===before,true);
    assert.ok(s.apply(cmd).ok);
    if(key==='flight')assert.ok(a.flight&&a.tz>0);
    const copy=loadSim(saveSim(s)),b=copy.d.byId.animal(a.id)!;
    for(let step=0;step<160&&a.act!==action;step++){
      s.step();copy.step();
      assert.deepEqual(a,b);
    }
    assert.equal(a.act,action,species);
    if(key==='flight')assert.ok(a.z>0);
    if(key==='climb')assert.ok(a.aloft);
    if(key==='graze')assert.equal(a.plan,'graze');
  }
});
