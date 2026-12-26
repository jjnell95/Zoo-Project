import assert from 'node:assert/strict';
import test from 'node:test';
import type { SpeciesId } from '../src/core/types.ts';
import { UNDERSTORY_ANIMALS } from '../src/content/ids.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { animalMonth } from '../src/sim/animals.ts';
import { queen, waitingFor } from '../src/sim/breeding.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { field } from './fixture-people.ts';

function visit(id:SpeciesId) {
  const park=field({freeBuild:true});
  const {print}=habitatPrint(park,newEnclosure(park,id))!;
  const suitability=plannedCare(park,print).get(id)!.score;
  assert.ok(suitability>98,id+' '+suitability);
  const t=tryExhibit(park,print);
  if(typeof t==='string')throw Error(t);
  for(const a of t.sim.state.animals)assert.ok(Math.abs(a.suitability-suitability)<.01);
  return t;
}

test('forest and scrub exhibits support distinctive activities as drawn',()=>{
  const invites={
    javan_rhino:['browse','eat'],sumatran_rhino:['browse','eat'],amur_leopard:['cave','Resting above the cave'],
    echidna:['dig','Digging for ants'],mole_rat:['dig','Digging for tubers'],ground_pangolin:['dig','Digging for ants'],
    pangolin:['dig','Digging for ants'],crested_porcupine:['call','Rattling quills'],
    crab_raccoon:['fish','Feeling for food in the shallows','Caught a fish'],
    raccoon:['fish','Feeling for food in the shallows','Caught a fish'],
  };
  for(const id of [...UNDERSTORY_ANIMALS,'raccoon','crested_porcupine','pangolin'] as const){
    const t=visit(id),a=t.sim.state.animals[0],[key,...expected]=invites[id];
    assert.ok(t.activities(a.id).some(q=>q.key===key),id);
    assert.equal(t.perform(a.id,key),'',id);
    for(let i=0;i<500&&expected.length;i++){
      t.step();
      if(a.act===expected[0]||habitWord(t.sim,a)===expected[0])expected.shift();
    }
    assert.deepEqual(expected,[],id);
  }
});

test('only one queen breeds in a mole-rat colony, including when pairing changes mid-litter',()=>{
  const {sim:s}=visit('mole_rat'),group=s.state.animals;
  const [dad,other]=group.filter(q=>q.sex==='m');
  const females=group.filter(q=>q.sex==='f'),first=queen(s,dad.exhibit)!;
  const next=females.find(q=>q!==first)!;
  assert.match(waitingFor(s,next),/queen/);
  ok(s,{type:'breeding',id:dad.id,partner:next.id});
  assert.equal(queen(s,dad.exhibit),next);
  const second={type:'breeding',id:first.id,partner:other.id} as const;
  assert.equal(s.preview(second).ok,false);
  for(const q of group)q.happiness=95;
  for(let i=0;i<100&&!next.pregnant;i++)animalMonth(s);
  assert.ok(next.pregnant);
  assert.equal(next.sireOfYoung,dad.id);
  ok(s,{type:'breeding',id:next.id,partner:'pause'});
  const restored=loadSim(saveSim(s));
  assert.equal(queen(restored,dad.exhibit)?.id,next.id);
  assert.equal(restored.preview(second).ok,false);
  for(let i=0;i<60;i++)animalMonth(restored);
  assert.deepEqual(restored.state.animals.filter(q=>q.pregnant).map(q=>q.id),[next.id]);
});

