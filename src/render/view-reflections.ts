// One orthographic view looking up through all the ponds. The point on the
// surface and its reflection share a ray even when two lakes differ in height.
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';

export interface PoolTile { x: number; y: number; z: number }

/** Aim through the water. Only the depth row changes for the oblique near
 * plane. Along any ray seen from below, height increases towards the back.
 * This clips submerged feet without adding a branch to every land shader. */
export function aimThroughWater(camera: THREE.OrthographicCamera, r: Rig, tiles: PoolTile[]): boolean {
  let l = Infinity, h = -Infinity, b = Infinity, t = -Infinity, low = Infinity;
  const hw = r.span / 2, hh = hw / r.aspect;
  for (const p of tiles) {
    const dx = p.x - r.x, dz = p.z - r.y;
    const across = dx * r.right.x + dz * r.right.z, along = dx * r.up.x + dz * r.up.z;
    const up = (p.y - r.datum) * r.up.y;
    if (Math.abs(across) > hw + 1 || Math.abs(up + along) > hh + 1) continue;
    l = Math.min(l, across); h = Math.max(h, across);
    b = Math.min(b, up - along); t = Math.max(t, up - along); low = Math.min(low, p.y);
  }
  if (l > h) return false;
  camera.left = l - 1.2; camera.right = h + 1.2;
  camera.bottom = b - 1.2; camera.top = t + 1.2;
  camera.position.set(r.x, r.datum, r.y).addScaledVector(r.toEye, 160);
  camera.position.y = r.datum - 160 * r.toEye.y;
  camera.lookAt(r.x, r.datum, r.y); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const p = camera.projectionMatrix.elements, m = camera.matrixWorld.elements;
  p[2] = m[1] / 32; p[6] = m[5] / 32; p[10] = m[9] / 32;
  p[14] = (m[13] - low + .008) / 32 - 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return true;
}

export class Reflections {
  readonly tiles: PoolTile[] = [];
  readonly u = {
    uLake: { value: null as THREE.Texture | null },
    uThrough: { value: new THREE.Matrix4() },
    uGlide: { value: new THREE.Vector3() },
    uRain: { value: 0 },
  };
  private camera = new THREE.OrthographicCamera();
  private plate?: THREE.WebGLRenderTarget;
  private clear = new THREE.Color();
  private hidden: THREE.Object3D[] = [];
  private age = Infinity;
  private yaw = 0; private elevation = 0;
  private hide = (o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.material || (m.material as THREE.Material).userData?.byWater) return;
    o.visible = false; this.hidden.push(o);
  };
  clearTiles() { this.tiles.length = 0; this.age = Infinity; }
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, r: Rig, dt: number, enabled: boolean) {
    const u = this.u, c = this.camera;
    const gain = enabled && this.tiles.length ? Math.min(1, (31 - r.span) * .1) : 0;
    if (gain <= 0) { u.uGlide.value.z = 0; this.age = Infinity; return; }
    // Water keeps moving between the less frequent drawings of the bank.
    // A turn, a new photograph or a large pan must never use a stale view.
    this.age += dt;
    if (dt && this.age < .084 && this.yaw === r.yaw && this.elevation === r.toEye.y &&
        Math.hypot(r.x - c.position.x + 160*r.toEye.x, r.y - c.position.z + 160*r.toEye.z) < .18) return;
    if (!aimThroughWater(c, r, this.tiles)) { u.uGlide.value.z = 0; return; }
    this.yaw = r.yaw; this.elevation = r.toEye.y; this.age = 0;
    const plate = this.plate ??= new THREE.WebGLRenderTarget(512, 384, { colorSpace: THREE.SRGBColorSpace });
    const previous = gl.getRenderTarget(), background = scene.background, alpha = gl.getClearAlpha();
    const shadows = gl.shadowMap, auto = shadows.autoUpdate, needs = shadows.needsUpdate;
    gl.getClearColor(this.clear);
    try {
      // Never steal the main view's shadow update, and omit the water itself,
      // ground, labels, paint previews and other interface marks.
      shadows.autoUpdate = shadows.needsUpdate = false;
      scene.background = null; scene.traverseVisible(this.hide);
      gl.setRenderTarget(plate); gl.setClearColor(0, 0);
      gl.render(scene, c);
      u.uLake.value = plate.texture;
      u.uThrough.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      u.uGlide.value.set(1/(c.right-c.left), 1/(c.top-c.bottom), gain);
    } finally {
      gl.setRenderTarget(previous); gl.setClearColor(this.clear, alpha);
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0; scene.background = background;
      shadows.autoUpdate = auto; shadows.needsUpdate = needs;
    }
  }
  dispose() { this.plate?.dispose(); this.plate = undefined; this.u.uLake.value = null; this.age = Infinity; }
}
