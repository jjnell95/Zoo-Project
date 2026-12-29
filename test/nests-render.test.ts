// Nests in the picture: a bed and a clutch that fit each other and their parent, eggs that rock and crack at the end, and nothing left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SPECIES } from '../src/content/index.ts';
import { nestingOf } from '../src/core/nests.ts';
import { groundY } from '../src/core/grid.ts';
import { TICKS_PER_MONTH, type Animal, type Sim, type SpeciesId } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { layEggs } from '../src/sim/nests.ts';
import { drawnLength } from '../src/render/animals.ts';
import { bedModel, clutch, eggModel, nestLook, nestSize, type Bed, type Shell } from '../src/render/models-nests.ts';
import { triangles } from '../src/render/models-util.ts';
import { Culler } from '../src/render/view-batch.ts';
import { Brink } from '../src/render/view-brink.ts';
import type { Ground } from '../src/render/view-ground.ts';
import { Nests, ROCKS } from '../src/render/view-nests.ts';
import { Stuff } from '../src/render/view-objects.ts';
import type { Relief } from '../src/render/view-relief.ts';
import { Shade } from '../src/render/view-shade.ts';
import { ok } from './core-util.ts';
import { build, field, yard } from './fixture-people.ts';

const W = 56, NESTERS = Object.values(SPECIES).filter(s => nestingOf(s.id)).map(s => s.id), shade = new Shade(), stuff = new Stuff(shade);
const relief = (s: Sim): Relief => ({ world: s.state.world, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(W * W), built: s.d.buildingAt });
function stage(id: SpeciesId, left: number, def?: 'nest_platform' | 'reed_rookery') {
  const s = field({ freeBuild: true }), sp = SPECIES[id]; yard(s, 10, 10, 14, 14, 'glass_wall', 'sand'); if (def) build(s, def, 16, 16);
  const dad = spawnAnimal(s, id, 'm', 13, 20, { ageYears: sp.maturity * 1.5 }), mum = spawnAnimal(s, id, 'f', 20, 20, { ageYears: sp.maturity * 1.5 }); mum.sireOfYoung = dad.id; mum.pregnant = s.state.tick + Math.round(left * sp.gestation * TICKS_PER_MONTH); layEggs(s, mum); assert.ok(mum.nest);
  const scene = new THREE.Scene(), nests = new Nests(scene, stuff, { relief: relief(s), footing: (x: number, y: number) => groundY(s.state.world, x, y) } as Ground), cull = new Culler(), frame = (dt = 0.1, still = false) => nests.frame(s, dt, true, still, cull);
  return { s, mum, dad, scene, nests, cull, frame };
}
const meshes = (scene: THREE.Scene) => scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.visible), count = (scene: THREE.Scene) => meshes(scene).reduce((n, m) => n + m.count, 0);
const poses = (scene: THREE.Scene) => meshes(scene).map(m => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)));
const beam = (x: number, y: number, z: number) => { const d = new THREE.Vector3(-1, -1, -1).normalize(); return { ox: x - d.x * 20, oy: y - d.y * 20, oz: z - d.z * 20, dx: d.x, dy: d.y, dz: d.z }; };

test('every bed and shell is a sound shape of a reasonable size', () => {
  for (const g of [...(['scrape', 'mound', 'turret', 'woven', 'heap', 'pebbles'] as Bed[]).map(bedModel), ...(['whole', 'speckled', 'cracked', 'broken', 'empty'] as Shell[]).map(eggModel)]) {
    assert.ok(g.attributes.position.array.every(Number.isFinite)); assert.ok(triangles(g) < 6000, `${triangles(g)} triangles`);
  }
  // The shell faces outward, or it would be drawn inside out.
  const g = eggModel('whole'), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) assert.ok(p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i) > 0);
});

test('a clutch lies inside its nest, and the nest inside its tile', () => {
  for (const id of NESTERS) {
    const look = nestLook(id), { rim, egg } = nestSize(id, drawnLength(id)); assert.ok(rim <= 0.5 && rim >= 0.15, id); assert.ok(egg < drawnLength(id) * 0.2, id);
    for (const e of clutch(look, 5)) assert.ok(Math.hypot(e.x, e.z) * egg < rim * 1.01, `${id}: an egg at ${(Math.hypot(e.x, e.z) * egg / rim).toFixed(2)} of the rim`);
    if (look.eggs === 2) { const [a, b] = clutch(look, 5); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > look.round * 0.8, id); }
  }
  assert.equal(nestLook('flamingo').eggs, 1); assert.equal(nestLook('penguin').eggs, 2);
});

test('eggs lie still, rock at the end unless less motion is asked for, and leave shells for a while', () => {
  const { s, mum, scene, frame } = stage('triceratops', 0.4), n = nestLook('triceratops').eggs;
  frame(); assert.equal(count(scene), n + 1); let was = poses(scene); for (let i = 0; i < 40; i++) frame(); assert.deepEqual(poses(scene), was);
  mum.pregnant = s.state.tick + Math.round(ROCKS * 0.4 * SPECIES.triceratops.gestation * TICKS_PER_MONTH); s.state.tick++;
  frame(0.1, true); was = poses(scene); assert.ok(meshes(scene).length > 1); for (let i = 0; i < 40; i++) frame(0.1, true); assert.deepEqual(poses(scene), was, 'still');
  let moved = 0; for (let i = 0; i < 40; i++) { frame(); if (JSON.stringify(poses(scene)) !== JSON.stringify(was)) moved++; } assert.ok(moved > 15, `${moved}`);
  mum.pregnant = 0; mum.nest = undefined; s.state.tick++; frame(); assert.ok(count(scene) > 1 && count(scene) <= n + 1); for (let i = 0; i < 160; i++) frame(); assert.equal(count(scene), 0);
});

test('eggs under a parent stay pressed down when the zoo is changed, and when it opens', () => {
  const { s, mum, scene, nests, cull, frame } = stage('ostrich', 0.4), { tile } = mum.nest!, still = () => nests.frame(s, 0.1, false, false, cull); frame(); const loose = poses(scene);
  Object.assign(mum, { x: tile % W + 0.5, y: Math.floor(tile / W) + 0.5, act: 'sit' } satisfies Partial<Animal>); s.state.tick++; for (let i = 0; i < 60; i++) frame(); const snug = poses(scene); assert.notDeepEqual(snug, loose);
  ok(s, { type: 'terrain', terrain: 'sand', tiles: [3 * W + 3] }); still(); assert.deepEqual(poses(scene), snug, 'after an edit far away'); nests.dispose();
  const again = new THREE.Scene(), fresh = new Nests(again, stuff, { relief: relief(s), footing: (x: number, y: number) => groundY(s.state.world, x, y) } as Ground); fresh.frame(s, 0.1, false, false, cull); const near = poses(again).flat(), was = snug.flat(); assert.equal(near.length, was.length); assert.ok(near.every((v, i) => Math.abs(v - was[i]) < 0.002), 'met with her on them');
});

test('snow and rain stay off a nest and its eggs', () => {
  const { scene, frame } = stage('crowned_crane', 0.4); frame(); for (const m of meshes(scene)) { const a = m.geometry.getAttribute('aInst'); for (let i = 0; i < m.count; i++) assert.ok(a.getW(i) >= 40); }
});

test('a nest that is flooded goes from the picture at once, and undo puts it back', () => {
  const { s, mum, scene, nests, frame } = stage('penguin', 0.4); frame(); const { tile } = mum.nest!, x = tile % W + 0.5, y = Math.floor(tile / W) + 0.5, up = groundY(s.state.world, x, y);
  assert.equal(nests.pick(beam(x, up + 0.03, y))!.id, mum.id); assert.equal(nests.pick(beam(x + 1.5, up, y)), null);
  ok(s, { type: 'terrain', terrain: 'fresh', tiles: [tile] }); frame(); assert.equal(count(scene), 0); assert.equal(nests.pick(beam(x, up + 0.03, y)), null);
  s.undo(); frame(); assert.equal(count(scene), 3); nests.dispose(); assert.equal(scene.children.length, 0);
});

test('on a tree platform the eggs lie in the nest at the top, and whoever sits on them is up there too', () => {
  const { s, mum, dad, nests, frame } = stage('bald_eagle', 0.4, 'nest_platform'); frame(); const ground = groundY(s.state.world, 16.5, 16.5);
  assert.ok(nests.pick(beam(16.5, ground + 0.95, 16.5))!.built); assert.equal(nests.roost(s, dad), null);
  Object.assign(mum, { x: 16.4, y: 16.6, px: 16.4, py: 16.6, plan: 'nest', act: 'sit', z: 0, pz: 0 } satisfies Partial<Animal>); assert.ok(nests.roost(s, mum)!.up > 0.8);
  const brink = new Brink(s, () => relief(s), a => nests.roost(s, a)); let seen = brink.update(1, 0.016); assert.ok(brink.height(mum, 1) < 0.3, 'it goes up, and is not there at once');
  for (let i = 0; i < 60; i++) seen = brink.update(1, 0.1); assert.ok(seen.state.animals.find(a => a.id === mum.id)!.z > 0.8); assert.equal(mum.z, 0);
  mum.act = 'walk'; for (let i = 0; i < 60; i++) seen = brink.update(1, 0.1); assert.equal(seen, s); assert.equal(brink.height(mum, 1), 0);
});

test('the shapes of a nest are there before the first one is laid', () => {
  const { s, frame, nests } = stage('flamingo', 0.4); frame(); const met = (nests as unknown as { due: unknown[] }).due; assert.equal(met.length, 0, 'made as the zoo opens');
  yard(s, 30, 4, 8, 8, 'glass_wall', 'sand'); spawnAnimal(s, 'emu', 'f', 33.5, 7.5, { ageYears: 4 }); s.state.tick++;
  const left = () => (nests as unknown as { due: unknown[] }).due.length, seen: number[] = []; for (let i = 0; i < 6; i++) { frame(); seen.push(left()); } assert.deepEqual(seen, [4, 3, 2, 1, 0, 0], 'one to a frame for a kind that moves in');
});

test('four hundred nests cost a frame next to nothing', () => {
  const s = field({ freeBuild: true }); for (const x of [4, 28]) yard(s, x, 4, 22, 30, 'glass_wall', 'sand'); s.state.tick = 10;
  for (let i = 0; i < 400; i++) { const a = spawnAnimal(s, 'ostrich', 'f', 5.5 + (i % 20) * 2 + (i % 20 > 9 ? 4 : 0), 5.5 + Math.floor(i / 20) * 1.35, { ageYears: 4 }); a.pregnant = s.state.tick + (i % 10 ? 500 : 60); a.nest = { tile: Math.floor(a.y) * W + Math.floor(a.x), laid: 1 }; }
  const nests = new Nests(new THREE.Scene(), stuff, { relief: relief(s), footing: (x: number, y: number) => groundY(s.state.world, x, y) } as Ground), cull = new Culler(); nests.frame(s, 0.016, true, false, cull); assert.ok(nests.size > 350, `${nests.size}`);
  const times: number[] = []; for (let i = 0; i < 120; i++) { if (i % 3 === 0) s.state.tick++; const t = performance.now(); nests.frame(s, 0.016, true, false, cull); times.push(performance.now() - t); }
  times.sort((a, b) => a - b); console.log(`400 nests: ${times[60].toFixed(2)} ms a frame, ${times[114].toFixed(2)} at the slow end`); assert.ok(times[60] < 6);
});
