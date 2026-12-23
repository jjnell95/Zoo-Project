import { test } from 'node:test'; import assert from 'node:assert/strict';
import { brushTiles, edgeRun, edgesIn, matePlace, outline, pathTiles, perimeter, rectOf, rectTiles, scatterAt, snapProp, strokeTiles } from '../src/ui/geom.ts';
import { ago, cash, change, delta, inline, join, money, monthYear, plural, price, OVERLAY, LEDGER, LEDGER_ORDER } from '../src/ui/text.ts';
import { allItems, CATEGORIES, lockReason, matches, suits } from '../src/ui/catalogue.ts';
import { ICON_IDS } from '../src/ui/icons.ts';
import { ticks } from '../src/ui/chart.ts';
import { CoachRun, STEPS, plantsIn, type Scene } from '../src/ui/coach.ts';
import { exposureWords, ringWords } from '../src/ui/inspect.ts';
import { pointsPerMonth, unlocks } from '../src/ui/books.ts';
import { defaultName, seedFrom } from '../src/ui/title.ts';
import { nextUp } from '../src/ui/order.ts';
import { frontOpen, remedies, topComplaint } from '../src/ui/parts.ts';
import { goalsKey, stillToHold } from '../src/ui/hud.ts';
import { clearSpot, fitInto, meets, spotAt, spotBox, spots, within, type Box } from '../src/ui/boxes.ts';
import { isHeld, outcomeOf, yardNamed } from '../src/ui/post.ts';
import { api } from '../src/ui/simapi.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import type { Letter } from '../src/core/types.ts';
import { BARRIER_IDS, BUILDING_IDS, PATH_IDS, PROP_IDS, RESEARCH, SCENARIOS, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { edgeTiles, idx } from '../src/core/grid.ts';

const D = { w: 10, h: 8 };

test('rectangles are clipped to the map whichever corner comes first', () => {
  assert.deepEqual(rectOf(D, { x: 8, y: 6 }, { x: 20, y: -3 }), { x: 8, y: 0, w: 2, h: 7 });
  assert.equal(rectTiles(D, { x: 1, y: 1 }, { x: 3, y: 2 }).length, 6);
  assert.deepEqual(brushTiles(D, { x: 0, y: 0 }, 3), [0, 1, 10, 11]);
});
test('the second of a pair stands beside the first, in the same yard', () => {
  const at = { x: 4.5, y: 4.5 }, open = matePlace(at, 1.2, () => true); assert.ok(Math.hypot(open.x - at.x, open.y - at.y) > 1); assert.ok(open.x > at.x && open.y > at.y, 'to the right on the screen');
  const corner = matePlace(at, 1.2, (x, y) => x <= 4 && y <= 4); assert.ok(corner.x < at.x && corner.y < at.y); assert.deepEqual(matePlace(at, 1.2, () => false), at);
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
  assert.ok(matches(get('a:zebra'), 'SAVANNA zeb')); assert.ok(!matches(get('a:zebra'), 'penguin')); assert.ok(matches(get('u:research_lab'), 'Lab') && !matches(get('r:sandstone_slab'), 'lab'));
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

test('scenarios: names, seeds and an order that is only advice', () => {
  assert.equal(defaultName('Marl Lake, Wisconsin'), 'Marl Lake Zoo');
  const [a, b, c] = SCENARIOS, all = Object.fromEntries(SCENARIOS.map(s => [s.id, 5]));
  assert.equal(nextUp({}), a); assert.equal(nextUp({ [a.id]: 9 }), b); assert.equal(nextUp({ [a.id]: 9, [c.id]: 4 }, a.id), b); assert.equal(nextUp({}, SCENARIOS.at(-1)!.id), a, 'goes back for what was skipped'); assert.equal(nextUp(all), undefined);
  assert.equal(seedFrom(' 42 '), 42); assert.equal(seedFrom('hippo'), seedFrom('hippo')); assert.notEqual(seedFrom('hippo'), seedFrom('rhino')); assert.ok(Number.isInteger(seedFrom('')));
});

const scene = (o: Partial<Scene> = {}): Scene => ({ overlay: 'none', dock: null, selected: null, running: false, moved: 1, ...o });
test('the first-day tour follows the zoo, not a script', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), run = new CoachRun(sim), at = () => run.step()?.id, w = sim.state.world, { x, y } = sim.state.entrance, ok = (c: Parameters<typeof sim.apply>[0]) => { const o = sim.apply(c); assert.ok(o.ok, `${c.type}: ${o.reason}`); return o; };
  const after = (id: string, o: Partial<Scene> = {}, why?: string) => { run.check(scene(o)); assert.equal(at(), id, why); };
  sim.apply({ type: 'bulldoze', tiles: rectTiles(w, { x: x - 13, y: y - 16 }, { x: x + 11, y: y - 1 }), what: 'props' });   // the county's own trees are not part of the lesson
  assert.ok(!run.check(scene({ moved: 0 }))); after('yard');
  ok({ type: 'barrier', edges: perimeter(w, { x: x + 8, y: y - 8, w: 2, h: 2 }), barrier: 'split_rail' }); after('yard', {}, 'a pen is not a yard'); assert.match(run.hint(scene()), /only 4 tiles/);
  const r = { x: x - 11, y: y - 10, w: 8, h: 6 }, tiles = rectTiles(w, r, { x: r.x + 7, y: r.y + 5 });
  ok({ type: 'barrier', edges: perimeter(w, r), barrier: 'split_rail' }); after('ground');
  ok({ type: 'terrain', tiles: tiles.slice(0, 12), terrain: 'savanna' }); after('ground'); assert.match(run.hint(scene()), /25% covered/); ok({ type: 'terrain', tiles, terrain: 'savanna' }); after('plant');
  ok({ type: 'prop', items: [{ def: 'elephant_grass', x: x + 4.25, y: y - 14.75 }] }); assert.match(run.hint(scene()), /outside the fence/);
  ok({ type: 'prop', items: [0, 1, 2, 3, 4, 5].map(i => ({ def: 'elephant_grass' as const, x: r.x + 0.25 + i, y: r.y + 0.25 })) }); after('zebra');
  ok({ type: 'buyAnimal', species: 'zebra', sex: 'm', x: r.x + 3.5, y: r.y + 3.5 }); after('zebra'); assert.match(run.hint(scene()), /lonely/); ok({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: r.x + 4.5, y: r.y + 3.5 }); after('path');
  ok({ type: 'path', tiles: pathTiles(w, { x: r.x + 1, y: r.y + 6 }, { x: r.x + 5, y: r.y + 6 }, true), path: 'gravel' }); after('path'); assert.match(run.hint(scene()), /does not join/);
  ok({ type: 'path', tiles: [idx(w, r.x + 8, r.y + 5), ...pathTiles(w, { x: r.x + 9, y: r.y + 5 }, { x, y: r.y + 5 }, true)], path: 'gravel' }); after('path'); assert.match(run.hint(scene()), /^1 tile beside the fence so far/, 'a path that arrives but is short says how short');
  ok({ type: 'path', tiles: pathTiles(w, { x: r.x + 1, y: r.y + 6 }, { x, y: r.y + 6 }, true), path: 'gravel' }); after('keeper');
  ok({ type: 'hire', role: 'keeper', x: x + 0.5, y: y - 2 }); after('clock'); assert.match(run.hint(scene()), /stopped/); assert.notEqual(run.hint(scene({ running: true })), run.hint(scene()));
  const yard = sim.state.exhibits.find(e => e.tiles.length > 9)!, [a, b] = sim.state.animals, on: Partial<Scene> = { overlay: 'exposure', selected: { type: 'animal', id: a.id }, running: true };
  yard.viewers = 3; after('overlay'); after('ring', { overlay: 'exposure' }); after('ring', { selected: { type: 'animal', id: 1 } }, 'the ring needs the overlay'); after('fright', on);
  // One party at the rail, and the number falls while the player looks on.
  const stand = (id: number, px: number, py: number) => { sim.state.guests = [{ id, name: 'The Testers', members: Array.from({ length: 3 }, () => ({ kind: 'adult' as const, look: 1 })), x: px, y: py, px, py, heading: 0, state: 'view', until: 1e9, goal: { type: 'exhibit', id: yard.id, tile: 0 }, path: [], hunger: 90, thirst: 90, bladder: 90, energy: 90, mood: 60, learning: 0, money: 5, spent: 0, loves: [], seen: [], visited: [], thought: '', thoughtTone: 0, carry: 'none', arrived: 0 }]; };
  sim.state.guests = []; a.composure = b.composure = 92; after('fright', on); assert.match(run.hint(scene(on)), new RegExp(`^${a.name} is at composure 92\\. Nobody is inside the ring`));
  stand(9001, a.x, a.y + 2); after('fright', on, 'somebody close is not yet a fright'); assert.match(run.hint(scene(on)), /1 party inside the ring/);
  a.composure = 80; after('fright', on, 'the fall is watched before it is talked about'); assert.equal(run.fright?.animal, a.id); a.composure = 58; after('fright', on); sim.state.tick += 30; after('ease', on);
  assert.match(run.text(scene(on), false), new RegExp(`^${a.name} went from 92 to 58, with 1 party inside the ring`));
  const rail = pathTiles(w, { x: r.x, y: r.y + 6 }, { x: x - 1, y: r.y + 6 }, true), link = r.x + 8;
  ok({ type: 'bulldoze', tiles: rail, what: 'paths' }); ok({ type: 'bulldoze', tiles: [idx(w, link, r.y + 5), ...pathTiles(w, { x: r.x + 9, y: r.y + 5 }, { x: x - 1, y: r.y + 5 }, true)], what: 'paths' }); after('ease', on, 'a yard nobody can see is no answer'); assert.match(run.hint(scene(on)), /lay the gravel again/);
  ok({ type: 'path', tiles: pathTiles(w, { x: r.x, y: r.y + 7 }, { x, y: r.y + 7 }, true), path: 'gravel' }); after('better', on); assert.match(run.text(scene(on), false), new RegExp(`^Stay with ${a.name} while the next 2 parties`));
  // The same people are asked twice: where they stand now, and where the walk used to be. Composure has nothing to say in it, because it climbs back whatever anybody builds.
  sim.state.guests = []; a.composure = 100; after('better', on); assert.equal(run.better, null, 'nobody has come yet, so calm proves nothing'); a.x = r.x + 4.5; a.y = r.y + 3.5;
  stand(9002, a.x, r.y + 7.5); a.composure = 40; after('better', on, 'one party is not enough'); const { was, now } = run.better!; assert.ok(now > was + 5, `${was} ${now}`); assert.match(run.hint(scene(on)), /now settles near \d+\. As the yard was/);
  after('better', on); assert.equal(run.better!.parties, 1, 'the same party over again is still one'); stand(9003, a.x, r.y + 7.5); after('pair', on); assert.match(run.text(scene(on), false), new RegExp(`^With people at the fence ${a.name} now settles near ${Math.round(now)}\\. As the yard was, the same people would have made it ${Math.round(was)}\\. Visitors still`));
  after('pair', { selected: { type: 'animal', id: a.id } }); after('end', { selected: { type: 'exhibit', id: yard.id } }); assert.equal(run.at, STEPS.length - 1);
});
test('the lesson about distance finishes whatever becomes of the animals', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), run = new CoachRun(sim), words = () => { for (const touch of [false, true]) { const t = run.text(scene(), touch) + run.hint(scene()); assert.ok(t.length < 420 && !/undefined|NaN|Infinity/.test(t), t); } };
  while (run.step()?.id !== 'end') { words(); run.next(scene()); run.check(scene()); } words();
});
test('a change that does nothing is not called a cure, and nobody is kept waiting for one', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), run = new CoachRun(sim), w = sim.state.world, { x, y } = sim.state.entrance, ok = (c: Parameters<typeof sim.apply>[0]) => { const o = sim.apply(c); assert.ok(o.ok, `${c.type}: ${o.reason}`); }, r = { x: x - 11, y: y - 10, w: 8, h: 6 };
  sim.apply({ type: 'bulldoze', tiles: rectTiles(w, { x: x - 13, y: y - 16 }, { x: x - 1, y: y - 1 }), what: 'props' }); ok({ type: 'barrier', edges: perimeter(w, r), barrier: 'split_rail' }); ok({ type: 'path', tiles: pathTiles(w, { x: r.x + 1, y: r.y + 6 }, { x: x - 1, y: r.y + 6 }, true), path: 'gravel' }); ok({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: r.x + 4.5, y: r.y + 3.5 });
  const [a] = sim.state.animals, e = sim.state.exhibits.find(q => q.id === a.exhibit)!, on = scene({ running: true, overlay: 'exposure', selected: { type: 'animal', id: a.id } }), come = (id: number) => { sim.state.guests = [{ id, name: 'T', members: Array.from({ length: 3 }, () => ({ kind: 'adult' as const, look: 1 })), x: a.x, y: r.y + 6.5, px: a.x, py: r.y + 6.5, heading: 0, state: 'view', until: 1e9, goal: { type: 'exhibit', id: e.id, tile: idx(w, r.x + 4, r.y + 6) }, path: [], hunger: 90, thirst: 90, bladder: 90, energy: 90, mood: 60, learning: 0, money: 5, spent: 0, loves: [], seen: [], visited: [], thought: '', thoughtTone: 0, carry: 'none', arrived: 0 }]; };
  const to = (id: string) => { while (run.step()?.id !== id) run.next(on); }; to('fright'); run.fright = { animal: a.id, name: a.name, yard: e.id, from: 90, low: 60, parties: 1, since: sim.state.tick - 100 }; run.check(on); assert.equal(run.step()?.id, 'ease');
  ok({ type: 'barrier', edges: perimeter(w, r).slice(0, 1), barrier: 'chain_link' }); run.check(on); assert.equal(run.step()?.id, 'better'); a.composure = 100; for (let id = 1; id < 9; id++) { come(id); run.check(on); assert.equal(run.step()?.id, 'better', `party ${id}`); }
  assert.match(run.hint(on), /^That changed little.*Distance does the most/); sim.state.tick += 600; run.check(on); assert.equal(run.step()?.id, 'pair', 'long enough'); assert.match(run.text(on, false), /^That changed little/);
  // Passing over the change passes over the comparison, and animals that never take fright have nothing to put right.
  const next = new CoachRun(sim); while (next.step()?.id !== 'ease') next.next(on); next.next(on); assert.equal(next.step()?.id, 'pair'); sim.state.guests = []; const calm = new CoachRun(sim); while (calm.step()?.id !== 'fright') calm.next(on); calm.check(on); assert.equal(calm.step()?.id, 'fright'); sim.state.tick += 600; calm.check(on); assert.equal(calm.step()?.id, 'pair');
});
test('steps done out of order are passed over, and every step says something', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), { x, y } = sim.state.entrance; sim.apply({ type: 'hire', role: 'keeper', x: x + 0.5, y: y - 2 }); const run = new CoachRun(sim);
  const bare = { ...scene(), sim, since: { props: 0, barriers: 0, paths: 0, buildings: 0, moved: 0, beside: 0, spots: 0, planted: 0 }, fright: null, better: null, late: false };
  for (const s of STEPS) { for (const t of [s.text, s.touch ?? s.text]) { const w = typeof t === 'string' ? t : t(bare); assert.ok(s.title && w && w.length < 330 && !/\u2014|!/.test(w), s.id); } assert.ok(s.item ? allItems().some(i => i.key === s.item && i.cat === s.cat) : true, `${s.id} points at nothing`); }
  while (run.step()?.id !== 'path') run.next(scene()); run.next(scene()); run.check(scene()); assert.equal(run.step()?.id, 'clock', 'the keeper is already here');
});
test('complaints, fences and what to do about them', () => {
  const part = (label: string, score: number, weight: number, advice = 'Do it.') => ({ key: 'space' as const, label, score, weight, advice });
  assert.equal(topComplaint({ score: 50, parts: [part('A', 70, 5), part('B', 60, 20), part('C', 10, 30, '')] })?.label, 'B'); assert.equal(topComplaint({ score: 99, parts: [part('A', 90, 5)] }), null);
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T', allResearch: true, money: 1e5 }), { x, y } = sim.state.entrance; sim.apply({ type: 'barrier', edges: perimeter(sim.state.world, { x: x - 9, y: y - 9, w: 5, h: 5 }), barrier: 'split_rail' });
  const ex = sim.state.exhibits[0]; assert.ok(ex); assert.match(api.holds(sim, ex.id, 'lion').reason, /split rail/); assert.equal(api.holds(sim, ex.id, 'zebra').ok, true);
  const pit = createSim({ scenario: SCENARIOS.find(s => s.id === 'the_pit')!, zooName: 'P' }), told = new Set<string>(); for (let i = 0; i < 600; i++) { pit.step(); for (const a of pit.state.animals) { const t = api.calmAdvice(pit, a); if (/^(Visitors|Nothing|The )/.test(t)) told.add(t.split(' ')[0]), assert.ok(remedies(t).length, t); } } assert.ok(told.size);
});
test('a building knows whether anybody can reach its front', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), { x, y } = sim.state.entrance, put = (bx: number, by: number, rot: 0 | 1 | 2 | 3) => { const o = sim.apply({ type: 'building', def: 'restroom', x: bx, y: by, rot }); assert.ok(o.ok, o.reason); return sim.d.byId.building(o.created![0])!; };
  assert.equal(frontOpen(sim, put(x + 6, y - 6, 0)), false); assert.equal(frontOpen(sim, put(x + 2, y - 10, 1)), true);
});
test('sums on the ground, rings and goals that have to last, in words', () => {
  assert.equal(change(276.4), '+$276'); assert.equal(change(-276.4), '\u2212$276'); assert.equal(change(-156), '\u2212$156'); assert.equal(change(6.25), '+$6.25'); assert.equal(change(0.5), '+50\u00a2'); assert.equal(change(9.996), '+$10'); assert.equal(change(-1234.5), '\u2212$1,235');
  assert.match(ringWords('Hugo', { flight: 2.2, sources: [{ distance: 1 }, { distance: 9 }] }), /Hugo's flight distance, 2 tiles\. 1 group inside it/); assert.match(ringWords('Hugo', { flight: 2.2, sources: [] }), /Nobody is inside it/);
  assert.equal(stillToHold({ value: 40, done: false }, 60), ''); assert.equal(stillToHold({ value: 70, done: false, held: 0 }, 60), ''); assert.match(stillToHold({ value: 70, done: false, held: 13 }, 60), /17 more days/); assert.match(stillToHold({ value: 60, done: false, held: 29 }, 60), /1 more day\./); assert.equal(stillToHold({ value: 70, done: true, held: 30 }, 60), '');
  assert.match(stillToHold({ value: 59.4, done: false, held: 13 }, 60), /under.*13 days/, 'a slip that pauses the count is not called on the mark');
});
test('the goals are written afresh when a save asks for other numbers than the game it is opened over', () => {
  const sim = createSim({ scenario: SCENARIOS.find(s => s.id === 'the_pit')!, zooName: 'P' }), old = JSON.parse(saveSim(sim)) as { rest: { terms: { months: number; targets: number[] } } }, body = old.rest;
  assert.equal(goalsKey(loadSim(saveSim(sim))), goalsKey(sim)); body.terms = { months: 30, targets: body.terms.targets.map(t => (t > 50 ? t - 5 : t)) };
  const back = loadSim(JSON.stringify(old)); assert.equal(back.state.seed, sim.state.seed); assert.equal(back.scenario.id, sim.scenario.id); assert.notEqual(goalsKey(back), goalsKey(sim)); assert.match(goalsKey(back), /composure at 70/);
});
test('a remark hangs where it hides no animal and no panel, away from the yard it is about', () => {
  const page: Box = { l: 0, t: 0, r: 800, b: 600 }, head = { x: 400, y: 300 }, foot = { x: 400, y: 325 }, w = 200, h = 50, pick = (full: Box[], shun?: { x: number; y: number }) => clearSpot(spots(head, foot, w, h, shun), w, h, page, full);
  assert.equal(pick([])?.side, 'up'); assert.equal(pick([], { x: 400, y: 200 })?.side, 'down', 'the yard is above'); assert.equal(pick([], { x: 400, y: 440 })?.side, 'up', 'the yard is below');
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
test('a place held for an animal reads as one, and the yard in a sentence can be found', () => {
  const l = (kind: string, state: Letter['state'], task?: Letter['task']): Letter => ({ id: 1, kind, state, task, from: '', title: '', body: '', sent: 0, expires: 0, yes: '', no: '', gain: '' }), task = { label: 'Close an empty yard of about 40 tiles for a camel', due: 900, progress: 0 };
  assert.ok(isHeld(l('old_camel', 'taken', task))); assert.ok(!isHeld(l('old_camel', 'open'))); assert.ok(!isHeld(l('two_benches', 'taken', task))); assert.ok(!isHeld(l('a_kind_from_later', 'open')));
  assert.equal(outcomeOf(l('old_camel', 'taken', task)), 'Waiting for a yard'); assert.equal(outcomeOf(l('old_camel', 'failed', task)), 'Went elsewhere'); assert.equal(outcomeOf(l('old_camel', 'open')), 'Waiting for an answer'); assert.equal(outcomeOf(l('old_camel', 'done')), 'Accepted'); assert.equal(outcomeOf(l('two_benches', 'taken', task)), 'Promised'); assert.equal(outcomeOf(l('two_benches', 'done', task)), 'Promise kept');
  const sim = createSim({ scenario: SCENARIOS.find(s => s.id === 'red_ink')!, zooName: 'R' }), [a, b] = sim.state.exhibits; a.name = 'Yard 1'; b.name = 'Yard 12';
  assert.equal(yardNamed(sim, 'Goes into Yard 12.'), b); assert.equal(yardNamed(sim, 'Goes into Yard 1.'), a); assert.equal(yardNamed(sim, 'Nowhere to put it yet. It waits until June 12.'), undefined);
});
test('a zoo written down as the page closes is there when it opens again', async () => {
  const kept = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  try {
    const meta = { slot: 'auto-1', auto: true, zooName: 'T', scenario: 'first_yard', label: 'April 1962', when: 5, where: 'browser' as const }; openStore().stash(meta, 'zoo');
    const next = openStore(); assert.deepEqual((await next.list()).map(m => m.slot), ['auto-1']); assert.equal(await next.get('auto-1'), 'zoo');
    const text = 'x'.repeat(5000) + '\u00e9'; assert.equal(await next.unpack(await next.pack(text)), text); await assert.rejects(next.unpack('nonsense'), /MM1/);
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});
test('the tour counts what the player plants, and does not send back a zoo that has learned the lesson', () => {
  const sim = createSim({ scenario: SCENARIOS[0], zooName: 'T' }), w = sim.state.world, wild = sim.state.props.filter(p => Math.floor(p.y) < sim.state.entrance.y - 4), t = wild.map(p => Math.floor(p.y) * w.w + Math.floor(p.x));
  assert.ok(wild.length > 6, 'the hayfield has things standing on it'); assert.equal(plantsIn(sim, [...new Set(t)]), 0);
  const step = STEPS.find(s => s.id === 'path')!, c = { ...scene(), sim, since: { props: 0, barriers: 0, paths: 0, buildings: 0, moved: 0, beside: 0, spots: 0, planted: 0 }, fright: null, better: null, late: false }, { x, y } = sim.state.entrance, ok = (o: { ok: boolean; reason?: string }) => assert.ok(o.ok, o.reason);
  const rect = rectOf(w, { x: x + 4, y: y - 9 }, { x: x + 11, y: y - 4 }); sim.apply({ type: 'bulldoze', tiles: rectTiles(w, { x: x + 1, y: y - 10 }, { x: x + 12, y: y - 1 }), what: 'props' }); ok(sim.apply({ type: 'barrier', edges: perimeter(w, rect), barrier: 'chain_link' })); ok(sim.apply({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: x + 6.5, y: y - 6.5 }));
  ok(sim.apply({ type: 'path', tiles: rectTiles(w, { x: x + 1, y: y - 2 }, { x: x + 11, y: y - 2 }), path: 'gravel' })); assert.equal(step.done(c), false, 'a tile back is not up to the fence'); sim.state.exhibits[0].viewers = 3; assert.equal(step.done(c), true, 'but people have been, and can see');
});
