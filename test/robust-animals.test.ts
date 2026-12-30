import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, PROP_IDS, PROPS, SPECIES } from '../src/content/index.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { likedToys } from '../src/sim/suitability.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { dice } from './core-util.ts';
import { box, build, field, herd, hire, must, pave, yard } from './fixture-people.ts';
import { audit } from './robust-util.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const ROCKS = PROP_IDS.filter(p => PROPS[p].kind === 'rock' && PROPS[p].needs !== 'tank'), TREES = PROP_IDS.filter(p => PROPS[p].kind === 'tree');
/** A yard a little too small and packed with whatever would go in: rocks, trees, a shelter, a pond, every toy. */
function clutter(species: SpeciesId, seed: number) {
  const sp = SPECIES[species], r = dice(seed), s = field({ size: [48, 48], seed }), n = Math.min(10, Math.max(2, sp.groupMax)), tiles = Math.max(12, (sp.space + sp.spaceEach * (n - 1)) * 0.8), w = Math.min(20, Math.ceil(Math.sqrt(tiles * 1.3))), h = Math.max(3, Math.min(20, Math.ceil(tiles / w)));
  const e = yard(s, 10, 10, w, h, 'rampart'), spot = () => [10 + r.int(w), 10 + r.int(h)] as const, put = (def: keyof typeof BUILDINGS) => { for (let k = 0; k < 8; k++) { const [x, y] = spot(); if (s.apply({ type: 'building', def, x, y, rot: r.int(4) as 0 }).ok) return; } };
  if (sp.water !== 'none') { const [x, y] = spot(); s.apply({ type: 'terrain', tiles: box(s, x, y, 3, 2).filter(t => s.d.exhibitAt[t] === e.id), terrain: 'fresh' }); }
  for (const b of Object.values(BUILDINGS)) if (b.shelter && sp.shelter.includes(b.shelter)) { put(b.id); break; }
  for (const b of likedToys(species)) put(b);
  s.apply({ type: 'prop', items: e.tiles.filter(() => r.next() < 0.35).map(t => ({ def: r.of(r.next() < 0.4 ? ROCKS : TREES), x: (t % 48) + r.next(), y: Math.floor(t / 48) + r.next() })) });
  for (let i = 0; i < n; i++) spawnAnimal(s, species, i % 3 ? 'f' : 'm', 10 + r.next() * w, 10 + r.next() * h);
  return { s, e };
}

test('nobody starves beside food, however the yard is packed', () => {
  const sample = ['pronghorn', 'lemur', 'penguin', 'komodo_dragon', 'diplodocus', 'tyrannosaurus', 'hippo', 'tiger', 'giant_tortoise', 'red_panda', 'snow_leopard', 'parasaurolophus', 'orangutan', 'capybara'] as const;
  const species = process.env.HERDS === '1'
    ? (Object.keys(SPECIES) as SpeciesId[]).filter(id => SPECIES[id].water !== 'aquatic')
    : sample;
  for (const [i, id] of species.entries()) for (const seed of process.env.HERDS === '1' ? [i * 11 + 1, i * 7 + 3, 45] : [i * 7 + 3]) {
    // There is no veterinarian in these yards. One that illness had already brought down to its last weeks when it ran short of food did not die of hunger, whatever the game puts down.
    const { s, e } = clutter(id, seed), hungry = new Map<number, number>(), dying = new Set<number>(); let worst = 0, starved = 0, out = 0; s.on('death', d => { if (d.cause === 'hunger' && !dying.has(d.animal)) starved++; }); s.on('escape', () => out++);
    run(s, 2400, () => { e.food = 20; e.dirt = 0; for (const a of s.state.animals) if (a.hunger >= 10) { if (a.sick && a.health < 25) dying.add(a.id); else dying.delete(a.id); } for (const a of s.state.animals) if (a.hunger < 42) { const n = (hungry.get(a.id) ?? 0) + 1; hungry.set(a.id, n); worst = Math.max(worst, n); } else hungry.delete(a.id); });
    assert.equal(starved, 0, `${starved} ${id} starved in yard ${seed}`); assert.ok(worst < 1000, `one ${id} in yard ${seed} went hungry for ${worst} ticks with food in the yard`); assert.equal(out, 0, `${id} got through a rampart`); assert.deepEqual(audit(s), []);
  }
});
test('a starving giant gets round the corner of a shelter with the fence behind it', () => {
  // A walk of one tile between the shelter and the fence, and dinner at the far end. Leaning away from the fence used to undo every step round the corner.
  for (const [species, def, high] of [['argentinosaurus', 'heated_house', 2], ['brachiosaurus', 'great_barn', 3]] as const) for (const food of [23, 24]) for (let k = 0; k < 6; k++) {
    const s = field({ size: [48, 48] }), e = yard(s, 10, 10, 17, 9, 'rampart'); build(s, def, 20, 18 - high); for (let i = 0; i < k; i++) s.id();   // its number decides on which side of the food it stands
    const a = spawnAnimal(s, species, 'f', 14.5, 14.5 + k % 3); a.hunger = 34; a.actUntil = 0; let ate = false;
    for (let i = 0; i < 500 && !ate; i++) { e.food = 20; e.foodAt = 18 * 48 + food; a.sick = null; const was = a.hunger; s.step(); ate = a.hunger > was; }
    assert.ok(ate, `the ${species} (${k}) is stuck at ${a.x.toFixed(2)}, ${a.y.toFixed(2)} with food at ${food}`);
  }
});
test('a rock on the feeding place, or a stream across the yard, moves the food', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14); const e = yard(s, x + 1, y - 13, 9, 7); herd(s, 'zebra', x + 7, y - 10, 4); hire(s, 'keeper'); run(s, 30);
  const w = s.state.world.w, was = e.foodAt; must(s, { type: 'prop', items: [{ def: 'sandstone_slab', x: (was % w) + 0.5, y: Math.floor(was / w) + 0.5 }] }); run(s, 21); assert.notEqual(e.foodAt, was); assert.equal(s.d.exhibitAt[e.foodAt], e.id);
  must(s, { type: 'terrain', tiles: box(s, x + 4, y - 13, 2, 7), terrain: 'fresh' });
  let low = 100, starved = 0; s.on('death', d => { if (d.cause === 'hunger') starved++; }); run(s, 2400, () => { for (const a of s.state.animals) low = Math.min(low, a.hunger); }); assert.ok(low > 15, `hungriest ${low.toFixed(0)}`); assert.equal(starved, 0);
});
test('a yard full of young stays a yard, and the herd stops growing', () => {
  for (const species of ['capybara', 'warthog'] as const) {
    const sp = SPECIES[species], s = field({ size: [48, 48] }), e = yard(s, 10, 10, 9, 7); herd(s, species, 13, 12, 5); let most = 0;
    run(s, 26 * TICKS_PER_MONTH, () => { if (s.state.tick % 20 === 0) { e.food = 40; e.dirt = 5; for (const a of s.state.animals) { a.happiness = Math.max(a.happiness, 75); a.sick = null; a.health = Math.max(a.health, 60); } } most = Math.max(most, s.state.animals.length); });
    assert.ok(s.state.counters.births > 3, `${species} bred`); assert.ok(most <= sp.groupMax * 1.5 + sp.litter[1] * 6, `${most} ${species}`); assert.ok(s.state.animals.every(a => a.exhibit === e.id));
  }
});
test('a herd that arrived together does not die together', () => {
  const s = field({ size: [48, 48] }), e = yard(s, 10, 10, 12, 10), months = new Map<number, number>(); for (let i = 0; i < 10; i++) must(s, { type: 'buyAnimal', species: 'capybara', sex: 'f', x: 12 + i * 0.7, y: 14 });
  for (const a of s.state.animals) a.born -= 6 * 7200;                      // six years on, as they would be
  s.on('death', d => { const m = Math.floor(s.state.tick / TICKS_PER_MONTH); months.set(m, (months.get(m) ?? 0) + 1); assert.equal(d.cause, 'old age'); });
  while (s.state.animals.length && s.state.tick < 7 * 7200) { s.step(); if (s.state.tick % 20 === 0) { e.food = 40; e.dirt = 5; for (const a of s.state.animals) { a.sick = null; a.health = Math.max(a.health, 60); } } }
  assert.equal(s.state.animals.length, 0); assert.ok(Math.max(...months.values()) <= 4, `worst month ${Math.max(...months.values())}`); const l = [...months.keys()].sort((a, b) => a - b); assert.ok(l[l.length - 1] - l[0] >= 8, `all within ${l[l.length - 1] - l[0]} months`);
});
test('an aquarist takes stranded animals back to the water', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14); const e = yard(s, x + 1, y - 13, 9, 7, 'tank_glass'); herd(s, 'sea_otter', x + 5, y - 10, 2); build(s, 'filtration_plant', x - 4, y - 8); hire(s, 'aquarist');
  const a = s.state.animals[0]; run(s, 30); a.x = a.px = a.tx = x - 5.5; a.y = a.py = a.ty = y - 4.5; a.exhibit = 0; a.escaped = true; run(s, 300); assert.equal(a.exhibit, e.id);
});

test('an animal that gets hungry on a long detour can hurry without restarting its trip', () => {
  const s = field(), e = yard(s, 10, 10, 28, 20, 'rampart', 'savanna');
  const [a] = herd(s, 'wildebeest', 12.5, 12.5, 1);
  a.hunger = 42;
  e.food = 12;
  e.foodAt = 27 * s.state.world.w + 35;
  // Start with an ordinary walk while there is time to spare.
  a.plan = 'feed'; a.act = 'walk'; a.tx = 35.5; a.ty = 27.5; a.actUntil = 650;
  s.step();
  const movement = () => a.act;
  assert.equal(movement(), 'walk');
  const seat = [a.tx, a.ty], until = a.actUntil;
  let hurried = false, lowest = a.hunger;
  for (let i = 0; i < 500 && a.hunger < 50; i++) {
    s.step();
    lowest = Math.min(lowest,a.hunger);
    if (!hurried && a.plan === 'feed' && movement() === 'run') {
      assert.deepEqual([a.tx,a.ty],seat);
      assert.equal(a.actUntil,until);
      hurried = true;
    }
  }
  assert.ok(hurried, 'waiting for a new plan leaves a hungry animal walking the whole way');
  assert.ok(lowest > 10, 'should reach the feeding spot before an emergency');
  assert.ok(a.hunger > 50 && e.food < 12, 'the animal needs to reach and eat the meal');
});
