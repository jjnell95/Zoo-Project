import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createSim } from '../src/sim/sim.ts';
import { GOOD, VIEW_SAYS, carersOf, readiness, stillToDo, type ReadyKey } from '../src/sim/readiness.ts';
import { FINE, zookeeperTips } from '../src/sim/advice.ts';
import { hasFilter, viewing } from '../src/sim/exhibits.ts';
import { holds } from '../src/sim/animal-escape.ts';
import { suitability } from '../src/sim/suitability.ts';
import { adviceIn, adviceOf, carers, planFor, planOf, readyFor } from '../src/ui/parts.ts';
import { api } from '../src/ui/simapi.ts';
import { itemOf, TABS } from '../src/ui/catalogue.ts';
import { perimeter } from '../src/ui/geom.ts';
import { idx } from '../src/core/grid.ts';
import type { ScenarioDef, Sim, SpeciesId } from '../src/core/types.ts';
import { SCENARIOS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';

/** A gate, a path and open ground. */
const BARE: ScenarioDef = { ...SCENARIOS[0], only: undefined, setup: z => { z.clear(3, 11, z.w - 6, z.entrance.y - 11); z.path(z.entrance.x, z.entrance.y - 9, z.entrance.x, z.entrance.y, 'gravel', 2); } };
const fresh = (size?: [number, number]) => createSim({ scenario: BARE, zooName: 'T', allResearch: true, money: 1e7, size });
const row = (s: Sim, ex: number, key: ReadyKey, plan?: SpeciesId) => readiness(s, ex, plan)!.rows.find(r => r.key === key);
const SPOTS = [[-22, -30], [-25, -40], [22, -30], [-30, -30], [25, -45]];
/** Build the habitat the game itself plans for a species, somewhere it fits. */
function habitat(s: Sim, species: SpeciesId, style: 'natural' | 'box' = 'natural') {
  const { x, y } = s.state.entrance;
  for (const [dx, dy] of SPOTS) if (s.apply({ type: 'habitat', species, x: x + dx, y: y + dy, style, variation: 0, rot: 0, filter: true }).ok) return s.state.exhibits.at(-1)!;
  return null;
}

test('a habitat the game builds is ready but for somebody to feed the animals and a path for guests', () => {
  // The scenario of the audit: Build habitat left every species with no carer and nowhere for guests to stand, and said nothing.
  let built = 0;
  for (const style of ['natural', 'box'] as const) for (const id of SPECIES_IDS.filter((_, i) => i % 6 === (style === 'box' ? 3 : 0))) {
    const s = fresh([96, 96]), e = habitat(s, id, style); if (!e) continue; built++;
    const r = readiness(s, e.id, id)!;
    assert.deepEqual(r.rows.filter(x => !x.done).map(x => x.key), ['carer', 'viewing'], `${style} ${id}: ${r.rows.filter(x => !x.done).map(x => x.text).join(' ')}`);
    assert.deepEqual([r.planned, r.ready, r.left, r.tank], [true, false, 2, SPECIES[id].water === 'aquatic']);
    assert.match(stillToDo(r), /^hire a (zookeeper|marine specialist) and build a path for guests$/);
    for (const x of r.rows) { assert.match(x.text, /^[A-Z].*[.!]$/, x.text); assert.ok(x.text.length < 110, x.text); assert.equal(!x.done, !!x.tip && !!x.ask, x.key); }
  }
  assert.ok(built > 60, `only ${built} habitats were built`);
});

test('every row turns on the same fact the alarms, the advice and the staff go by', () => {
  const s = fresh(), { x, y } = s.state.entrance, w = s.state.world, yard = (dx: number, b: 'chain_link' | 'split_rail' | 'tank_glass') => { assert.ok(s.apply({ type: 'barrier', edges: perimeter(w, { x: x + dx, y: y - 9, w: 5, h: 5 }), barrier: b }).ok); return s.state.exhibits.at(-1)!; };
  const ex = yard(9, 'chain_link'), other = yard(-12, 'split_rail');
  assert.equal(readiness(s, 9999), null);
  // Nobody named: only the rows that do not depend on who lives there.
  assert.deepEqual(readiness(s, ex.id)!.rows.map(r => r.key), ['carer', 'viewing']); assert.equal(readiness(s, ex.id)!.ready, false);
  // Fence: the words of holds(), and the cure is the shelf of fences with nothing in hand.
  const fence = row(s, ex.id, 'fence', 'lion')!; assert.equal(fence.done, false); assert.equal(fence.text, holds(s, ex.id, 'lion').reason); assert.match(fence.text, /^A lion can jump over the chain link fence\.$/);
  assert.deepEqual([adviceOf(fence.tip!, false).cat, adviceOf(fence.tip!, false).item], ['barriers', undefined]); assert.equal(row(s, ex.id, 'fence', 'zebra')!.done, true);
  // The wrong kind of home is said before anything about the fence.
  assert.match(row(s, ex.id, 'fence', 'dolphin')!.text, /^Dolphins live in water\. Make a tank/); assert.equal(row(s, ex.id, 'water', 'zebra')?.key, 'water'); assert.equal(row(s, ex.id, 'shelter', 'dolphin'), undefined, 'a dolphin wants no shelter, so there is no such row');
  // Somebody to feed them: a vet with her name on the door feeds nobody, a zookeeper kept to another exhibit does not come, one who roams does.
  const hire = (role: 'vet' | 'keeper') => s.d.byId.staff(s.apply({ type: 'hire', role, x, y: y - 2 }).created![0])!, carer = () => row(s, ex.id, 'carer')!;
  assert.match(carer().text, /^There is nobody to feed them yet\. Hire a zookeeper\.$/); assert.deepEqual([adviceOf(carer().tip!, false).cat, adviceOf(carer().tip!, false).item], ['staff', 'h:keeper']);
  const vet = hire('vet'); s.apply({ type: 'assign', staff: vet.id, exhibits: [ex.id] }); assert.equal(carer().done, false); assert.equal(carer().tip!.cure, 'hire');
  const k = hire('keeper'); assert.equal(carer().done, true); assert.match(carer().text, /^Your zookeeper comes by\.$/);
  s.apply({ type: 'assign', staff: k.id, exhibits: [other.id] }); assert.equal(carer().done, false); assert.equal(carer().tip!.cure, 'assign'); assert.equal(adviceOf(carer().tip!, false).assign, true); assert.match(carer().text, /^Your zookeeper looks after other exhibits\. Give this one a zookeeper\.$/);
  assert.deepEqual(carers(s, ex), { named: [], roaming: [], hired: 1 }); assert.deepEqual(carersOf(s, other.id).named, [k]);
  s.apply({ type: 'assign', staff: k.id, exhibits: [other.id, ex.id] }); assert.equal(carer().done, true); assert.equal(carer().text, `${k.name} looks after it.`);
  // Guests: a stub that does not reach the gate is not a place to stand.
  const lay = (...at: [number, number][]) => assert.ok(s.apply({ type: 'path', tiles: at.map(([i, j]) => idx(w, i, j)), path: 'gravel' }).ok), seen = () => row(s, ex.id, 'viewing')!;
  assert.deepEqual([seen().done, seen().text, adviceOf(seen().tip!, false).cat], [false, VIEW_SAYS.none, 'paths']);
  lay([x + 8, y - 8], [x + 8, y - 7]); assert.deepEqual([viewing(s, ex.id), seen().done, seen().text], ['cut', false, VIEW_SAYS.cut]);
  lay([x + 2, y - 7], [x + 3, y - 7], [x + 4, y - 7], [x + 5, y - 7], [x + 6, y - 7], [x + 7, y - 7]); assert.deepEqual([seen().done, seen().tip], [true, undefined]);
  // A tank: the filter is the water row, and its cure is the filter building.
  const tank = yard(-20, 'tank_glass'); assert.ok(tank.tank); const wet = () => row(s, tank.id, 'water')!;
  assert.equal(hasFilter(s, tank), false); assert.match(wet().text, /^Build a water filter within \d+ tiles\.$/); assert.deepEqual([adviceOf(wet().tip!, true).cat, adviceOf(wet().tip!, true).item], ['buildings', 'u:filtration_plant']); assert.ok(itemOf('u:filtration_plant'));
  assert.match(row(s, tank.id, 'fence', 'zebra')!.text, /^This is a tank\. Zebras need dry land\.$/); assert.equal(row(s, tank.id, 'carer')!.label, 'Marine specialist');
  assert.ok([[-20, -14], [-20, -3], [-14, -9], [-17, -16]].some(([dx, dy]) => s.apply({ type: 'building', def: 'filtration_plant', x: x + dx, y: y + dy, rot: 0 }).ok), 'room for a filter'); assert.equal(wet().done, true); assert.equal(hasFilter(s, tank), api.filtered(s, tank)); assert.equal(wet().done, hasFilter(s, tank));
});

test('with animals in it the list and the advice under it say the same', () => {
  const s = fresh(), { x, y } = s.state.entrance, w = s.state.world; s.apply({ type: 'barrier', edges: perimeter(w, { x: x + 9, y: y - 9, w: 5, h: 5 }), barrier: 'chain_link' });
  const ex = s.state.exhibits[0], lion = s.d.byId.animal(s.apply({ type: 'buyAnimal', species: 'lion', sex: 'm', x: x + 11.5, y: y - 6.5 }).created![0])!;
  const r = readiness(s, ex.id, 'zebra')!, tips = zookeeperTips(s, { type: 'exhibit', id: ex.id }), fit = suitability(s, lion, 88);
  assert.deepEqual([r.species, r.planned], [['lion'], false], 'whoever lives there counts, not the plan');
  // The fence row and the warning are one fact.
  assert.equal(`Watch out! ${r.rows.find(x => x.key === 'fence')!.text}`, tips.find(t => t.key === 'fence')!.text);
  // A row made from the suitability is not done exactly when a part of it is below the mark, and it says that part's own sentence.
  for (const [key, parts] of [['ground', ['terrain', 'foliage']], ['water', ['water']], ['shelter', ['shelter']], ['room', ['space']]] as const) {
    const mine = fit.parts.filter(p => (parts as readonly string[]).includes(p.key)), x = r.rows.find(q => q.key === key);
    if (!mine.length) { assert.equal(x, undefined, key); continue; }
    assert.equal(x!.done, mine.every(p => p.score >= GOOD), key); if (x!.done) assert.equal(x!.text === 'Good enough for now.', mine.some(p => p.score < FINE), key); if (!x!.done) assert.ok(mine.some(p => p.advice === x!.text), `${key}: ${x!.text}`);
    if (x!.tip) { const a = adviceOf(x!.tip, false); if (a.cat) assert.ok(TABS.some(c => c.id === a.cat), a.cat); if (a.item) assert.ok(itemOf(a.item), a.item); }
  }
  assert.ok(r.rows.some(x => x.key === 'ground' && !x.done), 'a lion on a bare lawn is not at home');
  // Nobody to feed him: the row says what the alarm says.
  assert.match(r.rows.find(x => x.key === 'carer')!.text, /^Nobody feeds these animals\. Hire a zookeeper!$/);
  assert.equal(r.ready, false); assert.equal(r.left, r.rows.filter(x => !x.done).length);
});

test('the plan for an empty exhibit is kept beside the sim, and a reading is kept until something changes', () => {
  const s = fresh(), { x, y } = s.state.entrance; s.apply({ type: 'barrier', edges: perimeter(s.state.world, { x: x + 9, y: y - 9, w: 5, h: 5 }), barrier: 'split_rail' });
  const ex = s.state.exhibits[0]; assert.equal(planOf(s, ex.id), undefined); assert.equal(readyFor(s, ex.id)!.species.length, 0);
  const first = readyFor(s, ex.id); assert.equal(readyFor(s, ex.id), first, 'asked twice, worked out once');
  planFor(s, ex.id, 'lion'); assert.equal(planOf(s, ex.id), 'lion'); assert.deepEqual(readyFor(s, ex.id)!.species, ['lion']); assert.equal(readyFor(s, ex.id)!.rows[0].done, false);
  planFor(s, ex.id, 'zebra'); assert.equal(readyFor(s, ex.id)!.rows[0].done, true);
  const before = readyFor(s, ex.id)!.left; s.apply({ type: 'hire', role: 'keeper', x, y: y - 2 }); assert.equal(readyFor(s, ex.id)!.left, before - 1, 'hiring shows at once, paused or not');
  planFor(s, ex.id, null); assert.equal(planOf(s, ex.id), undefined); assert.equal(planOf(fresh(), ex.id), undefined);
  // An empty exhibit still says who it would suit, for the choice of whom to plan for.
  const fits = adviceIn(s, ex.id).flatMap(a => a.fits ?? []); for (const id of fits) assert.equal(holds(s, ex.id, id).ok, true, id);
});

test('a row that is done never says more than the zookeeper under it', () => {
  // The zoos the game starts with, stepped a little: wherever the zookeeper still has a word about the ground, the water, the shelter or the room, the row above says at most that it is good enough.
  const PART: Record<string, ReadyKey> = { terrain: 'ground', foliage: 'ground', water: 'water', shelter: 'shelter', space: 'room' }; let rows = 0, fair = 0;
  for (const scenario of SCENARIOS.filter(c => c.id !== SCENARIOS[0].id).slice(0, 6)) {
    const s = createSim({ scenario, zooName: 'T', allResearch: true, money: 1e6 }); for (let i = 0; i < 40; i++) s.step();
    for (const e of s.state.exhibits) {
      const r = readiness(s, e.id)!, tips = zookeeperTips(s, { type: 'exhibit', id: e.id }), by = new Map(r.rows.map(x => [x.key, x]));
      rows += r.rows.length; assert.equal(readyFor(s, e.id)!.left, r.left);
      for (const t of tips) {
        const x = by.get(PART[t.key]); if (!x || (t.key === 'water' && e.tank)) continue;
        if (x.done) { fair++; assert.equal(x.text, 'Good enough for now.', `${scenario.id} ${e.name}: "${x.text}" above "${t.text}"`); }
      }
      if (tips.some(t => t.key === 'fence')) assert.equal(by.get('fence')!.done, false); else if (by.has('fence') && !e.tank && s.d.animalsIn(e.id).every(a => SPECIES[a.species].water !== 'aquatic')) assert.equal(by.get('fence')!.done, true, e.name);
      assert.equal(by.get('carer')!.done, carers(s, e).named.length + carers(s, e).roaming.length > 0); assert.equal(by.get('viewing')!.done, viewing(s, e.id) === 'ok');
    }
  }
  assert.ok(rows > 20, `only ${rows} rows were read`);
});

test('tank advice follows filter and salinity edits while paused', () => {
  const s = fresh([96, 96]), e = habitat(s, 'dolphin')!, filter = s.state.buildings.find(b => b.def === 'filtration_plant')!;
  const water = () => readyFor(s, e.id)!.rows.find(r => r.key === 'water')!;
  assert.equal(water().done, true);
  assert.ok(s.apply({ type: 'setOpen', building: filter.id, open: false }).ok);
  assert.equal(water().done, false, 'closing the filter should be visible before the next tick');
  assert.ok(s.apply({ type: 'setOpen', building: filter.id, open: true }).ok);
  assert.equal(water().done, true);
  const w = s.state.world.w;
  assert.ok(e.tiles.some(i => s.apply({ type: 'buyAnimal', x: i % w + .5, y: Math.floor(i / w) + .5, species: 'dolphin', sex: 'f' }).ok));
  assert.equal(water().done, true);
  assert.ok(s.apply({ type: 'setSalinity', exhibit: e.id, salinity: 'fresh' }).ok);
  assert.match(water().text, /salt water/i);
  assert.ok(s.apply({ type: 'setSalinity', exhibit: e.id, salinity: 'salt' }).ok);
  assert.equal(water().done, true);
  assert.equal(s.state.tick, 0);
});

test('renaming a carer refreshes the name on a paused exhibit checklist', () => {
  const s = fresh([96, 96]), e = habitat(s, 'dolphin')!, { x, y } = s.state.entrance;
  const carer = () => readyFor(s, e.id)!.rows.find(r => r.key === 'carer')!.text;
  const id = s.apply({ type: 'hire', role: 'aquarist', x, y: y - 2 }).created![0];
  assert.ok(s.apply({ type: 'assign', staff: id, exhibits: [e.id] }).ok);
  assert.ok(carer().includes(s.d.byId.staff(id)!.name));
  assert.ok(s.apply({ type: 'rename', ref: { type: 'staff', id }, name: 'Marina' }).ok);
  assert.equal(carer(), 'Marina looks after it.');
  assert.equal(s.state.tick, 0);
});

test('undoing a fence cannot pass a species plan on to a different yard with the same id', () => {
  const s = fresh(), { x, y } = s.state.entrance;
  const yard = (dx: number) => {
    const edges = perimeter(s.state.world, { x: x + dx, y: y - 9, w: 5, h: 5 });
    assert.ok(s.apply({ type: 'barrier', edges, barrier: 'split_rail' }).ok);
    return s.state.exhibits.at(-1)!.id;
  };
  const kept = yard(9), removed = yard(-12);
  planFor(s, kept, 'zebra');
  planFor(s, removed, 'tiger');
  assert.ok(s.undo().ok);
  const replacement = yard(-7);
  assert.equal(replacement, removed, 'the paused construction undo recycled the id');
  assert.equal(planOf(s, kept), 'zebra');
  assert.equal(planOf(s, replacement), undefined);
  assert.deepEqual(readyFor(s, replacement)!.species, []);
});
