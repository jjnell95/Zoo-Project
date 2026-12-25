// Gerenuk, Pallas's cat, crested porcupine and Japanese macaque, each at the thing it is known for, and the hot spring.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { BUILDINGS, LANDLIFE_IDS, PROPS, SPECIES } from '../src/content/index.ts';
import { biteAt, crownOf } from '../src/core/browse.ts';
import { drawnSize } from '../src/core/bodies.ts';
import { SPRING, springDip, springSeats } from '../src/core/springs.ts';
import { TICKS_PER_MONTH, type Animal, type Rot, type SpeciesId } from '../src/core/types.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { habitWord, springUnder } from '../src/sim/animal-habits.ts';
import { leavesFor } from '../src/sim/animal-browse.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { calmAdvice } from '../src/sim/exposure.ts';
import { loadSim } from '../src/sim/sim.ts';
import { writeState } from '../src/sim/save.ts';
import { likedToys, plants, suitability } from '../src/sim/suitability.ts';
import { build, field, must, yard } from './fixture-people.ts';
import { Springs } from '../src/render/view-springs.ts';
import { Shade } from '../src/render/view-shade.ts';
import { Bench } from './fixture-animals.ts';

const calm = (b: Bench) => { for (const e of b.state.exhibits) { e.food = 20; e.dirt = 0; } for (const a of b.state.animals) { a.composure = 90; a.hunger = 90; a.energy = Math.max(a.energy, 60); a.sick = null; a.pregnant = 0; } };
const cue = (o: Partial<Cue> = {}): Cue => ({ act: 'idle', t: 5, dt: 1e6, seed: 0.4, style: 0.2, phase: 0, speed: 0, mv: 0, run: 0, reach: 1, turn: 0, climb: 0, air: 0, dry: 0, over: 0, leaps: 0, spin: 0, look: 0, grown: 1, male: true, slope: 0, bank: 0, droop: 0, p: newPose(), ...o });

test('a gerenuk stands up to leaves that other antelopes cannot reach', () => {
  const at = (id: SpeciesId, d: 'acacia' | 'quiver_tree') => biteAt(id, 1, crownOf(PROPS[d])!, 1);
  for (const d of ['acacia', 'quiver_tree'] as const) { assert.ok(at('gerenuk', d) > 1, d); assert.equal(at('kudu', d), 0, d); }
  const r = rigOf('gerenuk', true, false), k = drawnSize(SPECIES.gerenuk.size) / r.spec.len, high = r.aim(at('gerenuk', 'acacia') / k), low = r.aim(0.5 / k);
  assert.ok(high.rear > 1.1, 'bolt upright for an acacia'); assert.equal(low.rear, 0, 'and on four feet at a bush');
  const b = new Bench(40, 40, 5); b.yard(6, 6, 14, 14, 'rampart', 'savanna'); for (const [x, y] of [[10, 10], [15, 11], [12, 15]] as const) b.prop('acacia', x + 0.5, y + 0.5); b.prop('papyrus', 13.5, 8.5); b.rebuild();
  const a = spawnAnimal(b, 'gerenuk', 'm', 9, 13, { ageYears: 5 }); let up = 0, eating = 0;
  b.run(6000, () => { calm(b); const m = leavesFor(b, a); if (!m) return; eating++; if (m.z > 1) up++; });
  assert.ok(eating > 600, `${eating} ticks at the leaves`); assert.ok(up > eating * 0.6, `${up} of ${eating} on its hind legs`);
});

/** A troop with a spring, from the given month. */
function bathers(month: number, id: SpeciesId = 'japanese_macaque', n = 6) {
  const b = new Bench(40, 40, 9, month), ex = b.yard(8, 8, 12, 11, 'rampart', 'woodland'), spring = b.building('hot_spring', 13, 12); b.rebuild();
  for (let i = 0; i < n; i++) spawnAnimal(b, id, i % 2 ? 'f' : 'm', 10 + i, 10, { ageYears: 6 }); return { b, ex, spring };
}
test('a troop soaks in the cold, each in a place of its own, and hardly bothers in summer', () => {
  const share = (month: number) => {
    const { b, spring } = bathers(month); let wet = 0, all = 0, most = 0;
    b.run(TICKS_PER_MONTH * 2, () => {
      calm(b); const inside = b.state.animals.filter(a => a.act === 'enrich' && springUnder(b, a)); wet += inside.length; all += b.state.animals.length; most = Math.max(most, inside.length);
      for (const a of inside) { assert.ok(springDip(a.x - spring.x - 1, a.y - spring.y - 1) > -0.061); if (a.actUntil - b.state.tick < 60) for (const q of inside) if (q !== a && q.actUntil - b.state.tick < 60) assert.ok(Math.hypot(q.x - a.x, q.y - a.y) > 0.25, 'two in one seat'); }
    }); return { wet: wet / all, most };
  };
  const winter = share(0), summer = share(6); assert.ok(winter.wet > 0.35 && winter.most >= 4, `${winter.wet.toFixed(2)} of the time, ${winter.most} at once`); assert.ok(summer.wet < winter.wet * 0.5, `${summer.wet.toFixed(2)} in summer`);
});
test("nobody tells the player to plant trees for a Pallas's cat, which wants stones", () => {
  const s = field(), { x, y } = s.state.entrance; yard(s, x + 2, y - 14, 10, 9, 'moat', 'scree'); const a = spawnAnimal(s, 'pallas_cat', 'm', x + 6, y - 11), b = spawnAnimal(s, 'okapi', 'm', x + 7, y - 11); a.composure = b.composure = 30;
  assert.match(calmAdvice(s, a), /shelter to hide in/); assert.doesNotMatch(calmAdvice(s, a), /plants|trees/); assert.match(calmAdvice(s, b), /thick plants/);
  build(s, 'rock_den', x + 4, y - 9); assert.match(calmAdvice(s, a), /A bamboo fence or a hedge between/);
});
test('macaques without a hot spring ask for one first', () => {
  const s = field(), { x, y } = s.state.entrance, ex = yard(s, x + 2, y - 14, 10, 9, 'moat', 'woodland'), says = () => suitability(s, s.state.animals[0]).parts.find(p => p.key === 'enrichment')!.advice;
  for (let i = 0; i < 4; i++) spawnAnimal(s, 'japanese_macaque', i ? 'f' : 'm', x + 5 + i, y - 11, { ageYears: 6 }); assert.match(says(), /Try a hot spring/); build(s, 'hot_spring', x + 8, y - 9); assert.doesNotMatch(says(), /hot spring/); assert.ok(ex);
});
test('nobody else walks through a hot spring, and capybaras are welcome', () => {
  const { b } = bathers(0, 'wild_horse', 4); b.run(3000, () => { calm(b); for (const a of b.state.animals) assert.ok(!springUnder(b, a), `a horse in the bath at ${b.state.tick}`); });
  const c = bathers(0, 'capybara', 3).b; let soaked = 0; c.run(3000, () => { calm(c); soaked += c.state.animals.filter(a => habitWord(c, a) === 'Soaking in the hot spring').length; }); assert.ok(soaked > 100);
  assert.ok(likedToys('japanese_macaque').includes('hot_spring') && !likedToys('zebra').includes('hot_spring'));
});
test('the seats keep clear of the spout whichever way the spring is turned', () => {
  for (const rot of [0, 1, 2, 3]) {
    const c = Math.cos(-rot * Math.PI / 2), n = Math.sin(-rot * Math.PI / 2), x = -0.31 * c - 0.38 * n, y = 0.31 * n - 0.38 * c;      // the mouth of the spout in the model, turned as the building is
    for (const [u, v] of springSeats(rot)) { assert.ok(Math.hypot(u - x, v - y) > 0.27, `turned ${rot}: a seat under the spout`); assert.equal(springDip(u, v), SPRING.deep, 'deep enough to sit in'); }
  }
});
test('a hot spring goes inside an exhibit, and undo takes it out again', () => {
  const s = field(), { x, y } = s.state.entrance; yard(s, x + 2, y - 14, 10, 9, 'moat', 'woodland');
  const cmd = (px: number, rot: Rot = 0) => ({ type: 'building', def: 'hot_spring', x: px, y: y - 11, rot }) as const;
  const was = writeState(s.state), p = s.preview(cmd(x + 5, 1)), o = s.apply(cmd(x + 5, 1)); assert.ok(p.ok && o.ok); assert.equal(p.cost, o.cost);
  assert.ok(s.undo().ok); assert.deepEqual(JSON.parse(JSON.stringify(writeState(s.state))).buildings, JSON.parse(JSON.stringify(was)).buildings);
  must(s, { type: 'habitat', species: 'japanese_macaque', x: x + 4, y: y - 40, style: 'natural', variation: 2 }); assert.ok(s.state.buildings.some(b => b.def === 'hot_spring'), 'a planned home for macaques comes with one');
  assert.equal(BUILDINGS.hot_spring.research, SPECIES.japanese_macaque.research);
});
test('a game saved in the middle of a soak goes on the same', () => {
  const s = field({ startMonth: 0 } as object), { x, y } = s.state.entrance; s.state.startMonth = 0; yard(s, x + 2, y - 16, 11, 10, 'moat', 'woodland'); build(s, 'hot_spring', x + 6, y - 12);
  for (let i = 0; i < 4; i++) spawnAnimal(s, 'japanese_macaque', i % 2 ? 'f' : 'm', x + 4 + i, y - 14, { ageYears: 6 });
  for (let i = 0; i < 900 || (i < 4000 && !s.state.animals.some(a => a.act === 'enrich')); i++) s.step();
  const t = loadSim(JSON.parse(JSON.stringify(writeState(s.state)))); for (let i = 0; i < 400; i++) { s.step(); t.step(); }
  assert.deepEqual(t.state.animals.map(a => [a.act, a.plan, a.x, a.y]), s.state.animals.map(a => [a.act, a.plan, a.x, a.y]));
});

test('a Pallas\'s cat keeps a stone between itself and the guests, and turns to watch them', () => {
  const b = new Bench(40, 40, 3); b.yard(8, 8, 10, 10, 'rampart', 'scree'); b.prop('boulder', 12.5, 12.5); b.prop('boulder', 14.5, 11.5); b.rebuild(); b.group(12, 20);
  const a = spawnAnimal(b, 'pallas_cat', 'f', 10, 10, { ageYears: 3 }); let watching = 0, behind = 0, facing = 0;
  b.run(6000, () => { calm(b); if (a.plan !== 'peer' || a.act !== 'sit') return; watching++; const g = b.state.guests[0], rock = Math.min(...b.state.props.map(p => Math.hypot(p.x - a.x, p.y - a.y))); if (rock < 1.1 && Math.hypot(g.x - a.x, g.y - a.y) > Math.min(...b.state.props.map(p => Math.hypot(p.x - g.x, p.y - g.y)))) behind++; if (Math.cos(a.heading - Math.atan2(g.y - a.y, g.x - a.x)) > 0.8) facing++; });
  assert.ok(watching > 400, `${watching} ticks`); assert.ok(behind > watching * 0.9, `${behind} of ${watching} behind a stone`); assert.ok(facing > watching * 0.6, `${facing} of ${watching} facing them`);
});

test('a porcupine turns its back on whoever comes too close, and up go the quills', () => {
  const warnings = (guest: boolean, neighbor: boolean) => {
    const b = new Bench(40, 40, 4); b.yard(10, 10, 4, 4, 'chain_link', 'savanna'); const a = spawnAnimal(b, 'crested_porcupine', 'm', 12, 12, { ageYears: 4 }); if (neighbor) spawnAnimal(b, 'meerkat', 'f', 11, 11, { ageYears: 3 }); if (guest) b.group(12, 14.6, 5);
    let n = 0, away = 0, was = ''; b.run(4000, () => { calm(b); a.exposure = guest ? 60 : 0; if (a.act === 'roar' && a.actUntil - b.state.tick < 8 && was !== 'done') { n++; was = 'done'; const g = guest ? b.state.guests[0] : b.state.animals[1]; if (g && Math.cos(a.heading - Math.atan2(g.y - a.y, g.x - a.x)) < 0) away++; } else if (a.act !== 'roar') was = ''; }); return { n, away };
  };
  const quiet = warnings(false, false), pressed = warnings(true, false), near = warnings(false, true);
  assert.ok(pressed.n >= quiet.n + 4 && near.n >= quiet.n + 2, `${quiet.n} alone, ${pressed.n} with guests, ${near.n} with a neighbor`); assert.ok(pressed.away > pressed.n * 0.6, `${pressed.away} of ${pressed.n} with its back turned`);
  const r = rigOf('crested_porcupine', true, false), pitch = (act: Cue['act']) => { const c = cue({ act, t: 6 }); settle(r, c); animate(r, c); return r.joints.rz[r.byName.get('quillB')!]; };
  assert.ok(pitch('roar') < pitch('idle') - 0.5, 'raised in a warning'); assert.ok(pitch('hide') < pitch('idle') - 0.5, 'and in a fright');
});

test('in the water a macaque sits up to the chest with its eyes half shut', () => {
  const { b, spring } = bathers(0, 'japanese_macaque', 1), a = b.state.animals[0], r = new AnimalRenderer(new THREE.Scene()); r.age = () => 9;
  const [u, v] = springSeats(0)[0]; Object.assign(a, { x: spring.x + 1 + u, y: spring.y + 1 + v, act: 'enrich', plan: 'toy', actUntil: 9e9 }); a.px = a.x; a.py = a.y;
  let t = 0; const frame = () => { t += 0.05; b.state.tick++; r.sync(b, 1, t, 0.05, 200); }; for (let i = 0; i < 80; i++) frame();
  const top = r.topOf(a.id)!.y; a.act = 'idle' as Animal['act']; a.x = a.px = 10; a.y = a.py = 10; for (let i = 0; i < 80; i++) frame(); assert.ok(r.topOf(a.id)!.y - top > 0.1, 'lower than one on the grass');
  const rig = rigOf('japanese_macaque', true, false), lid = rig.byName.get('lids')!, down = (o: Partial<Cue>) => { const c = cue(o); settle(rig, c); animate(rig, c); return rig.joints.sy[lid]; };
  const soaking = Array.from({ length: 60 }, (_, i) => down({ act: 'enrich', bath: 1, t: i * 0.7 })); assert.ok(soaking.every(v => v > 0.5) && soaking.filter(v => v < 0.7).length > 30, 'half shut, and now and then all the way'); assert.equal(down({ act: 'sleep' }), 1); assert.ok(down({ t: 0.5 }) < 0.1, 'open otherwise');
  r.dispose();
});

test('each of the four has things to play with and a planned home that suits it', () => {
  for (const id of LANDLIFE_IDS) {
    assert.ok(likedToys(id).length >= 3, id); const s = field(), { x, y } = s.state.entrance; must(s, { type: 'habitat', species: id, x: x + 2, y: y - 26, style: 'natural', variation: 1 });
    const e = s.state.exhibits.at(-1)!, t = e.tiles.find(t => !s.d.buildingAt[t] && !s.d.propsAt.get(t)?.length && s.state.world.terrain[t] !== undefined)!; const herd = Array.from({ length: Math.max(1, SPECIES[id].groupMin) }, (_, i) => spawnAnimal(s, id, i % 2 ? 'f' : 'm', t % s.state.world.w + 0.5, Math.floor(t / s.state.world.w) + 0.5, { ageYears: 5 }));
    assert.ok(suitability(s, herd[0]).score >= 80, `${id}: ${JSON.stringify(suitability(s, herd[0]).parts.map(p => [p.key, Math.round(p.score)]))}`);
  }
});

test('all four differ by age, and by sex where life does', () => {
  const mesh = (id: SpeciesId, male: boolean, young: boolean) => rigOf(id, male, young).keys.join(); for (const id of LANDLIFE_IDS) assert.notEqual(mesh(id, true, false), mesh(id, true, true), id);
  assert.notEqual(mesh('gerenuk', true, false), mesh('gerenuk', false, false), 'only the buck has horns'); assert.ok(rigOf('gerenuk', true, false).box.max.y > rigOf('gerenuk', false, false).box.max.y + 0.15);
});
test('advice counts plants the way people do', () => {
  const by = (name: RegExp) => Object.values(PROPS).find(p => name.test(p.name))!.id;
  assert.equal(plants(2, by(/^Cedar of Lebanon$/)), 'cedars of Lebanon'); assert.equal(plants(2, by(/^Bird of paradise$/i)), 'birds of paradise'); assert.equal(plants(2, by(/^American elm$/)), 'American elms'); assert.equal(plants(3, by(/^Poppies$/)), 'clumps of poppies'); assert.equal(plants(1, by(/^Copper beech$/)), 'copper beech');
});

test('steam drifts less for whoever asks for less motion', () => {
  const { b } = bathers(0, 'japanese_macaque', 1), scene = new THREE.Scene(), springs = new Springs(scene, new Shade(), 0), sway = () => ((scene.getObjectByName('Steam') as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uCalm.value as number;
  springs.frame(b, 1, 0, 0, 0, false); assert.equal(sway(), 1); springs.frame(b, 1, 0, 0, 0, true); assert.ok(sway() < 0.5); springs.dispose();
});
