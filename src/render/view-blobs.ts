// A soft dark patch under whatever stands on the ground. Under animals it is always there: it sets them on their feet and
// picks them out from grass of their own colour. In the plain picture, which has no lamp shadows, everything gets one.
import * as THREE from 'three';
import { GLSL_HAZE_PARS, hazeUniforms, type HazeUniforms } from './view-haze.ts';
import { GLSL_MOOD_PARS, type MoodUniforms } from './view-mood.ts';
import { GLSL_NOISE } from './view-shade.ts';
import type { TerrainId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { TERRAIN } from '../content/terrain.ts';

const STRIDE = 9;
const VERT = /* glsl */`
attribute vec4 aPlace; attribute vec4 aShape; attribute float aDark; varying vec3 vUv; varying vec3 vWorld;
void main(){ vec2 q = position.xz; vec3 p = vec3(q.x * aShape.x, 0.006 + q.x * aShape.x * aShape.z + q.y * aShape.y * aShape.w, q.y * aShape.y); float c = cos(aPlace.w), s = sin(aPlace.w); vUv = vec3(q, aDark);
  vWorld = vec3(p.x * c - p.z * s + aPlace.x, p.y + aPlace.y, p.x * s + p.z * c + aPlace.z); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }
`;
// A negative darkness means a square footprint, one of 2 and over a firm patch (FIRM) that stays dark to nearly half way out.
// The patch is laid over ground that the wildlife camera's air has already paled (view-haze.ts), so far off it takes the
// same air: the colour here is the one the screen shows, not linear light.
const FRAG = /* glsl */`
precision highp float; varying vec3 vUv; varying vec3 vWorld;
${GLSL_HAZE_PARS}
#ifdef AIR
${GLSL_NOISE} uniform float uTime;
${GLSL_MOOD_PARS}
#endif
void main(){ vec2 a = abs(vUv.xy); float d = vUv.z < 0.0 ? max(a.x, a.y) : length(a); vec3 dark = vec3(0.062, 0.046, 0.029); if (uHaze.a > 0.0) dark = mix(dark, pow(uHaze.rgb, vec3(0.4545)), hazeAt(vWorld));
  float firm = step(1.5, vUv.z), deep = abs(vUv.z) - 2.0 * firm;
  gl_FragColor = vec4(dark, deep * (vUv.z < 0.0 ? 1.0 - smoothstep(0.72, 1.0, d) : 1.0 - smoothstep(mix(0.12, 0.42, firm), 1.0, d)));
  #ifdef AIR
    if (uAir.a > 0.0) gl_FragColor.a *= 1.0 - min(1.0, 1.25 * airAt(vWorld, glowAt(vWorld.xz)));      // it lies under the same mist as the land
  #endif
}
`;
/** Add to a darkness for a patch with a firm middle: the line of shade right under a hoof, which a soft patch hides beneath the hoof itself. */
export const FIRM = 2;

/* ------------------------------------------------------------------ coat against ground */
/** What the painter makes of each ground, next to the mean of its two catalogue tones. Measured in the running game on flat, sunlit land:
 *  the grasses and forest floors come out a good deal darker than their swatch, bare grounds nearly as given. */
const PAINTED: Partial<Record<TerrainId, number>> = { savanna: 0.78, jungle: 0.77, woodland: 0.77, taiga: 0.76, hummocks: 0.8, straw: 0.83, redearth: 0.84, clay: 0.84, prairie: 0.88, meadow: 0.89, moss: 1.14 };
/** How light each ground is as it is painted, by index into TERRAIN_IDS: the root of its luminance, the same measure as a coat's `light`.
 *  One number per ground the year round: a coat that changed its print with every turn of the season would be worse than one a shade off in spring. */
export const GROUND_LIGHT: readonly number[] = TERRAIN_IDS.map(t => { const a = new THREE.Color(TERRAIN[t].color), b = new THREE.Color(TERRAIN[t].colorB); return Math.sqrt((a.r + b.r) * 0.15 + (a.g + b.g) * 0.3 + (a.b + b.b) * 0.05) * (PAINTED[t] ?? (TERRAIN[t].water ? 0.68 : 0.95)); });
/** A lion on dry grass is meant to be hard to see, but not by the guests who paid. A coat within CLEAR of the lightness of the ground is
 *  printed a little lighter or darker: whichever leaves it further from the ground, so the print never ends up closer than the coat was.
 *  Where the two come out much the same, dark ground tips it toward lighter (a darker print would only merge with its own shadow) and
 *  pale ground toward darker. */
export const CLEAR = 0.13;
export function standOut(coat: number, ground: number): number {
  if (Math.abs(coat - ground) >= CLEAR) return 1;
  const up = Math.min(1.25, ((ground + CLEAR) / coat) ** 2), down = Math.max(0.74, ((ground - CLEAR) / coat) ** 2), lean = Math.min(0.02, Math.max(-0.02, (0.55 - ground) * 0.2));
  return coat * Math.sqrt(up) - ground + lean >= ground - coat * Math.sqrt(down) ? up : down;
}
/** The patch under a whole body: how dark, and how much of its usual size. A coat close to the ground in lightness gets a deeper one to
 *  stand on, but only a coat pale enough to show against it. Where the lamp throws shadows a big animal already stands in its own, and a
 *  full patch on top of that is a black pool with a dark animal lost in it: there the patch shrinks toward the feet and fades with size,
 *  and `feet` says how much of their usual shade the big feet keep. */
export function bodyPatch(dark: number, half: number, coat: number, ground: number, lamp: boolean): { dark: number; size: number; alike: number; feet: number } {
  const pale = Math.min(1, Math.max(0, (coat - 0.3) / 0.2)), alike = Math.max(0, 1 - Math.abs(coat - ground) * 5) * pale;
  if (!lamp) return { dark: Math.min(0.68, dark * (1 + 0.52 * alike)), size: 1, alike, feet: 1 };
  const big = Math.min(1, Math.max(0, (half - 0.45) / 0.9));
  return { dark: Math.min(0.68, dark * (1 + 0.52 * alike)) * (1 - 0.5 * big) * (0.7 + 0.3 * pale), size: 1 - 0.22 * big, alike, feet: 1 - 0.35 * big };
}

export class Blobs {
  private data = new Float32Array(STRIDE * 128); private n = 0; private geo!: THREE.InstancedBufferGeometry; private buf!: THREE.InstancedInterleavedBuffer; private readonly mesh: THREE.Mesh; private readonly material: THREE.ShaderMaterial;
  constructor(private scene: THREE.Object3D, haze: HazeUniforms = hazeUniforms(), air?: MoodUniforms & Record<'uTime' | 'uNoise', THREE.IUniform>) {
    this.material = new THREE.ShaderMaterial({ defines: air ? { AIR: '' } : {}, uniforms: { ...air, uHazeAt: haze.uHazeAt, uHaze: haze.uHaze }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.5; this.bind(); scene.add(this.mesh);
  }
  private bind(): void {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3)); this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE); this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('aShape', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); g.setAttribute('aDark', new THREE.InterleavedBufferAttribute(this.buf, 1, 8)); this.mesh.geometry.dispose(); this.mesh.geometry = this.geo = g;
  }
  begin(): void { this.n = 0; }
  /** `long` and `wide` are half sizes, `slope` and `bank` the ground's rise along and across. */
  add(x: number, y: number, z: number, heading: number, long: number, wide: number, dark: number, slope = 0, bank = 0): void {
    if ((this.n + 1) * STRIDE > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; this.bind(); }
    const o = this.n++ * STRIDE, d = this.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = heading; d[o + 4] = long; d[o + 5] = wide; d[o + 6] = slope; d[o + 7] = bank; d[o + 8] = dark;
  }
  end(): void { this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; if (!this.n) return; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * STRIDE); this.buf.needsUpdate = true; }
  dispose(): void { this.scene.remove(this.mesh); this.geo.dispose(); this.material.dispose(); }
}
