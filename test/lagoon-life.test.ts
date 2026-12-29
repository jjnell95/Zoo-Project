import test from 'node:test';
import assert from 'node:assert/strict';
import type { SpeciesId } from '../src/core/types.ts';
import { LAGOON_ANIMALS, REEF_FISH } from '../src/content/ids.ts';
import { PROPS, SPECIES } from '../src/content/index.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { spawnAnimal, moveAnimals } from '../src/sim/animals.ts';
import { spinnerRoll } from '../src/core/breach.ts';
import { planActivity } from '../src/sim/animal-activities.ts';
import { soundPrint } from '../src/sim/blueprint.ts';
import { plannedArrival, starterGroup } from '../src/sim/community.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { bedRadius, tankBed } from '../src/sim/tank-bed.ts';
import { Bench } from './fixture-animals.ts';
import { field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('the new reef and river residents have planted homes, fresh or salt water and the advertised groups',()=>{
  const s=field({freeBuild:true});
  for(const id of [...LAGOON_ANIMALS,...REEF_FISH]){
    const sp=SPECIES[id],p=newEnclosure(s,id),layout=habitatPrint(s,p)!;
    assert.ok(soundPrint(layout.print),id);
    assert.ok(layout.print.plants.some(v=>PROPS[v.def].kind==='aquatic'),id);
    assert.equal(animalGroups(sp).includes('Freshwater'),sp.salinity==='fresh',id);
    assert.ok(plannedCare(s,layout.print).get(id)!.score>=95,id);
    const trial=tryExhibit(s,layout.print);
    assert.ok(typeof trial!=='string',id+' '+trial);
    const e=trial.sim.state.exhibits[0];
    assert.ok(e.tank,id);
    assert.equal(e.salinity,sp.salinity,id);
    assert.equal(trial.sim.state.animals.length,starterGroup(sp),id);
    for(let i=0;i<83;i++)trial.step();
    for(const a of trial.sim.state.animals){
      assert.ok(Number.isFinite(a.x+a.y+a.z+a.heading),id);
      assert.ok(!a.escaped&&a.exhibit===e.id,id);
    }
  }
});

test('freshwater and reef communities survive a build, adoption and reload with every species present',()=>{
  for(const ids of [
    ['discus','blue_ram','cardinal_tetra'],
    ['yellow_tang','blue_tang','cleaner_wrasse'],
    ['emperor_angelfish','powder_blue_tang','foxface'],
    ['firefish','sixline_wrasse','banggai_cardinal'],
  ] as SpeciesId[][]){
    const s=field({freeBuild:true}),p=newEnclosure(s,ids[0]);
    p.neighbors=ids.slice(1);
    Object.assign(p,habitatSize(p.species,p.shape,false,p.neighbors));
    ok(s,{type:'stamp',print:habitatPrint(s,p)!.print,x:6,y:6,rot:0});
    const w=loadSim(saveSim(s)),e=w.state.exhibits[0];
    assert.deepEqual(e.community,ids);
    for(const id of ids){
      const {cmd,reason}=plannedArrival(w,e,id);
      assert.ok(cmd,reason);
      ok(w,cmd);
    }
    const saved=loadSim(saveSim(w));
    for(const id of ids){
      assert.equal(saved.d.animalsIn(e.id).filter(a=>a.species===id).length,starterGroup(SPECIES[id]));
    }
  }
});

test('a swimmer can pass inside one side of a planted tile, turn away or rise over a reef head',()=>{
  const s=new Bench();
  s.yard(6,6,14,12,'tank_glass','sand');
  const a=spawnAnimal(s,'yellow_tang','m',10.28,10.26);
  const body=bodyFor(s,a);
  a.z=.02;a.heading=0;
  const p=s.prop('brain_coral',10.84,10.82);
  s.rebuild();
  assert.ok(bedRadius(PROPS[p.def])>0);
  assert.deepEqual(tankBed(s,a,body,.066),{floor:0,ahead:0,bend:0});
  p.y=10.32;
  const b=tankBed(s,a,body,.066);
  assert.ok(b.ahead>b.floor&&b.bend<0);
  p.y=10.20;
  assert.ok(tankBed(s,a,body,.066).bend>0);
  a.x=p.x;
  assert.ok(tankBed(s,a,body,.066).floor>.1);
  p.def='shoal_grass';
  assert.deepEqual(tankBed(s,a,body,.066),{floor:0,ahead:0,bend:0});
  p.def='brain_coral';
  assert.ok(tankBed(s,a,body,.066).floor>.1,'a replacement coral blocks the same tile again');
});

test('a spinner completes both rotations in the air, independent of playback speed',()=>{
  const a={id:1,actUntil:0};
  const angles=Array.from({length:56},(_,i)=>spinnerRoll(a,14+.25*i));
  assert.equal(angles[0],0);
  assert.equal(angles.at(-1),Math.PI*4);
  assert.ok(angles.slice(1).every((v,i)=>v>=angles[i]&&v-angles[i]<.5));
  assert.equal(spinnerRoll(a,17),spinnerRoll(a,17+46));
});

test('invited crawls, jets and breaches use the real tank without moving a sick or resting animal',()=>{
  const park=field({freeBuild:true});
  for(const id of ['epaulette','blue_ring','octopus','spinner_dolphin','arowana','fur_seal'] as const){
    const p=newEnclosure(park,id),demo=tryExhibit(park,habitatPrint(park,p)!.print);
    assert.ok(typeof demo!=='string',id);
    const {sim:s}=demo,a=s.state.animals[0],x=a.x,y=a.y;
    const walk=id==='epaulette'||id==='blue_ring'||id==='octopus';
    const key=walk?'walkBed':'breach';
    a.energy=9;
    assert.equal(typeof planActivity(s,a.id,key),'string');
    a.energy=100;
    const before=saveSim(s);
    const action=planActivity(s,a.id,key);
    assert.equal(typeof action,'function',String(action));
    assert.equal(saveSim(s),before);
    assert.equal(demo.perform(a.id,key),'');
    assert.equal(a.act,walk?'walk':'play');
    let high=0;
    for(let i=0;i<50;i++){
      demo.step();high=Math.max(high,a.z);
      assert.equal(s.d.exhibitAt[Math.floor(a.x)+Math.floor(a.y)*s.state.world.w],a.exhibit);
    }
    assert.ok(Math.hypot(a.x-x,a.y-y)>.28,id);
    if(walk){
      assert.equal(demo.perform(a.id,'fins'),'');
      assert.equal(a.act,'swim');
    }else assert.ok(high>2.2,id+' '+high);
  }
});

test('running out of play time or reaching a swim target in midair cannot cut a leap short',()=>{
  for(const id of ['spinner_dolphin','manta_ray','ichthyosaurus'] as const){
    const s=field();
    yard(s,10,10,15,12,'tank_glass','sand');
    const a=spawnAnimal(s,id,'f',17,16);
    // The free-swimming leap is just before the top of its arc.
    s.state.tick=46*100+36-a.id*17%46;
    a.act='play';a.plan='swim';a.actUntil=s.state.tick;
    a.x=a.tx=17;a.y=a.ty=16;a.z=2.69;a.pz=2.57;
    let landed=false;
    for(let i=0;i<15;i++){
      const z=a.z;
      s.state.tick++;moveAnimals(s);
      if(z>2.2)assert.equal(a.act,'play',id);
      if(a.z<2.1)landed=true;
      assert.ok(Math.abs(a.z-z)<.241,id+' '+i);
    }
    assert.ok(landed,id);
  }
});
