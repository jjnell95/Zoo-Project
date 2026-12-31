// A zoo too big to cross in the day a small one is given: animals a long walk from their food, and guests a long walk from the far exhibits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { starved } from '../src/sim/animal-mind.ts';
import { freshVisit, outing } from '../src/sim/guest-memory.ts';
import { closingTime, farSide, LONGEST, longWalk, NEARBY, PER_STEP } from '../src/sim/park-reach.ts';
import { LAST_CALL } from '../src/sim/trail-planner.ts';
import { field, herd, pave, smallZoo, yard } from './fixture-people.ts';

test('an animal a long walk from its food is called to it before it is starved, and one beside the tray when it always was', () => {
  const s = field(), e = yard(s, 6, 6, 30, 12, 'rampart', 'savanna'); e.food = 20; e.foodAt = 11 * s.state.world.w + 8;
  const [near] = herd(s, 'ankylosaurus', 9.5, 11.5, 1), [slow] = herd(s, 'ankylosaurus', 16.5, 11.5, 1), [quick] = herd(s, 'cheetah', 16.5, 9.5, 1), [far] = herd(s, 'ankylosaurus', 33.5, 11.5, 1);
  assert.ok(SPECIES.cheetah.speed > 2 * SPECIES.ankylosaurus.speed);
  for (const a of [near, slow, quick]) a.hunger = 55;
  assert.equal(starved(s, near), false); assert.equal(starved(s, slow), true, 'eight tiles is two weeks for an ankylosaurus'); assert.equal(starved(s, quick), false, 'and a few days for a cheetah');
  far.hunger = 67; assert.equal(starved(s, far), false, 'the allowance has a limit: it does not live at the tray'); far.hunger = 64; assert.equal(starved(s, far), true); near.hunger = 41; assert.equal(starved(s, near), true);
});

test('a slow animal at the far end of a big exhibit no longer goes hungry on the way to a full tray', () => {
  const s = field(), e = yard(s, 6, 6, 24, 14, 'rampart', 'savanna'); e.foodAt = 12 * s.state.world.w + 8;
  // Ten tiles from the tray. Called only once it was starved, it used to spend a quarter of its days on the Hungry list and came close to dying.
  const [a] = herd(s, 'megatherium', 18.5, 12.5, 1); a.hunger = 70; a.health = 95; let low = 100, days = 0;
  for (let t = 0; t < 200 * TICKS_PER_DAY; t++) { e.food = 20; s.step(); if (t % TICKS_PER_DAY === 0) { low = Math.min(low, a.hunger); if (a.hunger < 35) days++; } }
  assert.ok(low >= 38, `lowest ${low.toFixed(0)}`); assert.equal(days, 0, 'never once on the Hungry list');
});

test('a day out is as long as it was in a compact zoo, and longer where most exhibits are a long walk from the gate', () => {
  const small = smallZoo(); assert.ok(farSide(small) <= NEARBY); assert.equal(longWalk(small), 0); assert.equal(closingTime(small), LAST_CALL);
  // One avenue, 120 steps long, with yards all the way down it.
  const s = field({ size: [40, 150] }), { x, y } = s.state.entrance; pave(s, x, y - 124, 1, 125);
  for (let i = 0; i < 8; i++) { yard(s, x + 2, y - 12 - i * 15, 8, 8, 'moat', 'savanna'); herd(s, 'zebra', x + 5, y - 9 - i * 15, 2); }
  const far = farSide(s); assert.ok(far > 80 && far < 115, `far side ${far}`); assert.equal(longWalk(s), PER_STEP * (far - NEARBY)); assert.equal(closingTime(s), LAST_CALL + longWalk(s));
  const g = s.state.guests[0] ?? ({ id: 7 } as never), plain = freshVisit(s, g, 0, 8).plan, long = freshVisit(s, g, 0, 8, longWalk(s)).plan;
  assert.ok(plain - s.state.tick <= outing(8) * 1.2); assert.ok(long - plain >= longWalk(s) * 0.8 && long - plain <= longWalk(s) * 1.2);
  // Far enough, a zoo needs a train and not a longer day.
  const huge = field({ size: [40, 256] }), g2 = huge.state.entrance; pave(huge, g2.x, g2.y - 240, 1, 241);
  for (let i = 0; i < 6; i++) { yard(huge, g2.x + 2, g2.y - 150 - i * 15, 8, 8, 'moat', 'savanna'); herd(huge, 'zebra', g2.x + 5, g2.y - 147 - i * 15, 2); }
  assert.equal(longWalk(huge), LONGEST);
});

test('guests given the longer day reach the far end of a long zoo, where they did not', () => {
  const build = () => { const s = field({ size: [40, 150] }), { x, y } = s.state.entrance; pave(s, x, y - 124, 1, 125);
    const yards = Array.from({ length: 8 }, (_, i) => { const e = yard(s, x + 2, y - 12 - i * 15, 8, 8, 'moat', 'savanna'); herd(s, i % 2 ? 'zebra' : 'giraffe', x + 5, y - 9 - i * 15, 2); return e; });
    for (const a of s.state.animals) { a.health = 95; } return { s, yards }; };
  const { s, yards } = build(), last = yards.slice(-3).map(e => e.id), seen = new Set<number>(); let most = 0;
  for (let t = 0; t < 4500; t++) { for (const e of s.state.exhibits) e.food = 20; for (const a of s.state.animals) a.hunger = 90; s.step(); if (t % 5) continue;
    for (const g of s.state.guests) { most = Math.max(most, g.visited.length); if (g.state === 'view' && last.includes(g.goal.id)) seen.add(g.id); } }
  assert.ok(seen.size >= 5, `${seen.size} parties at the last three yards`); assert.ok(most >= 5, `most seen by one party: ${most}`);
});
