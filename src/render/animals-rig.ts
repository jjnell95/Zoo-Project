import { finMembrane } from './animals-fins.ts';
// Rig toolkit: how an animal is drawn and jointed. No three.js scene code here and nothing that moves.
// A species is drawn in metres, side on, facing +x with its feet on y=0, exactly as it stands. Joints are given
// in the same absolute coordinates, so a rig reads like a dimensioned side elevation.
import * as THREE from 'three';
import { Kit, soften } from './kit.ts';
import { TUFT_FACES } from './animals-locks.ts';

export type V2 = [number, number];
export type V3 = [number, number, number];
/** Colour of a facet. a = 0 on top of the form (or the front of a leg), 90 on the flank, 180 underneath. i = span between two rings. */
export type Paint = string | ((a: number, i: number) => string);
/** One station of a loft: centre x, y, half depth, half width (default 0.85 of depth), half depth on the lower or rear side (default same). */
export type Ring = [x: number, y: number, r: number, w?: number, r2?: number];
/** One vertical slice of a trunk: x, top, bottom, half width, and where the widest point sits between bottom 0 and top 1. */
export type Slice = [x: number, top: number, bottom: number, w: number, waist?: number];
/** One station of a blade: leading edge, trailing edge, half thickness. */
export type Blade = [lead: V3, trail: V3, thick: number];
export interface LoftOpts {
  seg?: number;                 // facets round the form, default 8 for hulls and 6 for limbs
  z?: number | number[];        // sideways offset, one value or one per ring
  square?: number;              // under 1 pushes the section toward a rounded box
  flat?: boolean;               // turn the section half a facet, giving a flat back instead of a ridge
  /** Draw just the intervals [first,end) of a longer outline. The
   * omitted neighbours still contribute to the tangents and normals. */
  span?: [first: number, end: number];
  caps?: 'both' | 'start' | 'end' | 'none';
  sole?: boolean;               // the last ring lies level, for anything that stands on the ground
  soft?: number;                // degrees either side of a change of colour round the form over which one runs into the other, default 9. Small for feathers and masks
  maxBends?: number;            // in the ordinary model only, for closely spaced cross sections
  bends?: number;               // stations drawn to each span up close, at least. A neck the skin bends wants two or three, or it folds like card between its rings
}

const fold = (deg: number) => { const d = ((deg % 360) + 360) % 360; return d > 180 ? 360 - d : d; };

/** Three numbers a corner, in one array that grows by doubling. Drawing a part lays down tens of thousands, and plain lists of them kept the garbage collector busier than the drawing. */
class Pile {
  a = new Float32Array(3072); n = 0;
  room(k: number): number { const at = this.n; this.n += k; if (this.n > this.a.length) { const b = new Float32Array(Math.max(this.n, this.a.length * 2)); b.set(this.a.subarray(0, at)); this.a = b; } return at; }
  add(v: ArrayLike<number>): void { const at = this.room(v.length); this.a.set(v, at); }
  done(): Float32Array { return this.a.slice(0, this.n); }
}
/* ---- rounding off: the few stations a drawing gives are the bones of a curve */
export type RGB = [number, number, number];
/** Where one lock of hair grows: the place, the way out, the color of the skin there, and an even chance of its own. */
export interface Root { at: V3; out: V3; hue: RGB; odd: number }
const dyes = new Map<string, RGB>(), tint = new THREE.Color();
const dye = (c: string): RGB => { let d = dyes.get(c); if (!d) { tint.set(c); dyes.set(c, d = [tint.r, tint.g, tint.b]); } return d; };
/** Reads values between stations s: smooth, and unless `free` never beyond what the two stations on either side say. */
function track(s: number[], v: number[], free = false): (i: number, u: number) => number {
  const n = v.length, d: number[] = [], m: number[] = new Array(n).fill(0); for (let i = 0; i + 1 < n; i++) d.push((v[i + 1] - v[i]) / Math.max(1e-9, s[i + 1] - s[i]));
  for (let i = 1; i + 1 < n; i++) { const a = s[i] - s[i - 1], b = s[i + 1] - s[i]; m[i] = free ? (b * d[i - 1] + a * d[i]) / (a + b) : d[i - 1] * d[i] <= 0 ? 0 : (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }
  if (n > 1) { m[0] = free && n > 2 ? (3 * d[0] - m[1]) / 2 : d[0]; m[n - 1] = free && n > 2 ? (3 * d[n - 2] - m[n - 2]) / 2 : d[n - 2]; }
  return (i, u) => { const h = s[i + 1] - s[i], w = u * u, q = w * u; return v[i] * (2 * q - 3 * w + 1) + h * m[i] * (q - 2 * w + u) + v[i + 1] * (3 * w - 2 * q) + h * m[i + 1] * (q - w); };
}
/** Corners cut once: a five-cornered blot becomes a round one, a stripe loses its elbows. */
const eased = (p: V2[]): V2[] => p.flatMap((a, i): V2[] => { const b = p[(i + 1) % p.length]; return [[a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22], [a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]]; });
/** A closed curve through the given corners. */
const looped = (p: V2[], n: number): V2[] => p.flatMap((b, i): V2[] => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], d = p[(i + 2) % p.length]; return Array.from({ length: n }, (_, k): V2 => { const t = k / n, w = t * t, q = w * t, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * w + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * q); return [f(0), f(1)]; }); });

/** Collects the triangles of one part, and remembers them so that markings can be cut to follow the surface.
 *  `fine` rounds every form off and lets its colours run together. Without it the same drawing comes out as a few flat facets, which is all anybody sees from further off. */
export class Shape {
  readonly kit = new Kit();
  private tris: number[] = [];
  private over: number[] = [];                  // markings, which an eye must sit on top of
  private readonly pos = new Pile(); private readonly nor = new Pile(); private readonly col = new Pile(); private readonly solid: [number, number][] = []; private readonly drawn: [number, number][] = [];      // fine: what is laid down so far, and which stretches of it are the body and which lie on top
  private readonly loose: [number, number][] = [];      // hair, which no seam need be cut into
  // Gaze also draws tiny highlights and nostrils. Keep the outline of
  // the largest eye so only its iris, pupil and catchlight can blink.
  private readonly eyes: [number, number, number, number, number, front?: boolean][] = [];
  /** `detail` above 1 draws a fine form with that many times the corners round it and more stations along it, for the wildlife camera. */
  /** The smallest piece of a marking worth keeping, in square metres. A drawing the size of a cat lowers it, or its pupils come out ragged. */
  grain = 2e-5;
  /** Locks are laid down from outside only. Hair that lies close hides the back of its neighbors, and twice as much of it can be had. */
  thin = false;
  /** Lowest and highest point and half the width of the body before any long hair grew on it: what it lies down on and bumps into things with. */
  girth?: [low: number, high: number, half: number];
  constructor(readonly fine = false, readonly detail = 1) {}
  /** The finished part. */
  build(): THREE.BufferGeometry {
    if (!this.fine) return this.kit.build();
    const g = new THREE.BufferGeometry(); g.userData.solid = this.solid; g.userData.loose = this.loose; if (this.girth) g.userData.girth = this.girth; if (this.eyes.length) g.userData.eyes = this.eyes;
    if (this.pos.n) { g.setAttribute('position', new THREE.BufferAttribute(this.pos.done(), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.done(), 3)); } return g;
  }
  /** Lay down triangles. Colour is one for all or three numbers a corner. Without normals they are worked out. */
  private lay(p: number[] | Float32Array, c: string | number[] | Float32Array, n: number[] | Float32Array | null, keep: boolean): void {
    if (!p.length) return; if (!n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); soften(g); n = g.attributes.normal.array as Float32Array; }
    if (keep) this.solid.push([this.pos.n, this.pos.n + p.length]); this.pos.add(p); this.nor.add(n);
    if (typeof c === 'string') { const d = dye(c), at = this.col.room(p.length), a = this.col.a; for (let i = 0; i < p.length; i += 3) { a[at + i] = d[0]; a[at + i + 1] = d[1]; a[at + i + 2] = d[2]; } } else this.col.add(c);
  }
  /** Something the kit makes, taken over as it is. */
  private borrow(make: (k: Kit) => void): this { const k = new Kit(); make(k); const g = k.build(), a = g.attributes; if (a.position) this.lay(a.position.array as Float32Array, a.color.array as Float32Array, a.normal.array as Float32Array, false); return this; }
  /** Skin a net of rings, all with the same number of corners, a colour at each. An end is closed with a low dome that rises `cap` above it. */
  private net(rings: V3[][], hue: RGB[][], ends: [number | null, number | null], span?: [number, number]): this {
    const n = rings.length, m = rings[0].length, V = n * m + 2, at = new Float32Array(V * 3), nor = new Float32Array(V * 3), dyed = new Float32Array(V * 3), tip0 = n * m, point: boolean[] = [], tips = [false, false];     // corners ring by ring, and last the two tips
    for (let i = 0; i < n; i++) { let d = 0; const r = rings[i]; for (let k = 0; k < m; k++) { const o = (i * m + k) * 3, q = r[k], h = hue[i][k]; at[o] = q[0]; at[o + 1] = q[1]; at[o + 2] = q[2]; dyed[o] = h[0]; dyed[o + 1] = h[1]; dyed[o + 2] = h[2]; d = Math.max(d, Math.abs(q[0] - r[0][0]) + Math.abs(q[1] - r[0][1]) + Math.abs(q[2] - r[0][2])); } point.push(d < 1e-6); }
    const mid = (from: Float32Array, i: number): V3 => { const c: V3 = [0, 0, 0]; for (let k = 0; k < m; k++) for (let j = 0; j < 3; j++) c[j] += from[(i * m + k) * 3 + j] / m; return c; };
    for (const e of [0, 1]) if (ends[e] !== null && !point[e ? n - 1 : 0]) { const i = e ? n - 1 : 0, c = mid(at, i), q = mid(at, e ? n - 2 : 1), l = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) || 1, h = mid(dyed, i); tips[e] = true; for (let j = 0; j < 3; j++) { const u = (c[j] - q[j]) / l, o = (tip0 + e) * 3 + j; at[o] = c[j] + u * ends[e]!; nor[o] = u; dyed[o] = h[j]; } }
    const list = new Int32Array((2 * m * (n - 1) + (tips[0] ? m : 0) + (tips[1] ? m : 0)) * 3), body = 2 * m * (n - 1) * 3; let w = 0;
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, a = i * m + k, b = i * m + k1, c = a + m, d = b + m; list[w] = a; list[w + 1] = b; list[w + 3] = k < m / 2 ? b : a; list[w + 2] = k < m / 2 ? c : d; list[w + 4] = d; list[w + 5] = c; w += 6; }
    for (const e of [0, 1]) if (tips[e]) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, r = e ? (n - 1) * m : 0; list[w++] = tip0 + e; list[w++] = r + (e ? k : k1); list[w++] = r + (e ? k1 : k); }
    // A flat end keeps its own hard edge. Everything else is lit as one round form.
    const face = new Float32Array(list.length); for (let t = 0; t < list.length; t += 3) {
      const a = list[t] * 3, b = list[t + 1] * 3, c = list[t + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; face[t] = x; face[t + 1] = y; face[t + 2] = z;
      if (t >= body && !ends[list[t] - tip0]) continue; for (let j = 0; j < 3; j++) { const v = list[t + j]; if (v < tip0) { nor[v * 3] += x; nor[v * 3 + 1] += y; nor[v * 3 + 2] += z; } }
    }
    for (let i = 0; i < n; i++) if (point[i]) { const q = mid(nor, i); for (let k = 0; k < m; k++) for (let j = 0; j < 3; j++) nor[(i * m + k) * 3 + j] = q[j]; }
    for (let v = 0; v < tip0 * 3; v += 3) { const l = Math.sqrt(nor[v] ** 2 + nor[v + 1] ** 2 + nor[v + 2] ** 2) || 1; nor[v] /= l; nor[v + 1] /= l; nor[v + 2] /= l; }
    const P = new Float32Array(list.length * 3), Q = new Float32Array(list.length * 3), C = new Float32Array(list.length * 3); w = 0;
    for (let t = 0; t < list.length; t += 3) {
      // Wait until normals from both sides have been accumulated before
      // splitting into separately animated pieces. Cap the two free ends only.
      if (span) {
        const strip = Math.floor(t / (6*m));
        if (t < body ? strip < span[0] || strip >= span[1] : list[t] === tip0 ? span[0] > 0 : span[1] < n-1) continue;
      }
      const l = Math.sqrt(face[t] ** 2 + face[t + 1] ** 2 + face[t + 2] ** 2); if (l < 1e-9) continue; const flat = t >= body && !ends[list[t] - tip0]; for (let j = 0; j < 3; j++, w += 3) { const v = list[t + j] * 3; for (let q = 0; q < 3; q++) { P[w + q] = at[v + q]; C[w + q] = dyed[v + q]; Q[w + q] = flat ? face[t + q] / l : nor[v + q]; } } }
    this.lay(P.subarray(0, w), C.subarray(0, w), Q.subarray(0, w), true); return this;
  }
  /** The finer version of limb and hull. `at(i, u)` gives a station anywhere between two drawn ones: its middle, the way up from there, and the half measures. */
  private loft(n: number, at: (i: number, u: number) => { c: V3; up: V2; r: number; r2: number; w: number }, busy: number[], long: number[], paint: Paint, seg: number, o: LoftOpts): this {
    const soft = o.soft ?? 9, col = (a: number, i: number) => (typeof paint === 'string' ? paint : paint(a, i)), half = Math.max(3, Math.round(seg * 0.82 * this.detail)), cuts: number[] = [];
    if (typeof paint !== 'string') for (let i = 0; i + 1 < n; i++) { let was = col(1, i); for (let a = 4; a < 180; a += 3) { const c = col(a, i); if (c !== was) { if (cuts.every(q => Math.abs(q - a + 1.5) > soft * 0.8)) cuts.push(a - 1.5); was = c; } } }
    let round: number[] = []; for (const a of cuts) for (const b of [a - soft, a + soft]) if (b > 3 && b < 177 && round.every(q => Math.abs(q - b) > 3)) round.push(b);
    const sure = [...round]; for (let k = 1; k < half; k++) { const a = (k * 180) / half; if (sure.every(q => Math.abs(q - a) > 90 / half)) round.push(a); } round = [0, ...round.sort((a, b) => a - b), 180];
    const angles = [...round, ...round.slice(1, -1).reverse().map(a => 360 - a)], e = (o.square ?? 1) * (o.flat ? 0.86 : 1), f = (v: number) => (Math.abs(v) < 1e-6 ? 0 : Math.sign(v) * Math.abs(v) ** e), sec = angles.map(a => [f(Math.cos((a * Math.PI) / 180)), f(Math.sin((a * Math.PI) / 180))]);
    // More corners fill the round out a little. Drawn in by as much, it lies no higher than the everyday form, and noses and eyes set on that stay out.
    const lean = this.detail > 1 ? Math.cos(Math.PI / 2 / Math.max(3, Math.round(seg * 0.82))) / Math.cos(Math.PI / 2 / half) : 1;
    const rings: V3[][] = [], hue: RGB[][] = [], add = (i: number, u: number, span: number) => { const q = at(i, u); rings.push(sec.map(([c, s]): V3 => { const d = c * (c > 0 ? q.r : q.r2) * lean; return [q.c[0] + q.up[0] * d, q.c[1] + q.up[1] * d, q.c[2] + s * q.w * lean]; })); hue.push(angles.map(a => dye(col(a > 180 ? 360 - a : a, span)))); };
    // Where one span is painted unlike the next, the colours meet over a short stretch either side of the station between them.
    const meet = (i: number) => i > 0 && i < n - 1 && typeof paint !== 'string' && round.some(a => col(a, i - 1) !== col(a, i)), step = (i: number, j: number) => { const q = at(Math.min(i, n - 2), i < n - 1 ? 0 : 1); return Math.min(0.24, Math.max(0.05, (0.16 * Math.min(q.r, q.w)) / Math.max(1e-6, long[j]))); };
    const span: [number, number] | undefined = o.span && [0, 0];
    for (let i = 0; i + 1 < n; i++) {
      if (o.span && span && o.span[0] === i) span[0] = Math.max(0, rings.length-1);
      const a = meet(i) ? step(i, i) : 0, b = meet(i + 1) ? 1 - step(i + 1, i) : 1, m = this.detail > 1 ? Math.max(o.bends ?? 1, Math.min(7, Math.ceil(busy[i] * this.detail))) : Math.max(o.bends ?? 1, Math.min(o.maxBends ?? 4, Math.ceil(busy[i])));
      if (!i || a) add(i, a, i); for (let k = 1; k < m; k++) { const u = k / m; if (u > a + 0.08 && u < b - 0.08) add(i, u, i); } add(i, b, i);
      if (o.span && span && o.span[1] === i + 1) span[1] = rings.length - 1;
    }
    const caps = o.caps ?? 'both', s = at(0, 0), t = at(n - 2, 1); return this.net(rings, hue, [caps === 'both' || caps === 'start' ? 0.34 * Math.min(s.r, s.w) : null, caps === 'both' || caps === 'end' ? (o.sole ? 0 : 0.34 * Math.min(t.r, t.w)) : null], span);
  }
  /** Where in the finished drawing the markings and eyes lie: first corner, count. From further off they are treated apart from the body. */
  readonly marks: [number, number][] = [];
  private put(byColor: Map<string, number[]>, keep: boolean, mark = false): void {
    if (this.fine) { for (const [c, p] of byColor) this.lay(p, c, null, keep); return; }
    if (mark) this.marks.push([this.kit.size, [...byColor.values()].reduce((n, p) => n + p.length / 3, 0)]);
    for (const [c, p] of byColor) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.kit.add(g, c);
      if (keep) for (const v of p) this.tris.push(v);
    }
  }
  /** Skin a row of rings. Triangles that collapse to nothing are dropped, so a ring of radius 0 makes a clean point. */
  private skin(rings: V3[][], paint: Paint, seg: number, flat: boolean, caps: LoftOpts['caps']): this {
    const out = new Map<string, number[]>();
    const tri = (c: string, a: V3, b: V3, d: V3) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) return;
      let l = out.get(c); if (!l) out.set(c, l = []);
      l.push(...a, ...b, ...d);
    };
    const step = 360 / seg, off = flat ? step / 2 : 0;
    const col = (a: number, i: number) => (typeof paint === 'string' ? paint : paint(a, i));
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) {
      const k1 = (k + 1) % seg, a = rings[i][k], b = rings[i][k1], c = rings[i + 1][k], d = rings[i + 1][k1], m = fold(off + (k + 0.5) * step), p = col(m, i);
      // Diagonals mirror left to right so both flanks catch the light alike.
      if (k < seg / 2) { tri(p, a, b, c); tri(p, b, d, c); } else { tri(p, a, b, d); tri(p, a, d, c); }
    }
    const cap = (r: V3[], i: number, end: boolean) => { for (let k = 1; k + 1 < seg; k++) { const c = col(fold(off + k * step), i); end ? tri(c, r[0], r[k], r[k + 1]) : tri(c, r[0], r[k + 1], r[k]); } };
    if (caps !== 'none' && caps !== 'end') cap(rings[0], 0, false);
    if (caps !== 'none' && caps !== 'start') cap(rings[rings.length - 1], rings.length - 2, true);
    this.put(out, true); return this;
  }
  private section(o: LoftOpts, seg: number, k: number): [number, number] {
    const t = ((k + (o.flat ? 0.5 : 0)) / seg) * Math.PI * 2, e = o.square ?? 1, f = (v: number) => Math.sign(v) * Math.abs(v) ** e, c = Math.cos(t), s = Math.sin(t);
    return [Math.abs(c) < 1e-6 ? 0 : f(c), Math.abs(s) < 1e-6 ? 0 : f(s)];
  }
  /** Rings set square to a line through their centres: necks, heads, legs, tails, horns. */
  limb(rings: Ring[], paint: Paint, o: LoftOpts = {}): this {
    const seg = o.seg ?? 6, n = rings.length, out: V3[][] = [];
    if (this.fine && n > 1) {
      const z = rings.map((_, i) => (Array.isArray(o.z) ? o.z[i] : o.z ?? 0)), s = [0], turn: number[] = [], long: number[] = []; for (let i = 1; i < n; i++) { long.push(Math.hypot(rings[i][0] - rings[i - 1][0], rings[i][1] - rings[i - 1][1], z[i] - z[i - 1]) || 1e-6); s.push(s[i - 1] + long[i - 1]); }
      for (let i = 0; i < n; i++) { const p = rings[Math.max(i - 1, 0)], q = rings[Math.min(i + 1, n - 1)]; let a = o.sole && i === n - 1 ? -Math.PI / 2 : Math.atan2(q[1] - p[1], q[0] - p[0]); if (i) while (a - turn[i - 1] > Math.PI) a -= Math.PI * 2; if (i) while (a - turn[i - 1] < -Math.PI) a += Math.PI * 2; turn.push(a); }
      const X = track(s, rings.map(q => q[0]), true), Y = track(s, rings.map(q => q[1]), true), Z = track(s, z), R = track(s, rings.map(q => q[2])), W = track(s, rings.map(q => q[3] ?? q[2] * 0.85)), B = track(s, rings.map(q => q[4] ?? q[2])), slope = long.map((l, i) => Math.atan2(rings[i + 1][2] - rings[i][2], l)), knee = (i: number) => (i > 0 && i < n - 1 ? Math.abs(slope[i] - slope[i - 1]) : 0);
      return this.loft(n, (i, u) => { const a = turn[i] + (turn[i + 1] - turn[i]) * u; return { c: [X(i, u), Y(i, u), Z(i, u)], up: [-Math.sin(a), Math.cos(a)], r: R(i, u), r2: B(i, u), w: W(i, u) }; }, long.map((_, i) => (Math.abs(turn[i + 1] - turn[i]) + 0.6 * (knee(i) + knee(i + 1))) / 0.34), long, paint, seg, o);
    }
    for (let i = 0; i < n; i++) {
      const p = rings[Math.max(i - 1, 0)], q = rings[Math.min(i + 1, n - 1)], [x, y, r, w = r * 0.85, r2 = r] = rings[i];
      const level = o.sole && i === n - 1, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = level ? 0 : (q[0] - p[0]) / l, ty = level ? -1 : (q[1] - p[1]) / l, z = Array.isArray(o.z) ? o.z[i] : o.z ?? 0;
      out.push(Array.from({ length: seg }, (_, k): V3 => { const [c, s] = this.section(o, seg, k), d = c * (c > 0 ? r : r2); return [x - ty * d, y + tx * d, z + s * w]; }));
    }
    // As for a hull, find the tangent from the whole chain before
    // cutting a low-detail limb into its independently moving parts.
    if (o.span) {
      const [first, end] = o.span;
      const dye: Paint = typeof paint === 'function' ? (a, i) => paint(a, i + first) : paint;
      return this.skin(out.slice(first, end + 1), dye, seg, !!o.flat, o.caps);
    }
    return this.skin(out, paint, seg, !!o.flat, o.caps);
  }
  /** Upright slices from rump (small x) to chest (large x): give the back line and the belly line straight from the side elevation. */
  hull(slices: Slice[], paint: Paint, o: LoftOpts = {}): this {
    const seg = o.seg ?? 8;
    if (this.fine && slices.length > 1) {
      const n = slices.length, col = (k: number, d = 0) => slices.map(q => q[k] ?? d), z = slices.map((_, i) => (Array.isArray(o.z) ? o.z[i] : o.z ?? 0)), long: number[] = [], s = [0]; for (let i = 1; i < n; i++) { const a = slices[i - 1], b = slices[i]; long.push(Math.hypot(b[0] - a[0], (b[1] - a[1]) * 0.6, (b[2] - a[2]) * 0.6, (b[3] - a[3]) * 0.6) || 1e-6); s.push(s[i - 1] + long[i - 1]); }
      const X = track(s, col(0)), T = track(s, col(1)), B = track(s, col(2)), W = track(s, col(3)), M = track(s, col(4, 0.5)), Z = track(s, z), bend = (k: number, i: number) => { if (i < 1 || i > n - 2) return 0; const [a, b, c] = [slices[i - 1], slices[i], slices[i + 1]] as number[][]; return Math.abs(Math.atan2(c[k] - b[k], Math.abs(c[0] - b[0])) - Math.atan2(b[k] - a[k], Math.abs(b[0] - a[0]))); }, knee = (i: number) => Math.max(bend(1, i), bend(2, i), bend(3, i));
      return this.loft(n, (i, u) => { const t = T(i, u), b = B(i, u), y = b + (t - b) * M(i, u); return { c: [X(i, u), y, Z(i, u)], up: [0, 1], r: t - y, r2: y - b, w: W(i, u) }; }, long.map((_, i) => 1 + (knee(i) + knee(i + 1)) / 0.75), long, paint, seg, o);
    }
    // Distant meshes have closed cuts in case simplification removes a
    // different corner on either side of a joint.
    const first = o.span?.[0] ?? 0;
    const section = o.span ? slices.slice(first, o.span[1]+1) : slices;
    const dyeSpan: Paint = first && typeof paint === 'function' ? (a,i) => paint(a,i+first) : paint;
    const out = section.map(([x, top, bot, w, waist = 0.5], i) => {
      const cy = bot + (top - bot) * waist, z = Array.isArray(o.z) ? o.z[i+first] : o.z ?? 0;
      return Array.from({ length: seg }, (_, k): V3 => { const [c, s] = this.section(o, seg, k); return [x, cy + c * (c > 0 ? top - cy : cy - bot), z + s * w]; });
    });
    return this.skin(out, dyeSpan, seg, !!o.flat, o.caps);
  }
  /** A narrow toe, a claw or a rib. Keep the exact corner positions instead
   * of inserting extra curves at each joint as the main horns need. */
  jointed(pts: V3[], radii: number[], color: string, seg=4): this {
    if (this.fine) return this.borrow(k=>k.tube(pts,radii,color,{seg}));
    this.kit.tube(pts,radii,color,{seg:3});
    return this;
  }
  /** Free tube through points in space, for horns, antlers and anything that leaves the side plane. */
  tube(pts: V3[], radii: number[], color: Paint, seg = 5, closeSteps = 5): this {
    // One tint per station gives a smooth gradient along a curved horn.
    if (!this.fine) { this.kit.tube(pts, radii, typeof color==='string'?color:color(0,Math.floor(pts.length/2)), { seg }); return this; }
    const n = pts.length, s = [0], m = Math.round((seg < 5 ? 6 : seg * 1.5) * (this.detail > 1 ? 1.35 : 1)), q = new THREE.Vector3(), line: THREE.Vector3[] = [], fat: number[] = []; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.max(1e-6, Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])));
    const [X, Y, Z] = [0, 1, 2].map(k => track(s, pts.map(p => p[k]), true)), R = track(s, radii), sub = n > 2 ? (this.detail > 1 ? closeSteps : 3) : 1; for (let i = 0; i + 1 < n; i++) for (let k = i ? 1 : 0; k <= sub; k++) { line.push(new THREE.Vector3(X(i, k / sub), Y(i, k / sub), Z(i, k / sub))); fat.push(R(i, k / sub)); }
    const u = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3(), rings = line.map((c, i): V3[] => {
      d.subVectors(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]).normalize(); if (!i) u.set(0, 1, 0).addScaledVector(d, -d.y).lengthSq() < 0.05 ? u.set(1, 0, 0).addScaledVector(d, -d.x) : 0; u.addScaledVector(d, -u.dot(d)).normalize(); v.crossVectors(d, u);
      return Array.from({ length: m }, (_, k): V3 => { const t = (k / m) * Math.PI * 2; q.copy(c).addScaledVector(u, Math.cos(t) * fat[i]).addScaledVector(v, Math.sin(t) * fat[i]); return [q.x, q.y, q.z]; });
    });
    const tones=rings.map((r,i)=>{
      const h=dye(typeof color==='string'?color:color(0,Math.round(i/sub)));
      return r.map(()=>h);
    });
    return this.net(rings, tones, [0, 0.3 * radii[n - 1]]);
  }
  /** Flat polygons seen from one side only (counter-clockwise): details lying on something solid. */
  face(polys: V3[][], color: string): this { const p: number[] = []; for (const q of polys) for (let i = 1; i + 1 < q.length; i++) p.push(...q[0], ...q[i], ...q[i + 1]); this.put(new Map([[color, p]]), false); return this; }
  /** Thin plate from flat polygons, both sides in one colour. */
  sheet(polys: V3[][], color: string): this { if (this.fine) return this.borrow(k => k.sheet(polys, color)); this.kit.sheet(polys, color); return this; }
  /** A flat outline (u, v) set in space at `o` along the axes U and V, both sides coloured: antlers, frills, back plates, big ears.
   *  `bow` bends it out of its plane, 1 = as deep as it is wide at the rim. `back` colours the reverse. `round`: the outline is a curve through the corners. */
  plate(outline: V2[], o: V3, U: V3, V: V3, color: string, p: { back?: string; thick?: number; bow?: number; round?: boolean } = {}): this {
    if (this.fine && p.round) outline = looped(outline, 3); const pts = outline.map(q => new THREE.Vector2(...q)); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const N: V3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], h = (p.thick ?? 0.004) / 2, m = pts.reduce((a, q) => Math.max(a, q.length()), 0) || 1;
    const at = (q: THREE.Vector2, d: number): V3 => { const k = d + (p.bow ?? 0) * q.lengthSq() / m; return [o[0] + U[0] * q.x + V[0] * q.y + N[0] * k, o[1] + U[1] * q.x + V[1] * q.y + N[1] * k, o[2] + U[2] * q.x + V[2] * q.y + N[2] * k]; };
    const f: number[] = [], k: number[] = [];
    if (this.fine && p.round) {     // in rings toward the middle, so that a bowed ear is bowed all over and not creased
      const c = pts.reduce((a, q) => a.add(q), new THREE.Vector2()).multiplyScalar(1 / pts.length), ring = (t: number) => pts.map(q => q.clone().sub(c).multiplyScalar(t).add(c)), R = [pts, ring(0.72), ring(0.38)], n = pts.length, two = (a: THREE.Vector2, b: THREE.Vector2, d: THREE.Vector2) => { f.push(...at(a, h), ...at(b, h), ...at(d, h)); k.push(...at(a, -h), ...at(d, -h), ...at(b, -h)); };
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const r of [0, 1]) { two(R[r][i], R[r][j], R[r + 1][j]); two(R[r][i], R[r + 1][j], R[r + 1][i]); } two(R[2][i], R[2][j], c); }
    } else for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) { f.push(...at(pts[a], h), ...at(pts[b], h), ...at(pts[c], h)); k.push(...at(pts[a], -h), ...at(pts[c], -h), ...at(pts[b], -h)); }
    if (p.thick) pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length], a = at(q, h), b = at(n, h), c = at(q, -h), d = at(n, -h); f.push(...a, ...c, ...b, ...b, ...c, ...d); });
    this.put(new Map([[color, f]]), false); this.put(new Map([[p.back ?? color, k]]), false); return this;
  }
  /** All stations share one axis. A negative count denotes a tail fin. */
  fin(st:Blade[],axis:V3,colours:string[],rays:number):this {
    if(!this.fine)return this.foil(st,axis,colours);
    const panel=finMembrane(st,axis,colours.map(dye),this.detail>1,rays,track);
    this.lay(panel.positions,panel.colours,null,true);
    return this;
  }
  /** A blade with body to it: flippers, flukes, fins. Stations run from root to tip, each a leading edge, a trailing edge and a half thickness.
   *  `up` is roughly the direction the top faces; for an upright fin that is sideways. One colour may be given per span. Markings can be stamped on it. */
  foil(st: Blade[], up: V3, top: string | string[], under: string | string[] = top): this {
    if (this.fine && st.length > 1) {      // more stations along a curve, and a fuller section
      const s = [0], L = st.length; for (let i = 1; i < L; i++) s.push(s[i - 1] + Math.max(1e-6, Math.hypot(...[0, 1, 2].map(k => (st[i][0][k] + st[i][1][k] - st[i - 1][0][k] - st[i - 1][1][k]) / 2)))); const tr = (g: (b: Blade) => number, free = true) => track(s, st.map(g), free), A = [0, 1, 2].map(k => tr(b => b[0][k])), B = [0, 1, 2].map(k => tr(b => b[1][k])), T = tr(b => b[2], false), l = Math.hypot(...up), N: V3 = [up[0] / l, up[1] / l, up[2] / l], sub = 3;
      const row = (i: number, u: number, q: number): V3[] => { const a = A.map(f => f(i, u)), b = B.map(f => f(i, u)), t = T(i, u); return ([[0, 0], [0.14, 0.78], [0.38, 1], [0.7, 0.55], [1, 0]] as V2[]).map(([w, h]): V3 => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * w + N[k] * t * h * q) as V3); };
      for (const q of [1, -1]) { const P: number[] = [], C: number[] = []; for (let i = 0; i + 1 < L; i++) for (let j = 0; j < sub; j++) {
        const c = q > 0 ? top : under, h = dye(typeof c === 'string' ? c : c[Math.min(i, c.length - 1)]), a = row(i, j / sub, q), b = row(i, (j + 1) / sub, q); for (let k = 0; k < 4; k++) for (const [x, y, z] of [[a[k], a[k + 1], b[k + 1]], [a[k], b[k + 1], b[k]]]) {
          const nx = (y[1] - x[1]) * (z[2] - x[2]) - (y[2] - x[2]) * (z[1] - x[1]), ny = (y[2] - x[2]) * (z[0] - x[0]) - (y[0] - x[0]) * (z[2] - x[2]), nz = (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0]); if (Math.hypot(nx, ny, nz) < 1e-8) continue;
          (nx * N[0] + ny * N[1] + nz * N[2]) * q > 0 ? P.push(...x, ...y, ...z) : P.push(...x, ...z, ...y); C.push(...h, ...h, ...h);
        } } this.lay(P, C, null, true); }
      return this;
    }
    const out = new Map<string, number[]>(), pick = (c: string | string[], i: number) => (typeof c === 'string' ? c : c[Math.min(i, c.length - 1)]), l = Math.hypot(...up), N: V3 = [up[0] / l, up[1] / l, up[2] / l];
    const mid = ([a, b, t]: Blade, s: number): V3 => [a[0] + (b[0] - a[0]) * 0.36 + N[0] * t * s, a[1] + (b[1] - a[1]) * 0.36 + N[1] * t * s, a[2] + (b[2] - a[2]) * 0.36 + N[2] * t * s];
    for (let i = 0; i + 1 < st.length; i++) for (const s of [1, -1]) {
      const c = pick(s > 0 ? top : under, i), p = [st[i][0], mid(st[i], s), st[i][1]], q = [st[i + 1][0], mid(st[i + 1], s), st[i + 1][1]]; let to = out.get(c); if (!to) out.set(c, to = []);
      for (let k = 0; k < 2; k++) for (const [x, y, z] of [[p[k], p[k + 1], q[k + 1]], [p[k], q[k + 1], q[k]]]) {
        const ux = y[0] - x[0], uy = y[1] - x[1], uz = y[2] - x[2], vx = z[0] - x[0], vy = z[1] - x[1], vz = z[2] - x[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (Math.hypot(nx, ny, nz) < 1e-7) continue;
        (nx * N[0] + ny * N[1] + nz * N[2]) * s > 0 ? to.push(...x, ...y, ...z) : to.push(...x, ...z, ...y);
      }
    }
    this.put(out, true); return this;
  }
  /** A low faceted peak standing on the surface along `n`: armour studs, epaulettes, spines. `long` stretches it fore and aft. */
  stud(at: V3, n: V3, r: number, h: number, color: string, o: { sides?: number; long?: number; lean?: V3 } = {}): this {
    const N = new THREE.Vector3(...n).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(N, -N.x).normalize(), v = new THREE.Vector3().crossVectors(N, u), c = new THREE.Vector3(...at), k = o.sides ?? 4, l = o.lean ?? [0, 0, 0];
    const tip = c.clone().addScaledVector(N, h).add(new THREE.Vector3(...l)), rim = Array.from({ length: k }, (_, i) => { const a = (i / k) * Math.PI * 2; return c.clone().addScaledVector(u, Math.cos(a) * r * (o.long ?? 1)).addScaledVector(v, Math.sin(a) * r).addScaledVector(N, -h * 0.15); });
    return this.face(rim.map((p, i): V3[] => { const q = rim[(i + 1) % k]; return [[p.x, p.y, p.z], [q.x, q.y, q.z], [tip.x, tip.y, tip.z]]; }), color);
  }
  /** One lock of hair or a long feather: a flat spindle from root to tip that lies on the body, `n` being the way out from it. It is lit mostly as the body under it is, so that many make a coat and not a pine cone. */
  lock(root: V3, tip: V3, wide: number, n: V3, color: string | RGB, tipColor = color, rounded = false): this {
    const d: V3 = [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]], l = Math.hypot(...d) || 1, m = Math.hypot(...n) || 1, N: V3 = [n[0] / m, n[1] / m, n[2] / m], sx = d[1] * N[2] - d[2] * N[1], sy = d[2] * N[0] - d[0] * N[2], sz = d[0] * N[1] - d[1] * N[0], q = Math.hypot(sx, sy, sz) || 1, S: V3 = [sx / q, sy / q, sz / q];
    const hue = (c: string | RGB) => typeof c === 'string' ? dye(c) : c;
    if (this.fine && !rounded) return this.tuft(root, d, l, S, N, wide, hue(color), hue(tipColor));
    const at = (t: number, s: number, h: number): V3 => [0, 1, 2].map(k => root[k] + d[k] * t + S[k] * s * wide * 0.5 + N[k] * h * wide) as V3, a = at(0, -0.6, 0), b = at(0, 0.6, 0), c = at(0.45, -1, 0.02), e = at(0.45, 1, 0.02), r = at(0.42, 0, 0.26), o = at(0, 0, 0.12), t = at(1, 0, 0), P: number[] = [], C: number[] = [], K: number[] = [], u = hue(color), w = hue(tipColor);
    const left = rounded ? at(.932,-.68,.025) : t, right = rounded ? at(.932,.68,.025) : t;
    const put = (x: V3, y: V3, z: V3) => { for (const v of [x, y, z]) { P.push(...v); C.push(...(v === t || v === left || v === right ? w : u)); const k = v === c || v === a || (rounded && v === left) ? -0.55 : v === e || v === b || (rounded && v === right) ? 0.55 : 0, f = [N[0] + S[0] * k + (d[0] / l) * 0.15, N[1] + S[1] * k + (d[1] / l) * 0.15, N[2] + S[2] * k + (d[2] / l) * 0.15], g = Math.hypot(...f); K.push(f[0] / g, f[1] / g, f[2] / g); } };
    // Seen from outside, S runs to the viewer's right when the lock points up.
    for (const [x, y, z] of [[a, o, r], [a, r, c], [o, b, e], [o, e, r], [c, r, left], [r, e, right]] as [V3, V3, V3][]) { put(x, y, z); }
    if (rounded && this.fine) { put(left, r, t); put(r, right, t); }
    if (this.fine || typeof color !== 'string') { this.lay(P, C, K, false); this.lay(P.flatMap((_, i) => (i % 9 ? [] : [...P.slice(i, i + 3), ...P.slice(i + 6, i + 9), ...P.slice(i + 3, i + 6)])), C.flatMap((_, i) => (i % 9 ? [] : [...C.slice(i, i + 3), ...C.slice(i + 6, i + 9), ...C.slice(i + 3, i + 6)])), null, false); } else if (this.thin) this.face([[a, b, e, t, c]], color); else this.sheet([[a, c, t, e, b]], color); return this;
  }
  /** Remember the measures of the bare body. */
  measure(): void { if (this.girth || !this.fine) return; const g: [number, number, number] = [Infinity, -Infinity, 0], P = this.pos.a; for (const [a, b] of this.solid) for (let i = a; i < b; i += 3) { g[0] = Math.min(g[0], P[i + 1]); g[1] = Math.max(g[1], P[i + 1]); g[2] = Math.max(g[2], P[i + 2]); } this.girth = g; }
  /** Points spread evenly over the bodies drawn so far, each with the way out and the color there: where hair grows (animals-pelt.ts). At most n that pass `keep`. */
  roots(n: number, seed: number, keep: (r: Root) => boolean, last = false): Root[] {
    const T = this.fine ? this.pos.a : this.tris, N = this.nor.a, C = this.col.a, spans = this.fine ? (last ? this.solid.slice(-1) : this.solid) : [[0, T.length]], tri: number[] = [], upTo: number[] = [], out: Root[] = []; let area = 0;
    for (const [a, b] of spans) for (let i = a; i < b; i += 9) {
      const x = T[i], y = T[i + 1], z = T[i + 2], ux = T[i + 3] - x, uy = T[i + 4] - y, uz = T[i + 5] - z, vx = T[i + 6] - x, vy = T[i + 7] - y, vz = T[i + 8] - z, w = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); tri.push(i); upTo.push(area += w / 2);
    }
    const odd = (i: number, k: number) => { const v = Math.sin((i + 1) * 12.9898 + (k + seed) * 78.233) * 43758.5453; return v - Math.floor(v); }, all: Root[] = [];
    for (let i = 0, t = 0; i < n * 7; i++) {
      const at = ((i + odd(i, 1)) / (n * 7)) * area; while (t < upTo.length - 1 && upTo[t] < at) t++;
      let u = odd(i, 2), v = odd(i, 3); if (u + v > 1) { u = 1 - u; v = 1 - v; } const o = tri[t], w = 1 - u - v, f = (a: ArrayLike<number>, k: number) => a[o + k] * w + a[o + 3 + k] * u + a[o + 6 + k] * v, p: V3 = [f(T, 0), f(T, 1), f(T, 2)];
      let q: V3; if (this.fine) q = [f(N, 0), f(N, 1), f(N, 2)]; else { const a = [T[o + 3] - T[o], T[o + 4] - T[o + 1], T[o + 5] - T[o + 2]], b = [T[o + 6] - T[o], T[o + 7] - T[o + 1], T[o + 8] - T[o + 2]]; q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
      const l = Math.hypot(...q) || 1, r: Root = { at: p, out: [q[0] / l, q[1] / l, q[2] / l], hue: this.fine ? [f(C, 0), f(C, 1), f(C, 2)] : [0, 0, 0], odd: odd(i, 4) }; if (keep(r)) all.push(r);
    }
    // No two closer than they need be: the thickest patches are thinned until n are left.
    const gap = 0.62 * Math.sqrt((area * all.length) / (n * 7) / n), order = all.map((_, i) => i).sort((a, b) => odd(a, 5) - odd(b, 5));
    const used = new Uint8Array(all.length), clear = (r: Root, g: number) => { for (const q of out) { const x = q.at[0] - r.at[0], y = q.at[1] - r.at[1], z = q.at[2] - r.at[2]; if (x * x + y * y + z * z < g * g) return false; } return true; };
    for (const g of [gap, gap * 0.6, 0]) for (const i of order) { if (out.length >= n) return out; if (!used[i] && clear(all[i], g)) { used[i] = 1; out.push(all[i]); } }
    return out;
  }
  /** A lock follows the skin at the root and bends away as it narrows.
   * The last three corners share one curved end. Keep the same seven
   * triangles (six at middle distance) even for a thick winter coat. */
  private tuft(root: V3, d: V3, l: number, S: V3, N: V3, wide: number, color: RGB, tip: RGB): this {
    const odd = (k: number) => { const v = Math.sin(root[0] * 57.3 + root[1] * 91.7 + root[2] * 33.1 + k * 12.9) * 43758.5; return v - Math.floor(v); };
    const bend = (odd(1)-.5)*.88, slant = (odd(2)-.5)*.108, width = .28+.2*odd(3);
    // Along the lock, across it, height above the skin, blend toward the tip.
    const at = [
      [0,this.detail>1?-.74:0,0,-.07],[0,.74,0,-.07],
      [.32,-1.04,.058,.09],[.32,1.04,.058,.09],
      [.67,-.82,.077,.37],[.66,.82,.077,.37],
      [.92+slant,-width,.028,.74],[.92-slant,width,.028,.74],[1,0,0,.83],
    ];
    const pts:number[][]=[], hues:number[][]=[], normals:number[][]=[];
    for (const [t,side,lift,w] of at) {
      const offset = (side + bend*t*t)*wide*.5;
      pts.push(root.map((p,k) => p+d[k]*t+S[k]*offset+N[k]*lift*wide));
      hues.push(color.map((v,k) => w<0 ? v*(1+w) : v+(tip[k]-v)*w));
      const f = N.map((v,k) => v+S[k]*(side*.24-bend*t*.16)+d[k]/l*(.06+.14*t));
      const m = Math.hypot(...f) || 1;
      normals.push(f.map(v => v/m));
    }
    const P: number[] = [], C: number[] = [], K: number[] = [], Q: number[] = [], D: number[] = [];
    for (const face of TUFT_FACES) {
      if (face[1]===1 && this.detail<=1) continue;
      for (const i of face) { P.push(...pts[i]); C.push(...hues[i]); K.push(...normals[i]); }
      if (!this.thin) for (let j=2;j>=0;j--) { const i=face[j]; Q.push(...pts[i]); D.push(...hues[i]); }
    }
    const first = this.pos.n;
    this.lay(P,C,K,false);
    if (!this.thin) this.lay(Q,D,null,false);
    this.loose.push([first, this.pos.n]);
    return this;
  }
  box(w: number, h: number, d: number, color: string, p: V3, r?: V3): this { if (this.fine) return this.borrow(k => k.box(w, h, d, color, { p, r })); this.kit.box(w, h, d, color, { p, r }); return this; }
  /** A cupped leaf from base to tip, `inner` colour on the side it faces: ears. `face` need not be exact, it is squared to the leaf. */
  leaf(base: V3, tip: V3, width: number, face: V3, color: string, inner: string, o: { cup?: number; broad?: number; foot?: number } = {}): this {
    const B = new THREE.Vector3(...base), T = new THREE.Vector3(...tip), ax = T.clone().sub(B), n = new THREE.Vector3(...face), dir = ax.clone().normalize(); if (this.fine) n.z += Math.sign(base[2]) * 0.45;       // turned out a little, so that an ear is never a mere line from the side
    n.addScaledVector(dir, -n.dot(dir)).normalize();
    const side = new THREE.Vector3().crossVectors(dir, n), at = (t: number, s: number, d: number): V3 => { const v = B.clone().addScaledVector(ax, t).addScaledVector(side, s).addScaledVector(n, d); return [v.x, v.y, v.z]; };
    const cup = o.cup ?? width * (this.fine ? 0.42 : 0.3), br = o.broad ?? 0.45, ft = (o.foot ?? 0.45) * width / 2, h = width / 2;
    if (this.fine) {      // a cupped blade with a rim of the outer colour. Broad above the middle, it ends round, and otherwise in a point
      const rows = 6, wide = (t: number) => (t < br ? ft + (h - ft) * Math.sin((t / br) * Math.PI / 2) : h * (br >= 0.55 ? Math.sqrt(Math.max(0, 1 - ((t - br) / (1 - br)) ** 2)) : 1 - ((t - br) / (1 - br)) ** 1.7)), net = Array.from({ length: rows }, (_, i) => { const t = 1 - (1 - i / (rows - 1)) ** 1.25, w = wide(t); return [-1, -0.62, 0, 0.62, 1].map((q): V3 => at(t, q * w, -cup * (1 - q * q) * (1 - 0.6 * t) * Math.min(1,w/h*1.5))); });
      const P: number[] = [], C: number[] = [], K: number[] = [], o1 = dye(color), i1 = dye(inner), hue = (k: number) => (k === 0 || k === 4 ? o1 : i1), tri = (i: number, k: number, i2: number, k2: number, i3: number, k3: number) => { const a = net[i][k], b = net[i2][k2], c = net[i3][k3]; if (Math.hypot((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-10) return; P.push(...a, ...b, ...c); C.push(...hue(k), ...hue(k2), ...hue(k3)); for (const v of [a, c, b]) K.push(v[0] - n.x * width * 0.07, v[1] - n.y * width * 0.07, v[2] - n.z * width * 0.07); };
      for (let i = 0; i + 1 < rows; i++) for (let k = 0; k < 4; k++) { tri(i, k, i, k + 1, i + 1, k + 1); tri(i, k, i + 1, k + 1, i + 1, k); }
      this.lay(P, C, null, false); this.lay(K, color, null, false); return this;
    }
    const b0 = at(0, -ft, 0), b1 = at(0, ft, 0), m0 = at(br, -h, 0), m1 = at(br, h, 0), c0 = at(0, 0, -cup), c1 = at(br, 0, -cup), t = at(1, 0, 0);
    const front: V3[][] = [[b0, c0, c1], [b0, c1, m0], [c0, b1, m1], [c0, m1, c1], [m0, c1, t], [c1, m1, t]];
    const f: number[] = [], k: number[] = [];
    for (const [p, q, r] of front) { f.push(...p, ...q, ...r); k.push(...p, ...r, ...q); }
    // The back is pushed off the front by a hair so the two colours never fight.
    for (let i = 0; i < k.length; i += 3) { k[i] -= n.x * width * 0.05; k[i + 1] -= n.y * width * 0.05; k[i + 2] -= n.z * width * 0.05; }
    this.put(new Map([[inner, f]]), false); this.put(new Map([[color, k]]), false); return this;
  }
  /** Small dark facet for an eye, on both sides. */
  eye(x: number, y: number, z: number, r: number, color = '#1B1418'): this {
    if (this.fine) return this.bead(x, y, r, color, () => z);
    for (const s of [1, -1]) {
      const p: V3[] = [[x - r, y, z * s], [x - r * 0.15, y - r * 0.72, z * s], [x + r, y - r * 0.1, z * s], [x + r * 0.1, y + r * 0.72, z * s]], c: V3 = [x, y, (z + r * 0.6) * s], t: number[] = [];
      for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; s > 0 ? t.push(...a, ...b, ...c) : t.push(...b, ...a, ...c); }
      this.put(new Map([[color, t]]), false, true);
    }
    return this;
  }
  /** A round eye with a light in it, a little larger than life, or it would be lost at the size a game is played at. */
  private bead(x: number, y: number, r0: number, color: string, at: (x: number, y: number) => number, iris?: string): this {
    const r = r0 * 1.22, c0 = dye(color), dark = c0[0] + c0[1] + c0[2] < 0.25, mid = at(x, y), disc = (u: number, v: number, k: number, lift: number, dome: number, n: number, c: string) => { const rim = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2, p = x + u * r + Math.cos(a) * k * r, q = y + v * r + Math.sin(a) * k * r * 0.86; return [p, q, (dome ? at(p, q) : mid) + lift * r]; }), m: V3 = [x + u * r, y + v * r, mid + (lift + dome) * r]; for (const s of [1, -1]) { const t: number[] = []; for (let i = 0; i < n; i++) { const a = rim[i], b = rim[(i + 1) % n]; s > 0 ? t.push(...a, ...b, ...m) : t.push(b[0], b[1], -b[2], a[0], a[1], -a[2], m[0], m[1], -m[2]); } if (dome) this.drawn.push([this.pos.n, this.pos.n + t.length]); this.lay(t, c, null, false); } };
    const first = this.pos.n/3;
    disc(0, 0, 1, 0.07, 0.38, 16, iris ?? color);
    if (iris) disc(0.05, 0, 0.6, 0.235, 0.24, 12, color);     // the pupil rides just clear of the iris, to the same point
    if (dark) disc(0.22, 0.34, 0.22, 0.49, 0, 7, '#FFFFFF');
    this.eyes.push([first, this.pos.n/3, x, y, r]);
    return this;
  }
  /** An owl looks forward. Attach the iris to the curved facial disc
   * and register both eyes for the same blink as a side-facing gaze. `k` is for a head drawn smaller than an owl's. */
  frontEye(z: number, y: number, r: number, iris: string, pupil: number, k = 1) {
    const first = this.pos.n / 3;
    this.stamp(blot(z, y, r, 14, .012, .98, 1), iris, { from: 'front', last: true, eps: .004*k, crumb: k < 1 ? 2e-7 : undefined });
    this.stamp(blot(z, y, pupil, 12, .01), '#14121A', { from: 'front', last: true, eps: .0052*k, crumb: k < 1 ? 2e-7 : undefined });
    const spark = Math.min(1, r / .0164);     // the light in a small eye is small
    this.stamp(blot(z+.005*spark, y+.007*spark, .0047*spark, 7, .02), '#FFFDF6', { from: 'front', last: true, eps: .0063*k, crumb: k < 1 ? 2e-7 : undefined });
    if (this.fine) this.eyes.push([first, this.pos.n / 3, z, y, r, true]);
  }
  private under = -1;                           // the triangle that line last came out through
  /** How far a line from (x, y, z) along the unit vector n runs before it comes out of the body for the last time. -Infinity when it misses. */
  reach(x: number, y: number, z: number, n: V3): number {
    let out = -Infinity; const T = this.pos.a;
    for (const [from, to] of (this.fine ? this.solid : [])) for (let i = from; i < to; i += 9) {
      const ax = T[i], ay = T[i + 1], az = T[i + 2], e = [T[i + 3] - ax, T[i + 4] - ay, T[i + 5] - az], f = [T[i + 6] - ax, T[i + 7] - ay, T[i + 8] - az], p = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]], det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; if (Math.abs(det) < 1e-12) continue;
      const o = [x - ax, y - ay, z - az], a = (o[0] * p[0] + o[1] * p[1] + o[2] * p[2]) / det; if (a < 0 || a > 1) continue;
      const q = [o[1] * e[2] - o[2] * e[1], o[2] * e[0] - o[0] * e[2], o[0] * e[1] - o[1] * e[0]], b = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / det; if (b < 0 || a + b > 1) continue; const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det; if (t > out) { out = t; this.under = i; }
    }
    return out;
  }
  /** A pair of round eyeballs in dark lids, looking along `way` (drawn for the right eye): for faces whose eyes point forward. It is set into
   *  whatever has been drawn so far where a line through (x, y, z) that way comes out of it. `deep` is how far in the middle of the ball lies, in radii. */
  orb(x: number, y: number, z: number, r: number, way: V3, iris: string, lid = '#1C1615', pupil = 0.5, deep = 0.45): this {
    if (!this.fine) { for (const s of [1, -1]) this.stud([x, y, z * s], [way[0], way[1], way[2] * s], r, r * 0.8, iris).stud([x + way[0] * r * 0.5, y, (z + way[2] * r * 0.5) * s], [way[0], way[1], way[2] * s], r * 0.5, r * 0.6, '#120D0D'); return this; }
    const l = Math.hypot(...way), n: V3 = [way[0] / l, way[1] / l, way[2] / l], u: V3 = [n[2], 0, -n[0]], h = Math.hypot(...u) || 1; u[0] /= h; u[2] /= h; const v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const out = this.reach(x, y, z, n);
    if (out > -Infinity) { const k = out - deep * r; x += n[0] * k; y += n[1] * k; z += n[2] * k; }
    // A cap of the ball from one angle off its axis to another. Lids stand a little proud of it, and meet above and below in an almond.
    const cap = (a0: number, a1: number, R: number, color: string | RGB, tall = 1, at: V2 = [0, 0]) => { const P: number[] = [], N: number[] = [], k = this.detail > 1 ? 20 : 14, on = (a: number, t: number) => { const c = Math.cos(a), q = Math.sin(a), e = Math.cos(t) * q + at[0], f = Math.sin(t) * q * tall + at[1], d = [0, 1, 2].map(i => n[i] * c + u[i] * e + v[i] * f), m = Math.hypot(...d); return d.map(w => w / m); };
      for (let i = 0; i < k; i++) { const t = (i / k) * Math.PI * 2, w = ((i + 1) / k) * Math.PI * 2, a = on(a1, t), b = on(a1, w), c = on(a0, w), d = on(a0, t); for (const [p, q, o] of a0 > 0 ? [[a, b, c], [a, c, d]] : [[a, b, c]]) { for (const g of [p, q, o]) { P.push(x + g[0] * R, y + g[1] * R, z + g[2] * R); N.push(...g); } } }
      const M = P.map((g, i) => (i % 3 === 2 ? -g : g)), K = N.map((g, i) => (i % 3 === 2 ? -g : g)); for (const L of [M, K]) for (let i = 0; i < L.length; i += 9) for (let j = 0; j < 3; j++) { const g = L[i + j]; L[i + j] = L[i + 3 + j]; L[i + 3 + j] = g; }
      const C = typeof color === 'string' ? color : P.map((_, i) => color[i % 3]); this.lay(P, C, N, false); this.lay(M, C, K, false); };
    // Under the ball lies skin of whatever color the face has there, for when lids, iris and pupil close to one dark line over it.
    const u0 = this.under, c0 = this.col.a; cap(0, 1.7, r * 0.93, out > -Infinity ? [c0[u0], c0[u0 + 1], c0[u0 + 2]] : lid, 0.95); const first = this.pos.n / 3;
    cap(0.95, 1.75, r * 1.13, lid, 0.86);
    cap(0, 1.1, r, iris); cap(0, 1.1 * pupil, r * 1.05, '#0F0B0B'); cap(0, 0.17, r * 1.1, '#FFFFFF', 1, [0.24, 0.32]);
    this.eyes.push([first, this.pos.n / 3, x + n[0] * r * 0.6, y, r]); return this;
  }
  /** An eye set into whatever has been drawn so far, so that it neither floats nor sinks.
   *  `look` makes more of it up close: `iris` colours the eye and leaves `color` for the pupil, `lid` is the dark skin of the lids
   *  drawn round it as an almond, `fold` the crease of the upper lid above that. `tilt` turns the almond to the line of the head, in radians. */
  gaze(x: number, y: number, r: number, color = '#1B1418', look?: { iris?: string; lid?: string; fold?: string; tilt?: number }): this {
    const at = (px: number, py: number, bare = false): number => {
      let z = -1;
      for (const [T, from, to] of this.fine ? [...this.solid, ...(bare ? [] : this.drawn)].map(([a, b]) => [this.pos.a, a, b] as const) : ([[this.tris, 0, this.tris.length], [this.over, 0, this.over.length]] as const)) for (let i = from; i < to; i += 9) {
        if (px < Math.min(T[i], T[i + 3], T[i + 6]) - 1e-6 || px > Math.max(T[i], T[i + 3], T[i + 6]) + 1e-6 || py < Math.min(T[i + 1], T[i + 4], T[i + 7]) - 1e-6 || py > Math.max(T[i + 1], T[i + 4], T[i + 7]) + 1e-6) continue;
        const d = (T[i + 4] - T[i + 7]) * (T[i] - T[i + 6]) + (T[i + 6] - T[i + 3]) * (T[i + 1] - T[i + 7]); if (Math.abs(d) < 1e-10) continue;
        const u = ((T[i + 4] - T[i + 7]) * (px - T[i + 6]) + (T[i + 6] - T[i + 3]) * (py - T[i + 7])) / d, v = ((T[i + 7] - T[i + 1]) * (px - T[i + 6]) + (T[i] - T[i + 6]) * (py - T[i + 7])) / d;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) z = Math.max(z, T[i + 2] * u + T[i + 5] * v + T[i + 8] * (1 - u - v));
      }
      return z;
    };
    let mid = at(x, y); if (mid < 0) return this;
    if (this.fine && look?.lid) {
      // Lids lie on any marking already there and under the eye itself.
      const R = r * 1.22, c = Math.cos(look.tilt ?? 0), v = Math.sin(look.tilt ?? 0), on = mid - at(x, y, true), turn = (p: V2[]): V2[] => p.map(([a, b]) => [x + (a * c - b * v) * R, y + (a * v + b * c) * R]);
      this.stamp(turn([[-1.56, 0.2], [-0.86, 0.86], [0, 1.1], [0.9, 0.8], [1.86, -0.2], [0.82, -0.94], [-0.1, -1.1], [-0.98, -0.7]]), look.lid, { eps: on + r * 0.07 });
      if (look.fold) this.stamp(stripe(turn([[-1.5, 0.5], [-0.75, 1.24], [0.1, 1.5], [0.95, 1.2], [1.6, 0.42]]), [0.02 * R, 0.24 * R, 0.3 * R, 0.24 * R, 0.02 * R]), look.fold, { eps: on + r * 0.04 });
      mid = at(x, y);
    }
    if (this.fine) return this.bead(x, y, r, color, (u, v) => { const z = at(u, v); return z < 0 ? mid - r : z; }, look?.iris);
    const rim = ([[-r, 0], [-r * 0.15, -r * 0.72], [r, -r * 0.1], [r * 0.1, r * 0.72]] as V2[]).map(([u, v]): V3 => { const z = at(x + u, y + v); return [x + u, y + v, (z < 0 ? mid - r : z) + r * 0.08]; });
    for (const s of [1, -1]) {
      const c: V3 = [x, y, (mid + r * 0.42) * s], t: number[] = [];
      for (let i = 0; i < 4; i++) { const [p, q] = [rim[i], rim[(i + 1) % 4]].map(([u, v, z]): V3 => [u, v, z * s]); s > 0 ? t.push(...p, ...q, ...c) : t.push(...q, ...p, ...c); }
      this.put(new Map([[color, t]]), false, true);
    }
    return this;
  }
  /** Cut a flat-colour marking out of paper and lay it on everything drawn so far. The outline is drawn in the side view
   *  (x, y) and lands on both flanks; `from: 'top'` reads it as (x, z) laid on the back, 'bottom' on the belly, 'front' as (z, y) on the face.
   *  `exact` leaves shared edges of adjoining patches straight so they tile without a gap.
   *  `lift` stacks one marking on another. `min` skips faces turned further from view than this cosine: a round spot thrown
   *  onto a slanting back would smear, so spots go on flank and back separately. Pieces shift along the view axis only, so they meet without gaps over a ridge. */
  stamp(poly: V2[], color: string, o: { from?: 'side' | 'top' | 'bottom' | 'front'; lift?: number; side?: 1 | -1; eps?: number; min?: number; last?: boolean; crumb?: number; exact?: boolean } = {}): this {
    const from = o.from ?? 'side', vertical = from === 'top' || from === 'bottom';
    const A = from === 'front' ? 2 : 0, B = vertical ? 2 : 1, C = from === 'side' ? 2 : vertical ? 1 : 0;
    const eps = (o.eps ?? 0.009) * (o.lift ?? 1), out: number[] = [], T: ArrayLike<number> = this.fine ? this.pos.a : this.tris, L = this.nor.a, turn: number[] = []; if (this.fine && !o.exact) poly = eased(poly);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (const [i0, i1] of this.fine ? (o.last ? this.solid.slice(-1) : this.solid) : [[0, T.length]]) for (let i = i0; i < i1; i += 9) {
      if (Math.max(T[i + A], T[i + 3 + A], T[i + 6 + A]) <= x0 || Math.min(T[i + A], T[i + 3 + A], T[i + 6 + A]) >= x1 || Math.max(T[i + B], T[i + 3 + B], T[i + 6 + B]) <= y0 || Math.min(T[i + B], T[i + 3 + B], T[i + 6 + B]) >= y1) continue;
      const a = [T[i], T[i + 1], T[i + 2]], b = [T[i + 3], T[i + 4], T[i + 5]], c = [T[i + 6], T[i + 7], T[i + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(n[0], n[1], n[2]);
      const f = n[C] / len; if (Math.abs(f) < (o.min ?? 0.13)) continue;
      const s = Math.sign(f); if (from !== 'side' && (from === 'bottom' ? s > 0 : s < 0)) continue; if (o.side && s !== o.side) continue;
      const area = (b[A] - a[A]) * (c[B] - a[B]) - (b[B] - a[B]) * (c[A] - a[A]); if (Math.abs(area) < 1e-9) continue;
      let p: V2[] = poly;
      for (const [e, g] of [[a, b], [b, c], [c, a]]) {
        const q: V2[] = [], d = (r: V2) => ((g[A] - e[A]) * (r[1] - e[B]) - (g[B] - e[B]) * (r[0] - e[A])) * Math.sign(area);
        for (let j = 0; j < p.length; j++) { const r = p[j], t = p[(j + 1) % p.length], dr = d(r), dt = d(t); if (dr >= 0) q.push(r); if (dr * dt < 0) { const k = dr / (dr - dt); q.push([r[0] + (t[0] - r[0]) * k, r[1] + (t[1] - r[1]) * k]); } }
        p = q; if (p.length < 3) break;
      }
      if (p.length < 3) continue;
      const clean = p.filter((r, j) => { const t = p[(j + 1) % p.length]; return Math.hypot(r[0] - t[0], r[1] - t[1]) > 1e-4; });
      if (clean.length < 3) continue;
      const pts = clean.map(r => new THREE.Vector2(...r)), sliver = Math.abs(THREE.ShapeUtils.area(pts)); if (sliver < (o.crumb ?? this.grain)) continue;
      if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
      const lift = (r: THREE.Vector2): V3 => {
        const k1 = ((r.x - a[A]) * (c[B] - a[B]) - (r.y - a[B]) * (c[A] - a[A])) / area, k2 = ((b[A] - a[A]) * (r.y - a[B]) - (b[B] - a[B]) * (r.x - a[A])) / area, q: V3 = [0, 0, 0];
        for (let m = 0; m < 3; m++) q[m] = a[m] + u[m] * k1 + v[m] * k2;
        q[C] += s * eps; return q;
      }, bent = (r: THREE.Vector2): V3 => { const k1 = ((r.x - a[A]) * (c[B] - a[B]) - (r.y - a[B]) * (c[A] - a[A])) / area, k2 = ((b[A] - a[A]) * (r.y - a[B]) - (b[B] - a[B]) * (r.x - a[A])) / area, k0 = 1 - k1 - k2; return [L[i] * k0 + L[i + 3] * k1 + L[i + 6] * k2, L[i + 1] * k0 + L[i + 4] * k1 + L[i + 7] * k2, L[i + 2] * k0 + L[i + 5] * k1 + L[i + 8] * k2]; };
      for (const f3 of THREE.ShapeUtils.triangulateShape(pts, [])) {
        const [q, r, t] = f3.map(j => lift(pts[j]));
        const m = [(r[1] - q[1]) * (t[2] - q[2]) - (r[2] - q[2]) * (t[1] - q[1]), (r[2] - q[2]) * (t[0] - q[0]) - (r[0] - q[0]) * (t[2] - q[2]), (r[0] - q[0]) * (t[1] - q[1]) - (r[1] - q[1]) * (t[0] - q[0])];
        const way = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0; way ? out.push(...q, ...r, ...t) : out.push(...q, ...t, ...r);
        if (this.fine) { const [g, h, j] = f3.map(k => bent(pts[k])); way ? turn.push(...g, ...h, ...j) : turn.push(...g, ...j, ...h); }
      }
    }
    if (out.length) { if (this.fine) { this.drawn.push([this.pos.n, this.pos.n + out.length]); this.lay(out, color, turn, false); } else { this.put(new Map([[color, out]]), false, true); for (const v of out) this.over.push(v); } }
    return this;
  }
}

/* ---- outlines for stamps ---- */
/** A stripe: a line with a width at each point. Zero width makes a pointed end. */
export function stripe(pts: V2[], widths: number[]): V2[] {
  const l: V2[] = [], r: V2[] = [];
  pts.forEach(([x, y], i) => {
    const p = pts[Math.max(i - 1, 0)], q = pts[Math.min(i + 1, pts.length - 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, w = widths[i] / 2;
    l.push([x + nx * w, y + ny * w]); if (w > 0) r.unshift([x - nx * w, y - ny * w]);
  });
  return [...l, ...r];
}
/** Soft nose leather. The centre of the pad sits at the end of the muzzle.
 * Stamp both nostrils from the front so they follow the curved surface. */
export function nosePad(s: Shape, x: number, y: number, r: number, height = .81): void {
  const h = height * r;
  if (!s.fine) {
    s.stud([x,y,0],[1,.24,0],r,.7*r,'#241F26',{ sides:7, long:height });
    return;
  }
  s.hull([
    [x-.56*r,y+.55*h,y-.46*h,.67*r],
    [x-.08*r,y+h,y-.94*h,r],
    [x+.39*r,y+.89*h,y-.88*h,.91*r],
    [x+.68*r,y+.55*h,y-.64*h,.64*r],
    [x+.77*r,y+.24*h,y-.43*h,.25*r]
  ],shade('#54494B','#30292E','#201820',43,121),{seg:8});
  for(const z of [-1,1])
    s.stamp(blot(z*r*.464,y+.066*h,.226*r,8,.07,.97,.79), '#0E090F', {from:'front',last:true,eps:r*.047});
  // Healthy noses are wet: the sky lies on the top of the pad.
  if (s.detail > 1) s.stamp(blot(0,y+.62*h,.3*r,12,.02,1.5,.42), '#8D8890', {from:'front',last:true,eps:r*.03,min:.02});
}

/** Rows of loose hair on both flanks. Each lock: root x, y, z, then how far it hangs back and down. */
export function fringe(s: Shape, l: [x: number, y: number, z: number, back: number, down: number][], wide: number, colors: string[], tip?: string): void { l.forEach(([x, y, z, b, d], i) => { for (const q of [1, -1]) s.lock([x, y, z * q], [x - b, y - d, (z + 0.12 * d) * q], wide, [0, 0.25, q], colors[i % colors.length], tip ?? colors[i % colors.length]); }); }
/** Carry side stripes over the spine: seen from above, each goes straight across at its top end. `half` is how far down either side it reaches. */
export function overBack(s: Shape, stripes: [V2[], number[]][], half: number, color: string): void { for (const [p, w] of stripes) { const x = p[0][0] + (p[1][0] - p[0][0]) * 0.15, k = Math.max(w[0], w[1] * 0.7) / 2; if (w[0] > 0) s.stamp([[x - k, -half], [x + k, -half], [x + k, half], [x - k, half]], color, { from: 'top', min: 0.72 }); } }
/** An irregular blot. `wob` 0 is a regular polygon. Shape depends only on where it sits. */
export function blot(x: number, y: number, r: number, n = 5, wob = 0.22, sx = 1, sy = 1): V2[] {
  const h = (k: number) => { const v = Math.sin(x * 91.7 + y * 47.3 + k * 12.9) * 43758.5; return v - Math.floor(v); }, a0 = h(9) * Math.PI * 2;
  return Array.from({ length: n }, (_, k): V2 => { const a = a0 + (k / n) * Math.PI * 2, q = r * (1 - wob + 2 * wob * h(k)); return [x + Math.cos(a) * q * sx, y + Math.sin(a) * q * sy]; });
}
/** Crazy paving: jittered hexagons that share corners, shrunk so the ground shows between them. Returns outlines whose centres pass `keep`. */
export function paving(x0: number, y0: number, x1: number, y1: number, r: number, inset: number, keep: (x: number, y: number) => boolean = () => true): V2[][] {
  const out: V2[][] = [], jog = (x: number, y: number): V2 => { const h = (a: number, b: number) => { const v = Math.sin(Math.round(x / r * 4) * a + Math.round(y / r * 4) * b) * 43758.5; return v - Math.floor(v) - 0.5; }; return [x + h(12.98, 78.23) * r * 0.55, y + h(39.35, 11.14) * r * 0.55]; };
  for (let c = 0, x = x0; x <= x1; c++, x += r * 1.5) for (let y = y0 + (c % 2 ? r * 0.866 : 0); y <= y1; y += r * 1.732) {
    if (!keep(x, y)) continue;
    out.push(Array.from({ length: 6 }, (_, k): V2 => { const a = (k * Math.PI) / 3, [u, v] = jog(x + Math.cos(a) * r, y + Math.sin(a) * r); return [x + (u - x) * inset, y + (v - y) * inset]; }));
  }
  return out;
}
/** The eye of a grazing animal seen close: a dark brown iris round the pupil, between dark lids. Hand it to gaze. */
export const DOE = { iris: '#4D2D19', lid: '#1F1819' } as const;
/** Flank colouring: back, sides, belly. */
export const shade = (back: string, side: string, belly: string, aBack = 40, aBelly = 125): Paint => a => (a < aBack ? back : a > aBelly ? belly : side);
/** Where one round spot sits: on the flank at (x, y), or on the back at (x, z) to both sides of the spine. */
export interface Spots { flank: V2[]; back: V2[] }
/** Lay a marking at every spot, squarely on whichever surface it belongs to. */
export function scatter(o: Spots, put: (x: number, y: number, how: { from?: 'side' | 'top'; min: number }, i: number) => void): void {
  o.flank.forEach(([x, y], i) => put(x, y, { min: 0.6 }, i));
  o.back.forEach(([x, z], i) => { put(x, z, { from: 'top', min: 0.72 }, i); if (z) put(x, -z, { from: 'top', min: 0.72 }, i); });
}
/** One colour per span along the form. The last repeats. */
export const bands = (...c: string[]): Paint => (_, i) => c[Math.min(i, c.length - 1)];

/* ---- the rig ---- */
export interface Variant { male: boolean; young: boolean }
export type Draw = (s: Shape) => void;
export interface PartOpts {
  preserveProfile?: boolean;    // leave open cuts on a single continuous form as drawn
  tag?: string;                 // names a variant of the shape: 'mane', 'antlers'. Same name and tag = same mesh for everyone
  same?: string;                // this part is the very same piece as the one named here, about its own joint: the arms of an octopus
}
export interface Part extends PartOpts { name: string; tag: string; parent: number; at: V3; draw: Draw; side: number }
export interface Leg {
  pad?:number; // wrist height when the toes share a mesh with the forearm
  front: boolean; side: 1 | -1; upper: number; lower: number; foot: number;    // part indices, foot -1 when it is one piece with the lower leg
  hip: V3; knee: V3; ankle: V3; sole: V3;                                      // rest positions
  bend: 1 | -1;                                                               // which way the middle joint points: 1 backward (elbow, hock), -1 forward (carpus, knee)
  sprawl: boolean;
  thick: number; end: number;                                                 // how far the thigh reaches below its bone when folded under, at the hip and at the knee
  toe: number; heel: number;                                                  // reach of the sole ahead of and behind the ankle, measured from the mesh
  upLen: number; lowLen: number; upAng: number; lowAng: number; out: number;   // lengths and rest angles of the two segments and the sideways set of the foot, worked out by the rig
}
export interface LegOpts {
  pad?:number;
  hip: V3; knee: V3; sole: V3; ankle?: V3; bend: 1 | -1;
  upper: Draw; lower: Draw; foot?: Draw;
  sprawl?: boolean;            // reptile leg: thigh held out sideways, swings about the vertical
  chiral?: boolean;            // the drawing is not symmetrical left to right, so the left leg needs a mirrored copy
  inset?: boolean;             // the same for the upper leg only: it leans into the body at the top
  tag?: string;
}
/** Collects parts in parent-first order. Pairs are drawn for the right side (+z). */
export class RigBuilder {
  readonly parts: Part[] = []; readonly legs: Leg[] = [];
  muzzle: V2 = [1, 1];                 // tip of the mouth, so the animator can bring it to the ground
  constructor(readonly v: Variant) {}
  part(name: string, parent: string | null, at: V3, draw: Draw, o: PartOpts = {}, side = 0): number {
    const p = parent === null ? -1 : this.parts.findIndex(q => q.name === parent);
    if (parent !== null && p < 0) throw new Error(`rig: part ${name} hangs on ${parent}, which has not been added yet`);
    this.parts.push({ name, tag: o.tag ?? '', same: o.same, preserveProfile: o.preserveProfile, parent: p, at, draw, side }); return this.parts.length - 1;
  }
  /** Right and left copies, hung on one part or each on its own half of another pair. Not chiral = the shape is symmetrical about its own joint and one mesh serves both. */
  pair(name: string, parent: string, at: V3, draw: Draw, o: PartOpts & { chiral?: boolean } = {}): [number, number] {
    const own = this.parts.some(q => q.name === parent), on = (s: string) => (own ? parent : parent + s);
    return [this.part(name + 'R', on('R'), at, draw, { tag: (o.tag ?? ''), preserveProfile: o.preserveProfile }, 1), this.part(name + 'L', on('L'), [at[0], at[1], -at[2]], draw, { tag: (o.tag ?? '') + (o.chiral ? '~' : '='), preserveProfile: o.preserveProfile }, -1)];
  }
  leg(which: 'front' | 'hind', o: LegOpts, parent = 'torso'): void {
    const k = { tag: o.tag, chiral: o.chiral }, u = this.pair(which + 'Upper', parent, o.hip, o.upper, { tag: o.tag, chiral: o.chiral || o.inset });
    const l = [1, -1].map((_, i) => this.pairOne(which + 'Lower', u[i], o.knee, o.lower, k, i)), f = o.foot && o.ankle ? [0, 1].map(i => this.pairOne(which + 'Foot', l[i], o.ankle!, o.foot!, k, i)) : [-1, -1];
    const m = (p: V3, s: number): V3 => [p[0], p[1], p[2] * s], ankle = o.ankle ?? o.sole;
    for (const i of [0, 1]) { const s = i ? -1 : 1; this.legs.push({ pad:o.pad, front: which === 'front', side: s, upper: u[i], lower: l[i], foot: f[i], hip: m(o.hip, s), knee: m(o.knee, s), ankle: m(ankle, s), sole: m(o.sole, s), bend: o.bend, sprawl: !!o.sprawl, thick: 0, end: 0, toe: 0, heel: 0, upLen: 0, lowLen: 0, upAng: 0, lowAng: 0, out: 0 }); }
  }
  private pairOne(name: string, parent: number, at: V3, draw: Draw, o: PartOpts & { chiral?: boolean }, i: number): number {
    const s = i ? -1 : 1; this.parts.push({ name: name + (i ? 'L' : 'R'), tag: (o.tag ?? '') + (i ? (o.chiral ? '~' : '=') : ''), parent, at: [at[0], at[1], at[2] * s], draw, side: s }); return this.parts.length - 1;
  }
}

/** Mesh identity. The left copy of a symmetrical pair ('=') resolves to the right one. */
export const meshKey = (p: Part): string => (p.same ? p.same + ':' + p.tag : p.tag.endsWith('=') ? p.name.replace(/L$/, 'R') + ':' + p.tag.slice(0, -1) : p.name + ':' + p.tag);
/** Geometry of a part about its own joint. */
export function partGeometry(p: Part, fine = true, detail = 1): THREE.BufferGeometry {
  const s = new Shape(fine, detail); p.draw(s);
  const g = s.build(), shared = p.tag.endsWith('=');
  if (p.name === 'head' && g.userData.eyes) {
    const eyes = g.userData.eyes as [number, number, number, number, number, front?: boolean][];
    const [, , x, y, r] = eyes.reduce((a,b) => a[4] >= b[4] ? a : b);
    const pos = g.attributes.position;
    const eyelids: [number,number][] = [];
    for (const [start,end,u,v,radius,front] of eyes) if (front || Math.hypot(x-u,y-v) < r) {
      for (let i=start; i<end; i++) {
        const t = front ? (pos.getZ(i)-u)/radius : (pos.getX(i)-x)/r;
        const target = (front ? v : y) + (front ? radius : r)*(.24*t*t - .16);
        eyelids.push([i, target-pos.getY(i)]);
      }
    }
    g.userData.eyelids = eyelids;
  }
  delete g.userData.eyes;
  if (p.tag.endsWith('~')) mirror(g);
  g.translate(-p.at[0], -p.at[1], shared ? p.at[2] : -p.at[2]); g.userData.marks = s.marks; g.computeBoundingBox(); g.computeBoundingSphere();
  if (fine) g.userData.rough = () => partGeometry(p, false); return g;      // the few facets that do from further off, drawn when somebody asks
}
/** Reflect left to right and turn the faces the right way out again. */
function mirror(g: THREE.BufferGeometry): void {
  g.userData.mirrored = true;
  const p = g.attributes.position as THREE.BufferAttribute, c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, -p.getZ(i));
  const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setZ(i, -n.getZ(i));
  for (let i = 0; i < p.count; i += 3) for (const a of [p, c, n]) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); }
}
