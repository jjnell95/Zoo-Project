import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { propModel, buildingModel, barrierModel, itemModel } from '../src/render/models.ts';
import { barrierHeight } from '../src/render/models-barriers.ts'; import { SEATS } from '../src/render/models-seats.ts'; import { joints } from '../src/render/models-rocks.ts';
import { RATIONS, type Ration } from '../src/content/rations.ts';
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
    assert.ok(b.min.y > -0.08, `${name} sinks to ${b.min.y}`); assert.ok(reach <= (PROPS[id].size === 2 ? 0.681 : id === 'date_palm' ? 0.661 : 0.521), `${name} reaches ${reach}`);
    assert.ok(n >= 24 && n <= (/topiary|flower/.test(id) ? 1900 : id === 'baobab' ? 1250 : 900), `${name} has ${n} triangles`);
  }
});
test('variants differ, and any variant number is accepted', () => {
  for (const id of PROP_IDS) assert.equal(new Set([0, 1, 2].map(v => sum(propModel(id, v, 'summer')))).size, 3, id);
  assert.equal(sum(propModel('oak', 4, 'summer')), sum(propModel('oak', 1, 'summer'))); assert.equal(sum(propModel('oak', -1, 'summer')), sum(propModel('oak', 2, 'summer')));
});
test('a fallen log has two open ends, an inner wall and a separate layer of bark', () => {
  const ray = new THREE.Raycaster();
  for (const v of [0, 1, 2]) {
    const log = new THREE.Mesh(propModel('hollow_log', v, 'summer'), new THREE.MeshBasicMaterial());
    const centre = new THREE.Vector3(0, PROPS.hollow_log.height * .38, 0);
    for (const side of [-1, 1]) {
      ray.set(centre, new THREE.Vector3(side, 0, 0));
      assert.equal(ray.intersectObject(log).length, 0, 'the passage is clear');
      // The visible surface must face the eye from either side of the wall.
      ray.set(centre, new THREE.Vector3(0, 0, side));
      const inside = ray.intersectObject(log)[0];
      ray.set(centre.clone().setZ(side), new THREE.Vector3(0, 0, -side));
      const outside = ray.intersectObject(log)[0];
      assert.ok(inside && outside, 'both sides accept light');
      assert.ok(inside.distance > .05 && 1 - outside.distance > inside.distance + .01);
    }
    log.geometry.dispose();
    log.material.dispose();
  }
});

test('deciduous trees turn four times a year, rocks never do', () => {
  for (const id of ['oak', 'maple', 'birch', 'willow', 'larch', 'ginkgo', 'berry_bush', 'bald_cypress', 'azalea'] as const) assert.equal(new Set(SEASONS.map(s => sum(propModel(id, 0, s)))).size, 4, id);
  for (const id of ['boulder', 'sandstone_slab', 'basalt_columns', 'ice_slab', 'termite_mound', 'spire', 'erratic', 'geode', 'ammonite'] as const) assert.equal(new Set(SEASONS.map(s => sum(propModel(id, 1, s)))).size, 1, id);
});
test('basalt columns share every joint and leave no gap between them', () => {
  const sites: [number, number][] = []; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) sites.push([0.2 * (p + q / 2) + Math.sin(p * 7 + q) * 0.04, 0.173 * q + Math.cos(q * 5 + p) * 0.04]);
  const cells = joints(sites, 0.3), area = (r: [number, number][]) => Math.abs(r.reduce((a, p, i) => { const n = r[(i + 1) % r.length]; return a + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
  cells.forEach(({ rim, next }, i) => {
    assert.ok(rim.length >= 4 && rim.length <= 12 && area(rim) > 0.01, `cell ${i} has ${rim.length} sides`); assert.equal(next.length, rim.length);
    for (const p of rim) assert.ok(Math.hypot(p[0] - sites[i][0], p[1] - sites[i][1]) <= 0.3001, `cell ${i} strays`);
    next.forEach((j, e) => { if (j < 0) return; const a = rim[e], b = rim[(e + 1) % rim.length], back = cells[j].next.indexOf(i); assert.ok(back >= 0, `${j} does not know ${i}`); const c = cells[j].rim[back], d = cells[j].rim[(back + 1) % cells[j].rim.length]; assert.ok(Math.hypot(a[0] - d[0], a[1] - d[1]) < 1e-9 && Math.hypot(b[0] - c[0], b[1] - c[1]) < 1e-9, `${i} and ${j} do not meet`); });
  });
  assert.ok(cells[12].next.every(j => j >= 0), 'the middle cell is hemmed in'); assert.ok(cells[0].next.some(j => j < 0), 'a corner cell faces the open');
  // Moss and lichen belong to a variant, never to a season, and each variant keeps to the budget of the stand it replaced.
  for (const v of [0, 1, 2]) assert.ok(tris(propModel('basalt_columns', v, 'summer')) <= 870, `basalt ${v}`);
});
/** How far past its footprint a shape goes, low down where people walk and up where only a sign can hang over. */
const past = (m: Record<string, THREE.BufferGeometry | undefined>, w: number, d: number) => { let low = 0, high = 0; for (const g of Object.values(m)) { if (!g) continue; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = Math.max(Math.abs(p.getX(i)) - w / 2, Math.abs(p.getZ(i)) - d / 2); if (p.getY(i) < 0.8) low = Math.max(low, o); else high = Math.max(high, o); } } return { low, high }; };
test('buildings fill their footprint and keep out of the neighbors\' way', () => {
  for (const id of BUILDING_IDS) {
    const m = buildingModel(id), d = BUILDINGS[id], { low, high } = past(m, d.w, d.d); let top = 0, count = 0, wide = 0;
    for (const [part, g] of Object.entries(m)) { if (!g) continue; sound(g, `${id} ${part}`); const b = g.boundingBox!; top = Math.max(top, b.max.y); count += tris(g); wide = Math.max(wide, (b.max.x - b.min.x) / d.w, (b.max.z - b.min.z) / d.d); assert.ok(b.min.y > -0.07, `${id} ${part} sinks to ${b.min.y}`); }
    // The front gate alone is drawn wider than it is: a ticket booth either side of the way in.
    assert.ok(low < (id === 'entrance' ? 0.26 : 0.18), `${id} is ${low.toFixed(2)} over its edge at the bottom`); assert.ok(high < 0.36, `${id} hangs ${high.toFixed(2)} over the next tile`); if (!d.onPath && d.w * d.d > 1) assert.ok(wide > 0.85, `${id} is lost on its plot`);
    assert.ok(Math.abs(top - d.height) <= 0.06, `${id} is ${top.toFixed(2)} tall, not ${d.height}`);
    assert.ok(count >= 100 && count <= (d.w * d.d >= 9 || id === 'entrance' ? 14000 : d.w * d.d >= 4 ? 10000 : 5000), `${id} has ${count} triangles`);
  }
  assert.ok(buildingModel('carousel').spin, 'the carousel turns'); assert.ok(buildingModel('lamp').glow, 'the lamp lights');
});
test('there is a seat drawn wherever somebody is sat down', () => {
  for (const [id, seats] of Object.entries(SEATS) as [keyof typeof BUILDINGS, NonNullable<(typeof SEATS)[keyof typeof SEATS]>][]) {
    const d = BUILDINGS[id], m = buildingModel(id), P: number[][] = []; for (const g of [m.body, m.spin]) if (g) { const a = g.attributes.position; for (let i = 0; i < a.count; i += 3) P.push([0, 1, 2].map(k => (a.getComponent(i, k) + a.getComponent(i + 1, k) + a.getComponent(i + 2, k)) / 3)); }
    assert.ok(seats.length >= Math.min(8, d.capacity! * 2), `${id} seats ${seats.length}`);
    for (const s of seats) { assert.ok(Math.abs(s.x) < d.w / 2 && Math.abs(s.z) < d.d / 2, `${id} seat off the plot`); if (s.sit) assert.ok(P.some(p => Math.hypot(p[0] - s.x, p[2] - s.z) < 0.24 && Math.abs(p[1] - s.y) < 0.09), `${id} has nothing under ${s.x.toFixed(2)}, ${s.y.toFixed(2)}, ${s.z.toFixed(2)}`); }
  }
});
test('barriers run edge to edge, stand to height, and every one has a gate', () => {
  for (const id of BARRIER_IDS) for (const gate of [false, true]) {
    const m = barrierModel(id, gate), b = m.body.boundingBox!, name = `${id}${gate ? ' gate' : ''}`; sound(m.body, name);
    assert.ok(b.min.x <= -0.5 && b.min.x > -0.72 && b.max.x >= 0.5 && b.max.x < 0.72, `${name} x ${b.min.x}..${b.max.x}`); assert.ok(b.max.z < 0.52 && b.min.z > -0.52, `${name} z`);
    if (!gate) { if (id === 'moat') { assert.ok(b.max.y < 0.2, 'the moat hides'); assert.ok(b.min.y < -0.4, 'the moat has a wall to line'); } else assert.ok(Math.abs(b.max.y - barrierHeight(id)) < 0.05, `${name} height ${b.max.y}`); }
    assert.ok(tris(m.body) <= (gate ? 1200 : 820), `${name} has ${tris(m.body)} triangles`);
  }
  assert.ok(barrierModel('glass_wall', false).glass && barrierModel('tank_glass', true).glass);
});
test('what the animals play with is weathered: no paint on it is louder than a coat', () => {
  const srgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (const id of ['toy_ball', 'puzzle_feeder', 'scent_post', 'float_toy', 'climbing_frame', 'current_jet', 'basking_lamp', 'tire_swing'] as const) {
    const c = buildingModel(id).body!.attributes.color; let loud = 0;
    for (let i = 0; i < c.count; i += 3) { const q = [srgb(c.getX(i)), srgb(c.getY(i)), srgb(c.getZ(i))]; loud = Math.max(loud, Math.max(...q) - Math.min(...q)); }
    // Bright enough to be told from timber and rope at a distance, and no brighter than that.
    assert.ok(loud < 0.56, `${id} has a paint of chroma ${loud.toFixed(2)}`); if (id !== 'tire_swing') assert.ok(loud > 0.3, `${id} has lost its colour altogether`);
  }
});
test('items are small and whole', () => { for (const id of [...(Object.keys(RATIONS) as Ration[]), 'crate', 'balloon'] as const) { const g = itemModel(id); sound(g, id); assert.ok(g.boundingBox!.max.y < 0.45 && g.boundingBox!.min.y > -0.02, id); } });
