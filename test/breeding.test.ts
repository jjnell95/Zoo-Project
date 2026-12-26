import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';
import { colorIndex, offspringColors } from '../src/core/animal-colors.ts';
import { animalMonth, removeAnimal, spawnAnimal, tickAnimals } from '../src/sim/animals.ts';
import { waitingFor, canPair } from '../src/sim/breeding.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

const group=()=>{
  const sim=field({freeBuild:true});
  yard(sim,8,8,16,16,'glass_wall','savanna');
  const [mum,dad,other]=(['f','m','m'] as const).map((sex,i)=>
    spawnAnimal(sim,'giraffe',sex,10+i*4,12,{ageYears:SPECIES.giraffe.maturity+1}));
  for(const a of sim.state.animals)a.happiness=93;
  mum.colors=[0,1];dad.colors=[1,1];other.colors=[2,2];
  return {sim,mum,dad,other};
};

test('exclusive pairs, readiness, resting and inherited colors survive opening and saving',()=>{
  const {sim,mum,dad,other}=group();
  const cmd={type:'breeding',id:mum.id,partner:dad.id} as const;
  const before=saveSim(sim);
  assert.ok(sim.preview(cmd).ok);
  assert.equal(saveSim(sim),before);
  ok(sim,cmd);
  assert.equal(mum.breedWith,dad.id);assert.equal(dad.breedWith,mum.id);
  assert.ok(canPair(dad,mum));assert.ok(!canPair(mum,other));
  assert.deepEqual([...offspringColors(dad,mum)],[[0,50],[1,50]]);
  assert.ok(!sim.apply({...cmd,partner:other.id}).ok);
  dad.happiness=60;
  assert.match(waitingFor(sim,dad),/Happiness/);
  for(let i=0;i<80;i++)animalMonth(sim);
  assert.equal(mum.pregnant,0);
  dad.happiness=92;
  for(let i=0;i<150&&!mum.pregnant;i++)animalMonth(sim);
  assert.ok(mum.pregnant);
  assert.equal(mum.sireOfYoung,dad.id);
  const due=mum.pregnant;
  ok(sim,{type:'breeding',id:dad.id,partner:'pause'});
  const s=loadSim(saveSim(sim)),mother=s.d.byId.animal(mum.id)!;
  assert.equal(mother.breedWith,0);assert.equal(s.d.byId.animal(dad.id)!.breedWith,0);
  assert.equal(mother.pregnant,due);
  s.state.tick=due;
  for(let i=0;i<TICKS_PER_DAY;i++){tickAnimals(s);s.state.tick++;}
  const baby=s.state.animals.find(a=>a.dam===mother.id)!;
  assert.equal(baby?.sire,dad.id);
  assert.ok(offspringColors(mother,dad).has(colorIndex(baby)));
  s.state.tick+=TICKS_PER_MONTH*13;
  for(let i=0;i<60;i++)animalMonth(s);
  assert.equal(mother.pregnant,0);
  ok(s,{type:'breeding',id:mum.id,partner:'auto'});
  assert.equal(mother.breedWith,undefined);
  assert.equal(s.d.byId.animal(dad.id)!.breedWith,0);
});

test('only adults of the same species in the same exhibit can form a pair',()=>{
  const {sim,mum,dad,other}=group();
  yard(sim,28,8,10,10,'glass_wall','savanna');
  const young=spawnAnimal(sim,'giraffe','m',15,15,{ageYears:0});
  const neighbor=spawnAnimal(sim,'giraffe','m',32,12);
  const zebra=spawnAnimal(sim,'zebra','m',16,13);
  for(const partner of [young.id,neighbor.id,zebra.id,mum.id,0,-1,NaN,99999]){
    assert.ok(!sim.apply({type:'breeding',id:mum.id,partner}).ok);
  }
  ok(sim,{type:'breeding',id:young.id,partner:'pause'});
  ok(sim,{type:'breeding',id:mum.id,partner:dad.id});
  const s=loadSim(saveSim(sim));
  assert.equal(s.d.byId.animal(dad.id)!.breedWith,mum.id);
  ok(s,{type:'breeding',id:dad.id,partner:'auto'});
  assert.equal(s.d.byId.animal(mum.id)!.breedWith,undefined);
  assert.equal(s.d.byId.animal(dad.id)!.breedWith,undefined);
  removeAnimal(sim,dad.id);
  assert.equal(mum.breedWith,0);assert.ok(!canPair(mum,other));
  assert.equal(loadSim(saveSim(sim)).d.byId.animal(mum.id)!.breedWith,0);
  mum.breedWith=other.id;
  assert.equal(loadSim(saveSim(sim)).d.byId.animal(mum.id)!.breedWith,0);
});

test('a calf still inherits its father’s markings after transfer and a save during pregnancy',()=>{
  const {sim,mum,dad}=group();
  mum.colors=[0,0];dad.colors=[2,2];
  ok(sim,{type:'breeding',id:mum.id,partner:dad.id});
  for(let i=0;i<150&&!mum.pregnant;i++)animalMonth(sim);
  assert.ok(mum.pregnant);
  assert.deepEqual(mum.mateColors,[2,2]);
  removeAnimal(sim,dad.id);
  const loaded=loadSim(saveSim(sim)),mother=loaded.d.byId.animal(mum.id)!;
  loaded.state.tick=mother.pregnant;
  for(let i=0;i<TICKS_PER_DAY;i++){tickAnimals(loaded);loaded.state.tick++;}
  const calf=loaded.state.animals.find(a=>a.dam===mum.id);
  assert.equal(calf?.sire,dad.id);
  assert.deepEqual(calf?.colors,[0,2]);
  assert.equal(mother.mateColors,undefined);
});
