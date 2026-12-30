// Leaves. A plant is wood, built like anything else, under a coat of small painted pictures of leaves (view-texture.ts) that always
// turn to face the eye. A bunch is one picture at a point. A frond is a picture bent along a line. Both are two triangles a piece,
// lit as if they were the round thing they stand for, so a crown looks soft and full from every side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bough } from './models-branch.ts';
import { Kit, soften, type Place } from './kit.ts';
import { lathe, placed, seeded, type Tones, type V3 } from './models-util.ts';
import { leafBoard, leafCell, LEAF_PIXELS, type LeafId } from './view-texture.ts';

export type RGB = [number, number, number];
const seen = new Map<string, RGB>(), tmp = new THREE.Color();
export const rgb = (hex: string): RGB => { let c = seen.get(hex); if (!c) { tmp.set(hex || '#888888'); seen.set(hex, c = [tmp.r, tmp.g, tmp.b]); } return c; };
export const blend = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** From the darkest green at 0 through the middle one to the lightest at 1. */
export const ramp = (t: Tones, k: number): RGB => (k < 0.5 ? blend(rgb(t[2]), rgb(t[1]), Math.max(0, k) * 2) : blend(rgb(t[1]), rgb(t[0]), Math.min(1, k) * 2 - 1));
const unit = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export class Plant extends Kit {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly leafs: number[] = []; private readonly spine: number[] = [];
  /** How many pictures each bunch or frond is made of, in order. Plain copies leave some out whole. */
  private readonly runs: number[] = [];
  get leafy() { return this.runs.length > 0; }
  /** Edges that bend more than this many degrees stay sharp. */
  crease = 62;
  /** Corners of boughs and roots, which go first when a plant is far off, and of the dark hearts of crowns, which any lump will do for then. */
  private readonly small: [at: number, n: number][] = []; private readonly hearts: [at: number, n: number][] = [];
  /** Corners of the heads of flowers. They are what a flower bed is for, so they stay, fewer and larger, however far off it is. */
  private readonly heads: [at: number, n: number][] = [];
  /** Which bunches are blossom. */
  private readonly blooms: boolean[] = [];
  mark(kind: 'small' | 'hearts' | 'heads', build: () => void): this { const at = this.size; build(); this[kind].push([at, this.size - at]); return this; }
  /** Limbs and roots are round however few sides they are given, so what `build` makes is shaded across every edge that bends less than `degrees`. Without `build` that goes for all that follows. */
  private readonly rounds: [at: number, n: number, degrees: number][] = [];
  round(degrees: number, build?: () => void): this { const at = this.size; build?.(); this.rounds.push([at, build ? this.size - at : Infinity, degrees]); return this; }
  /** Join a run of coloured profiles. Turning a profile back on
   * itself makes a continuous rolled lip without a seam in the light. */
  profiles(rows:[V3,RGB][][]):this{
    const g=new THREE.BufferGeometry(),pos:number[]=[],colors:number[]=[];
    const put=([p,c]:[V3,RGB])=>{pos.push(...p);colors.push(...c);};
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      for(let j=1;j<b.length;j++){
        put(a[j-1]);put(b[j-1]);put(a[j]);
        put(a[j]);put(b[j-1]);put(b[j]);
      }
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    this.parts.push(soften(g,this.crease));this.size+=pos.length/3;
    return this;
  }
  /** A form painted point by point. */
  dress(g: THREE.BufferGeometry, paint: (x: number, y: number, z: number, up: number) => RGB, o: Place = {}): this {
    const q = placed(g.index ? g.toNonIndexed() : g, o); for (const k of Object.keys(q.attributes)) if (k !== 'position') q.deleteAttribute(k); soften(q); const p = q.attributes.position, n = q.attributes.normal, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = paint(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; }
    q.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.parts.push(q); this.size += p.count; return this;
  }
  private corner(p: V3, n: V3, c: RGB, u: number, v: number, ox: number, oy: number, s: V3): void { this.pos.push(...p); this.nor.push(...n); this.col.push(...c); this.leafs.push(u, v, ox, oy); this.spine.push(...s); }
  /** One bunch of leaves at `p`, `r` across to each side. `turn` quarter turns, `tall` squeezes it flat. */
  bunch(id: LeafId, p: V3, r: number, color: RGB, n: V3, turn = 0, tall = 1, tilt = 0): this {
    const [u0, v0, s] = leafCell(id), C: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]], ct = Math.cos(tilt), st = Math.sin(tilt), N = unit(...n);
    const at = (k: number) => { const [a, b] = C[k], [u, v] = C[(k + turn) % 4], x = (a * 2 - 1) * r, y = (b * 2 - 1) * r * tall; this.corner(p, N, color, u0 + (turn > 3 ? 1 - u : u) * s, v0 + v * s, x * ct - y * st, x * st + y * ct, [0, 0, 0]); };
    if (turn > 3) { at(0); at(1); at(2); at(0); at(2); at(3); } else { at(0); at(1); at(2); at(0); at(2); at(3); } this.runs.push(1); this.blooms.push(id === 'bloom'); return this;
  }
  /** A picture bent along a line, `wide` half its width at each point. Its foot is at the first point. */
  frond(id: LeafId, pts: V3[], wide: number | number[], color: RGB, o: { tip?: RGB; n?: V3; from?: number; to?: number } = {}): this {
    const [u0, v0, s] = leafCell(id), n = pts.length - 1, w = (i: number) => (typeof wide === 'number' ? wide : wide[Math.min(i, wide.length - 1)]), from = o.from ?? 0, to = o.to ?? 1, L = [0]; for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]));
    const run = (i: number): V3 => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]; return unit(b[0] - a[0], b[1] - a[1], b[2] - a[2]); };
    const at = (i: number, side: number) => { const t = L[i] / L[n], p = pts[i], q = run(i), N: V3 = o.n ? unit(...o.n) : unit(p[0] * 0.8 + q[0] * 0.2, 0.75, p[2] * 0.8 + q[2] * 0.2); this.corner(p, N, o.tip ? blend(color, o.tip, t) : color, u0 + (side + 1) / 2 * s, v0 + (from + (to - from) * t) * s, -side * w(i), 1e-6, q); };
    for (let i = 0; i < n; i++) { at(i, -1); at(i, 1); at(i + 1, 1); at(i, -1); at(i + 1, 1); at(i + 1, -1); } this.runs.push(n);
    // A palm has no solid crown under its fronds. Retain as many as
    // flowers in distant views and keep the width near the real width.
    this.blooms.push(id==='palm'); return this;
  }
  /** A two-sided, veined blade. Keep a real ridge and curved silhouette
   * for broad leaves that can be seen edge-on. s runs across (-1..1),
   * t along the midrib. Store it as one complete run for distant views. */
  bladeSurface(id: LeafId, rows: number, columns: number, at: (s: number, t: number) => V3, base: RGB, tip: RGB): this {
    const [u0,v0,size] = leafCell(id), points: V3[][] = [];
    for (let j = 0; j <= rows; j++) {
      points.push(Array.from({length:columns+1}, (_,i) => at(i*2/columns-1,j/rows)));
    }
    const vertex = (i: number, j: number, face: number) => {
      const l = points[j][Math.max(i-1,0)], r = points[j][Math.min(i+1,columns)];
      const a = points[Math.max(j-1,0)][i], b = points[Math.min(j+1,rows)][i];
      const x = r[0]-l[0], y = r[1]-l[1], z = r[2]-l[2];
      const dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2];
      const n = unit(y*dz-z*dy,z*dx-x*dz,x*dy-y*dx);
      // Light transmits through a thin leaf even on the underside.
      const N = unit(n[0]*face,.64+n[1]*face*.47,n[2]*face);
      const c = shade(blend(base,tip,j/rows),1+.13*n[1]*face);
      this.corner(points[j][i],N,c,u0+size*i/columns,v0+size*j/rows,0,0,[0,0,0]);
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      for (const sign of [-1,1]) {
        const a = sign < 0 ? i+1 : i, b = sign < 0 ? i : i+1;
        vertex(a,j,sign); vertex(b,j,sign); vertex(b,j+1,sign);
        vertex(a,j,sign); vertex(b,j+1,sign); vertex(a,j+1,sign);
      }
    }
    this.runs.push(rows*columns*2);
    this.blooms.push(true);
    return this;
  }

  /** Everything as one geometry, stretched to stand `height` tall and reach no further than `reach`. */
  grown(height: number, reach: number, landing?: number): THREE.BufferGeometry {
    const wood = this.empty ? null : this.join(), b = new THREE.Box3(); if (wood) { wood.computeBoundingBox(); b.copy(wood.boundingBox!); } const P = this.pos, L = this.leafs, S = this.spine, m = P.length / 3;
    const box = (sx: number, sy: number) => { const q = new THREE.Box3(); if (wood) { q.min.set(b.min.x * sx, b.min.y * sy, b.min.z * sx); q.max.set(b.max.x * sx, b.max.y * sy, b.max.z * sx); } for (let i = 0; i < m; i++) { const flat = S[i * 3] || S[i * 3 + 1] || S[i * 3 + 2], r = flat ? Math.abs(L[i * 4 + 2]) * 0.4 : Math.hypot(L[i * 4 + 2], L[i * 4 + 3]) * 0.52, up = flat ? 0 : r * 0.95, x = P[i * 3] * sx, y = P[i * 3 + 1] * sy, z = P[i * 3 + 2] * sx; q.min.x = Math.min(q.min.x, x - r); q.max.x = Math.max(q.max.x, x + r); q.min.z = Math.min(q.min.z, z - r); q.max.z = Math.max(q.max.z, z + r); q.max.y = Math.max(q.max.y, y + up); q.min.y = Math.min(q.min.y, Math.max(0, y - up)); } return q; };
    let q = box(1, 1); const wide = Math.max(-q.min.x, q.max.x, -q.min.z, q.max.z), sx = Math.min(1, reach / wide), sy0 = height / q.max.y; let sy = sy0; for (let i = 0; i < 4; i++) { q = box(sx, sy); sy *= height / q.max.y; } q = box(sx, sy); q.max.y = height;
    const over = Math.max(-q.min.x, q.max.x, -q.min.z, q.max.z) / reach; if (over > 1) { q.min.x = Math.max(q.min.x, -reach); q.min.z = Math.max(q.min.z, -reach); q.max.x = Math.min(q.max.x, reach); q.max.z = Math.min(q.max.z, reach); }
    let g = wood; if (g) { g.scale(sx, sy, sx); soften(g, this.crease); }
    if (g) for (const [at, n, degrees] of this.rounds) { const part = new THREE.BufferGeometry(); part.setAttribute('position', new THREE.BufferAttribute((g.attributes.position.array as Float32Array).subarray(at * 3, Math.min(this.size, at + n) * 3), 3)); (g.attributes.normal.array as Float32Array).set(soften(part, degrees).attributes.normal.array as Float32Array, at * 3); }
    const parts = { small: this.small, hearts: this.hearts, heads: this.heads };
    if (g && landing) {
      const limb = bough(g, landing), trunk = g;
      g = mergeGeometries([trunk, limb])!;
      q.union(limb.boundingBox!);
      limb.dispose(); trunk.dispose();
    }
    if (m) {
      const n0 = g ? g.attributes.position.count : 0, n = n0 + m, o = new THREE.BufferGeometry(), join = (k: string, size: number, mine: ArrayLike<number>) => { const a = new Float32Array(n * size); if (g?.attributes[k]) a.set(g.attributes[k].array as Float32Array); a.set(mine, n0 * size); o.setAttribute(k, new THREE.BufferAttribute(a, size)); };
      // The bunches are dealt out evenly, so that the first half of them alone still makes a whole crown: that is all a shadow needs.
      const order = Array.from(this.runs.keys()), half = [...order.filter(i => i % 2 === 0), ...order.filter(i => i % 2)], start: number[] = []; { let a = 0; for (const c of this.runs) { start.push(a); a += c * 6; } } const deal = (a: number[], size: number) => { const q: number[] = []; for (const i of half) for (let j = start[i] * size; j < (start[i] + this.runs[i] * 6) * size; j++) q.push(a[j]); return q; };
      join('position', 3, deal(P.map((v, i) => v * (i % 3 === 1 ? sy : sx)), 3)); join('normal', 3, deal(this.nor, 3)); join('color', 3, deal(this.col, 3)); join('aLeaf', 4, deal(L, 4)); join('aSpine', 3, deal(S.map((v, i) => v * (i % 3 === 1 ? sy : sx)), 3)); o.userData.leaves = { from: n0, runs: half.map(i => this.runs[i]), blooms: half.map(i => this.blooms[i]), ...parts }; o.userData.cast = n0 + half.slice(0, Math.ceil(half.length * 0.56)).reduce((a, i) => a + this.runs[i] * 6, 0); g?.dispose(); g = o;
    }
    // Wood does not use the leaf rotation attribute. Store one common
    // center per branch or hanging root there. The portrait camera can
    // then clear a whole obstruction without cutting its faces in half.
    // The actual landing bough, appended after these parts, keeps zero.
    if (landing && g) {
      const spine = g.attributes.aSpine ?? new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      let n = 0;
      const mid = new THREE.Vector3();
      for (const part of this.parts) {
        part.computeBoundingBox();
        part.boundingBox!.getCenter(mid);
        const end=n+part.attributes.position.count;
        for (;n<end;n++) spine.setXYZ(n,mid.x*sx,mid.y*sy,mid.z*sx);
      }
      g.setAttribute('aSpine',spine);
    }

    g!.boundingBox = q; g!.boundingSphere = q.getBoundingSphere(new THREE.Sphere()); return g!;
  }
}

/* ------------------------------------------------------------------ crowns */
/** Leaf mass: flat-bottomed, crown-heavy. */
export const lump = (seed: number, seg = 6, wob = 0.12) => lathe([[0, -0.5], [0.72, -0.42], [1, 0], [0.7, 0.55], [0, 0.82]], seg, { wob, seed, stagger: true });
/** The same for the dark heart of a crown, which nobody sees more of than a glimpse. */
const heart = (seed: number) => lathe([[0, -0.46], [0.98, -0.08], [0.78, 0.42], [0, 0.8]], 5, { wob: 0.08, seed });
export interface Coat { leaf?: LeafId; size?: number; dense?: number; flat?: number; under?: number }
/** Leaf masses given as [x, y, z, radius, height]: a dark heart in each that stops you seeing through, and bunches of leaves all over them, lighter toward the top. */
export function crown(k: Kit, tones: Tones, lumps: number[][], seed: number, seg = 6, o: Coat = {}): void {
  const r = seeded(seed * 31 + 7), n = lumps.length, cx = lumps.reduce((a, l) => a + l[0], 0) / n, cz = lumps.reduce((a, l) => a + l[2], 0) / n, lo = Math.min(...lumps.map(l => l[1] - (l[4] ?? l[3] * 0.8) * 0.6)), hi = Math.max(...lumps.map(l => l[1] + (l[4] ?? l[3] * 0.8))), cy = lo + (hi - lo) * 0.38, dark = shade(rgb(tones[2]), 0.62), P = k instanceof Plant ? k : null, id = o.leaf ?? 'broad', flat = o.flat ?? 1;
  const woody = !!P && hi > 1.06 && n >= 3;
  lumps.forEach(([x, y, z, R, h0], i) => {
    const h = h0 ?? R * 0.8, g = P ? heart(seed * 31 + i) : lump(seed * 31 + i, seg), place: Place = { p: [x, y - h * 0.04, z], s: [R * 0.8, h * 0.84, R * 0.8], r: [0, i * 1.7, 0] };
    // Open spaces between the sprays at a branch tip. Keep the solid
    // core around the wood, with a little bounced light on its underside.
    if (woody) place.s = [R*.70,h*.73,R*.70];
    if (P) P.mark('hearts', () => P.dress(g, (_x, py) => blend(shade(dark, woody ? 1.1 : 0.8), shade(rgb(tones[1]), 0.72), (py - lo) / (hi - lo)), place)); else k.add(g, tones[2], place);
    if (!P) return; const q = o.size ?? Math.min(0.26, Math.max(0.09, R * 0.6)), m = Math.max(5, Math.round((o.dense ?? 1) * 6.2 * (R * R + h * h) / 2 / (q * q * 0.5 * flat))), under = o.under ?? -0.42;
    const drift = woody ? Math.sin(i*29.3 + seed*6.73) : 0;
    for (let j = 0; j < m; j++) {
      const a = j * 2.39996 + i * 1.3 + drift*.59;
      const bough = woody ? Math.cos(3*a + drift*2.1) : 0;
      const dy = 1 - (j + 0.5) / m * (1 - under);
      const s = Math.sqrt(1 - dy * dy) * (0.915 + r()*.33 + .123*Math.cos(5*a+i) + .118*bough);
      const dx = Math.cos(a)*s, dz = Math.sin(a)*s;
      const px = x + dx*R*.84, py = y + h*(dy*(.69+r()*.31) + bough*.121), pz = z + dz*R*.84;
      if (lumps.some((l, w) => w !== i && ((px - l[0]) / l[3]) ** 2 + ((py - l[1]) / (l[4] ?? l[3] * 0.8)) ** 2 + ((pz - l[2]) / l[3]) ** 2 < 0.5)) continue;
      const u = (py - lo) / (hi - lo), c = ramp(tones, .035 + u * .67 + dy * .16 + (r() - .5) * .48 + (woody ? .06 + drift*.066 + bough*.04 : 0)), v = .74 + r() * .45;
      P.bunch(id, [px, py, pz], q * (0.71 + r() * 0.55), shade(c, v), [(px - cx) * 1.6 + dx * 0.35, (py - cy) * 1.5 + dy * 0.4 + 0.22, (pz - cz) * 1.6 + dz * 0.35], Math.floor(r() * 8), flat, flat < 1 ? (r() - 0.5) * 0.35 : r() * 1.57);
    }
  });
}

/* ------------------------------------------------------------------ the shader side, for every material that may meet a leaf */
export const GLSL_LEAF_PARS = /* glsl */`
attribute vec4 aLeaf; attribute vec3 aSpine; varying vec2 vLeaf;
`;
/** Turns bunches and fronds to face whoever is looking, the lamp included when it throws a shadow. After the wind has moved them. */
export const GLSL_LEAF = /* glsl */`
vLeaf = aLeaf.xy;
if (aLeaf.z != 0.0) {
  #ifdef USE_INSTANCING
    mat3 lm = mat3(instanceMatrix);
  #else
    mat3 lm = mat3(1.0);
  #endif
  // Leaves on the far side of a crown are behind its heart, so they are folded away.
  bool strip = dot(aSpine, aSpine) > 0.0; if (dot(lm * normal, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])) < (strip ? -0.6 : -0.22) * length(lm[0])) transformed = vec3(0.0, -0.5, 0.0);
  else {
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 o = aLeaf.zw;
  if (strip) { vec3 t = lm * aSpine; vec2 d = vec2(dot(t, R), dot(t, U)); float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0, 1.0); o = vec2(-d.y, d.x) * aLeaf.z; }
  transformed += (R * o.x + U * o.y) * lm / length(lm[0]);
  }
}
`;
export const GLSL_LEAF_FRAG_PARS = /* glsl */`
uniform sampler2D uLeaf; varying vec2 vLeaf;
/** The picture at this dot. Small pictures of leaves lose their edges, so what is left of them is made to count for more. */
vec4 leafAt(){ vec4 t = texture2D(uLeaf, vLeaf); vec2 q = vLeaf * ${LEAF_PIXELS}.0, dx = dFdx(q), dy = dFdy(q); t.a *= 1.0 + 0.11 * max(0.0, log2(max(max(dot(dx, dx), dot(dy, dy)), 1e-6))); t.a = clamp((t.a - 0.46) / max(fwidth(t.a), 0.04) + 0.5, 0.0, 1.0); return vec4(t.rgb / 0.7, t.a); }
`;
export const GLSL_LEAF_FRAG = /* glsl */`
{ vec4 leaf = leafAt(); if (leaf.a < 0.3) discard; diffuseColor.rgb *= leaf.rgb; diffuseColor.a *= leaf.a; }
`;
/** Soft edges without sorting: how see-through a dot is decides how many of the samples under it are written. The canvas itself must stay solid, or the page behind it shines through round every leaf. */
export const sampled = <M extends THREE.Material>(m: M): M => Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
/** Teach a stock material about leaves: for pictures in the interface and for what hangs at the pointer. */
export function leafy<M extends THREE.Material>(m: M, hard = false): M {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uLeaf = { value: leafBoard() }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_LEAF_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_LEAF}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL_LEAF_FRAG_PARS}`).replace('#include <color_fragment>', `#include <color_fragment>\n${hard ? GLSL_LEAF_FRAG.replace('0.3', '0.5').replace('diffuseColor.a *= leaf.a;', '') : GLSL_LEAF_FRAG}`); };
  m.customProgramCacheKey = () => `mm-leafy-${hard}-` + key; return m;
}
