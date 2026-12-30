import { waterDepth, soilType } from '../src/content/terrain.ts';
import { WATER_DROP } from '../src/core/types.ts';
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import type { World, Sim, Animal } from '../src/core/types.ts'; import { edgeCount, groundY, hEdge, vEdge, edgeInfo } from '../src/core/grid.ts'; import { BARRIER_IDS, TERRAIN_IDS } from '../src/content/ids.ts';
import { buildChunk, ditchDepth, ditches, MOAT_DEPTH, moatSides, reliefY, soilY, shoreDistance, slabOutline, waterness, nearWater, type Relief } from '../src/render/view-relief.ts';
import { enterTank, hitBox, hitGround, nearestEdge, type Beam } from '../src/render/view-pick.ts'; import { MAX_SPAN, MIN_SPAN, Rig } from '../src/render/view-camera.ts';
import { noiseAt, smoothNoiseAt, warp, fray, SHORE_REACH, GLSL_NOISE, packState, plantSeason, seasonWeights, snowCover } from '../src/render/view-shade.ts'; import { Brink, stepBack } from '../src/render/view-brink.ts'; import { Sun } from '../src/render/view-light.ts'; import { barrierMatrix } from '../src/render/view-objects.ts';

const MOAT = BARRIER_IDS.indexOf('moat') + 1, FRESH = TERRAIN_IDS.indexOf('fresh');
const land = (w = 20, h = 18): World => ({ w, h, heights: new Uint8Array((w + 1) * (h + 1)).fill(2), terrain: new Uint8Array(w * h), path: new Uint8Array(w * h), barrier: new Uint8Array(edgeCount(w, h)), barrierCond: new Uint8Array(edgeCount(w, h)).fill(100), litter: new Uint8Array(w * h), owned: new Uint8Array(w * h).fill(1) });
const relief = (world: World): Relief => ({ world, exhibitAt: new Int32Array(world.w * world.h), tank: new Uint8Array(world.w * world.h), built: new Int32Array(world.w * world.h) });
const bumpy = () => { const w = land(); for (let y = 0; y <= w.h; y++) for (let x = 0; x <= w.w; x++) w.heights[y * (w.w + 1) + x] = Math.round(2 + 2 * Math.sin(x * 0.45) * Math.cos(y * 0.5)); return w; };
/** A yard with a moat all round, tiles x0..x1-1 by y0..y1-1. */
const yard = (x0 = 4, y0 = 4, x1 = 10, y1 = 9) => { const w = land(), r = relief(w); for (let x = x0; x < x1; x++) w.barrier[hEdge(w, x, y0)] = w.barrier[hEdge(w, x, y1)] = MOAT; for (let y = y0; y < y1; y++) w.barrier[vEdge(w, x0, y)] = w.barrier[vEdge(w, x1, y)] = MOAT; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) r.exhibitAt[y * w.w + x] = 1; return { w, r }; };

test('a click lands on the ground under it from every rotation, zoom and slope', () => {
  const w = bumpy(), rig = new Rig(w.w, w.h, 1), p = new THREE.Vector3(); rig.resize(1280, 800); let tried = 0;
  for (let rot = 0; rot < 4; rot++) for (const span of [9, 24, 60]) {
    rig.place(9, 8, span, rot);
    for (let i = 0; i < 40; i++) {
      const x = 1 + (i * 7.31) % 17, y = 1 + (i * 3.77) % 15, up = groundY(w, x, y); p.set(x, up, y).project(rig.camera); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
      const o = rig.camera.position.clone().addScaledVector(rig.right, p.x * span / 2).addScaledVector(rig.up, p.y * span / rig.aspect / 2), d = rig.toEye.clone().negate(), hit = hitGround(w, { ox: o.x, oy: o.y, oz: o.z, dx: d.x, dy: d.y, dz: d.z })!; tried++;
      // Another slope may stand in front of the point. If not, the answer has to be exact.
      const front = hit.t < p.set(x, up, y).sub(o).dot(d) - 0.02; if (!front) assert.ok(Math.hypot(hit.x - x, hit.y - y) < 0.02, `rot ${rot} span ${span} ${x},${y} got ${hit.x},${hit.y}`);
    }
  }
  assert.ok(tried > 200);
});
test('a beam that misses the map still gives a point beside it', () => { const h = hitGround(land(), { ox: -30, oy: 20, oz: 5, dx: 0.6, dy: -0.8, dz: 0 })!; assert.ok(h.x < 0 && Math.abs(h.up - 1) < 0.01); });
test('tanks are entered through the top or the side, whichever the beam meets first', () => {
  const w = { w: 20, h: 18 }, tiles = new Set([5 * 20 + 5, 5 * 20 + 6]), b: Beam = { ox: 0, oy: 10, oz: 5.5, dx: 0.6, dy: -0.8, dz: 0 }, over = enterTank(b, w, tiles, 6, 12)!;
  assert.equal(over.tile, 5 * 20 + 5); assert.ok(Math.abs(over.x - 5) < 0.06); assert.equal(enterTank(b, w, new Set([0]), 6, 12), null);
});
test('boxes are hit from outside, from within and not at all', () => { const b: Beam = { ox: 0, oy: 5, oz: 0, dx: 0, dy: -1, dz: 0 }; assert.equal(hitBox(b, -1, 0, -1, 1, 2, 1), 3); assert.equal(hitBox({ ...b, oy: 1 }, -1, 0, -1, 1, 2, 1), 0); assert.equal(hitBox({ ...b, ox: 4 }, -1, 0, -1, 1, 2, 1), -1); });
test('nearest edge picks the closest side and stays on the map', () => { const w = { w: 7, h: 5 }; assert.equal(nearestEdge(w, 3.5, 2.1), hEdge(w, 3, 2)); assert.equal(nearestEdge(w, 3.9, 2.5), vEdge(w, 4, 2)); assert.equal(nearestEdge(w, -3, 2.5), vEdge(w, 0, 2)); assert.equal(nearestEdge(w, 3.5, 99), hEdge(w, 3, 5)); });

test('dragging moves the land with the hand, and the view never leaves the map', () => {
  const rig = new Rig(20, 18, 1), p = new THREE.Vector3(); rig.resize(1000, 600); rig.place(10, 9, 20, 1); p.set(10, 1, 9).project(rig.camera); const x0 = p.x, y0 = p.y; rig.pan(50, -30); p.set(10, 1, 9).project(rig.camera);
  assert.ok(Math.abs((p.x - x0) * 500 - 50) < 0.01); assert.ok(Math.abs((p.y - y0) * 300 - 30) < 0.01); rig.pan(1e6, 1e6); assert.ok(rig.x >= 0 && rig.x <= 20 && rig.y >= 0 && rig.y <= 18);
});
test('zooming keeps the point under the cursor and respects its limits', () => {
  const rig = new Rig(48, 48, 1); rig.resize(1200, 800); rig.place(24, 24, 30); const a = rig.plane(0.4, -0.3); rig.zoomBy(1.7, 0.4, -0.3); for (let i = 0; i < 90; i++) rig.update(1 / 60); const b = rig.plane(0.4, -0.3); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6);
  rig.zoomBy(1e9); for (let i = 0; i < 200; i++) rig.update(1 / 60); assert.equal(rig.span, MIN_SPAN); rig.zoomBy(1e-9); for (let i = 0; i < 200; i++) rig.update(1 / 60); assert.equal(rig.span, MAX_SPAN); rig.zoomBy(NaN); rig.update(0.1); assert.equal(rig.span, MAX_SPAN);
});
test('four quarter turns come home, and turns can be chained mid-spin', () => { const rig = new Rig(20, 20, 0), yaw = rig.yaw; for (let i = 0; i < 4; i++) { const was = rig.yaw; rig.rotate(1); rig.update(0.1); assert.ok(rig.yaw < was, 'always onward'); } for (let i = 0; i < 60; i++) rig.update(1 / 30); assert.equal(rig.rot, 0); assert.ok(Math.abs(Math.sin(rig.yaw - yaw)) < 1e-9 && !rig.moving); });
test('focus glides there, follow keeps up, reduced motion jumps', () => {
  const rig = new Rig(40, 40, 1); rig.resize(900, 600); rig.focus(30, 2, 8, 15); for (let i = 0; i < 90; i++) rig.update(1 / 60); const p = new THREE.Vector3(30, 2, 8).project(rig.camera); assert.ok(Math.abs(p.x) < 1e-6 && Math.abs(p.y) < 1e-6 && rig.span === 15);
  for (let i = 0; i < 240; i++) { rig.follow({ x: 12, up: 1, y: 20 }); rig.update(1 / 60); } p.set(12, 1, 20).project(rig.camera); assert.ok(Math.hypot(p.x, p.y) < 1e-3); rig.follow(null); rig.still = true; rig.focus(5, 1, 5); assert.ok(!rig.moving && Math.abs(rig.x - 5) < 1e-9);
});

test('ground chunks close without cracks and never face down', () => {
  const w = bumpy(), r = relief(w); for (const i of [5 * 20 + 6, 5 * 20 + 7, 6 * 20 + 6]) w.terrain[i] = FRESH; w.barrier[hEdge(w, 12, 9)] = w.barrier[vEdge(w, 12, 9)] = MOAT; r.exhibitAt[9 * 20 + 12] = 1; w.path.fill(1, 14 * 20 + 2, 14 * 20 + 9);
  const seen = new Map<string, number>(), key = (a: number[], b: number[]) => { const k = [a, b].map(v => v.map(n => Math.round(n * 1e4)).join()).sort(); return k.join('|'); };
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const t = buildChunk(r, cx, cy); assert.ok(t.n % 3 === 0);
    for (let i = 0; i < t.n; i += 3) { if (t.mat[i * 4] !== 0) { continue; } assert.ok(t.nor[i * 4 + 1] >= 0, 'soil faces up'); const v = [0, 1, 2].map(k => [...t.pos.subarray((i + k) * 3, (i + k) * 3 + 3)]); for (let k = 0; k < 3; k++) { const e = key(v[k], v[(k + 1) % 3]); seen.set(e, (seen.get(e) ?? 0) + 1); } }
  }
  // Every soil edge is shared by two triangles, except on the map rim and along the lip of a ditch, where a wall takes over.
  for (const [e, n] of seen) { if (n === 2) continue; const [a, b] = e.split('|').map(s => s.split(',').map(Number)), rim = (k: number, m: number) => a[k] === b[k] && (a[k] === 0 || a[k] === m * 1e4), near = (v: number[]) => Math.hypot(v[0] / 1e4 - 12.5, v[2] / 1e4 - 9.5) < 2.2; assert.ok(n === 1 && (rim(0, 20) || rim(2, 18) || (near(a) && near(b))), `crack at ${e} x${n}`); }
});
test('land is lit as it rolls: no hard line where a rise begins, and flat ground stays flat', () => {
  const w = land(); for (let y = 0; y <= w.h; y++) for (let x = 8; x <= w.w; x++) w.heights[y * (w.w + 1) + x] = 3;                // one level up from x = 8 on, so the slope is the tile 7..8
  const t = buildChunk(relief(w), 0, 0), at = new Map<string, Set<number>>(); for (let i = 0; i < t.soil; i++) { const k = `${t.pos[i * 3]},${t.pos[i * 3 + 2]}`; (at.get(k) ?? at.set(k, new Set()).get(k)!).add(t.nor[i * 4]); }
  for (const [k, v] of at) assert.equal(v.size, 1, `one light at ${k}`); const lean = (x: number) => [...at.get(`${x},4`)!][0]; assert.equal(lean(3), 0); assert.ok(lean(7) < -20 && lean(8) < -20, 'the rise leans back to the west');
});
test('a pond beside a rise is lit like the land round it: one light at every point, and the bank still leans to the water', () => {
  const w = land(); for (let y = 0; y <= w.h; y++) for (let x = 8; x <= w.w; x++) w.heights[y * (w.w + 1) + x] = 4;
  for (let y = 3; y < 7; y++) w.terrain[y * w.w + 9] = w.terrain[y * w.w + 10] = FRESH;
  const r = relief(w), t = buildChunk(r, 0, 0), at = new Map<string, Set<string>>(); let banks = 0;
  for (let i = 0; i < t.soil; i++) { const k = `${t.pos[i * 3]},${t.pos[i * 3 + 2]}`; (at.get(k) ?? at.set(k, new Set()).get(k)!).add(`${t.nor[i * 4]},${t.nor[i * 4 + 1]},${t.nor[i * 4 + 2]}`); }
  for (const [k, v] of at) assert.equal(v.size, 1, `one light at ${k}`);
  const lean = (x: number, z: number) => Number([...at.get(`${x},${z}`)!][0].split(',')[0]);
  assert.equal(lean(8, 5), lean(8, 12), 'a finely cut tile and a fan agree on the same slope'); assert.ok(lean(8, 5) < -20); assert.equal(lean(13, 12), 0);
  for (let z = 3; z <= 7; z += 0.25) for (let x = 9; x <= 12; x += 0.25) { const a = waterness(r, x, z), fall = waterness(r, x + 0.25, z) - waterness(r, x - 0.25, z); if (a > 0.3 && a < 0.9 && Math.abs(fall) > 0.25) { banks++; assert.ok(lean(x, z) * fall > 0, `the bank at ${x},${z} leans down to the water`); } }
  assert.ok(banks > 3);
});
test('belly contact follows the rendered triangles, from a dry ridge to a pond bed', () => {
  const w = bumpy(), r = relief(w);
  for (let y = 3; y < 7; y++) for (let x = 4; x < 9; x++) w.terrain[y*w.w+x] = FRESH;
  const t = buildChunk(r, 0, 0), p = t.pos;
  for (let i = 0; i < t.soil*3; i += 9) {
    // Take an interior point of each face, including subdivided banks.
    const at = (axis: number) => .24*p[i+axis] + .35*p[i+3+axis] + .41*p[i+6+axis];
    const x = at(0), z = at(2);
    assert.ok(Math.abs(soilY(w, x, z, r) - at(1)) < 1e-5, `surface at ${x}, ${z}`);
    assert.ok(soilY(w, x, z, r, .12) >= at(1) - 1e-5, 'immersed segments stay above the pond bed');
  }
});

test('a ford blends into the deep pool under a common water line, without changing shore or salinity', () => {
  const w = land(), r = relief(w), z = 7.5;
  for (const [shelf, pond, deep] of [['fresh_ford','fresh','fresh_pool'],['salt_shelf','salt','salt_pool']] as const) {
    w.terrain.fill(0);
    const paints = [shelf, pond, deep];
    let shore: number[] | undefined;
    for (const id of paints) {
      for (let y=0; y<w.h; y++) w.terrain.fill(TERRAIN_IDS.indexOf(id), y*w.w+3, (y+1)*w.w);
      const line = Array.from({length: 17}, (_, i) => waterness(r, 2+i/8,z));
      if (shore) assert.deepEqual(line, shore);
      shore = line;
      assert.equal(soilType(id), pond);
      assert.ok(Math.abs(groundY(w,7,z)-WATER_DROP-soilY(w,7,z,r)-waterDepth(id)) < 1e-6, id);
      assert.equal(soilY(w,1,z,r), groundY(w,1,z));
    }
    for (let i=0; i<w.terrain.length; i++) w.terrain[i]=TERRAIN_IDS.indexOf(i%w.w<8 ? shelf : deep);
    let prev=soilY(w,6,z,r);
    for (let x=6; x<=10; x+=.01) {
      const now=soilY(w,x,z,r);
      assert.ok(Math.abs(now-prev)<.019, 'no step between materials');
      prev=now;
    }
    r.tank.fill(2);
    assert.equal(soilY(w,8,z,r),groundY(w,8,z), 'aquarium substrate stays flat');
    r.tank.fill(0);
  }
});

test('water sinks its bed, dry land stays put', () => { const w = land(), r = relief(w); for (let y = 5; y < 9; y++) for (let x = 5; x < 9; x++) w.terrain[y * 20 + x] = FRESH; assert.ok(waterness(r, 7, 7) > 0.95 && waterness(r, 2, 2) === 0); assert.ok(reliefY(r, 7, 7, [], true) < 0.6 && nearWater(r, 4, 4) && !nearWater(r, 2, 2)); const s = shoreDistance(r); assert.ok(s[7 * 20 + 7] > s[5 * 20 + 5] && s[0] === 0); assert.deepEqual([...shoreDistance(relief(land()))].filter(Boolean), []); });
test('a moat is dug on the animals\' side only', () => { const { w, r } = yard(), e = hEdge(w, 6, 4); assert.deepEqual(moatSides(r, e), [false, true]); assert.equal(ditches(r, 6, 3).length, 0); assert.ok(Math.abs(ditchDepth(ditches(r, 6, 4), 6.5, 4.05) - MOAT_DEPTH) < 1e-9); assert.equal(ditchDepth(ditches(r, 6, 6), 6.5, 6.5), 0); assert.deepEqual(moatSides({ ...r, exhibitAt: new Int32Array(360) }, e), [true, true]); });
test('path slabs keep their outline in every arrangement of neighbours', () => { for (let m = 0; m < 256; m++) { const n = Array.from({ length: 8 }, (_, i) => !!(m >> i & 1)), o = slabOutline(n); assert.ok(o.length >= 4); let area = 0; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; area += a.ox * b.oy - b.ox * a.oy; assert.ok(a.ox > -1e-9 && a.ox < 1 + 1e-9 && a.oy > -1e-9 && a.oy < 1 + 1e-9); }); assert.ok(-area / 2 > 0.7 && -area / 2 <= 1 + 1e-9, `mask ${m} area ${area / 2}`); } });

test('seasons cross-fade and always add up', () => { for (let m = 0; m < 12; m += 0.13) { const w = seasonWeights(m); assert.ok(Math.abs(w.winter + w.spring + w.summer + w.autumn - 1) < 1e-9 && Object.values(w).every(v => v >= 0)); } assert.ok(seasonWeights(0.5).winter > 0.99 && seasonWeights(6.5).summer > 0.99 && seasonWeights(11.9).winter > 0.9); });
test('snow falls only where it should', () => { assert.ok(snowCover(0.5, 'continental') > snowCover(0.5, 'temperate')); assert.equal(snowCover(6, 'continental'), 0); assert.equal(snowCover(0.5, 'tropical'), 0); assert.ok(Math.abs(snowCover(11.9, 'temperate') - snowCover(0.01, 'temperate')) < 0.1); });
test('plants turn with the month and the climate', () => { assert.equal(plantSeason(9, 'temperate', 0), 'autumn'); assert.equal(plantSeason(0.5, 'tropical', 0), 'summer'); assert.notEqual(plantSeason(0.5, 'arid', 0), 'winter'); assert.equal(plantSeason(11.8, 'temperate', 0.4), 'winter'); });
test('packed state keeps condition and opacity apart', () => { for (const c of [0, 35, 60, 100]) for (const o of [0, 0.22, 0.5, 1]) { const v = Math.fround(packState(c, o)); assert.equal(Math.floor(v), Math.round(c / 10)); assert.ok(Math.abs((v % 1) / 0.99 - o) < 0.02); } });
test('noise repeats and stays in range', () => { for (const f of [noiseAt, smoothNoiseAt]) for (let i = 0; i < 50; i++) { const v = f(i * 0.77 - 9, i * 1.3, i % 4); assert.ok(v >= 0 && v <= 1); assert.ok(Math.abs(v - f(i * 0.77 - 9 + 64, i * 1.3 - 64, i % 4)) < 1e-9); assert.equal(f(i - 9, i * 3, i % 4), noiseAt(i - 9, i * 3, i % 4)); } });
test('the wobble of a shoreline bends without a kink, never folds the land, and never carries the middle of a tile across a straight bank', () => {
  assert.ok(SHORE_REACH > 0.4 && SHORE_REACH < 0.495); let far = 0, turn = 0, tight = 9;
  for (let i = 0; i < 6000; i++) {
    const x = (i * 0.618) % 61 - 7, y = (i * 0.377) % 53 - 5, [u, v] = warp(x, y), e = 1e-4, a = warp(x - e, y), b = warp(x + e, y), c = warp(x, y + e); far = Math.max(far, Math.abs(u - x), Math.abs(v - y));
    turn = Math.max(turn, Math.abs(a[0] + b[0] - 2 * u), Math.abs(a[1] + b[1] - 2 * v));          // a kink in the noise would show as a step in the slope
    tight = Math.min(tight, ((b[0] - u) * (c[1] - v) - (c[0] - u) * (b[1] - v)) / (e * e));          // below zero the land would be drawn inside out there
    for (const wet of [0, 0.2, 0.5, 0.8, 1]) { const f = fray(wet, x, y); assert.ok(Math.abs(f - wet) <= 0.0901 && (wet % 1 ? f > 0 && f < 1 && fray(wet + 0.01, x, y) > f : f === wet)); }
  }
  assert.ok(far < SHORE_REACH - 0.08 && far > 0.3, `moves by up to ${far}`); assert.ok(turn < 1e-5, `bends by ${turn}`); assert.ok(tight > 0.05, `squeezed to ${tight}`);
  const w = land(60, 50), r = relief(w), wet: number[] = []; for (let i = 0; i < w.w * w.h; i++) if ((i * 7919) % 13 < 3) { w.terrain[i] = FRESH; wet.push(i); }
  for (const i of wet) assert.ok(waterness(r, i % w.w + 0.5, ((i / w.w) | 0) + 0.5) > 0.3, `tile ${i}`);
  w.terrain.fill(0); for (let i = 0; i < w.w * w.h; i++) if (i % w.w >= 30) w.terrain[i] = FRESH; for (let y = 0; y < w.h; y++) assert.ok(waterness(r, 30.5, y + 0.5) > 0.5 && waterness(r, 29.5, y + 0.5) < 0.5 && waterness(r, 28.9, y + 0.5) === 0 && waterness(r, 31.1, y + 0.5) === 1, `row ${y}`);
  // The shader is written from the same tables: every number of the wobble appears in it.
  for (const n of ['0.43', '0.54', '1.37', '0.24', '3.7', '0.72']) assert.ok(GLSL_NOISE.includes(n), n); assert.ok(GLSL_NOISE.includes('vec4 nzs(') && GLSL_NOISE.includes('float fray('));
});

test('animals keep back from a ditch and are otherwise left alone', () => {
  const { w, r } = yard(), [dx, dy] = stepBack(r, 4.1, 6.5); assert.ok(4.1 + dx >= 4.55 && dy === 0); assert.deepEqual(stepBack(r, 7.5, 6.5), [0, 0]); assert.deepEqual(stepBack(r, 3.9, 6.5), [0, 0]); assert.deepEqual(stepBack(r, -4, 99), [0, 0]);
  const a = { id: 1, exhibit: 1, x: 4.1, y: 6.5, px: 4.1, py: 6.5 } as Animal, b = { ...a, id: 2, x: 7.5, px: 7.5 } as Animal, sim = { state: { world: w, animals: [a, b] } } as unknown as Sim, k = new Brink(sim, () => r), seen = k.update(1, 0.1);
  assert.notEqual(seen, sim); assert.equal(seen.state.world, w); assert.ok(seen.state.animals[0].x >= 4.55 && a.x === 4.1); assert.equal(seen.state.animals[1], b); assert.ok(Math.abs(k.at(a, 1)[0] - seen.state.animals[0].x) < 1e-9);
  w.barrier.fill(0); assert.equal(k.update(1, 0.1), sim);
});
test('barriers stand on both ends of a slope with upright posts', () => {
  const w = bumpy(), sim = { state: { world: w } } as unknown as Sim, m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const e of [hEdge(w, 5, 6), vEdge(w, 8, 3), hEdge(w, 0, 0), vEdge(w, 20, 17)]) for (const flip of [false, true]) { barrierMatrix(sim, e, m, 0, flip); const i = edgeInfo(w, e); for (const s of [-0.5, 0.5]) { v.set(s, 0, 0).applyMatrix4(m); assert.ok(Math.abs(v.y - groundY(w, v.x, v.z)) < 1e-3 && (i.horizontal ? v.z === i.y : v.x === i.x)); } v.set(0, 1, 0).transformDirection(m); assert.ok(v.y > 0.999 && m.determinant() > 0.99); }
});

/* The whole scene without a GPU: three.js only needs WebGL to draw. */
import { Stage } from '../src/render/view.ts'; import { createSim } from '../src/sim/sim.ts'; import { SANDBOX } from '../src/content/index.ts'; import { idx } from '../src/core/grid.ts';
const zoo = () => createSim({ scenario: { ...SANDBOX, size: [40, 40], seed: 3, setup: z => { z.path(z.entrance.x, z.entrance.y, z.entrance.x, 8, 'brick', 1); z.fence(5, 10, 8, 7, 'moat'); z.terrain(5, 10, 8, 7, 'savanna'); z.animals('zebra', 9, 13, 1, 2); z.fence(24, 10, 6, 5, 'tank_glass'); z.building('snack_kiosk', z.entrance.x + 1, 20, 1); z.scatter(6, 11, 5, 4, ['acacia', 'boulder'], 0.4); } }, zooName: 'Test', allResearch: true, freeBuild: true });
const shown = (s: Stage) => { let n = 0; s.scene.traverse(o => { if (o instanceof THREE.Mesh && o.visible) n++; }); return n; };
test('building picks agree with the current park before and after drawing edits, removal and undo',()=>{
  const sim=zoo(),stage=new Stage(sim,true);
  try{
    stage.rig.resize(1200,800);stage.rig.place(20,20,60);
    const draw=()=>stage.frame(.1,1,null,null);
    const hit=(x:number,y:number)=>stage.pickBuilding({ox:x+.5,oy:30,oz:y+.5,dx:0,dy:-1,dz:0},100,0,100)?.id;
    draw();
    const shop=sim.state.buildings.find(b=>b.def==='snack_kiosk')!;
    const {x,y,id}=shop;
    assert.equal(hit(x,y),id);
    assert.ok(sim.apply({type:'building',from:id,def:shop.def,x:30,y:32,rot:2}).ok);
    const moved=sim.state.buildings.find(b=>b.def===shop.def)!;
    for(let i=0;i<2;i++){
      assert.equal(hit(x,y),undefined);
      assert.equal(hit(30,32),moved.id);
      draw();
    }
    assert.ok(sim.apply({type:'bulldoze',tiles:[idx(sim.state.world,30,32)],what:'buildings'}).ok);
    assert.equal(hit(30,32),undefined);draw();assert.equal(hit(30,32),undefined);
    assert.ok(sim.undo().ok);assert.equal(hit(30,32),moved.id);
    assert.ok(sim.undo().ok);assert.equal(hit(x,y),id);
    draw();assert.equal(hit(x,y),id);
  }finally{stage.dispose();}
});

test('a selected animal clears both sorts of obstruction without invalidating a settled view',()=>{
  const sim=zoo(),s=new Stage(sim,true),eye=new THREE.Vector3(0,1,1);
  try{
    s.rig.resize(1200,800);s.rig.place(20,20,60);s.frame(.1,1,null,null);
    const tree=sim.state.props.find(q=>q.def==='acacia')!;
    const shop=sim.state.buildings.find(b=>b.def==='snack_kiosk')!;
    const door=s.where({type:'building',id:shop.id},1)!;
    const frame=(selected:boolean)=>{
      const targets=selected?[{x:tree.x,y:0,z:tree.y-.5},{x:door.x,y:0,z:door.z-1.5}]:[];
      s.plants.clear(targets,eye,.1);
      s.houses.tick(sim,.1,false,targets,eye);
      return [s.plants.fading,s.houses.fading];
    };
    assert.deepEqual(frame(false),[false,false]);
    for(const selected of [true,false]){
      assert.deepEqual(frame(selected),[true,true]);
      for(let n=0;n<8;n++)frame(selected);
      assert.deepEqual(frame(selected),[false,false]);
    }
  }finally{s.dispose();}
});

test('a zoo is staged, edited, undone and cleared away', () => {
  const sim = zoo(), w = sim.state.world, s = new Stage(sim, false), go = (n = 1) => { for (let i = 0; i < n; i++) s.frame(1 / 30, 1, null, null); }; s.rig.resize(1200, 800); s.rig.place(20, 20, 60); go(3);
  assert.equal(s.water.tanks.length, 1); assert.ok(shown(s) > 12); assert.ok(s.houses.get(sim.state.buildings[0].id)); const type = (e: number) => s.barriers.type(e), e = hEdge(w, 6, 10); assert.equal(type(e), MOAT);
  // Take a pane out: the tank drains. Put it back: it fills.
  const pane = hEdge(w, 25, 10); assert.ok(sim.apply({ type: 'barrier', edges: [pane], barrier: null }).ok); go(); assert.equal(s.water.tanks.length, 0); assert.equal(type(pane), 0); assert.ok(sim.undo().ok); go(); assert.equal(s.water.tanks.length, 1);
  assert.ok(sim.apply({ type: 'building', def: 'research_lab', x: 32, y: 30, rot: 1 }).ok); go(); const lab = sim.state.buildings.find(b => b.def === 'research_lab')!; assert.ok(s.houses.get(lab.id)); assert.ok(sim.apply({ type: 'removeBuilding', id: lab.id }).ok); go(); assert.equal(s.houses.get(lab.id), undefined);
  assert.ok(sim.apply({ type: 'terrain', tiles: [idx(w, 33, 33), idx(w, 34, 33)], terrain: 'jungle' }).ok); assert.ok(sim.apply({ type: 'sculpt', tiles: [idx(w, 34, 34)], op: 'raise' }).ok); go();
  for (let i = 0; i < 40; i++) { sim.step(); go(); } sim.state.tick += 1800; go(40);
  for (const o of ['exposure', 'cover', 'quality', 'litter', 'scenery', 'barriers', 'none'] as const) { s.marks.setOverlay(o); s.marks.selected = { type: 'animal', id: sim.state.animals[0].id }; go(); }
  s.marks.selected = { type: 'animal', id: 99999 }; s.marks.selected = { type: 'exhibit', id: 99999 }; go(); assert.equal(s.where({ type: 'guest', id: 99999 }, 1), null);
  s.dispose(); assert.equal(s.scene.children.length, 0); sim.apply({ type: 'terrain', tiles: [idx(w, 33, 33)], terrain: 'lawn' }); sim.emit('birth', { animal: sim.state.animals[0].id });
});
test('every kind of ghost can be shown, replaced and taken away', () => {
  const sim = zoo(), w = sim.state.world, s = new Stage(sim, true); s.rig.resize(800, 600); const show = (g: Parameters<Stage['frame']>[2]) => { s.marks.setGhost(g); s.frame(1 / 30, 1, g, null); };
  for (const ok of [true, false]) { show({ kind: 'building', def: 'carousel', x: 38, y: 38, rot: 3, ok }); show({ kind: 'prop', def: 'oak', items: [{ x: 3.5, y: 3.5 }, { x: 60, y: -4 }], ok }); show({ kind: 'prop', def: 'oak', items: [], ok }); show({ kind: 'animal', species: 'lion', x: 9, y: 12, ok }); show({ kind: 'staff', role: 'vet', x: 9, y: 12, ok }); }
  show({ kind: 'edges', edges: [hEdge(w, 3, 3), vEdge(w, 40, 5)], bad: [hEdge(w, 3, 3)], barrier: 'moat' }); show({ kind: 'edges', edges: [hEdge(w, 3, 3)], barrier: null }); show({ kind: 'edges', edges: [], barrier: 'hedge' }); show({ kind: 'tiles', tiles: [0, 1, 1599], bad: [1] }); show({ kind: 'tiles', tiles: [] }); show(null); s.dispose(); assert.equal(s.scene.children.length, 0);
});

/* Plain copies, pace and the land outside. */
import { version, carve, plainer } from '../src/render/view-lite.ts'; import { Pace, sharpness, PATIENCE, EXCUSE, DWELL, LONGEST, type Step } from '../src/render/view-pace.ts'; import { propShape, barrierShape } from '../src/render/view-objects.ts'; import { BARRIER_IDS as FENCES, PROP_IDS } from '../src/content/ids.ts';
import { APRON, STREET, outerTerrain, outerY } from '../src/render/view-relief.ts'; import { wilds } from '../src/render/view-outskirts.ts'; import { fromAfar } from '../src/render/animals.ts'; import { createView } from '../src/render/view.ts';
/** Reach of a model, pictures of leaves included. */
const box = (g: THREE.BufferGeometry) => { const b = new THREE.Box3(), v = new THREE.Vector3(), p = g.attributes.position, l = g.attributes.aLeaf; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = l ? Math.hypot(l.getZ(i), l.getW(i)) * 0.6 : 0; b.min.min(v.clone().subScalar(r)); b.max.max(v.addScalar(r)); } return b; };
test('plain copies are much lighter, keep their outline, and stay in one piece', () => {
  let full = 0, one = 0, two = 0; const shapes: [string, THREE.BufferGeometry][] = [...PROP_IDS.map((id): [string, THREE.BufferGeometry] => [id, propShape(id, 0, 'summer')]), ...FENCES.map((id): [string, THREE.BufferGeometry] => [id, barrierShape(id, false).body])];
  for (const [id, g] of shapes) {
    const a = version(g, 0.06), b = version(g, 0.11), n = g.attributes.position.count; full += n; one += a.attributes.position.count; two += b.attributes.position.count;
    for (const c of [a, b]) { assert.ok(c.attributes.position.count > 0 && c.attributes.position.count <= n, id); for (const k of Object.keys(g.attributes)) { assert.equal(c.attributes[k].count, c.attributes.position.count, `${id} ${k}`); assert.ok((c.attributes[k].array as Float32Array).every(Number.isFinite), `${id} ${k}`); } assert.ok(c.userData.seen > 0 && c.userData.seen <= c.attributes.position.count); }
    const was = box(g), now = box(a); assert.ok(Math.abs(was.max.y - now.max.y) < 0.12 + was.max.y * 0.08, `${id}: ${was.max.y.toFixed(2)} tall, plain ${now.max.y.toFixed(2)}`); assert.ok(Math.abs(was.max.x - now.max.x) < 0.2 && Math.abs(was.min.z - now.min.z) < 0.2, `${id} keeps its spread`);
  }
  assert.ok(one < full * 0.62 && two < full * 0.42, `${full / 3} triangles, ${one / 3}, ${two / 3}`);
});
test('copies are made in the background, asked for once', () => { const g = propShape('oak', 1, 'summer'); while (carve(50)); assert.equal(plainer(g, 0.07), null); assert.equal(plainer(g, 0.07), null); assert.equal(carve(50), 0); assert.ok(plainer(g, 0.07) instanceof THREE.BufferGeometry); });
/** Run a pretend machine: `cost` is the seconds of drawing a step takes, `beat` the time between refreshes of its screen. Logs when the picture changed and to what. */
const drive = (p: Pace, cost: (s: Step, t: number) => number, seconds: number, beat = 1 / 60) => { let t = 0; const log: [number, number][] = []; while (t < seconds) { const work = cost(p.now, t), d = Math.max(1, Math.ceil(work / beat - 1e-6)) * beat; t += d; if (p.tick(d, work)) log.push([t, p.at]); } return log; };
/** Pixels and corners, on a machine that needs `ms` for the full picture at one dot per pixel. */
const chip = (ms: number) => (s: Step) => (ms / 1000) * (s.dots * s.dots * (s.shadows ? 0.6 : 0.4) + (s.shadows ? (s.stale ? 0.31 : 0.4) : 0.22));
test('slow drawing makes the picture plainer within two seconds, and a machine that stays as slow keeps it', () => {
  const quick = new Pace(2, true); assert.deepEqual(drive(quick, chip(4), 60), []); assert.equal(quick.now.dots, 2);
  // A chip held up by a dense screen gives up sharpness and nothing else.
  const dense = new Pace(2, true), d = drive(dense, chip(9), 120); assert.ok(d.length >= 1 && d.length <= 2 && d[d.length - 1][0] < 2.5, JSON.stringify(d)); assert.ok(dense.now.dots < 1.7 && dense.now.shadows);
  // Machines that can never keep up go to the end of the road at once, whether they show ten frames a second or one.
  for (const [top, ms] of [[1, 90], [1, 200], [2, 60], [1.5, 400]]) { const p = new Pace(top, true), log = drive(p, chip(ms), 300); assert.equal(p.at, p.steps.length - 1, `${top} ${ms}`); assert.ok(log[log.length - 1][0] < 2.2 + 3 * chip(ms)(p.steps[0]), `${top} ${ms}: ${JSON.stringify(log)}`); }
  // Building shaders again makes a hitch just after the change. It must not be taken for proof that the change was no use.
  for (const ms of [150, 700]) { const p = new Pace(1, true); let t = 0, since = 9; const log: number[] = []; while (t < 60) { const d = (since++ === 0 ? 2.5 : 0) + chip(ms)(p.now); t += d; if (p.tick(d, d)) { log.push(p.at); since = 0; } } assert.deepEqual(log, [p.steps.length - 1], `${ms}`); }
  assert.ok(PATIENCE < 1);
});
test('the picture never swings back and forth', () => {
  // Whatever the machine, including one that comes and goes and one that is held up by something other than drawing: it may go back up, but only after a long wait each time, a step at a time, and ever more seldom once a step had to be given up again.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const p = new Pace([1, 1.35, 1.5, 2][k % 4], true), ms = 4 + rnd() * 80, wild = rnd() * 0.8, fixed = rnd() < 0.2 ? 0.03 : 0, log = drive(p, s => chip(ms)(s) * (1 + wild * (rnd() - 0.5)) + fixed, 600), why = `${ms} ${wild} ${JSON.stringify(log)}`;
    const was = (i: number) => (i > 0 ? log[i - 1][1] : 0), ups = log.flatMap(([t, at], i) => (at < was(i) ? [{ i, t, at, by: was(i) - at, since: t - (i ? log[i - 1][0] : 0) }] : []));
    // A way up is a single step after a full wait, or else it takes back a change that bought nothing: then it follows that change and undoes just that.
    for (const u of ups) assert.ok((u.by === 1 && u.since >= DWELL - 0.1) || (u.i > 0 && was(u.i) > was(u.i - 1) && u.at === was(u.i - 1)), why);
    const tries = new Map<number, number[]>(); for (const u of ups) if (u.since >= DWELL - 0.1) tries.set(u.at, [...(tries.get(u.at) ?? []), u.t]);
    for (const [, at] of tries) for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= DWELL * 2 ** i - 0.1, `the same step again, sooner than twice the last wait: ${why}`);
    assert.ok(log.length <= p.steps.length + 14, why);
  }
});
test('a picture made plainer in a hard moment gets its detail back a step at a time', () => {
  // Thirty frames a second for five seconds, say while another program had the chip, and a quick machine ever after.
  const p = new Pace(1, true), log = drive(p, (s, t) => chip(t < 5 ? 30 : 5)(s), 120), down = log.filter(([t]) => t < 5), up = log.filter(([t]) => t >= 5);
  assert.ok(down.length >= 1 && down[0][0] < 2.2 && p.steps[down[down.length - 1][1]].bare, JSON.stringify(log)); assert.equal(p.at, 0, 'all of it comes back'); assert.ok(p.now.shadows && p.now.plain === 62);
  // Out of the plainest picture after twice the wait, since every shader is built again; then one step for every wait.
  assert.deepEqual(up.map(l => l[1]), [3, 2, 1, 0]); assert.ok(up[0][0] - 5 >= DWELL * 2 - 0.5 && up[0][0] - 5 < DWELL * 2 + 2, JSON.stringify(up)); for (let i = 1; i < up.length; i++) { const gap = up[i][0] - up[i - 1][0]; assert.ok(gap >= DWELL && gap < DWELL + 1, `${gap}`); }
  assert.deepEqual(drive(p, chip(5), 600), [], 'and there it stays');
  // Sharpness on a dense screen comes back the same way.
  const dense = new Pace(2, true); drive(dense, (s, t) => chip(t < 5 ? 14 : 2)(s), 200); assert.equal(dense.now.dots, 2);
  // A picture that would only just fit is left alone: there has to be room to spare.
  const tight = new Pace(2, true), d = drive(tight, chip(9), 600); assert.ok(d.length >= 1 && d[d.length - 1][0] < 2.5, JSON.stringify(d)); assert.ok(tight.at > 0);
});
test('a step that had to be given up again is tried ever more seldom, and the picture settles on what the machine can always hold', () => {
  // Half a minute with nothing to do and ten seconds of heavy going, over and over: full shadows are too much in the heavy stretches, the picture without them is not.
  const p = new Pace(1, true), heavy = (t: number) => t % 40 >= 30, log = drive(p, (s, t) => chip(heavy(t) ? 22 : 5)(s), 3600), ups = log.filter(([, at], i) => i && at < log[i - 1][1]), held = p.steps.findIndex(s => !s.shadows);
  for (const t of [600, 1800, 3600]) { const at = log.filter(l => l[0] <= t).pop()![1]; assert.ok(at >= held, `after ${t} s on step ${at}: ${JSON.stringify(log.slice(0, 30))}`); }
  // Tries for a dearer picture than that grow rare: the wait doubles up to its longest.
  const dear = ups.filter(([, at]) => at < held).map(l => l[0]); assert.ok(dear.length >= 2 && dear.length <= 3 + 3600 / LONGEST, `${dear}`); for (let i = 2; i < dear.length; i++) assert.ok(dear[i] - dear[i - 1] >= Math.min(LONGEST, DWELL * 2 ** (i - 1)) - 1, `${dear}`);
  const changes = (from: number, to: number) => log.filter(l => l[0] >= from && l[0] < to).length; assert.ok(changes(1800, 3600) <= changes(0, 1800), 'fewer changes as time goes on'); assert.ok(changes(1800, 3600) <= 3600 / LONGEST * 4, `${changes(1800, 3600)} changes in the second half hour`);
  // Most of the time is spent on the step that holds.
  let on = 0, last = 0, at = 0; for (const [t, to] of log) { if (at === held) on += t - last; last = t; at = to; } if (at === held) on += 3600 - last; assert.ok(on > 3600 * 0.6, `${on} s of 3600 on the step that holds`);
});
test('another park is judged afresh, and a step that failed there is not tried again in a park as large', () => {
  // Brought down to the plainest picture by a huge park. A small one is opened: one step back at once, and the rest with time.
  const p = new Pace(1, true), last = p.steps.length - 1; drive(p, chip(30), 20); assert.equal(p.at, last);
  assert.ok(p.reopen(300)); assert.equal(p.at, last - 1); assert.ok(!p.now.bare); assert.deepEqual(drive(p, chip(5), 60).map(l => l[1]), [last - 2, last - 3, last - 4].filter(v => v >= 0));
  // The huge park again, where nothing helps: back down within two seconds, and the next time it is opened nothing is tried. A lighter park is another matter.
  const q = new Pace(1, true); drive(q, chip(60), 20); assert.equal(q.at, last); assert.ok(q.reopen(5000)); const d = drive(q, chip(60), 20); assert.ok(d.length === 1 && d[0][0] < 2.2 && d[0][1] === last, JSON.stringify(d));
  assert.equal(q.reopen(5000), false); assert.equal(q.reopen(4500), false); assert.equal(q.at, last); assert.ok(q.reopen(900)); assert.equal(q.at, last - 1);
  // A step that held for a good while did not fail, whatever comes later.
  const r = new Pace(1, true); drive(r, chip(30), 20); assert.ok(r.reopen(2000)); drive(r, (s, t) => chip(t < 60 ? 12 : 60)(s), 80); assert.equal(r.at, last); assert.ok(r.reopen(2000));
  // The waits begin again too.
  const w = new Pace(1, true); drive(w, (s, t) => chip(t % 40 >= 30 ? 22 : 5)(s), 900); w.reopen(100); const up = drive(w, chip(5), 200); assert.equal(w.at, 0); assert.ok(up[up.length - 1][0] < DWELL * 5 + 3, JSON.stringify(up));
  // Nothing to go back to: a machine at its first step, and one that began on the plainest.
  assert.equal(new Pace(2, true).reopen(10), false); const soft = new Pace(1, false); soft.least(); assert.equal(soft.reopen(10), false); assert.ok(soft.now.bare && !soft.curious);
});
test('the drawing is timed now and then only while there is a dearer picture to go back to', () => {
  const p = new Pace(1, true); assert.ok(!p.curious); drive(p, chip(30), 10); assert.ok(p.curious); drive(p, chip(3), 200); assert.ok(!p.curious && p.at === 0);
  // Frames that are late for other reasons than drawing, a screen of thirty frames a second among them, do not stand in the way of going back up; frames that are not timed count for little, and one timed frame in eight that is too dear is enough to wait.
  const capped = new Pace(1, true); drive(capped, chip(30), 10, 1 / 30); assert.ok(capped.now.bare); drive(capped, chip(3), 200, 1 / 30); assert.equal(capped.at, 0);
  const blind = new Pace(1, true); drive(blind, chip(30), 10); let n = 0, moved = false; for (let t = 0; t < 300; t += 1 / 60) moved = blind.tick(1 / 60, n++ % 8 ? 0.001 : 0.012) || moved; assert.ok(!moved && blind.now.bare, 'one frame in eight shows that there is no room');
  // A hitch now and then does not start the wait again.
  const hitch = new Pace(1, true); drive(hitch, chip(30), 10); n = 0; let at = -1; for (let t = 0; t < 60 && at < 0; t += 1 / 60) if (hitch.tick(1 / 60, n++ % 240 ? 0.002 : 0.014)) at = t; assert.ok(at > DWELL * 2 && at < DWELL * 2 + 12, `${at}`);
  // While plain copies are being cut the picture is heavier than it will be, and no time to make it dearer.
  const cut = new Pace(1, true); drive(cut, chip(30), 10); for (let t = 0; t < 100; t += 1 / 60) assert.equal(cut.tick(1 / 60, 0.002, true), false);
});
test('late frames that are not the fault of the drawing change nothing', () => {
  const capped = new Pace(2, true); assert.deepEqual(drive(capped, chip(3), 60, 1 / 30), [], 'a screen that shows thirty frames a second'); assert.deepEqual(drive(new Pace(1, true), chip(3), 60, 1 / 20), []);
  const away = new Pace(2, true); let n = 0; for (let i = 0; i < 3000; i++) if (away.tick(i % 300 === 299 ? 4 : 1 / 60, 0.004)) n++; assert.equal(n, 0, 'a tab left for a while'); const busy = new Pace(1, true); for (let i = 0; i < 400; i++) assert.equal(busy.tick(0.05, 0.008), false, 'a clock running at eight times the speed');
  const load = new Pace(1, true); load.pause(); for (let i = 0; i < 3; i++) assert.equal(load.tick(0.5), false, 'the first frames of a game');
  const low = new Pace(2, false), high = new Pace(2, true); assert.ok(low.now.dots === 1 && !low.now.shadows && low.now.plain > high.now.plain);
});
test('shadows are had for less before they are given up, and steps only ever get lighter', () => {
  for (const top of [1, 1.35, 2]) {
    const s = new Pace(top, true).steps, cheap = s.findIndex(x => x.stale), cost = s.map(chip(10));
    assert.ok(cheap > 0 && s[cheap].shadows && s[cheap - 1].shadows && !s[cheap - 1].stale && !s[cheap + 1].shadows, 'between full shadows and none'); assert.ok(s[cheap].map! < 2048 && s[cheap].stale! > 1); assert.equal(s[cheap].dots, s[cheap - 1].dots);
    for (let i = 1; i < s.length; i++) assert.ok(cost[i] <= cost[i - 1], `step ${i} of ${top}`); assert.ok(cost[cheap] < cost[cheap - 1] && cost[cheap] > cost[cheap + 1]);
  }
  assert.ok(new Pace(2, false).steps.every(s => !s.shadows && !s.stale));
});
test('a machine that begins on the plainest picture stays on it when its frames are late', () => {
  // Without a graphics chip the game begins on the last step. Thirty frames a second there used to pass for a step down that had bought nothing, and the picture was made dearer for good.
  for (const [beat, work] of [[0.03, 0.03], [0.05, 0.045], [0.12, 0.11]]) { const p = new Pace(1, false); p.least(); for (let i = 0; i < 400; i++) assert.equal(p.tick(beat, work), false, `${beat}`); assert.equal(p.at, p.steps.length - 1); assert.ok(p.now.bare); }
});
test('frames drawn while plain copies are still being cut say nothing about the machine, for a few seconds', () => {
  // A quick chip that opens a large park: the first seconds are drawn with every leaf, and a third of each frame goes on cutting copies.
  const quick = new Pace(1, true); let t = 0; for (; t < EXCUSE - 0.2; t += 1 / 20) assert.equal(quick.tick(1 / 20, 0.04, true), false); for (; t < 60; t += 1 / 60) assert.equal(quick.tick(1 / 60, 0.006), false); assert.equal(quick.at, 0);
  // Without the word that copies are being cut, the same opening costs the picture for good.
  const blind = new Pace(1, true); let fell = false; for (let i = 0; i < 80; i++) fell = blind.tick(1 / 20, 0.04) || fell; assert.ok(fell);
  // A slow chip is not kept waiting: once the excuse is used up it is judged as ever, and the excuse comes back only when the cutting has stopped.
  const slow = new Pace(1, true); let at = -1; for (let i = 0; i < 400 && at < 0; i++) if (slow.tick(1 / 12, 0.08, true)) at = i / 12; assert.ok(at > EXCUSE && at < EXCUSE + 2.5, `${at}`);
  const again = new Pace(1, true); for (let i = 0; i < 30; i++) again.tick(1 / 12, 0.08, true); again.tick(1 / 60, 0.004); for (let i = 0; i < 40; i++) assert.equal(again.tick(1 / 12, 0.08, true), false);
});
test('small and touch screens start less sharp', () => { assert.equal(sharpness({ ratio: 3, coarse: true, width: 390, height: 844 }), 1.5); assert.equal(sharpness({ ratio: 2, coarse: true, width: 1024, height: 1366 }), 1.35); assert.equal(sharpness({ ratio: 2, coarse: false, width: 1440, height: 900 }), 2); assert.equal(sharpness({ ratio: 1, coarse: false, width: 1920, height: 1080 }), 1); });
test('without WebGL the view says so in words', () => { const canvas = { getContext: () => null, addEventListener() {}, removeEventListener() {}, clientWidth: 100, clientHeight: 100 } as unknown as HTMLCanvasElement, was = console.error; console.error = () => {}; try { assert.throws(() => createView(canvas), /WebGL 2.*hardware acceleration/); } finally { console.error = was; } });
test('the land outside joins the map without a step, and the street side is level', () => {
  const w = bumpy(); for (let i = 0; i <= w.w; i++) assert.ok(Math.abs(outerY(w, i, -0.001) - groundY(w, i, 0)) < 0.02); for (let x = -APRON; x <= w.w + APRON; x++) for (const y of [STREET.walk, STREET.near, STREET.far]) if (x >= 0 && x <= w.w) assert.equal(outerY(w, x, w.h + y), groundY(w, x, w.h));
  const sea = land(); for (let y = 0; y < sea.h; y++) sea.terrain[y * sea.w + sea.w - 1] = TERRAIN_IDS.indexOf('salt'); const at = outerTerrain(sea); assert.equal(at(sea.w + 3, 5), TERRAIN_IDS.indexOf('salt')); assert.equal(at(-4, 5), 0);
});
test('trees outside the map keep off it, off the road, and never touch the state', () => { const sim = zoo(), w = sim.state.world, n = sim.state.props.length, out = wilds(sim); assert.ok(out.length > 40 && new Set(out.map(p => p.id)).size === out.length && out.every(p => p.id < 0)); assert.equal(sim.state.props.length, n); for (const p of out) { assert.ok(p.x < -1 || p.x > w.w + 1 || p.y < -1 || p.y > w.h + STREET.far); assert.ok(!(p.y > w.h && p.y < w.h + STREET.far)); } });
test('hedges line up whatever turn they were planted with', () => { const sim = zoo(); sim.state.props.push({ id: 90001, def: 'clipped_hedge', x: 3.25, y: 3.25, rot: 1.9, scale: 0.87 }); sim.d.versions.props++; const s = new Stage(sim, true); s.rig.resize(900, 600); s.rig.place(4, 4, 20); s.frame(1 / 60, 1, null, null); let seen = 0; s.scene.traverse(o => { if (!(o instanceof THREE.InstancedMesh) || !o.visible) return; for (let i = 0; i < o.count; i++) { const m = o.instanceMatrix.array, k = i * 16; if (Math.abs(m[k + 12] - 3.25) < 1e-6 && Math.abs(m[k + 14] - 3.25) < 1e-6) { seen++; for (const v of [m[k], m[k + 2]]) assert.ok(Math.abs(v) < 1e-6 || Math.abs(Math.abs(v) - 1) < 1e-6); } } }); assert.equal(seen, 1); s.dispose(); });
test('staff wade ponds and go down into ditches', () => { const sim = zoo(), s = new Stage(sim, true), w = sim.state.world; assert.ok(sim.apply({ type: 'terrain', tiles: [idx(w, 32, 32), idx(w, 33, 32), idx(w, 32, 33), idx(w, 33, 33), idx(w, 34, 32), idx(w, 34, 33), idx(w, 32, 34), idx(w, 33, 34), idx(w, 34, 34)], terrain: 'fresh' }).ok); s.frame(1 / 60, 1, null, null); const g = groundY(w, 33.5, 33.5) - s.ground.footing(33.5, 33.5); assert.ok(g > 0.2 && g < 0.3, `${g} down in a pond`); assert.ok(groundY(w, 6.5, 10.1) - s.ground.footing(6.5, 10.1) > 0.5, 'in the moat'); assert.ok(Math.abs(groundY(w, 20, 30) - s.ground.footing(20, 30)) < 0.06); s.dispose(); });
test('animals are drawn a little larger from far off, never out of order', () => { for (const d of [20, 45, 80, 200]) { let last = 0; for (let l = 0.3; l < 3; l += 0.05) { const v = l * fromAfar(l, d); assert.ok(v >= last - 1e-9 && fromAfar(l, d) >= 1 && fromAfar(l, d) <= 1.7); last = v; } } assert.equal(fromAfar(0.35, 200), 1); });

test('a lamp that throws no shadows still has a map for the shaders to hold, until they are built without', () => {
  const rig = new Rig(20, 18, 1), sun = new Sun(new THREE.Scene()); rig.resize(800, 600); const map = () => sun.light.shadow.map;
  sun.set(false, 2048); sun.fit(rig); assert.ok(map()?.depthTexture?.compareFunction, 'a map with a comparison'); assert.equal(map()!.width, 1); assert.ok(sun.light.shadow.needsUpdate, 'and it is drawn once');
  sun.set(true, 2048); sun.fit(rig); assert.equal(map()!.width, 2048); sun.set(false, 2048, true); sun.fit(rig); assert.equal(map(), null); assert.ok(!sun.light.castShadow);
});

test('the shadow map is drawn as often on a fast screen as on one of sixty frames a second, and no more often on a slow one than before', () => {
  const count = (span: number, busy: boolean, fps: number, slack = 1) => {
    const rig = new Rig(80, 80, 1), sun = new Sun(new THREE.Scene()); rig.resize(1280, 720); rig.place(40, 40, span); sun.set(true, 2048, false, slack); let n = 0;
    for (let i = 0; i < fps * 3; i++) { const was = sun.maps; sun.fit(rig, busy, 1 / fps); assert.equal(sun.light.shadow.needsUpdate, sun.maps > was, 'the lamp keeps count'); if (i >= fps && sun.light.shadow.needsUpdate) n++; sun.light.shadow.needsUpdate = false; }
    sun.dispose(); return n / 2;
  };
  // Close by with animals walking, a little further off, far away, and with the park paused.
  for (const [span, busy, per] of [[7, true, 2], [22, true, 3], [40, true, 4], [7, false, 4]] as const) {
    for (const fps of [10, 15, 30, 60]) assert.ok(Math.abs(count(span, busy, fps) - fps / per) <= 0.5, `${span} tiles at ${fps}`);
    for (const fps of [90, 120, 144, 165, 240]) { const n = count(span, busy, fps); assert.ok(n <= 60 / per * 1.12 && n >= 60 / per * 0.8, `${span} tiles at ${fps}: ${n}`); }
  }
  // Told to go easy, it waits twice as long.
  assert.equal(count(7, true, 60, 2), 15); assert.equal(count(7, true, 30, 2), 7.5); assert.ok(count(7, true, 144, 2) <= 16.8);
  // A map that has to be laid out afresh is drawn at once, whatever the wait.
  const rig = new Rig(80, 80, 1), sun = new Sun(new THREE.Scene()); rig.resize(1280, 720); rig.place(40, 40, 22); sun.fit(rig, true, 1 / 144); sun.light.shadow.needsUpdate = false; rig.place(44, 40, 22); sun.fit(rig, true, 1 / 144); assert.ok(sun.light.shadow.needsUpdate); sun.dispose();
});

/* Faces, leaves and the ground pictures. */
import { BUBBLE, FACE, Faces, needOf } from '../src/render/view-faces.ts'; import { leafCell, leafBoard, soilStack, SOIL } from '../src/render/view-texture.ts'; import { lotOf } from '../src/render/view-outskirts.ts';
test('a reaction puts a face over every animal named, on real time, and takes it away again', () => {
  const sim = zoo(), s = new Stage(sim, false), ids = sim.state.animals.map(a => a.id); s.rig.resize(1200, 800); s.rig.place(9, 13, 22); const go = (dt: number, n: number) => { for (let i = 0; i < n; i++) s.frame(dt, 1, null, null); }; go(1 / 30, 3);
  sim.emit('reaction', { animals: ids, tone: 0 }); go(1 / 30, 2); assert.equal(s.faces.count, 0, 'no feelings, no face'); sim.emit('reaction', { animals: ids, tone: 1 }); sim.emit('reaction', { animals: [...ids, 98765], tone: -1 }); assert.equal(s.faces.count, ids.length + 1, 'a new face takes the place of the old one');
  go(1 / 30, 20); assert.equal(s.faces.count, ids.length, 'nobody by that number'); const m = (s.faces as unknown as { mesh: THREE.Mesh; data: Float32Array }); assert.ok(m.mesh.visible && [...m.data.subarray(0, ids.length * 8)].every(Number.isFinite)); assert.equal(m.data[4], 1, 'frowning');
  go(1 / 30, Math.ceil((FACE.life + FACE.fade) * 30)); assert.equal(s.faces.count, 0, 'the game stood still all the while'); s.dispose();
});
test('guests show what they need badly, and never more than a few at a time', () => {
  const g = { hunger: 80, thirst: 80, bladder: 80, energy: 80 }; assert.equal(needOf(g), null); assert.equal(needOf({ ...g, thirst: 10, bladder: 4 }), 'restroom'); assert.equal(needOf({ ...g, hunger: 9 }), 'food');
  const f = new Faces(new THREE.Scene(), { topOf: () => null }); for (let i = 1; i < 30; i++) f.tell(i, 'drink'); assert.equal(f.count, BUBBLE.most); f.dispose();
});
test('the pictures of leaves and grounds are whole, and cells keep to themselves', () => {
  const b = leafBoard(), d = b.image.data as Uint8Array, w = b.image.width, clear: string[] = []; for (const id of ['broad', 'small', 'spray', 'palm', 'fern', 'grass', 'hedge'] as const) { const [u, v, s] = leafCell(id); let on = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (d[(Math.floor((v + (y + 0.5) / 32 * s) * w) * w + Math.floor((u + (x + 0.5) / 32 * s) * w)) * 4 + 3] > 127) on++; if (on < 180 || on > 1024) clear.push(`${id} ${on}`); } assert.deepEqual(clear, []); assert.equal(d[3], 255, 'whatever has no picture is solid');
  const g = soilStack().image as { data: Uint8Array; width: number; height: number; depth: number }; assert.equal(g.depth, Object.keys(SOIL).length); const n = g.width * g.height * 4; for (let l = 0; l < g.depth; l++) { let t = 0; for (let i = l * n; i < (l + 1) * n; i += 16) t += g.data[i]; const mean = t / (n / 16) / 255; assert.ok(mean > 0.3 && mean < 0.62, `layer ${l} is ${mean.toFixed(2)} light`); }
});
test('the parking lot lies across from the gate and on the land', () => { const sim = zoo(), w = sim.state.world, l = lotOf(sim); assert.ok(l.x0 > -APRON && l.x1 < w.w + APRON && l.bays >= 10 && l.drive > l.x0 && l.drive < l.x1); assert.ok(Math.abs((l.x0 + l.x1) / 2 - sim.state.entrance.x) < 8); assert.ok(STREET.end < APRON); });

import { billing } from '../src/render/view-stars.ts'; import { SCENARIOS as ALL } from '../src/content/index.ts'; import { createSim as fresh } from '../src/sim/sim.ts';
test('the stars of a show are drawn in the stadium while it runs, three at most, and go home when it is over', () => {
  const s = fresh({ scenario: ALL.find(q => q.id === 'low_tide')!, zooName: 'Test' }), cast = new Map(), on = () => s.state.buildings.find(b => b.show?.until);
  billing(s, cast); assert.equal(cast.size, 0); for (let i = 0; i < 2400 && !on(); i++) s.step(); const b = on(); assert.ok(b, 'Ocean Park puts on a show'); for (let i = 0; i < 20; i++) s.step();
  billing(s, cast); assert.ok(cast.size > 0 && cast.size <= 3); for (const [id, t] of cast) { assert.ok(b.show!.performers.includes(id)); assert.ok(Math.hypot(t.x - b.x - 2.5, t.z - b.y - 1.5) < 2.5); }
  while (on()) s.step(); billing(s, cast); assert.equal(cast.size, 0);
});
