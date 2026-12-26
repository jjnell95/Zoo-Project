import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rig } from '../src/render/view-camera.ts';
import { aimThroughWater, Reflections } from '../src/render/view-reflections.ts';

test('the ray from a reflected point goes through its foot on the water at every turn and water level', () => {
  const rig = new Rig(80, 80, 2), mirror = new THREE.OrthographicCamera();
  rig.width = 820; rig.height = 610;
  for (const y of [-.2, 1.9, 4]) for (let rot=0; rot<4; rot++) {
    rig.place(40,40,16,rot);
    const surface = new THREE.Vector3(41.5, y, 39.5);
    assert.equal(aimThroughWater(mirror, rig, [surface]), true);
    const above = surface.clone().addScaledVector(new THREE.Vector3(-rig.toEye.x,rig.toEye.y,-rig.toEye.z), 2);
    const reflected = above.clone(); reflected.y = 2*y-above.y;
    const samePixel = (camera: THREE.Camera, p: THREE.Vector3) => {
      const a = surface.clone().project(camera), b = p.clone().project(camera);
      assert.ok(Math.abs(a.x-b.x)+Math.abs(a.y-b.y) < 1e-10);
    };
    samePixel(mirror, above); samePixel(rig.camera, reflected);
    assert.ok(above.clone().project(mirror).z > -1);
    assert.ok(reflected.clone().project(mirror).z < -1);
  }
});
test('no drawing of reflections is needed while all the lakes are out of view', () => {
  const rig = new Rig(96, 96, 2), mirror = new THREE.OrthographicCamera();
  rig.width = 800; rig.height = 600; rig.place(13,18,10);
  assert.equal(aimThroughWater(mirror, rig, []), false);
  assert.equal(aimThroughWater(mirror, rig, [{ x:62, y:1.5, z:81 }]), false);
  const lakes = new Reflections();
  lakes.tiles.push({ x:13, y:2, z:18 });
  lakes.draw({} as THREE.WebGLRenderer, new THREE.Scene(), rig, 1, false);
  assert.equal(lakes.u.uLake.value, null);
  lakes.clearTiles();
  lakes.draw({} as THREE.WebGLRenderer, new THREE.Scene(), rig, 1, true);
  assert.equal(lakes.u.uGlide.value.z, 0);
  lakes.dispose();
});
