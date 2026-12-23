import { test } from 'node:test'; import assert from 'node:assert/strict';
import { brushTiles, edgeRun, edgesIn, outline, pathTiles, perimeter, rectOf, rectTiles, scatterAt, snapProp, strokeTiles } from '../src/ui/geom.ts';
import { ago, cash, delta, inline, join, money, monthYear, plural, price, OVERLAY, LEDGER, LEDGER_ORDER } from '../src/ui/text.ts';
import { allItems, CATEGORIES, lockReason, matches, suits } from '../src/ui/catalogue.ts';
import { ICON_IDS } from '../src/ui/icons.ts';
import { ticks } from '../src/ui/chart.ts';
import { CoachRun, STEPS } from '../src/ui/coach.ts';
import { exposureWords } from '../src/ui/inspect.ts';
import { pointsPerMonth, unlocks } from '../src/ui/books.ts';
import { defaultName, lockedBy, seedFrom } from '../src/ui/title.ts';
import { fenceRisk, topComplaint } from '../src/ui/parts.ts';
import { createSim } from '../src/sim/sim.ts';
import { BARRIER_IDS, BUILDING_IDS, PATH_IDS, PROP_IDS, RESEARCH, SCENARIOS, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { edgeTiles, idx } from '../src/core/grid.ts';

const D = { w: 10, h: 8 };

test('rectangles are clipped to the map whichever corner comes first', () => {
  assert.deepEqual(rectOf(D, { x: 8, y: 6 }, { x: 20, y: -3 }), { x: 8, y: 0, w: 2, h: 7 });
  assert.equal(rectTiles(D, { x: 1, y: 1 }, { x: 3, y: 2 }).length, 6);
  assert.deepEqual(brushTiles(D, { x: 0, y: 0 }, 3), [0, 1, 10, 11]);
});
test('a fast stroke leaves no gaps', () => {
  const s = strokeTiles({ x: 0, y: 0 }, { x: 7, y: 3 });
  for (let i = 1; i < s.length; i++) assert.ok(Math.max(Math.abs(s[i].x - s[i - 1].x), Math.abs(s[i].y - s[i - 1].y)) <= 1);
  assert.deepEqual(s.at(-1), { x: 7, y: 3 });
});
test('runs turn exactly one corner, the way the drag set out', () => {
  const p = pathTiles(D, { x: 1, y: 1 }, { x: 4, y: 3 }, true);
  assert.equal(p.length, 6); assert.ok(p.includes(idx(D, 4, 1))); assert.ok(!p.includes(idx(D, 1, 3)));
  assert.equal(edgeRun(D, { x: 0, y: 0 }, { x: 5, y: 4 }, true).length, 9);
  assert.equal(edgeRun(D, { x: 2, y: 2 }, { x: 2, y: 2 }, true).length, 0);
  assert.equal(new Set(edgeRun(D, { x: -4, y: 0 }, { x: 99, y: 99 }, false)).size, 18);
});
test('a fenced rectangle is its own outline', () => {
  const r = { x: 2, y: 1, w: 4, h: 3 }, tiles = rectTiles(D, { x: 2, y: 1 }, { x: 5, y: 3 }), byId = (a: number, b: number) => a - b;
  assert.deepEqual(perimeter(D, r).sort(byId), outline(D, tiles).sort(byId)); assert.equal(perimeter(D, r).length, 14);
  assert.equal(edgesIn(D, r).length, 4 * 4 + 5 * 3);
  const rim = outline(D, rectTiles(D, { x: 0, y: 0 }, { x: 9, y: 7 })); assert.equal(rim.length, 36); assert.ok(rim.every(e => edgeTiles(D, e).includes(-1)));
});
test('plants snap to quarters, big ones to the middle, and scatter holds still', () => {
  assert.deepEqual(snapProp(3.9, 2.1, 1), { x: 3.75, y: 2.25 }); assert.deepEqual(snapProp(3.9, 2.1, 2), { x: 3.5, y: 2.5 });
  let n = 0; for (let x = 0; x < 30; x++) for (let y = 0; y < 30; y++) { const a = scatterAt({ x, y }, 1, 5); assert.deepEqual(a, scatterAt({ x, y }, 1, 5)); if (a) { n++; assert.equal(Math.floor(a.x), x); assert.equal(Math.floor(a.y), y); } }
  assert.ok(n > 270 && n < 490, String(n));
});

test('money reads like a till', () => {
  assert.equal(money(-1234.4), '\u2212$1,234'); assert.equal(delta(0.2), '$0'); assert.equal(delta(12), '+$12');
  assert.equal(price(0.35), '35¢'); assert.equal(price(1.25), '$1.25'); assert.equal(price(0), 'Free'); assert.equal(price(-0.5), '\u221250¢'); assert.equal(cash(0), '$0'); assert.equal(cash(12.3), '$12.30');
});
test('small words', () => {
  assert.equal(plural(1, 'tile'), '1 tile'); assert.equal(plural(3, 'child', 'children'), '3 children'); assert.equal(join(['a', 'b', 'c'], 'or'), 'a, b or c'); assert.equal(join([]), '');
  assert.equal(monthYear(8, 1962, 5), 'February 1963'); assert.equal(inline('American flamingo'), 'American flamingo'); assert.equal(inline('Plains zebras'), 'plains zebras');
  assert.equal(ago(0, 59_000), 'just now'); assert.equal(ago(0, 3_700_000), '1 hour ago'); assert.equal(ago(5000, 0), 'just now');
});
test('every ledger line has a name and a place', () => assert.deepEqual([...LEDGER_ORDER].sort(), Object.keys(LEDGER).sort()));
test('every overlay but none explains its colors', () => { for (const [k, o] of Object.entries(OVERLAY)) assert.equal(!!o.ramp && !!o.ends, k !== 'none'); });

test('the catalogue offers everything once, with a price and particulars', () => {
  const all = allItems(); assert.equal(new Set(all.map(i => i.key)).size, all.length);
  assert.equal(all.length, BARRIER_IDS.length + TERRAIN_IDS.length + 3 + PATH_IDS.length + PROP_IDS.length + BUILDING_IDS.length - 1 + SPECIES_IDS.length + 5);
  for (const i of all) {
    assert.ok(i.name && i.cost && i.blurb && i.facts.length && i.facts.every(Boolean), i.key); assert.ok(!/undefined|NaN|\u2014|!/.test([i.name, i.cost, i.blurb, ...i.facts].join(' ')), i.key + ' ' + [i.blurb, ...i.facts].join(' '));
    const c = CATEGORIES.find(x => x.id === i.cat)!; if (c.groups.length && i.cat !== 'barriers') assert.ok(i.groups.some(g => c.groups.some(([id]) => id === g)), `${i.key} is in no filter`);
  }
  for (const c of CATEGORIES) for (const [g] of c.groups) assert.ok(all.some(i => i.cat === c.id && i.groups.includes(g)), `${c.id}/${g} is empty`);
});
test('locks name the research that opens them, and search finds habitats', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), get = (k: string) => allItems().find(i => i.key === k)!;
  assert.equal(lockReason(sim, get('b:split_rail')), ''); assert.match(lockReason(sim, get('b:moat')), /Natural barriers/); assert.notEqual(lockReason(sim, get('a:lion')), ''); assert.equal(lockReason(sim, get('a:zebra')), '');
  assert.ok(matches(get('a:zebra'), 'SAVANNA zeb')); assert.ok(!matches(get('a:zebra'), 'penguin'));
  assert.ok(suits(get('t:savanna'), SPECIES.zebra)); assert.ok(!suits(get('b:split_rail'), SPECIES.lion)); assert.ok(!suits(get('b:tank_glass'), SPECIES.zebra));
});
test('research cards list what they open', () => { const opened = new Set(RESEARCH.flatMap(r => unlocks(r.id).map(u => `${u.kind}:${u.id}`))); for (const id of SPECIES_IDS) if (SPECIES[id].research) assert.ok(opened.has('species:' + id), id); assert.equal(pointsPerMonth(2, 2), 33); assert.equal(pointsPerMonth(0, 3), 0); });

test('the pictograms share one grid', () => { assert.ok(ICON_IDS.length >= 40); assert.equal(new Set(ICON_IDS).size, ICON_IDS.length); for (const c of CATEGORIES) assert.ok(ICON_IDS.includes(c.icon)); });
test('axis ticks cover the range in round steps', () => {
  for (const [lo, hi] of [[0, 1], [0, 0], [-3200, 18000], [40, 41], [0, 999_999]]) { const t = ticks(lo, hi); assert.ok(t[0] <= lo && t.at(-1)! >= hi, `${lo}..${hi}: ${t}`); assert.ok(t.length >= 2 && t.length <= 8, String(t)); }
  assert.ok(ticks(-5, 5).includes(0));
});

test('exposure is explained in words', () => {
  const s = (distance: number) => ({ distance, amount: 1 });
  assert.equal(exposureWords([], 4.2, 0, 0), 'Nobody is within its flight distance of 4 tiles.');
  assert.match(exposureWords([s(2), s(3), s(3.4), s(9)], 4, 60, 0.1), /^3 groups within its flight distance of 4 tiles, the nearest 2 tiles away\. There is nothing to hide behind/);
  assert.match(exposureWords([s(1)], 3, 5, 0.6), /right against the fence.*hardly notices/);
});

test('postings: names, locks and seeds', () => {
  assert.equal(defaultName('Marl Lake, Wisconsin'), 'Marl Lake Zoo');
  const pit = SCENARIOS.find(s => s.id === 'the_pit')!; assert.deepEqual(lockedBy(pit, {}), ['first_yard']); assert.deepEqual(lockedBy(pit, { first_yard: 9 }), []);
  assert.equal(seedFrom(' 42 '), 42); assert.equal(seedFrom('hippo'), seedFrom('hippo')); assert.notEqual(seedFrom('hippo'), seedFrom('rhino')); assert.ok(Number.isInteger(seedFrom('')));
});

test('the first-day tour follows the zoo, not a script', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), run = new CoachRun(sim), at = () => run.step()?.id, w = sim.state.world, { x, y } = sim.state.entrance, ok = (c: Parameters<typeof sim.apply>[0]) => { const o = sim.apply(c); assert.ok(o.ok, `${c.type}: ${o.reason}`); return o; };
  assert.equal(at(), 'look'); assert.ok(!run.check('none', null, 0)); assert.ok(run.check('none', null, 1)); assert.equal(at(), 'yard');
  const r = { x: x - 11, y: y - 10, w: 8, h: 6 }, tiles = rectTiles(w, r, { x: r.x + 7, y: r.y + 5 });
  ok({ type: 'barrier', edges: perimeter(w, r), barrier: 'split_rail' }); run.check('none', null, 1); assert.equal(at(), 'grow');
  ok({ type: 'terrain', tiles, terrain: 'savanna' }); run.check('none', null, 1); assert.equal(at(), 'grow', 'bare grass is not enough');
  ok({ type: 'prop', items: [0, 1, 2, 3, 4].map(i => ({ def: 'elephant_grass' as const, x: r.x + 0.25 + i, y: r.y + 0.25 })) }); run.check('none', null, 1); assert.equal(at(), 'zebra');
  ok({ type: 'buyAnimal', species: 'zebra', sex: 'm', x: r.x + 3.5, y: r.y + 3.5 }); run.check('none', null, 1); assert.equal(at(), 'zebra'); ok({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: r.x + 4.5, y: r.y + 3.5 }); run.check('none', null, 1); assert.equal(at(), 'path');
  ok({ type: 'path', tiles: pathTiles(w, { x: r.x + 8, y: r.y }, { x: r.x + 8, y: r.y + 6 }, false).concat(pathTiles(w, { x: r.x + 8, y: r.y + 6 }, { x, y: r.y + 6 }, true)), path: 'gravel' }); run.check('none', null, 1); assert.equal(at(), 'keeper');
  ok({ type: 'hire', role: 'keeper', x: x + 0.5, y: y - 2 }); run.check('none', null, 1); assert.equal(at(), 'overlay'); run.check('exposure', null, 1); assert.equal(at(), 'calm');
  assert.ok(!run.check('exposure', null, 1), 'the last lesson wants something changed'); ok({ type: 'prop', items: [{ def: 'thorn_scrub', x: r.x + 6.25, y: r.y + 0.25 }] }); run.check('exposure', null, 1); assert.equal(at(), 'end'); assert.equal(run.at, STEPS.length - 1);
});
test('complaints and fences', () => {
  const part = (label: string, score: number, weight: number, advice = 'Do it.') => ({ key: 'space' as const, label, score, weight, advice });
  assert.equal(topComplaint({ score: 50, parts: [part('A', 70, 5), part('B', 60, 20), part('C', 10, 30, '')] })?.label, 'B'); assert.equal(topComplaint({ score: 99, parts: [part('A', 90, 5)] }), null);
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T', allResearch: true, money: 1e5 }), { x, y } = sim.state.entrance; sim.apply({ type: 'barrier', edges: perimeter(sim.state.world, { x: x - 9, y: y - 9, w: 5, h: 5 }), barrier: 'split_rail' });
  const ex = sim.state.exhibits[0]; assert.ok(ex); assert.match(fenceRisk(sim, ex, SPECIES.lion), /split rail/); assert.equal(fenceRisk(sim, ex, SPECIES.zebra), '');
});
