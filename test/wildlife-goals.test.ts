import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, readDesign, type Task } from '../src/content/zoo-design.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY, type Sim } from '../src/core/types.ts';
import { checkGoals, goalProgress } from '../src/sim/goals.ts';
import { customGame } from '../src/sim/designer.ts';
import { createSim, saveSim, loadSim } from '../src/sim/sim.ts';
import { fence, ok } from './core-util.ts';
import { herd } from './fixture-people.ts';

function zoo(...tasks:Task[]){
  const d={...newDesign(),tasks,terrain:'plain' as const,water:0,hills:0,trees:0};
  assert.deepEqual(readDesign(d),d);
  const s=createSim(customGame(d));
  fence(s,4,4,15,16,'moat');
  return s;
}
const progress=(s:Sim,i=0)=>goalProgress(s,s.scenario.goals[i]);

test('mixed exhibits count compatible communities only when every resident has a good habitat',()=>{
  const s=zoo({kind:'mixed_exhibits',target:1});
  const zebras=herd(s,'zebra',8,7,4);
  zebras.forEach(a=>a.suitability=98);
  assert.equal(progress(s).value,0);
  const giraffes=herd(s,'giraffe',12,13,2);
  giraffes.forEach(a=>a.suitability=80);
  assert.equal(progress(s).value,1);
  giraffes[0].suitability=79.9;
  assert.equal(progress(s).value,0);
  giraffes[0].suitability=87;
  herd(s,'lion',11,16,1)[0].suitability=98;
  assert.equal(progress(s).value,0);
});

test('a conservation challenge counts species, requires their welfare and holds exhibit quality for a month',()=>{
  const s=zoo({kind:'endangered_species',target:1},{kind:'exhibit_quality',target:90});
  const tigers=herd(s,'amur_tiger',8,7,2);
  tigers.forEach(a=>a.suitability=95);
  assert.equal(progress(s).value,1);
  tigers[0].suitability=79;
  assert.equal(progress(s).value,0);
  tigers[0].suitability=95;
  const home=s.state.exhibits[0];
  home.quality=91;
  for(let day=1;day<DAYS_PER_MONTH;day++)checkGoals(s);
  assert.equal(progress(s,1).done,false);
  assert.equal(s.state.outcome,'playing');
  checkGoals(s);
  assert.equal(s.state.outcome,'won');
});

test('species goals remember births after a transfer and ignore imported young and other species',()=>{
  const s=zoo({kind:'births',species:'zebra',target:1},{kind:'births',species:'lion',target:1},
    {kind:'animal_happiness',species:'lion',target:80});
  ok(s,{type:'buyAnimal',species:'zebra',x:8,y:8,sex:'f',group:true,family:true});
  assert.equal(progress(s).value,0);
  assert.equal(progress(s,2).value,0);
  const mum=s.state.animals.find(a=>a.sex==='f'&&!a.adoptedYoung)!;
  const dad=s.state.animals.find(a=>a.sex==='m'&&!a.adoptedYoung)!;
  mum.pregnant=1;mum.sireOfYoung=dad.id;
  for(let t=0;t<=TICKS_PER_DAY;t++)s.step();
  assert.equal(progress(s).value,1);
  assert.equal(progress(s,1).value,0);
  const child=s.state.animals.find(a=>a.dam&&!a.adoptedYoung)!;
  ok(s,{type:'transferAnimal',id:child.id});
  const back=loadSim(saveSim(s));
  assert.deepEqual(back.state.counters.birthsBySpecies,{zebra:1});
  assert.equal(progress(back).value,1);
  assert.equal(progress(back,1).value,0);
  const file=JSON.parse(saveSim(back));
  file.rest.counters.birthsBySpecies={lion:9382,zebra:-1,none:1};
  assert.equal(loadSim(JSON.stringify(file)).state.counters.birthsBySpecies,undefined);
});

test('species filters are optional on happiness and births and reject unknown animals',()=>{
  for(const kind of ['births','animal_happiness']){
    const d={...newDesign(),tasks:[{kind,target:15}]};
    assert.ok(readDesign(d));
    assert.equal(readDesign({...d,tasks:[{kind,target:15,species:'invented'}]}),undefined);
  }
});
