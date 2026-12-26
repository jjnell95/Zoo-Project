import assert from 'node:assert/strict';
import test from 'node:test';
import { field } from './fixture-people.ts';
import { SOUTH_ASIA_IDS } from '../src/content/ids.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { isNewArrival } from '../src/core/wildlife.ts';
import { bankHunter, fishingAt, FISHING_TICKS } from '../src/core/fishing.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { waterAt } from '../src/sim/world.ts';

test('grassland, forest and wetland exhibits meet the needs of the new animals',()=>{
  const park=field({freeBuild:true});
  for(const id of SOUTH_ASIA_IDS){
    assert.ok(isNewArrival(id));
    const p=newEnclosure(park,id),print=habitatPrint(park,p)!.print;
    const fit=plannedCare(park,print).get(id)!.score;
    assert.ok(fit>=97,id+' '+fit);
    const trial=tryExhibit(park,print);
    if(typeof trial==='string')assert.fail(trial);
    const {animals}=trial.sim.state,seen=new Set<string>();
    assert.ok(animals.length>=SPECIES[id].groupMin&&animals.every(a=>Math.abs(a.suitability-fit)<.01));
    for(let n=0;n<1700;n++){
      trial.step();
      for(const a of animals)seen.add(a.act);
    }
    if(id==='lion_tailed_macaque')assert.ok(seen.has('swing')&&seen.has('climb'));
    if(id==='fishing_cat'||id==='painted_stork')assert.ok(seen.has('fish')&&seen.has('swim'),id);
  }
  const plan=newEnclosure(park,'chital');
  plan.neighbors=['nilgai','blackbuck'];
  Object.assign(plan,habitatSize(plan.species,plan.shape,false,plan.neighbors));
  const herd=tryExhibit(park,habitatPrint(park,plan)!.print);
  if(typeof herd==='string')assert.fail(herd);
  for(const id of ['chital',...plan.neighbors] as const){
    const group=herd.sim.state.animals.filter(a=>a.species===id);
    assert.ok(group.length>=SPECIES[id].groupMin,id);
    assert.ok(group.every(a=>a.suitability>85),id+' '+group[0].suitability);
  }
});

test('a bank hunter watches, strikes and eats its catch across a save, without leaving dry land',()=>{
  const park=field({freeBuild:true});
  for(const id of SPECIES_IDS.filter(bankHunter)){
    const p=newEnclosure(park,id),trial=tryExhibit(park,habitatPrint(park,p)!.print);
    if(typeof trial==='string')assert.fail(trial);
    const sim=trial.sim,a=sim.state.animals[0];
    assert.equal(trial.perform(a.id,'fish'),'',id);
    for(let n=0;n<160&&a.act!=='fish';n++)trial.step();
    assert.equal(a.act,'fish',id);
    assert.equal(trial.perform(a.id,'fish'),'');
    assert.ok(trial.drink(a.id));
    const saved=loadSim(saveSim(sim));
    const twin=saved.state.animals[0];
    for(let i=0;i<FISHING_TICKS;i++){
      assert.equal(a.act,'fish',id+' at '+i);
      assert.equal(waterAt(sim.state.world,tileAt(sim,a.x,a.y)),null);
      assert.equal(waterAt(sim.state.world,tileAt(sim,a.tx,a.ty)),'fresh');
      const pose=fishingAt(a,sim.state.tick)!;
      assert.deepEqual(pose,fishingAt(twin,saved.state.tick));
      if(i===48)assert.ok(pose.bird?pose.paw===0:pose.paw>.8,id);
      if(i===63)assert.equal(pose.strike,1,id);
      if(i===82)assert.equal(habitWord(sim,a),'Caught a fish');
      if(i===95)assert.equal(pose.gulp,1,id);
      trial.step();
      saved.state.tick++;
      moveAnimals(saved);
    }
    assert.notEqual(a.act,'fish');
    assert.deepEqual(a,twin);
  }
});

test('removing the pool ends the hunt, and a grazer never offers fishing',()=>{
  const park=field({freeBuild:true});
  for(const id of ['zebra','fishing_cat'] as const){
    const trial=tryExhibit(park,habitatPrint(park,newEnclosure(park,id))!.print);
    if(typeof trial==='string')assert.fail(trial);
    const s=trial.sim,a=s.state.animals[0];
    if(id==='zebra'){assert.ok(trial.perform(a.id,'fish'));continue;}
    assert.equal(trial.perform(a.id,'fish'),'');
    for(let n=0;n<140&&a.act!=='fish';n++)trial.step();
    assert.equal(a.act,'fish');
    const change=s.apply({type:'terrain',tiles:[tileAt(s,a.tx,a.ty)],terrain:'mud'});
    assert.ok(change.ok,change.reason);
    trial.step();
    assert.equal(fishingAt(a,s.state.tick),undefined);
  }
});
