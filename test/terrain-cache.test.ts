import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Sheet, terrainBatch } from '../src/render/view-sheet.ts';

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
