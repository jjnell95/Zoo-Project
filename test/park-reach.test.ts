// The length of a day out follows the exhibits guests can walk to and look into, however they came to be out of reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { farSide } from '../src/sim/park-reach.ts';
import { field, herd, pave, yard } from './fixture-people.ts';

const avenue = (yards: number, occupied: number) => {
  const s = field({ size: [40, 150] }), { x, y } = s.state.entrance; pave(s, x, y - 124, 1, 125);
  const all = Array.from({ length: yards }, (_, i) => { const e = yard(s, x + 2, y - 12 - i * 15, 8, 8, 'moat', 'savanna'); if (i < occupied) herd(s, 'zebra', x + 5, y - 9 - i * 15, 2); return e; });
  return { s, all, x, y };
};

test('an exhibit nobody lives in does not lengthen the day', () => {
  const plain = farSide(avenue(3, 3).s), { s, x, y } = avenue(8, 3);
  assert.equal(farSide(s), plain, 'five empty yards farther out');
  // Somebody moves into the farthest four, with nothing built.
  for (let i = 4; i < 8; i++) herd(s, 'zebra', x + 5, y - 9 - i * 15, 2);
  s.step(); assert.ok(farSide(s) > plain + 20, `${farSide(s)} against ${plain}`);
});

test('planting that moves the good views farther along counts at once, as it does after loading', () => {
  const { s, x, y } = avenue(8, 8), before = farSide(s);
  const { paths, exhibits } = s.d.versions;
  // A thicket along the near half of every yard. Guests walk on to where they can see in.
  const items = Array.from({ length: 8 }, (_, i) => i).flatMap(i => Array.from({ length: 5 * 2 * 8 }, (_, k) =>
    ({ def: 'bamboo' as const, x: x + 1.25 + (k % 8) * 0.5, y: y - 8 - i * 15 + (k >> 3) * 0.5 + 0.25 })));
  const done = s.apply({ type: 'prop', items }); assert.ok(done.ok, done.reason);
  assert.deepEqual([s.d.versions.paths, s.d.versions.exhibits], [paths, exhibits], 'only planting has changed');
  const after = farSide(loadSim(saveSim(s))); assert.notEqual(after, before, 'the thicket makes no difference here');
  assert.equal(farSide(s), after);
});
