import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rig } from '../src/render/view-camera.ts';
import { Sheet, terrainBatch, TRICKLE } from '../src/render/view-sheet.ts';
import { DIRT_STEPS, Ground } from '../src/render/view-ground.ts';
import { Shade } from '../src/render/view-shade.ts';
import { smallZoo } from './core-zoo.ts';

type Sized = THREE.Texture<{ width: number; height: number }>;

test('the temporary multisample target shrinks with the screen and disappears for very large squares', () => {
  assert.deepEqual(terrainBatch(6, 4, 192), [6, 2]);
  assert.deepEqual(terrainBatch(4, 6, 192), [4, 3]);
  for (const size of [192, 256, 320, 384, 448, 512, 640, 768, 896, 1024]) {
    const [a, b] = terrainBatch(6, 5, size);
    assert.ok((a === 1 && b === 1) || a * b * size * size <= 524288);
    assert.ok(a > 0 && a <= 6 && b > 0 && b <= 5);
  }
});

// A mock of the copy calls stores one pair of world pixel coordinates per
// destination square. Probe all square edges too, including negative origins.
test('turning, panning and repainting keep each terrain square at the same world pixel', () => {
  const sheet = new Sheet(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  const ring = new Map<string, number[]>();
  let target: THREE.WebGLRenderTarget | null = null,
    left = 0,
    bottom = 0,
    side = 0,
    draws = 0,
    copies = 0;
  let color = new THREE.Color('#393901'),
    alpha = 0.65;
  const gl = {
    initRenderTarget: () => ring.clear(),
    getRenderTarget: () => target,
    setRenderTarget: (t: typeof target) => {
      target = t;
    },
    getClearAlpha: () => alpha,
    getClearColor: (to: THREE.Color) => to.copy(color),
    setClearColor: (c: THREE.Color, a: number) => {
      color = c.clone();
      alpha = a;
    },
    render: (_scene: THREE.Scene, c: THREE.OrthographicCamera) => {
      assert.ok(target);
      left = Math.round(c.left + c.position.x);
      bottom = Math.round(c.bottom + c.position.y);
      assert.equal((left % side) + 0, 0);
      assert.equal((bottom % side) + 0, 0);
      assert.equal(Math.round(c.right - c.left), target.viewport.z);
      assert.equal(Math.round(c.top - c.bottom), target.viewport.w);
      assert.ok(target.viewport.z <= target.width && target.viewport.w <= target.height);
      draws++;
    },
    copyTextureToTexture: (src: Sized, dst: Sized, r: THREE.Box2, p: THREE.Vector2) => {
      assert.ok(r.min.x >= 0 && r.min.y >= 0 && r.max.x <= src.image.width && r.max.y <= src.image.height);
      for (let x = r.min.x; x < r.max.x; x += side)
        for (let y = r.min.y; y < r.max.y; y += side) {
          const dx = p.x + x - r.min.x,
            dy = p.y + y - r.min.y;
          assert.ok(dx >= 0 && dy >= 0 && dx + side <= dst.image.width && dy + side <= dst.image.height);
          ring.set(dx + ',' + dy, [left + x, bottom + y]);
          copies++;
        }
    },
  } as unknown as THREE.WebGLRenderer;
  for (const [w, h] of [
    [864, 540],
    [390, 844],
    [320, 568],
    [200, 200],
    [1920, 1080],
    [2160, 1232],
    [4080, 1710],
    [1152, 719],
  ]) {
    side = Math.max(192, Math.ceil(Math.max(w, h) / 320) * 64);
    camera.left = 0;
    camera.bottom = 0;
    camera.right = w;
    camera.top = h;
    camera.updateProjectionMatrix();
    for (let n = 0; n < 55; n++) {
      const x = ((n * 177) % 2041) - 1020,
        y = ((n * 129) % 1909) - 971;
      camera.position.set(x, y, 20);
      camera.updateMatrixWorld();
      if (n % 9 === 0) sheet.redo();
      if (n % 5 === 0) sheet.freshen();
      copies = draws = 0;
      sheet.paint(gl, camera, w, h, 0.05);
      assert.equal(copies, sheet.painted);
      if (!n && side === 192 && w * h > 100000) assert.ok(draws < copies);
      const { x: ox, y: oy } = sheet.u.uSheetAt.value,
        { x: rw, y: rh } = sheet.u.uSheetSize.value;
      for (let u = 0; u <= w + side - 2; u += side)
        for (let v = 0; v <= h + side - 2; v += side) {
          const i = Math.min(u, w - 1),
            j = Math.min(v, h - 1);
          const a = (ox + i) % rw,
            b = (oy + j) % rh;
          assert.deepEqual(ring.get(a - (a % side) + ',' + (b - (b % side))), [x + i - (a % side), y + j - (b % side)]);
        }
      assert.equal(target, null);
      assert.equal(alpha, 0.65);
      assert.equal(color.getHex(), 0x393901);
      sheet.paint(gl, camera, w, h, 1);
      sheet.paint(gl, camera, w, h, 1);
      assert.equal(sheet.painted, 0);
    }
  }
  sheet.dispose();
  assert.equal(sheet.u.uSheet.value, null);
});

test('projection movement excludes pans, ordinary following and reduced motion', () => {
  const rig = new Rig(100,100,0);
  rig.resize(1152,720);
  rig.place(48,50,32);
  rig.focus(36,0,52);
  assert.equal(rig.settling,true);
  assert.equal(rig.changingLens,false);
  rig.follow({x:21,y:55,up:2});
  assert.equal(rig.moving,true);
  assert.equal(rig.changingLens,false);
  rig.zoomBy(2);
  assert.equal(rig.changingLens,true);
  for (let i=0;i<22;i++) rig.update(1/30);
  assert.equal(rig.changingLens,false);
  rig.rotate(1);
  assert.equal(rig.changingLens,true);
  for (let i=0;i<14;i++) rig.update(1/30);
  assert.equal(rig.changingLens,false);
  rig.still=true;
  rig.rotate(-1);
  rig.zoomBy(2);
  assert.equal(rig.changingLens,false);
});

test('a turning camera paints just once, preserves settled squares and honours edits on landing', () => {
  const sheet = new Sheet(), camera = new THREE.OrthographicCamera(-1,1,1,-1,1,200);
  let draws=0, copies=0, released=0;
  const nested=new THREE.WebGLRenderTarget(40,20);
  let target=nested, alpha=.3;
  const release=()=>released++;
  const gl={
    initRenderTarget() {},
    getRenderTarget:()=>target, setRenderTarget:(t:typeof target)=>target=t,
    getClearColor:(to:THREE.Color)=>to.set('#21485b'), getClearAlpha:()=>alpha,
    setClearColor:(_:THREE.Color,a:number)=>alpha=a,
    copyTextureToTexture:()=>copies++,
    render:(_:THREE.Scene,c:THREE.Camera)=>{
      draws++;
      if (c===camera) {
        assert.deepEqual([target.width,target.height,target.samples],[576,360,0]);
        target.addEventListener('dispose',release);
      }
    },
  } as unknown as THREE.WebGLRenderer;
  const paint=(moving=false)=>{
    draws=copies=0;
    sheet.paint(gl,camera,1151,719,1/30,moving);
    assert.equal(sheet.u.uSheetMoving.value,moving);
    assert.equal(sheet.pixelsPerTile.value, (moving ? 576 : 1151) / 2, 'detail follows the actual target');
    assert.equal(target,nested);
    assert.equal(alpha,.3);
  };
  paint();
  const full=sheet.u.uSheet.value;
  paint(true);
  assert.notEqual(sheet.u.uSheet.value,full);
  assert.deepEqual([draws,copies,sheet.painted],[1,0,0]);
  assert.deepEqual(sheet.u.uSheetSize.value.toArray(),[1151,719]);
  paint();
  assert.equal(sheet.u.uSheet.value,full);
  assert.equal(draws,0);
  sheet.redo();
  paint(true);
  assert.deepEqual([draws,copies],[1,0]);
  paint();
  assert.ok(copies > 0 && sheet.painted >= copies);
  paint();
  assert.equal(sheet.painted,0);
  sheet.dispose();
  assert.equal(released,1);
  assert.equal(sheet.u.uSheet.value,null);
});

/** A chip that only counts: which squares were painted, by the corner of each in dots of the picture plane. */
function counting() {
  let target: THREE.WebGLRenderTarget | null = null;
  const squares: string[] = [];
  const gl = {
    initRenderTarget() {}, getRenderTarget: () => target, setRenderTarget: (t: typeof target) => { target = t; },
    getClearAlpha: () => 1, getClearColor: () => {}, setClearColor() {}, copyTextureToTexture() {},
    render: (_: THREE.Scene, c: THREE.OrthographicCamera) => {
      const side = target!.viewport.z / Math.round(target!.viewport.z / 192) || 192;
      for (let x = 0; x < target!.viewport.z; x += side) for (let y = 0; y < target!.viewport.w; y += side) squares.push(Math.round(c.left + c.position.x + x) + ',' + Math.round(c.bottom + c.position.y + y));
    },
  } as unknown as THREE.WebGLRenderer;
  return { gl, squares };
}

test('a small change goes over only the squares that show it, one at a time, and a season still goes over them all', () => {
  const sheet = new Sheet(), camera = new THREE.OrthographicCamera(0, 960, 576, 0, 1, 200), { gl, squares } = counting();
  camera.position.set(40, 30, 20); camera.updateMatrixWorld();
  const paint = (dt: number) => { squares.length = 0; sheet.paint(gl, camera, 960, 576, dt); return squares.slice(); };
  // Looking straight down the z axis, a dot of the picture is a unit of the world: squares of 192 dots, five by three and a bit in view.
  const all = paint(1).length; assert.ok(all >= 15);
  assert.equal(paint(1).length, 0);
  // A block inside one square, and one lying across the corner where four meet.
  sheet.touch(240, 230, 0, 250, 240, 3);
  sheet.touch(570, 380, 0, 580, 390, 3);
  // The first is painted at once if nothing has been lately, the rest keep their distance.
  const seen: string[] = [], gaps: number[] = [];
  for (let i = 0, last = 0; i < 400 && seen.length < 9; i++) { const got = paint(TRICKLE / 4); assert.ok(got.length <= 1, 'never a burst'); if (got.length) { seen.push(...got); gaps.push(i - last); last = i; } }
  assert.deepEqual(gaps, [0, 4, 4, 4, 4]);
  assert.deepEqual(seen, ['192,192', '384,192', '576,192', '384,384', '576,384'], 'the first noticed first, and no square twice');
  for (let i = 0; i < 20; i++) assert.equal(paint(TRICKLE).length, 0);
  // A change far outside the picture touches nothing that is kept.
  sheet.touch(5000, 5000, 0, 5010, 5010, 3);
  for (let i = 0; i < 4; i++) assert.equal(paint(TRICKLE).length, 0);
  // A mark does not outlive a fresh coat: the season goes over everything and the trickle has nothing left to do.
  sheet.touch(240, 230, 0, 250, 240, 3);
  sheet.freshen();
  let total = 0; for (let i = 0; i < 40; i++) total += paint(0.05).length;
  assert.equal(total, all);
  for (let i = 0; i < 4; i++) assert.equal(paint(TRICKLE).length, 0);
  // A slow machine is given two squares a frame, however long the frame took.
  sheet.freshen();
  assert.equal(paint(0.1).length, 2);
  sheet.dispose();
});

test('planting repaints every square it shows on in the next frame, even one already waiting its turn', () => {
  const sheet = new Sheet(), camera = new THREE.OrthographicCamera(0, 960, 576, 0, 1, 200), { gl, squares } = counting();
  camera.position.set(40, 30, 20); camera.updateMatrixWorld();
  const paint = () => { squares.length = 0; sheet.paint(gl, camera, 960, 576, 0.016); return squares.slice().sort(); };
  paint();
  // The same corner where four squares meet, first a little dirtier, then planted.
  sheet.touch(570, 380, 0, 580, 390, 3);
  assert.deepEqual(paint(), []);
  sheet.touch(570, 380, 0, 580, 390, 3, true);
  assert.deepEqual(paint(), ['384,192', '384,384', '576,192', '576,384']);
  for (let i = 0; i < 80; i++) assert.deepEqual(paint(), []);
  sheet.dispose();
});

test('an exhibit that is a little dirtier repaints its own corner of the park, and new land repaints it all', () => {
  const sim = smallZoo(), w = sim.state.world, scene = new THREE.Scene(), ground = new Ground(scene, new Shade(), sim), { gl } = counting();
  const camera = new THREE.OrthographicCamera(-20, 20, 12, -12, 1, 200); camera.position.set(w.w / 2, 60, w.h / 2); camera.lookAt(w.w / 2, 0, w.h / 2); camera.updateMatrixWorld();
  let whole = 0; const blocks: Parameters<Sheet['touch']>[] = [], sheet = ground.sheet, freshen = sheet.freshen.bind(sheet), touch = sheet.touch.bind(sheet);
  sheet.freshen = () => { whole++; freshen(); }; sheet.touch = (...box) => { blocks.push(box); touch(...box); };
  const look = () => { ground.readTiles(sim); ground.show(gl, camera, 960, 576, 1); };
  look(); whole = 0;
  look(); assert.deepEqual([whole, blocks.length], [0, 0], 'nothing changed, nothing to do');
  const e = sim.state.exhibits[0], xs = [...e.tiles].map(i => i % w.w), ys = [...e.tiles].map(i => Math.floor(i / w.w));
  // Less than a step of dirt is not painted at all.
  e.dirt += 100 / DIRT_STEPS / 4; look(); assert.deepEqual([whole, blocks.length], [0, 0]);
  e.dirt += 100 / DIRT_STEPS; look();
  assert.equal(whole, 0, 'dirt alone never asks for the whole park');
  assert.ok(blocks.length > 0 && blocks.length <= 6);
  for (const [x0, y0, z0, x1, y1, z1] of blocks) { assert.ok(x1 > Math.min(...xs) && x0 <= Math.max(...xs) && z1 > Math.min(...ys) && z0 <= Math.max(...ys), 'only blocks the exhibit lies on'); assert.ok(y0 < y1); }
  for (const x of [Math.min(...xs), Math.max(...xs) + 1]) for (const y of [Math.min(...ys), Math.max(...ys) + 1]) assert.ok(blocks.some(b => b[0] <= x && b[3] >= x && b[2] <= y && b[5] >= y), 'every corner of the exhibit is covered');
  assert.ok(blocks.every(b => !b[6]), 'and nothing is in a hurry');
  blocks.length = 0;
  // A tree that comes with a change to the exhibits is seen at once.
  sim.state.props.push({ id: 999999, def: 'oak', x: 2.5, y: 2.5, rot: 0, scale: 1 }); sim.d.versions.props++; look();
  assert.equal(whole, 0); assert.ok(blocks.length > 0 && blocks.every(b => b[6] === true));
  blocks.length = 0;
  w.terrain[0] = w.terrain[0] ? 0 : 1; look();
  assert.deepEqual([whole, blocks.length], [1, 0], 'other changes go over everything, as before');
  ground.dispose();
});

test('only a frame with a real wildlife drag uses the turning preview, even when the park is paused', () => {
  const rig = new Rig(96, 96, 1);
  rig.resize(1152, 720);
  rig.place(45, 53, 32);
  rig.close = true;
  rig.portrait({ x: 42, y: 54, up: 1.2 }, 2, 1.5, 0);
  const frame = () => { rig.update(.05); return rig.changingLens; };
  assert.equal(frame(), false);
  for (let i = 0; i < 5; i++) {
    rig.orbit(18, i);
    rig.orbit(0, 0);
    assert.equal(frame(), true);
  }
  assert.equal(frame(), false, 'release must paint at full resolution immediately');
  rig.orbit(0, 0);
  assert.equal(frame(), false);
  rig.orbit(0, 80);
  rig.close = false;
  assert.equal(frame(), false, 'the park must not inherit a pending wildlife turn');
});

test('a large park builds visible ground on demand and refreshes edited land after a long pan', async () => {
  const { field } = await import('./fixture-people.ts');
  const { Culler } = await import('../src/render/view-batch.ts');
  const { TERRAIN_IDS } = await import('../src/content/index.ts');
  const sim = field({ size: [256, 256] }), w = sim.state.world;
  const scene = new THREE.Scene(), ground = new Ground(scene, new Shade(), sim);
  const rig = new Rig(256, 256, 1), cull = new Culler();
  rig.resize(1400, 850);
  const meshes = () => {
    const list: THREE.Mesh[] = [];
    scene.traverse(m => { if (m instanceof THREE.Mesh && m.material === ground.material && m.geometry.boundingSphere) list.push(m); });
    return list;
  };
  const look = (x: number, y: number) => {
    rig.place(x, y, 22);
    cull.update(rig, 64, true);
    ground.update(cull);
    const list = meshes();
    assert.ok(list.length && list.length <= 64);
    const here = list.find(m => m.geometry.boundingSphere?.center.x === x && m.geometry.boundingSphere?.center.z === y);
    assert.ok(here, 'the visible chunk is ready in the same frame');
    return here;
  };
  const start = look(24, 24);
  let disposed = false;
  start.geometry.addEventListener('dispose', () => { disposed = true; });
  const n = start.geometry.getAttribute('position').count;
  assert.equal(ground.update(cull), false);
  look(232, 232);
  const pond = 24 + 24 * w.w;
  w.terrain[pond] = TERRAIN_IDS.indexOf('fresh');
  ground.readTiles(sim);
  ground.touch([pond]);
  for (let y = 232; y > 60; y -= 48) for (let x = 8; x < 256; x += 48) look(x, y);
  assert.ok(disposed, 'distant buffers retired');
  assert.ok(look(24, 24).geometry.getAttribute('position').count > n, 'the bank has its fine mesh');
  ground.dispose();
});
