import test from 'node:test';
import assert from 'node:assert/strict';
import { freeMap, FREE_MAPS } from '../src/content/scenarios.ts';
import { newDesign } from '../src/content/zoo-design.ts';
import { createSim,saveSim,loadSim } from '../src/sim/sim.ts';
import { colorIndex } from '../src/core/animal-colors.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { courseFor } from '../src/sim/lure-lane.ts';
import { makePlan } from '../src/sim/remix.ts';
import { customGame } from '../src/sim/designer.ts';
import { playOpening,editOpening,setOpeningRules } from '../src/sim/opening.ts';
import { field,herd,yard,pave,hire,build } from './fixture-people.ts';
import { idx } from '../src/core/grid.ts';
import { ok } from './core-util.ts';
import { STYLES } from '../src/content/architecture.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';

test('start a new custom zoo from each Freeform map without touching the original',()=>{
  for(const m of FREE_MAPS){
    const game=createSim({scenario:freeMap(m,true),zooName:m.name});
    const live=saveSim(game);
    const next=makePlan(game,{name:'New '+m.name,staff:true,animals:true}),s=next.state;
    assert.equal(saveSim(game),live);
    assert.equal(s.scenario,'custom');assert.ok(s.planning && s.freeBuild);
    assert.deepEqual(s.world.path,game.state.world.path);
    assert.deepEqual(s.world.terrain,game.state.world.terrain);
    assert.deepEqual(s.props,game.state.props);
    assert.equal(s.animals.length,game.state.animals.length);
    assert.equal(s.staff.length,game.state.staff.length);
    const park=saveSim(next);assert.equal(saveSim(loadSim(park)),park);
    assert.equal(saveSim(editOpening(playOpening(next))),park);
  }
});

test('making a scenario preserves names, designs, assigned staff and age, with no guest or financial history',()=>{
  const live=field({freeBuild:true}),st=live.state,w=st.world;
  pave(live,28,44,1,9);pave(live,12,22,13,1);
  const e=yard(live,12,13,11,9,'moat','savanna');
  const animals=herd(live,'giraffe',16,17,2);
  const staff=hire(live,'keeper');
  ok(live,{type:'assign',staff:staff.id,exhibits:[e.id]});
  ok(live,{type:'rename',ref:{type:'exhibit',id:e.id},name:'Tall Trees'});
  const b=build(live,'gift_shop',31,43);
  ok(live,{type:'renovate',building:b.id,facade:{...STYLES[2].facade,sign:'River Gifts'},coat:STYLES[2].paint});
  ok(live,{type:'transport',plan:{name:'Red Line',open:true,kind:'monorail',color:'poppy',roof:'market',frequency:'frequent',
    stops:[{tile:idx(w,28,45),name:'South'},{tile:idx(w,15,22),name:'North'}]}});
  for(let i=0;i<280;i++)live.step();
  ok(live,{type:'setAdmission',price:1.33});
  assert.ok(st.guests.length && st.counters.rides);
  const before=saveSim(live);
  const full=makePlan(live,{name:'Tower',staff:true,animals:true}),a=full.state;
  assert.equal(saveSim(live),before);
  assert.equal(a.zooName,'Tower');assert.equal(a.admission,1.33);
  assert.equal(a.tick,0);assert.equal(a.guests.length,0);assert.equal(a.transport![0].riders,0);
  assert.equal(a.transport![0].roof,'market');assert.equal(a.transport![0].frequency,'frequent');
  assert.equal(a.staff[0].task.type,'none');assert.deepEqual(a.staff[0].assigned,[e.id]);
  assert.equal(a.animals[0].born,animals[0].born-st.tick);
  assert.equal(a.animals[1].name,animals[1].name);
  assert.equal(a.exhibits[0].name,'Tall Trees');assert.equal(a.exhibits[0].viewers,0);
  assert.equal(a.buildings.find(q=>q.id===b.id)?.facade?.sign,'River Gifts');
  assert.ok(a.world.litter.every(q=>q===0));
  const bare=makePlan(live,{name:'Shelters',staff:false,animals:false});
  assert.equal(bare.state.exhibits[0].intended,'giraffe');
  assert.equal(bare.state.animals.length+bare.state.staff.length,0);
  assert.equal(bare.state.exhibits.length,1);
  setOpeningRules(full,{...a.design!,month:10,admission:1.17,budget:9000,brief:'Reach the far bank.',tasks:[{kind:'transport_rides',target:100}]});
  const game=playOpening(loadSim(saveSim(full)));
  assert.equal(game.state.money,9000);assert.equal(game.state.startMonth,10);assert.equal(game.state.admission,1.17);
  for(let i=0;i<300;i++)game.step();
  assert.ok(game.state.counters.rides);
  assert.equal(saveSim(live),before);
});

test('capturing a running custom zoo snapshots current construction, never an older opening nested inside it',()=>{
  const s=playOpening(createSim(customGame({...newDesign(),terrain:'plain',trees:0,hills:0,water:0,brief:'Create a garden.'},true)));
  const first=editOpening(s);
  build(s,'gift_shop',19,39);
  for(let i=0;i<TICKS_PER_DAY;i++)s.step();
  const branch=makePlan(s,{name:'Branch',staff:true,animals:true});
  assert.equal(branch.state.openingPlan,undefined);
  assert.equal(branch.scenario.brief,s.scenario.brief);
  assert.equal(branch.state.buildings.length,first.state.buildings.length+1);
  assert.equal(editOpening(playOpening(branch)).state.buildings.length,branch.state.buildings.length);
  assert.throws(()=>makePlan(branch,{name:'again',staff:true,animals:true}));
});

test('a scenario keeps chosen tiger coats, partners, paused breeding and the hand-set chase course together',()=>{
  const live=field({freeBuild:true});
  yard(live,10,10,14,11,'rampart','savanna');
  const reel=build(live,'lure_reel',19,14);
  ok(live,{type:'lureCourse',building:reel.id,course:[-8,0]});
  const [mum,dad,other]=(['f','m','f'] as const).map((sex,i)=>
    spawnAnimal(live,'tiger',sex,12.5+i,13.5,{ageYears:6,color:1}));
  ok(live,{type:'breeding',id:mum.id,partner:dad.id});
  ok(live,{type:'breeding',id:other.id,partner:'pause'});
  ok(live,{type:'rename',ref:{type:'animal',id:other.id},name:'Pearl'});
  mum.pregnant=20;mum.sireOfYoung=dad.id;mum.mateColors=[1,1];
  other.act='sleep';other.actUntil=600;
  const original=saveSim(live);
  const plan=makePlan(live,{name:'Stripes',animals:true,staff:false});
  for(const sim of [loadSim(original),plan,loadSim(saveSim(plan)),playOpening(plan)]){
    for(const a of [mum,dad,other]){
      const copy=sim.d.byId.animal(a.id)!;
      assert.equal(copy.name,a.name);
      assert.equal(colorIndex(copy),1);
      assert.deepEqual(copy.colors,a.colors);
      assert.notEqual(copy.colors,a.colors);
      assert.equal(copy.breedWith,a.breedWith);
    }
    const copy=sim.d.byId.building(reel.id)!;
    assert.deepEqual(copy.course,[-8,0]);
    assert.notEqual(copy.course,reel.course);
    assert.deepEqual(courseFor(sim,copy),copy.course);
  }
  const fresh=plan.d.byId.animal(mum.id)!;
  assert.equal(fresh.pregnant,0);assert.equal(fresh.sireOfYoung,0);
  assert.equal(fresh.mateColors,undefined);
  assert.equal(plan.d.byId.animal(other.id)!.act,'idle');
  const bare=makePlan(live,{name:'Empty',animals:false,staff:false});
  assert.equal(bare.state.animals.length,0);
  assert.deepEqual(bare.d.byId.building(reel.id)!.course,[-8,0]);
  assert.equal(saveSim(live),original);
});

test('a scenario keeps the depth and light of a tank, and how roaming staff wait',()=>{
  const live=field({freeBuild:true}),e=yard(live,12,13,11,9,'tank_glass','sand');
  ok(live,{type:'tankDepth',exhibit:e.id,depth:5});
  ok(live,{type:'tankLight',exhibit:e.id,light:'twilight'});
  ok(live,{type:'reliefPosts',enabled:true});
  const plan=makePlan(live,{name:'Deep',staff:true,animals:true}),copy=plan.state.exhibits[0];
  assert.equal(copy.tankDepth,5);
  assert.equal(copy.tankLight,'twilight');
  assert.equal(plan.state.reliefPosts,true);
  const text=saveSim(plan);assert.equal(saveSim(loadSim(text)),text);
});
