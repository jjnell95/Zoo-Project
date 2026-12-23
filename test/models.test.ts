import test from 'node:test'; import assert from 'node:assert/strict'; import type * as THREE from 'three';
import { propModel, buildingModel, barrierModel, itemModel } from '../src/render/models.ts';
import { barrierHeight } from '../src/render/models-barriers.ts';
import { PROP_IDS, BUILDING_IDS, BARRIER_IDS } from '../src/content/ids.ts';
import { PROPS } from '../src/content/props.ts'; import { BUILDINGS } from '../src/content/buildings.ts';
const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
const tris = (g?: THREE.BufferGeometry) => (g ? g.attributes.position.count / 3 : 0);
const sound = (g: THREE.BufferGeometry, name: string) => {
  assert.ok(tris(g) >= 1, `${name} is empty`); assert.ok(g.attributes.color, `${name} has no colour`); assert.ok(g.attributes.normal, `${name} has no normals`);
  for (const k of ['position', 'color'] as const) assert.ok((g.attributes[k].array as Float32Array).every(Number.isFinite), `${name} has a broken ${k}`);
};
const sum = (g: THREE.BufferGeometry) => { let h = g.attributes.position.count; for (const k of ['position', 'color']) for (const v of g.attributes[k].array) h = Math.imul(h ^ Math.round(v * 1e4), 16777619); return h >>> 0; };

test('every plant and rock matches its height, stays on its plot and keeps to a budget', () => {
  for (const id of PROP_IDS) for (const v of [0, 1, 2]) for (const s of SEASONS) {
    const g = propModel(id, v, s), b = g.boundingBox!, name = `${id} ${v} ${s}`, n = tris(g), reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
    sound(g, name); assert.ok(Math.abs(b.max.y - PROPS[id].height) < 1e-4, `${name} height ${b.max.y}`);
    assert.ok(b.min.y > -0.08, `${name} sinks to ${b.min.y}`); assert.ok(reach <= (PROPS[id].size === 2 ? 0.601 : 0.461), `${name} reaches ${reach}`);
    assert.ok(n >= 24 && n <= 700, `${name} has ${n} triangles`);
  }
});
test('variants differ, and any variant number is accepted', () => {
  for (const id of PROP_IDS) assert.equal(new Set([0, 1, 2].map(v => sum(propModel(id, v, 'summer')))).size, 3, id);
  assert.equal(sum(propModel('oak', 4, 'summer')), sum(propModel('oak', 1, 'summer'))); assert.equal(sum(propModel('oak', -1, 'summer')), sum(propModel('oak', 2, 'summer')));
});
test('deciduous trees turn four times a year, rocks never do', () => {
  for (const id of ['oak', 'maple', 'birch', 'willow', 'larch', 'ginkgo', 'berry_bush'] as const) assert.equal(new Set(SEASONS.map(s => sum(propModel(id, 0, s)))).size, 4, id);
  for (const id of ['boulder', 'sandstone_slab', 'basalt_columns', 'ice_slab', 'termite_mound'] as const) assert.equal(new Set(SEASONS.map(s => sum(propModel(id, 1, s)))).size, 1, id);
});
test('buildings fill their footprint and no more', () => {
  for (const id of BUILDING_IDS) {
    const m = buildingModel(id), d = BUILDINGS[id]; let top = 0, count = 0;
    for (const [part, g] of Object.entries(m)) { if (!g) continue; sound(g, `${id} ${part}`); const b = g.boundingBox!; top = Math.max(top, b.max.y); count += tris(g);
      assert.ok(b.min.x > -d.w / 2 - 0.04 && b.max.x < d.w / 2 + 0.04, `${id} ${part} x ${b.min.x}..${b.max.x}`); assert.ok(b.min.z > -d.d / 2 - 0.04 && b.max.z < d.d / 2 + 0.04, `${id} ${part} z ${b.min.z}..${b.max.z}`); assert.ok(b.min.y > -0.05, `${id} ${part} sinks`); }
    assert.ok(Math.abs(top - d.height) <= Math.max(0.05, d.height * 0.15), `${id} is ${top.toFixed(2)} tall, not ${d.height}`);
    assert.ok(count >= 100 && count <= 2100, `${id} has ${count} triangles`);
  }
  assert.ok(buildingModel('carousel').spin, 'the carousel turns'); assert.ok(buildingModel('lamp').glow, 'the lamp lights');
});
test('barriers run edge to edge, stand to height, and every one has a gate', () => {
  for (const id of BARRIER_IDS) for (const gate of [false, true]) {
    const m = barrierModel(id, gate), b = m.body.boundingBox!, name = `${id}${gate ? ' gate' : ''}`; sound(m.body, name);
    assert.ok(b.min.x <= -0.5 && b.min.x > -0.72 && b.max.x >= 0.5 && b.max.x < 0.72, `${name} x ${b.min.x}..${b.max.x}`); assert.ok(b.max.z < 0.52 && b.min.z > -0.52, `${name} z`);
    if (!gate) { if (id === 'moat') { assert.ok(b.max.y < 0.2, 'the moat hides'); assert.ok(b.min.y < -0.4, 'the moat has a wall to line'); } else assert.ok(Math.abs(b.max.y - barrierHeight(id)) < 0.05, `${name} height ${b.max.y}`); }
    assert.ok(tris(m.body) <= (gate ? 620 : 400), `${name} has ${tris(m.body)} triangles`);
  }
  assert.ok(barrierModel('glass_wall', false).glass && barrierModel('tank_glass', true).glass);
});
test('items are small and whole', () => { for (const id of ['food_pile', 'crate', 'balloon'] as const) { const g = itemModel(id); sound(g, id); assert.ok(g.boundingBox!.max.y < 0.45 && g.boundingBox!.min.y > -0.02, id); } });
