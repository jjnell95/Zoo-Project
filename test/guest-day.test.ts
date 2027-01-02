// Their day so far, and where they can see: what the panels tell the player about guests has to be what really happened, and telling it must not change the zoo.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRequire } from 'node:module'; import type * as Esbuild from 'esbuild';
import { failed, mendDay, MOST, note, saw, type Moment } from '../src/sim/guest-day.ts';
import { freshVisit } from '../src/sim/guest-memory.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { entranceTile, viewSpotInfo, worth } from '../src/sim/paths.ts';
import { readiness, VIEW_SAYS } from '../src/sim/readiness.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { bestView, viewField, viewLine, viewsOf } from '../src/sim/views.ts';
import { dayLine } from '../src/ui/guest-day.ts';
import { idx } from '../src/core/grid.ts';
import { BUILDINGS } from '../src/content/index.ts';
import type { GuestGroup, Sim } from '../src/core/types.ts';
import { box, build, field, herd, must, pave, smallZoo, yard } from './fixture-people.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const day = (g: GuestGroup): Moment[] => g.visit?.day ?? [];
const all = (s: Sim) => s.state.guests.flatMap(day);
/** An avenue from the gate with one exhibit beside it. */
function lane(fence: Parameters<typeof yard>[5]) {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 20, 1, 21);
  return { s, x, y, e: yard(s, x + 1, y - 16, 8, 7, fence, 'savanna') };
}

test('a zoo runs the same whether or not anybody writes the day down', async () => {
  // The same zoo, bundled twice: once as it is, and once with every function that writes a line taken out.
  const { build: bundle } = createRequire(`${process.cwd()}/package.json`)('esbuild') as typeof Esbuild;
  const load = async (mute: boolean) => {
    const r = await bundle({
      stdin: { contents: `export { smallZoo, field, pave, yard, herd } from './test/fixture-people.ts'; export { saveSim } from './src/sim/sim.ts'; export { spawnAnimal } from './src/sim/animals.ts';`, resolveDir: process.cwd(), loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'warning',
      plugins: mute ? [{ name: 'mute', setup(b) { b.onLoad({ filter: /sim[\\/]guest-day\.ts$/ }, () => ({ loader: 'js', contents: 'export const note = () => {}, saw = note, heard = note, used = note, mendDay = note;' })); } }] : [],
    });
    return await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].contents).toString('base64')}`) as { smallZoo: typeof smallZoo; saveSim: typeof saveSim; spawnAnimal: typeof spawnAnimal };
  };
  const [written, mute] = [await load(false), await load(true)];
  for (const services of [true, false]) {
    const lines: number[] = [], [a, b] = [written, mute].map(m => {
      const s = m.smallZoo({ services }), out: string[] = [];
      for (let i = 1; i <= 1200; i++) {
        s.step();
        if (i === 700) { const l = m.spawnAnimal(s, 'lion', 'm', s.state.entrance.x, s.state.entrance.y - 14); l.exhibit = 0; l.escaped = true; }
        if (i % 300 === 0) { const n = s.state.guests.reduce((k, g) => k + day(g).length, 0); for (const g of s.state.guests) delete g.visit?.day; lines.push(n); out.push(m.saveSim(s)); }
      }
      return out;
    });
    assert.deepEqual(a, b, services ? 'with shops' : 'without');
    assert.ok(lines.slice(0, 4).every(n => n > 60), `${lines}`); assert.ok(lines.slice(4).every(n => n === 0), 'the quiet zoo really is quiet');
  }
});

test('every line is something that happened, and the list stays short and in order', () => {
  const s = smallZoo(), kinds = new Set<string>(), most = { n: 0 };
  run(s, 2200, () => {
    if (s.state.tick % 20) return;
    for (const g of s.state.guests) {
      const d = day(g); most.n = Math.max(most.n, d.length); assert.ok(d.length <= MOST);
      const stamps = g.visit?.stamps ?? [];
      assert.equal(d.some(m => m[0] === 'badge'), stamps.length >= 3, 'the badge is never crowded out');
      for (const [i, [did, tick, id, of, n]] of d.entries()) {
        kinds.add(did); assert.ok(n >= 1 && tick >= g.arrived && tick <= s.state.tick); if (i) assert.ok(tick >= d[i - 1][1], 'newest last');
        if (did === 'saw') { assert.ok((g.seen as string[]).includes(of)); assert.ok(n <= g.seen.length); if (id) assert.ok(s.d.byId.exhibit(id)); }
        if (did === 'food' || did === 'gift' || did === 'bench') assert.equal(s.d.byId.building(id)?.def, of);
        if (did === 'food') assert.ok(g.spent > 0);
      }
    }
  });
  for (const k of ['saw', 'food', 'drink', 'gift', 'bench', 'badge', 'talk'] as const) assert.ok(kinds.has(k), `${k} is missing from ${[...kinds]}`);
  assert.ok(most.n >= 6);
});

test('failures say why: a wall, nobody home, nothing to eat, a line, a lion', () => {
  const { s, x, y, e } = lane('hedge'); herd(s, 'zebra', x + 5, y - 13, 3); const none = yard(s, x - 9, y - 16, 8, 7, 'moat', 'savanna');
  const got = new Map<number, Set<string>>(), kinds = new Set<string>();
  run(s, 1600, () => { for (const m of all(s)) { if (m[0] === 'nosee') (got.get(m[2]) ?? got.set(m[2], new Set()).get(m[2])!).add(m[5]); else if (failed(m[0])) kinds.add(`${m[0]} ${m[3]} ${m[5]}`); } });
  assert.ok(got.get(e.id)?.has('fence'), `${[...got.get(e.id) ?? []]}`); assert.ok(!got.get(e.id)?.has('plants'), 'there is no plant in sight'); assert.deepEqual([...got.get(none.id) ?? []], ['empty']);
  for (const n of ['hunger', 'thirst']) assert.ok(kinds.has(`need ${n} none`), `${n}: ${[...kinds]}`);
  // One counter for a crowd that keeps it busy.
  const q = smallZoo({ services: false }), cart = build(q, 'snack_kiosk', q.state.entrance.x + 2, q.state.entrance.y - 5, 1); run(q, 1500);
  assert.ok(all(q).some(m => m[0] === 'line' && m[2] === cart.id && m[3] === 'snack_kiosk') || all(q).some(m => m[0] === 'need' && m[3] === 'hunger' && m[5] === 'line'), 'a line that was too long');
  const lion = spawnAnimal(q, 'lion', 'm', q.state.entrance.x, q.state.entrance.y - 12); lion.exhibit = 0; lion.escaped = true; run(q, 30);
  assert.ok(all(q).some(m => m[0] === 'scare' && m[3] === 'lion'));
});

test('a steep price is given as the reason, and it is the one the party gives aloud', () => {
  const s = smallZoo({ services: false }), { x, y } = s.state.entrance, why = new Map<string, number>(), seen = new Set<string>(); build(s, 'snack_kiosk', x + 2, y - 5, 1); build(s, 'soda_fountain', x + 2, y - 8, 1);
  for (const b of s.state.buildings) if (BUILDINGS[b.def].price) b.price = Math.min(10, BUILDINGS[b.def].price! * 6);
  run(s, 1800, () => { for (const g of s.state.guests) for (const [did, tick, id, of, , cause] of day(g)) {
    if (did !== 'need' || of !== 'hunger' && of !== 'thirst' || tick !== s.state.tick || seen.has(`${g.id} ${of} ${tick}`)) continue; seen.add(`${g.id} ${of} ${tick}`); why.set(cause, (why.get(cause) ?? 0) + 1);
    const def = s.d.byId.building(id)!.def, told = g.visit!.told; if (cause === 'price') assert.ok(told.includes(`pricey#${def}`), `${told}`); if (cause === 'line') assert.ok(told.includes(`line#${def}`), `${told}`);
  } });
  assert.ok((why.get('price') ?? 0) > 5, JSON.stringify([...why])); assert.equal(why.get('far'), undefined, `the counter is on the way in: ${JSON.stringify([...why])}`);
});

test('repeats become one line, and the dull old ones go first', () => {
  const s = field(), g = spawnGroup(s)!, v = g.visit = freshVisit(s, g, entranceTile(s), 0), rng = s.state.rng; g.loves = ['lion'];
  for (let i = 0; i < 3; i++) { s.state.tick++; note(s, g, v, 'bench', 10 + i, 'bench'); }
  assert.deepEqual(v.day, [['bench', 3, 12, 'bench', 3, '']]);
  saw(s, g, v, 1, 'zebra', true); saw(s, g, v, 1, 'zebra', false); saw(s, g, v, 1, 'lion', true); assert.deepEqual(v.day![1], ['saw', 3, 1, 'lion', 2, ''], 'named for the favorite');
  note(s, g, v, 'nosee', 2, 'okapi', 'plants'); note(s, g, v, 'need', 0, 'hunger', 'none');
  for (let i = 0; i < 20; i++) { s.state.tick++; saw(s, g, v, 100 + i, 'bison', true); }
  assert.equal(v.day!.length, MOST); assert.deepEqual(v.day!.slice(0, 3).map(m => m[0] + m[3]), ['sawlion', 'noseeokapi', 'needhunger']); assert.equal(v.day!.at(-1)![2], 119); assert.ok(!v.day!.some(m => m[0] === 'bench'));
  for (let i = 0; i < 20; i++) note(s, g, v, 'nosee', 200 + i, 'okapi', 'far');
  assert.ok(v.day!.every(m => failed(m[0]))); note(s, g, v, 'bench', 9, 'bench'); assert.ok(v.day!.length === MOST && v.day!.every(m => failed(m[0])), 'a rest does not push a failure out');
  assert.equal(s.state.rng, rng, 'and none of it draws a number');
});

test('the day is saved with the party, is small, and a bad one costs nobody their visit', () => {
  const s = smallZoo(); run(s, 900); const text = saveSim(s), t = loadSim(text); assert.equal(saveSim(t), text); assert.deepEqual(t.state.guests.map(day), s.state.guests.map(day));
  const bytes = all(s).reduce((n, m) => n + JSON.stringify(m).length + 1, 0); assert.ok(bytes < text.length * 0.1, `${bytes} of ${text.length}`);
  run(s, 200); run(t, 200); assert.equal(saveSim(t), saveSim(s));
  // An old save has no such list, and parties in it start one.
  for (const g of s.state.guests) delete g.visit?.day;
  const old = loadSim(saveSim(s)); assert.equal(all(old).length, 0); run(old, 200); assert.ok(all(old).length > 0);
  const good: Moment = ['saw', 5, 3, 'zebra', 1, ''], bad: unknown[] = [null, 7, 'saw', {}, [], ['saw'], ['ate', 5, 3, 'zebra', 1, ''], ['saw', 5, 3, 'missing_species_for_test', 1, ''], ['saw', 5, 3, 'constructor', 1, ''], ['saw', NaN, 3, 'zebra', 1, ''], ['saw', 5, -3, 'zebra', 1, ''], ['saw', 5, 3, 'zebra', 0, ''], ['saw', 5, 3, 'zebra', 1, 'x'.repeat(9999)], ['need', 5, 0, 'fame', 1, 'none'], ['food', 5, 0, '', 1, ''], ['toString', 5, 0, '', 1, '']];
  for (const [given, kept] of [['x', undefined], [{}, undefined], [null, undefined], [bad, undefined], [[...bad, good], [good]], [Array(5000).fill(good), Array(MOST).fill(good)]] as const) {
    const q = JSON.parse(text), row = q.lists.guests.rows[0], at = q.lists.guests.keys[row[0]].indexOf('visit') + 1; row[at].day = given;
    const back = loadSim(JSON.stringify(q)), g = back.state.guests[0]; assert.deepEqual(g.visit!.day, kept); assert.equal(g.visit!.plan, row[at].plan, 'the rest of the visit is kept'); run(back, 40);
  }
  mendDay(undefined);
});

test('every line reads well, whatever happened', () => {
  const of = { species: ['zebra', 'okapi', ''], building: Object.keys(BUILDINGS), need: ['hunger', 'thirst', 'bladder', 'energy'] }, seen = new Set<string>();
  const say = (did: Moment[0], list: string[], why = ['']) => { for (const o of list) for (const w of why) for (const n of [1, 2, 3]) seen.add(dayLine([did, 0, 1, o, n, w])); };
  for (const k of ['saw', 'talk', 'scare'] as const) say(k, of.species); say('nosee', of.species, ['far', 'plants', 'building', 'fence', 'hiding', 'empty', 'path']); say('feeding', of.species, ['fed', '']);
  for (const k of ['show', 'ride', 'visit', 'food', 'drink', 'gift', 'table', 'bench', 'line'] as const) say(k, of.building); say('need', of.need, ['none', 'line', 'price', 'far', '']); say('badge', ['']); say('passport', ['']);
  for (const t of seen) { assert.ok(/^[A-Z][^{}\u2013\u2014]+[a-z]$/.test(t) && t.length < 64, t); assert.doesNotMatch(t, /undefined|NaN|\b(yard|visitor|public|keeper)s?\b/i); }
  assert.ok(seen.size > 60);
});

test('the Views layer gives every tile the view guests find there, and only where they can walk', () => {
  const s = smallZoo({ staff: false }), { x, y } = s.state.entrance; pave(s, x + 16, y - 9, 1, 3); // beside an exhibit, and joined to nothing
  const f = viewField(s); let shown = 0; assert.equal(f.q[idx(s.state.world, x + 16, y - 8)], -1); assert.equal(viewField(s), f, 'kept until something changes');
  const best = new Map<number, number>(); for (const e of s.state.exhibits) for (const l of viewsOf(s, e.id)) best.set(l.spot.tile, Math.max(best.get(l.spot.tile) ?? 0, l.q));
  for (let i = 0; i < f.q.length; i++) { const q = best.get(i); if (q === undefined) assert.equal(f.q[i], -1); else { shown++; assert.equal(f.q[i], Math.fround(q)); assert.notEqual(f.why[i], 2, 'moats hide nothing'); } } assert.ok(shown > 80, `${shown}`);
  for (const e of s.state.exhibits) { const one = viewField(s, e.id).q; for (const p of viewSpotInfo(s, e.id)) if (p.tile !== idx(s.state.world, x + 16, y - 8) && one[p.tile] >= 0) assert.equal(one[p.tile], Math.fround(worth(s, p))); assert.equal(bestView(s, e.id)!.q, viewSpotInfo(s, e.id)[0].quality); }
});

test('it says what is in the way, planting or the fence, in the layer, the panel and the list alike', () => {
  const { s, x, y, e } = lane('hedge'), beside = idx(s.state.world, x, y - 13), row = () => readiness(s, e.id)!.rows.find(r => r.key === 'viewing')!;
  assert.equal(viewField(s).why[beside], 2); assert.match(viewLine(s, e.id), /^The fence is hard to see through/); assert.deepEqual([row().done, row().text], [true, 'Good enough for now.'], 'a hedge shows a little, and the list does not praise it');
  // Nothing at all to be seen: another path is no cure, and nobody says so.
  must(s, { type: 'barrier', edges: rimOf(s, e.tiles), barrier: 'stockade' }); assert.deepEqual([viewLine(s, e.id), row().done, row().text], ['', false, VIEW_SAYS.fence], 'a sliver of light between the slats is no view');
  must(s, { type: 'barrier', edges: rimOf(s, e.tiles), barrier: 'stone_wall' }); assert.equal(viewLine(s, e.id), ''); assert.deepEqual([row().done, row().text], [false, VIEW_SAYS.fence]); assert.equal(viewField(s).why[beside], 2);
  must(s, { type: 'barrier', edges: rimOf(s, e.tiles), barrier: 'moat' }); assert.equal(viewField(s).why[beside], 0); assert.match(viewLine(s, e.id), /^The best view is from the path on the west side\.$/); assert.equal(row().text, VIEW_SAYS.ok);
  const green = (from: number, wide: number) => must(s, { type: 'prop', items: box(s, x + from, y - 16, wide, 7).flatMap(t => [0.25, 0.75].flatMap(a => [0.25, 0.75].map(b => ({ def: 'banana' as const, x: t % s.state.world.w + a, y: Math.floor(t / s.state.world.w) + b })))) });
  green(1, 1); assert.equal(viewField(s).why[beside], 1); assert.match(viewLine(s, e.id), /^Plants are in the way/); assert.deepEqual([row().done, row().text], [true, 'Good enough for now.']);
  green(2, 7); assert.equal(viewField(s).why[beside], 1); assert.deepEqual([viewLine(s, e.id), row().done, row().text], ['', false, VIEW_SAYS.plants], 'a thicket from fence to fence shows nobody');
  // Behind a gap in the green, the best spot is the clear one, and nobody is told to build the path that is there.
  must(s, { type: 'bulldoze', tiles: box(s, x + 3, y - 16, 6, 7), what: 'props' }); assert.doesNotMatch(viewLine(s, e.id), /far back/);
  // A shop between the path and the fence is not a plant.
  const t = field(), a = t.state.entrance.x, c = t.state.entrance.y; pave(t, a, c - 20, 1, 21); const f = yard(t, a + 3, c - 16, 3, 4, 'moat', 'savanna');
  build(t, 'cafeteria', a + 1, c - 16, 1); build(t, 'cafeteria', a + 1, c - 13, 1); const l = viewsOf(t, f.id); assert.ok(l.some(q => q.why === 'building'), `${l.map(q => q.why)}`); assert.ok(!l.some(q => q.why === 'plants' || q.why === 'fence'));
});

test('a lookout counts while it is open, and looking at the layer changes nothing', () => {
  const { s, x, y, e } = lane('stone_wall'), twin = saveSim(s); assert.equal(viewLine(s, e.id), ''); assert.equal(saveSim(s), twin);
  must(s, { type: 'barrier', edges: rimOf(s, e.tiles), barrier: 'steel_mesh' }); must(s, { type: 'path', tiles: box(s, x - 4, y - 13, 2, 1), path: 'asphalt' }); must(s, { type: 'path', tiles: box(s, x - 4, y - 10, 5, 1), path: 'asphalt' }); must(s, { type: 'path', tiles: box(s, x - 4, y - 13, 1, 4), path: 'asphalt' });
  const deck = build(s, 'overlook_deck', x - 2, y - 13, 1), at = viewsOf(s, e.id).find(l => l.spot.via === deck.id)!, q = viewField(s).q[at.spot.tile]; assert.ok(at, 'the deck is a place to watch from');
  must(s, { type: 'setOpen', building: deck.id, open: false }); assert.ok(viewField(s).q[at.spot.tile] < q, 'closed, it shows nothing from up there'); assert.ok(viewsOf(s, e.id).every(l => l.spot.via !== deck.id));
  must(s, { type: 'setOpen', building: deck.id, open: true }); assert.equal(viewField(s).q[at.spot.tile], q, 'and all of it again when it opens');
  const a = smallZoo(), b = smallZoo(); run(a, 300); run(b, 300, () => { viewField(b); viewLine(b, b.state.exhibits[0].id); }); assert.equal(saveSim(b), saveSim(a));
});

function rimOf(s: Sim, tiles: number[]): number[] {
  const w = s.state.world, mine = new Set(tiles), base = w.w * (w.h + 1), out: number[] = [];
  for (const t of tiles) { const x = t % w.w, y = Math.floor(t / w.w); if (!mine.has(t - w.w)) out.push(t); if (!mine.has(t + w.w)) out.push(t + w.w); if (!mine.has(t - 1)) out.push(base + y * (w.w + 1) + x); if (!mine.has(t + 1)) out.push(base + y * (w.w + 1) + x + 1); }
  return out;
}
