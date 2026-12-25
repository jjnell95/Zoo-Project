// One lamp plan for the world and for portraits: warm key from the north-west, cool sky, a faint fill from the far side.
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';

/** Toward the key light. West and a little north, 51 degrees up: at rest it comes over the viewer's left shoulder. */
export const KEY = new THREE.Vector3(-0.81, 1.16, -0.48).normalize();
const FILL = new THREE.Vector3(0.45, 0.5, 0.9).normalize();
const KEY_POWER = 2.56, SKY_POWER = 1.24, FILL_POWER = 0.48;
/** Sky and bounce colours for a scene, plus the fill. Returned so the season can warm or cool them. */
export function fillLights(scene: THREE.Object3D): { sky: THREE.HemisphereLight; fill: THREE.DirectionalLight } {
  const sky = new THREE.HemisphereLight('#d2eaff', '#bd986e', SKY_POWER), fill = new THREE.DirectionalLight('#d7ebff', FILL_POWER); fill.position.copy(FILL); scene.add(sky, fill); return { sky, fill };
}
export function keyLight(scene: THREE.Object3D, map: number, radius: number): THREE.DirectionalLight {
  const l = new THREE.DirectionalLight('#ffebcc', KEY_POWER); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = radius; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.022; scene.add(l, l.target); return l;
}

/** What draws a thing into the shadow map. Only depth is kept there, so there is nothing to work out per dot. `bend` may move the corners first, as the thing's own material does. */
export function shadowOnly(key: string, bend: (vertex: string) => string = v => v, uniforms: Record<string, THREE.IUniform> = {}, dots = 'void main(){ gl_FragColor = vec4(1.0); }'): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, colorWrite: false });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = bend(s.vertexShader); s.fragmentShader = dots; }; m.customProgramCacheKey = () => 'mm-dark-' + key; return m;
}
/** Tiles the picture may slide before the shadow map is laid out afresh, and frames that may pass before it is drawn again: while things walk about, and when only leaves stir. */
const DRIFT = 1.2, STALE = { busy: 2, calm: 4 } as const, NEAR = 16, AFAR = 36;      // seen from further off nothing gets anywhere in three frames, and past AFAR tiles across not in four
/** Those are frames of a screen that shows sixty a second, and as much time must pass on a faster one: what moves gets no further there. A tenth short, so that a frame a moment early still counts. */
const BEAT = 0.9 / 60;
/** Keeps the shadow map over what is on screen. Its centre moves in whole texels and its size in steps, so edges never crawl, and it is only drawn again when what it holds has had time to move. */
export class Sun {
  /** How often the map has been asked for afresh, for tuning. */
  maps = 0;
  readonly light: THREE.DirectionalLight; private readonly right = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private step = -99; private age = 99; private old = 99; private slack = 1; private on = true; private at = { x: 1e9, y: 0 };
  private readonly dir = KEY.clone(); private lean = 1;
  constructor(private scene: THREE.Object3D, private size = 2048) { this.light = keyLight(scene, size, 2.2); this.light.shadow.autoUpdate = false; this.frame(); }
  private frame(): void { this.right.set(-this.dir.z, 0, this.dir.x).normalize(); this.up.crossVectors(this.dir, this.right).normalize(); }
  /** Turn the key light. A low sun grazes the land, so its shadows are held a little further off what throws them. */
  aim(dir: THREE.Vector3): void { if (dir.distanceToSquared(this.dir) < 1e-10) return; this.dir.copy(dir); this.lean = Math.min(2.4, Math.max(1, KEY.y / dir.y)); this.frame(); this.step = -99; }
  fit(r: Rig, busy = true, dt = 1): void {
    const l = this.light, hw = r.span / 2, hh = hw / r.aspect / r.toEye.y, need = Math.hypot(hw, hh) * 0.93 + 2.2 + DRIFT, step = Math.ceil(Math.log(need) / Math.log(1.18)), half = 1.18 ** step, cam = l.shadow.camera;
    if (!this.on) { if (l.castShadow && !l.shadow.map) { l.shadow.map = this.plate(); l.shadow.needsUpdate = true; } return; }   // drawn once: shaders that could look at a map must be given one, or nothing they draw appears
    const wait = (busy && r.span < AFAR ? STALE.busy + (r.span < NEAR ? 0 : 1) : STALE.calm) * this.slack; this.old += dt; if (++this.age >= wait && this.old >= wait * BEAT) l.shadow.needsUpdate = true;
    if (step !== this.step || Math.hypot(r.x - this.at.x, r.y - this.at.y) > DRIFT) {
      if (step !== this.step) { this.step = step; cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 1; cam.far = 260; cam.updateProjectionMatrix(); l.shadow.normalBias = (0.009 + half * 0.00084) * this.lean; l.shadow.radius = Math.min(3, Math.max(1.4, 26 / half * 2)); }
      this.at.x = r.x; this.at.y = r.y; const texel = half * 2 / this.size, u = Math.round((r.x * this.right.x + r.datum * this.right.y + r.y * this.right.z) / texel) * texel, v = Math.round((r.x * this.up.x + r.datum * this.up.y + r.y * this.up.z) / texel) * texel, d = r.x * this.dir.x + r.datum * this.dir.y + r.y * this.dir.z;
      l.target.position.set(0, 0, 0).addScaledVector(this.right, u).addScaledVector(this.up, v).addScaledVector(this.dir, d); l.position.copy(l.target.position).addScaledVector(this.dir, 130); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true;
    }
    if (l.shadow.needsUpdate) { this.age = this.old = 0; this.maps++; l.shadow.map ??= this.plate(); }
  }
  /** three.js would hang a full picture behind the depth. The thinnest there is will do. */
  private plate(): THREE.WebGLRenderTarget {
    const n = this.size, t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t;
  }
  /** Shadows on or off, and how fine. Off, the shaders stay as they are, skip their looks at the map and are handed one of a single dot. `bare` has them built again without, which takes a moment but suits a machine that cannot skip. `slack` stretches the wait between two drawings of the map. */
  set(on: boolean, size: number, bare = false, slack = 1): void { this.light.castShadow = on || !bare; this.on = on; this.slack = slack; this.step = -99; if (!on) this.light.shadow.radius = -1; const n = on ? size : 1; if (on && n === this.size) return; this.size = n; this.light.shadow.mapSize.set(n, n); this.shed(); }
  private shed(): void { const s = this.light.shadow; s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; }
  dispose(): void { this.scene.remove(this.light, this.light.target); this.shed(); this.light.dispose(); }
}
