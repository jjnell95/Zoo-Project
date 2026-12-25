// Small living specks in the air: fireflies among the plants in the evening, and pollen drifting through a low sun. One draw call,
// nothing moved from here: each speck wanders in the vertex shader round the plant it belongs to.
import * as THREE from 'three';
import type { Sim } from '../core/types.ts';
import { PROPS } from '../content/props.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';

/** Most specks in a zoo. A large park gets them round every so manieth plant. */
export const MOTES = 1500;
const VERT = /* glsl */`
attribute vec3 aSeed; uniform float uTime, uPixels, uFlies, uPollen; varying vec4 vInk;
void main(){
  vec3 p = position, s = aSeed; float t = uTime;
  // A few slow swings of unlike length never quite repeat. A firefly also dips and climbs as it goes.
  vec3 way = vec3(sin(t * 0.37 + s.x * 40.0) + 0.6 * sin(t * 0.83 + s.y * 31.0), 0.7 * sin(t * 0.61 + s.z * 27.0) + 0.3 * sin(t * 1.7 + s.x * 19.0), cos(t * 0.41 + s.y * 37.0) + 0.6 * cos(t * 0.71 + s.z * 23.0));
  float fly = step(uPollen, uFlies);
  p += way * mix(vec3(0.5, 0.22, 0.5), vec3(0.42, 0.24, 0.42), fly) + vec3(0.0, mix(0.55 + s.y * 0.9, 0.34 + s.y * 0.42, fly), 0.0);
  float blink = smoothstep(-0.25, 0.75, sin(t * (0.9 + 0.5 * s.z) + s.x * 60.0)), float1 = 0.45 + 0.55 * sin(t * 0.9 + s.z * 50.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  float size = mix(0.075, 0.30, fly) * uPixels; gl_PointSize = clamp(size, 2.0, 34.0);
  vInk = fly > 0.5 ? vec4(0.80, 1.0, 0.36, uFlies * blink * smoothstep(5.0, 10.0, size)) : vec4(1.0, 0.84, 0.5, uPollen * 0.62 * max(0.0, float1) * smoothstep(1.6, 4.0, size));
}
`;
const FRAG = /* glsl */`
varying vec4 vInk;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vInk.a < 0.01) discard; float ring = 1.0 - d; gl_FragColor = vec4((vInk.rgb * ring * ring * 0.55 + mix(vInk.rgb, vec3(1.0), 0.5) * exp(-d * d * 26.0)) * vInk.a, 1.0); }
`;
export class Motes {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private seen = -1; private wait = 0;
  constructor(private scene: THREE.Object3D, private sim: Sim, time: THREE.IUniform) {
    this.points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uTime: time, uPixels: { value: 1 }, uFlies: { value: 0 }, uPollen: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.points.name = 'Fireflies'; this.points.frustumCulled = false; this.points.renderOrder = 8; this.points.visible = false; scene.add(this.points);
  }
  /** `pixels` a tile. From further off than a speck is a dot, none are drawn. */
  frame(flies: number, pollen: number, pixels: number, dt: number): void {
    const on = this.points.visible = Math.max(flies, pollen) > 0.02 && pixels > 16; this.wait -= dt; if (!on) return;
    const v = this.sim.d.versions.props; if (v !== this.seen && this.wait <= 0) { this.seen = v; this.wait = 0.5; this.settle(); }
    const u = this.points.material.uniforms; u.uFlies.value = flies; u.uPollen.value = pollen; u.uPixels.value = pixels;
  }
  private settle(): void {
    const w = this.sim.state.world, home = this.sim.state.props.filter(p => { const d = PROPS[p.def]; return d && d.kind !== 'rock' && d.needs !== 'tank' && d.needs !== 'tidal'; }), step = Math.max(1, home.length * 3.5 / MOTES), pos: number[] = [], seed: number[] = [];
    for (let k = 0; k < home.length; k += step) { const p = home[Math.floor(k)], n = 2 + Math.floor(hash2(p.id, 5, 71) * 4); for (let i = 0; i < n && pos.length < MOTES * 3; i++) { const a = hash2(p.id, i, 72) * 6.283, r = 0.35 + hash2(p.id, i, 73) * 1.5, x = p.x + Math.cos(a) * r, z = p.y + Math.sin(a) * r; pos.push(x, groundY(w, x, z), z); seed.push(hash2(p.id, i, 74), hash2(p.id, i, 75), hash2(p.id, i, 76)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 3)); this.points.geometry.dispose(); this.points.geometry = g;
  }
  dispose(): void { this.scene.remove(this.points); this.points.geometry.dispose(); this.points.material.dispose(); }
}
