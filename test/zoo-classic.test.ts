// What a fan of the genre expects of the rules: faces that never lie, exhibits with stars and a purse, a zookeeper with something to say, prizes, shows,
// houses, guests who can be picked up, the right animals from the start, and today's words.
import test from 'node:test'; import assert from 'node:assert/strict';
import { land, box, rect, fence, ok, body, hash } from './core-util.ts';
import { hEdge } from '../src/core/grid.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH, type Animal, type Command, type PropId, type Sim, type SpeciesId } from '../src/core/types.ts';
import { AWARDS } from '../src/content/awards.ts';
import { BARRIERS, BUILDINGS, DIGS, PATHS, PROPS, RESEARCH, SANDBOX, SCENARIOS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { lowest, zookeeperSays, zookeeperTips } from '../src/sim/advice.ts';
import { holds } from '../src/sim/animal-escape.ts';
import { awardsLeft, hasAward, tested } from '../src/sim/awards.ts';
import { arrivalRate, calendar, demand, fairPrice } from '../src/sim/economy.ts';
import { modernName } from '../src/sim/exhibit-names.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { LENGTH, stageFor } from '../src/sim/shows.ts';
import { liking, suitability } from '../src/sim/suitability.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const buy = (s: Sim, species: SpeciesId, x: number, y: number, sex: 'm' | 'f' = 'f') => s.d.byId.animal(ok(s, { type: 'buyAnimal', species, sex, x, y }).created![0])!;
/** Every face shown while something is done. */
function faces(s: Sim, f: () => void): { animals: number[]; tone: number }[] { const out: { animals: number[]; tone: number }[] = [], off = s.on('reaction', e => out.push(e)); f(); off(); return out; }
const plant = (s: Sim, def: PropId, x: number, y: number, n = 1): Command => ({ type: 'prop', items: Array.from({ length: n }, (_, i) => ({ def, x: x + (i % 6) + 0.3, y: y + Math.floor(i / 6) + 0.3 })) });
/** Lions on savanna grass, in a 9 by 8 exhibit by a path to the gate. */
function pride(o: Parameters<typeof land>[0] = {}) {
  const s = land(o), { x, y } = s.state.entrance; s.apply({ type: 'bulldoze', tiles: box(s, x - 14, y - 18, 30, 17), what: 'props' });
  ok(s, { type: 'path', tiles: box(s, x, y - 17, 1, 17), path: 'concrete' }); fence(s, x + 1, y - 14, 9, 8, 'steel_mesh'); ok(s, { type: 'terrain', tiles: box(s, x + 1, y - 14, 9, 8), terrain: 'savanna' });
  const e = s.state.exhibits[0], lions = [buy(s, 'lion', x + 5, y - 10, 'm'), buy(s, 'lion', x + 6, y - 10)];
  return { s, e, lions, x: x + 1, y: y - 14 };
}

test('faces: right is green, wrong is red, too much is red, no matter is no face, and one drag is one event', () => {
  const { s, e, lions, x, y } = pride(), ids = lions.map(a => a.id).sort();
  const tree = faces(s, () => ok(s, plant(s, 'acacia', x, y))); assert.deepEqual(tree.map(f => f.tone), [1]); assert.deepEqual([...tree[0].animals].sort(), ids);
  assert.deepEqual(faces(s, () => ok(s, plant(s, 'spruce', x + 1, y, 4))).map(f => f.tone), [-1]);
  assert.deepEqual(faces(s, () => ok(s, { type: 'bulldoze', tiles: box(s, x + 1, y, 4, 1), what: 'props' })).map(f => f.tone), [1], 'and taking it away again is a relief');
  assert.deepEqual(faces(s, () => ok(s, { type: 'building', def: 'rock_den', x: x + 6, y: y + 5, rot: 0 })).map(f => f.tone), [1]);
  assert.deepEqual(faces(s, () => ok(s, { type: 'building', def: 'climbing_frame', x: x + 3, y: y + 5, rot: 0 })), [], 'monkey bars are nothing to a lion');
  assert.deepEqual(faces(s, () => ok(s, { type: 'terrain', tiles: box(s, x, y + 2, 3, 1), terrain: 'snow' })).map(f => f.tone), [-1]);
  assert.deepEqual(faces(s, () => assert.ok(s.undo().ok)).map(f => f.tone), [1], 'undo has a face as well');
  // Bush after bush: first they like it, then they have enough, then it is a jungle.
  const seen: number[] = [], told: number[] = [];
  for (let k = 0; k < 36; k++) { told.push(s.liking('lion', { prop: 'elephant_grass' }, e.id)); const at = [x + (k % 9) + 0.7, y + 1 + Math.floor(k / 9) + 0.7]; seen.push(faces(s, () => { s.apply({ type: 'prop', items: [{ def: 'elephant_grass', x: at[0], y: at[1] }] }); })[0]?.tone ?? 0); }
  assert.equal(seen[0], 1); assert.equal(seen[35], -1); assert.ok(seen.includes(0)); assert.deepEqual(seen, [...seen].sort((a, b) => b - a), seen.join()); assert.deepEqual(told, seen, 'the ghost promised what the faces showed');
});
test('there is always a face: a right plant pleases and a wrong one does not, even inside a fence full of wrong trees on the wrong ground', () => {
  const s = land(), x = 20, y = 20; s.apply({ type: 'bulldoze', tiles: box(s, x, y, 10, 10), what: 'props' }); fence(s, x, y, 10, 10, 'heavy_timber'); ok(s, { type: 'terrain', tiles: box(s, x, y, 10, 10), terrain: 'taiga' });
  buy(s, 'elephant', x + 5, y + 7); for (let r = 0; r < 4; r++) ok(s, plant(s, 'oak', x, y + r, 6)); const e = s.state.exhibits[0];
  assert.deepEqual([s.liking('elephant', { prop: 'acacia' }, e.id), s.liking('elephant', { prop: 'spruce' }, e.id), s.liking('elephant', { terrain: 'savanna' }, e.id)], [1, -1, 1]);
  assert.deepEqual(faces(s, () => ok(s, plant(s, 'acacia', x + 8, y + 7))).map(f => f.tone), [1]); assert.deepEqual(faces(s, () => ok(s, plant(s, 'spruce', x + 2, y + 8))).map(f => f.tone), [-1]);
});
test('faces never lie: over all kinds of changes, a face is the way the suitability went, and an empty exhibit has none', () => {
  const { s, e, lions, x, y } = pride(), z = buy(s, 'zebra', x + 2, y + 6), score = (a: Animal) => suitability(s, a).score;
  const tries: Command[] = [plant(s, 'acacia', x, y, 5), plant(s, 'oak', x + 6, y, 2), plant(s, 'boulder', x, y + 1, 3), plant(s, 'boulder', x, y + 2, 18), { type: 'terrain', tiles: box(s, x, y + 4, 3, 3), terrain: 'redearth' }, { type: 'terrain', tiles: box(s, x + 4, y + 7, 2, 1), terrain: 'fresh' },
    { type: 'building', def: 'salt_lick', x: x + 8, y: y + 7, rot: 0 }, { type: 'building', def: 'lean_to', x: x + 6, y: y + 3, rot: 0 }, { type: 'sculpt', tiles: box(s, x + 7, y, 2, 2), op: 'raise' }, { type: 'bulldoze', tiles: e.tiles, what: 'props' }];
  let shown = 0;
  for (const c of tries) {
    const all = [...lions, z], was = all.map(score), f = faces(s, () => ok(s, c)); assert.ok(f.length <= 2 && new Set(f.map(q => q.tone)).size === f.length, c.type);
    all.forEach((a, i) => { const d = score(a) - was[i], tone = f.find(q => q.animals.includes(a.id))?.tone ?? 0; if (tone) { shown++; assert.ok(tone > 0 ? d > 0 : d < 0, `${c.type}: ${a.species} ${d}`); } else assert.ok(Math.abs(d) < 0.03, `${c.type}: ${a.species} moved ${d} without a face`); if (tone) assert.ok(Math.abs(a.suitability - score(a)) < 1e-9); });
  }
  assert.ok(shown > 12, `${shown}`);
  const empty = land(); fence(empty, 20, 20, 6, 6); assert.deepEqual(faces(empty, () => ok(empty, plant(empty, 'oak', 21, 21))), []);
});
test('from the catalog: right plants, wrong plants, their own shelter and toys', () => {
  const s = land(), like = (id: SpeciesId, what: Parameters<Sim['liking']>[1]) => s.liking(id, what);
  assert.deepEqual([like('lion', { prop: 'acacia' }), like('lion', { prop: 'spruce' }), like('lion', { building: 'rock_den' }), like('lion', { building: 'nest_platform' }), like('lion', { building: 'scent_post' }), like('lion', { terrain: 'savanna' }), like('lion', { terrain: 'snow' }), like('lion', { barrier: 'moat' })], [1, -1, 1, 0, 1, 1, -1, 0]);
  assert.equal(like('giraffe', { building: 'heated_house' }), 1); assert.equal(liking(s, 'polar_bear', { terrain: 'snow' }), 1);
});
test('an exhibit has a plain name, the day it was closed, what it costs, what it earns, and stars', () => {
  const { s, e, x, y } = pride({ allResearch: false }); assert.equal(e.name, 'Lion Exhibit'); assert.equal(e.built, 0);
  assert.ok(Math.abs(e.spent! - (34 * BARRIERS.steel_mesh.cost + 72 * 3)) < 1e-6, `fence and ground: ${e.spent}`);
  const was = e.spent!; ok(s, plant(s, 'acacia', x, y, 3)); assert.equal(e.spent, was + 135); s.undo(); assert.equal(e.spent, was);
  ok(s, { type: 'prop', items: [{ def: 'oak', x: x - 5, y: y + 0.5 }] }); assert.equal(e.spent, was, 'a tree by the path is nobody\'s');
  ok(s, { type: 'building', def: 'rock_den', x: x + 6, y: y + 5, rot: 0 }); ok(s, plant(s, 'acacia', x, y, 5)); ok(s, { type: 'hire', role: 'keeper', x: x - 1, y: y + 9 }); run(s, TICKS_PER_MONTH + 40);
  assert.ok(e.spentLast! > was + 360 && e.spent! < 200, `${e.spentLast} last month, ${e.spent} this one`); run(s, 2 * TICKS_PER_MONTH);
  assert.ok(e.stars! >= 3 && e.stars! <= 5 && Number.isInteger(e.stars! * 2), `${e.stars} stars`); assert.ok(e.donationsLast > 0, 'the box is by their own fence'); assert.ok(e.spentLast! > 20 && e.spentLast! < 300, `animal food: ${e.spentLast}`);
  fence(s, x + 12, y, 5, 5); const f = s.state.exhibits[1]; assert.equal(f.name, 'Exhibit 2'); assert.equal(f.built, s.state.tick); run(s, 20); assert.equal(f.stars, 0);
  // Lions out, camels in: it is a camel exhibit now. One the player named stays as it is.
  for (const a of s.d.animalsIn(e.id)) ok(s, { type: 'moveAnimal', id: a.id, x: x + 14, y: y + 2 }); buy(s, 'camel', x + 2, y + 2); assert.equal(e.name, 'Camel Exhibit'); assert.equal(f.name, 'Lion Exhibit 2');
  assert.deepEqual(['Yard 3', 'Zebra yard', 'Gray wolf yard 2', 'Sea otter tank', 'Long Meadow', 'My yard', 'Tank 2'].map(modernName), ['Exhibit 3', 'Zebra Exhibit', 'Gray Wolf Exhibit 2', 'Sea Otter Tank', 'Long Meadow', 'My yard', 'Tank 2']);
});
test('the zookeeper says what would help most first, with amounts, in at most four plain sentences', () => {
  const s = land(), e = (() => { fence(s, 10, 10, 9, 8, 'steel_mesh'); return s.state.exhibits[0]; })(), says = () => zookeeperSays(s, { type: 'exhibit', id: e.id });
  assert.match(says()[0], /^This exhibit is empty\./);
  const a = body(s, 'lion', 14, 14); body(s, 'lion', 15, 14); a.hunger = 80; const first = says(); assert.equal(first.length, 4);
  assert.match(first[0], /^The lions would like about \d+ more tiles of savanna grass and about \d+ of red dirt, and less grass\.$/, first.join('\n')); assert.ok(first.some(t => /rock cave|umbrella acacias/.test(t)), first.join('\n'));
  const tips = zookeeperTips(s, { type: 'exhibit', id: e.id }); assert.deepEqual(tips.map(t => t.gain), tips.map(t => t.gain).sort((p, q) => q - p));
  // Do what it says and it stops saying it.
  ok(s, { type: 'terrain', tiles: e.tiles.slice(0, 56), terrain: 'savanna' }); ok(s, { type: 'terrain', tiles: e.tiles.slice(56, 68), terrain: 'redearth' }); ok(s, { type: 'terrain', tiles: e.tiles.slice(68), terrain: 'fresh' }); assert.ok(!says().some(t => /savanna grass|water/.test(t)), says().join('\n'));
  ok(s, { type: 'prop', items: Array.from({ length: 54 }, (_, i) => ({ def: 'acacia' as const, x: 10.5 + i % 9, y: 10.5 + Math.floor(i / 9) })) }); assert.match(says()[0], /^There are too many trees in here for lions\. Clear a few of them\.$/);
  a.sick = 'a head cold'; assert.match(zookeeperSays(s, { type: 'animal', id: a.id })[0], new RegExp(`^${a.name} has a head cold\\. Hire a veterinarian\\.$`)); a.sick = null;
  const cheetah = land(); fence(cheetah, 10, 10, 9, 8, 'steel_mesh'); const c = body(cheetah, 'cheetah', 14, 14); ok(cheetah, { type: 'prop', items: Array.from({ length: 54 }, (_, i) => ({ def: 'acacia' as const, x: 10.5 + i % 9, y: 10.5 + Math.floor(i / 9) })) }); assert.ok(zookeeperSays(cheetah, { type: 'animal', id: c.id }).includes('There are too many trees in here for a cheetah. Clear a few of them.'));
  for (const id of SPECIES_IDS) { const t = land(), wet = SPECIES[id].water === 'aquatic'; fence(t, 10, 10, 6, 6, wet ? 'tank_glass' : 'chain_link'); body(t, id, 12.5, 12.5); for (const line of zookeeperSays(t, { type: 'exhibit', id: t.state.exhibits[0].id })) assert.ok(/^[A-Z].*[.!]$/.test(line) && line.length < 150 && !/undefined|NaN|\u2014|\byard\b|\ba [aeio]|\b1 /.test(line), `${id}: ${line}`); }
});
test('the zookeeper promises no help that is not coming: nobody hired, nobody assigned, or who it is and what they are doing', () => {
  const { s, e, lions, x, y } = pride(), [a] = lions, says = () => zookeeperSays(s, { type: 'animal', id: a.id }), tip = (key: string, ref: { type: 'animal' | 'exhibit'; id: number } = { type: 'exhibit', id: e.id }) => zookeeperTips(s, ref).find(q => q.key === key)!;
  fence(s, x + 12, y, 5, 5); const other = s.state.exhibits[1], hire = (role: 'vet' | 'keeper') => s.d.byId.staff(ok(s, { type: 'hire', role, x: x - 1, y: y + 9 }).created![0])!;
  // Sick. The one vet is kept to another exhibit, so nobody is on the way and nobody says so.
  a.sick = 'a head cold'; assert.equal(says()[0], `${a.name} has a head cold. Hire a veterinarian.`); assert.deepEqual([tip('health').cure, tip('health').role], ['hire', 'vet']);
  const vet = hire('vet'); ok(s, { type: 'assign', staff: vet.id, exhibits: [other.id] });
  assert.equal(says()[0], `${a.name} has a head cold. No veterinarian looks after ${e.name}. Assign one to it.`); assert.equal(tip('health').cure, 'assign');
  ok(s, { type: 'assign', staff: vet.id, exhibits: [] }); assert.equal(says()[0], `${a.name} has a head cold. ${vet.name} will come soon.`); assert.equal(tip('health').cure, undefined);
  let t = 0; while (vet.task.type !== 'heal' && t++ < 60) s.step(); a.sick = 'a head cold'; assert.equal(says()[0], `${a.name} has a head cold. ${vet.name} is on the way.`); a.sick = null;
  // Hungry and dirty. A zookeeper who works elsewhere is no help, and one who is busy is named.
  for (const l of lions) l.hunger = 20; e.food = 0; e.dirt = 80;
  assert.equal(tip('food').text, 'The lions are hungry. Hire a zookeeper to feed them.'); assert.equal(tip('dirt').text, 'The exhibit needs cleaning. Hire a zookeeper.'); assert.equal(tip('food').cure, 'hire'); assert.equal(tip('food', { type: 'animal', id: a.id }).text, `${a.name} is hungry. Hire a zookeeper to feed him.`);
  const k = hire('keeper'); ok(s, { type: 'assign', staff: k.id, exhibits: [other.id] });
  assert.equal(tip('food').text, `The lions are hungry. No zookeeper looks after ${e.name}. Assign one to it.`); assert.equal(tip('dirt').text, `The exhibit needs cleaning. No zookeeper looks after ${e.name}. Assign one to it.`); assert.deepEqual([tip('food').cure, tip('dirt').cure], ['assign', 'assign']);
  ok(s, { type: 'assign', staff: k.id, exhibits: [] }); t = 0; while (k.task.type !== 'feed' && t++ < 60) s.step(); for (const l of lions) l.hunger = 20;
  assert.equal(tip('food').text, `The lions are hungry. ${k.name} is on the way with food.`); assert.equal(tip('dirt').text, `The exhibit needs cleaning. ${k.name} is busy with other work. Hire another zookeeper to help.`); assert.deepEqual([tip('food').cure, tip('dirt').cure, tip('dirt').role], [undefined, 'hire', 'keeper']);
  t = 0; while (e.food < 2 && t++ < 400) s.step(); for (const l of lions) l.hunger = 20; assert.equal(tip('food').text, `The lions are hungry. There is food in ${e.name} now.`);
  // Out. Somebody comes for him, by name, and nobody is promised when there is nobody.
  a.exhibit = 0; a.escaped = true; assert.match(says()[0], new RegExp(`^${a.name} is out! ${vet.name} (will come for him soon|is on the way|is busy and will come after that)\\.$`)); ok(s, { type: 'fire', id: vet.id }); assert.equal(says()[0], `${a.name} is out! Hire a veterinarian, quick!`);
});
test('an empty exhibit is only recommended to animals its fence would hold, and a low need is named in place of a guess', () => {
  const s = land(); fence(s, 10, 10, 10, 10, 'split_rail'); ok(s, { type: 'terrain', tiles: box(s, 10, 10, 10, 10), terrain: 'savanna' });
  const e = s.state.exhibits[0], tips = zookeeperTips(s, { type: 'exhibit', id: e.id }), home = tips.find(q => q.fits); assert.match(tips[0].text, /^This exhibit is empty\./);
  assert.ok(home && home.fits!.length > 0 && home.fits!.length <= 3, tips.map(q => q.text).join('\n')); for (const id of home.fits!) assert.ok(holds(s, e.id, id).ok, id); assert.doesNotMatch(home.text, /cheetahs|giraffes|lions/);
  // Behind glass that only a fish could love, on savanna: nobody would stay in, and it says that.
  const weak = land(); fence(weak, 10, 10, 10, 10, 'split_rail'); ok(weak, { type: 'terrain', tiles: box(weak, 10, 10, 10, 10), terrain: 'snow' }); const cold = zookeeperTips(weak, { type: 'exhibit', id: weak.state.exhibits[0].id });
  assert.ok(cold.every(q => !q.fits || q.fits.every(id => holds(weak, weak.state.exhibits[0].id, id).ok))); if (!cold.some(q => q.fits)) assert.ok(cold.length === 1 || /^The fence would not hold any animal that likes this ground\./.test(cold[1].text), cold.map(q => q.text).join('\n'));
  assert.equal(lowest([body(s, 'lion', 30, 30, { energy: 20, stimulation: 30 })]), 'tired'); assert.equal(lowest([body(s, 'lion', 30, 30)]), ''); assert.equal(lowest([body(s, 'lion', 30, 30, { stimulation: 12, health: 40 })]), 'bored');
});
test('lions next to zebras: both hear of it, and it halves the zebras\' opinion of the place', () => {
  const { s, x, y } = pride(), z = body(s, 'zebra', x + 2, y + 2), says = zookeeperSays(s, { type: 'animal', id: z.id }); assert.match(says[0], /terrified. Lions hunt zebras! Move the lions out today/); assert.ok(suitability(s, z).score < 45);
  assert.match(s.preview({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: x + 3, y: y + 3 }).reason!, /^Careful! Lions hunt zebras\.$/);
});

test('awards: each has a test, a name and a prize, is won once, comes one at a time and survives a save', () => {
  assert.ok(AWARDS.length >= 16 && AWARDS.length <= 36); assert.equal(new Set(AWARDS.map(a => a.id)).size, AWARDS.length); for (const a of AWARDS) { assert.ok(tested(a.id), a.id); assert.ok(a.cash >= 20 && a.cash <= 1000 && /^[A-Z].*\.$/.test(a.text), a.id); }
  const { s, lions } = pride({ allResearch: false }), won: string[] = []; s.on('award', e => won.push(e.id)); s.state.counters.guestsTotal = 100; s.state.counters.births = 1; const money = s.state.money;
  run(s, TICKS_PER_DAY); assert.deepEqual(won, ['opening']); assert.ok(s.state.money > money); assert.ok(s.state.messages.some(m => /^Your zoo won an award: Grand Opening!/.test(m.text)));
  run(s, 4 * TICKS_PER_DAY); assert.deepEqual(won, ['opening', 'first_baby']); run(s, 10 * TICKS_PER_DAY); assert.equal(won.length, 2); assert.ok(lions.length);
  const t = loadSim(saveSim(s)); assert.ok(hasAward(t.state, 'first_baby')); assert.equal(awardsLeft(t.state).length, AWARDS.length - 2); run(t, 100); assert.equal(t.state.awards!.length, 2);
  // A scenario hands them out too.
  const g = createSim({ scenario: SCENARIOS[0], zooName: 'T' }); g.state.counters.guestsTotal = 500; run(g, 30); assert.ok(hasAward(g.state, 'opening'));
});

test('nobody wins a prize for the animals a scenario opens with, and the stars at the start tell the truth', () => {
  const s = createSim({ scenario: SCENARIOS.find(x => x.id === 'tar_and_ice')!, zooName: 'T' }); run(s, 200); assert.ok(!hasAward(s.state, 'dinosaur')); const ex = s.d.byId.exhibit(s.state.animals[0].exhibit)!;
  const a = spawnAnimal(s, 'mammoth', 'f', ex.tiles[20] % s.state.world.w + 0.5, Math.floor(ex.tiles[20] / s.state.world.w) + 0.5); a.exhibit = ex.id; a.escaped = false; run(s, 100); assert.ok(hasAward(s.state, 'dinosaur'));
  const pit = createSim({ scenario: SCENARIOS.find(x => x.id === 'the_pit')!, zooName: 'T' }), stars = () => pit.state.exhibits.map(e => e.stars), first = stars(); run(pit, TICKS_PER_DAY); assert.deepEqual(first, stars()); assert.ok(first[0]! <= 3, `${first}`);
});

/** A tank of dolphins by a stadium, on a path to the gate. */
function seaside() {
  const s = land({ size: [56, 56] }), { x, y } = s.state.entrance; s.apply({ type: 'bulldoze', tiles: box(s, x - 16, y - 32, 34, 31), what: 'props' }); s.apply({ type: 'sculpt', tiles: box(s, x - 16, y - 32, 34, 31), op: 'level' });
  ok(s, { type: 'path', tiles: box(s, x, y - 26, 1, 26), path: 'concrete' }); ok(s, { type: 'path', tiles: box(s, x - 12, y - 16, 26, 1), path: 'concrete' }); fence(s, x + 2, y - 28, 11, 11, 'tank_glass'); ok(s, { type: 'terrain', tiles: s.state.exhibits[0].tiles, terrain: 'sand' });
  ok(s, { type: 'building', def: 'filtration_plant', x: x + 14, y: y - 28, rot: 0 }); const pod = [0, 1, 2, 3].map(i => buy(s, 'dolphin', x + 6 + i % 2, y - 23 + (i >> 1), i ? 'f' : 'm')); ok(s, { type: 'hire', role: 'aquarist', x, y: y - 3 });
  const b = s.d.byId.building(ok(s, { type: 'building', def: 'show_stadium', x: x + 2, y: y - 15, rot: 2 }).created![0])!;
  return { s, b, pod, x, y };
}
test('shows: dolphins leap out of the water in time, guests buy tickets and leave happier, and it draws a crowd', () => {
  const { s, b, pod } = seaside(), before = demand(s).show; assert.ok(stageFor(s, b)); let top = 0, ticks = 0; const acts = new Set<number>(), ill = new Set<number>();
  run(s, 3 * TICKS_PER_MONTH, () => { for (const a of pod) if (a.sick) ill.add(a.id); for (const a of pod) if (a.act === 'show') { ticks++; acts.add(a.id); top = Math.max(top, a.z); assert.ok(s.d.exhibitAt[Math.floor(a.y) * s.state.world.w + Math.floor(a.x)] === a.exhibit, 'they stay in the tank'); } });
  assert.ok(s.state.shows! >= 5, `${s.state.shows} shows`); assert.ok(top > 2.9, `highest leap ${top}`); assert.ok(acts.size >= 2 && ticks > LENGTH * 5); assert.ok(b.used > 60, `${b.used} seats`); assert.ok((s.state.history.at(-1)!.ledger.rides ?? 0) > 10);
  assert.ok(pod.every(a => a.health > 90 || ill.has(a.id)), 'nobody is worn out by it'); assert.ok(Object.values(s.state.opinions!).some(o => o.text === 'The show was amazing' && o.tone === 1));
  ok(s, { type: 'setOpen', building: b.id, open: false }); const shut = demand(s).show; ok(s, { type: 'setOpen', building: b.id, open: true }); assert.ok(demand(s).show > shut * 1.1, `${before} ${shut}`);
  const t = loadSim(saveSim(s)); run(s, 400); run(t, 400); assert.equal(saveSim(t), saveSim(s));
});
test('seal performers follow the bend in an L-shaped tank to the show ring', () => {
  const s = land({ size: [56, 56] }), { x, y } = s.state.entrance;
  const tiles = box(s, x - 16, y - 34, 21, 32);
  s.apply({ type: 'bulldoze', tiles, what: 'props' });
  s.apply({ type: 'sculpt', tiles, op: 'level' });
  const edges = new Set(rect(s, x - 14, y - 24, 14, 7));
  for (const edge of rect(s, x - 5, y - 32, 5, 8)) if (!edges.delete(edge)) edges.add(edge);
  ok(s, { type: 'barrier', edges: [...edges], barrier: 'tank_glass' });
  const e = s.state.exhibits[0];
  ok(s, { type: 'path', tiles: box(s, x, y - 16, 1, 16), path: 'concrete' });
  ok(s, { type: 'path', tiles: box(s, x - 14, y - 16, 14, 1), path: 'concrete' });
  const a = buy(s, 'harbor_seal', x - 2, y - 31);
  const b = s.d.byId.building(ok(s, { type: 'building', def: 'show_stadium', x: x - 14, y: y - 15, rot: 2 }).created![0])!;
  b.show = { next: 1, until: 1 + LENGTH, tank: e.id, performers: [a.id] };
  a.act = 'show'; a.plan = 'show'; a.actUntil = b.show.until;
  run(s, LENGTH, () => {
    assert.equal(s.d.exhibitAt[Math.floor(a.y) * s.state.world.w + Math.floor(a.x)], e.id);
    assert.equal(a.escaped, false);
  });
  assert.ok(a.x < x - 8, 'reached the seats');
});

test('tired or unhappy animals skip the show, and the player is told why, once', () => {
  const { s, b, pod } = seaside(); run(s, 900, () => { for (const a of pod) a.energy = 10; }); assert.equal(s.state.shows ?? 0, 0); assert.equal(b.used, 0); const told = s.state.messages.filter(m => /^No show today\. The dolphins are tired\.$/.test(m.text)); assert.equal(told.length, 1);
  run(s, 600, () => { for (const a of pod) a.energy = 90; }); assert.ok(s.state.shows! >= 1);
});
test('a walk-in house sells tickets and counts as something to see, without an exhibit', () => {
  const s = land(), { x, y } = s.state.entrance; s.apply({ type: 'bulldoze', tiles: box(s, x - 8, y - 14, 18, 13), what: 'props' }); ok(s, { type: 'path', tiles: box(s, x, y - 13, 1, 13), path: 'concrete' }); const none = arrivalRate(s);
  const id = ok(s, { type: 'building', def: 'reptile_house', x: x + 1, y: y - 9, rot: 1 }).created![0], b = s.d.byId.building(id)!; assert.ok(arrivalRate(s) >= none); run(s, 2 * TICKS_PER_MONTH); assert.ok(b.used > 30, `${b.used} went in`); assert.ok(b.incomeLast > 5);
  const p = pride(); run(p.s, 40); const without = demand(p.s).show; ok(p.s, { type: 'building', def: 'reptile_house', x: p.x - 4, y: p.y + 2, rot: 3 }); assert.ok(demand(p.s).show > without * 1.1);
});

test('guests can be picked up and put down: on a path they walk on, among lions they run, lose a hat and want their money back', () => {
  const { s, e, lions, x, y } = pride(); run(s, 400); const party = () => { let g = s.state.guests.find(q => q.state === 'view' || q.state === 'walk' || q.state === 'wander'); for (let i = 0; !g && i < 50; i++) { spawnGroup(s); run(s, 20); g = s.state.guests.find(q => q.state === 'view' || q.state === 'walk' || q.state === 'wander'); } return g!; };
  const g = party(), at = ok(s, { type: 'moveGuest', id: g.id, x: x - 0.5, y: y - 1.5 }); assert.equal(at.reason, undefined); assert.ok(Math.abs(g.x - (x - 0.5)) < 1e-9); run(s, 30); assert.notEqual(g.state, 'flee');
  assert.equal(s.apply({ type: 'moveGuest', id: 99999, x: 20, y: 20 }).ok, false); assert.equal(s.apply({ type: 'moveGuest', id: g.id, x: -4, y: 3 }).ok, false);
  const h = party(), was = h.mood, cmd: Command = { type: 'moveGuest', id: h.id, x: x + 7.5, y: y + 6.5 }; assert.match(s.preview(cmd).reason!, /^Careful! There are lions in there\.$/); for (const a of lions) { a.hunger = 90; a.composure = 90; }
  ok(s, cmd); let chased = 0; run(s, 260, () => { if (h.visit?.yard && lions.some(a => a.plan === 'chase')) chased++; }); assert.ok(chased > 0, 'the lions take an interest'); assert.equal(h.visit?.yard, undefined);
  assert.equal(s.d.exhibitAt[Math.floor(h.y) * s.state.world.w + Math.floor(h.x)], 0, 'they are out again'); assert.ok(h.mood < was - 20 && h.mood < 30, `${was} to ${h.mood}`); assert.ok(h.state === 'leave' || !s.state.guests.includes(h));
  const news = s.state.messages.filter(m => /had a close call with the lions!/.test(m.text)); assert.equal(news.length, 1); assert.match(news[0].text, /Nobody is hurt/); assert.ok(!s.state.messages.some(m => /blood|eaten|killed|died/i.test(m.text))); assert.ok(lions.every(a => a.exhibit === e.id));
  // Mid-chase saves are saves like any other.
  const k = party(); ok(s, { type: 'moveGuest', id: k.id, x: x + 4.5, y: y + 4.5 }); run(s, 5); const t = loadSim(saveSim(s)); run(s, 300); run(t, 300); assert.equal(hash(t), hash(s));
});
test('among camels nobody is in danger, and in a tank they get wet', () => {
  const { s, x, y } = seaside(); fence(s, x - 9, y - 26, 7, 7, 'chain_link'); body(s, 'camel', x - 6, y - 23); run(s, 400); const some = () => s.state.guests.filter(q => ['walk', 'view', 'wander'].includes(q.state)).at(-1)!, g = some(); g.mood = 70;
  ok(s, { type: 'moveGuest', id: g.id, x: x - 5.5, y: y - 22.5 }); run(s, 200); assert.equal(g.visit?.yard, undefined); assert.ok(g.mood > 35, `${g.mood}`); assert.ok(!s.state.messages.some(m => /close call/.test(m.text)));
  const h = some(); ok(s, { type: 'moveGuest', id: h.id, x: x + 6, y: y - 23 }); assert.match(h.thought, /soaked|swam|My phone/); assert.equal(s.d.exhibitAt[Math.floor(h.y) * s.state.world.w + Math.floor(h.x)], 0);
});

test('the famous animals are there from the first day, the others are a short way off, and nothing is out of reach', () => {
  const s = createSim({ scenario: SANDBOX, zooName: 'T' });
  for (const id of ['lion', 'zebra', 'giraffe', 'brown_bear', 'camel', 'gray_wolf', 'flamingo', 'kangaroo', 'ostrich', 'bison', 'gazelle', 'wildebeest'] as const) {
    const sp = SPECIES[id]; assert.ok(s.canBuy(id).ok, id); assert.ok(Object.values(BARRIERS).some(b => !b.research && !b.tank && b.view > 0.5 && sp.jump <= b.height && sp.force * 1.1 <= b.strength && !(sp.climbs && b.climbable)), `${id}: a fence to see it through`);
    if (sp.shelter.length) assert.ok(Object.values(BUILDINGS).some(b => b.shelter && !b.research && sp.shelter.includes(b.shelter)), `${id}: somewhere to sleep`); if (!sp.coldHardy) assert.ok(!BUILDINGS.heated_house.research, `${id}: a warm house`);
  }
  const node = new Map(RESEARCH.map(r => [r.id, r]));
  for (const id of ['elephant', 'tiger', 'hippo', 'gorilla'] as const) assert.ok(node.get(SPECIES[id].research!)!.tier <= 2, id);
  for (const id of ['warthog', 'capybara', 'peafowl'] as const) assert.ok(SPECIES[id].research, id);
  const done = new Set<string>(); for (let go = true; go;) { go = false; for (const r of RESEARCH) if (!done.has(r.id) && r.needs.every(n => done.has(n))) { done.add(r.id); go = true; } } assert.equal(done.size, RESEARCH.length);
  for (const r of RESEARCH) for (const n of r.needs) assert.ok(node.get(n)!.tier <= r.tier, `${r.id} waits for ${n}`);
  for (const d of [...Object.values(SPECIES), ...Object.values(BUILDINGS), ...Object.values(BARRIERS), ...Object.values(PROPS), ...Object.values(PATHS), ...DIGS]) if (d.research) assert.ok(done.has(d.research), `${d.id} needs ${d.research}`);
  for (const sp of Object.values(SPECIES)) if (sp.group === 'prehistoric') assert.ok(DIGS.some(d => (d.yields[sp.id] ?? 0) > 0), `${sp.id} has a dig`);
});
test('every game starts in Year 1', () => {
  for (const sc of [...SCENARIOS, SANDBOX]) assert.equal(calendar(createSim({ scenario: sc, zooName: 'T' })).year, 1, sc.id);
  const s = land(); s.state.startYear = 1966; const t = loadSim(saveSim(s)); assert.equal(calendar(t).year, 5); assert.equal(t.state.startYear, 5);
});
test('nothing the zoo says is out of date: a busy year of news in today\'s words', () => {
  const { s, x, y } = seaside(); fence(s, x - 11, y - 28, 9, 9, 'split_rail'); for (let i = 0; i < 4; i++) body(s, i ? 'zebra' : 'lion', x - 8 + i, y - 24); ok(s, { type: 'setResearchBudget', level: 3 }); s.state.research.done = []; ok(s, { type: 'research', node: 'giants' });
  const said: string[] = [], old = /\b(yards?|walks|visitors?|postings?|composure|menagerie|farm|barn|hay|19\d\d|keeper|aquarist|groundskeeper|educator|vet|the board)\b/; s.on('message', m => said.push(m.text)); s.on('thought', t => said.push(t.text));
  run(s, 14 * TICKS_PER_MONTH, () => { if (s.state.tick % 1500 === 0) { s.state.world.barrierCond[hEdge(s.state.world, x - 8, y - 28)] = 0; for (const a of s.state.animals.slice(0, 2)) a.happiness = 20; } });
  assert.ok(said.length > 300, `${said.length}`); for (const t of said) if (!/^A letter from|percent more|: /.test(t)) assert.ok(!old.test(t) && !/\u2014|undefined|NaN/.test(t), t);
  assert.ok(fairPrice(s) > 0 && rect(s, 1, 1, 2, 2).length === 8);
});
