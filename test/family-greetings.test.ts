import assert from 'node:assert/strict';
import test from 'node:test';
import { field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { approachMother, greets } from '../src/sim/animal-family.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { spawnAnimal, tickAnimals } from '../src/sim/animals.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';

function pair(id:SpeciesId){
  const s=field({freeBuild:true}),sp=SPECIES[id];
  yard(s,6,6,16,16,'glass_wall','savanna');
  const mum=spawnAnimal(s,id,'f',10.5,14.5);
  const child=spawnAnimal(s,id,'m',14.5,14.5,{ageYears:.18*sp.maturity,dam:mum.id});
  mum.heading=0;child.heading=Math.PI;
  mum.actUntil=40;child.actUntil=0;
  const tick=()=>{s.state.tick++;tickAnimals(s);};
  const tryToMeet=()=>approachMother(s,child,sp,[mum,child]);
  return {s,mum,child,tick,tryToMeet};
}

test('a calf approaches, both turn and greet, and a saved meeting continues naturally',()=>{
  const kinds=SPECIES_IDS.filter(greets);
  assert.ok(kinds.length>=80);
  for(const id of kinds){
    const {s,child,mum,tick}=pair(id);
    tick();
    assert.equal(child.act,'walk',id);
    assert.equal(mum.familyWith,child.id,id);
    assert.equal(child.familyWith,mum.id,id);
    const start=child.x;
    for(let i=0;i<100&&child.act==='walk';i++)tick();
    assert.equal(child.act,'social',id);
    assert.equal(mum.act,'social',id);
    assert.ok(child.x<start-1,id);
    assert.match(habitWord(s,child)!,/Nuzzling/);
    assert.match(habitWord(s,mum)!,SPECIES[id].cat?/Grooming/:/Nuzzling/);
    const saved=loadSim(saveSim(s));
    const was=child.social;
    for(let i=0;i<20;i++){tick();saved.state.tick++;tickAnimals(saved);}
    assert.ok(child.social>was);
    assert.deepEqual(saved.state.animals,s.state.animals);
    for(let i=0;i<100;i++)tick();
    assert.equal(child.familyWith,undefined);
    assert.equal(mum.familyWith,undefined);
  }
});

test('a child leaves a sleeping or unwell parent alone, and changes to the zoo end the greeting',()=>{
  const {s,mum,child,tick,tryToMeet}=pair('giraffe');
  mum.act='sleep';assert.ok(!tryToMeet());
  mum.act='idle';mum.sick='ill';assert.ok(!tryToMeet());
  mum.sick=null;child.hunger=20;assert.ok(!tryToMeet());
  child.hunger=90;assert.ok(tryToMeet());
  ok(s,{type:'moveAnimal',id:mum.id,x:13.5,y:10.5});
  tick();
  assert.ok(!child.familyWith&&!mum.familyWith);
  const other=pair('amur_tiger');
  assert.ok(other.tryToMeet());
  ok(other.s,{type:'terrain',tiles:[14*other.s.state.world.w+10],terrain:'fresh'});
  other.tick();
  assert.ok(!other.child.familyWith&&!other.mum.familyWith);
});
