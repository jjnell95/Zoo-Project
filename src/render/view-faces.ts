// Faces over the animals when something in their exhibit changes for better or worse, and now and then a little bubble over a guest who
// badly needs something or has just been delighted. Drawn in screen pixels on top of everything, on real time, so that a paused game answers too.
import * as THREE from 'three';
import type { GuestGroup, Sim, SimEvents } from '../core/types.ts';
import { groundY, lerp } from '../core/grid.ts';
import { ADULT, BODY } from './people-parts.ts';
import type { AnimalRenderer } from './animals.ts';
import type { Rig } from './view-camera.ts';

/** Sizes in CSS pixels, times in seconds. */
export const FACE = { size: 26, life: 1.6, fade: 0.35 }, BUBBLE = { size: 23, life: 2.6, most: 5, rest: 16, span: 40 };
export const GLYPH = { smile: 0, frown: 1, heart: 2, food: 3, drink: 4, restroom: 5, tired: 6 } as const;
type Glyph = keyof typeof GLYPH;
interface Mark { glyph: number; age: number; life: number; size: number; animal: number; group: number; x: number; y: number; z: number }

const CAP = 160, STRIDE = 8;
const VERT = /* glsl */`
attribute vec4 aAt; attribute vec4 aLook; uniform vec2 uPixels; varying vec2 vP; flat varying float vGlyph; varying float vFade; varying float vDot;   // aAt: world place and rise in pixels. aLook: glyph, half size in pixels, opacity
void main(){ vP = position.xy * 1.3; vGlyph = aLook.x; vFade = aLook.z; vDot = 1.3 / max(aLook.y, 0.5); vec4 c = projectionMatrix * viewMatrix * vec4(aAt.xyz, 1.0); vec2 px = floor((c.xy * 0.5 + 0.5) * uPixels) + vec2(0.0, aAt.w); gl_Position = vec4((px + position.xy * aLook.y * 1.3) / uPixels * 2.0 - 1.0, -0.99, 1.0); }
`;
const FRAG = /* glsl */`
precision highp float; varying vec2 vP; flat varying float vGlyph; varying float vFade; varying float vDot;
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
vec4 col = vec4(0.0);
void lay(float d, vec3 c, float a){ float k = (1.0 - smoothstep(-0.5, 0.5, d / vDot)) * a; col = vec4(mix(col.rgb, c, k / max(1e-4, k + col.a * (1.0 - k))), k + col.a * (1.0 - k)); }
void main(){
  vec2 p = vP; int g = int(vGlyph + 0.5);
  if (g < 2) {
    vec3 hi = g == 0 ? vec3(0.50, 0.90, 0.27) : vec3(1.0, 0.44, 0.33), lo = g == 0 ? vec3(0.16, 0.62, 0.13) : vec3(0.80, 0.13, 0.08), ink = g == 0 ? vec3(0.04, 0.24, 0.03) : vec3(0.30, 0.03, 0.02);
    lay(length(p - vec2(0.05, -0.13)) - 1.03, vec3(0.0), 0.28); lay(length(p) - 1.02, ink, 1.0); lay(length(p) - 0.87, mix(lo, hi, smoothstep(-0.8, 0.75, p.y - p.x * 0.35)), 1.0); lay(length((p - vec2(-0.2, 0.52)) * vec2(1.0, 1.75)) - 0.42, vec3(1.0), 0.30);
    vec2 e = vec2(abs(p.x) - 0.31, p.y - 0.20); lay(length(e * vec2(1.35, 1.0)) - 0.17, ink, 1.0); lay(length(vec2(p.x + (p.x > 0.0 ? -0.27 : 0.35), p.y - 0.27)) - 0.055, vec3(1.0), 0.95);
    vec2 m = g == 0 ? p - vec2(0.0, -0.02) : vec2(p.x, -p.y - 0.62); float arc = abs(length(m) - 0.50) - 0.085; arc = max(arc, m.y + 0.16); lay(min(arc, length(vec2(abs(m.x) - 0.473, m.y + 0.16)) - 0.085), ink, 1.0);
  } else {
    float b = min(length(p - vec2(0.0, 0.14)) - 0.92, seg(p, vec2(0.0, -0.6), vec2(0.0, -0.98), 0.12)); lay(b - 0.12 + 0.0, vec3(0.24, 0.16, 0.08), 0.92); lay(b, vec3(1.0, 0.985, 0.93), 1.0); p -= vec2(0.0, 0.14);
    if (g == 2) { vec2 h = vec2(abs(p.x), p.y + 0.06); float d = h.x + h.y > 0.52 ? length(h - vec2(0.255, 0.255)) - 0.36 : max(-1.0, (h.x + h.y * -1.0 - 0.53) * 0.707); d = h.y > 0.255 || h.x + h.y > 0.5 ? length(h - vec2(0.255, 0.255)) - 0.33 : (h.x - h.y - 0.47) * 0.707; lay(d, vec3(0.93, 0.20, 0.32), 1.0); lay(length((p - vec2(-0.27, 0.28)) * vec2(1.0, 1.4)) - 0.1, vec3(1.0, 0.75, 0.78), 0.9); }
    else if (g == 3) { lay(max(length((p - vec2(0.0, 0.08)) * vec2(0.86, 1.05)) - 0.5, -p.y + 0.10), vec3(0.89, 0.55, 0.20), 1.0); lay(box(p - vec2(0.0, 0.05), vec2(0.6, 0.075), 0.06), vec3(0.36, 0.68, 0.20), 1.0); lay(box(p - vec2(0.0, -0.10), vec2(0.56, 0.105), 0.08), vec3(0.42, 0.20, 0.10), 1.0); lay(box(p - vec2(0.0, -0.31), vec2(0.56, 0.11), 0.09), vec3(0.89, 0.55, 0.20), 1.0); for (int i = 0; i < 3; i++) lay(length(p - vec2(-0.24 + float(i) * 0.24, 0.36 + (i == 1 ? 0.08 : 0.0))) - 0.045, vec3(1.0, 0.92, 0.70), 1.0); }
    else if (g == 4) { lay(seg(p, vec2(0.04, 0.2), vec2(0.2, 0.68), 0.05), vec3(0.88, 0.20, 0.17), 1.0); float w = 0.30 + p.y * 0.14; lay(max(abs(p.x) - w, abs(p.y + 0.1) - 0.42), vec3(0.16, 0.50, 0.86), 1.0); lay(max(abs(p.x) - w, abs(p.y + 0.12) - 0.13), vec3(1.0), 1.0); lay(box(p - vec2(0.0, 0.34), vec2(0.42, 0.065), 0.05), vec3(0.88, 0.93, 0.97), 1.0); }
    else if (g == 5) { lay(box(p, vec2(0.6, 0.6), 0.14), vec3(0.13, 0.42, 0.76), 1.0); for (int i = 0; i < 2; i++) { vec2 q = p - vec2(i == 0 ? -0.27 : 0.27, 0.0); lay(length(q - vec2(0.0, 0.33)) - 0.11, vec3(1.0), 1.0); lay(i == 0 ? box(q - vec2(0.0, -0.10), vec2(0.13, 0.31), 0.05) : max(abs(q.x) - 0.07 - (0.18 - q.y) * 0.24, abs(q.y + 0.10) - 0.31), vec3(1.0), 1.0); } }
    else for (int i = 0; i < 2; i++) { float s = i == 0 ? 0.30 : 0.19; vec2 q = (p - (i == 0 ? vec2(-0.13, -0.12) : vec2(0.34, 0.35))) / s; float d = min(min(seg(q, vec2(-0.9, 0.9), vec2(0.9, 0.9), 0.24), seg(q, vec2(0.9, 0.9), vec2(-0.9, -0.9), 0.24)), seg(q, vec2(-0.9, -0.9), vec2(0.9, -0.9), 0.24)) * s; lay(d, vec3(0.30, 0.38, 0.72), 1.0); }
  }
  if (col.a * vFade < 0.004) discard; gl_FragColor = vec4(col.rgb, col.a * vFade);
}
`;
/** Out past full size and back, the way a thing pops up. */
const pop = (t: number) => (t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
/** What a group would complain of loudest, if anything is bad enough to show. */
export function needOf(g: Pick<GuestGroup, 'hunger' | 'thirst' | 'bladder' | 'energy'>): Glyph | null {
  const list: [number, Glyph][] = [[g.bladder, 'restroom'], [g.thirst, 'drink'], [g.hunger, 'food'], [g.energy, 'tired']]; let worst = 16, who: Glyph | null = null; for (const [v, k] of list) if (v < worst) { worst = v; who = k; } return who;
}

export class Faces {
  private readonly live: Mark[] = []; private readonly data = new Float32Array(CAP * STRIDE); private readonly buf: THREE.InstancedInterleavedBuffer; private readonly geo = new THREE.InstancedBufferGeometry(); private readonly mesh: THREE.Mesh; private readonly mat: THREE.ShaderMaterial;
  private readonly shown = new Map<number, number>(); private clock = 0; private time = 0; still = false;
  constructor(private scene: THREE.Object3D, private animals: Pick<AnimalRenderer, 'topOf'>) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE); this.buf.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('aAt', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); this.geo.setAttribute('aLook', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uPixels: { value: new THREE.Vector2(1, 1) } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }); this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.mesh.visible = false; scene.add(this.mesh);
  }
  get active() { return !!this.live.length; }
  get bubbles() { return this.mesh; }
  /** Something was put into their exhibit, or taken out of it. A new face takes the place of the old one. */
  react(e: SimEvents['reaction']): void {
    if (!e.tone) return; e.animals.slice(0, 90).forEach((id, i) => { const at = this.live.findIndex(m => m.animal === id); if (at >= 0) this.live.splice(at, 1); this.add({ glyph: e.tone > 0 ? GLYPH.smile : GLYPH.frown, age: -Math.min(0.25, i * 0.03), life: FACE.life, size: FACE.size, animal: id }); });
  }
  private add(m: Partial<Mark> & { glyph: number; life: number; size: number }): void { if (this.live.length < CAP) this.live.push({ age: 0, animal: 0, group: 0, x: 0, y: 0, z: 0, ...m }); }
  /** One bubble over a party, unless they had one lately or enough of them are up. */
  tell(group: number, glyph: Glyph): void {
    if ((this.shown.get(group) ?? -99) > this.time - BUBBLE.rest || this.live.reduce((n, m) => n + (m.group ? 1 : 0), 0) >= BUBBLE.most) return; this.shown.set(group, this.time); this.add({ glyph: GLYPH[glyph], life: BUBBLE.life, size: BUBBLE.size, group });
  }
  /** How many are up, for tests. */
  get count(): number { return this.live.length; }
  frame(sim: Sim, alpha: number, dt: number, rig: Rig, dense: number, running: boolean): void {
    this.time += dt; const w = sim.state.world;
    if (!rig.close && running && rig.span < BUBBLE.span && (this.clock += dt) > 0.6) { // look over the crowd in the picture for somebody in real need
      this.clock = 0; const near = sim.state.guests.filter(g => { const dx = g.x - rig.x, dy = g.y - rig.y; return Math.abs(dx * rig.right.x + dy * rig.right.z) < rig.span * 0.48 && Math.abs(dx * rig.up.x + dy * rig.up.z) < rig.span / rig.aspect * 0.46; });
      if (near.length) for (let k = 0; k < 3; k++) { const g = near[Math.floor(Math.random() * near.length)]; if (g.state === 'use' || g.state === 'leave' || g.state === 'arrive') continue; const need = needOf(g); if (need) this.tell(g.id, need); } if (this.shown.size > 400) for (const [id, t] of this.shown) if (t < this.time - BUBBLE.rest) this.shown.delete(id);
    }
    let n = 0; const d = this.data;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i]; m.age += dt; if (m.age > m.life + FACE.fade) { this.live.splice(i, 1); continue; } if (rig.close || m.age < 0 || (m.group && rig.span > BUBBLE.span)) continue;
      if (m.animal) { const t = this.animals.topOf(m.animal); if (t) { m.x = t.x; m.y = t.y; m.z = t.z; } else if (!m.y) { const a = sim.d.byId.animal(m.animal); if (!a) { this.live.splice(i, 1); continue; } m.x = a.x; m.z = a.y; m.y = groundY(w, a.x, a.y) + 1; } }
      else { const g = sim.d.byId.group(m.group); if (!g) { this.live.splice(i, 1); continue; } m.x = lerp(g.px, g.x, alpha); m.z = lerp(g.py, g.y, alpha); m.y = groundY(w, m.x, m.z) + BODY.top * ADULT + 0.06; }
      const grow = this.still ? 1 : pop(Math.min(1, m.age / 0.24)), fade = 1 - Math.max(0, (m.age - m.life) / FACE.fade), half = m.size / 2 * dense, bob = this.still ? 0 : Math.sin(m.age * 6.5) * 2.2 * dense, o = n++ * STRIDE; d[o] = m.x; d[o + 1] = m.y; d[o + 2] = m.z; d[o + 3] = half * 1.25 + 3 * dense + bob; d[o + 4] = m.glyph; d[o + 5] = half * Math.max(0.05, grow); d[o + 6] = fade; d[o + 7] = 0; if (n === CAP) break;
    }
    this.mesh.visible = n > 0; this.geo.instanceCount = n; if (!n) return; this.mat.uniforms.uPixels.value.set(rig.width * dense, rig.height * dense); this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true;
  }
  dispose(): void { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); this.live.length = 0; }
}
