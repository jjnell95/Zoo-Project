import test from 'node:test';
import assert from 'node:assert/strict';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { AQUARIA_ANIMALS } from '../src/content/ids.ts';
import { PROPS, SPECIES } from '../src/content/index.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { growsOn } from '../src/core/roots.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { compatible, plannedArrival } from '../src/sim/community.ts';
import { habitatPrint,newEnclosure } from '../src/sim/habitat-print.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { reefPalette } from '../src/sim/reef.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { rigOf } from '../src/render/animals.ts';

test('a freshwater aquarium or deep ocean survives construction, a portable copy and the test zoo',()=>{
  for(const id of AQUARIA_ANIMALS){
    const s=field({freeBuild:true}),p=newEnclosure(s,id),draft=habitatPrint(s,p)!;
    const water=SPECIES[id].salinity!;
    const menu=reefPalette(s,p,draft);
    assert.ok(menu.length);
    assert.equal(menu.some(b=>b.key==='lake'),id==='axolotl');
    const reef=arrangeReef(s,p,draft,'islets');
    assert.ok(typeof reef!=='string',String(reef));
    const b=readPrintCode(printCode(turnPrint(reef.layout.print,1,true)));
    if(typeof b==='string')assert.fail(b);
    assert.equal(b.rooms[0].salinity,water);
    assert.ok(b.plants.length);
    for(const plant of b.plants)assert.equal(growsOn(PROPS[plant.def],water,true),true);
    assert.ok(plannedCare(s,b).get(id)!.score>95);
    const trial=tryExhibit(s,b);
    if(typeof trial==='string')assert.fail(trial);
    ok(s,{type:'stamp',print:b,x:5,y:5,rot:0});
    assert.equal(s.state.exhibits[0].salinity,water);
    const {cmd,reason}=plannedArrival(s,s.state.exhibits[0],id);
    assert.ok(cmd,reason);ok(s,cmd);
    const key=id==='axolotl'?'fins':'lure',a=trial.sim.state.animals[0];
    if(id==='anglerfish'){
      const male=trial.sim.state.animals.find(q=>q.sex==='m')!;
      assert.equal(a.sex,'f');
      assert.ok(bodyFor(trial.sim,male).fore < bodyFor(trial.sim,a).fore*.42);
      assert.ok(rigOf(id,false,false).byName.has('beacon'));
      assert.ok(!rigOf(id,true,false).byName.has('beacon'));
      assert.ok(!trial.activities(male.id).some(o=>o.key===key));
    }
    assert.equal(trial.perform(a.id,key),'');
    const live=s.state.animals[0];
    const command={type:'animalActivity',id:live.id,key} as const;
    const before=saveSim(s);
    assert.ok(s.preview(command).ok);
    assert.equal(saveSim(s),before);
    ok(s,command);
    for(let i=0;i<14;i++){trial.step();s.state.tick++;moveAnimals(s);}
    assert.equal(a.act,key==='lure'?'sit':'swim');
    const copy=loadSim(saveSim(s));
    assert.equal(copy.state.exhibits[0].salinity,water);
    for(let i=0;i<320;i++)for(const park of [copy,s]){park.state.tick++;moveAnimals(park);}
    const pose=(q:typeof a)=>[q.x,q.y,q.z,q.act,q.plan,q.colors];
    assert.deepEqual(s.state.animals.map(pose),copy.state.animals.map(pose));
    assert.equal(trial.feed(),'');
    const fed=new Set<number>(),moves=new Set<string>();
    for(let i=0;i<1600;i++){
      trial.step();
      for(const q of trial.sim.state.animals){
        moves.add(q.act);
        if(q.act==='eat')fed.add(q.id);
      }
    }
    assert.equal(fed.size,trial.sim.state.animals.length,id);
    if(id!=='anglerfish')assert.ok(moves.has('walk')&&moves.has('swim'),id);
  }
});

test('axolotls are freshwater amphibians and the two kinds of anglerfish are predators',()=>{
  const tags=animalGroups(SPECIES.axolotl);
  assert.ok(tags.includes('Amphibians')&&tags.includes('Freshwater'));
  for(const id of ['anglerfish','frogfish'] as const){
    assert.ok(animalGroups(SPECIES[id]).includes('Bony fish'));
    assert.ok(!compatible('axolotl',id));
    assert.ok(!compatible('clownfish',id));
  }
});
