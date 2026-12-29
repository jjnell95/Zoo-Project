import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { Animal, Sim, SpeciesId } from '../src/core/types.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { ALLOGROOM, BABY, GROOM_TICKS, groomingFrame, tendingAt } from '../src/core/grooming.ts';
import { BABOON_FEMALE, drawnSize } from '../src/core/bodies.ts';
import { angDiff } from '../src/core/grid.ts';
import { voiceStage } from '../src/audio/voices.ts';
import { RIGS } from '../src/render/animals-species.ts';
import { rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue, type Joints, type Rig } from '../src/render/animals-motion.ts';
import { coat } from '../src/render/animals-grooming.ts';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { groomingSpace } from '../src/sim/animal-grooming.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { youngWord } from '../src/sim/animal-names.ts';
import { moveAnimals, spawnAnimal } from '../src/sim/animals.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { build, field, herd, yard } from './fixture-people.ts';

const id:SpeciesId='hamadryas_baboon';
function visit(variation=0){
  const park=field({freeBuild:true}),p=newEnclosure(park,id);
  p.variation=variation;
  const {print}=habitatPrint(park,p)!;
  assert.ok(plannedCare(park,print).get(id)!.score>=95,'variation '+variation);
  const trial=tryExhibit(park,print);
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim,a=s.state.animals.find(q=>q.sex==='f')!;
  /** She may be called to eat or find nobody free at first, as in any zoo. */
  const groom=()=>{
    let told='';
    for(let t=0;t<300;t++){told=trial.perform(a.id,'groom');if(!told)break;trial.step();}
    assert.equal(told,'','variation '+variation);
    for(let t=0;t<200&&a.groomWith&&a.act!=='groom'&&a.act!=='sit';t++)trial.step();
    return s.d.byId.animal(a.groomWith!)!;
  };
  return {trial,s,a,groom};
}
/** Every link runs both ways, and nobody keeps one without the plan. */
function linked(s:Sim){
  for(const a of s.state.animals){
    if(!a.groomWith){assert.ok(a.plan!=='groom'&&a.plan!=='groomed',a.name);continue;}
    const b=s.d.byId.animal(a.groomWith)!;
    assert.equal(b.groomWith,a.id);assert.equal(b.exhibit,a.exhibit);
  }
}

test('in a designed rocky home one baboon sits side on while another grooms it, on one clock',()=>{
  for(const v of [0,3,7,12,22,30,81,510]){
    const {trial,s,a,groom}=visit(v);
    assert.equal(trial.activities(a.id).find(q=>q.key==='groom')?.label,'Groom a companion');
    const b=groom();
    assert.deepEqual([a.act,b?.act,a.plan,b?.plan],['groom','sit','groom','groomed'],'variation '+v);
    assert.equal(a.actUntil,b.actUntil);assert.equal(a.actUntil,s.state.tick+GROOM_TICKS);
    assert.equal(habitWord(s,a),'Grooming '+b.name);assert.equal(habitWord(s,b),'Being groomed by '+a.name);
    assert.equal(trial.perform(a.id,'groom'),'');
    for(let k=0;k<30;k++)trial.step();
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-groomingSpace(s,a,b))<.004,'exactly within reach');
    const way=Math.atan2(b.y-a.y,b.x-a.x);
    assert.ok(Math.abs(angDiff(a.heading,way))<.12,'she faces the fur');
    const side=Math.abs(angDiff(b.heading,way));
    assert.ok(side>1.1&&side<1.6,'the partner sits side on: '+side);
    for(let k=30;k<=GROOM_TICKS;k++)trial.step();
    assert.ok(!a.groomWith&&!b.groomWith&&a.act!=='groom');
  }
});

test('grooming resumes from a save, and moving one frees the other',()=>{
  const {trial,s,a,groom}=visit(),b=groom();
  for(let i=0;i<31;i++)trial.step();
  assert.equal(a.act,'groom');
  const copy=loadSim(saveSim(s));
  assert.deepEqual(copy.state.animals,s.state.animals);
  for(let i=0;i<20;i++){trial.step();copy.state.tick++;moveAnimals(copy);}
  assert.deepEqual(copy.state.animals,s.state.animals);
  const w=s.state.world.w,far=s.state.exhibits[0].tiles.map(t=>({x:t%w+.5,y:Math.floor(t/w)+.5}))
    .sort((p,q)=>Math.hypot(q.x-b.x,q.y-b.y)-Math.hypot(p.x-b.x,p.y-b.y));
  assert.ok(far.some(p=>s.apply({type:'moveAnimal',id:b.id,x:p.x,y:p.y}).ok));
  assert.equal(b.groomWith,undefined);
  trial.step();
  assert.equal(a.groomWith,undefined);assert.notEqual(a.plan,'groom');
});

test('fright, a sale and a one-sided link in an old file all end it cleanly',()=>{
  for(const how of ['fright','sale','stale'] as const){
    const {trial,s,a,groom}=visit(3),b=groom();
    if(how==='fright')b.composure=5;
    if(how==='sale')ok(s,{type:'transferAnimal',id:b.id});
    if(how==='stale')b.groomWith=undefined;
    trial.step();trial.step();
    assert.ok(!a.groomWith&&a.plan!=='groom',how);
  }
});

test('a big troop pairs off by itself, and the links always run both ways',()=>{
  const s=field({freeBuild:true});
  yard(s,8,8,20,18,'rampart','redearth');
  for(let i=0;i<20;i++)spawnAnimal(s,id,i%4?'f':'m',11+i%5*3,11+Math.floor(i/5)*3);
  const pairs=new Set<string>();let busy=0,most=0;
  for(let t=0;t<2500;t++){
    s.state.exhibits[0].food=20;for(const a of s.state.animals){a.composure=90;a.sick=null;}
    s.step();linked(s);
    const now=s.state.animals.filter(a=>a.plan==='groom'&&a.act==='groom');
    for(const a of now)pairs.add(a.id+'-'+a.groomWith);
    busy+=now.length;most=Math.max(most,now.length);
  }
  assert.ok(pairs.size>=12&&most>=2,`${pairs.size} pairs, ${most} at once`);
  assert.ok(busy/2500<6,'most of the troop has other things to do: '+busy/2500);
});

test('only the three supported species groom each other on the ground',()=>{
  assert.deepEqual([...ALLOGROOM],[id,'tufted_capuchin','black_howler']);
  for(const other of ['mandrill','japanese_macaque','chimpanzee'] as const){
    const s=field({freeBuild:true});yard(s,8,8,14,12,'rampart','jungle');
    const all=herd(s,other,14,14,5);
    assert.ok(!activitiesFor(s,all[0]).some(q=>q.key==='groom'));
    for(let t=0;t<900;t++)s.step();
    assert.ok(s.state.animals.every(a=>!a.groomWith&&a.plan!=='groom'));
  }
});

test('a baboon climbs flat rocks but stays off the roof of a den',()=>{
  const s=field({freeBuild:true});yard(s,8,10,15,14,'rampart','savanna');
  build(s,'rock_den',12,12);
  const [a]=herd(s,id,16,19,2),keys=()=>activitiesFor(s,a).map(q=>q.key);
  assert.ok(!keys().includes('cave')&&!keys().includes('slab'));
  ok(s,{type:'prop',items:[{def:'sandstone_slab',x:18.5,y:16.5}]});
  assert.ok(keys().includes('slab')&&!keys().includes('cave'));
  ok(s,{type:'animalActivity',id:a.id,key:'slab'});
  assert.equal(a.ledge?.cave,false);
  let top=0;for(let t=0;t<400&&a.ledge;t++){s.step();top=Math.max(top,a.z);}
  assert.ok(top>.15,'on the rock: '+top);
});

const cue=(o:Partial<Cue>):Cue=>({act:'groom',t:5,dt:1e6,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,air:0,dry:1,
  over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose(),...o});
/** The parts of an animal in their places. */
function drawn(r:Rig,J:Joints){
  const g=new THREE.Group(),m=J.m;
  r.geo.forEach((geo,q)=>{
    const w=q*12,x=J.sx[q],y=J.sy[q],z=J.sz[q],part=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    part.matrixAutoUpdate=false;
    part.matrix.set(m[w]*x,m[w+1]*y,m[w+2]*z,m[w+3],m[w+4]*x,m[w+5]*y,m[w+6]*z,m[w+7],m[w+8]*x,m[w+9]*y,m[w+10]*z,m[w+11],0,0,0,1);
    g.add(part);
  });
  g.updateMatrixWorld(true);
  return g;
}
test('the hands of the groomer reach the fur, and now and then one goes to the mouth',()=>{
  const rig=RIGS[id]!;
  assert.equal(rig.young,BABY);assert.equal(rig.female,BABOON_FEMALE);
  assert.equal(groomingFrame(true,1),1);assert.equal(groomingFrame(false,1),BABOON_FEMALE);
  const long=drawnSize(SPECIES[id].size)/rig.len;
  // Every pairing, on either side of the partner, against its body as it is drawn.
  for(const [male,lord,age] of [[true,false,1],[false,false,1],[false,true,1],[true,true,1],[false,false,.7],[false,false,.3]] as const)for(const turned of [1.35,-1.35]){
    const mine=groomingFrame(male,1),size=groomingFrame(lord,age)/mine;
    const s={state:{tick:0}} as Sim,one=(sex:'m'|'f',grown:number)=>({species:id,sex,born:-grown*SPECIES[id].maturity*TICKS_PER_YEAR}) as Animal;
    const far=groomingSpace(s,one(male?'m':'f',1),one(lord?'m':'f',age))/(long*mine);
    const at=coat(far,0,turned,size,lord),r=rigOf(id,male,false),q=rigOf(id,lord,age<.6);
    const pose=(taste:number,t:number)=>{
      const c=cue({male,t,tend:{grooming:true,on:1,t,taste,...at}});settle(r,c);return drawn(r,animate(r,c));
    };
    for(const t of [2,3,4,5.7,7,9,12,15]){
      const c=cue({act:'sit',male:lord,t,grown:age,tend:{grooming:false,on:1,t,taste:0,...at}});settle(q,c);
      const body=drawn(q,animate(q,c));body.scale.setScalar(size);body.position.x=far;body.rotation.y=-turned;body.updateMatrixWorld(true);
      const me=pose(0,t);
      for(const l of r.legs.filter(l=>l.front)){
        const hand=new THREE.Box3().setFromObject(me.children[l.foot],true),mid=hand.getCenter(new THREE.Vector3());
        const [fur]=new THREE.Raycaster(new THREE.Vector3(0,mid.y,mid.z),new THREE.Vector3(1,0,0)).intersectObject(body);
        const gap=(fur?.point.x??9)-hand.max.x;
        assert.ok(gap>-.075&&gap<.045,`${male} on ${lord} ${age}, side ${turned} at ${t}: ${gap}`);
      }
    }
    const [mouth,fur]=[1,0].map(taste=>new THREE.Box3().setFromObject(pose(taste,3).children[r.legs.find(l=>l.front&&l.side>0)!.foot],true).max.y);
    assert.ok(mouth>fur+.04,`${mouth} ${fur}`);
  }
  const a={groomWith:2,plan:'groom',act:'groom',actUntil:1000} as Animal;
  assert.equal(tendingAt(a,1000-GROOM_TICKS)!.on,0);assert.equal(tendingAt(a,900)!.on,1);assert.equal(tendingAt(a,1000)!.on,0);
  assert.equal(tendingAt({...a,act:'walk'},900),undefined);
});

test('a troop is large and cheap by the head, males bark and infants squeak',()=>{
  const sp=SPECIES[id];
  assert.ok(sp.groupMin===8&&sp.groupMax===30&&sp.cost<SPECIES.mandrill.cost&&sp.popularity<SPECIES.mandrill.popularity);
  assert.equal(SPECIES_IDS[377],id,'the baboon keeps its original slot in saved plans');
  assert.equal(youngWord(id),'infant');
  assert.equal(voiceStage(id,'m'),'adult');assert.equal(voiceStage(id,'f'),'female');assert.equal(voiceStage(id,'f',true),'young');
});

test('a female in the troop raises an infant',()=>{
  const {s}=visit(),n=s.state.animals.length,father=s.state.animals.find(q=>q.sex==='m')!,mother=s.state.animals.find(q=>q.sex==='f')!;
  mother.sireOfYoung=father.id;mother.pregnant=s.state.tick+2;
  for(let i=0;i<40&&s.state.animals.length===n;i++)s.step();
  assert.deepEqual(s.state.animals.slice(n).map(q=>[q.species,q.dam,q.sire]),[[id,mother.id,father.id]]);
});
