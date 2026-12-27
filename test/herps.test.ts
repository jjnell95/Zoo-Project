import assert from 'node:assert/strict';
import test from 'node:test';
import { HERPS_ANIMALS } from '../src/content/ids.ts';
import { SPECIES } from '../src/content/index.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { FIELD_ACTIONS,ROCK_BASKERS,WATCH_TICKS } from '../src/core/wildlife.ts';
import { dipOf } from '../src/render/animals-dips.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { hatches } from '../src/sim/animal-names.ts';
import { habitatPrint,newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

function yard(id:SpeciesId){
  const s=field({freeBuild:true});
  const {print}=habitatPrint(s,newEnclosure(s,id))!;
  const t=tryExhibit(s,print);
  if(typeof t==='string')throw Error(t);
  const a=t.sim.state.animals[0];
  assert.ok(plannedCare(s,print).get(id)!.score>=98&&a.suitability>=98,id);
  return {t,s:t.sim,a,print};
}

test('new reptile habitats support the activities and water shown in the designer',()=>{
  for(const id of HERPS_ANIMALS){
    const {t,s,a,print}=yard(id);
    const key=FIELD_ACTIONS[id]?'observe':'dip';
    assert.ok(t.activities(a.id).some(q=>q.key===key),id);
    assert.equal(hatches(id),!['jacksons_chameleon','gaboon_viper','emerald_boa'].includes(id),id);
    assert.equal(t.perform(a.id,key),'',id);
    if(key==='observe'){
      assert.equal(a.actUntil,s.state.tick+WATCH_TICKS);
      for(let i=0;i<21;i++)t.step();
      const restored=loadSim(saveSim(s));
      assert.equal(habitWord(restored,restored.d.byId.animal(a.id)!),FIELD_ACTIONS[id]![1],id);
    }else{
      assert.equal(SPECIES[id].water,'swim');
      if(id!=='saltwater_crocodile')
        assert.ok(print.plants.some(p=>p.def==='victoria_lily'||p.def==='water_hyacinth'),id);
      let dive=0;
      for(let i=0;i<320;i++){
        t.step();
        if(a.act==='swim')dive=Math.max(dive,dipOf(a,s.state.tick,1).under);
      }
      assert.ok(dive>.52,id+' '+dive);
    }
  }
});

test('a small reptile can be invited to a real basking stone in the placed drawing',()=>{
  for(const id of HERPS_ANIMALS.filter(q=>ROCK_BASKERS.has(q))){
    const {t,s,a}=yard(id),cmd={type:'animalActivity',id:a.id,key:'slab'} as const;
    assert.ok(t.activities(a.id).some(q=>q.key==='slab'),id);
    const before=saveSim(s);
    assert.ok(s.preview(cmd).ok,id);
    assert.ok(saveSim(s)===before);
    ok(s,cmd);
    for(let i=0;i<400&&a.z<.15;i++)t.step();
    assert.ok(a.z>=.15&&a.plan==='perch'&&a.act==='sit',id+' '+a.z);
    const back=loadSim(saveSim(s));
    assert.equal(back.d.byId.animal(a.id)?.z,a.z);
  }
});

test('a hand-picked undergrowth or empty planting budget takes precedence over floating rafts',()=>{
  const s=field({freeBuild:true}),draft=newEnclosure(s,'mata_mata');
  for(const edit of [{foliage:0},{undergrowth:null}]){
    const {print}=habitatPrint(s,{...draft,...edit})!;
    assert.ok(!print.plants.some(p=>p.def==='victoria_lily'||p.def==='water_hyacinth'));
  }
});
