import assert from 'node:assert/strict';
import test from 'node:test';
import type { Animal, SpeciesId } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { SEAL_COW, bodyOf } from '../src/core/bodies.ts';
import { voiceOf, voiceStage } from '../src/audio/voices.ts';
import { drawnLength, rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { beachStride } from '../src/render/animals-pinnipeds.ts';
import { bodyFor, call } from '../src/sim/animal-mind.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { youngWord } from '../src/sim/animal-names.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';

const id:SpeciesId='elephant_seal';
function visit(variation=0,shore=true){
  const park=field({freeBuild:true}),{print}=habitatPrint(park,{...newEnclosure(park,id),shore,variation})!;
  assert.ok(plannedCare(park,print).get(id)!.score>=90,'variation '+variation);
  const trial=tryExhibit(park,print);
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim,bull=s.state.animals.find(q=>q.sex==='m')!,cow=s.state.animals.find(q=>q.sex==='f')!;
  const wet=(a:Animal)=>wetAt(s,tileAt(s,a.x,a.y));
  return {trial,s,bull,cow,wet};
}
const cue=(o:Partial<Cue>):Cue=>({act:'idle',t:3.2,dt:Infinity,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,air:0,dry:1,
  over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose(),...o});

test('a bull hauls out, rears and bellows, and will not do it afloat',()=>{
  for(const v of [0,3,7,12,22,30]){
    const {trial,s,bull,wet}=visit(v);
    assert.equal(trial.activities(bull.id).find(q=>q.key==='call')?.label,'Rear and bellow');
    trial.perform(bull.id,'dip');
    for(let t=0;t<250&&!wet(bull);t++)trial.step();
    assert.ok(wet(bull),'variation '+v);
    assert.match(trial.perform(bull.id,'call'),/ashore|finish/);
    for(let t=0;t<900&&trial.perform(bull.id,'haul');t++)trial.step();
    assert.equal(bull.plan,'haul');
    for(let t=0;t<260&&bull.act!=='sit';t++)trial.step();
    assert.equal(bull.act,'sit');assert.equal(wet(bull),false);
    let ready=trial.perform(bull.id,'call');
    for(let t=0;t<60&&ready;t++){trial.step();ready=trial.perform(bull.id,'call');}
    assert.equal(ready,'','variation '+v);
    assert.equal(bull.act,'roar');assert.equal(habitWord(s,bull),'Rearing up to bellow');
  }
});

test('a rested bull announces himself to the colony before his next swim',()=>{
  const {trial,bull,wet}=visit();
  assert.equal(trial.perform(bull.id,'haul'),'');
  for(let t=0;t<260&&bull.act!=='sit';t++)trial.step();
  assert.equal(bull.act,'sit');
  bull.hunger=100;
  bull.energy=90;
  bull.composure=100;
  bull.actUntil=trial.sim.state.tick+1;
  trial.step();
  assert.equal(wet(bull),false);assert.equal(bull.act,'roar');
  assert.equal(bull.plan,null,'the bellow does not keep restarting');
});

test('seals call back only from the beach, and never in a tank',()=>{
  const {trial,s,bull,cow}=visit();
  const w=s.state.world.w,tiles=s.state.exhibits[0].tiles;
  const put=(a:Animal,water:boolean)=>{
    const t=tiles.find(t=>wetAt(s,t)===water)!;
    a.x=t%w+.5;a.y=Math.floor(t/w)+.5;a.act='idle';a.plan=null;a.composure=100;
  };
  let answers=0;
  for(let i=0;i<40;i++){
    put(bull,false);put(cow,true);call(s,bull,[bull,cow]);assert.equal(cow.act,'idle');
    put(cow,false);call(s,bull,[bull,cow]);
    // The compiler still remembers the line above.
    if((cow.act as string)==='roar')answers++;
  }
  assert.ok(answers>5&&answers<35);
  assert.equal(trial.activities(cow.id).find(q=>q.key==='call')?.label,'Call');
  assert.ok(!visit(0,false).trial.activities(bull.id).some(q=>q.key==='call'));
});

test('a bellow carries on the same after loading a save',()=>{
  const {trial,s,bull}=visit(3);
  assert.equal(trial.perform(bull.id,'haul'),'');
  for(let t=0;t<260&&bull.act!=='sit';t++)trial.step();
  assert.equal(trial.perform(bull.id,'call'),'');
  const copy=loadSim(saveSim(s));
  assert.deepEqual(copy.state.animals,s.state.animals);
  for(let i=0;i<20;i++){trial.step();copy.state.tick++;moveAnimals(copy);}
  assert.deepEqual(copy.state.animals,s.state.animals);
});

test('the bull lifts his chest and swells his trunk while his hips and tail stay on the sand',()=>{
  const r=rigOf(id,true,false),nose=r.byName.get('nose')!;
  const at=(c:Cue)=>{settle(r,c);const j=animate(r,c);return {head:j.m[r.head*12+7]-r.belly,tail:j.m[r.tail[0]*12+7]-r.belly,trunk:j.sy[nose],jaw:-j.rz[r.jaw]};};
  const rest=at(cue({})),up=at(cue({act:'roar'})),wet=at(cue({act:'roar',dry:0}));
  assert.ok(up.head>rest.head+.45,`${rest.head} ${up.head}`);
  assert.ok(Math.abs(up.tail-rest.tail)<.12,`${rest.tail} ${up.tail}`);
  assert.ok(up.trunk>rest.trunk*1.15);assert.ok(up.jaw>.7);
  assert.ok(wet.head<up.head-.4);
  // A cow has no trunk and only raises her head.
  const f=rigOf(id,false,false);
  assert.equal(f.byName.get('nose'),undefined);
  assert.equal(rigOf(id,true,true).byName.get('nose'),undefined);
  const heads=(['idle','roar'] as const).map(act=>{const c=cue({act,male:false});settle(f,c);return animate(f,c).m[f.head*12+7];});
  assert.ok(heads[1]>heads[0]+.05&&heads[1]-heads[0]<up.head-rest.head);
});

test('a bull is far larger than his cows but no longer than the beach was built for',()=>{
  assert.ok(drawnLength(id)<drawnLength('walrus')*1.12);
  assert.ok(beachStride('elephant')>beachStride('seal'),'fewer, heavier heaves');
  const {s,bull,cow}=visit(),full=bodyOf(id,SPECIES[id].size);
  assert.deepEqual(bodyFor(s,bull),full);
  assert.ok(Math.abs(bodyFor(s,cow).fore-full.fore*SEAL_COW)<1e-9);
  const ripe=s.state.tick-cow.born,sizes=[0,.2,.4,.6,.8,1].map(k=>{cow.born=s.state.tick-Math.round(ripe*k);return bodyFor(s,cow).fore;});
  sizes.slice(1).forEach((v,i)=>assert.ok(v>=sizes[i],'she does not shrink as she grows '+sizes));
});

test('bulls, cows and pups each have a voice',()=>{
  assert.equal(youngWord(id),'pup');
  assert.equal(voiceStage(id,'m'),'adult');assert.equal(voiceStage(id,'f'),'female');assert.equal(voiceStage(id,'m',true),'young');
  const d=voiceOf(id,22050);
  assert.ok(d.length>22050*2&&d.length<22050*3);
  assert.ok(d.every(Number.isFinite)&&d.some(v=>Math.abs(v)>.1));
});

test('a cow on the beach raises a pup',()=>{
  const {s,bull,cow}=visit(),n=s.state.animals.length;
  cow.sireOfYoung=bull.id;cow.pregnant=s.state.tick+2;
  for(let i=0;i<40&&s.state.animals.length===n;i++)s.step();
  assert.deepEqual(s.state.animals.slice(n).map(q=>[q.species,q.dam,q.sire]),[[id,cow.id,bull.id]]);
});
