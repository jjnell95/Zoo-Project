// One number on every face, read by three: the grain of its material, the lamps of the evening and the paint of the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BARRIER_IDS, BUILDINGS, BUILDING_IDS } from '../src/content/index.ts';
import { PAINTED } from '../src/content/paints.ts';
import { GLSL_TAG, GLSL_UNTAG, SIGN, WINDOW, lampOf, paintMark, roleOf, setLamp, setPaint, setSurface, surfaceOf, toneOf, type Lamp, type Role } from '../src/render/surface-tag.ts';
import { C } from '../src/render/models-parts.ts';
import { paintedColors } from '../src/render/models-paint.ts';
import { version } from '../src/render/view-lite.ts';
import { isSign } from '../src/sim/signs.ts';
import { FESTIVE, barrierShape, buildingShape } from '../src/render/view-objects.ts';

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
  let both = 0;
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
