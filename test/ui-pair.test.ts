import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createSim } from '../src/sim/sim.ts'; import { SCENARIOS } from '../src/content/index.ts'; import type { BarrierId, Command, Letter, Sim } from '../src/core/types.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts'; import { idx } from '../src/core/grid.ts';
import { pathTiles, perimeter, rectTiles } from '../src/ui/geom.ts'; import { allItems } from '../src/ui/catalogue.ts';
import { CALM_LINE, SEEN_LINE, lieOf, notePairs, pairLine, readPair, seenWord, standings, trailOf, verdict } from '../src/ui/pair.ts';
import { daysLeft, outcomeOf, paperOf, sender } from '../src/ui/post.ts'; import { LETTER_KINDS, LETTERS } from '../src/content/letters.ts'; import { dayDate } from '../src/ui/text.ts';

const R = { x: 8, y: 14, w: 8, h: 6 };
/** A cleared field with one zebra yard in it, and a walk to it from the gate along the sides asked for. */
function yard(fence: BarrierId, sides: string, gap = 0, zebras = 3): { sim: Sim; ok: (c: Command) => void; id: number } {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T', money: 1e6 }), w = sim.state.world, { x, y } = sim.state.entrance, ok = (c: Command) => { const o = sim.apply(c); assert.ok(o.ok, `${c.type}: ${o.reason}`); };
  const all = rectTiles(w, { x: 2, y: 8 }, { x: x + 3, y: y - 1 }); sim.apply({ type: 'bulldoze', tiles: all, what: 'props' }); sim.apply({ type: 'bulldoze', tiles: all, what: 'paths' }); sim.apply({ type: 'terrain', tiles: all, terrain: 'savanna' }); sim.apply({ type: 'sculpt', tiles: all, op: 'level' });
  ok({ type: 'barrier', edges: perimeter(w, R), barrier: fence }); const n = R.y - 1 - gap, s = R.y + R.h + gap, l = R.x - 1 - gap, r = R.x + R.w + gap, lay = (a: [number, number], b: [number, number]) => ok({ type: 'path', tiles: pathTiles(w, { x: a[0], y: a[1] }, { x: b[0], y: b[1] }, true), path: 'gravel' });
  if (sides) { lay([x, y], [x, s]); lay([x, s], [l, s]); } if (sides.includes('w')) lay([l, s], [l, n]); if (sides.includes('n')) lay([l, n], [r, n]); if (sides.includes('e')) lay([r, s], [r, n]);
  for (let i = 0; i < zebras; i++) ok({ type: 'buyAnimal', species: 'zebra', sex: i ? 'f' : 'm', x: R.x + 1.5 + i % 6, y: R.y + 1.5 });
  return { sim, ok, id: sim.d.exhibitAt[idx(w, R.x, R.y)] };
}
const catalogued = (v: { cat?: string; item?: string }) => !v.item || /^c:(paths|props)$/.test(v.item) || allItems().some(i => i.key === v.item && i.cat === v.cat);
const plain = (t: string) => assert.ok(t && !/undefined|NaN|\u2014|!|null/.test(t), t);

test('a yard is read as calm and seen, and an empty one not at all', () => {
  const { sim, id } = yard('split_rail', 's'), e = sim.d.byId.exhibit(id)!; for (const a of sim.state.animals) a.composure = 60; assert.deepEqual(readPair(sim, e), { calm: 60, seen: null }); assert.equal(pairLine(readPair(sim, e)!), 'Calm 60, not yet seen');
  e.look = 33; assert.equal(pairLine(readPair(sim, e)!), 'Calm 60, seen 33'); assert.equal(seenWord(SEEN_LINE), 'Well seen'); assert.ok(SEEN_LINE > 20 && SEEN_LINE < 70 && CALM_LINE > 60);
  const none = yard('split_rail', 's', 0, 0); assert.equal(readPair(none.sim, none.sim.d.byId.exhibit(none.id)!), null); assert.equal(verdict(none.sim, none.sim.d.byId.exhibit(none.id)!), null); assert.equal(standings(none.sim).length, 0);
});
/** The panel's word on a yard whose readings are what we say they are. */
const say = (z: ReturnType<typeof yard>, calm: number, look: number | undefined) => { const e = z.sim.d.byId.exhibit(z.id)!; e.look = look; for (const a of z.sim.state.animals) a.composure = calm; const v = verdict(z.sim, e)!; plain(v.why); plain(v.tip); assert.ok(catalogued(v), `${v.cat} ${v.item}`); return v; };
test('what holds a yard back is read off the ground', () => {
  assert.match(say(yard('split_rail', ''), 90, 50).why, /No walk leads/);
  const round = say(yard('split_rail', 'swne'), 40, 50); assert.equal(round.short, 'calm'); assert.match(round.why, /all four sides/); assert.equal(round.tip, 'Take up the north, east and west walks, and lay the south one again one tile farther out.');
  const close = say(yard('split_rail', 's'), 45, 20); assert.equal(close.short, 'calm'); assert.match(close.why, /south walk runs right along the fence.*miss them too/); assert.equal(close.item, 'c:paths');
  const wall = say(yard('stockade', 's'), 92, 5); assert.equal(wall.short, 'seen'); assert.match(wall.why, /over the fence on the south side/); assert.match(wall.tip, /^Put split rail along the walk/); assert.equal(wall.item, 'b:split_rail');
  for (const gap of [0, 1, 2]) { const v = say(yard('split_rail', 's', gap), 92, 20); assert.equal(v.short, 'seen'); assert.match(v.tip, /^Bring in two more plains zebras/); assert.equal(v.item, 'a:zebra'); }
  assert.equal(say(yard('split_rail', 's'), 92, 55).short, null); assert.match(say(yard('split_rail', 's'), 92, undefined).why, /Nobody has stopped to look/);
  const hedged = yard('split_rail', 's'); hedged.ok({ type: 'prop', items: Array.from({ length: 32 }, (_, i) => ({ def: 'elephant_grass' as const, x: R.x + 0.25 + (i % 16) * 0.5, y: R.y + R.h - 0.25 - 0.5 * Math.floor(i / 16) })) }); const h = say(hedged, 92, 15); assert.match(h.why, /planting/i); assert.match(h.tip, /farther out and thin the planting/);
});
test('a yard that is as good as it can be is left alone, whatever the number says', () => {
  const full = (gap: number) => { const z = yard('split_rail', 's', gap, 7); z.sim.d.byId.exhibit(z.id)!.quality = 90; return z; };
  for (const gap of [0, 1, 2]) for (const look of [12, 30, 39]) { const v = say(full(gap), 90, look); assert.equal(v.short, null, v.tip); assert.doesNotMatch(v.tip, /walk|closer|plant thick/i); }
  assert.match(say(full(2), 90, 30).why, /fair look/);
});
test('a walk that leads somewhere is not taken up, and the walls of a tank are left standing', () => {
  const z = yard('split_rail', 'swne'), w = z.sim.state.world; z.ok({ type: 'path', tiles: pathTiles(w, { x: R.x + 2, y: R.y - 9 }, { x: R.x + 2, y: R.y - 2 }, true), path: 'gravel' }); assert.equal(say(z, 40, 50).tip, 'Keep people to the south side. Close off the north, east and west sides with hedge and wire.'); z.ok({ type: 'barrier', edges: perimeter(w, R), barrier: 'hedge' }); z.ok({ type: 'barrier', edges: Array.from({ length: R.w }, (_, i) => (R.y + R.h) * w.w + R.x + i), barrier: 'split_rail' });
  assert.deepEqual(lieOf(z.sim, z.sim.d.byId.exhibit(z.id)!).sides.map(x => x.side), ['south'], 'a side with a hedge on it is closed'); assert.match(say(z, 40, 50).tip, /^Take up the south walk and lay it again/);
  const e = z.sim.d.byId.exhibit(z.id)!; z.ok({ type: 'barrier', edges: perimeter(w, R), barrier: 'chain_link' }); e.tank = true; assert.doesNotMatch(say(z, 40, 50).tip, /hedge|stockade|wall/);
});
test('a yard on the line is not told one thing on Monday and another on Friday, and a change is given its time', () => {
  const z = yard('split_rail', 's'), e = () => z.sim.d.byId.exhibit(z.id)!, days = (n: number, calm: number, look = 55) => { for (let i = 0; i < n; i++) { z.sim.state.tick += TICKS_PER_DAY; for (const a of z.sim.state.animals) a.composure = calm; e().look = look; notePairs(z.sim); } return verdict(z.sim, e(), trailOf(z.sim, z.id))!; };
  assert.equal(days(14, 80).short, null); assert.equal(days(3, 40).short, null, 'a bad day or three is not a bad yard'); assert.equal(days(14, 62).short, 'calm'); assert.equal(days(14, 67).short, 'calm', 'over the line, but only just'); assert.equal(days(14, 74).short, null); assert.equal(days(14, 67).short, null, 'and the same the other way');
  const low = days(14, 50); assert.match(low.tip, /farther out/); z.ok({ type: 'prop', items: [{ def: 'elephant_grass', x: R.x + 1.25, y: R.y + 0.25 }] }); const wait = verdict(z.sim, e(), trailOf(z.sim, z.id))!; plain(wait.tip); assert.match(wait.tip, /^Give it two or three weeks/, 'at once, without waiting for the next reading');
  assert.match(days(10, 60).tip, /^Give it/); assert.match(days(10, 60).tip, /farther out/); assert.equal(days(14, 90, 38).short, 'seen'); assert.equal(days(14, 90, 42).short, 'seen'); assert.equal(days(14, 90, 48).short, null);
});
test('the lie of a yard follows what is built, and a walk set back leaves more room', () => {
  const near = yard('split_rail', 's'), far = yard('split_rail', 's', 2), a = lieOf(near.sim, near.sim.d.byId.exhibit(near.id)!), b = lieOf(far.sim, far.sim.d.byId.exhibit(far.id)!); assert.equal(a.sides[0].gap, 0); assert.equal(b.sides[0].gap, 2); assert.ok(b.refuge > a.refuge, `${a.refuge} ${b.refuge}`); assert.equal(a.fence, 'split_rail'); assert.ok(a.view > 0.9);
  near.ok({ type: 'barrier', edges: perimeter(near.sim.state.world, R), barrier: 'stockade' }); const c = lieOf(near.sim, near.sim.d.byId.exhibit(near.id)!); assert.ok(c.view < 0.3); assert.ok(c.refuge > a.refuge);
});
test('the trail takes one reading a day, and yards in trouble come first', () => {
  const { sim, id } = yard('split_rail', 's'); for (let i = 0; i < 3; i++) { notePairs(sim); notePairs(sim); sim.state.tick += TICKS_PER_DAY; } assert.equal(trailOf(sim, id).length, 3);
  const e = sim.d.byId.exhibit(id)!, twin = { ...e, id: 9999, name: 'Other', look: 90 }; sim.state.exhibits.push(twin); const by = sim.d.animalsIn.bind(sim.d); sim.d.animalsIn = n => by(n === 9999 ? id : n); e.look = 4; assert.deepEqual(standings(sim).map(s => s.e.id), [id, 9999]);
});
test('letters: paper for every sender, and plain words for what became of them', () => {
  const l = (o: Partial<Letter>): Letter => ({ id: 1, kind: 'x', from: 'A. B, c', title: 't', body: 'b', sent: 0, expires: 600, yes: 'y', no: 'n', gain: 'g', state: 'open', ...o });
  for (const k of LETTER_KINDS) { assert.notEqual(paperOf(l({ kind: k })).ic, 'mail', k); assert.ok(sender(LETTERS[k].from)[0].length < 28, k); } assert.equal(paperOf(l({ kind: 'from_a_later_version' })).ic, 'mail');
  assert.deepEqual(sender('Gus Pomeroy, retired circus hand'), ['Gus Pomeroy', 'retired circus hand']); assert.deepEqual(sender('Anonymous'), ['Anonymous', '']);
  const task = { label: 'x', due: 900, progress: 0 }; assert.equal(outcomeOf(l({ state: 'done', task })), 'Promise kept'); assert.equal(outcomeOf(l({ state: 'done' })), 'Accepted'); assert.equal(outcomeOf(l({ state: 'lapsed' })), 'Lapsed');
  const { sim } = yard('split_rail', ''); sim.state.tick = 100; assert.equal(daysLeft(sim, 100 + 3 * TICKS_PER_DAY), '3 days left'); assert.equal(daysLeft(sim, 100), 'Last day'); assert.equal(dayDate({ startMonth: 3, startYear: 1962 }, 0), 'April 1, 1962'); assert.equal(dayDate({ startMonth: 11, startYear: 1962 }, 600 + 45, true), 'January 3');
});
