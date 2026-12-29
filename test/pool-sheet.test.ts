import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TERRAIN_IDS } from '../src/content/ids.ts';
import { Shade } from '../src/render/view-shade.ts';
import { PoolSheet } from '../src/render/view-pools.ts';

// Sample the common corner of two open substrates, a glass tank and
// a lawn. Filtering all four colours indiscriminately would tint the pool.
test('distant banks exclude aquarium beds and track depth, paint and climate', () => {
  const tiles = new Uint8Array([
    TERRAIN_IDS.indexOf('fresh_ford'), 1, 24, 0, TERRAIN_IDS.indexOf('salt_pool'), 1, 48, 0,
    TERRAIN_IDS.indexOf('salt_shelf'), 3, 12, 0, TERRAIN_IDS.indexOf('lawn'), 1, 0, 0,
  ]);
  const image = new THREE.DataTexture(tiles, 2, 2), sheet = new PoolSheet(2, 2), lights = new Shade();
  const a = lights.u.uTerA.value;
  a[tiles[0]].setRGB(.8, .2, .4);
  a[tiles[4]].setRGB(.6, .2, .4);
  a[tiles[8]].setRGB(.05, .5, .1);
  sheet.sync(image, lights);
  const corner = (k: number) => {
    const bytes = sheet.map.image.data!;
    return [0, 4, 8, 12].reduce((v, i) => v + bytes[k + i], 0) / 1020;
  };
  assert.equal(corner(0), .5);
  assert.equal(corner(1) * 7.96875, .65625);
  assert.equal(corner(3) / corner(0), .5);
  assert.equal(corner(16) / corner(0), .5);
  assert.equal(corner(17), 0);
  assert.equal(corner(18) / corner(0), .5);
  assert.equal(corner(32) / corner(0), .7);
  tiles[9] = 1;
  image.needsUpdate = true;
  sheet.sync(image, lights);
  assert.equal(corner(0), .75);
  assert.equal(corner(17) / corner(0), 1 / 3);
  a[tiles[4]].setRGB(0, 0, 0);
  lights.stamp++;
  sheet.sync(image, lights);
  assert.ok(Math.abs(corner(32) / corner(0) - .85 / 3) < .002);
  lights.dispose();
  sheet.map.dispose();
  image.dispose();
});
