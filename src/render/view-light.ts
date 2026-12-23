// One lamp plan for the world and for portraits: warm key from the north-west, cool sky, a faint fill from the far side.
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';
import { ELEVATION } from './view-camera.ts';

/** Toward the key light. West and a little north, 44 degrees up: at rest it comes over the viewer's left shoulder. */
export const KEY = new THREE.Vector3(-0.86, 0.98, -0.5).normalize();
const FILL = new THREE.Vector3(0.45, 0.5, 0.9).normalize();
const KEY_POWER = 2.62, SKY_POWER = 1.2, FILL_POWER = 0.42;
/** Sky and bounce colours for a scene, plus the fill. Returned so the season can warm or cool them. */
export function fillLights(scene: THREE.Object3D): { sky: THREE.HemisphereLight; fill: THREE.DirectionalLight } {
  const sky = new THREE.HemisphereLight('#E6F0FA', '#A9917C', SKY_POWER), fill = new THREE.DirectionalLight('#D9E8FF', FILL_POWER); fill.position.copy(FILL); scene.add(sky, fill); return { sky, fill };
}
export function keyLight(scene: THREE.Object3D, map: number, radius: number): THREE.DirectionalLight {
  const l = new THREE.DirectionalLight('#FFF1DC', KEY_POWER); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = radius; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.022; scene.add(l, l.target); return l;
}

/** Keeps the shadow map over what is on screen. Its centre moves in whole texels and its size in steps, so edges never crawl. */
export class Sun {
  readonly light: THREE.DirectionalLight; private readonly right = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private step = -99;
  constructor(private scene: THREE.Object3D, private size = 2048) { this.light = keyLight(scene, size, 2.2); this.right.set(-KEY.z, 0, KEY.x).normalize(); this.up.crossVectors(KEY, this.right).normalize(); }
  fit(r: Rig): void {
    const hw = r.span / 2, hh = hw / r.aspect / Math.sin(ELEVATION), need = Math.hypot(hw, hh) * 0.93 + 2.2, step = Math.ceil(Math.log(need) / Math.log(1.18)), half = 1.18 ** step, cam = this.light.shadow.camera;
    if (step !== this.step) { this.step = step; cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 1; cam.far = 260; cam.updateProjectionMatrix(); this.light.shadow.normalBias = 0.012 + half * 0.0009; this.light.shadow.radius = Math.min(3, Math.max(1.4, 26 / half * 2)); }
    const texel = half * 2 / this.size, u = Math.round((r.x * this.right.x + r.datum * this.right.y + r.y * this.right.z) / texel) * texel, v = Math.round((r.x * this.up.x + r.datum * this.up.y + r.y * this.up.z) / texel) * texel, d = r.x * KEY.x + r.datum * KEY.y + r.y * KEY.z;
    this.light.target.position.set(0, 0, 0).addScaledVector(this.right, u).addScaledVector(this.up, v).addScaledVector(KEY, d); this.light.position.copy(this.light.target.position).addScaledVector(KEY, 130);
    this.light.updateMatrixWorld(); this.light.target.updateMatrixWorld();
  }
  /** Shadows on or off, and how fine. */
  set(on: boolean, size: number): void { this.light.castShadow = on; if (size === this.size) return; this.size = size; this.step = -99; this.light.shadow.mapSize.set(size, size); this.light.shadow.map?.dispose(); this.light.shadow.map = null; }
  dispose(): void { this.scene.remove(this.light, this.light.target); this.light.dispose(); }
}
