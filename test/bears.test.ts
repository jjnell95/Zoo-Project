import assert from 'node:assert/strict';
import test from 'node:test';
import { BEARS, SCENT_TICKS } from '../src/core/wildlife.ts';
import { field } from './fixture-people.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { rigOf } from '../src/render/animals.ts';

test('bears stand to scent the air for one observation and can fish where appropriate',()=>{
  const park=field({freeBuild:true});
  for(const id of BEARS){
    const trial=tryExhibit(park,habitatPrint(park,newEnclosure(park,id))!.print);
    if(typeof trial==='string')assert.fail(trial);
    const {sim}=trial,a=sim.state.animals[0];
    const offers=activitiesFor(sim,a).map(q=>q.key);
    assert.ok(offers.includes('scent'),id);
    assert.equal(offers.includes('fish'),id==='black_bear'||id==='brown_bear');
    assert.equal(trial.perform(a.id,'scent'),'',id);
    assert.equal(a.actUntil-sim.state.tick,SCENT_TICKS);
    for(let t=1;t<SCENT_TICKS;t++){
      trial.step();
      assert.equal(a.act,'rear',id+' '+t);
      assert.equal(habitWord(sim,a),'Sniffing the air');
    }
  }
});

test('young and adult bears rise from the hips, look round, then set their front feet down',()=>{
  for(const id of BEARS)for(const young of [true,false]){
    const r=rigOf(id,true,young);
    const c:Cue={act:'rear',t:1,dt:Infinity,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,
      turn:0,climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:young?.21:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    for(const q of [0,3.2,5.1,8.1]){
      c.scent=q;
      settle(r,c);
      const j=animate(r,c),up=q>1&&q<7;
      assert.ok(j.m.every(Number.isFinite));
      assert.equal(j.rz[0]>1.2,up,id+' pitch');
      assert.equal(j.m[r.head*12+7]>r.spec.len*.73,up,id+' nose height');
      for(const l of r.legs){
        const v=r.geo[l.lower].attributes.position,m=j.m,o=l.lower*12;
        let lowest=Infinity;
        for(let i=0;i<v.count;i++)lowest=Math.min(lowest,m[o+4]*v.getX(i)+m[o+5]*v.getY(i)+m[o+6]*v.getZ(i)+m[o+7]);
        if(l.front&&up)assert.ok(lowest>r.legH*.46,id+' front feet');
        else assert.ok(Math.abs(lowest)<.046*r.legH,id+' '+lowest);
      }
    }
  }
});
