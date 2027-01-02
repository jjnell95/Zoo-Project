import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { field, must, pave } from './fixture-people.ts';
import { woodland } from '../src/render/view-canopy.ts';
import { Ground } from '../src/render/view-ground.ts';
import { Shade } from '../src/render/view-shade.ts';
import { plantHeight } from '../src/render/view-objects.ts';
import { TERRAIN_IDS } from '../src/content/ids.ts';
import { PROPS } from '../src/content/index.ts';
import { groundY } from '../src/core/grid.ts';
import { WATER_DROP } from '../src/render/view-relief.ts';

test('Planting, undo and redo change only local tree cover in the terrain texture', () => {
  const sim = field(), w = sim.state.world, i = 10*w.w + 10;
  pave(sim, 11, 9, 1, 4);
  const shade = new Shade(), ground = new Ground(new THREE.Scene(), shade, sim, true);
  try {
    const texture = ground.u.uTiles.value!, raw = () => new Uint8Array(texture.image.data as Uint8Array);
    const empty = raw(), calls: Parameters<typeof ground.sheet.touch>[] = [];
    const touch = ground.sheet.touch.bind(ground.sheet);
    ground.sheet.touch = (...args) => { calls.push(args); touch(...args); };
    must(sim, { type: 'prop', items: [{ def: 'oak', x: 10.5, y: 10.5 }] });
    ground.updateWoodland(sim);
    const planted = raw();
    assert.equal(planted[4*i+1] >> 6, 3);
    assert.ok(planted[4*(i-1)+1] >> 6);
    assert.equal(planted[4*(i+3)+1] >> 6, 0);
    const soil = (pixels: Uint8Array) => pixels.map((v, k) => k%4 === 1 ? v & 63 : v);
    assert.deepEqual(soil(planted), soil(empty));
    assert.equal(calls.length, 1);
    assert.ok(calls[0][0] < 10 && calls[0][3] > 11 && calls[0][3] < w.w);
    assert.equal(calls[0][6], true, 'trees do not wait their turn');
    const version = texture.version;
    ground.updateWoodland(sim);
    ground.readTiles(sim);
    assert.deepEqual(raw(), planted);
    assert.equal(texture.version, version);
    sim.undo();
    ground.updateWoodland(sim);
    assert.deepEqual(raw(), empty);
    sim.redo();
    ground.updateWoodland(sim);
    assert.deepEqual(raw(), planted);
    assert.equal(calls.length, 3);
    must(sim, { type: 'prop', items: [{ def: 'boulder', x: 15.5, y: 14.5 }] });
    ground.updateWoodland(sim);
    assert.equal(calls.length, 3);
    assert.deepEqual(woodland(w, sim.state.props), woodland(w, [...sim.state.props].reverse()));
  } finally { ground.dispose(); shade.dispose(); }
});

test('Floating leaves stay on the waterline while taller rushes root below it at every scale', () => {
  const sim = field(), w = sim.state.world, x = 12.5, z = 15.5;
  w.terrain.fill(TERRAIN_IDS.indexOf('fresh'));
  const r = { world: w, tank: new Uint8Array(w.w*w.h), exhibitAt: sim.d.exhibitAt, built: sim.d.buildingAt };
  const surface = groundY(w,x,z) - WATER_DROP;
  for (const size of [.65, 1, 1.4]) {
    for (const id of ['water_lily','lotus'] as const)
      assert.equal(plantHeight(r,id,x,z,size), surface + .004);
    for (const id of ['reeds','soft_rush','papyrus','cattail'] as const) {
      const depth = surface - plantHeight(r,id,x,z,size);
      assert.ok(depth > 0 && depth < PROPS[id].height*size*.5, id);
      assert.ok(Math.abs(depth/size - (surface - plantHeight(r,id,x,z))) < 1e-6);
    }
  }
});
