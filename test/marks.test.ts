// One number on every face, read by three: the grain of its material, the lamps of the evening and the paint of the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BARRIER_IDS, BUILDINGS, BUILDING_IDS } from '../src/content/index.ts';
import { PAINTED } from '../src/content/paints.ts';
import { GLSL_TAG, GLSL_UNTAG, SIGN, WINDOW, lampOf, paintMark, roleOf, setLamp, setPaint, setSurface, surfaceOf, toneOf, type Lamp, type Role } from '../src/render/surface-tag.ts';
import { C } from '../src/render/models-parts.ts';
import { paintedColors } from '../src/render/models-paint.ts';
import { LETTERING } from '../src/render/models-signs.ts';
import { version } from '../src/render/view-lite.ts';
import { isSign } from '../src/sim/signs.ts';
import { lightsOf } from '../src/render/view-lamps.ts';
import { LOOKS, warmthUniforms } from '../src/render/view-mood.ts';
import { FESTIVE, barrierShape, buildingShape, propShape } from '../src/render/view-objects.ts';
import { Stage } from '../src/render/view.ts';
import { creativeZoo } from '../src/content/creative.ts';
import { createSim } from '../src/sim/sim.ts';

const face = () => new THREE.BufferAttribute(new Float32Array(3), 1);
test('material, lamp and paint share a tag and never touch one another, whoever writes first', () => {
  for (const layer of [0, 1, 20, 31, 31 + 64]) for (const lamp of [0, WINDOW, SIGN] as Lamp[]) for (const role of [0, 1, 2] as Role[]) for (const tone of [0.45, 1, 1.6]) {
    const writes = [(a: THREE.BufferAttribute) => setSurface(a, 0, layer), (a: THREE.BufferAttribute) => setLamp(a, 0, lamp), (a: THREE.BufferAttribute) => setPaint(a, 0, paintMark(role, tone))], seen = new Set<number>();
    for (const order of [[0, 1, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]]) { const a = face(); for (const k of order) writes[k](a); for (const k of order) writes[k](a); const t = a.getX(0); seen.add(t);
      assert.ok(!Object.is(t, -0) && t === a.getX(1) && t === a.getX(2)); assert.deepEqual([surfaceOf(t), lampOf(t), roleOf(t)], [layer, lamp, role]); if (role) assert.ok(Math.abs(toneOf(t) - tone) <= 1 / 32); }
    assert.equal(seen.size, 1);
    // What the chip does with it, with every number rounded to 32 bits and a varying that comes out a little off.
    const t = [...seen][0], bits = t < 0 ? Math.trunc(Math.fround(0.5 - t)) >> 9 : 0; assert.equal(bits & 3, role); if (role) assert.equal((bits >> 2) / 16, toneOf(t));
    for (const off of [1 - 2e-5, 1, 1 + 2e-5]) { const v = Math.fround(Math.fround(t + bits * 512) * off), left = v < 0 ? Math.trunc(0.5 - v) : 0; assert.equal(left & 127, layer); assert.equal(left >> 7, lamp); }
  }
  assert.match(GLSL_UNTAG, />> 9/); assert.match(GLSL_UNTAG, /\* 512/); assert.match(GLSL_TAG, /& 127.*>> 7/);
  const lit = face(); lit.array.fill(1); setSurface(lit, 0, 3); setLamp(lit, 0, SIGN); setPaint(lit, 0, paintMark(1, 1)); assert.deepEqual([...lit.array], [1, 1, 1], 'a globe is a globe');
});

const pane = new THREE.Color(C.window), isPane = (g: THREE.BufferGeometry, i: number) => { const c = g.attributes.color; return Math.abs(c.getX(i) - pane.r) + Math.abs(c.getY(i) - pane.g) + Math.abs(c.getZ(i) - pane.b) < 1e-5; };
test('every building keeps its grain, its lit windows and its lit sign when it takes paint', () => {
  let both = 0; for (const id of ['great_barn', 'paleo_lab', 'reptile_house'] as const) assert.ok(Array.from(buildingShape(id).body.attributes.aGlow.array).some(t => lampOf(t) === WINDOW), id);
  for (const id of BUILDING_IDS) {
    const g = buildingShape(id).body, a = g.attributes.aGlow, p = g.attributes.position, coat = paintedColors(g, 'navy', 'rose');
    for (let i = 0; i < a.count; i += 3) {
      const t = a.getX(i); assert.ok(t <= 0 && Number.isInteger(t) && t > -(2 ** 16), id); assert.ok(a.getX(i + 1) === t && a.getX(i + 2) === t, id); assert.ok(surfaceOf(t) < 96 && lampOf(t) <= SIGN && roleOf(t) <= 2, id);
      // Glass is glass: lit from behind, never painted over.
      if (isPane(g, i)) { assert.equal(lampOf(t), WINDOW, id); assert.equal(roleOf(t), 0, id); assert.equal(coat.getX(i), g.attributes.color.getX(i)); }
      if (lampOf(t) === SIGN) { assert.ok(isSign(id) || FESTIVE.has(BUILDINGS[id].role) && Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > 0.98, id); assert.equal(surfaceOf(t), 0, id); if (roleOf(t)) both++; }
    }
  }
  assert.ok(both > 50, 'some lit signs take paint');
});

test('the plain copies for far away and for slow machines carry whole tags, windows and signs among them', () => {
  for (const id of [...PAINTED, 'heated_house'] as const) for (const cell of [0.045, 0.12]) {
    const g = buildingShape(id).body, far = version(g, cell).attributes.aGlow, known = new Set(g.attributes.aGlow.array), had = new Set(Array.from(known, lampOf)), left = new Set<number>();
    for (let i = 0; i < far.count; i += 3) { const t = far.getX(i); assert.ok(known.has(t) && far.getX(i + 1) === t && far.getX(i + 2) === t, id); left.add(lampOf(t)); }
    if (had.has(SIGN)) assert.ok(left.has(SIGN), `${id} at ${cell}`);
  }
  for (const id of BARRIER_IDS) for (const gate of [false, true]) { const g = barrierShape(id, gate).body.attributes.aGlow; for (let i = 0; i < g.count; i++) assert.equal(lampOf(g.getX(i)), 0, id); }
});
test('from afar a window keeps all of its panes and a bare tree its limbs', () => {
  const across = (g: THREE.BufferGeometry, end = g.attributes.position.count) => { const p = g.attributes.position; let sum = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < end; i += 3) { if (lampOf(g.attributes.aGlow.getX(i)) !== WINDOW) continue; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); sum += b.cross(c).length() / 2; } return sum; };
  for (const id of ['washrooms', 'restroom', 'gift_shop', 'cafeteria', 'lighthouse', 'nursery'] as const) for (const cell of [0.045, 0.105]) { const g = buildingShape(id).body; assert.ok(across(version(g, cell)) > across(g) * (cell < 0.1 ? 0.9 : 0.6), `${id} at ${cell}`); }      // the gleams, and slits no wider than a dot, may go
  for (const id of ['oak', 'maple'] as const) { const g = version(propShape(id, 0, 'winter'), 0.05), p = g.attributes.position; let limbs = 0; for (let i = 0; i < g.userData.seen; i++) if (p.getY(i) > 0.5 && p.getY(i) < 0.95) limbs++; assert.ok(limbs > 300, `${id} ${limbs}`); }
});

test('signs, fountains, the hot spring and the gazebo have light of their own after dark, and all of it lies near the thing it belongs to', () => {
  for (const id of ['exhibit_sign', 'welcome_arch', 'hot_spring', 'treetop_tower', 'whale_fountain', 'gazebo', 'butterfly_dome', 'show_stadium'] as const) assert.ok(lightsOf(id).some(l => l.reach > 1), id);
  assert.ok(lightsOf('whale_fountain').some(l => l.cool) && !lightsOf('gift_shop').some(l => l.cool)); assert.ok(lightsOf('welcome_arch').filter(l => l.size).length >= 12, 'bulbs along the arch');
  for (const id of BUILDING_IDS) { const s = buildingShape(id), box = s.body.boundingBox!.clone(); for (const g of [s.glow, s.glass, s.spin]) if (g) { g.computeBoundingBox(); box.union(g.boundingBox!); } for (const l of lightsOf(id)) if (l.size && l.size < 1) assert.ok(l.x > box.min.x - 0.2 && l.x < box.max.x + 0.2 && l.y < box.max.y + 0.2 && l.z > box.min.z - 0.2 && l.z < box.max.z + 0.5, `${id}: a bulb hangs on something`); }
  // The bulbs of a shop hang from its own eaves, not from the parasols in front.
  assert.ok(lightsOf('rainforest_cafe').filter(l => l.size === 0.2).every(l => l.z < 0.4));
  for (const id of ['exhibit_sign', 'welcome_arch'] as const) assert.ok(Array.from(buildingShape(id).body.attributes.aGlow.array).some(t => lampOf(t) === SIGN && roleOf(t)), `${id}: the painted board is lit`);
});

test('the eye loses color only after dark, and steam and spring follow the light', () => {
  const s = new Stage(createSim(creativeZoo()), true), u = s.shade.mood; assert.equal(u.uDusk.value, 0); assert.deepEqual(u.uTone.value.toArray(), [1, 1, 1]);
  for (const [id, L] of Object.entries(LOOKS)) assert.equal(L.dusk > 0, id === 'evening');
  s.mood.set('evening', true); assert.ok(u.uDusk.value > 0.1 && u.uTone.value.x < 0.7 && u.uTone.value.x < u.uTone.value.z); s.mood.set('day', true); assert.equal(u.uDusk.value, 0); assert.deepEqual(u.uTone.value.toArray(), [1, 1, 1]); s.dispose();
  // One uniform, one object: what the mood writes is what the spring reads.
  const w = warmthUniforms(u); for (const k of Object.keys(w) as (keyof typeof w)[]) assert.equal(w[k], u[k]);
});

test('a painted board is there from both sides, however plain the copy', () => {
  for (const id of ['exhibit_sign', 'welcome_arch'] as const) for (const cell of [0, 0.02, 0.045]) {
    const full = buildingShape(id).body, g = cell ? version(full, cell) : full, mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), { w, h, y, z } = LETTERING[id];
    for (const side of [1, -1]) for (let i = 0; i < 9; i++) { const from = new THREE.Vector3((i / 8 - 0.5) * w * 0.9, y + ((i % 3) / 2 - 0.5) * h * 0.8, 3 * side), hit = new THREE.Raycaster(from, new THREE.Vector3(0, 0, -side)).intersectObject(mesh)[0]; assert.ok(hit && Math.abs(hit.point.z * side - z) < 0.01, `${id} ${cell} ${side}`); }
  }
});
