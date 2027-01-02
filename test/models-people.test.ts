import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { PortraitSight, Rig } from '../src/render/view-camera.ts';
import { PeopleRenderer } from '../src/render/people.ts'; import { Culler } from '../src/render/view-batch.ts';
import type { Sim, GuestKind, Rot, BuildingId } from '../src/core/types.ts';
const N = 24;
function world(over: Record<string, unknown> = {}) {
  const buildings: { id: number; def: BuildingId; x: number; y: number; rot: Rot }[] = [], buildingAt = new Int32Array(N * N);
  const state = { tick: 0, startMonth: 6, climate: 'temperate', guests: [] as any[], staff: [] as any[], buildings, world: { w: N, h: N, heights: new Uint8Array((N + 1) ** 2), path: new Uint8Array(N * N), terrain: new Uint8Array(N * N) }, ...over };
  return { state, d: { buildingAt, byId: { building: (id: number) => buildings.find(b => b.id === id) } } } as unknown as Sim & { state: any };
}
const party = (id: number, x: number, y: number, kinds: GuestKind[], o: Record<string, unknown> = {}) => ({ id, x, y, px: x, py: y, heading: 0, state: 'walk', goal: { type: 'none', id: 0, tile: -1 }, carry: 'none', thoughtTone: 0, arrived: 0, members: kinds.map((kind, i) => ({ kind, look: id * 1001 + i * 77 })), ...o });
const down = (x: number, z: number) => new THREE.Ray(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
/** Every mesh of the crowd, with how many copies it draws. */
const instances = (s: THREE.Scene) => s.children.filter((c): c is THREE.Mesh<THREE.InstancedBufferGeometry> => c instanceof THREE.Mesh).map(m => ({ m, count: m.visible ? m.geometry.instanceCount : 0 }));
const inner = (r: PeopleRenderer) => r as unknown as { crowd: { pose: Float32Array; n: number; bins: { count: number }[] }; figures: { data: Float32Array; count: number }; parties: Map<number, { pram: boolean }> };
/** Children in strollers are drawn with the stroller, not as people of their own. */
const wheeled = (r: PeopleRenderer) => [...inner(r).parties.values()].filter(p => p.pram).length;
const settle = (r: PeopleRenderer, s: Sim, from = 0, frames = 90) => { for (let i = 0; i < frames; i++) r.sync(s, 1, from + i / 30); };

test('an empty zoo draws nobody and picks nobody', () => { const scene = new THREE.Scene(), r = new PeopleRenderer(scene); r.sync(world(), 0.5, 1); assert.ok(instances(scene).every(m => m.count === 0)); assert.equal(r.pick(down(5, 5)), null); r.dispose(); assert.equal(scene.children.length, 0); });
test('six hundred people share at most thirty-two meshes and no number breaks', () => {
  const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(); for (let i = 0; i < 150; i++) s.state.guests.push(party(i + 1, 1 + (i % 20) * 1.1, 1 + Math.floor(i / 20) * 2, ['adult', 'senior', 'child', 'child'], { state: ['walk', 'view', 'rest', 'use', 'flee', 'wander'][i % 6], carry: ['none', 'balloon', 'food', 'souvenir'][i % 4] }));
  settle(r, s, 0, 20); const m = instances(scene); assert.ok(m.length <= 32, `${m.length} meshes`);
  const afoot = 600 - wheeled(r), heads = Math.max(...m.map(x => x.count)); assert.ok(afoot < 600 && afoot > 540, `${afoot} on foot`); assert.ok(heads >= afoot * 2, 'two legs each');
  const { crowd, figures } = inner(r); assert.equal(crowd.n, afoot); assert.equal(figures.count, afoot, 'and everyone throws a shadow'); assert.ok(crowd.pose.subarray(0, crowd.n * 32).every(Number.isFinite) && figures.data.subarray(0, 600 * 16).every(Number.isFinite)); r.dispose();
});
test('picking finds the right party and the right member of staff', () => {
  const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(); s.state.guests.push(party(41, 5.5, 5.5, ['adult'], { state: 'view' })); s.state.staff.push({ id: 9, role: 'keeper', x: 8.5, y: 8.5, px: 8.5, py: 8.5, heading: 1, state: 'idle', task: { type: 'none', id: 0, tile: -1 } });
  settle(r, s); assert.deepEqual([r.pick(down(5.5, 5.5))?.type, r.pick(down(5.5, 5.5))?.id], ['guest', 41]); assert.deepEqual([r.pick(down(8.5, 8.5))?.type, r.pick(down(8.5, 8.5))?.id], ['staff', 9]); assert.equal(r.pick(down(12, 3)), null);
  s.state.guests.length = 0; r.sync(s, 1, 9); assert.equal(r.pick(down(5.5, 5.5)), null); r.dispose();
});
test('a resting party sits on the bench whichever way it faces', () => {
  for (const [rot, dx, dz] of [[0, 0, -0.27], [1, 0.27, 0], [2, 0, 0.27], [3, -0.27, 0]] as const) {
    const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(); s.state.buildings.push({ id: 7, def: 'bench', x: 5, y: 5, rot }); s.state.guests.push(party(1, 5.5, 5.5, ['adult'], { state: 'rest', goal: { type: 'building', id: 7, tile: 0 } }));
    settle(r, s); assert.equal(r.pick(down(5.5 + dx * 1.15, 5.5 + dz * 1.15))?.id, 1, `rot ${rot}`); r.dispose();
  }
});
test('people inside a restroom are out of sight, and seats in the theater are never shared', () => {
  const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(); s.state.buildings.push({ id: 3, def: 'restroom', x: 2, y: 2, rot: 0 }, { id: 4, def: 'amphitheater', x: 8, y: 8, rot: 0 });
  for (const i of [2, 3]) s.d.buildingAt[2 * N + i] = 3; for (let y = 8; y < 11; y++) for (let x = 8; x < 12; x++) s.d.buildingAt[y * N + x] = 4;
  s.state.guests.push(party(1, 3, 2.5, ['adult', 'child'], { state: 'use' })); for (let i = 0; i < 10; i++) s.state.guests.push(party(10 + i, 9.5, 9.5, ['adult', 'adult', 'child'], { state: 'use' }));
  settle(r, s); const torso = instances(scene).map(m => m.count); assert.ok(Math.max(...torso) === 60, `thirty people, two legs each: ${torso}`); assert.equal(r.pick(down(3, 2.5)), null);
  const marks = (r as unknown as { marks: Float64Array; drawn: number }), seen = new Set<string>(); for (let i = 0; i < marks.drawn; i++) seen.add(`${marks.marks[i * 5].toFixed(2)},${marks.marks[i * 5 + 2].toFixed(2)}`); assert.equal(seen.size, 30); r.dispose();
});
test('a party that vanishes and one that changes size are both handled', () => { const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(), g = party(1, 4, 4, ['adult', 'child', 'child'], { carry: 'balloon' }); s.state.guests.push(g); settle(r, s, 0, 5); g.members.pop(); settle(r, s, 1, 5); g.members.length = 0; settle(r, s, 2, 5); s.state.guests.length = 0; settle(r, s, 3, 2); assert.ok(instances(scene).every(m => m.count === 0)); r.dispose(); });
test('portraits stand on the ground at full height', () => { const r = new PeopleRenderer(new THREE.Scene()); for (const role of ['keeper', 'aquarist', 'paleontologist', 'vet', 'groundskeeper', 'educator', 'guest'] as const) { const b = new THREE.Box3().setFromObject(r.portraitModel(role)); assert.ok(b.min.y > -0.05 && b.min.y < 0.02, `${role} stands at ${b.min.y}`); assert.ok(b.max.y > 0.56 && b.max.y < (role === 'educator' || role === 'guest' ? 0.98 : 0.72), `${role} is ${b.max.y}`); } r.dispose(); });

test('from further off everybody is one small figure, and people out of the picture cost nothing', () => {
  const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world(), eye = (level: number, east = 99) => ({ level, far: level > 0, close: false, sees: (x: number) => x < east }) as unknown as Culler; for (let i = 0; i < 20; i++) s.state.guests.push(party(i + 1, 1 + i, 4, ['adult', 'child'], { carry: i ? 'none' : 'balloon' }));
  const run = (c: Culler, from: number) => { for (let i = 0; i < 5; i++) r.sync(s, 1, from + i / 30, c); }; run(eye(0), 0); const prams = wheeled(r), all = 40 - prams; assert.ok(prams > 0 && prams < 9, `${prams} strollers`); assert.equal(inner(r).crowd.n, all);
  run(eye(2), 1); assert.equal(inner(r).figures.count, all); assert.ok(inner(r).crowd.n >= prams && inner(r).crowd.n <= 1 + prams, 'only the balloon and the strollers are worth drawing apart'); assert.equal(r.pick(down(1, 4))?.type, 'guest', 'still there to be clicked');
  run(eye(0, 10.5), 2); assert.ok(inner(r).crowd.n <= 20 && inner(r).crowd.n > 14); assert.equal(r.pick(down(15, 4)), null); run(eye(0), 3); assert.equal(inner(r).crowd.n, all); r.dispose(); assert.equal(scene.children.length, 0);
});
import { P, rest, walk } from '../src/render/people-pose.ts'; import { BODY } from '../src/render/people-parts.ts';
test('people keep their feet where they put them, and when the clock runs too fast for that they run clear of the ground', () => {
  type Legs = { x: number; phase: number; amp: number; duty: number; outfit: { size: number } }; const crowd = new PeopleRenderer(new THREE.Scene()) as unknown as { stride(b: Legs, v: number, dt: number): void };
  for (const size of [1, 0.7]) for (const v of [1, 1.8, 2.5, 7.5, 20]) {
    const b: Legs = { x: 0, phase: 0, amp: 0, duty: 0.5, outfit: { size } }; let slip = 0, planted = 0, most = 0, low = Infinity, was: { x: number; y: number }[] = [];
    for (let i = 0; i < 600; i++) {
      crowd.stride(b, v, 1 / 120); b.x += v / 120; if (i < 200) continue; rest(); walk(b.phase, b.amp, b.duty); const hip = BODY.hip - P.drop;
      const feet = [[P.legL, P.kneeL], [P.legR, P.kneeR]].map(([a, k]) => ({ x: b.x + size * (BODY.thigh * Math.sin(a) + BODY.shin * Math.sin(a - k)), y: hip - BODY.thigh * Math.cos(a) - BODY.shin * Math.cos(a - k) }));
      feet.forEach((f, q) => { low = Math.min(low, f.y); if (was.length && f.y < 0.0025 && was[q].y < 0.0025) { slip += Math.abs(f.x - was[q].x); planted++; } }); was = feet; most = Math.max(most, b.phase);
    }
    if (v <= 2.5) assert.ok(planted > 40 && slip / planted < (v / 120) * (v < 2 ? 0.33 : 0.22), `${size} at ${v}: slides ${((slip / planted / v) * 12000).toFixed(0)}% over ${planted}`); else assert.ok(low > 0.004, `${size} at ${v}: lowest ${low.toFixed(3)}`); assert.ok(low > -0.012, `${size} at ${v}: ${low.toFixed(3)} under ground`);
  }
});

test('the purchased umbrella opens in rain and closes in a fair spell at either drawing distance', async () => {
  const { PART_IDS } = await import('../src/render/people-parts.ts');
  const { weather, SPELL } = await import('../src/sim/weather.ts');
  const scene = new THREE.Scene(), r = new PeopleRenderer(scene), s = world({ seed: 256 });
  s.state.guests.push(party(2, 4, 4, ['adult'], { visit: { umbrella: true, sunhat: true } }));
  const count = (n: 'umbrella' | 'brim') => inner(r).crowd.bins[PART_IDS.indexOf(n)].count;
  for (const level of [0, 2]) {
    const eye = { level, far: level > 0, close: level === 0, sees: () => true } as unknown as Culler;
    for (const wet of [true, false]) {
      for (s.state.tick = 0; s.state.tick < SPELL * 70 && (weather(s.state) === 'rain') !== wet; s.state.tick += SPELL);
      r.sync(s, 1, 2, eye);
      assert.equal(count('umbrella'), wet ? 1 : 0);
      if (level === 0) assert.equal(count('brim'), 1);
    }
  }
  r.dispose();
});

test('only people between the camera and its subject step out of a photograph', () => {
  const scene = new THREE.Scene(),
    r = new PeopleRenderer(scene),
    s = world();
  s.state.guests.push(party(41, 5.5, 5.5, ['adult'], { state: 'view' }));
  s.state.staff.push({
    id: 9,
    role: 'keeper',
    x: 8.5,
    y: 8.5,
    px: 8.5,
    py: 8.5,
    heading: 1,
    state: 'idle',
    task: { type: 'none', id: 0, tile: -1 },
  });
  settle(r, s);
  const shoot = (x: number, z: number) =>
    r.sync(s, 1, 9, null, undefined, new PortraitSight(new THREE.Vector3(0, 0.4, 1).normalize(), x, 0, z, 0.7, 0.45));
  shoot(8.5, 7.8);
  assert.equal(r.pick(down(8.5, 8.5)), null);
  assert.equal(r.pick(down(5.5, 5.5))?.id, 41);
  shoot(5.5, 5);
  assert.equal(r.pick(down(8.5, 8.5))?.id, 9);
  assert.equal(r.pick(down(5.5, 5.5)), null);
  r.sync(s, 1, 9);
  assert.equal(r.pick(down(5.5, 5.5))?.id, 41);
  assert.equal(r.pick(down(8.5, 8.5))?.id, 9);
  r.dispose();
});

/** How many of each party were drawn. */
const shown = (r: PeopleRenderer) => { const q = r as unknown as { marks: Float64Array; drawn: number }, n = new Map<number, number>(); for (let i = 0; i < q.drawn; i++) { const id = q.marks[i * 5 + 4]; n.set(id, (n.get(id) ?? 0) + 1); } return n; };
const slots = (r: PeopleRenderer, id: number) => (r as unknown as { parties: Map<number, { slots: number[] }> }).parties.get(id)!.slots;
test('guests who find the cafe full stand about inside, and take a stool as soon as one is free', () => {
  const r = new PeopleRenderer(new THREE.Scene()), s = world();
  s.state.buildings.push({ id: 4, def: 'rainforest_cafe', x: 8, y: 8, rot: 0 }); for (let y = 8; y < 10; y++) for (let x = 8; x < 11; x++) s.d.buildingAt[y * N + x] = 4;
  const use = { state: 'use', goal: { type: 'building', id: 4, tile: 0 } };
  for (let i = 1; i <= 5; i++) s.state.guests.push(party(i, 9.5, 9.6, ['adult', 'adult', 'adult', 'senior'], use));
  settle(r, s);
  for (let i = 1; i <= 5; i++) assert.equal(shown(r).get(i), 4, `party ${i}`);
  assert.deepEqual([1, 2, 3, 4, 5].map(i => slots(r, i).length), [4, 4, 4, 0, 0]);
  const q = r as unknown as { marks: Float64Array; drawn: number };
  for (let i = 0; i < q.drawn; i++) { const x = q.marks[i * 5], z = q.marks[i * 5 + 2]; assert.ok(x > 8 && x < 11 && z > 7.9 && z < 10.1, `${x}, ${z}`); }
  const stood = Array.from({ length: q.drawn }, (_, i) => [...q.marks.slice(i * 5, i * 5 + 5)]).filter(m => m[4] === 4);
  s.state.guests.splice(0, 3); r.sync(s, 1, 3.01); r.sync(s, 1, 3.02);
  const taken = [...slots(r, 4), ...slots(r, 5)]; assert.equal(taken.length, 8); assert.equal(new Set(taken).size, 8);
  const now = Array.from({ length: q.drawn }, (_, i) => [...q.marks.slice(i * 5, i * 5 + 5)]).filter(m => m[4] === 4);
  now.forEach((m, i) => assert.ok(Math.hypot(m[0] - stood[i][0], m[2] - stood[i][2]) < 0.3, 'they walk over'));
  // A child in a stroller is drawn once, whether or not there is a seat for anybody.
  const t = new PeopleRenderer(new THREE.Scene()); s.state.guests.length = 0;
  for (let i = 1; i <= 12; i++) s.state.guests.push(party(i, 9.5, 9.6, ['adult', 'child'], use));
  settle(t, s); const prams = (t as unknown as { parties: Map<number, { pram: boolean; slots: number[] }> }).parties;
  assert.ok([...prams.values()].some(p => p.pram && !p.slots.length));
  for (const [id, p] of prams) assert.equal(shown(t).get(id), p.pram && !p.slots.length ? 1 : 2, `party ${id}`);
  r.dispose(); t.dispose();
});
test('whoever finds no room at a picnic table waits in front of it, not on top of those who sit', () => {
  const r = new PeopleRenderer(new THREE.Scene()), s = world(); s.state.buildings.push({ id: 4, def: 'picnic_table', x: 8, y: 8, rot: 0 }); s.d.buildingAt[8 * N + 8] = 4;
  for (let i = 1; i <= 2; i++) s.state.guests.push(party(i, 8.5, 9.26, ['adult', 'adult', 'adult', 'adult'], { state: 'rest', goal: { type: 'building', id: 4, tile: 0 } }));
  settle(r, s); const q = r as unknown as { marks: Float64Array; drawn: number }, at = (id: number, from: number) => Array.from({ length: q.drawn }, (_, i) => q.marks.slice(i * 5, i * 5 + 5)).filter(m => m[4] === id).slice(from);
  assert.deepEqual([slots(r, 1).length, slots(r, 2).length], [4, 2]); assert.equal(q.drawn, 8);
  for (const m of at(2, 2)) assert.ok(m[2] > 9 && m[2] < 9.6, `${m[2]}`);
  for (const m of [...at(1, 0), ...at(2, 0).slice(0, 2)]) assert.ok(m[2] < 9, `${m[2]}`);
  r.dispose();
});
test('riders high on the wheel stay in the picture when its foot is out of it', () => {
  const r = new PeopleRenderer(new THREE.Scene()), s = world(), rig = new Rig(N, N, 0), v = new THREE.Vector3();
  s.state.buildings.push({ id: 4, def: 'ferris_wheel', x: 10, y: 10, rot: 0 }); for (let y = 10; y < 12; y++) for (let x = 10; x < 14; x++) s.d.buildingAt[y * N + x] = 4;
  const at = [12, 11.75] as const; for (let i = 1; i <= 5; i++) s.state.guests.push(party(i, ...at, ['adult', 'adult', 'adult', 'adult'], { state: 'use', goal: { type: 'building', id: 4, tile: 0 } }));
  s.state.guests.push(party(9, ...at, ['adult'], {}));
  rig.resize(1200, 800);
  // Slide up the picture until the ground under the wheel is out of it.
  let d = 0, cull: Culler; do { cull = new Culler(); rig.place(12 + d, 11 - d, 9); cull.update(rig, Infinity, false); d += 0.02; } while (cull.sees(at[0], 0, at[1], cull.figureMargin) && d < 12);
  assert.ok(d < 12);
  r.sync(s, 1, 0); const inside = new Set<number>(), q = r as unknown as { marks: Float64Array; drawn: number };
  for (let i = 0; i < q.drawn; i++) { v.set(q.marks[i * 5], q.marks[i * 5 + 1] + 0.2, q.marks[i * 5 + 2]).project(rig.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) inside.add(q.marks[i * 5 + 4]); }
  assert.ok(inside.size > 0, 'somebody is up there');
  r.sync(s, 1, 0, cull); for (const id of inside) assert.ok(shown(r).get(id), `party ${id}`);
  assert.equal(shown(r).get(9), undefined, 'whoever walks past its foot is not drawn'); r.dispose();
});
