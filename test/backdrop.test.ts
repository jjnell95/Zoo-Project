import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Backdrop, SOON, LATE } from '../src/render/view-backdrop.ts';

function sample() {
  const scene = new THREE.Scene(),
    c = new THREE.OrthographicCamera(-2, 2, 2, -2, 1, 100);
  c.position.set(2, 3, 6);
  c.updateMatrixWorld();
  const pine = new THREE.MeshLambertMaterial(),
    walls = new THREE.MeshLambertMaterial();
  const glow = new THREE.DirectionalLight();
  const tree = new THREE.Mesh(undefined, pine),
    herd = new THREE.Mesh(),
    grove = new THREE.InstancedMesh(new THREE.BufferGeometry(), pine, 4);
  const house = new THREE.BatchedMesh(1, 12, 0, walls),
    rides = new THREE.BatchedMesh(1, 12, 0, walls);
  house.userData.stationary = true;
  scene.add(glow, tree, herd, house, rides, grove);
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
  let drift = 1, prepared = 0, motion = 1;
  const draw = (stamp = 'spring', w = 864) => {
    buffer.draw(gl, c, w, 540, stamp, 0.1, drift, () => prepared++, motion);
    assert.equal(prepared, captures, 'Only repaint the ground on an actual scenery capture');
    check();
    return [captures, frames];
  };
  return {
    draw,
    check,
    c,
    scene,
    buffer,
    glow,
    grove,
    house,
    rides,
    herd,
    slowSky: ()=>{motion=.35;},
    fail: (on: boolean) => {
      broken = on;
    },
    cloud: (deep: number) => {
      drift = deep;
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
  for (let i = 0; i < 29; i++) draw('summer', 900);
  assert.deepEqual(draw('summer', 900), [6, 36]);
  buffer.invalidate();
  assert.deepEqual(draw('summer', 900), [7, 37]);
  buffer.drop();
  assert.deepEqual(draw('summer', 900), [8, 38]);
  assert.equal(buffer.redraws, 8);
  buffer.dispose();
  assert.equal(scene.children.length, 6);
});

test('kept scenery is drawn again sooner once something standing in it has changed, and only then', () => {
  const { draw, buffer, glow, grove, house, rides, herd, cloud } = sample();
  /** Frames of a tenth of a second until the scenery is next drawn afresh. */
  let [drawn] = draw();
  const wait = () => {
    for (let n = 1; n < 99; n++) if (draw()[0] > drawn) return drawn++, n;
    return 99;
  };
  const frames = (seconds: number) => {
    let n = 0;
    for (let age = 0; !(age > seconds); age += 0.1) n++;
    return n;
  };
  const late = frames(LATE), soon = frames(SOON);
  assert.ok(soon < late);
  // Clouds alone: the long wait, every time.
  assert.equal(wait(), late);
  assert.equal(wait(), late);
  // A tree turns with the season, a fence weathers, paper is dropped: copies are packed anew.
  grove.instanceMatrix.needsUpdate = true;
  assert.equal(wait(), soon);
  assert.equal(wait(), late);
  grove.count = 3;
  assert.equal(wait(), soon);
  grove.geometry = new THREE.BufferGeometry();
  assert.equal(wait(), soon);
  // A stall shuts: its batch counts the change. The weather dims the lamp.
  house.userData.edits = 1;
  assert.equal(wait(), soon);
  glow.intensity *= 0.9;
  assert.equal(wait(), soon);
  glow.color.set('#daeaff');
  assert.equal(wait(), soon);
  // What is drawn live each frame never calls for a new picture.
  rides.userData.edits = 5;
  herd.geometry = new THREE.BufferGeometry();
  assert.equal(wait(), late);
  // Under cloud twice as deep the shade moves on twice as much in a second: the long wait is the old short one, and a thin sky buys no longer one.
  cloud(2);
  assert.equal(wait(), frames(LATE / 2));
  assert.ok(frames(LATE / 2) <= soon);
  grove.instanceMatrix.needsUpdate = true;
  assert.equal(wait(), soon);
  cloud(0.5);
  assert.equal(wait(), late);
  buffer.dispose();
});

test('reduced sky motion defers cloud redraws but preserves prompt building updates',()=>{
  const {buffer,draw,slowSky,house}=sample();
  slowSky();draw();
  for(let n=0;n<40;n++)assert.equal(draw()[0],1);
  house.userData.edits=1;
  assert.equal(draw()[0],2);
  for(let n=0;n<82;n++)assert.equal(draw()[0],2);
  assert.equal(draw()[0],3);
  buffer.dispose();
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

test('a distance copy alone keeps a standing tree, but moving its instance still changes the grove',()=>{
  const {draw,buffer,grove}=sample();
  grove.userData.backdropShape=grove.geometry.id;
  draw();
  grove.geometry=new THREE.BufferGeometry();
  for(let k=0;k<18;k++)assert.equal(draw()[0],1);
  grove.instanceMatrix.needsUpdate=true;
  assert.equal(draw()[0],2);
  buffer.dispose();
});
