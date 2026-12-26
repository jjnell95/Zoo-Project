import assert from 'node:assert/strict';
import test from 'node:test';
import { NORTHERN_IDS } from '../src/content/ids.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { voiceOf, voiceStage, VOICE } from '../src/audio/voices.ts';
import { greets } from '../src/sim/animal-family.ts';
import { canAdoptFamily } from '../src/sim/adoption.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { field } from './fixture-people.ts';

test('mountain, meadow and wetland groups arrive with their requirements met',()=>{
  const zoo=field({freeBuild:true});
  for(const id of NORTHERN_IDS) {
    const p=newEnclosure(zoo,id),q=habitatPrint(zoo,p)!;
    const score=plannedCare(zoo,q.print).get(id)!.score;
    assert.ok(score>97,id+' '+score);
    const t=tryExhibit(zoo,q.print);
    if(typeof t==='string')throw Error(t);
    const residents=t.sim.state.animals;
    assert.ok(residents.length>=SPECIES[id].groupMin);
    assert.ok(residents.every(a=>Math.abs(a.suitability-score)<.01),id);
    let inPool=0;
    for(let i=0;i<1200;i++){
      t.step();
      for(const a of residents)if(wetAt(t.sim,tileAt(t.sim,a.x,a.y)))inPool++;
    }
    if(id==='trumpeter_swan')assert.ok(inPool>500,'time on water');
    else if(id==='sandhill_crane')assert.ok(inPool>55,'time in shallows');
    else assert.equal(inPool,0,id);
  }
});

test('the invitation works from either member of a family, from a young badger to an elephant calf',()=>{
  const zoo=field({freeBuild:true});
  for(const id of SPECIES_IDS.filter(id=>greets(id)&&canAdoptFamily(id))){
    const p=newEnclosure(zoo,id);
    p.family=true;
    const t=tryExhibit(zoo,habitatPrint(zoo,p)!.print);
    if(typeof t==='string')throw Error(t);
    const s=t.sim,herd=s.state.animals,c=herd.find(q=>q.dam)!,dam=s.d.byId.animal(c.dam)!;
    assert.equal(t.activities(c.id).find(q=>q.key==='family')?.label,'Greet mother');
    assert.equal(t.activities(dam.id).find(q=>q.key==='family')?.label,'Greet young');
    assert.equal(t.perform(dam.id,'family'),'',id);
    assert.equal(t.perform(c.id,'family'),'',id);
    let met=0;
    for(let n=0;n<380&&met<22;n++){
      t.step();
      if(c.act==='social'&&dam.act==='social'&&c.familyWith===dam.id){
        met++;
        assert.match(habitWord(s,c)!,/Nuzzling/);
        assert.ok(habitWord(s,dam)?.includes(c.name));
      }
    }
    assert.equal(met,22,id);
  }
});

test('new species have their own voices and young animals do not use adult display calls',()=>{
  assert.equal(new Set(NORTHERN_IDS.map(id=>VOICE[id][0])).size,NORTHERN_IDS.length);
  assert.equal(voiceStage('elk','f'),'female');
  assert.equal(voiceStage('wild_turkey','f',true),'young');
  assert.equal(voiceStage('sandhill_crane','m',true),'young');
  const sr=22050;
  for(const id of SPECIES_IDS){
    const stages=new Set([voiceStage(id,'m',true),voiceStage(id,'f')]);
    for(const stage of stages)if(stage!=='adult'){
      const samples=voiceOf(id,sr,stage);
      assert.notDeepEqual(samples,voiceOf(id,sr));
      assert.ok(samples.length>sr*.2&&samples.length<sr*2.6);
      assert.ok(Math.abs(samples.at(-1)!)<.01,id);
      let sum=0;
      for(const v of samples){assert.ok(Math.abs(v)<.81,id);sum+=v*v;}
      const rms=Math.sqrt(sum/samples.length);
      assert.ok(rms>.02&&rms<.26,id);
    }
  }
});
