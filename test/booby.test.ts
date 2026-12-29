import assert from 'node:assert/strict';
import test from 'node:test';
import type { SpeciesId } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { DUET_TICKS } from '../src/core/wildlife.ts';
import { voiceStage } from '../src/audio/voices.ts';
import { rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { ANSWER, TREAD, treadAt } from '../src/render/animals-tread.ts';
import { dipOf } from '../src/render/animals-dips.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { hatches, youngWord } from '../src/sim/animal-names.ts';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { field, herd, yard } from './fixture-people.ts';

const id:SpeciesId='blue_footed_booby';
function visit(variation=0){
  const park=field({freeBuild:true}),p=newEnclosure(park,id);
  p.variation=variation;
  const {print}=habitatPrint(park,p)!;
  assert.ok(plannedCare(park,print).get(id)!.score>=95,'variation '+variation);
  const trial=tryExhibit(park,print);
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim,a=s.state.animals.find(q=>q.sex==='m')!,b=()=>s.d.byId.animal(a.displayWith!)!;
  const waitFor=(check:()=>boolean)=>{
    for(let t=0;t<260;t++){if(check())return;trial.step();}
    assert.fail(variation+' '+a.act+' '+a.plan);
  };
  return {trial,s,a,b,waitFor};
}
const cue=(o:Partial<Cue>):Cue=>({act:'court',t:5,dt:1e6,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,air:0,dry:1,
  over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose(),...o});

test('a designed cove leaves dry room for two boobies to dance and part again',()=>{
  for(const v of [0,3,7,12,22,30,81,510]){
    const {trial,s,a,b,waitFor}=visit(v);
    assert.ok(trial.activities(a.id).some(q=>q.key==='dance'));
    assert.equal(trial.perform(a.id,'dance'),'','variation '+v);
    const mate=b();
    assert.equal(mate.displayWith,a.id);
    waitFor(()=>a.act==='court');
    assert.equal(mate.act,'court');assert.equal(a.actUntil,mate.actUntil);
    assert.equal(a.actUntil,s.state.tick+DUET_TICKS);
    assert.equal(habitWord(s,a),'Dancing with '+mate.name);
    for(const q of [a,mate])assert.equal(wetAt(s,tileAt(s,q.x,q.y)),false);
    assert.ok(Math.abs(Math.hypot(a.x-mate.x,a.y-mate.y)-1.2)<.42);
    for(let k=0;k<DUET_TICKS;k++)trial.step();
    assert.ok(!a.displayWith&&!mate.displayWith);
    assert.notEqual(a.act,'court');assert.notEqual(mate.act,'court');
  }
});

test('a dance resumes from a save, and moving one bird frees the other',()=>{
  const {trial,s,a,b,waitFor}=visit();
  assert.equal(trial.perform(a.id,'dance'),'');
  waitFor(()=>a.act==='court');
  for(let i=0;i<31;i++)trial.step();
  const copy=loadSim(saveSim(s));
  assert.deepEqual(copy.state.animals,s.state.animals);
  for(let i=0;i<20;i++){trial.step();copy.state.tick++;moveAnimals(copy);}
  assert.deepEqual(copy.state.animals,s.state.animals);
  const mate=b();
  // Another tile of the same exhibit is as good as another exhibit: the bird is picked up either way.
  const far=s.state.exhibits[0].tiles.map(t=>({x:t%s.state.world.w+.5,y:Math.floor(t/s.state.world.w)+.5}))
    .sort((p,q)=>Math.hypot(q.x-mate.x,q.y-mate.y)-Math.hypot(p.x-mate.x,p.y-mate.y));
  assert.ok(far.some(p=>s.apply({type:'moveAnimal',id:mate.id,x:p.x,y:p.y}).ok));
  assert.equal(mate.displayWith,undefined);
  trial.step();
  assert.equal(a.displayWith,undefined);
  assert.notEqual(a.plan,'court');
});

test('one blue foot and then the other comes off the ground, the bill goes up and the partner answers late',()=>{
  const r=rigOf(id,true,false),muzzle=(c:Cue)=>{
    settle(r,c);const m=animate(r,c).m,o=r.head*12,at=r.parts[r.head].at;
    return m[o+4]*(r.muzzle[0]-at[0])+m[o+5]*(r.muzzle[1]-at[1])+m[o+7];
  };
  const feet=(c:Cue)=>{settle(r,c);const m=animate(r,c).m;return r.legs.map(l=>m[l.foot*12+7]);};
  const [r0,l0]=feet(cue({displayTime:0}));
  const [r1,l1]=feet(cue({displayTime:.8}));
  assert.ok(r1-r0>.05&&Math.abs(l1-l0)<.012,`${r1-r0} ${l1-l0}`);
  const [r2,l2]=feet(cue({displayTime:1.9}));
  assert.ok(l2-l0>.05&&Math.abs(r2-r0)<.012,`${l2-l0} ${r2-r0}`);
  assert.ok(muzzle(cue({displayTime:3.4}))-muzzle(cue({displayTime:0}))>.1);
  for(let t=0;t<10.2;t+=.05){
    const him={...treadAt({displayTime:t,male:true,t:0,seed:0})};
    const her=treadAt({displayTime:t+ANSWER,male:false,t:0,seed:0});
    assert.ok(Math.abs(her.sky-him.sky)<1e-6&&Math.abs(her.lift-him.lift)<1e-6);
    assert.ok(!(him.lift>0&&him.sky>.01));
  }
  assert.ok(2*TREAD+ANSWER+.25<=DUET_TICKS/10+1e-6,'both birds finish the second round');
});

test('the party plunges for fish, each bird in its own time, and boobies stay off the branches',()=>{
  const {trial,s,a}=visit();
  assert.ok(!trial.activities(a.id).some(q=>q.key==='flight'));
  const cmd={type:'animalActivity',id:a.id,key:'drive'} as const,before=saveSim(s);
  assert.ok(s.preview(cmd).ok);assert.ok(saveSim(s)===before);
  ok(s,cmd);
  const party=s.state.animals.filter(q=>q.plan==='fish');
  assert.ok(party.length>=2&&party.length<=4);
  assert.equal(trial.activities(a.id).find(q=>q.key==='drive')?.label,'Plunge for fish');
  let air=false,plunge=false,down=0;
  for(let t=0;t<112;t++){
    const {up,under}=dipOf({...a,act:'swim',plan:'fish',sick:null},t,1);
    if(up>.9)air=true;
    if(air&&under>.8)plunge=true;
    if(under>.5)down++;
  }
  assert.ok(plunge);assert.ok(down/2<20,'back up within two seconds');
  const beat=(q:number)=>dipOf({...a,id:q,act:'swim',plan:'fish',sick:null},0,1).beat;
  assert.notEqual(beat(1),beat(2));
});

test('a chick in down stays out of the water and out of the plunge',()=>{
  const s=field({freeBuild:true});yard(s,8,8,16,14,'moat');
  ok(s,{type:'terrain',terrain:'salt',tiles:Array.from({length:40},(_,i)=>(11+Math.floor(i/8))*s.state.world.w+12+i%8)});
  const all=herd(s,id,17,18,5),chicks=all.slice(3);
  for(const q of all.slice(0,3))q.born=-SPECIES[id].maturity*2*TICKS_PER_YEAR;
  let fished=0;
  for(let t=0;t<2500;t++){
    s.state.exhibits[0].food=20;for(const q of all){q.composure=90;q.hunger=90;q.sick=null;}
    for(const q of chicks)q.born=s.state.tick-20;
    s.step();
    fished+=Number(all.some(q=>q.plan==='fish'));
    for(const q of chicks)assert.ok(q.plan!=='fish'&&q.plan!=='dip',q.act+' '+q.plan);
  }
  assert.ok(fished>50,'the grown birds still fish: '+fished);
  assert.ok(!activitiesFor(s,chicks[0]).some(q=>q.key==='drive'||q.key==='dip'));
  assert.ok(activitiesFor(s,all[0]).some(q=>q.key==='drive'));
  for(let t=0;t<112;t++){
    const {up,under}=dipOf({...chicks[0],act:'swim',plan:'fish',sick:null},t,.59);
    assert.ok(!up&&!under);
  }
});

test('a booby pair raises chicks, he whistles and she honks',()=>{
  assert.ok(hatches(id));assert.equal(youngWord(id),'chick');
  assert.equal(voiceStage(id,'m'),'adult');assert.equal(voiceStage(id,'f'),'female');assert.equal(voiceStage(id,'f',true),'young');
  const s=field();yard(s,10,10,12,12,'moat');
  const [father,mother]=herd(s,id,15,15,2);
  ok(s,{type:'breeding',id:mother.id,partner:father.id});
  father.happiness=mother.happiness=100;mother.sireOfYoung=father.id;mother.pregnant=s.state.tick+2;
  for(let i=0;i<40&&s.state.animals.length===2;i++)s.step();
  const young=s.state.animals.slice(2),[lo,hi]=SPECIES[id].litter;
  assert.ok(young.length>=lo&&young.length<=hi);
  for(const q of young){assert.equal(q.dam,mother.id);assert.equal(q.sire,father.id);}
});
