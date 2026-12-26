import assert from 'node:assert/strict';
import test from 'node:test';
import { bathAt } from '../src/core/elephants.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { waterAt } from '../src/sim/world.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { starterGroup } from '../src/sim/community.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';

test('a live habitat test places every group on real ground and never changes the drawing or the park',()=>{
  const s=field({freeBuild:true});
  s.state.tick=378;
  s.state.colors=['cream','teal'];
  const before=saveSim(s);
  for(const [i,id] of SPECIES_IDS.entries()){
    const plan=habitatPrint(s,newEnclosure(s,id))!.print;
    const p=turnPrint(plan,(i%4) as 0|1|2|3,i%2===0), copy=structuredClone(p);
    const trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(id+' · '+trial);
    const model=trial.sim,room=model.state.exhibits[0];
    assert.equal(model.state.animals.length,starterGroup(SPECIES[id]),id);
    for(let i=0;i<15;i++)trial.step();
    for(const a of model.state.animals){
      assert.equal(a.exhibit,room.id,id);
      assert.ok([a.x,a.y,a.z,a.heading].every(Number.isFinite),id);
    }
    assert.equal(trial.feed(),'',id);
    assert.deepEqual(p,copy,id);
    assert.deepEqual(model.state.colors,s.state.colors);
    assert.notEqual(model.state.colors,s.state.colors);
  }
  assert.equal(saveSim(s),before);
});

test('test feeding draws animals to the chosen spot without aging the zoo',()=>{
  const s=field({freeBuild:true});
  for(const id of ['zebra','amur_tiger','orca'] as const){
    const plan=newEnclosure(s,id);
    if(id==='zebra')Object.assign(plan,{width:16,depth:16,neighbors:['giraffe','eland']});
    const p=habitatPrint(s,plan)!.print,trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(trial);
    const {animals,exhibits,guests}=trial.sim.state;
    if(id==='zebra')assert.equal(new Set(animals.map(a=>a.species)).size,3);
    assert.ok(trial.feed(0));
    assert.equal(trial.feed(),'');
    const food=exhibits[0].food;
    const seen=new Set<string>();
    for(let n=0;n<260;n++){
      trial.step();
      for(const a of animals)if(a.act==='eat')seen.add(a.species);
    }
    assert.ok(exhibits[0].food<food,id);
    assert.ok(seen.has(id),id);
    assert.equal(guests.length,0);
    assert.equal(s.state.tick,0);
    assert.equal(s.state.animals.length,0);
  }
});

test('freshwater layouts keep an open approach for the group, including large animals',()=>{
  const s=field({freeBuild:true});
  for(const id of ['zebra','giraffe','eland','amur_tiger','elephant','asian_elephant','diplodocus','triceratops','brachiosaurus'] as const){
    const plan=newEnclosure(s,id);
    if(id==='giraffe')plan.water=.11;
    const p=habitatPrint(s,plan)!.print,trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(trial);
    const {animals,world}=trial.sim.state;
    assert.ok(trial.pool(),id);
    const a=animals[0];
    assert.equal(trial.drink(a.id),'',id);
    let drank=0,lifted=0,shower=0,drinkingUntil=0;
    for(let n=0;n<260;n++){
      trial.step();
      if(trial.sim.state.tick<drinkingUntil)assert.equal(a.act,'drink',id+' finishes the drink');
      if(a.act==='drink'){
        drinkingUntil=a.actUntil;
        drank++;
        assert.equal(waterAt(world,Math.floor(a.x)+Math.floor(a.y)*world.w),null);
        assert.equal(waterAt(world,Math.floor(a.tx)+Math.floor(a.ty)*world.w),'fresh');
      }
      const activity=bathAt(a,trial.sim.state.tick);
      if(!activity)continue;
      if(activity.lift>.5)lifted++;
      if(activity.spray>0){
        assert.ok(activity.lift>.98);
        assert.equal(habitWord(trial.sim,a),'Cooling off with a shower');
        shower++;
      }
    }
    assert.ok(drank>0,id);
    if(id==='elephant'||id==='asian_elephant'){
      // A few visits are just a drink, so also check the full motion at
      // a known point on the clock for both species.
      const bath={...a,act:'drink' as const,plan:'drink' as const,actUntil:100-a.id%4+1};
      assert.equal(bathAt(bath,bath.actUntil-48)?.lift,0);
      assert.equal(bathAt(bath,bath.actUntil-20)?.spray,1);
      assert.equal(bathAt(bath,bath.actUntil-9)?.spray,0);
      if(lifted)assert.ok(shower>5&&lifted>shower,id);
    }else assert.equal(shower,0);
  }
});

test('a marine pool is never offered as drinking water and moving a meal cancels the old approach',()=>{
  const s=field({freeBuild:true});
  for(const id of ['penguin','orca','amur_tiger'] as const){
    const p=habitatPrint(s,newEnclosure(s,id))!.print,trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(trial);
    const a=trial.sim.state.animals[0];
    if(id!=='amur_tiger'){
      assert.ok(!trial.pool());
      assert.ok(trial.drink(a.id));
    }
    a.plan='feed';a.act=id==='orca'?'swim':'walk';
    assert.equal(trial.feed(),'');
    assert.equal(a.plan,null);
    assert.equal(a.actUntil,trial.sim.state.tick);
  }
});
