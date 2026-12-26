import assert from 'node:assert/strict';
import test from 'node:test';
import { rigOf } from '../src/render/animals.ts';
import { animate, settle, newPose, type Cue } from '../src/render/animals-motion.ts';
import { field } from './fixture-people.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { HOWL_TICKS } from '../src/core/chorus.ts';
import { voiceOf, voiceStage } from '../src/audio/voices.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';

function pack(id:'gray_wolf'|'coyote',family=false){
  const park=field({freeBuild:true}),p=newEnclosure(park,id);
  p.groups={[id]:{females:family?2:1,males:1,youngMales:family?1:0,youngFemales:0}};
  Object.assign(p,habitatSize(id,p.shape,false,[],p.groups));
  const result=tryExhibit(park,habitatPrint(park,p)!.print);
  if(typeof result==='string')assert.fail(result);
  return result;
}

test('a pack listens, turns and joins one after another, even across a save',()=>{
  for(const id of ['gray_wolf','coyote'] as const){
    const trial=pack(id,id==='gray_wolf'),s=trial.sim;
    const [a,...others]=s.state.animals;
    assert.equal(trial.perform(a.id,'call'),'');
    assert.equal(habitWord(s,a),'Calling the pack');
    const starts=others.map(q=>q.actUntil).sort((x,y)=>x-y);
    starts.forEach((n,i)=>assert.ok(n-(starts[i-1]??s.state.tick)>=5));
    for(const q of others){
      assert.equal(q.tx,a.x);
      assert.equal(q.ty,a.y);
      assert.equal(habitWord(s,q),'Listening to the pack');
    }
    const copy=loadSim(saveSim(s));
    for(let i=1;i<HOWL_TICKS;i++){
      trial.step();
      copy.state.tick++;moveAnimals(copy);
      for(const b of [a,...others]){
        const q=copy.d.byId.animal(b.id)!;
        assert.equal(q.act,b.act);
        assert.equal(q.actUntil,b.actUntil);
        assert.equal(q.plan,'chorus');
      }
      assert.equal(others.filter(q=>q.act==='roar').length,starts.filter(n=>n<=s.state.tick).length);
      if(i>=starts[0])assert.equal(habitWord(s,a),'Howling together');
    }
    for(let i=0;i<30;i++)trial.step();
    assert.ok(others.every(b=>b.plan!=='chorus'));
  }
});

test('a hungry, sick or sleeping wolf does not answer',()=>{
  const trial=pack('gray_wolf',true),[a,b,c,d]=trial.sim.state.animals;
  b.hunger=10;c.sick='cold';d.act='sleep';
  assert.equal(trial.perform(a.id,'call'),'');
  assert.equal(a.plan,'chorus');
  for(const other of [b,c,d])assert.notEqual(other.plan,'chorus');
});

test('adult howls vary in pitch and young animals have their own calls',()=>{
  for(const id of ['gray_wolf','coyote'] as const){
    const voices=([['m',false],['f',false],['m',true]] as const).map(([sex,young])=>
      voiceOf(id,16000,voiceStage(id,sex,young)));
    for(const q of voices)assert.ok(q.every(t=>Number.isFinite(t)&&Math.abs(t)<=.801));
    assert.notDeepEqual(voices[0],voices[1]);
    assert.notDeepEqual(voices[1],voices[2]);
    if(id==='gray_wolf')assert.ok(voices[2].length<voices[0].length);
  }
});

test('sitting howlers plant all four paws and raise their muzzle even on a hill',()=>{
  for(const id of ['gray_wolf','coyote'] as const)for(const young of [false,true])for(const incline of [-.43,0,.43]){
    const r=rigOf(id,true,young);
    const c:Cue={act:'roar',howl:1.75,t:1.75,dt:Infinity,incline,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,
      turn:0,climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:young?.17:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    settle(r,c);
    const j=animate(r,c);
    for(const l of r.legs){
      const o=l.lower*12,m=j.m;
      assert.ok(Math.abs(Math.atan2(m[o+4],m[o]))<.13,id+' paw stays level');
      let lowest=Infinity;
      const v=r.geo[l.lower].attributes.position;
      for(let i=0;i<v.count;i++)lowest=Math.min(lowest,m[o+4]*v.getX(i)+m[o+5]*v.getY(i)+m[o+6]*v.getZ(i)+m[o+7]);
      assert.ok(Math.abs(lowest)<.021*r.legH,id+' '+lowest);
    }
    const head=r.head*12,pitch=incline+Math.atan2(j.m[head+4],j.m[head]);
    assert.ok(pitch>.96&&pitch<1.36,id+' '+pitch);
    assert.ok(j.rz[r.jaw]<-.25);
  }
});
