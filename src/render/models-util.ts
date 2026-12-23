// Shape helpers shared by the prop, building, barrier and people models. Everything here returns plain geometry
// or adds coloured parts to a Kit, so the whole world keeps one hand: few planes, clean folds, two or three tones a form.
import * as THREE from 'three';
import { Kit, type Place } from './kit.ts';

export type V3 = [number, number, number];
export type V2 = [number, number];
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
/** Light, middle and shaded paper for one form. */
export type Tones = [hi: string, mid: string, lo: string];

export const TAU = Math.PI * 2;

/** Private stream per model so a variant always looks the same. */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const geometry = (pos: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
const tri = (pos: number[], a: V3, b: V3, c: V3) => { pos.push(...a, ...b, ...c); };

/** Surface of revolution. Profile is [radius, y] read bottom to top; a zero radius closes to a point.
 *  `rib` pulls every second point inward for pleats. `wob` pushes ring points in and out (and up and down unless `flat`), `stagger` turns alternate rings half a step so the facets read as cut paper. */
export function lathe(profile: V2[], seg: number, o: { wob?: number; seed?: number; stagger?: boolean; phase?: number; rib?: number; flat?: boolean } = {}): THREE.BufferGeometry {
  const r = seeded(o.seed ?? 1), pos: number[] = [], wob = o.wob ?? 0;
  const rings = profile.map(([rad, y], i): V3[] => rad <= 1e-6 ? [[0, y, 0]] : Array.from({ length: seg }, (_, k): V3 => {
    const t = ((k + (o.stagger && i % 2 ? 0.5 : 0)) / seg) * TAU + (o.phase ?? 0), q = rad * (1 + (r() - 0.5) * 2 * wob) * (k % 2 ? 1 - (o.rib ?? 0) : 1);
    return [Math.cos(t) * q, y + (r() - 0.5) * (o.flat ? 0 : wob * rad * 0.7), Math.sin(t) * q];
  }));
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i], b = rings[i + 1];
    if (a.length === 1 && b.length === 1) continue;
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      if (a.length === 1) tri(pos, a[0], b[k], b[n]);
      else if (b.length === 1) tri(pos, a[k], b[0], a[n]);
      else if (o.stagger && i % 2) { tri(pos, a[k], b[k], b[n]); tri(pos, a[k], b[n], a[n]); }
      else { tri(pos, a[k], b[k], a[n]); tri(pos, a[n], b[k], b[n]); }
    }
  }
  return geometry(pos);
}

/** Low sphere standing on y=0. */
export const orb = (r: number, seg = 7, rings = 4) => lathe(Array.from({ length: rings + 1 }, (_, i): V2 => { const t = (i / rings) * Math.PI; return [i === 0 || i === rings ? 0 : Math.sin(t) * r, r - Math.cos(t) * r]; }), seg);
/** Disc with a top and a rim, no underside: nobody ever sees one. */
export const disc = (r: number, h: number, seg = 12) => lathe([[r, 0], [r, h], [0, h]], seg);
/** Flat ring with an inner wall. */
export const ring = (outer: number, inner: number, h: number, seg = 14) => lathe([[outer, 0], [outer, h], [inner, h], [inner, 0]], seg);
/** Pill lying along y, centred. */
export const pill = (r: number, len: number, seg = 6) => { const h = Math.max(0, len / 2 - r); return lathe([[0, -h - r], [r * 0.72, -h - r * 0.7], [r, -h], [r, h], [r * 0.72, h + r * 0.7], [0, h + r]], seg); };

/** Open tube through points, a radius each. No end caps, so finish with a small radius or bury the end. */
export function pipe(pts: V3[], radii: number[], seg = 5, rib = 0): THREE.BufferGeometry {
  const P = pts.map(p => new THREE.Vector3(...p)), pos: number[] = [], rings: V3[][] = [];
  const n = new THREE.Vector3(), d = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < P.length; i++) {
    d.subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]).normalize();
    if (!i) n.set(Math.abs(d.x) > 0.9 ? 0 : 1, 0, Math.abs(d.x) > 0.9 ? 1 : 0);
    n.addScaledVector(d, -n.dot(d)).normalize(); b.crossVectors(n, d);
    rings.push(Array.from({ length: seg }, (_, k): V3 => { const t = (k / seg) * TAU, q = radii[i] * (k % 2 ? 1 - rib : 1), c = Math.cos(t) * q, s = Math.sin(t) * q; return [P[i].x + n.x * c + b.x * s, P[i].y + n.y * c + b.y * s, P[i].z + n.z * c + b.z * s]; }));
  }
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) {
    const m = (k + 1) % seg, a = rings[i], c = rings[i + 1];
    tri(pos, a[k], c[k], a[m]);
    if (radii[i + 1] > 0.002) tri(pos, a[m], c[k], c[m]);
  }
  return geometry(pos);
}
/** Closed hoop of tube in the x/y plane. */
export function hoop(rx: number, ry: number, r: number, seg = 14, sides = 3): THREE.BufferGeometry {
  const pts = Array.from({ length: seg + 1 }, (_, i): V3 => [Math.cos((i / seg) * TAU) * rx, Math.sin((i / seg) * TAU) * ry, 0]);
  return pipe(pts, pts.map(() => r), sides);
}
/** Straight rod between two points. */
export const rod = (a: V3, b: V3, r: number, seg = 4, r2 = r) => pipe([a, b], [r, r2], seg);
/** Rod with a slight sag or bow in the middle. */
export const bow = (a: V3, b: V3, r0: number, r1: number, off: V3 = [0, 0, 0], seg = 5) =>
  pipe([a, [(a[0] + b[0]) / 2 + off[0], (a[1] + b[1]) / 2 + off[1], (a[2] + b[2]) / 2 + off[2]], b], [r0, (r0 + r1) / 2, r1], seg);

/** Bake a Place into geometry. */
export function placed(g: THREE.BufferGeometry, o: Place): THREE.BufferGeometry {
  const s = o.s ?? 1;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));
  return g;
}

/** Add a form in three tones by facing: lit tops, plain sides, shaded undersides. A little noise keeps big forms from banding. */
export function facet(k: Kit, g: THREE.BufferGeometry, tones: Tones, o: Place = {}, noise = 0.18, hiAt = 0.52, loAt = -0.05): Kit {
  const geo = placed(g.index ? g.toNonIndexed() : g, o), p = geo.attributes.position, sets: number[][] = [[], [], []];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const ny = e.subVectors(b, a).cross(f.subVectors(c, a)).normalize().y, h = Math.sin(i * 12.9898 + a.x * 7.1 + c.z * 3.3) * 43758.5453;
    const q = ny + (h - Math.floor(h) - 0.5) * 2 * noise;
    sets[q > hiAt ? 0 : q < loAt ? 2 : 1].push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  sets.forEach((s, i) => { if (s.length) k.add(geometry(s), tones[i]); });
  return k;
}

/** Flat single-sided polygon in x/y facing +z: panels, windows, pictograms. */
export function decal(k: Kit, pts: V2[], color: string, o: Place = {}): Kit {
  if (pts.length === 4 || pts.length === 3) {
    const area = pts.reduce((s, q, i) => { const n = pts[(i + 1) % pts.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0);
    const q = (area < 0 ? [...pts].reverse() : pts).map((v): V3 => [v[0], v[1], 0]), pos: number[] = [];
    for (let i = 1; i + 1 < q.length; i++) tri(pos, q[0], q[i], q[i + 1]);
    return k.add(geometry(pos), color, o);
  }
  return k.add(new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(...q)))), color, o);
}
export const rect = (w: number, h: number, x = 0, y = 0): V2[] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
export const circle = (r: number, x = 0, y = 0, n = 10): V2[] => Array.from({ length: n }, (_, i): V2 => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

/** Thin roof over a unit square. `fn` maps u,v in 0..1 (u left to right, v back to front) to the top surface. */
export function shell(k: Kit, fn: (u: number, v: number) => V3, nu: number, nv: number, t: number, top: string | ((i: number, j: number) => string), under: string, edge: string): Kit {
  const at = (i: number, j: number) => fn(i / nu, j / nv), low = (p: V3): V3 => [p[0], p[1] - t, p[2]];
  const byColor = new Map<string, number[]>(), bucket = (c: string) => { let b = byColor.get(c); if (!b) byColor.set(c, b = []); return b; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1), T = bucket(typeof top === 'string' ? top : top(i, j)), U = bucket(under);
    tri(T, a, c, b); tri(T, b, c, d); tri(U, low(a), low(b), low(c)); tri(U, low(b), low(d), low(c));
  }
  const E = bucket(edge), side = (p: V3, q: V3) => { tri(E, p, q, low(q)); tri(E, p, low(q), low(p)); };
  for (let i = 0; i < nu; i++) { side(at(i, 0), at(i + 1, 0)); side(at(i + 1, nv), at(i, nv)); }
  for (let j = 0; j < nv; j++) { side(at(0, j + 1), at(0, j)); side(at(nu, j), at(nu, j + 1)); }
  for (const [c, pos] of byColor) k.add(geometry(pos), c);
  return k;
}

/** One bent leaf blade as sheet quads. Starts at `base`, heads `dir` (radians about y) at `lift` radians above level and droops by `droop` over its length. */
export function blade(base: V3, dir: number, len: number, width: number, lift: number, droop: number, seg = 3, shape: (t: number) => number = t => Math.sin(Math.PI * (0.12 + 0.88 * t)), crease = 0): V3[][] {
  const quads: V3[][] = [], cx = Math.cos(dir), cz = Math.sin(dir), step = len / seg;
  let x = 0, y = 0, e = lift;
  const at = (i: number, side: number): V3 => { const w = (i === seg ? 0 : shape(i / seg)) * width * 0.5 * side; return [base[0] + cx * x - cz * w, base[1] + y + Math.abs(w) * crease, base[2] + cz * x + cx * w]; };
  let l = at(0, -1), m = at(0, 0), r = at(0, 1);
  for (let i = 1; i <= seg; i++) {
    x += Math.cos(e) * step; y += Math.sin(e) * step; e -= droop / seg;
    const l2 = at(i, -1), m2 = at(i, 0), r2 = at(i, 1), last = i === seg;
    if (crease) quads.push(last ? [l, m, m2] : [l, m, m2, l2], last ? [m, r, m2] : [m, r, r2, m2]);
    else quads.push(last ? [l, r, m2] : [l, r, r2, l2]);
    l = l2; m = m2; r = r2;
  }
  return quads;
}
/** Feather leaf: single-triangle leaflets either side of a bending midrib. `vee` lifts (or drops) the leaflet tips. */
export function frond(base: V3, dir: number, len: number, lift: number, droop: number, n: number, wide: number, vee = 0): V3[][] {
  const quads: V3[][] = [], cx = Math.cos(dir), cz = Math.sin(dir), step = len / n;
  let x = 0, y = 0, e = lift;
  const spine = (): V3 => [base[0] + cx * x, base[1] + y, base[2] + cz * x];
  let a = spine();
  for (let i = 0; i < n; i++) {
    x += Math.cos(e) * step; y += Math.sin(e) * step; e -= droop / n;
    const b = spine(), t = (i + 0.7) / n, w = wide * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.7)), f = w * 0.45;
    for (const s of [-1, 1]) quads.push([a, b, [b[0] + cx * f - cz * w * s, b[1] + vee * w, b[2] + cz * f + cx * w * s]]);
    a = b;
  }
  return quads;
}
/** Three-sided needle, open at the base. The cheapest solid blade of grass there is. */
export function needle(base: V3, tip: V3, r: number): THREE.BufferGeometry { return pipe([base, tip], [r, 0.0005], 3); }

/** Merge raw geometry first when many bits share one colour, so Kit sees a single part. */
export function many(k: Kit, gs: THREE.BufferGeometry[], color: string, o: Place = {}): Kit {
  const pos: number[] = [];
  for (const g of gs) { const p = (g.index ? g.toNonIndexed() : g).attributes.position.array; for (let i = 0; i < p.length; i++) pos.push(p[i]); }
  return pos.length ? k.add(geometry(pos), color, o) : k;
}
/** Leaves that only ever show their upper face: half the triangles of Kit.sheet, for things that lie low or crowd together. */
export function upper(k: Kit, quads: V3[][], color: string): Kit {
  const pos: number[] = [];
  for (const q of quads) for (let i = 1; i + 1 < q.length; i++) tri(pos, q[0], q[i], q[i + 1]);
  return pos.length ? k.add(geometry(pos), color) : k;
}
export const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
