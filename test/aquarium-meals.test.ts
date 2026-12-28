import test from 'node:test';
import assert from 'node:assert/strict';
import { idx, hEdge } from '../src/core/grid.ts';
import { debut, type MarineProgram } from '../src/core/marine.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { diveRoute } from '../src/sim/diving.ts';
import { automaticFood } from '../src/sim/exhibits.ts';
import { feedingSite } from '../src/sim/feeding-spot.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { casting, resting } from '../src/sim/shows.ts';
import { field, herd, must, yard } from './fixture-people.ts';
import { cove } from './show-ground.ts';

test('an automatic aquarium meal leaves room to turn and stays in range of the service ladder', () => {
  const s = field(), w = s.state.world, tank = yard(s, 8, 8, 28, 24, 'tank_glass');
  must(s, {type:'moveGate', exhibit:tank.id, edge:hEdge(w, 21, 8)});
  assert.equal(tank.foodAt, automaticFood(s, tank));
  assert.equal(feedingSite(s, tank, tank.foodAt).reason, '');
  const row = Math.floor(tank.foodAt / w.w);
  assert.ok(row >= 13 && row <= 19);
  assert.ok(diveRoute(s, tank, 20, true));
});

test('a saved automatic meal under a plant moves to clear water in play without landscaping the tank', () => {
  const s = field(), w = s.state.world, e = yard(s, 10, 10, 12, 10, 'tank_glass');
  herd(s, 'beluga', 15, 15, 2);
  must(s, { type:'prop', items:[{def:'gracilaria',x:14.5,y:11.5}] });
  const old = idx(w,14,11);
  e.foodAt = old;
  e.food = 8;
  const saved = saveSim(s), copy = loadSim(saved), tank = copy.d.byId.exhibit(e.id)!;
  assert.equal(saveSim(copy), saved);
  assert.ok(feedingSite(copy,tank,old).reason);
  for (let i = 0; i < TICKS_PER_DAY; i++) copy.step();
  assert.notEqual(tank.foodAt, old);
  assert.equal(feedingSite(copy,tank,tank.foodAt).reason, '');
  assert.equal(tank.food, 8 * .985);
  assert.deepEqual(copy.state.world.terrain, w.terrain);
  assert.deepEqual(copy.state.props, s.state.props);
});

test('a player-selected feeding spot near the glass survives construction and daily checks', () => {
  const s = field(), w = s.state.world, e = yard(s, 10, 10, 12, 10, 'tank_glass');
  herd(s, 'beluga', 15, 15, 2);
  const pin = idx(w,10,11);
  must(s, { type:'feedingSpot', exhibit:e.id, tile:pin });
  must(s, { type:'moveGate', exhibit:e.id, edge:hEdge(w,16,10) });
  for (let i = 0; i < 2 * TICKS_PER_DAY; i++) s.step();
  assert.equal(e.foodAt, pin);
  assert.equal(e.feedingSpot, pin);
});

test('a hungry swimmer takes one bite on passing the food before reaching a distant target', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 12, 10, 'tank_glass');
  must(s, {type:'feedingSpot',exhibit:e.id,tile:idx(w,13,13)});
  const [a] = herd(s, 'orca', 14.7, 13.5, 1);
  Object.assign(a, {x:14.7,px:14.7,y:13.5,py:13.5,tx:17.5,ty:13.5,act:'swim',plan:'swim',actUntil:160,hunger:24});
  e.food = 3;
  for (let i = 0; i < 3; i++) { s.state.tick++; moveAnimals(s); }
  assert.equal(a.act, 'eat');
  assert.equal(a.hunger, 74);
  assert.equal(e.food, 2);
  assert.ok(Math.hypot(a.x - 14.7, a.y - 13.5) < .6);
});

test('a long show leaves a hungry performer time to eat instead of booking through its next meal', () => {
  const {s,b,e,pod} = cove('orca'), [a] = pod;
  const short: MarineProgram = {...debut(),tank:e.id,cast:[a.id],acts:['look']};
  const long: MarineProgram = {...short,acts:['skim','wave','roll','parade','sound','bow']};
  a.hunger=34;
  assert.equal(resting(s,a,b,short), '');
  assert.equal(resting(s,a,b,long), 'Hungry');
  assert.equal(casting(s,b,e.id,long).length, 0);
  a.hunger=65;
  assert.deepEqual(casting(s,b,e.id,long).map(p=>p.id), [a.id]);
});
