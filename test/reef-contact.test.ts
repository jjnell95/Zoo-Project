import test from 'node:test';
import assert from 'node:assert/strict';
import { jetPhase, jetPower } from '../src/core/octopus.ts';
import { PROPS } from '../src/content/index.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { ReefContact, reefLevel } from '../src/sim/reef-contact.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { Scene } from 'three';
import { BENDS, PlantMotion } from '../src/render/view-plant-motion.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { Bench } from './fixture-animals.ts';

test('the seabed holds up the head of an octopus without lifting it onto a neighbouring coral',()=>{
  for(const id of ['blue_ring','octopus'] as const){
    const s=new Bench();
    s.yard(6,6,14,12,'tank_glass','sand');
    const p=s.prop('scroll_coral',10.82,10.5);
    s.prop('shoal_grass',10.5,10.5);
    s.rebuild();
    const a=spawnAnimal(s,id,'m',10.5,10.5);
    assert.equal(a.z,.002);
    assert.equal(a.pz,a.z);
    assert.equal(a.tz,a.z);
    const contact=new ReefContact().at(s,a.exhibit,a.x,a.y,a.z,Math.PI/2,.5);
    assert.equal(contact.height(0,0),0);
    assert.equal(contact.height(0,.64),0);
    assert.ok(contact.height(0,-.64)>1);
    p.x=a.x;
    assert.equal(reefLevel(s,a.exhibit,a.x,a.y),PROPS[p.def].height);
    a.act='sit';a.actUntil=500;
    s.run(23);
    assert.ok(Math.abs(a.z-(PROPS[p.def].height+.002))<.002);
    p.x+=.32;
    s.run(23);
    assert.ok(a.z<.003);
  }
});

function cue(act:'walk'|'swim'|'sit',phase:number,reef?:ReefContact):Cue{
  return {act,phase,reef,t:5,dt:1e6,seed:.4,style:.2,speed:1,mv:act==='sit'?0:1,run:0,
    reach:1,turn:0,climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,
    slope:0,bank:0,droop:0,p:newPose()};
}

test('there are anchors throughout the pull and all eight arms trail behind during a jet',()=>{
  for(const species of ['octopus','blue_ring'] as const){
    const r=rigOf(species,true,false),j=r.joints;
    const arms=Array.from({length:8},(_,i)=>j.at('arm'+i));
    const lift=new Set<number>();
    for(let i=0;i<40;i++){
      const c=cue('walk',i/40);
      settle(r,c);animate(r,c);
      let onBed=0;
      for(const a of arms){
        const v=j.rz[a];
        if(v<.012)onBed++;
        if(v>.157)lift.add(a);
      }
      assert.ok(onBed>=4&&onBed<8);
    }
    assert.equal(lift.size,8);
    const c=cue('swim',.42);
    settle(r,c);animate(r,c);
    assert.ok(arms.every(i=>j.m[12*i]<-.62),'all eight tips point aft');
  }
});

test('one raised shelf changes only the contacts that reach it',()=>{
  const s=new Bench();
  s.yard(6,6,14,12,'tank_glass','sand');
  const a=spawnAnimal(s,'octopus','m',10.5,10.5);
  const r=rigOf('octopus',true,false),j=r.joints;
  const probe=new ReefContact().at(s,a.exhibit,a.x,a.y,a.z,0,.615);
  const c=cue('sit',0,probe);
  settle(r,c);animate(r,c);
  const far=j.at('arm4'),near=j.at('arm0');
  const still=j.rz[far];
  const dx=j.m[12*near],dy=j.m[12*near+8];
  s.prop('button_polyps',a.x+.24*dx,a.y+.24*dy);
  s.rebuild();
  animate(r,c);
  assert.ok(j.rz[near]>.1);
  assert.equal(j.rz[far],still);
});

test('moving arms part plants at their own position, including while sitting still',()=>{
  for(const id of ['blue_ring','octopus'] as const){
    const s=new Bench();
    s.yard(6,6,14,12,'tank_glass','sand');
    const a=spawnAnimal(s,id,'m',10.5,10.5);
    a.act='sit';a.heading=0;
    const r=new AnimalRenderer(new Scene());
    const motion=new PlantMotion(),u=motion.u;
    const x:number[]=[];
    for(let i=0;i<20;i++){
      s.state.tick++;
      r.sync(s,1,i*.1,.1,184);
      r.brushPlants(motion,a.x,a.y,.1,a.id);
      assert.ok(u.uTouchCount.value>=5&&u.uTouchCount.value<=BENDS);
      const tips=u.uTouch.value.slice(1,5);
      assert.ok(tips.every(p=>p.toArray().every(Number.isFinite)&&p.x>a.x));
      assert.ok(tips.some(p=>p.z>a.y)&&tips.some(p=>p.z<a.y));
      x.push(tips[0].x);
    }
    assert.ok(Math.max(...x)-Math.min(...x)>.002);
    r.sync(s,1,3,.1,40);
    r.brushPlants(motion,a.x,a.y,.1,a.id);
    assert.equal(u.uTouchCount.value,0);
    r.dispose();
  }
});

test('a jet pulses with the mantle over an entire turn of the swimming cycle',()=>{
  for(const species of ['blue_ring','octopus'] as const){
    const a={species,id:32};
    const r=rigOf(species,true,false),j=r.joints;
    const n=species==='octopus'?13:9;
    const speeds:number[]=[],widths:number[]=[];
    for(let k=0;k<n;k++){
      const c=cue('swim',.2);
      c.jet=jetPhase(a,k);
      settle(r,c);animate(r,c);
      speeds.push(jetPower(c.jet));widths.push(j.sz[0]);
      assert.ok(Array.from({length:8},(_,i)=>j.m[12*j.at('arm'+i)]).every(v=>v<-.42));
    }
    assert.ok(Math.abs(speeds.reduce((x,y)=>x+y)-n)<1e-7);
    const max=Math.max(...speeds),min=Math.min(...speeds);
    assert.ok(max>min*2);
    assert.ok(widths[speeds.indexOf(max)]+.051<widths[speeds.indexOf(min)]);
    assert.equal(jetPhase(a,7.25),jetPhase(a,7.25+n));
  }
});
