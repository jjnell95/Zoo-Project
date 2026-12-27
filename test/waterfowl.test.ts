import assert from 'node:assert/strict';
import test from 'node:test';
import { PROPS, SPECIES } from '../src/content/index.ts';
import { WATERFOWL_IDS, type SpeciesId } from '../src/content/ids.ts';
import { angDiff } from '../src/core/grid.ts';
import { DABBLE_TICKS, dabbleAt, divingDuck, isSwan, pondMenu } from '../src/core/waterfowl.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { exhibitGarden } from '../src/sim/exhibit-garden.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { voiceOf } from '../src/audio/voices.ts';
import { field, must } from './fixture-people.ts';

const birds:SpeciesId[]=['trumpeter_swan',...WATERFOWL_IDS];
const s=field({freeBuild:true});
function lake(id:SpeciesId,variation=0,count=0){
  const config={...newEnclosure(s,id),variation,...(count?{foliage:0}:{})};
  const trial=tryExhibit(s,habitatPrint(s,config)!.print);
  if(typeof trial==='string')throw Error(trial);
  const park=trial.sim,a=park.state.animals[0],e=park.d.byId.exhibit(a.exhibit)!;
  if(count){
    const bed=exhibitGarden(park,e).design({style:'forage',count});
    assert.ok(bed.ok&&bed.plants.length,id);
    assert.ok(bed.plants.every(p=>pondMenu(id)!.has(p.def)&&wetAt(park,tileAt(park,p.x,p.y))),id);
    must(park,bed.cmd);
  }
  return {trial,park,a,e};
}

test('ducks, geese and swans visit real pond plants in the designer and the exhibit garden',()=>{
  for(const id of birds.filter(pondMenu))for(const planted of [false,true]){
    const {trial,park,a}=lake(id,planted?14:6,planted?4:0);
    assert.ok(trial.activities(a.id).some(o=>o.key==='dabble'),id);
    assert.equal(trial.perform(a.id,'dabble'),'');
    const plant=park.state.props.find(p=>p.id===a.pond?.plant)!;
    assert.ok(plant&&pondMenu(id)!.has(plant.def),id);
    assert.equal(a.pond!.meal,divingDuck(id)?'dive':id==='shoveler'?'sift':isSwan(id)||id.endsWith('_goose')?'dip':'tip');
    for(let i=0;i<360&&a.plan==='dabble'&&!a.dabbledAt;i++){
      trial.step();
      if(a.act!=='enrich'||a.actUntil-park.state.tick>DABBLE_TICKS-20)continue;
      assert.ok(wetAt(park,tileAt(park,a.x,a.y)),id);
      const angle=Math.atan2(plant.y-a.y,plant.x-a.x);
      assert.ok(Math.abs(angDiff(a.heading,angle))<.22,id);
      assert.ok(habitWord(park,a)?.includes(PROPS[plant.def].name.toLowerCase()),id);
    }
    assert.ok(a.dabbledAt,id);
  }
});

test('a feeding place is reserved and a saved visit gives one small snack without taking food from the keeper',()=>{
  const {trial,park,a,e}=lake('mallard',0,1);
  const cmd={type:'animalActivity',id:a.id,key:'dabble'} as const;
  const before=saveSim(park);
  assert.ok(park.preview(cmd).ok);assert.equal(saveSim(park),before);
  must(park,cmd);
  const other=park.d.animalsIn(e.id).find(b=>b.id!==a.id)!;
  assert.ok(!park.preview({...cmd,id:other.id}).ok);
  for(let i=0;i<350&&a.act!=='enrich';i++)trial.step();
  assert.equal(a.act,'enrich');
  const copy=loadSim(saveSim(park)),q=copy.d.byId.animal(a.id)!;
  assert.deepEqual(q.pond,a.pond);
  const rations=copy.d.byId.exhibit(e.id)!.food;
  q.hunger=72;q.stimulation=41;
  while(copy.state.tick<q.actUntil-7){copy.state.tick++;moveAnimals(copy);}
  assert.equal(q.dabbledAt,undefined);
  const hunger=q.hunger,interest=q.stimulation;
  for(let i=0;i<6;i++){copy.state.tick++;moveAnimals(copy);}
  assert.equal(q.dabbledAt,copy.state.tick-5);
  assert.equal(q.hunger,hunger+3);
  assert.ok(q.stimulation>=interest+5);
  assert.equal(copy.d.byId.exhibit(e.id)!.food,rations);
});

test('removing a pond bed or draining the feeding spot cancels a visit before the bird takes a bite',()=>{
  for(const when of ['approach','rest','drain']){
    const {trial,park,a}=lake('wood_duck',0,1);
    assert.equal(trial.perform(a.id,'dabble'),'');
    const p=park.state.props.find(p=>p.id===a.pond!.plant)!;
    if(when!=='approach')for(let i=0;i<350&&a.act!=='enrich';i++)trial.step();
    if(when==='drain')must(park,{type:'terrain',tiles:[tileAt(park,a.x,a.y)],terrain:'mud'});
    else must(park,{type:'bulldoze',tiles:[tileAt(park,p.x,p.y)],what:'props'});
    trial.step();
    assert.notEqual(a.plan,'dabble');assert.equal(a.pond,undefined);assert.equal(a.dabbledAt,undefined);
  }
});

test('lake sounds and feeding cues reflect the species, age and sex',()=>{
  for(const id of WATERFOWL_IDS){
    const voice=voiceOf(id,24000);
    assert.notDeepEqual(voice,voiceOf(id,24000,'young'));
    assert.ok(voice.length>2400);
    assert.ok(SPECIES[id].mixes.every(m=>SPECIES[m].mixes.includes(id)));
  }
  assert.notDeepEqual(voiceOf('mallard',24000),voiceOf('mallard',24000,'female'));
  assert.equal(dabbleAt('dip',40).under,0);
  assert.equal(dabbleAt('sift',34).tip,0);
  assert.equal(dabbleAt('dive',37).under,1);
  for(const meal of ['dive','dip','sift','tip'] as const)for(const t of [0,DABBLE_TICKS]){
    const a=dabbleAt(meal,t);assert.equal(a.reach+a.tip+a.under,0);
  }
});
