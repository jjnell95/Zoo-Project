import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { edgeInfo, edgeTiles, groundY, hEdge, vEdge } from '../src/core/grid.ts';
import { flowPaths } from '../src/render/view-flow.ts';
import { FenceLines } from '../src/render/view-fences.ts';
import { barrierMatrix } from '../src/render/view-objects.ts';
import { buildChunk, CHUNK, TANK_FLOOR } from '../src/render/view-relief.ts';
import { nearestEdge } from '../src/render/view-pick.ts';
import { Stage } from '../src/render/view.ts';
import { curveEdges, ovalTiles } from '../src/ui/curve.ts';
import { outline } from '../src/ui/geom.ts';
import { dice, hash, land, ok, rect } from './core-util.ts';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, `${a} should be close to ${b}`);

test('stepped fences straighten across materials and keep their ends, square corners, junctions, slopes and doors', () => {
  const sim = land(), w = sim.state.world;
  w.heights.fill(2);
  for (const e of rect(sim, 5, 6, 7, 4)) w.barrier[e] = 1;
  assert.equal(new FenceLines(w).moved.length, 0);
  for (let i = 12; i < 32; i++) { w.barrier[hEdge(w, i, i)] = 1; w.barrier[vEdge(w, i + 1, i)] = 2; }
  const lines = new FenceLines(w);
  assert.deepEqual(lines.at(12, 12), [12, 12]); assert.deepEqual(lines.at(32, 32), [32, 32]);
  for (let i = 18; i <= 25; i++) {
    const [x, y] = lines.at(i, i), [u, v] = lines.at(i + 1, i);
    close(x - y, .5); close(u - v, .5); close(u - x, .5); close(v - y, .5);
  }
  w.barrier[hEdge(w, 16, 16)] = 0;
  w.barrier[hEdge(w, 18, 19)] = 1;
  w.heights[21 * (w.w + 1) + 21]++;
  sim.d.buildingAt[23 * w.w + 23] = 3;
  const next = new FenceLines(w, sim.d.buildingAt);
  for (const i of [16, 19, 21, 23]) {
    assert.deepEqual(next.at(i, i), [i, i]); assert.ok(next.since(lines).includes(i * w.w + i));
  }
});

test('drawn posts meet, and picking either side of a bend recovers the original tile and panel', () => {
  const sim = land(), w = sim.state.world, rnd = dice(175);
  w.heights.fill(2);
  for (const edges of [
    outline(w, ovalTiles(w, { x: 2, y: 3 }, { x: 32, y: 22 })),
    curveEdges(w, { x: 0, y: 4 }, { x: 32, y: 12 }, 'ess', []),
    curveEdges(w, { x: 7, y: 4 }, { x: 18, y: 28 }, 'left', []),
  ]) {
    w.barrier.fill(0); for (const e of edges) w.barrier[e] = 1;
    const lines = new FenceLines(w);
    assert.ok(lines.moved.length > 8);
    for (const e of edges) {
      const { x, y, horizontal } = edgeInfo(w, e), dx = horizontal ? 1 : 0, dy = 1 - dx;
      for (const flip of [false, true]) {
        const mat = barrierMatrix(sim, e, new THREE.Matrix4(), 0, flip, lines);
        close(new THREE.Vector3().setFromMatrixColumn(mat, 2).length(), 1);
        for (const i of [0, 1]) {
          const [u, v] = lines.at(x + i * dx, y + i * dy);
          const p = new THREE.Vector3((i - .5) * (flip ? -1 : 1), 0, 0).applyMatrix4(mat);
          close(p.x, u); close(p.z, v); close(p.y, groundY(w, u, v));
        }
      }
      const mid = lines.at(x + dx / 2, y + dy / 2);
      assert.equal(nearestEdge(w, ...lines.grid(...mid)), e);
    }
    for (const v of lines.moved) for (let i = 0; i < 80; i++) {
      const x = v % (w.w + 1) + rnd.next() * 2 - 1, y = Math.floor(v / (w.w + 1)) + rnd.next() * 2 - 1;
      const [a, b] = lines.grid(...lines.at(x, y)); close(x, a); close(y, b);
    }
  }
});

test('where paths and fences share a bend the paving stays on the guest side', () => {
  const sim = land(), w = sim.state.world;
  w.heights.fill(2);
  for (const [width, height] of [[16, 13], [8, 7], [10, 22], [32, 10]]) {
    const inside = new Set(ovalTiles(w, { x: 12, y: 12 }, { x: 11 + width, y: 11 + height })), edges = outline(w, [...inside]);
    w.barrier.fill(0); w.path.fill(0);
    for (const e of edges) w.barrier[e] = 1;
    for (let x = 9; x < 15 + width; x++) for (let y = 9; y < 15 + height; y++) {
      const t = y * w.w + x;
      if (!inside.has(t)) w.path[t] = 1;
    }
    const flow = flowPaths({ world: w, built: sim.d.buildingAt, tank: new Uint8Array(w.w * w.h), exhibitAt: sim.d.exhibitAt });
    for (const e of edges) {
      const { x, y, horizontal } = edgeInfo(w, e), dx = horizontal ? 1 : 0, dy = 1 - dx;
      const path = edgeTiles(w, e).find(t => !inside.has(t))!;
      const nx = (path % w.w + .5 - x - dx / 2) * 2, ny = (Math.floor(path / w.w) + .5 - y - dy / 2) * 2;
      for (const along of [.15, .3, .5, .7, .85]) {
        const spot = (offset: number) => flow.fences!.at(x + along * dx + nx * offset, y + along * dy + ny * offset);
        assert.ok(!flow.covers(...spot(-.05)));
        assert.ok(flow.covers(...spot(.26)));
      }
    }
  }
});

test('an oval aquarium preview matches the built panels, contains its water, and undoes without leaving bent posts', () => {
  const sim = land(), w = sim.state.world, stage = new Stage(sim, true);
  const edges = outline(w, ovalTiles(w, { x: 12, y: 12 }, { x: 26, y: 21 })), barrier = 'tank_glass';
  const frame = () => stage.frame(.03, 1, null, null);
  try {
    stage.rig.resize(800, 600); stage.rig.place(19, 17, 21, 0);
    const before = hash(sim);
    stage.marks.setGhost({ kind: 'edges', edges, barrier }); frame();
    const model = stage.marks.guides[2].children[0] as THREE.InstancedMesh;
    assert.equal(model.count, edges.length);
    const preview = edges.map((_, i) => { const m = new THREE.Matrix4(); model.getMatrixAt(i, m); return m; });
    assert.equal(hash(sim), before);
    stage.marks.setGhost(null); ok(sim, { type: 'barrier', barrier, edges }); frame();
    const lines = stage.ground.relief.flow!.fences!;
    assert.ok(lines.moved.length > 10);
    edges.forEach((e, i) => {
      const actual = barrierMatrix(sim, e, new THREE.Matrix4()).elements, ghost = preview[i].elements;
      for (const j of [12, 13, 14]) close(actual[j], ghost[j]);
      for (const j of [0, 2]) close(Math.abs(actual[j]), Math.abs(ghost[j]));
    });
    const tank = stage.water.tanks[0], pos = tank.mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const [x, y] = lines.grid(pos.getX(i) + tank.mesh.position.x, pos.getZ(i) + tank.mesh.position.z);
      // A shared corner stored relative to the tank centre can round either way in Float32.
      const side = [-1e-5, 1e-5];
      assert.ok(side.some(a => side.some(b => tank.tiles.has(Math.floor(y + b) * w.w + Math.floor(x + a)))), 'water stays behind the glass');
    }
    // The floor shade goes right to the new glass, even on a chunk seam.
    const posts = new Set<string>();
    for (const cx of [0, 1]) for (const cy of [0, 1]) {
      const tris = buildChunk(stage.ground.relief, cx, cy);
      for (let i = 0; i < tris.soil; i++) if (tris.mat[4 * i + 1] & TANK_FLOOR) {
        const x = tris.pos[3 * i], y = tris.pos[3 * i + 2];
        assert.ok(Math.abs(x - (cx + .5) * CHUNK) < CHUNK / 2 + .5);
        posts.add([x.toFixed(4), y.toFixed(4)].join());
      }
    }
    for (const e of edges) {
      const { x, y } = edgeInfo(w, e);
      assert.ok(posts.has(lines.at(x, y).map(q => q.toFixed(4)).join()));
    }
    assert.ok(sim.undo().ok); frame();
    assert.equal(stage.water.tanks.length, 0); assert.equal(stage.ground.relief.flow!.fences!.moved.length, 0);
  } finally { stage.dispose(); }
});
