import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Backdrop } from '../src/render/view-backdrop.ts';

function sample() {
  const scene = new THREE.Scene(),
    c = new THREE.OrthographicCamera(-2, 2, 2, -2, 1, 100);
  c.position.set(2, 3, 6);
  c.updateMatrixWorld();
  const pine = new THREE.MeshLambertMaterial(),
    walls = new THREE.MeshLambertMaterial();
  const glow = new THREE.DirectionalLight();
  const tree = new THREE.Mesh(undefined, pine),
    herd = new THREE.Mesh();
  const house = new THREE.BatchedMesh(1, 12, 0, walls),
    rides = new THREE.BatchedMesh(1, 12, 0, walls);
  house.userData.stationary = true;
  scene.add(glow, tree, herd, house, rides);
  let target: THREE.WebGLRenderTarget | null = null,
    captures = 0,
    frames = 0,
    broken = false;
  const buffer = new Backdrop(scene, new Set([pine, walls]));
  const gl = {
    getRenderTarget: () => target,
    setRenderTarget: (t: typeof target) => {
      target = t;
    },
    render: () => {
      const seen = (o: THREE.Object3D) => o.visible && c.layers.test(o.layers);
      assert.ok(seen(glow));
      if (target) {
        captures++;
        assert.ok(target.depthTexture);
        assert.ok(seen(tree) && seen(house));
        assert.ok(!seen(herd) && !seen(rides));
        if (broken) throw Error('Lost context');
      } else {
        frames++;
        assert.ok(seen(herd) && seen(rides));
        assert.ok(!seen(tree) && !seen(house));
        const preview = scene.children.at(-1) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
        assert.ok(seen(preview) && preview.material.uniforms.distanceMap.value);
        assert.ok(preview.material.depthWrite);
      }
    },
  } as unknown as THREE.WebGLRenderer;
  const check = () => {
    assert.equal(target, null);
    assert.equal(c.layers.mask, 1);
    assert.ok(scene.children.every((o) => o.layers.mask === 1));
    assert.ok(!scene.children.at(-1)?.visible);
  };
  const draw = (stamp = 'spring', w = 864) => {
    buffer.draw(gl, c, w, 540, stamp, 0.1);
    check();
    return [captures, frames];
  };
  return {
    draw,
    check,
    c,
    scene,
    buffer,
    fail: (on: boolean) => {
      broken = on;
    },
  };
}

test('one view shares stationary surfaces, keeping live depth, herd, lights and rides', () => {
  const { draw, buffer, c, scene } = sample();
  assert.deepEqual(draw(), [1, 1]);
  c.position.x += 1e-13;
  c.updateMatrixWorld();
  assert.deepEqual(draw(), [1, 2]);
  c.position.x += 0.03;
  c.updateMatrixWorld();
  assert.deepEqual(draw(), [2, 3]);
  c.left -= 0.1;
  c.updateProjectionMatrix();
  assert.deepEqual(draw(), [3, 4]);
  assert.deepEqual(draw('summer'), [4, 5]);
  assert.deepEqual(draw('summer', 900), [5, 6]);
  for (let i = 0; i < 15; i++) draw('summer', 900);
  assert.deepEqual(draw('summer', 900), [6, 22]);
  buffer.invalidate();
  assert.deepEqual(draw('summer', 900), [7, 23]);
  buffer.drop();
  assert.deepEqual(draw('summer', 900), [8, 24]);
  buffer.dispose();
  assert.equal(scene.children.length, 5);
});

test('an interrupted scenery pass restores the camera, lights and render target', () => {
  const { draw, fail, check, buffer } = sample();
  fail(true);
  assert.throws(() => draw(), /Lost context/);
  check();
  fail(false);
  assert.deepEqual(draw(), [2, 1]);
  buffer.dispose();
});
