import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign } from '../src/content/zoo-design.ts';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { customGame } from '../src/sim/designer.ts';
import { newPlaza,plazaPrint,stationPlaza } from '../src/sim/plaza.ts';
import { editOpening,playOpening,setOpeningRules,exhibitView } from '../src/sim/opening.ts';
import { createSim,saveSim,loadSim } from '../src/sim/sim.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { servedExhibits } from '../src/sim/paths.ts';
import { herd,yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

const layout=()=>{
  const d=newDesign();
  d.size=56;d.terrain='plain';d.trees=d.hills=d.water=0;
  d.research=false; d.budget=2500;
  const s=createSim(customGame(d,true)), w=s.state.world, t=idx(w,28,44);
  ok(s,{type:'transport',plan:{kind:'gondola',open:true,loop:true,color:'teal',name:'Cloud',stops:[
    {name:'Gate',tile:t},{name:'Plains',tile:idx(w,11,18)},{name:'Cove',tile:idx(w,35,10)}]}});
  const p=newPlaza(s);p.shops[1]='restroom';p.signs[0]='Swift Snacks';
  ok(s,stationPlaza(s,plazaPrint(p),t));
  yard(s,9,26,11,9,'moat','savanna');
  herd(s,'zebra',14,30,3);
  return s;
};

test('building first keeps the clock still, preserves the layout and starts a new budget',()=>{
  const s=layout(),st=s.state;
  assert.ok(st.planning&&st.freeBuild);
  const before=saveSim(s);
  for(let i=0;i<500;i++)s.step();
  assert.ok(saveSim(s)===before);
  const old=s.edits;
  setOpeningRules(s,{name:'Zebra Meadows',research:false,budget:10000,months:24,
    tasks:[{kind:'stations',target:4},{kind:'transport_rides',target:130}]});
  assert.equal(s.edits,old+1);
  assert.equal(s.scenario.goals.length,2);
  assert.ok(s.canUndo());
  const changes=saveSim(s),again=loadSim(changes);
  assert.ok(again.state.planning);
  assert.equal(again.state.design!.budget,10000);
  assert.equal(again.scenario.deadlineMonths,24);
  const game=playOpening(again);
  assert.equal(game.state.money,10000);
  assert.equal(game.state.zooName,'Zebra Meadows');
  assert.ok(!game.state.freeBuild&&!game.state.planning&&!game.state.sandbox&&!game.canUndo());
  assert.deepEqual(game.state.ledger,{});
  assert.ok(game.state.research.done.length<st.research.done.length);
  assert.equal(game.state.animals.length,3);
  assert.ok(game.state.transport?.[0].loop);
  assert.equal(game.state.buildings.find(b=>b.def==='snack_kiosk')!.facade?.sign,'Swift Snacks');
  assert.ok(saveSim(s)===changes);
  assert.ok(game.state.openingPlan===saveSim(again));
  for(let i=0;i<TICKS_PER_DAY;i++)game.step();
  assert.equal(game.state.tick,TICKS_PER_DAY);
  ok(game,{type:'removeLine',id:game.state.transport![0].id});
  const back=editOpening(loadSim(saveSim(game)));
  assert.ok(back.state.planning && !back.state.openingPlan);
  assert.equal(back.state.tick,0);
  assert.ok(back.state.transport?.[0].loop);
  assert.ok(saveSim(back)===saveSim(again));
  assert.ok(saveSim(playOpening(back)).length===saveSim(playOpening(again)).length);
  assert.throws(()=>playOpening(game));
  assert.throws(()=>editOpening(back));
});

test('goals can be won from a built start and changed on replay, never pausing a normal save',()=>{
  const s=layout();
  setOpeningRules(s,{name:'Highlands',research:true,budget:0,months:12,tasks:[{kind:'facilities',target:2}]});
  const play=playOpening(s);
  for(let i=0;i<TICKS_PER_DAY;i++) play.step();
  assert.equal(play.state.outcome,'won');
  const plan=editOpening(play);
  setOpeningRules(plan,{name:'Forever',research:false,budget:5000,months:0,tasks:[]});
  const free=playOpening(plan);
  assert.ok(!free.state.freeBuild && free.state.sandbox && !free.state.planning);
  free.step(); free.state.planning=true;
  const backed=loadSim(saveSim(free));
  assert.equal(backed.state.planning,undefined);
  backed.step();assert.equal(backed.state.tick,2);
});

test('a custom brief and goals follow real station walks, surviving opening, closing and replay',()=>{
  const s=layout(),w=s.state.world, tile=(y:number)=>idx(w,11,y);
  const brief='Bring visitors to the grasslands by cable car.';
  setOpeningRules(s,{...s.state.design!,name:'Zephyr',brief,tasks:[
    {kind:'decorated_paths',target:7},{kind:'lines',target:1},{kind:'loops',target:1},{kind:'served_exhibits',target:1}
  ]});
  const progress=()=>s.scenario.goals.map(g=>goalProgress(s,g).value);
  assert.deepEqual(progress(),[0,0,0,0]);
  ok(s,{type:'path',tiles:[48,49,50,51,52,53].map(y=>idx(w,28,y)),path:'brick'});
  const base=progress()[0];
  assert.equal(s.scenario.brief,brief);assert.deepEqual(progress(),[base,1,1,0]);
  const tiles=[19,20,21,22,23,24,25].map(tile);
  ok(s,{type:'path',tiles:tiles.slice(1),path:'sunburst',edging:'lanterns'});
  assert.deepEqual(progress(),[base,1,1,0],'a gap in the footpath breaks the walk');
  ok(s,{type:'path',tiles:[tile(19)],path:'sunburst',edging:'lanterns'});
  assert.deepEqual(progress(),[base+7,1,1,1]);
  const near=servedExhibits(s,[tile(18)],8);
  assert.equal(near.length,1);assert.ok(near[0].steps>0);
  assert.equal(servedExhibits(s,[tile(18)],near[0].steps-1).length,0);
  const line=s.state.transport![0];
  ok(s,{type:'transport',id:line.id,plan:{...line,open:false}});
  assert.deepEqual(progress(),[base,0,0,0]);
  assert.ok(s.undo().ok);assert.deepEqual(progress(),[base+7,1,1,1]);
  const open=loadSim(saveSim(playOpening(s)));
  assert.equal(open.scenario.brief,brief);
  assert.ok(open.scenario.goals.every(g=>goalProgress(open,g).done));
  const replay=editOpening(open);
  assert.equal(replay.scenario.brief,brief);
  setOpeningRules(replay,{...replay.state.design!,brief:undefined});
  assert.notEqual(replay.scenario.brief,brief);
});

test('opening at a favorite exhibit survives editing, opening and returning to the saved park',()=>{
  const d={...newDesign(),trees:0,hills:0,water:0,terrain:'plain' as const};
  const s=createSim(customGame(d,true)),e=yard(s,10,12,12,8);
  const view=exhibitView(s,e,3);
  assert.deepEqual([view.x,view.y,view.rot],[16,16,3]);
  for(const bad of [{x:-1},{x:NaN},{y:999},{rot:4},{span:Infinity},{span:1}]){
    assert.throws(()=>setOpeningRules(s,{...d,openingView:{...view,...bad}}));
    assert.equal(s.state.openingView,undefined);
  }
  const edits=s.edits;
  setOpeningRules(s,{...d,openingView:view});
  assert.ok(s.edits>edits);
  const next=loadSim(saveSim(playOpening(s)));
  assert.deepEqual(next.state.openingView,view);
  const plan=editOpening(next);
  setOpeningRules(plan,{...d,name:'The Herd'});
  assert.deepEqual(plan.state.openingView,view);
  setOpeningRules(plan,{...d,openingView:null});
  assert.equal(plan.state.openingView,undefined);
});
