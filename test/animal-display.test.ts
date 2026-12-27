import assert from 'node:assert/strict';
import test from 'node:test';
import {field} from './fixture-people.ts';
import {SPECIES} from '../src/content/index.ts';
import type {SpeciesId} from '../src/core/types.ts';
import {DUET_TICKS} from '../src/core/wildlife.ts';
import {Rig} from '../src/render/view-camera.ts';
import {habitWord} from '../src/sim/animal-habits.ts';
import {tileAt,wetAt} from '../src/sim/animal-nav.ts';
import {moveAnimals} from '../src/sim/animals.ts';
import {tryExhibit} from '../src/sim/exhibit-trial.ts';
import {newEnclosure,habitatPrint} from '../src/sim/habitat-print.ts';
import {saveSim,loadSim} from '../src/sim/sim.ts';
import {suitability} from '../src/sim/suitability.ts';

function visit(id:SpeciesId,variation=0){
  const park=field({freeBuild:true}),p=newEnclosure(park,id);
  p.variation=variation;
  const q=habitatPrint(park,p)!,snapshot=saveSim(park);
  const trial=tryExhibit(park,q.print);
  if(typeof trial==='string')throw Error(id+' '+trial);
  const s=trial.sim,a=s.state.animals.find(q=>q.sex==='m')!,b=s.state.animals.find(q=>q.sex==='f')!;
  assert.ok(a&&b);
  const waitFor=(check:()=>boolean)=>{
    for(let t=0;t<210;t++){if(check())return;trial.step();}
    assert.fail(id+' '+variation+' '+a.act+' '+a.plan);
  };
  return {trial,s,a,b,waitFor,intact:()=>assert.equal(saveSim(park),snapshot)};
}

test('cranes arrive from both sides and swans meet on land or in the water, even near the ends of the pool',()=>{
  for(const id of ['crowned_crane','sandhill_crane','trumpeter_swan'] as const){
    for(const v of [0,3,7,9,12,22,28,30,66,81,391,510,1010]){
      const {trial,s,a,b,waitFor,intact}=visit(id,v);
      assert.equal(a.suitability,suitability(s,a).score);
      assert.ok(a.happiness>65&&b.happiness>65);
      assert.ok(trial.activities(a.id).some(q=>q.key==='dance'));
      assert.equal(trial.perform(a.id,'dance'),'');
      assert.equal(a.displayWith,b.id);
      assert.equal(b.displayWith,a.id);
      waitFor(()=>a.act==='court');
      assert.equal(b.act,'court');
      assert.equal(a.actUntil,b.actUntil);
      assert.equal(a.actUntil,s.state.tick+DUET_TICKS);
      assert.ok(habitWord(s,a)?.includes(b.name));
      assert.ok(habitWord(s,b)?.includes(a.name));
      const wet=(x:number,y:number)=>wetAt(s,tileAt(s,x,y));
      if(id!=='trumpeter_swan')assert.equal(wet(a.x,a.y)||wet(b.x,b.y),false);
      const social=a.social;
      for(let k=0;k<DUET_TICKS-1;k++)trial.step();
      assert.equal(a.act,'court');
      assert.equal(b.act,'court');
      assert.ok(a.social>social);
      assert.ok(Math.cos(a.heading-b.heading)<-.97);
      trial.step();
      assert.ok(!a.displayWith&&!b.displayWith);
      assert.equal(s.state.animals.length,2);
      assert.equal(!!b.pregnant,false);
      intact();
    }
  }
});

test('a display saves on the approach and ends promptly when the breeding plan changes',()=>{
  const {trial,s,a,b,waitFor}=visit('sandhill_crane');
  assert.equal(trial.perform(a.id,'dance'),'');
  const copy=loadSim(saveSim(s));
  for(let i=0;i<40;i++){trial.step();copy.state.tick++;moveAnimals(copy);}
  assert.deepEqual(copy.state.animals,s.state.animals);
  waitFor(()=>a.act==='court');
  assert.ok(s.apply({type:'breeding',id:b.id,partner:'pause'}).ok);
  trial.step();
  assert.ok(!a.displayWith&&!b.displayWith);
  assert.notEqual(a.plan,'court');
  assert.ok(trial.perform(a.id,'dance'));
  assert.equal(b.breedWith,0);
});

test('a dance needs settled, unrelated adults who can spare the time',()=>{
  for(const change of ['hungry','kin','sick','sleep','young','unhappy','paired','feeding']){
    const {trial,s,a,b}=visit('trumpeter_swan');
    if(change==='hungry')b.hunger=10;
    if(change==='kin')b.sire=a.id;
    if(change==='sick')b.health=34;
    if(change==='sleep')b.act='sleep';
    if(change==='young')b.born=s.state.tick;
    if(change==='unhappy')b.happiness=65;
    if(change==='paired')b.breedWith=999;
    if(change==='feeding')trial.feed();
    const before=saveSim(s);
    assert.ok(trial.perform(a.id,'dance'),change);
    assert.equal(saveSim(s),before,change);
  }
});

test('the preview menu follows anatomy, age and access to the pool',()=>{
  for(const id of ['wild_turkey','peafowl'] as const){
    const {trial,s,a,b}=visit(id);
    assert.ok(trial.perform(b.id,'fan'));
    assert.equal(trial.perform(a.id,'fan'),'');
    assert.equal(a.act,'court');
    assert.match(habitWord(s,a)!,/tail/);
    a.born=s.state.tick;
    assert.ok(!trial.activities(a.id).some(q=>q.key==='fan'));
  }
  for(const id of ['trumpeter_swan','hippo','sandhill_crane','amur_tiger'] as const){
    const {trial,s,a,waitFor}=visit(id);
    assert.equal(trial.perform(a.id,'dip'),'');
    waitFor(()=>a.act==='swim'&&wetAt(s,tileAt(s,a.x,a.y)));
  }
  const {trial,a}=visit('elk');
  assert.equal(trial.perform(a.id,'call'),'');
  assert.equal(a.act,'roar');
  assert.ok(trial.perform(a.id,'dip'));
});

test('scratching animals seek bare soil and leave their own zoo untouched',()=>{
  for(const id of ['american_badger','honey_badger','fennec','wombat','meerkat','prairie_dog','aardvark','pangolin','armadillo'] as const){
    const {trial,s,a,waitFor,intact}=visit(id);
    const soil=Array.from(s.state.world.terrain);
    assert.equal(trial.perform(a.id,'dig'),'',SPECIES[id].name);
    waitFor(()=>a.plan==='dig'&&a.act==='enrich');
    const t=tileAt(s,a.x,a.y);
    assert.ok(!s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length&&!wetAt(s,t));
    assert.match(habitWord(s,a)!,/Digging/);
    assert.deepEqual(Array.from(s.state.world.terrain),soil);
    intact();
  }
});

test('a paired display widens the frame once and leaves manual framing alone',()=>{
  for(const [w,h] of [[1280,800],[390,844],[844,390]]){
    const lens=new Rig(40,40,0);
    lens.resize(w,h);lens.close=true;lens.still=true;
    lens.portrait({x:15,up:.6,y:14},.8,1.15,0);
    const single=lens.span;
    lens.activity('pair1',0,1.4,3.1,1.42);
    assert.ok(lens.span>single&&lens.span>=3.1*1.2);
    const yaw=lens.yaw;
    lens.activity('pair1',Math.PI*.5,1.4,3.1,1.42);
    assert.equal(lens.yaw,yaw);
    lens.orbit(127,0);
    const manual=lens.yaw;
    lens.frameWings(0);
    lens.activity('pair2',-.63,1.4,3.1,1.42);
    assert.equal(lens.yaw,manual);
    lens.zoomBy(2);
    const span=lens.span;
    lens.activity('pair2',-.67,1.4,5.2,1.42);
    assert.equal(lens.span,span);
  }
});
