import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dice, land } from './core-util.ts';
import { derive, noticeLitter, smoothScenery } from '../src/sim/derive.ts';
import { Batch, Culler, Pool } from '../src/render/view-batch.ts';
import { FrameDemand, FrameRate } from '../src/render/view-pace.ts';
import { frameTicks } from '../src/core/game.ts';
import { Rig } from '../src/render/view-camera.ts';

test('scenery after an isolated edit, a brush or scattered changes matches a full rebuild down to the map edges', () => {
  const { state } = land(), { w, h, litter } = state.world, a = derive(state), b = derive(state), rng = dice(21);
  const n = w * h;
  const brushes = [[0], [w - 1], [n - 1], [n - w], [n - 2, n - 1, n - 2 - w, n - 1 - w], [], [1, n - 2]];
  for (let pass = 0; pass < 60; pass++) {
    const dirty = new Set(brushes[pass] ?? Array.from({ length: 1 + rng.int(4) }, () => rng.int(n)));
    for (const tile of dirty) a.appeal[tile] = b.appeal[tile] = rng.int(110);
    litter[rng.int(n)] = rng.int(100);
    smoothScenery(state, a, dirty); smoothScenery(state, b);
    assert.deepEqual(a.scratch.row, b.scratch.row);
    assert.deepEqual(a.scenery, b.scenery);
    assert.deepEqual(a.litterSeen, b.litterSeen);
  }
});

test('a spill, cleanup and resoiling in the same four tiles match individual scenery updates', () => {
  const { state } = land(), d = derive(state), w = state.world;
  for (const offset of [0, 1, 4]) {
    const length = w.w * w.h - 1;
    const source = new Uint8Array(length + offset + 4).fill(255);
    w.litter = source.subarray(offset, offset + length);
    w.litter.fill(0);
    for (const value of [28, 0, 9]) {
      for (const i of [0, 2, 3, 4, length - 1]) w.litter[i] = value;
      noticeLitter(state, d);
      assert.deepEqual(d.litterSeen.subarray(0, length), w.litter);
      for (let i = 0; i < length; i++) assert.equal(d.scenery[i], Math.fround(d.smooth[i] - w.litter[i] * .07));
      assert.equal(source[offset + length], 255);
      assert.equal(d.litterSeen[length], 0);
    }
  }
});

test('shifting, zooming and turning the camera keeps the entire visible rectangle in both shadow modes', () => {
  const rig = new Rig(128, 128, 1), cull = new Culler();
  for (const [width, height] of [[400, 800], [1280, 720], [1650, 1100]]) {
    rig.resize(width, height);
    for (const shadows of [false, true, false]) for (let rot = 0; rot < 4; rot++) for (let i = 0; i < 30; i++) {
      rig.place(59 + i * 0.31, 49 + i * 0.17, 14 + i * 0.11, rot);
      cull.update(rig, 50, shadows);
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const p = new THREE.Vector3(rig.x, rig.datum, rig.y).addScaledVector(rig.right, u * rig.span / 2).addScaledVector(rig.up, v * rig.span / (2 * rig.aspect));
        assert.ok(cull.sees(p.x, p.y, p.z, 0));
        assert.ok(cull.sees(p.x, p.y, p.z, cull.figureMargin));
        assert.ok(cull.shows(p.x, p.y, p.z, 0), 'the main pass keeps every corner of the picture');
        // Whatever is drawn in the main pass is also there to throw its shadow, and without shadows the two areas are one.
        for (const far of [0.5, 1.5, 3, 6]) { const q = p.clone().addScaledVector(rig.right, u * far).addScaledVector(rig.up, v * far); assert.ok(!cull.shows(q.x, q.y, q.z, 0) || cull.sees(q.x, q.y, q.z, 0)); if (!shadows) assert.equal(cull.shows(q.x, q.y, q.z, 0), cull.sees(q.x, q.y, q.z, 0)); }
      }
    }
  }
});

test('with shadows on, the main pass draws only the copies in the picture and the lamp draws those waiting off screen as well', () => {
  const rig = new Rig(128, 128, 1), cull = new Culler(), scene = new THREE.Scene(), pool = new Pool(scene, new THREE.BoxGeometry(0.4, 0.4, 0.4), { material: new THREE.MeshBasicMaterial() });
  rig.resize(1280, 720); rig.place(64, 64, 12);
  const m = new THREE.Matrix4(), spots: THREE.Vector3[] = [], hw = rig.span / 2, hh = hw / rig.aspect;
  for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const p = new THREE.Vector3(rig.x, rig.datum, rig.y).addScaledVector(rig.right, i * 0.9).addScaledVector(rig.up, j * 0.9); spots.push(p); pool.add({ pool: null, i: -1 }, m.makeTranslation(p.x, p.y, p.z), 1, 1, 1, i + j * 100); }
  const inside = (pad: number) => spots.filter(p => { const d = p.clone().sub(new THREE.Vector3(rig.x, rig.datum, rig.y)); return Math.abs(d.dot(rig.right)) < hw + pad && Math.abs(d.dot(rig.up)) < hh + pad; }).length;
  const drawn = () => { const mesh = scene.children[0] as THREE.InstancedMesh, lamp = mesh as unknown as { onBeforeShadow(): void; onAfterShadow(): void }, main = mesh.count; lamp.onBeforeShadow(); const cast = mesh.count; lamp.onAfterShadow(); assert.equal(mesh.count, main); return { mesh, main, cast }; };
  cull.update(rig, 100, true); pool.commit(cull);
  const lit = drawn(); assert.ok(lit.main >= inside(0) && lit.main <= inside(2.2), `${lit.main} in the main pass, ${inside(0)} in the picture`); assert.ok(lit.cast >= inside(3.2) && lit.cast > lit.main * 1.6, `${lit.cast} in the shadow map`);
  // The copies in the picture come first and keep their order, so the main pass draws exactly what it drew before.
  const a = lit.mesh.instanceMatrix.array, state = lit.mesh.geometry.attributes.aInst.array, seen = new Set<number>(); let last = -Infinity;
  for (let k = 0; k < lit.cast; k++) { const p = new THREE.Vector3(a[k * 16 + 12], a[k * 16 + 13], a[k * 16 + 14]); assert.equal(cull.shows(p.x, p.y, p.z, lit.mesh.geometry.boundingSphere!.radius), k < lit.main); if (k === lit.main) last = -Infinity; assert.ok(state[k * 4 + 3] > last); last = state[k * 4 + 3]; seen.add(last); }
  assert.equal(seen.size, lit.cast);
  // A short pan moves nothing in or out without a new list, and a long one never leaves a hole at the edge.
  for (let i = 0; i < 40; i++) { rig.place(64 + i * 0.23, 64 - i * 0.11, 12 + (i % 7) * 0.4); cull.update(rig, 100, true); pool.commit(cull); assert.ok(drawn().main >= inside(0)); }
  rig.place(64, 64, 12); cull.update(rig, 100, false); pool.commit(cull);
  const unlit = drawn(); assert.equal(unlit.main, unlit.cast); assert.ok(unlit.main >= inside(0) && unlit.main <= inside(1.4));
  // Nothing in the picture, something beside it: the mesh stays in the scene for the lamp and draws no copy itself.
  rig.place(20, 20, 12); cull.update(rig, 100, true); pool.commit(cull); assert.equal(drawn().cast, 0);
  const edge = new Pool(scene, new THREE.BoxGeometry(0.4, 0.4, 0.4), { material: new THREE.MeshBasicMaterial() }), p = new THREE.Vector3(rig.x, rig.datum, rig.y).addScaledVector(rig.right, hw + 3);
  edge.add({ pool: null, i: -1 }, m.makeTranslation(p.x, p.y, p.z), 1, 1, 1, 0); edge.commit(cull);
  const beside = scene.children[1] as THREE.InstancedMesh; assert.ok(beside.visible); assert.equal(beside.count, 0); (beside as unknown as { onBeforeShadow(): void }).onBeforeShadow(); assert.equal(beside.count, 1);
  pool.dispose(); edge.dispose();
});

test('a batch counts the changes in and near the picture, and none far outside it', () => {
  const rig = new Rig(128, 128, 1), cull = new Culler(), scene = new THREE.Scene(), batch = new Batch(scene, new THREE.MeshBasicMaterial(), { cast: false, stationary: true }), mesh = scene.children[0], m = new THREE.Matrix4();
  rig.resize(1280, 720); rig.place(64, 64, 20); cull.update(rig, 20, false);
  const shape = batch.shape('box', () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed()), edits = () => mesh.userData.edits as number, at = (right: number) => { const p = new THREE.Vector3(rig.x, rig.datum, rig.y).addScaledVector(rig.right, right); return m.makeTranslation(p.x, p.y, p.z); };
  // Before the picture is known, everything counts.
  const here = batch.add(shape, at(2)), far = batch.add(shape, at(60)); let n = edits(); assert.ok(n >= 2);
  batch.commit(cull); n = edits();
  batch.look(far, 1, 0, 0, 1); batch.move(far, at(55)); assert.equal(edits(), n, 'out of sight');
  batch.look(here, 1, 0, 0, 1); assert.ok(edits() > n); n = edits();
  batch.move(here, at(3)); assert.ok(edits() > n); n = edits();
  // Coming into the picture, leaving it, and going for good all show.
  batch.move(far, at(9)); assert.ok(edits() > n); n = edits(); batch.move(far, at(60)); assert.ok(edits() > n); n = edits();
  const gone = batch.add(shape, at(58)); batch.remove(gone); assert.equal(edits(), n); batch.remove(here); assert.ok(edits() > n);
  batch.dispose();
});

test('a paused view sleeps after settling and wakes on an edit, input or playing', () => {
  const demand = new FrameDemand(), sim = land();
  const take = (active = false) => demand.take(1 / 60, true, sim.edits, active);
  for (let i = 0; i < 60; i++) take();
  assert.equal(take(), false);
  assert.equal(take(true), true);
  for (let i = 0; i < 60; i++) take();
  assert.equal(take(), false);
  const cmd = { type: 'terrain', tiles: [20 * sim.state.world.w + 20], terrain: 'saltpan' } as const;
  const paint = { ...cmd, tiles: [...cmd.tiles] };
  assert.ok(sim.preview(paint).ok);
  assert.equal(take(), false);
  assert.ok(sim.apply(paint).ok);
  assert.ok(take());
  for (let i = 0; i < 60; i++) take();
  assert.equal(take(), false);
  assert.ok(sim.undo().ok);
  assert.ok(take());
  for (let i = 0; i < 60; i++) take();
  demand.wake();
  assert.ok(take());
  for (let i = 0; i < 60; i++) assert.ok(demand.take(1 / 60, false, sim.edits, false));
});

test('a paused camera can finish following, even when a guest stands at the map edge', () => {
  const rig = new Rig(40, 40, 0);
  rig.place(20, 20, 24);
  rig.follow({ x: 40, y: 0, up: 3 });
  assert.ok(rig.settling);
  for (let i = 0; i < 150; i++) rig.update(1 / 60);
  assert.equal(rig.settling, false);
  assert.ok(rig.moving);
});

test('a zoo opens on the final point of a focus, including high ground and a phone screen', () => {
  for (const [w, h] of [[390, 844], [1440, 760]]) for (const height of [0.3, 2, 4.1]) {
    const first = new Rig(96, 96, 2), glide = new Rig(96, 96, 2);
    first.resize(w,h); glide.resize(w,h);
    first.openAt(28, height, 76, 32);
    glide.place(48, 48, 22);
    glide.focus(28, height, 76, 32);
    for (let t = 0; t < 90; t++) glide.update(1 / 60);
    assert.equal(first.moving, false);
    assert.equal(glide.moving, false);
    assert.equal(first.span, glide.span);
    assert.deepEqual(first.camera.matrixWorld.elements, glide.camera.matrixWorld.elements);
    assert.deepEqual(first.camera.projectionMatrix.elements, glide.camera.projectionMatrix.elements);
  }
});

test('game time follows the clock at 5 to 120 frames per second and never races after an inactive tab', () => {
  for (const fps of [5, 6, 12, 24, 30, 60, 120]) for (const speed of [0, 1, 3, 8] as const) {
    assert.ok(Math.abs(fps * frameTicks(1 / fps, speed) - speed * 10) < 1e-8);
  }
  assert.equal(frameTicks(10 * 60, 1), 1);
  assert.equal(frameTicks(0.43, 1), 2.5);
  assert.equal(frameTicks(-0.01, 1), 0);
});

test('a pool keeps the near end of a long copy scaled along local Z in both passes', () => {
  const rig = new Rig(128, 128, 1), cull = new Culler(), scene = new THREE.Scene();
  rig.resize(1280, 720); rig.place(64, 64, 12);
  const pool = new Pool(scene, new THREE.BoxGeometry(.1, .1, 1), { material: new THREE.MeshBasicMaterial() });
  const centre = new THREE.Vector3(rig.x, rig.datum, rig.y), p = centre.clone().addScaledVector(rig.right, 8.2);
  const m = new THREE.Matrix4().makeScale(1, 1, 8).setPosition(p);
  const end = new THREE.Vector3(0, 0, -.5 * Math.sign(rig.right.z)).applyMatrix4(m).sub(centre);
  assert.ok(Math.abs(end.dot(rig.right)) < rig.span / 2 && Math.abs(end.dot(rig.up)) < rig.span / 2 / rig.aspect);
  pool.add({ pool: null, i: -1 }, m, 1, 1, 1, 0);
  for (const shadows of [true, false]) {
    cull.update(rig, 100, shadows);
    pool.commit(cull);
    const mesh = scene.children[0] as THREE.InstancedMesh;
    assert.ok(mesh.visible && mesh.count === 1, 'visible end was clipped');
  }
  pool.dispose();
});

test('the play reading counts completed 3D frames, excludes time in menus and resets at a mode switch',()=>{
  const rate=new FrameRate();
  for(let i=0;i<=50;i++) rate.sample(i*20,Math.floor(i/2));
  assert.equal(rate.read(),undefined);
  rate.pause();
  for(let i=0;i<=50;i++) rate.sample(101000+i*20,1000+Math.floor(i/2));
  assert.deepEqual(rate.read(),{fps:25,crowd:true,seconds:2});
  for(let i=0;i<=200;i++) rate.sample(103000+i*10);
  assert.deepEqual(rate.read(),{fps:100,crowd:false,seconds:2});
  for(let i=1;i<=100;i++) rate.sample(105000+i*50);
  assert.deepEqual(rate.read(),{fps:20,crowd:false,seconds:5});
  rate.reset();
  assert.equal(rate.read(),undefined);
});
