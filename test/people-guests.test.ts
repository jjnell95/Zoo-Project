import test from 'node:test'; import assert from 'node:assert/strict';
import { arrivalRate, fairPrice } from '../src/sim/economy.ts';
import { opinion, spawnGroup, tickGuests } from '../src/sim/guests.ts';
import { allLines, CAUSES, fill, type Cause } from '../src/sim/guest-thoughts.ts';
import { entranceTile } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { BUILDINGS } from '../src/content/index.ts';
import type { GuestGroup, Sim } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { box, build, field, herd, hire, must, pave, rim, smallZoo, yard } from './fixture-people.ts';
import { tileEdges } from '../src/core/grid.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const gateOf = (s: Sim) => s.state.buildings.find(b => b.def === 'entrance')!;
function sound(s: Sim): void {
  const w = s.state.world;
  for (const g of s.state.guests) {
    for (const k of ['x', 'y', 'heading', 'hunger', 'thirst', 'bladder', 'energy', 'mood', 'learning', 'money', 'spent'] as const) assert.ok(Number.isFinite(g[k]), `${g.name} ${k} ${g[k]}`);
    assert.ok(g.x >= 0 && g.y >= 0 && g.x <= w.w && g.y <= w.h); assert.ok(g.money >= -1e-9, `${g.name} is in debt`);
  }
}

test('arrivals add up to the arrival rate over time', () => {
  const s = smallZoo({ staff: false }); s.state.admission = 0.25;
  let want = 0, came = 0; const known = new Set<number>();
  run(s, 3000, () => { want += arrivalRate(s) / 20; for (const g of s.state.guests) if (!known.has(g.id)) { known.add(g.id); came += g.visit!.parties; } });
  assert.ok(want > 100); near(came, want, Math.max(12, want * 0.04), 'parties');
});
test('takings match the ledger, line by line', () => {
  const s = smallZoo(); s.state.admission = 1.4;
  run(s, 600); s.state.ledger = {}; for (const b of s.state.buildings) b.income = 0; for (const e of s.state.exhibits) e.donations = 0;
  const people = s.state.counters.guestsTotal; let paid = 0, given = 0; const sums: Record<string, number> = {};
  s.on('money', e => { sums[e.key] = (sums[e.key] ?? 0) + e.delta; });
  run(s, 580);
  const { ledger, buildings, exhibits } = s.state;
  for (const b of buildings) paid += b.income; for (const e of exhibits) given += e.donations;
  near(ledger.admissions!, (s.state.counters.guestsTotal - people) * 1.4, 0.05, 'admissions');
  near((ledger.food ?? 0) + (ledger.shops ?? 0) + (ledger.rides ?? 0), paid, 0.05, 'sales'); near(ledger.donations ?? 0, given, 0.05, 'donations');
  assert.ok(paid > 10); assert.ok(given > 0); near(sums.admissions, ledger.admissions!, 0.05, 'events');
});
test('people can meet their needs when there is somewhere to do it, and say so when there is not', () => {
  const early = (s: Sim) => opinion(s).filter(o => /^Left early/.test(o.text)).reduce((a, o) => a + o.count, 0) / s.state.counters.guestsLastMonth;
  const low = (s: Sim) => { let n = 0, k = 0; run(s, 900); run(s, 900, () => { for (const g of s.state.guests) if (g.state !== 'leave') { k++; if (Math.min(g.hunger, g.thirst, g.bladder, g.energy) < 12) n++; } }); return n / k; };
  const good = smallZoo(), bad = smallZoo({ services: false }), a = low(good); low(bad);
  assert.ok(a < 0.03, `${(a * 100).toFixed(1)}% in distress with services`); // Without services people go home before it gets that bad, so count them.
  assert.ok(early(bad) > early(good) * 4 + 0.02, `left early: ${early(bad).toFixed(3)} without, ${early(good).toFixed(3)} with`);
  // Whatever is missing gets the blame. With several things missing the first to pinch sends people home, so take them away one at a time.
  for (const [need, t] of [['bladder', 'Could not find a restroom'], ['hunger', 'Nowhere to buy food'], ['thirst', 'Nowhere to get a drink'], ['energy', 'Nowhere to sit down']] as const) {
    const s = smallZoo({ staff: false }); for (const b of [...s.state.buildings]) if ((BUILDINGS[b.def].relief?.[need] ?? 0) > 0) must(s, { type: 'removeBuilding', id: b.id });
    run(s, 1500); assert.ok(opinion(s).some(o => o.text === t), t);
  }
  assert.ok(!opinion(good).some(o => /Could not find|Nowhere to buy/.test(o.text)));
  const mood = (s: Sim) => s.state.books!.mood; assert.ok(mood(good) > mood(bad) + 5, `${mood(good)} and ${mood(bad)}`);   // the survey, in which people on their way home count for more
});
test('everybody goes home in the end', () => {
  const s = smallZoo(); run(s, 900); assert.ok(s.state.guests.length > 20);
  gateOf(s).open = false; run(s, 1500); assert.equal(s.state.guests.length, 0);
});
test('tearing up the paths strands nobody for good', () => {
  const s = smallZoo(); run(s, 700); const { x, y } = s.state.entrance; assert.ok(s.state.guests.length > 20);
  gateOf(s).open = false;
  must(s, { type: 'path', tiles: box(s, x - 1, y - 20, 3, 12), path: null });
  run(s, 400, () => sound(s));
  must(s, { type: 'path', tiles: box(s, x - 14, y - 34, 29, 34), path: null });
  run(s, 2700, () => sound(s)); assert.equal(s.state.guests.length, 0);
});
test('visitors fenced in with a new yard are let out by the gate', () => {
  const s = smallZoo({ staff: false }), { x, y } = s.state.entrance; run(s, 700); gateOf(s).open = false;
  const tiles = box(s, x + 3, y - 12, 12, 2), inside = s.state.guests.filter(g => g.x > x + 4 && g.y >= y - 12 && g.y < y - 10).map(g => g.id); assert.ok(inside.length > 0);
  must(s, { type: 'bulldoze', tiles, what: 'buildings' }); must(s, { type: 'path', tiles, path: null }); yard(s, x + 3, y - 12, 12, 2, 'stone_wall'); assert.ok(s.d.exhibitAt[tiles[5]]);
  run(s, 1300); assert.equal(s.state.guests.filter(g => inside.includes(g.id)).length, 0);
});
test('a wall across the walk holds nobody for long, and people who pay and find no way in do not go home content', () => {
  const s = smallZoo(), { x, y } = s.state.entrance; run(s, 1500); must(s, { type: 'barrier', edges: rim(s, x - 1, y - 20, 3, 8), barrier: 'stone_wall' });
  const within = (g: GuestGroup) => g.x > x - 1 && g.x < x + 2 && g.y > y - 20 && g.y < y - 12, caught = new Set(s.state.guests.filter(within).map(g => g.id)); assert.ok(caught.size > 3); run(s, 400);
  assert.equal(s.state.guests.filter(g => caught.has(g.id) && within(g)).length, 0);
  const t = smallZoo(), e = tileEdges(t.state.world, x, y); run(t, 1500); const before = t.state.books!.mood, took = t.state.history[0].ledger.admissions!; must(t, { type: 'barrier', edges: [e[0], e[1], e[3]], barrier: 'stone_wall' }); run(t, 4200);
  assert.ok(t.state.books!.mood < before - 12, `mood ${t.state.books!.mood.toFixed(0)} after ${before.toFixed(0)}`); assert.ok((t.state.history.at(-1)!.ledger.admissions ?? 0) < took * 0.3, 'and word gets about');
});
test('knocking buildings down under people does no harm', () => {
  const s = smallZoo(); run(s, 900);
  for (const b of [...s.state.buildings]) if (b.def !== 'entrance') { must(s, { type: 'removeBuilding', id: b.id }); run(s, 3, () => sound(s)); }
  for (const e of [...s.state.exhibits]) { must(s, { type: 'barrier', edges: s.state.world.barrier.reduce<number[]>((a, v, i) => (v && a.length < 20 ? (a.push(i), a) : a), []), barrier: null }); run(s, 20, () => sound(s)); assert.ok(e.id); }
});
test('lines stay within bounds, closed counters serve nobody', () => {
  const s = smallZoo({ staff: false }); s.state.rating = 90;
  for (const b of s.state.buildings) if (b.def === 'cafeteria' || b.def === 'ice_cream_cart') b.open = false;
  let longest = 0;
  run(s, 2000, () => {
    const at = new Map<number, number>();
    for (const g of s.state.guests) if ((g.state === 'use' || g.state === 'rest') && !g.visit!.line) at.set(g.goal.id, (at.get(g.goal.id) ?? 0) + 1);
    for (const [id, n] of at) { const b = s.d.byId.building(id)!; assert.ok(n <= BUILDINGS[b.def].capacity!, `${n} in the ${b.def}`); }
    const lines = new Map<number, number>();
    for (const g of s.state.guests) if ((g.state === 'use' || g.state === 'rest') && g.visit!.line) lines.set(g.goal.id, (lines.get(g.goal.id) ?? 0) + 1);
    for (const n of lines.values()) longest = Math.max(longest, n);
  });
  assert.ok(longest > 0 && longest <= 9, `longest line ${longest}`);
  for (const b of s.state.buildings) if (!b.open) { assert.equal(b.used, 0); assert.equal(b.income + b.incomeLast, 0); }
});
test('dear snacks sell less and are complained about, a dear gate turns people away', () => {
  const sold = (f: number) => { const s = smallZoo({ staff: false }); let n = 0; for (const b of s.state.buildings) b.price = BUILDINGS[b.def].price ? BUILDINGS[b.def].price! * f : b.price; run(s, 2400); for (const b of s.state.buildings) if (BUILDINGS[b.def].role === 'food') n += b.used; return { n, s }; };
  const fair = sold(1), dear = sold(2); assert.ok(dear.n < fair.n * 0.35, `${dear.n} against ${fair.n}`);
  assert.ok(opinion(dear.s).some(o => /is too expensive/.test(o.text)));
  const s = smallZoo({ staff: false }); s.state.admission = fairPrice(s) * 2.1; const said = new Set<string>(); s.on('thought', e => said.add(e.text)); run(s, 1500);
  assert.ok(opinion(s).some(o => /Turned away/.test(o.text))); assert.ok(s.state.counters.guestsTotal > 0);
});
test('a dangerous animal on the loose clears the walk', () => {
  const s = smallZoo({ staff: false }); run(s, 900);
  const g = s.state.guests.find(q => q.state === 'view')!, a = spawnAnimal(s, 'lion', 'm', g.x, g.y); a.exhibit = 0; a.escaped = true;
  const close = (): GuestGroup[] => s.state.guests.filter(q => Math.hypot(q.x - a.x, q.y - a.y) < 4);
  a.sedated = 0; assert.ok(close().length > 0);
  for (let i = 0; i < 60; i++) { s.state.tick++; tickGuests(s); }
  assert.ok(s.state.guests.some(q => q.state === 'flee' || q.visit!.scared > 0)); assert.ok(close().length <= 1, `${close().length} still beside it`);
  assert.ok(opinion(s).some(o => o.text === 'A lion got out'));
});
test('an empty zoo, and one with no path at all, are survivable', () => {
  const s = field(); s.state.rating = 60; run(s, 1200, () => sound(s)); assert.ok(opinion(s).some(o => o.text === 'There are no animals'));
  s.state.world.path[entranceTile(s)] = 0; s.d.versions.paths++; assert.equal(spawnGroup(s), null); run(s, 100, () => sound(s));
});
test('a viewing bay is used: people sit on its benches, and those watching there go to the talk beside it', () => {
  // A young zoo with two exhibits, where most of the day is the walk in and out. The bay and the station lie off the avenue, so nobody comes past them by chance.
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 26, 1, 27); yard(s, x + 9, y - 19, 9, 7, 'moat', 'savanna'); yard(s, x - 10, y - 14, 8, 7, 'moat', 'savanna'); herd(s, 'zebra', x + 13, y - 16, 4); herd(s, 'capybara', x - 6, y - 11, 4);
  must(s, { type: 'place', place: 'savanna_bay', x: x + 10, y: y - 22, rot: 0 }); pave(s, x, y - 20, 10, 1); pave(s, x + 17, y - 20, 2, 1);
  const talk = build(s, 'encounter', x + 17, y - 21); for (let i = 0; i < 2; i++) hire(s, 'keeper'); hire(s, 'educator');
  const sat = new Set<number>(), from = new Map<number, string>(); let came = 0;
  run(s, 5000, () => { for (const g of s.state.guests) {
    if (g.state === 'rest' && s.d.byId.building(g.goal.id)?.def === 'bench') { sat.add(g.id); assert.ok(g.energy < 100); }
    if (g.goal.type === 'building' && g.goal.id === talk.id && from.get(g.id) === 'view') { came++; assert.ok(g.visit!.day!.some(m => m[0] === 'saw'), 'they have had their look, and it counts'); }
    from.set(g.id, g.state);
  } });
  assert.ok(sat.size > 60, `${sat.size} parties sat down`); assert.ok(came >= 5, `${came} went over from the fence`);
  assert.ok(talk.used > 5 * talk.feeding!.sessions, `${talk.used} people at ${talk.feeding!.sessions} talks`);
});
test('a crowd spreads out along the rail', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 12, 1, 12); pave(s, x - 8, y - 12, 17, 2); yard(s, x - 8, y - 20, 16, 8, 'moat', 'savanna'); herd(s, 'zebra', x - 2, y - 17, 6);
  s.state.rating = 80; let worst = 0, stacked = 0, n = 0;
  run(s, 900, () => { const v = s.state.guests.filter(g => g.state === 'view'); const m = new Map<number, number>(); for (const g of v) m.set(g.goal.tile, (m.get(g.goal.tile) ?? 0) + 1); worst = Math.max(worst, ...m.values());
    for (let i = 0; i < v.length; i++) for (let j = 0; j < i; j++) { n++; if (Math.hypot(v[i].x - v[j].x, v[i].y - v[j].y) < 0.12) stacked++; } });
  assert.ok(worst <= 7, `${worst} parties on one tile`); assert.ok(stacked / n < 0.002, `${stacked} of ${n} pairs on top of each other`);
});
test('visitors learn, donate and leave litter only where there is no bin', () => {
  const s = smallZoo({ staff: false }); run(s, 1500);
  const w = s.state.world; assert.ok(s.state.guests.some(g => g.learning > 15)); assert.ok(s.state.buildings.some(b => b.def === 'bin' && b.litterLoad > 0));
  assert.ok(w.litter.every((v, i) => !v || w.path[i]));
  const t = smallZoo({ staff: false }); for (const b of [...t.state.buildings]) if (b.def === 'bin') must(t, { type: 'removeBuilding', id: b.id }); run(t, 1500);
  const sum = (q: Sim) => q.state.world.litter.reduce((a, b) => a + b, 0); assert.ok(sum(t) > sum(s) * 2 + 100, `${sum(t)} without bins, ${sum(s)} with`);
});
test('the same seed gives the same day, also across a save', () => {
  const a = smallZoo(), b = smallZoo(); run(a, 700); run(b, 700); assert.equal(saveSim(a), saveSim(b));
  const c = loadSim(saveSim(a)); run(a, 400); run(c, 400); assert.equal(saveSim(c), saveSim(a));
});
test('there is plenty to say, in the right voice and in today\'s words', () => {
  const lines = allLines(), s = smallZoo({ staff: false }), texts = new Set(lines.map(l => l.text));
  assert.ok(texts.size >= 300, `${texts.size}`); assert.equal(texts.size, lines.length, 'no line is used twice');
  const about = { species: 'okapi' as const, exhibit: s.state.exhibits[0].id, building: 'snack_kiosk' as const, price: 0.35, n: 9, staff: 'Hazel Moy', gripe: 'the litter' };
  for (const l of [...lines, ...Object.entries(CAUSES).map(([cause, d]) => ({ cause: cause as Cause, voice: 'any' as const, text: d.sum as string }))]) {
    const out = fill(s, l.text, about);
    assert.ok(!/[{}\u2013\u2014]|undefined|NaN/.test(out), out); assert.ok(!/\b[A-Z]{2,}\b/.test(out), out); assert.ok(/^[A-Z0-9$]/.test(out), out); assert.ok(!/\ba (?=[aeio])/i.test(out.replace(/a (one|uni|euc)/gi, '')), out);
    assert.ok(!/\b(yards?|walks|visitors?|public|menagerie|composure|farms?|hay|barn|field glasses|cents|rail)\b/i.test(out), out);
    assert.ok(out.length < 130, out);
  }
});
