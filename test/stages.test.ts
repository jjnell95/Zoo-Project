import assert from 'node:assert/strict';
import test from 'node:test';
import { newDesign, readDesign, type ZooDesign } from '../src/content/zoo-design.ts';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { createSim, saveSim, loadSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { setOpeningRules, playOpening, editOpening } from '../src/sim/opening.ts';
import { goalProgress, checkGoals } from '../src/sim/goals.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';
import { ok } from './core-util.ts';

function setup(){
  const d:ZooDesign={...newDesign(),size:40,budget:12000,terrain:'plain',hills:0,trees:0,water:0,
    staged:true,months:36,tasks:[{kind:'stations',target:2,grant:2000},{kind:'decorated_paths',target:8,grant:1500}]};
  d.service={name:'Marsh Express',kind:'monorail',open:true,color:'rose',stops:[
    {name:'First',tile:idx({w:40},20,28),bend:2},{name:'Second',tile:idx({w:40},10,16)}]};
  return d;
}

test('stages stay completed after remodeling, with one grant per stage even across saving and replay',()=>{
  const d=setup();d.border='stone';
  const draft=readDesignFile(designFile(d))!;
  assert.ok(draft.staged);assert.deepEqual(draft.tasks,d.tasks);
  const plan=createSim(customGame(draft,true));
  setOpeningRules(plan,{...draft,brief:'First connect both platforms.'});
  const game=playOpening(plan);
  const [first,next]=game.scenario.goals;
  assert.match(first.label,/Stage 1.+\$20,000 grant/);
  assert.equal(goalProgress(game,next).done,false);
  assert.ok(goalProgress(game,first).done);
  const cash=game.state.money;
  for(let i=1;i<TICKS_PER_DAY;i++)game.step();
  assert.deepEqual(game.state.goalsDone,[false,false]);
  assert.equal(game.state.ledger.grants,undefined);
  game.step();
  assert.deepEqual(game.state.goalsDone,[true,false]);
  assert.equal(game.state.outcome,'playing');
  assert.equal(game.state.ledger.grants,2000);
  const s=loadSim(saveSim(game));
  ok(s,{type:'removeLine',id:s.state.transport![0].id});
  assert.ok(goalProgress(s,s.scenario.goals[0]).done);
  for(let i=1;i<TICKS_PER_DAY;i++)s.step();
  assert.deepEqual(s.state.goalsDone,[true,false]);
  s.step();
  assert.deepEqual(s.state.goalsDone,[true,true]);
  assert.equal(s.state.ledger.grants,3500);
  for(let i=0;i<TICKS_PER_DAY;i++)s.step();
  assert.equal(s.state.ledger.grants,3500);
  assert.equal(s.state.outcome,'won');
  const replay=editOpening(s);
  assert.equal(saveSim(replay),saveSim(plan));
  assert.equal(playOpening(replay).state.money,cash);
});

test('simultaneous goals can be lost, but a construction grant cannot be claimed twice',()=>{
  const d=setup();delete d.staged;
  const game=createSim(customGame(d));
  const cash=game.state.money;
  checkGoals(game);
  assert.equal(game.state.money,cash+2000);
  assert.equal(game.state.ledger.grants,2000);
  const s=loadSim(saveSim(game)),l=s.state.transport![0];
  ok(s,{type:'transport',id:l.id,plan:{...l,open:false}});
  checkGoals(s);assert.deepEqual(s.state.goalsDone,[false,false]);
  ok(s,{type:'transport',id:l.id,plan:{...l,open:true}});
  checkGoals(s);
  assert.deepEqual(s.state.goalsDone,[true,false]);
  assert.equal(s.state.ledger.grants,2000);
});

test('invalid grant amounts and modes are refused, the stage option can be cleared before opening',()=>{
  const d=setup();
  for(const grant of [1e9,-5,.1,'five',null])assert.equal(readDesign({...d,tasks:[{...d.tasks[0],grant}]}),undefined);
  assert.equal(readDesign({...d,staged:'yes'}),undefined);
  const s=createSim(customGame(d,true));
  setOpeningRules(s,{...d,staged:false});
  assert.equal(s.state.design?.staged,undefined);
  assert.doesNotMatch(s.scenario.goals[0].label,/Stage/);
});
