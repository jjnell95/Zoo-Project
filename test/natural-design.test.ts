import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN_IDS } from '../src/content/index.ts';
import type { SpeciesId, Suitability } from '../src/core/types.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { printCost } from '../src/sim/blueprint.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure, type Enclosure } from '../src/sim/habitat-print.ts';
import { livingPlan } from '../src/sim/natural-design.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { liking, suitability } from '../src/sim/suitability.ts';
import { field, must } from './fixture-people.ts';

const park=field({freeBuild:true});
const play=(q:Suitability)=>q.parts.find(f=>f.key==='enrichment')!;

function change(id:SpeciesId,options:Partial<Enclosure>={}){
  const p={...newEnclosure(park,id),...options},before=structuredClone(p);
  const start=habitatPrint(park,p)!.print;
  const result=livingPlan(park,p);
  assert.deepEqual(p,before);
  assert.ok(result,id);
  const built=habitatPrint(park,result.design)!.print;
  assert.deepEqual(built,result.layout.print);
  const now=plannedCare(park,built),then=plannedCare(park,start);
  const trial=tryExhibit(park,built);
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim;
  for(const [key,q] of then){
    const care=now.get(key)!;
    const animal=s.state.animals.find(a=>a.species===key)!;
    assert.ok(care.score>=q.score-1e-5,key);
    assert.ok(play(care).score>=play(q).score,key);
    assert.deepEqual(play(suitability(s,animal)),play(care),key);
  }
  return {start,result,built,trial,now,s};
}

test('natural enrichment makes a real site an animal can use and trims automatic equipment',()=>{
  for(const [id,key] of [['elephant','wallow'],['zebra','graze'],['mallard','dabble'],['hawksbill','forage'],['red_panda','fruit']] as const){
    const {start,built,trial,s,result}=change(id);
    assert.ok(printCost(built)<printCost(start)&&result.removed.length,id);
    const a=s.state.animals[0];
    assert.ok(trial.activities(a.id).some(q=>q.key===key),id);
    assert.equal(trial.perform(a.id,key),'',id);
    assert.ok(play(suitability(s,a)).activities?.length,id);
  }
});

test('natural choices protect every species in a mixed exhibit, hand-painted cells and selected equipment',()=>{
  const {now,built}=change('zebra',{neighbors:['giraffe','gazelle'],width:14,depth:11});
  assert.equal(now.size,3);
  for(const key of ['zebra','gazelle'] as const)assert.ok(play(now.get(key)!).activities?.includes('Grazing pasture'));
  assert.ok(built.stands.some(b=>b.def==='browse_rack'));
  const p=newEnclosure(park,'elephant'),{width:w,depth:h}=p,tiles=new Uint8Array(w*h);
  const t=w*3+3;
  tiles[t]=TERRAIN_IDS.indexOf('game_trail')+1;
  const elephant=change('elephant',{paint:{w,h,tiles},toys:['mud_wallow','browse_rack']});
  assert.equal(elephant.result.design.paint!.tiles[t],tiles[t]);
  assert.deepEqual(elephant.result.removed,[]);
  for(const def of ['mud_wallow','browse_rack'])assert.ok(elephant.built.stands.some(b=>b.def===def));
});

test('a bare exhibit can gain forage without adding equipment or filling a hand-cleared spot',()=>{
  for(const id of ['red_panda','mallard','hawksbill'] as const){
    const {result,trial,s}=change(id,{foliage:0,toys:[],arrangement:{furnishings:[],plants:[{x:.45,y:.56,id:null}]}});
    assert.equal(result.changes.length,1);
    assert.deepEqual(result.design.toys,[]);
    assert.deepEqual(result.design.arrangement?.plants[0],{x:.45,y:.56,id:null});
    const a=s.state.animals[0];
    assert.ok(trial.activities(a.id).some(q=>q.key===({red_panda:'fruit',mallard:'dabble',hawksbill:'forage'} as const)[id]));
  }
});

test('credit for a feeding bed survives a save, disappears on removal and is forecast before replanting',()=>{
  const {s}=change('mallard',{foliage:0,toys:[]});
  const copy=loadSim(saveSim(s)),a=copy.state.animals[0];
  const f=()=>play(suitability(copy,a));
  assert.ok(f().activities?.length);
  const plant=copy.state.props.find(q=>q.def==='reeds')??copy.state.props[0];
  const {score}=f();
  must(copy,{type:'bulldoze',what:'props',tiles:[tileAt(copy,plant.x,plant.y)]});
  assert.ok(!f().activities&&f().score<score);
  assert.equal(liking(copy,'mallard',{prop:plant.def},a.exhibit),1);
  assert.ok(!f().activities);
});
