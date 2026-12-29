// A whole person in one small mesh, bent by the graphics chip: what the crowd becomes when it is a few pixels tall, and what
// throws its shadow at any distance. One draw call for everybody. Same proportions as the jointed people in people-parts.ts.
import * as THREE from 'three';
import { BODY } from './people-parts.ts';
import { JOINT, type Outfit } from './people-looks.ts';
import { patch, type Shade } from './view-shade.ts';
import { shadowOnly } from './view-light.ts';

/** What moves a corner, and which of the wearer's colours it takes. */
const LIMB = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, brim: 6, skirt: 7 }, DYE = { top: 0, leg: 1, skin: 2, crown: 3, shin: 4 };
type P3 = [number, number, number];
/** `cast` corners from the start are all a shadow needs, `plain` all that shows when a person is a dozen pixels tall. */
function shape(): { geometry: THREE.BufferGeometry; cast: number; plain: number } {
  const pos: number[] = [], tag: number[] = [];
  const tri = (l: number, d: number, ...p: P3[]) => { for (const q of p) { pos.push(...q); tag.push(l, d); } };
  /** A tapered tube between level rings [y, half depth, half width, x], open below and closed on top if asked. */
  const tube = (l: number, d: number, z: number, n: number, rings: [number, number, number, number?][], lid = false) => {
    const at = ([y, a, b, x = 0]: [number, number, number, number?], k: number): P3 => { const t = ((k + 0.5) / n) * Math.PI * 2; return [x + Math.cos(t) * a, y, z - Math.sin(t) * b]; };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const a = at(rings[i], k), b = at(rings[i], k + 1), c = at(rings[i + 1], k), e = at(rings[i + 1], k + 1); if (rings[i + 1][1] < 1e-3) tri(l, d, a, b, c); else { tri(l, d, a, b, e); tri(l, d, a, e, c); } }
    if (lid) { const top = rings[rings.length - 1]; for (let k = 1; k + 1 < n; k++) tri(l, d, at(top, 0), at(top, k), at(top, k + 1)); }
  };
  const h = BODY.hip, s = h + BODY.shoulder, n = h + BODY.neck;
  for (const [l, z] of [[LIMB.legL, -0.0195], [LIMB.legR, 0.0195]]) { tube(l, DYE.shin, z, 4, [[0, 0.026, 0.02, 0.006], [h * 0.52, 0.024, 0.022]]); tube(l, DYE.leg, z, 4, [[h * 0.52, 0.03, 0.027], [h + 0.01, 0.031, 0.027]]); }
  tube(LIMB.skirt, DYE.top, 0, 5, [[h - 0.094, 0.077, 0.085], [h + 0.03, 0.036, 0.053]]);
  tube(LIMB.body, DYE.top, 0, 5, [[h - 0.012, 0.035, 0.055], [s - 0.02, 0.039, 0.064], [n + 0.004, 0, 0]]);
  tube(LIMB.head, DYE.crown, 0, 5, [[n + 0.05, 0.044, 0.043, -0.006], [n + 0.088, 0.038, 0.037, -0.003], [n + 0.108, 0, 0, -0.003]]);
  tube(LIMB.brim, DYE.crown, 0, 5, [[n + 0.07, 0.076, 0.076], [n + 0.084, 0, 0]]);
  tube(LIMB.head, DYE.skin, 0, 5, [[n - 0.012, 0.026, 0.028], [n + 0.056, 0.041, 0.038]]); const cast = pos.length / 3, plain = cast;
  for (const [l, z] of [[LIMB.armL, -0.069], [LIMB.armR, 0.069]]) { tube(l, DYE.top, z, 3, [[s - 0.05, 0.022, 0.021], [s + 0.006, 0.022, 0.02]]); tube(l, DYE.skin, z, 3, [[s - 0.132, 0.015, 0.015], [s - 0.05, 0.016, 0.016]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aLimb', new THREE.Float32BufferAttribute(tag, 2)); g.computeVertexNormals(); return { geometry: g, cast, plain };
}

/** Per person: x y z heading, swing of the legs, seat angle, arms raised, size, four packed colours, skirt (and 2 more if the shins are bare) brim head girth. */
const STRIDE = 16;
const VERT = /* glsl */`
attribute vec2 aLimb; attribute vec4 aSpot; attribute vec4 aGait; attribute vec4 aDye; attribute vec4 aCut;
vec2 turn2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
vec3 figure(vec3 p){
  int limb = int(aLimb.x + 0.5); const float HIP = ${BODY.hip.toFixed(3)}, SHO = ${(BODY.hip + BODY.shoulder).toFixed(3)}, NECK = ${(BODY.hip + BODY.neck).toFixed(3)};
  if (limb == 1 || limb == 2) {
    float a = (limb == 1 ? -aGait.x : aGait.x) + aGait.y, drop = HIP - p.y; vec2 q = vec2(p.x, p.y - HIP);
    if (aGait.y > 0.1 && drop > 0.1) { q = vec2(p.x, -0.1); p.xy = turn2(q, a) + vec2(0.0, HIP - (drop - 0.1)); } else p.xy = turn2(q, a) + vec2(0.0, HIP);
  } else if (limb == 3 || limb == 4) { vec2 q = turn2(vec2(p.x, p.y - SHO), (limb == 3 ? aGait.x : -aGait.x) * 0.75 + aGait.z); p.xy = q + vec2(0.0, SHO); }
  else if (limb >= 5 && limb <= 6) { p = vec3(p.x * aCut.z, NECK + (p.y - NECK) * aCut.z, p.z * aCut.z); if (limb == 6 && aCut.y < 0.5) p = vec3(0.0, NECK + 0.05, 0.0); }
  else if (limb == 7) { if (mod(aCut.x, 2.0) < 0.5) p = vec3(0.0, HIP, 0.0); else if (aGait.y > 0.1) p = vec3(p.x + (HIP + 0.03 - p.y) * 0.8, HIP - 0.012 + (p.y - HIP) * 0.3, p.z); }
  if (limb < 5 || limb == 7) p.xz *= aCut.w;
  p.y -= (1.0 - cos(aGait.x)) * 0.16; p *= aGait.w; float c = cos(aSpot.w), s = sin(aSpot.w); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + aSpot.xyz;
}
`;
const pack = (d: Float32Array, o: number) => { const q = (v: number) => Math.min(255, Math.round(Math.sqrt(v) * 255)); return q(d[o]) * 65536 + q(d[o + 1]) * 256 + q(d[o + 2]); };
/** The four colours and four cuts that tell one outfit from another at a distance, worked out once per outfit. */
export function tailor(o: Outfit): Float32Array {
  const of = (...parts: string[]) => o.pieces.find(p => parts.includes(p.part)), dye = (d: Float32Array | undefined, i = 0) => (d ? pack(d, i) : 0), skin = of('head')!.dye, leg = of('thigh', 'shorts')!, hat = of('brim', 'cap', 'beanie', 'hood'), hair = of('hairShort', 'hairLong', 'ponytail', 'curls'), coat = of('coat', 'poncho'), skirt = coat ?? of('skirt'), bib = of('bib'), bare = leg.part === 'shorts' || pack(of('shin')!.dye, 0) === pack(skin, 0);
  return new Float32Array([dye(coat?.dye ?? (skirt && !coat ? skirt.dye : bib?.dye) ?? of('torso', 'stripes')!.dye), dye(leg.dye), dye(skin), dye((hat ?? hair)?.dye ?? skin), (skirt ? 1 : 0) + (bare ? 2 : 0), of('brim') ? 1 : 0, o.head, o.girth]);
}

export class Figures {
  count = 0; private readonly form = shape(); private mesh!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshLambertMaterial>; private data = new Float32Array(0); private buf!: THREE.InstancedInterleavedBuffer; private cap = 0;
  private readonly material: THREE.MeshLambertMaterial; private readonly depth: THREE.MeshDepthMaterial;
  /** How plain a figure will do. At 0 jointed people are drawn instead, and the figures only throw their shadows. */
  level = 1;
  constructor(private scene: THREE.Object3D, shade: Shade | null) {
    const color = 'diffuseColor.rgb = vDye;', begin = `transformed = figure(position); { float c = aLimb.y < 0.5 ? aDye.x : aLimb.y < 1.5 ? aDye.y : aLimb.y < 2.5 ? aDye.z : aLimb.y < 3.5 ? aDye.w : aCut.x > 1.5 ? aDye.z : aDye.y; vec3 k = floor(mod(vec3(c / 65536.0, c / 256.0, c), 256.0)) / 255.0; vDye = k * k; }`, m = this.material = new THREE.MeshLambertMaterial({ flatShading: true });
    if (shade) patch(m, shade, { key: 'figure', vertexPars: `${VERT}\nvarying vec3 vDye;`, vertexBegin: begin, fragmentPars: 'varying vec3 vDye;', color });
    // The shadow is cast from a little behind the body, seen from the lamp. It falls in the same place and the body stays out of it.
    this.depth = shadowOnly('figure', v => v.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', 'vec3 transformed = figure(position);').replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z += 0.05 * abs(projectionMatrix[2][2]);')); this.grow(64);
  }
  private grow(cap: number): void {
    const was = this.mesh as THREE.Mesh | undefined, data = new Float32Array(cap * STRIDE); data.set(this.data); this.data = data; this.cap = cap; const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(this.form.geometry.attributes)) { const a = this.form.geometry.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize)); }
    this.buf = new THREE.InstancedInterleavedBuffer(data, STRIDE); this.buf.setUsage(THREE.DynamicDrawUsage); ['aSpot', 'aGait', 'aDye', 'aCut'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const m = this.mesh = new THREE.Mesh(g, this.material); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.depth; m.onBeforeShadow = () => g.setDrawRange(0, this.form.cast); m.onAfterShadow = () => this.range();
    if (was) { this.scene.remove(was); was.geometry.dispose(); } this.scene.add(m);
  }
  private range(): void { this.mesh.geometry.setDrawRange(0, this.level === 0 ? 0 : this.level > 1 ? this.form.plain : this.form.geometry.attributes.position.count); }
  add(x: number, y: number, z: number, heading: number, swing: number, seat: number, raise: number, size: number, cut: Float32Array): void {
    if (this.count === this.cap) this.grow(Math.ceil(this.cap * 1.7)); const o = this.count++ * STRIDE, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = heading; d[o + 4] = swing; d[o + 5] = seat; d[o + 6] = raise; d[o + 7] = size; for (let i = 0; i < 8; i++) d[o + 8 + i] = cut[i];
  }
  flush(): void {
    const n = this.count, m = this.mesh; m.visible = n > 0; m.geometry.instanceCount = n; this.range(); if (!n) return;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true;
  }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.form.geometry.dispose(); this.material.dispose(); this.depth.dispose(); }
}
