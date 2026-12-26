import assert from 'node:assert/strict';
import test from 'node:test';
import type { SpeciesId } from '../src/core/types.ts';
import { hovers } from '../src/core/canopy.ts';
import { dipOf } from '../src/render/animals-dips.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { animalMonth,moveAnimals } from '../src/sim/animals.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { field,herd,yard } from './fixture-people.ts';

function exhibit(id:SpeciesId,rim=false){
  const s=field({freeBuild:true});
  const p=rim?naturePlan(s,'california_condor'):newEnclosure(s,id);
  const {print}=habitatPrint(s,p)!;
  assert.ok(plannedCare(s,print).get(id)!.score>98,id);
  const trial=tryExhibit(s,print);
  if(typeof trial==='string')throw Error(trial);
  return trial;
}

test('kestrels hover, condors circle and all four resume a saved flight and land on a branch',()=>{
  for(const id of ['american_kestrel','kestrel','california_condor','andean_condor'] as const){
    const t=exhibit(id),s=t.sim,a=s.state.animals[0];
    assert.equal(t.perform(a.id,'flight'),'',id);
    assert.ok(hovers(id)?a.flight?.hover:a.flight?.circle,id);
    const duration=a.actUntil-s.state.tick;
    for(let i=0;i<Math.floor(duration*.36);i++)t.step();
    const copy=loadSim(saveSim(s)),b=copy.d.byId.animal(a.id)!;
    assert.deepEqual(b.flight,a.flight);
    const {x,y,z}=a;
    let drift=0,seen=false;
    for(let i=Math.floor(duration*.36);i<duration;i++){
      t.step();copy.state.tick++;moveAnimals(copy);
      assert.deepEqual([b.x,b.y,b.z,b.heading,b.act],[a.x,a.y,a.z,a.heading,a.act],id);
      const w=s.state.world.w;
      assert.equal(s.d.exhibitAt[Math.floor(a.y)*w+Math.floor(a.x)],a.exhibit,id);
      if(i<duration*.62){
        drift=Math.max(drift,Math.hypot(a.x-x,a.y-y,a.z-z));
        seen||=!!habitWord(s,a)?.includes(hovers(id)?'Hovering':'Soaring');
      }
    }
    assert.ok(seen,id);
    assert.ok(hovers(id)?drift<.001:drift>1,id+' moved '+drift);
    assert.equal(a.act,'perch',id);
    assert.equal(a.flight,undefined);
  }
});

test('the editable Condor Rim drawing leaves room to soar',()=>{
  const t=exhibit('california_condor',true),a=t.sim.state.animals[0];
  assert.equal(t.perform(a.id,'flight'),'');
  assert.ok(a.flight?.circle);
  for(let i=0;i<121&&a.flight;i++)t.step();
  assert.equal(a.act,'perch');
});

test('a fishing invitation quotes the whole party without changing the game, then the birds plunge or scoop',()=>{
  for(const id of ['brown_pelican','pelican','australian_pelican'] as const){
    const t=exhibit(id),s=t.sim,[a,b]=s.state.animals;
    const cmd={type:'animalActivity',id:a.id,key:'drive'} as const;
    const before=saveSim(s),preview=s.preview(cmd);
    assert.ok(preview.ok,preview.reason);
    assert.ok(saveSim(s)===before,'preview must not move any bird or consume randomness');
    ok(s,cmd);
    assert.equal(a.plan,'fish');assert.equal(b.plan,'fish');
    let matched=false,plunge=false,air=false;
    for(let i=0;i<188;i++){
      t.step();
      const {beat,up,under}=dipOf(a,s.state.tick,1);
      const other=dipOf(b,s.state.tick,1).beat;
      if(beat>=0&&other>=0){
        matched=true;
        assert.equal(beat===other,id!=='brown_pelican');
      }
      if(up>.7)air=true;
      if(air&&under>.5)plunge=true;
    }
    assert.ok(matched,id);
    assert.equal(plunge,id==='brown_pelican',id);
  }
});

test('the kiwi probes leaf litter and the father incubates a clutch through save and hatch',()=>{
  const t=exhibit('kiwi'),a=t.sim.state.animals[0];
  assert.equal(t.perform(a.id,'dig'),'');
  for(let i=0;i<180&&a.act!=='enrich';i++)t.step();
  assert.equal(habitWord(t.sim,a),'Probing for worms');
  assert.ok(!t.activities(a.id).some(q=>q.key==='flight'));
  const s=field();yard(s,10,10,12,12,'moat');
  const [father,mother]=herd(s,'kiwi',15,15,2);
  for(let i=0;i<300&&!father.pregnant;i++){
    mother.happiness=father.happiness=100;animalMonth(s);
  }
  assert.equal(father.damOfYoung,mother.id);
  assert.equal(mother.pregnant,0);
  assert.ok(s.state.messages.some(m=>m.text.includes('incubating')));
  const next=loadSim(saveSim(s));
  next.state.tick=father.pregnant-1;
  for(let i=0;i<40&&next.state.animals.length===2;i++)next.step();
  const chick=next.state.animals[2];
  assert.equal(chick.sire,father.id);assert.equal(chick.dam,mother.id);
});
