// Rig toolkit: how an animal is drawn and jointed. No three.js scene code here and nothing that moves.
// A species is drawn in metres, side on, facing +x with its feet on y=0, exactly as it stands. Joints are given
// in the same absolute coordinates, so a rig reads like a dimensioned side elevation.
import * as THREE from 'three';
import { Kit } from './kit.ts';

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
  caps?: 'both' | 'start' | 'end' | 'none';
  sole?: boolean;               // the last ring lies level, for anything that stands on the ground
}

const fold = (deg: number) => { const d = ((deg % 360) + 360) % 360; return d > 180 ? 360 - d : d; };

/** A Kit that remembers its triangles so markings can be cut to follow the surface. */
export class Shape {
  readonly kit = new Kit();
  private tris: number[] = [];
  private over: number[] = [];                  // markings, which an eye must sit on top of
  /** Where in the finished drawing the markings and eyes lie: first corner, count. From further off they are treated apart from the body. */
  readonly marks: [number, number][] = [];
  private put(byColor: Map<string, number[]>, keep: boolean, mark = false): void {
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
    for (let i = 0; i < n; i++) {
      const p = rings[Math.max(i - 1, 0)], q = rings[Math.min(i + 1, n - 1)], [x, y, r, w = r * 0.85, r2 = r] = rings[i];
      const level = o.sole && i === n - 1, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = level ? 0 : (q[0] - p[0]) / l, ty = level ? -1 : (q[1] - p[1]) / l, z = Array.isArray(o.z) ? o.z[i] : o.z ?? 0;
      out.push(Array.from({ length: seg }, (_, k): V3 => { const [c, s] = this.section(o, seg, k), d = c * (c > 0 ? r : r2); return [x - ty * d, y + tx * d, z + s * w]; }));
    }
    return this.skin(out, paint, seg, !!o.flat, o.caps);
  }
  /** Upright slices from rump (small x) to chest (large x): give the back line and the belly line straight from the side elevation. */
  hull(slices: Slice[], paint: Paint, o: LoftOpts = {}): this {
    const seg = o.seg ?? 8;
    const out = slices.map(([x, top, bot, w, waist = 0.5], i) => {
      const cy = bot + (top - bot) * waist, z = Array.isArray(o.z) ? o.z[i] : o.z ?? 0;
      return Array.from({ length: seg }, (_, k): V3 => { const [c, s] = this.section(o, seg, k); return [x, cy + c * (c > 0 ? top - cy : cy - bot), z + s * w]; });
    });
    return this.skin(out, paint, seg, !!o.flat, o.caps);
  }
  /** Free tube through points in space, for horns, antlers and anything that leaves the side plane. */
  tube(pts: V3[], radii: number[], color: string, seg = 5): this { this.kit.tube(pts, radii, color, { seg }); return this; }
  /** Flat polygons seen from one side only (counter-clockwise): details lying on something solid. */
  face(polys: V3[][], color: string): this { const p: number[] = []; for (const q of polys) for (let i = 1; i + 1 < q.length; i++) p.push(...q[0], ...q[i], ...q[i + 1]); this.put(new Map([[color, p]]), false); return this; }
  /** Thin plate from flat polygons, both sides in one colour. */
  sheet(polys: V3[][], color: string): this { this.kit.sheet(polys, color); return this; }
  /** A flat outline (u, v) set in space at `o` along the axes U and V, both sides coloured: antlers, frills, back plates, big ears.
   *  `bow` bends it out of its plane, 1 = as deep as it is wide at the rim. `back` colours the reverse. */
  plate(outline: V2[], o: V3, U: V3, V: V3, color: string, p: { back?: string; thick?: number; bow?: number } = {}): this {
    const pts = outline.map(q => new THREE.Vector2(...q)); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const N: V3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], h = (p.thick ?? 0.004) / 2, m = pts.reduce((a, q) => Math.max(a, q.length()), 0) || 1;
    const at = (q: THREE.Vector2, d: number): V3 => { const k = d + (p.bow ?? 0) * q.lengthSq() / m; return [o[0] + U[0] * q.x + V[0] * q.y + N[0] * k, o[1] + U[1] * q.x + V[1] * q.y + N[1] * k, o[2] + U[2] * q.x + V[2] * q.y + N[2] * k]; };
    const f: number[] = [], k: number[] = [];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) { f.push(...at(pts[a], h), ...at(pts[b], h), ...at(pts[c], h)); k.push(...at(pts[a], -h), ...at(pts[c], -h), ...at(pts[b], -h)); }
    if (p.thick) pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length], a = at(q, h), b = at(n, h), c = at(q, -h), d = at(n, -h); f.push(...a, ...c, ...b, ...b, ...c, ...d); });
    this.put(new Map([[color, f]]), false); this.put(new Map([[p.back ?? color, k]]), false); return this;
  }
  /** A blade with body to it: flippers, flukes, fins. Stations run from root to tip, each a leading edge, a trailing edge and a half thickness.
   *  `up` is roughly the direction the top faces; for an upright fin that is sideways. One colour may be given per span. Markings can be stamped on it. */
  foil(st: Blade[], up: V3, top: string | string[], under: string | string[] = top): this {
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
  box(w: number, h: number, d: number, color: string, p: V3, r?: V3): this { this.kit.box(w, h, d, color, { p, r }); return this; }
  /** A cupped leaf from base to tip, `inner` colour on the side it faces: ears. `face` need not be exact, it is squared to the leaf. */
  leaf(base: V3, tip: V3, width: number, face: V3, color: string, inner: string, o: { cup?: number; broad?: number; foot?: number } = {}): this {
    const B = new THREE.Vector3(...base), T = new THREE.Vector3(...tip), ax = T.clone().sub(B), n = new THREE.Vector3(...face), dir = ax.clone().normalize();
    n.addScaledVector(dir, -n.dot(dir)).normalize();
    const side = new THREE.Vector3().crossVectors(dir, n), at = (t: number, s: number, d: number): V3 => { const v = B.clone().addScaledVector(ax, t).addScaledVector(side, s).addScaledVector(n, d); return [v.x, v.y, v.z]; };
    const cup = o.cup ?? width * 0.3, br = o.broad ?? 0.45, ft = (o.foot ?? 0.45) * width / 2, h = width / 2;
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
    for (const s of [1, -1]) {
      const p: V3[] = [[x - r, y, z * s], [x - r * 0.15, y - r * 0.72, z * s], [x + r, y - r * 0.1, z * s], [x + r * 0.1, y + r * 0.72, z * s]], c: V3 = [x, y, (z + r * 0.6) * s], t: number[] = [];
      for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; s > 0 ? t.push(...a, ...b, ...c) : t.push(...b, ...a, ...c); }
      this.put(new Map([[color, t]]), false, true);
    }
    return this;
  }
  /** An eye set into whatever has been drawn so far, so that it neither floats nor sinks. */
  gaze(x: number, y: number, r: number, color = '#1B1418'): this {
    const at = (px: number, py: number): number => {
      let z = -1;
      for (const T of [this.tris, this.over]) for (let i = 0; i < T.length; i += 9) {
        const d = (T[i + 4] - T[i + 7]) * (T[i] - T[i + 6]) + (T[i + 6] - T[i + 3]) * (T[i + 1] - T[i + 7]); if (Math.abs(d) < 1e-10) continue;
        const u = ((T[i + 4] - T[i + 7]) * (px - T[i + 6]) + (T[i + 6] - T[i + 3]) * (py - T[i + 7])) / d, v = ((T[i + 7] - T[i + 1]) * (px - T[i + 6]) + (T[i] - T[i + 6]) * (py - T[i + 7])) / d;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) z = Math.max(z, T[i + 2] * u + T[i + 5] * v + T[i + 8] * (1 - u - v));
      }
      return z;
    };
    const mid = at(x, y); if (mid < 0) return this;
    const rim = ([[-r, 0], [-r * 0.15, -r * 0.72], [r, -r * 0.1], [r * 0.1, r * 0.72]] as V2[]).map(([u, v]): V3 => { const z = at(x + u, y + v); return [x + u, y + v, (z < 0 ? mid - r : z) + r * 0.08]; });
    for (const s of [1, -1]) {
      const c: V3 = [x, y, (mid + r * 0.42) * s], t: number[] = [];
      for (let i = 0; i < 4; i++) { const [p, q] = [rim[i], rim[(i + 1) % 4]].map(([u, v, z]): V3 => [u, v, z * s]); s > 0 ? t.push(...p, ...q, ...c) : t.push(...q, ...p, ...c); }
      this.put(new Map([[color, t]]), false, true);
    }
    return this;
  }
  /** Cut a flat-colour marking out of paper and lay it on everything drawn so far. The outline is drawn in the side view
   *  (x, y) and lands on both flanks; `from: 'top'` reads it as (x, z) laid on the back, 'front' as (z, y) on the face.
   *  `lift` stacks one marking on another. `min` skips faces turned further from view than this cosine: a round spot thrown
   *  onto a slanting back would smear, so spots go on flank and back separately. Pieces shift along the view axis only, so they meet without gaps over a ridge. */
  stamp(poly: V2[], color: string, o: { from?: 'side' | 'top' | 'front'; lift?: number; side?: 1 | -1; eps?: number; min?: number } = {}): this {
    const from = o.from ?? 'side', A = from === 'side' ? 0 : from === 'top' ? 0 : 2, B = from === 'top' ? 2 : 1, C = from === 'side' ? 2 : from === 'top' ? 1 : 0;
    const eps = (o.eps ?? 0.009) * (o.lift ?? 1), out: number[] = [], T = this.tris;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let i = 0; i < T.length; i += 9) {
      const a = [T[i], T[i + 1], T[i + 2]], b = [T[i + 3], T[i + 4], T[i + 5]], c = [T[i + 6], T[i + 7], T[i + 8]];
      if (Math.max(a[A], b[A], c[A]) <= x0 || Math.min(a[A], b[A], c[A]) >= x1 || Math.max(a[B], b[B], c[B]) <= y0 || Math.min(a[B], b[B], c[B]) >= y1) continue;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(n[0], n[1], n[2]);
      const f = n[C] / len; if (Math.abs(f) < (o.min ?? 0.13)) continue;
      const s = Math.sign(f); if (from !== 'side' && s < 0) continue; if (o.side && s !== o.side) continue;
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
      const pts = clean.map(r => new THREE.Vector2(...r)), sliver = Math.abs(THREE.ShapeUtils.area(pts)); if (sliver < 2e-5) continue;
      if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
      const lift = (r: THREE.Vector2): V3 => {
        const k1 = ((r.x - a[A]) * (c[B] - a[B]) - (r.y - a[B]) * (c[A] - a[A])) / area, k2 = ((b[A] - a[A]) * (r.y - a[B]) - (b[B] - a[B]) * (r.x - a[A])) / area, q: V3 = [0, 0, 0];
        for (let m = 0; m < 3; m++) q[m] = a[m] + u[m] * k1 + v[m] * k2;
        q[C] += s * eps; return q;
      };
      for (const f3 of THREE.ShapeUtils.triangulateShape(pts, [])) {
        const [q, r, t] = f3.map(j => lift(pts[j]));
        const m = [(r[1] - q[1]) * (t[2] - q[2]) - (r[2] - q[2]) * (t[1] - q[1]), (r[2] - q[2]) * (t[0] - q[0]) - (r[0] - q[0]) * (t[2] - q[2]), (r[0] - q[0]) * (t[1] - q[1]) - (r[1] - q[1]) * (t[0] - q[0])];
        m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0 ? out.push(...q, ...r, ...t) : out.push(...q, ...t, ...r);
      }
    }
    if (out.length) { this.put(new Map([[color, out]]), false, true); for (const v of out) this.over.push(v); }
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
  tag?: string;                 // names a variant of the shape: 'mane', 'antlers'. Same name and tag = same mesh for everyone
  same?: string;                // this part is the very same piece as the one named here, about its own joint: the arms of an octopus
}
export interface Part { name: string; tag: string; same?: string; parent: number; at: V3; draw: Draw; side: number }
export interface Leg {
  front: boolean; side: 1 | -1; upper: number; lower: number; foot: number;    // part indices, foot -1 when it is one piece with the lower leg
  hip: V3; knee: V3; ankle: V3; sole: V3;                                      // rest positions
  bend: 1 | -1;                                                               // which way the middle joint points: 1 backward (elbow, hock), -1 forward (carpus, knee)
  sprawl: boolean;
  thick: number; end: number;                                                 // how far the thigh reaches below its bone when folded under, at the hip and at the knee
  toe: number; heel: number;                                                  // reach of the sole ahead of and behind the ankle, measured from the mesh
  upLen: number; lowLen: number; upAng: number; lowAng: number; out: number;   // lengths and rest angles of the two segments and the sideways set of the foot, worked out by the rig
}
export interface LegOpts {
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
    this.parts.push({ name, tag: o.tag ?? '', same: o.same, parent: p, at, draw, side }); return this.parts.length - 1;
  }
  /** Right and left copies, hung on one part or each on its own half of another pair. Not chiral = the shape is symmetrical about its own joint and one mesh serves both. */
  pair(name: string, parent: string, at: V3, draw: Draw, o: PartOpts & { chiral?: boolean } = {}): [number, number] {
    const own = this.parts.some(q => q.name === parent), on = (s: string) => (own ? parent : parent + s);
    return [this.part(name + 'R', on('R'), at, draw, { tag: (o.tag ?? '') }, 1), this.part(name + 'L', on('L'), [at[0], at[1], -at[2]], draw, { tag: (o.tag ?? '') + (o.chiral ? '~' : '=') }, -1)];
  }
  leg(which: 'front' | 'hind', o: LegOpts, parent = 'torso'): void {
    const k = { tag: o.tag, chiral: o.chiral }, u = this.pair(which + 'Upper', parent, o.hip, o.upper, { tag: o.tag, chiral: o.chiral || o.inset });
    const l = [1, -1].map((_, i) => this.pairOne(which + 'Lower', u[i], o.knee, o.lower, k, i)), f = o.foot && o.ankle ? [0, 1].map(i => this.pairOne(which + 'Foot', l[i], o.ankle!, o.foot!, k, i)) : [-1, -1];
    const m = (p: V3, s: number): V3 => [p[0], p[1], p[2] * s], ankle = o.ankle ?? o.sole;
    for (const i of [0, 1]) { const s = i ? -1 : 1; this.legs.push({ front: which === 'front', side: s, upper: u[i], lower: l[i], foot: f[i], hip: m(o.hip, s), knee: m(o.knee, s), ankle: m(ankle, s), sole: m(o.sole, s), bend: o.bend, sprawl: !!o.sprawl, thick: 0, end: 0, toe: 0, heel: 0, upLen: 0, lowLen: 0, upAng: 0, lowAng: 0, out: 0 }); }
  }
  private pairOne(name: string, parent: number, at: V3, draw: Draw, o: PartOpts & { chiral?: boolean }, i: number): number {
    const s = i ? -1 : 1; this.parts.push({ name: name + (i ? 'L' : 'R'), tag: (o.tag ?? '') + (i ? (o.chiral ? '~' : '=') : ''), parent, at: [at[0], at[1], at[2] * s], draw, side: s }); return this.parts.length - 1;
  }
}

/** Mesh identity. The left copy of a symmetrical pair ('=') resolves to the right one. */
export const meshKey = (p: Part): string => (p.same ? p.same + ':' + p.tag : p.tag.endsWith('=') ? p.name.replace(/L$/, 'R') + ':' + p.tag.slice(0, -1) : p.name + ':' + p.tag);
/** Geometry of a part about its own joint. */
export function partGeometry(p: Part): THREE.BufferGeometry {
  const s = new Shape(); p.draw(s);
  const g = s.kit.build(), shared = p.tag.endsWith('=');
  if (p.tag.endsWith('~')) mirror(g);
  g.translate(-p.at[0], -p.at[1], shared ? p.at[2] : -p.at[2]); g.userData.marks = s.marks; g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** Reflect left to right and turn the faces the right way out again. */
function mirror(g: THREE.BufferGeometry): void {
  const p = g.attributes.position as THREE.BufferAttribute, c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, -p.getZ(i));
  for (let i = 0; i < p.count; i += 3) for (const a of [p, c]) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); }
  g.computeVertexNormals();
}
