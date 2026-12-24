import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dice, land } from './core-util.ts';
import { derive, smoothScenery } from '../src/sim/derive.ts';
import { Culler } from '../src/render/view-batch.ts';
import { FrameDemand } from '../src/render/view-pace.ts';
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
      }
    }
  }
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
