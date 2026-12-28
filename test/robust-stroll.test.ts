import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, SCENARIOS } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { dice, land } from './core-util.ts';
import { parkCommand } from './robust-park-commands.ts';
import { park, PARKS, stroll, type Tally } from './robust-stroll.ts';

// ROBUST_ROUNDS=20 npm test -- robust-stroll    for a long walk
const ROUNDS = Number(process.env.ROBUST_ROUNDS ?? 1), tally: Tally = { built: new Set(), undone: 0, redone: 0, loads: 0 };

test('every order there is, in any mix, over the scenarios and freeform: previews keep their word, undo and redo lead to the very same zoo, saves play on', { timeout: 600000 }, () => {
  for (let round = 0; round < ROUNDS; round++) for (const [k, scenario] of [...SCENARIOS, SANDBOX].entries()) {
    const rich = (round + k) % 4 !== 3; stroll(createSim({ scenario, zooName: 'Stroll', ...(rich ? { money: 4e5, allResearch: true } : {}) }), dice(round * 7919 + k * 101 + 17), 45, `${scenario.id} round ${round}`, tally);
  }
  for (let round = 0; round < 2 * ROUNDS; round++) { const s = land({ size: [48, 48], seed: round + 1 }); s.state.freeBuild = round % 2 === 1; stroll(s, dice(round * 31 + 3), 140, `open land round ${round}`, tally); }
  for (const type of ['habitat', 'place', 'stamp', 'shift', 'paint', 'zooColors', 'path', 'terrain', 'sculpt', 'building', 'barrier', 'prop', 'buyAnimal']) assert.ok(tally.built.has(type), `no ${type} went through`);
  assert.ok(tally.undone > 60 && tally.redone > 30 && tally.loads > 3, JSON.stringify(tally));
});
test('and in the ready-made parks', { timeout: 600000 }, () => {
  for (let round = 0; round < ROUNDS; round++) for (const [k, f] of PARKS.entries()) { const s = park(f); if (round % 3 < 2) { s.state.freeBuild = false; s.state.money = 5e6; } stroll(s, dice(round * 7919 + k * 67 + 29), 22, `${f} round ${round}`, tally); }
});
test('dividing, resizing and furnishing exhibits, tank passages, trails, transport and shows, in any mix', { timeout: 600000 }, () => {
  const done: Tally = { built: new Set(), undone: 0, redone: 0, loads: 0 };
  for (let round = 0; round < ROUNDS; round++) for (const f of ['lantern-bay', 'glen'] as const) for (const seed of [3, 11]) {
    const s = park(f); delete s.state.planning;
    stroll(s, dice((round * 101 + seed) * 7919 + 31), 80, `${f} round ${round} seed ${seed}`, done, parkCommand);
  }
  const mine = ['divideExhibit', 'resizeExhibit', 'furnish', 'gallery', 'trail', 'transport', 'guestFacilities', 'pathPatrol', 'viewPlan', 'exhibitFence', 'stylePlants', 'feedingSpot', 'marineProgram'].filter(type => done.built.has(type));
  assert.ok(mine.length >= 6, `only ${mine.join()} went through`);
});
