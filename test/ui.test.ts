import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brushTiles, edgeRun, edgesIn, outline, pathTiles, perimeter, rectOf, rectTiles, scatterAt, snapProp, strokeTiles } from '../src/ui/geom.ts';
import { ago, cash, change, dayDate, delta, inline, join, money, monthYear, plural, price, BIOME, LEDGER, LEDGER_ORDER, OVERLAY, ROLE } from '../src/ui/text.ts';
import { allItems, fans, favorites, itemOf, itemOfTool, lockReason, matches, opinionOn, PANELS, suits, TABS } from '../src/ui/catalogue.ts';
import { ICON_IDS } from '../src/ui/icons.ts';
import { ticks } from '../src/ui/chart.ts';
import { CoachRun, STEPS, lotOf, type Scene } from '../src/ui/coach.ts';
import { BIOMES_DRAWN } from '../src/ui/biome.ts';
import { pointsPerMonth, unlocks } from '../src/ui/books.ts';
import { defaultName, seedFrom } from '../src/ui/title.ts';
import { nextUp } from '../src/ui/order.ts';
import { adviceFor, adviceIn, carers, frontOpen, topComplaint } from '../src/ui/parts.ts';
import { goalsKey, stillToHold } from '../src/ui/hud.ts';
import { clearSpot, fitInto, meets, spotAt, spotBox, spots, within, type Box } from '../src/ui/boxes.ts';
import { exhibitNamed, isHeld, outcomeOf, pending, sender } from '../src/ui/offers.ts';
import { api } from '../src/ui/simapi.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { viewing } from '../src/sim/exhibits.ts';
import type { Letter, ScenarioDef } from '../src/core/types.ts';
import { LETTERS, LETTER_KINDS } from '../src/content/letters.ts';
import { BARRIER_IDS, BUILDING_IDS, PATH_IDS, PLACE_IDS, PROP_IDS, RESEARCH, SCENARIOS, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { edgeTiles, idx } from '../src/core/grid.ts';

/** The first scenario before anybody has built anything: a gate and a path. For tests that bring a zoo of their own. */
const BARE: ScenarioDef = { ...SCENARIOS[0], setup: z => { z.clear(3, 11, z.w - 6, z.entrance.y - 11); z.path(z.entrance.x, z.entrance.y - 9, z.entrance.x, z.entrance.y, 'gravel', 2); } };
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

test('money reads the way the player pays it: the sim counts in tens of dollars', () => {
  assert.equal(money(-1234.4), '\u2212$12,344'); assert.equal(delta(0.02), '$0'); assert.equal(delta(12), '+$120');
  assert.equal(price(0.35), '$3.50'); assert.equal(price(1.2), '$12'); assert.equal(price(0), 'Free'); assert.equal(cash(0), '$0'); assert.equal(cash(12.3), '$123');
  assert.equal(change(27.64), '+$276'); assert.equal(change(-27.64), '\u2212$276'); assert.equal(change(0.05), '+$0.50'); assert.equal(change(-123.45), '\u2212$1,235');
});
test('small words', () => {
  assert.equal(plural(1, 'tile'), '1 tile'); assert.equal(plural(3, 'child', 'children'), '3 children'); assert.equal(join(['a', 'b', 'c'], 'or'), 'a, b or c'); assert.equal(join([]), '');
  assert.equal(monthYear(2, 1, 0), 'March, Year 1'); assert.equal(monthYear(8, 1, 5), 'February, Year 2'); assert.equal(monthYear(8, 1962, 5), 'February, Year 2', 'an old save starts at Year 1 too'); assert.equal(dayDate({ startMonth: 2, startYear: 1 }, 20 * 13), 'March 14, Year 1'); assert.equal(dayDate({ startMonth: 2, startYear: 1 }, 20 * 13, true), 'March 14'); assert.equal(inline('American flamingo'), 'American flamingo'); assert.equal(inline('Plains zebras'), 'plains zebras');
  assert.equal(ago(0, 59_000), 'just now'); assert.equal(ago(0, 3_700_000), '1 hour ago'); assert.equal(ago(5000, 0), 'just now');
});
test('every ledger line has a name and a place', () => assert.deepEqual([...LEDGER_ORDER].sort(), Object.keys(LEDGER).sort()));
test('every overlay but none explains its colors', () => { for (const [k, o] of Object.entries(OVERLAY)) assert.equal(!!o.ramp && !!o.ends, k !== 'none'); });

test('every item is sold once, under a tab of one of the four buttons, in words a child can read', () => {
  const all = allItems(); assert.equal(new Set(all.map(i => i.key)).size, all.length); assert.deepEqual(PANELS.map(p => p.name), ['Build', 'Adopt', 'Buildings', 'Staff']);
  assert.equal(all.length, BARRIER_IDS.length + TERRAIN_IDS.length + 5 + PATH_IDS.length + PROP_IDS.length + BUILDING_IDS.length - 1 + PLACE_IDS.length + SPECIES_IDS.length + 6 + 1 + 2);   // five ways to shape land, six kinds of staff, one paint brush and the two blueprint tools
  for (const i of all) { assert.ok(i.name && i.cost && i.blurb && i.facts.length && i.facts.every(Boolean), i.key); assert.ok(!/undefined|NaN|\u2014/.test([i.name, i.cost, i.blurb, ...i.facts].join(' ')), i.key); assert.ok(TABS.some(t => t.id === i.cat), `${i.key} is under no tab`); assert.equal(itemOfTool(i.tool)?.key, i.key); }
  for (const t of TABS) assert.ok(all.some(i => i.cat === t.id), `${t.id} is empty`);
  assert.equal(itemOf('a:dolphin')!.cat, 'ocean'); assert.equal(itemOf('a:mammoth')!.cat, 'dinos'); assert.equal(itemOf('r:boulder')!.cat, 'rocks'); assert.equal(itemOf('r:flower_bed')!.cat, 'scenery'); assert.equal(itemOf('u:bench')!.cat, 'scenery'); assert.equal(itemOf('u:snack_kiosk')!.cat, 'food'); assert.equal(itemOf('u:lean_to')!.cat, 'shelters'); assert.equal(itemOf('u:salt_lick')!.cat, 'toys');
});
test('locks name the research that opens them, and search finds habitats', () => {
  const sim = createSim({ scenario: BARE, zooName: 'T' }), get = (k: string) => itemOf(k)!;
  assert.equal(lockReason(sim, get('b:split_rail')), ''); assert.match(lockReason(sim, get('b:moat')), /^Research .+ first\.$/); assert.notEqual(lockReason(sim, get('a:gorilla')), ''); assert.equal(lockReason(sim, get('a:zebra')), '');
  assert.ok(matches(get('a:zebra'), 'SAVANNA zeb')); assert.ok(!matches(get('a:zebra'), 'penguin')); assert.ok(matches(get('u:research_lab'), 'Lab') && !matches(get('r:sandstone_slab'), 'lab'));
  // What a player types who has only heard of it.
  for (const [q, k] of [['rope', 'u:climbing_pole'], ['ropes', 'u:treetop_tower'], ['signs', 'u:welcome_arch'], ['curve', 'p:brick'], ['border', 'p:gravel'], ['round plaza', 'p:brick'], ['scheme', 'c:paint']]) assert.ok(matches(get(k), q), q);
  for (const id of ['siamang', 'two_toed_sloth'] as const) assert.ok(favorites(sim, SPECIES[id]).some(i => i.key === 'u:climbing_pole'), id);
});
test('the faces in the catalog say what the animals like, and the pictures beside a thing agree with them', () => {
  const sim = createSim({ scenario: BARE, zooName: 'T', allResearch: true }), on = (k: string, ...who: (keyof typeof SPECIES)[]) => opinionOn(sim, itemOf(k)!, who);
  assert.equal(on('t:savanna', 'zebra'), 1); assert.equal(on('t:snow', 'zebra'), -1); assert.equal(on('r:acacia', 'zebra'), 1); assert.equal(on('r:spruce', 'zebra'), -1); assert.equal(on('u:salt_lick', 'zebra'), 1); assert.equal(on('u:bench', 'zebra'), 0, 'a bench is for guests');
  assert.equal(on('a:lion', 'zebra'), -1, 'lions hunt zebras'); assert.equal(on('a:giraffe', 'zebra'), 1); assert.equal(on('a:zebra', 'zebra'), 1); assert.equal(on('a:dolphin', 'zebra'), 0, 'a dolphin goes to a tank, so zebras have no view on it'); assert.equal(on('r:acacia', 'zebra', 'penguin'), -1, 'one that minds is enough'); assert.equal(on('t:savanna'), 0);
  assert.ok(suits(sim, itemOf('b:split_rail')!, SPECIES.zebra)); assert.ok(!suits(sim, itemOf('b:split_rail')!, SPECIES.lion)); assert.ok(!suits(sim, itemOf('b:tank_glass')!, SPECIES.zebra)); assert.ok(suits(sim, itemOf('b:tank_glass')!, SPECIES.dolphin));
  for (const id of SPECIES_IDS) { const f = favorites(sim, SPECIES[id]); assert.ok(f.length >= 2 && f.length <= 7, `${id}: ${f.length}`); assert.equal(f[0].cat, 'ground'); for (const i of f) assert.equal(opinionOn(sim, i, [id]), 1, `${id} ${i.key}`); }
  for (const i of allItems()) if (['barriers', 'ground', 'plants', 'shelters', 'toys'].includes(i.cat)) { const l = fans(sim, i); assert.ok(l.length <= 6); for (const id of l) assert.ok(suits(sim, i, SPECIES[id]), `${i.key} ${id}`); }
});
test('research cards list what they open', () => { const opened = new Set(RESEARCH.flatMap(r => unlocks(r.id).map(u => `${u.kind}:${u.id}`))); for (const id of SPECIES_IDS) if (SPECIES[id].research) assert.ok(opened.has('species:' + id), id); assert.equal(pointsPerMonth(2, 2), 33); assert.equal(pointsPerMonth(0, 3), 0); });

test('the pictograms share one grid', () => { assert.ok(ICON_IDS.length >= 40); assert.equal(new Set(ICON_IDS).size, ICON_IDS.length); assert.deepEqual([...BIOMES_DRAWN].sort(), Object.keys(BIOME).sort(), 'every part of the world has a painting'); });
test('axis ticks cover the range in round steps', () => {
  for (const [lo, hi] of [[0, 1], [0, 0], [-3200, 18000], [40, 41], [0, 999_999]]) { const t = ticks(lo, hi); assert.ok(t[0] <= lo && t.at(-1)! >= hi, `${lo}..${hi}: ${t}`); assert.ok(t.length >= 2 && t.length <= 8, String(t)); }
  assert.ok(ticks(-5, 5).includes(0));
});

test('scenarios: names, seeds and an order that is only advice', () => {
  assert.equal(defaultName('Marl Lake, Wisconsin'), 'Marl Lake Zoo');
  const [a, b, c] = SCENARIOS, all = Object.fromEntries(SCENARIOS.map(s => [s.id, 5]));
  assert.equal(nextUp({}), a); assert.equal(nextUp({ [a.id]: 9 }), b); assert.equal(nextUp({ [a.id]: 9, [c.id]: 4 }, a.id), b); assert.equal(nextUp({}, SCENARIOS.at(-1)!.id), a, 'goes back for what was skipped'); assert.equal(nextUp(all), undefined);
  assert.equal(seedFrom(' 42 '), 42); assert.equal(seedFrom('hippo'), seedFrom('hippo')); assert.notEqual(seedFrom('hippo'), seedFrom('rhino')); assert.ok(Number.isInteger(seedFrom('')));
});

const scene = (o: Partial<Scene> = {}): Scene => ({ dock: null, selected: null, running: true, naming: false, tool: '', waiting: false, ...o });
/** The tutorial zoo with a run through it. `at` is the step it stands at once it has looked. */
function lesson() {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), run = new CoachRun(sim), w = sim.state.world, lot = lotOf(sim)!, id = (x: number, y: number) => y * w.w + x;
  const ok = (c: Parameters<typeof sim.apply>[0]) => { const o = sim.apply(c); assert.ok(o.ok, `${c.type}: ${o.reason}`); return o; }, at = (o: Partial<Scene> = {}) => { run.check(scene(o)); return run.step()?.id; };
  const fence = (r = lot, barrier: 'chain_link' | 'tank_glass' = 'chain_link') => ok({ type: 'barrier', edges: perimeter(w, r), barrier }), buy = (species: 'zebra' | 'kangaroo' | 'giraffe', sex: 'm' | 'f', dx = 5, dy = 5) => { ok({ type: 'buyAnimal', species, sex, x: lot.x + dx + 0.5, y: lot.y + dy + 0.5 }); return sim.state.animals.at(-1)!; };
  const paint = (terrain: 'savanna' | 'redearth', rows = lot.h) => ok({ type: 'terrain', tiles: rectTiles(w, lot, { x: lot.x + lot.w - 1, y: lot.y + rows - 1 }), terrain }), plant = (def: 'acacia' | 'oak' | 'saguaro', n: number, y = 1) => ok({ type: 'prop', items: Array.from({ length: n }, (_, i) => ({ def, x: lot.x + 1.5 + i * 2, y: lot.y + y + 0.5 })) });
  const put = (def: 'lean_to' | 'rock_den' | 'salt_lick' | 'float_toy' | 'bench' | 'bin' | 'snack_kiosk', x: number, y: number) => ok({ type: 'building', def, x, y, rot: 0 }), text = () => `${run.title(scene())} ${run.text(scene())} ${run.hint(scene())}`;
  return { sim, run, w, lot, id, ok, at, fence, buy, paint, plant, put, text };
}
const pick = (a: { id: number }): Partial<Scene> => ({ selected: { type: 'animal', id: a.id } });
test('the tutorial goes through one happy exhibit, each step done the obvious way', () => {
  const t = lesson(), { run, sim, lot } = t, lion = sim.state.animals[0]; assert.equal(t.at(), 'hello'); assert.ok(run.spot(scene()));
  assert.equal(t.at(pick(lion)), 'bars'); assert.match(run.title(scene(pick(lion))), new RegExp(lion.name)); assert.equal(t.at(pick(lion)), 'bars', 'reading takes as long as it takes'); assert.equal(t.at(), 'fence', 'until the panel is closed'); assert.equal(run.item(scene()), 'b:chain_link');
  t.fence(); assert.equal(t.at({ naming: true }), 'name'); assert.equal(run.yay(), 'Great fence!'); assert.equal(run.yay(), '', 'said once'); assert.equal(t.at({ dock: 'animals' }), 'adopt');
  const a = t.buy('zebra', 'm'); assert.equal(t.at(), 'adopt'); assert.match(run.hint(scene()), new RegExp(`${a.name}.*friend`)); t.buy('zebra', 'f'); assert.equal(t.at(), 'ask'); assert.equal(t.at(pick(lion)), 'ask', 'one of the new ones'); assert.equal(t.at(pick(a)), 'advice'); run.next(); assert.equal(t.at(), 'ground');
  assert.equal(run.item(scene()), 't:savanna'); t.paint('savanna', 2); assert.equal(t.at(), 'ground'); assert.match(run.hint(scene()), /20% done/); t.paint('savanna'); assert.equal(t.at(), 'trees');
  t.plant('acacia', 4); assert.equal(t.at(), 'trees'); assert.match(run.hint(scene()), /^4 of 6/); t.plant('acacia', 2, 4); assert.equal(t.at(), 'shelter');
  const gap = run.spot(scene())!; t.put('lean_to', Math.floor(gap.x), Math.floor(gap.y)); assert.equal(t.at(), 'toy'); const next = run.spot(scene())!; t.put('salt_lick', Math.floor(next.x), Math.floor(next.y)); assert.equal(t.at(), 'keeper');
  const kerb = run.spot(scene())!; t.ok({ type: 'hire', role: 'keeper', ...kerb }); assert.equal(t.at(), 'comfort'); assert.equal(run.item(scene()), 'u:bench');
  const seat = run.spot(scene())!; t.put('bench', Math.floor(seat.x), Math.floor(seat.y)); assert.equal(t.at(), 'comfort'); assert.equal(run.item(scene()), 'u:bin'); const can = run.spot(scene())!; t.put('bin', Math.floor(can.x), Math.floor(can.y)); assert.equal(t.at(), 'guests');
  assert.equal(run.target(scene({ running: false })), 'speed'); assert.match(run.hint(scene({ running: false })), /Press play/); for (let i = 0; i < 1200 && t.at() === 'guests'; i++) sim.step(); assert.equal(t.at(), 'more', 'they come, they look, they give'); assert.ok(sim.state.exhibits.at(-1)!.donations > 0);
  assert.equal(run.item(scene()), 'a:giraffe'); assert.match(run.text(scene()), /Giraffes and zebras are good friends/); t.buy('giraffe', 'f', 9, 7); assert.equal(t.at(), 'end'); assert.equal(run.at, STEPS.length - 1); 
  // How happy they are, over a while and both of them, in the middle one of seven ways the next month may go. One zoo alone is no measure: whatever the
  // player did, about two in seven have a dull spell just then, and which ones do changes with every guest who takes a seat.
  const text = saveSim(sim), glad: number[] = [];
  for (let turn = 0; turn < 7; turn++) {
    const zoo = loadSim(text); zoo.state.rng = (zoo.state.rng + turn * 7919) >>> 0; const herd = zoo.state.animals.filter(q => q.species === 'zebra'); let sum = 0;
    for (let i = 0; i < 600; i++) { zoo.step(); if (i >= 300) for (const z of herd) sum += z.happiness / 300 / herd.length; }
    glad.push(sum); for (const z of herd) assert.ok(z.suitability > 60, `${z.suitability}`);
  }
  assert.ok(glad.sort((x, y) => x - y)[3] > 71.5, glad.map(v => v.toFixed(1)).join(' '));
  assert.ok(lot.w === 13 && lotOf(sim) === undefined, 'the lot is taken');
});
test('the tutorial copes with a clumsy player', () => {
  const t = lesson(), { run, sim, lot, w } = t, here = () => run.hint(scene()); run.next(); run.next(); assert.equal(t.at(), 'fence');
  t.fence({ x: lot.x, y: lot.y, w: 3, h: 3 }); assert.equal(t.at(), 'fence', 'a pen is no exhibit'); assert.match(here(), /only 9 tiles/); sim.undo(); assert.equal(t.at(), 'fence'); assert.equal(here(), '', 'nothing is wrong with an empty lot');
  t.ok({ type: 'barrier', edges: perimeter(w, lot).slice(1), barrier: 'chain_link' }); assert.equal(t.at(), 'fence'); assert.match(here(), /gap/); t.ok({ type: 'barrier', edges: perimeter(w, lot).slice(0, 1), barrier: 'chain_link' }); assert.equal(t.at(), 'adopt');
  const a = t.buy('zebra', 'f'); t.buy('zebra', 'f', 6, 6); assert.equal(t.at(), 'adopt'); assert.match(here(), /Two girls! Add a male/); t.buy('zebra', 'f', 4, 4); assert.equal(t.at(), 'ask', 'three of them will do');
  // The wrong trees, a cave and a toy for somebody else.
  assert.equal(t.at(pick(a)), 'advice'); run.next(); t.paint('savanna'); assert.equal(t.at(), 'trees'); t.plant('oak', 3); assert.equal(t.at(), 'trees'); assert.match(here(), /do not like the white oak/); sim.undo(); t.plant('acacia', 6); assert.equal(t.at(), 'shelter');
  t.put('rock_den', lot.x + 8, lot.y + 6); assert.equal(t.at(), 'shelter'); assert.match(here(), /not right for zebras/); t.put('lean_to', lot.x + 2, lot.y + 6); assert.equal(t.at(), 'toy'); t.put('float_toy', lot.x + 6, lot.y + 8); assert.equal(t.at(), 'toy'); assert.match(here(), /do not play with that/); t.put('salt_lick', lot.x + 6, lot.y + 4); assert.equal(t.at(), 'keeper');
  // Everybody is sent away again, and then the fence goes: back to where that is put right.
  for (const z of sim.state.animals.filter(q => q.species === 'zebra')) t.ok({ type: 'transferAnimal', id: z.id }); t.ok({ type: 'hire', role: 'keeper', x: sim.state.entrance.x, y: sim.state.entrance.y - 2 }); assert.equal(t.at(), 'comfort'); run.next(); assert.equal(t.at(), 'adopt'); t.ok({ type: 'barrier', edges: perimeter(w, lot).slice(0, 2), barrier: null }); assert.equal(t.at(), 'fence');
});
test('an animal put in the wrong place is noticed, and one of another kind changes the lesson', () => {
  const t = lesson(), { run, sim, lot } = t; run.next(); run.next(); t.fence(); assert.equal(t.at(), 'adopt'); const a = t.buy('kangaroo', 'm'); a.exhibit = 0; assert.match(run.hint(scene()), new RegExp(`${a.name} is in the wrong place`)); a.exhibit = sim.state.exhibits.at(-1)!.id; { const cub = sim.state.animals[1], { dam, id } = cub; cub.dam = 5; cub.id = 99999; assert.doesNotMatch(run.hint(scene()), /wrong place/, 'a cub born to the lions is where it belongs'); cub.dam = dam; cub.id = id; } t.buy('kangaroo', 'f', 7, 6);
  assert.equal(t.at(), 'ask'); assert.match(t.text(), /kangaroos/); run.next(); run.next(); assert.equal(t.at(), 'ground'); assert.equal(run.item(scene()), 't:redearth'); t.paint('redearth'); assert.equal(t.at(), 'trees'); assert.notEqual(run.item(scene()), 'r:acacia');
  while (run.step()?.id !== 'more') { assert.doesNotMatch(t.text(), /zebra|undefined/); run.next(); run.check(scene()); } assert.match(run.text(scene()), /Emus and kangaroos/); assert.equal(run.item(scene()), 'a:emu'); assert.ok(lot);
});
test('steps done out of order are passed over, a saved zoo picks up where it was, and skipping always gets to the end', () => {
  const t = lesson(), { sim, lot } = t; t.fence(); t.ok({ type: 'hire', role: 'keeper', x: sim.state.entrance.x, y: sim.state.entrance.y - 2 }); t.paint('savanna'); assert.equal(t.at(), 'adopt', 'no lions to greet once there is an exhibit'); t.buy('zebra', 'm'); t.buy('zebra', 'f'); t.plant('acacia', 6); assert.equal(t.at(), 'shelter'); t.put('lean_to', lot.x + 6, lot.y + 6); t.put('salt_lick', lot.x + 3, lot.y + 6); assert.equal(t.at(), 'comfort');
  const back = new CoachRun(loadSim(saveSim(sim))); back.check(scene()); assert.equal(back.step()?.id, 'comfort');
  for (const start of [0, 1, 2, 4, 6]) { const s = lesson(); for (let i = 0; i < start; i++) s.run.next(); let n = 0; while (s.run.step()?.id !== 'end') { const words = t.text(); assert.doesNotMatch(words, /undefined|NaN|Infinity/); s.run.next(); s.run.check(scene()); assert.ok(n++ < 30, `stuck at ${s.run.step()?.id}`); } }
});
test('every step says something short, in today\'s words, and points at something real', () => {
  for (const build of [false, true]) {
    const t = lesson(); if (build) { t.fence(); t.buy('zebra', 'm'); t.buy('zebra', 'f'); }
    const c = { ...scene(pick(t.sim.state.animals.at(-1)!)), sim: t.sim, since: { tick: 0, fences: 0, given: 0 } }, of = <T,>(v: T | ((x: typeof c) => T)) => (typeof v === 'function' ? (v as (x: typeof c) => T)(c) : v);
    for (const s of STEPS) { const title = of(s.title), text = of(s.text), key = s.item?.(c); assert.ok(title && title.length < 34, title); assert.ok(text.length > 20 && text.length < 200 && text.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 3, text); assert.doesNotMatch(`${title} ${text} ${s.hint?.(c) ?? ''}`, /\u2014|undefined|\byards?\b|\bwalk\b|visitor|crowd/i); if (key) assert.ok(allItems().some(i => i.key === key), key); }
  }
});
test('complaints, fences and what to do about them', () => {
  const part = (label: string, score: number, weight: number, advice = 'Do it.') => ({ key: 'space' as const, label, score, weight, advice });
  assert.equal(topComplaint({ score: 50, parts: [part('A', 70, 5), part('B', 60, 20), part('C', 10, 30, '')] })?.label, 'B'); assert.equal(topComplaint({ score: 99, parts: [part('A', 90, 5)] }), null);
  const sim = createSim({ scenario: BARE, zooName: 'T', allResearch: true, money: 1e5 }), { x, y } = sim.state.entrance; sim.apply({ type: 'barrier', edges: perimeter(sim.state.world, { x: x - 9, y: y - 9, w: 5, h: 5 }), barrier: 'split_rail' });
  const ex = sim.state.exhibits[0]; assert.ok(ex); assert.match(api.holds(sim, ex.id, 'lion').reason, /lion/i); assert.equal(api.holds(sim, ex.id, 'zebra').ok, true);
  sim.apply({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: x - 6.5, y: y - 6.5 }); const [z] = sim.state.animals, tips = adviceFor(sim, z); assert.ok(z && tips.length > 1, 'a bare exhibit draws advice'); assert.ok(adviceIn(sim, ex.id).length > 1); for (const t of tips) if (t.cat) assert.ok(TABS.some(x => x.id === t.cat), t.text); for (const t of tips) if (t.item) assert.ok(itemOf(t.item), t.item); assert.ok(tips.some(t => t.cat === 'plants' || t.cat === 'ground')); assert.deepEqual(adviceIn(sim, 9999), []);
});
test('a cure never hands back the thing that failed, and staff are hired or assigned as the case may be', () => {
  const sim = createSim({ scenario: BARE, zooName: 'T', allResearch: true, money: 1e5 }), { x, y } = sim.state.entrance, yardAt = (dx: number, b: 'chain_link' | 'split_rail') => { sim.apply({ type: 'barrier', edges: perimeter(sim.state.world, { x: x + dx, y: y - 9, w: 5, h: 5 }), barrier: b }); return sim.state.exhibits.at(-1)!; };
  const ex = yardAt(-9, 'chain_link'), other = yardAt(4, 'split_rail'), lion = sim.d.byId.animal(sim.apply({ type: 'buyAnimal', species: 'lion', sex: 'm', x: x - 6.5, y: y - 6.5 }).created![0])!, tip = (key: string) => adviceIn(sim, ex.id).find(q => q.key === key)!;
  // The lion can jump the chain link fence. The button opens the fences that hold him, not the chain link.
  assert.match(tip('fence').text, /^Watch out! A lion can jump over the chain link fence\.$/); assert.equal(tip('fence').cat, 'barriers'); assert.equal(tip('fence').item, undefined);
  // An empty exhibit offers the animal that would suit it best, if the fence would keep one in.
  const vacant = adviceIn(sim, other.id); assert.match(vacant[0].text, /^This exhibit is empty\./); for (const q of vacant) { if (q.cat) assert.ok(TABS.some(c => c.id === q.cat), q.text); if (q.item) assert.ok(itemOf(q.item), q.item); }
  const home = vacant.find(q => /good home/.test(q.text)); if (home) { assert.match(home.item!, /^a:/); assert.equal(api.holds(sim, other.id, home.item!.slice(2) as keyof typeof SPECIES).ok, true); }
  // Only those who feed are the exhibit's carers. A vet with her name on the door feeds nobody.
  const hire = (role: 'vet' | 'keeper') => sim.d.byId.staff(sim.apply({ type: 'hire', role, x, y: y - 2 }).created![0])!; assert.deepEqual(carers(sim, ex), { named: [], roaming: [], hired: 0 });
  lion.sick = 'a cough'; assert.deepEqual([tip('health').cat, tip('health').item, tip('health').assign], ['staff', 'h:vet', undefined]);
  const vet = hire('vet'); sim.apply({ type: 'assign', staff: vet.id, exhibits: [ex.id] }); assert.deepEqual(carers(sim, ex), { named: [], roaming: [], hired: 0 }); assert.equal(tip('health').cat, undefined);
  sim.apply({ type: 'assign', staff: vet.id, exhibits: [other.id] }); assert.deepEqual([tip('health').cat, tip('health').assign], [undefined, true]);
  const k = hire('keeper'); assert.deepEqual(carers(sim, ex), { named: [], roaming: [k], hired: 1 }); sim.apply({ type: 'assign', staff: k.id, exhibits: [other.id] }); assert.deepEqual(carers(sim, ex), { named: [], roaming: [], hired: 1 }); assert.deepEqual(carers(sim, other).named, [k]);
  lion.hunger = 10; ex.food = 0; assert.deepEqual([tip('food').cat, tip('food').assign], [undefined, true]); sim.apply({ type: 'fire', id: k.id }); assert.deepEqual([tip('food').cat, tip('food').item], ['staff', 'h:keeper']);
});
test('a path beside an exhibit counts for guests only when it reaches the front gate', () => {
  const sim = createSim({ scenario: BARE, zooName: 'T', allResearch: true, money: 1e5 }), { x, y } = sim.state.entrance, w = sim.state.world; sim.apply({ type: 'barrier', edges: perimeter(w, { x: x + 9, y: y - 9, w: 5, h: 5 }), barrier: 'chain_link' });
  const ex = sim.state.exhibits[0], lay = (...at: [number, number][]) => assert.ok(sim.apply({ type: 'path', tiles: at.map(([i, j]) => idx(w, i, j)), path: 'gravel' }).ok); assert.equal(viewing(sim, ex.id), 'none');
  lay([x + 8, y - 8], [x + 8, y - 7]); assert.ok(api.viewSpots(sim, ex.id).length > 0, 'a stub beside the fence is somewhere to stand'); assert.equal(viewing(sim, ex.id), 'cut', 'and nobody can walk to it');
  lay([x + 2, y - 7], [x + 3, y - 7], [x + 4, y - 7], [x + 5, y - 7], [x + 6, y - 7], [x + 7, y - 7]); assert.equal(viewing(sim, ex.id), 'ok'); assert.equal(viewing(sim, 9999), 'none');
});
test('a building knows whether anybody can reach its front', () => {
  const sim = createSim({ scenario: BARE, zooName: 'T' }), { x, y } = sim.state.entrance, put = (bx: number, by: number, rot: 0 | 1 | 2 | 3) => { const o = sim.apply({ type: 'building', def: 'restroom', x: bx, y: by, rot }); assert.ok(o.ok, o.reason); return sim.d.byId.building(o.created![0])!; };
  assert.equal(frontOpen(sim, put(x + 6, y - 6, 0)), false); assert.equal(frontOpen(sim, put(x + 2, y - 10, 1)), true);
});
test('goals that have to last, in words', () => {
  assert.equal(stillToHold({ value: 40, done: false }, 60), ''); assert.equal(stillToHold({ value: 70, done: false, held: 0 }, 60), ''); assert.match(stillToHold({ value: 70, done: false, held: 13 }, 60), /17 more days/); assert.match(stillToHold({ value: 60, done: false, held: 29 }, 60), /1 more day\./); assert.equal(stillToHold({ value: 70, done: true, held: 30 }, 60), '');
  assert.match(stillToHold({ value: 59.4, done: false, held: 13 }, 60), /under.*13 days/, 'a slip that pauses the count is not called done');
});
test('the goals are written afresh when a save asks for other numbers than the game it is opened over', () => {
  const sim = createSim({ scenario: SCENARIOS.find(s => s.id === 'the_pit')!, zooName: 'P' }), old = JSON.parse(saveSim(sim)) as { rest: { terms: { months: number; targets: number[] } } }, body = old.rest;
  assert.equal(goalsKey(loadSim(saveSim(sim))), goalsKey(sim)); body.terms = { months: 30, targets: body.terms.targets.map(t => (t > 50 ? t - 5 : t)) };
  const back = loadSim(JSON.stringify(old)); assert.equal(back.state.seed, sim.state.seed); assert.equal(back.scenario.id, sim.scenario.id); assert.notEqual(goalsKey(back), goalsKey(sim)); assert.match(goalsKey(back), /both bears happy \(65\)/); assert.equal(sim.scenario.goals[0].target, 70);
});
test('a remark hangs where it hides no animal and no panel, away from the exhibit it is about', () => {
  const page: Box = { l: 0, t: 0, r: 800, b: 600 }, head = { x: 400, y: 300 }, foot = { x: 400, y: 325 }, w = 200, h = 50, pick = (full: Box[], shun?: { x: number; y: number }) => clearSpot(spots(head, foot, w, h, shun), w, h, page, full);
  assert.equal(pick([])?.side, 'up'); assert.equal(pick([], { x: 400, y: 200 })?.side, 'down', 'the exhibit is above'); assert.equal(pick([], { x: 400, y: 440 })?.side, 'up', 'the exhibit is below');
  for (const s of spots(head, foot, w, h)) { const b = spotBox(s, w, h); assert.ok(!meets(b, { l: 392, t: 296, r: 408, b: 328 }), `${s.side} lies on the speaker`); assert.ok(s.tail >= 0 && s.tail <= (s.side === 'up' || s.side === 'down' ? w : h)); if (s.side === 'up' || s.side === 'down') assert.equal(s.x + s.tail, head.x, 'the point is at the speaker'); assert.deepEqual(spotAt(s.side, s.slide, head, foot, w, h), s); }
  // Whatever is about, the place that is found is clear of it, and nothing is said when there is none.
  let seed = 7, said = 0; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) { const full = Array.from({ length: 1 + rnd(9) }, () => { const l = 150 + rnd(450), t = 150 + rnd(280); return { l, t, r: l + 30 + rnd(80), b: t + 20 + rnd(60) }; }), s = pick(full, { x: 300 + rnd(200), y: 200 + rnd(200) }); if (!s) continue; said++; const b = spotBox(s, w, h); assert.ok(within(b, page) && !full.some(f => meets(f, b))); }
  assert.ok(said > 100 && said < 400, String(said)); assert.equal(pick([{ l: 0, t: 0, r: 800, b: 600 }]), null);
});
test('a first view slides as little as it can, and steps back only when it must', () => {
  const room: Box = { l: 10, t: 100, r: 330, b: 780 }, mid = { x: 195, y: 422 }, after = (b: Box, f: ReturnType<typeof fitInto>): Box => { const x = (v: number) => mid.x + (v - mid.x) * f.scale + f.dx, y = (v: number) => mid.y + (v - mid.y) * f.scale + f.dy; return { l: x(b.l), t: y(b.t), r: x(b.r), b: y(b.b) }; };
  assert.deepEqual(fitInto({ l: 50, t: 200, r: 300, b: 500 }, room, mid), { scale: 1, dx: 0, dy: 0 }); assert.deepEqual(fitInto({ l: 150, t: 200, r: 370, b: 500 }, room, mid), { scale: 1, dx: -40, dy: 0 });
  const wide = { l: -5, t: 300, r: 435, b: 600 }, f = fitInto(wide, room, mid); assert.ok(f.scale < 1); const got = after(wide, f); assert.ok(got.l > 9.9 && got.r < 330.1 && got.t >= 100 && got.b <= 780, JSON.stringify(got));
  const huge = fitInto({ l: -900, t: 0, r: 1300, b: 900 }, room, mid, 0.6), c = after({ l: -900, t: 0, r: 1300, b: 900 }, huge); assert.equal(huge.scale, 0.6); assert.ok(Math.abs((c.l + c.r) / 2 - 170) < 0.01, 'what cannot fit is centred');
});
test('offers read as ordinary messages, and the exhibit in a sentence can be found', () => {
  const l = (kind: string, state: Letter['state'], task?: Letter['task']): Letter => ({ id: 1, kind, state, task, from: '', title: '', body: '', sent: 0, expires: 0, yes: '', no: '', gain: '' }), task = { label: 'Build an exhibit for a camel', due: 900, progress: 0 }, gift = LETTER_KINDS.find(k => !LETTERS[k].task && LETTERS[k].missed)!, ask = LETTER_KINDS.find(k => LETTERS[k].task)!;
  assert.ok(isHeld(l(gift, 'taken', task))); assert.ok(!isHeld(l(gift, 'open'))); assert.ok(!isHeld(l(ask, 'taken', task))); assert.ok(!isHeld(l('a_kind_from_later', 'open')));
  assert.equal(outcomeOf(l(gift, 'taken', task)), 'Waiting for an exhibit'); assert.equal(outcomeOf(l(gift, 'failed', task)), 'Went to another zoo'); assert.equal(outcomeOf(l(ask, 'taken', task)), 'Accepted'); assert.equal(outcomeOf(l(ask, 'done', task)), 'Done!'); assert.equal(outcomeOf(l(ask, 'declined')), 'You said no thanks');
  assert.deepEqual(sender('Pat Lee, Riverside Zoo'), ['Pat Lee', 'Riverside Zoo']); assert.deepEqual(sender('Riverside Zoo'), ['Riverside Zoo', '']);
  const sim = createSim({ scenario: SCENARIOS.find(s => s.id === 'red_ink')!, zooName: 'R' }), [a, b] = sim.state.exhibits; a.name = 'Exhibit 1'; b.name = 'Exhibit 12';
  assert.equal(exhibitNamed(sim, 'Goes into Exhibit 12.'), b); assert.equal(exhibitNamed(sim, 'Goes into Exhibit 1.'), a); assert.equal(exhibitNamed(sim, 'Waits until June 12.'), undefined);
  sim.state.letters = [{ ...l(ask, 'taken', task), id: 1 }, { ...l(ask, 'open'), id: 2, expires: 90 }, { ...l(ask, 'done'), id: 3 }, { ...l(gift, 'open'), id: 4, expires: 50 }]; assert.deepEqual(pending(sim).map(x => x.id), [4, 2, 1], 'what wants an answer first, and nothing that is over');
});
/** Whatever a player can read must sound like a zoo, today, and never like a farm or 1962. */
test('no word of the old game is left in the interface', () => {
  const words = [...allItems().flatMap(i => [i.name, i.cost, i.blurb, ...i.facts]).filter(t => !allItems().some(i => i.species && i.blurb === t)), ...PANELS.flatMap(p => [p.title, ...p.tabs.flatMap(t => [t.name, t.hint])]), ...Object.values(OVERLAY).flatMap(o => [o.name, o.blurb]), ...Object.values(ROLE).flatMap(r => [r.name, r.blurb, r.does]), ...Object.values(LEDGER)];
  for (const t of words) assert.ok(!/\byards?\b|\bvisitors?\b|\bcomposure\b|\bposting|\bmenagerie\b|\baquarist|\bgroundskeeper|\bbarn\b(?! owls?\b)|\b19\d\d\b|\u2014/i.test(t), t);
});
test('a zoo written down as the page closes is there when it opens again', async () => {
  const kept = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  try {
    const meta = { slot: 'auto-1', auto: true, zooName: 'T', scenario: 'first_yard', label: 'April 1962', when: 5, where: 'browser' as const }; openStore().stash(meta, 'zoo');
    const next = openStore(); assert.deepEqual((await next.list()).map(m => m.slot), ['auto-1']); assert.equal(await next.get('auto-1'), 'zoo');
    const text = 'x'.repeat(5000) + '\u00e9'; assert.equal(await next.unpack(await next.pack(text)), text); await assert.rejects(next.unpack('nonsense'), /MM1/);
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});
test('the design notes and the style sheets describe one interface', () => {
  const read = (f: string) => readFileSync(f, 'utf8'), park = read('src/ui/park.css'), sheets = [read('src/ui/style.css'), read('src/ui/title.css'), park], all = sheets.join('\n'), notes = read('docs/DESIGN.md');
  // Every token the notes give a value for has that value in park.css.
  const named = [...notes.matchAll(/`(--[a-z-]+)` `(#[0-9a-f]{6})`/g)]; assert.ok(named.length >= 6, `${named.length} tokens named`);
  for (const [, token, value] of named) assert.match(park, new RegExp(`${token}: ${value};`), `${token} is ${value}`);
  for (const [, token] of notes.matchAll(/`(--[a-z-]+)`/g)) assert.match(all, new RegExp(`${token}:`), `${token} is a token`);
  // Lilita One is embedded for the entrance sign and the postcard, and no rule asks for it.
  assert.equal(all.match(/Lilita One/g)?.length, 1); assert.doesNotMatch(all, /var\(--sign\)/);
  // Nothing is set light in a heading face: a rule that names the plaque face asks for a bold weight.
  for (const [rule] of all.matchAll(/font: [^;]*var\(--plate-font\)/g)) assert.match(rule, /font: [67]\d\d /, rule);
  // One focus ring: a single rule draws an outline on :focus-visible, and the tick borrows it for its box.
  const rings = [...all.matchAll(/^[^{}\n]*:focus-visible[^{}\n]*\{[^}]*outline: [^n][^}]*\}/gm)].map(m => m[0]); assert.equal(rings.length, 2, rings.join('\n')); for (const r of rings) assert.match(r, /outline: 2px solid var\(--ring\)/);
  // The park and its dialogs switch layout on the size of .mm in rem. Pixels are for the title pages and the root type size alone.
  for (const s of [park, sheets[0]]) for (const [q] of s.matchAll(/@media[^{]*\{/g)) assert.ok(!/px/.test(q) || /html/.test(s.slice(s.indexOf(q), s.indexOf(q) + 200)), q);
});

