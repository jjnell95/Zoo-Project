import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { foragers, foragesOn, reefMotion } from '../src/core/reef-life.ts';
import { SPECIES } from '../src/content/index.ts';
import { hash2 } from '../src/core/rng.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { reefFood, reefLip } from '../src/sim/reef-life.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { drawnLength, rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { settleBite } from '../src/render/animals-meal.ts';
import { field } from './fixture-people.ts';

test('the habitat designer includes food for a Moorish idol in sparse and mixed reefs',()=>{
  const s=field({freeBuild:true});
  for(const neighbors of [[],['blue_tang','copperband']] as SpeciesId[][]){
    const p=newEnclosure(s,'moorish_idol');
    p.neighbors=neighbors;
    p.width=11;p.depth=10;
    for(const variation of [0,3,12,17]){
      for(const garden of ['drifts','low','islands','backdrop'] as const){
        const layout=habitatPrint(s,{...p,variation,garden,foliage:.55})!;
        for(const id of [p.species,...neighbors]){
          const foods=layout.print.plants.filter(q=>foragesOn(foragers[id]!,q.def));
          assert.ok(foods.length>0,`${id}, ${garden}, ${variation}`);
        }
      }
    }
  }
  const p=newEnclosure(s,'moorish_idol');
  const locked=habitatPrint(s,{...p,canopy:null,undergrowth:null,stone:null})!;
  assert.equal(locked.print.plants.length,0);
});

test('adult and juvenile reef browsers close on a real plant at the peak of the animated bite',()=>{
  const park=field({freeBuild:true});
  for(const id of Object.keys(foragers) as SpeciesId[])for(const age of [.12,1]){
    const v=foragers[id]!,sp=SPECIES[id];
    const p={...newEnclosure(park,id),variation:id==='moorish_idol'?3:0};
    const trial=tryExhibit(park,habitatPrint(park,p)!.print);
    assert.ok(typeof trial!=='string');
    const s=trial.sim,a=s.state.animals[0],span=TICKS_PER_YEAR*sp.maturity;
    a.born=s.state.tick-Math.ceil(age*span);
    assert.equal(trial.perform(a.id,'forage'),'',id);
    for(let i=0;i<400&&a.act!=='enrich';i++)trial.step();
    assert.equal(a.act,'enrich',id);
    const food=reefFood(s,a)!;
    assert.ok(food&&foragesOn(v,food.def));
    const peak=Math.round(v.ticks/v.bites);
    for(let i=0;i<peak;i++)trial.step();
    const bite=reefMotion(a,s.state.tick)!;
    assert.ok(bite.reach>.984&&bite.engage>.999);
    const grown=Math.min(1,(s.state.tick-a.born)/span),male=a.sex==='m';
    const rig=rigOf(id,male,grown<.6),spec=rig.spec,young=spec.young??.45;
    const size=(young+(1-young)*grown)*(male?spec.male??1:1+((spec.female??1)-1)*grown);
    const length=drawnLength(id)*size*(.96+.08*hash2(a.id,3)),scale=length/spec.len;
    const c:Cue={act:'enrich',t:peak/10,dt:Infinity,seed:.2,style:.34,phase:.15,speed:0,mv:0,run:0,reach:1,
      turn:0,climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown,male,slope:0,bank:0,droop:0,p:newPose(),reefBite:bite};
    settle(rig,c);
    const j=animate(rig,c),head=Math.max(0,rig.head),[x,y]=rig.parts[head].at;
    if(id==='manatee'||id==='dugong'||id==='sea_turtle'){
      assert.ok(j.rz[j.at('jaw')]<-.1,id);
      if(id==='manatee')assert.ok(j.ry[j.at('lipL')]*j.ry[j.at('lipR')]<0);
    }
    const dx=(rig.muzzle[0]-x)*j.sx[head],dy=(rig.muzzle[1]-y)*j.sy[head];
    const [f,h,w]=[0,4,8].map(o=>{
      const n=head*12+o;
      return scale*(dx*j.m[n]+dy*j.m[n+1]+j.m[n+3]);
    });
    const co=Math.cos(a.heading),si=Math.sin(a.heading);
    const lip=new Vector3(a.x+co*f-si*w,a.z+h,a.y+si*f+co*w);
    const tip=new Vector3(food.x-co*reefLip(food),a.tz,food.y-si*reefLip(food));
    assert.ok(lip.distanceTo(tip)<.185,`${id} at ${age} misses by ${lip.distanceTo(tip)}`);
    const root=new Float32Array(12);
    settleBite(root,lip,bite,food,a.heading,a.tz);
    assert.ok(lip.distanceTo(tip)<.009,`${id} at ${age} finishes ${lip.distanceTo(tip)} short`);
    assert.ok(Math.hypot(root[3],root[7],root[11])<.18);
  }
});

