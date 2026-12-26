// Joins the parts of a rig into one skin. Every part is a closed form of its own, so where a leg leaves the body the
// two meet in a hard crease, and light breaks along it. Worked out once per drawing, in the drawn stance:
// near the line where two forms meet, both are drawn out into a fillet and share their normals and their color there.
// The joints themselves bend in animals-skin.ts, which keeps the skin beside a seam with the part it grew from.
import { BufferAttribute, BufferGeometry } from 'three';
import type { Part } from './animals-rig.ts';

/** Which parts grow out of which. Ears, jaws, wings, horns and fins keep their own edges. */
const GROWS = /^(neck|head|tail|trunk|frontUpper|hindUpper|frontLower|hindLower|frontFoot|hindFoot|arm|leg)\d*R?$/;
const LEFT = /^(frontUpper|hindUpper|frontLower|hindLower|frontFoot|hindFoot|arm)L$/;

/** The longest edge left beside a seam, against the width of the fillet. */
const GRAIN = 1.15;

/** What a point sees of a neighboring form: how far it is, and the way out and the color there. */
interface Near { d: number; nx: number; ny: number; nz: number; r: number; g: number; b: number }
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0 };

/** The bare body of one part, without its hair, eyes and markings, placed where it stands. */
class Form {
  private readonly at: Float32Array; private readonly nor: ArrayLike<number>; private readonly col: ArrayLike<number>;
  private readonly from: Int32Array; private readonly ball: Float32Array;
  readonly low = [Infinity, Infinity, Infinity]; readonly high = [-Infinity, -Infinity, -Infinity];
  constructor(g: BufferGeometry, at: readonly number[]) {
    const p = g.attributes.position?.array ?? [], solid = (g.userData.solid as [number, number][] | undefined) ?? [];
    this.nor = g.attributes.normal?.array ?? []; this.col = g.attributes.color?.array ?? [];
    let n = 0; for (const [a, b] of solid) n += (b - a) / 9;
    this.at = new Float32Array(n * 9); this.from = new Int32Array(n); this.ball = new Float32Array(n * 4);
    let t = 0;
    for (const [a, b] of solid) for (let i = a; i < b; i += 9, t++) {
      this.from[t] = i;
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 9; k++) {
        const v = this.at[t * 9 + k] = p[i + k] + at[k % 3], j = k % 3;
        if (v < this.low[j]) this.low[j] = v; if (v > this.high[j]) this.high[j] = v;
        if (j === 0) x += v / 3; else if (j === 1) y += v / 3; else z += v / 3;
      }
      let r = 0; for (let k = 0; k < 9; k += 3) r = Math.max(r, Math.hypot(this.at[t * 9 + k] - x, this.at[t * 9 + k + 1] - y, this.at[t * 9 + k + 2] - z));
      this.ball[t * 4] = x; this.ball[t * 4 + 1] = y; this.ball[t * 4 + 2] = z; this.ball[t * 4 + 3] = r;
    }
  }
  /** Half thickness round the line from the joint a toward b, over the first half of the way. */
  girth(a: readonly number[], b: readonly number[]): number {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1; let sum = 0, n = 0;
    for (let i = 0; i < this.at.length; i += 3) {
      const x = this.at[i] - a[0], y = this.at[i + 1] - a[1], z = this.at[i + 2] - a[2], t = (x * u[0] + y * u[1] + z * u[2]) / l;
      if (t < -0.1 || t > 0.55) continue; sum += Math.hypot(x - u[0] * t, y - u[1] * t, z - u[2] * t); n++;
    }
    return n ? sum / n : 0;
  }
  /** The nearest point of the skin, if there is any within reach. */
  look(x: number, y: number, z: number, reach: number): boolean {
    const T = this.at, B = this.ball, L = this.low, H = this.high;
    if (x < L[0] - reach || y < L[1] - reach || z < L[2] - reach || x > H[0] + reach || y > H[1] + reach || z > H[2] + reach) return false;
    let best = reach * reach, hit = -1, hu = 0, hv = 0, far = reach;
    for (let t = 0, i = 0, q = 0; t < this.from.length; t++, i += 9, q += 4) {
      const cx = B[q] - x, cy = B[q + 1] - y, cz = B[q + 2] - z, s = B[q + 3] + far; if (cx * cx + cy * cy + cz * cz > s * s) continue;
      // Closest point of a triangle, corner by corner and edge by edge (Ericson).
      const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az;
      const px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz;
      const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv;
      const va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2; let u: number, v: number;
      if (d1 <= 0 && d2 <= 0) { u = 0; v = 0; } else if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; } else if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; }
      else if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3); v = 0; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6); }
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + d5 - d6); u = 1 - v; }
      else { const k = 1 / (va + vb + vc); u = vb * k; v = vc * k; }
      const ex = px - ux * u - vx * v, ey = py - uy * u - vy * v, ez = pz - uz * u - vz * v, d = ex * ex + ey * ey + ez * ez;
      if (d < best) { best = d; far = Math.sqrt(d); hit = this.from[t]; hu = u; hv = v; }
    }
    if (hit < 0) return false;
    const w = 1 - hu - hv, N = this.nor, C = this.col, f = (a: ArrayLike<number>, k: number) => a[hit + k] * w + a[hit + 3 + k] * hu + a[hit + 6 + k] * hv;
    near.d = Math.sqrt(best); near.nx = f(N, 0); near.ny = f(N, 1); near.nz = f(N, 2); const l = Math.hypot(near.nx, near.ny, near.nz) || 1; near.nx /= l; near.ny /= l; near.nz /= l;
    near.r = f(C, 0); near.g = f(C, 1); near.b = f(C, 2); return true;
  }
}

/** A neighbor and the width over which the two run together. `both`: it is one of a pair, seen from the middle of the body. */
interface Seam { form: Form; wide: number; both: boolean }

/** A part with its corners shared, so that each is worked on once. A corner is a place, a normal and a color. */
class Sheet {
  pos: Float32Array; nor: Float32Array; col: Float32Array; n = 0; idx: number[]; readonly seams: number;
  /** For each corner and seam what it saw there: distance (-1 for nothing in reach), way out, color. */
  saw: Float32Array;
  constructor(g: BufferGeometry, private readonly at: readonly number[], private readonly by: Seam[]) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, count = P.length / 3; this.seams = by.length;
    this.pos = new Float32Array(P.length); this.nor = new Float32Array(P.length); this.col = new Float32Array(P.length); this.saw = new Float32Array(count * by.length * 7); this.idx = new Array<number>(count);
    let size = 16; while (size < count * 2) size *= 2; const slot = new Int32Array(size).fill(-1), grid = (v: number, k: number) => Math.round(v * k) | 0;
    for (let i = 0, o = 0; i < count; i++, o += 3) {
      let h = Math.imul(grid(P[o], 8192), 73856093) ^ Math.imul(grid(P[o + 1], 8192), 19349663) ^ Math.imul(grid(P[o + 2], 8192), 83492791) ^ Math.imul(grid(N[o] + N[o + 1] * 2 + N[o + 2] * 5, 64), 40503); h &= size - 1;
      let v = slot[h]; while (v >= 0 && !this.same(v * 3, P, N, C, o)) v = slot[h = (h + 1) & (size - 1)];
      if (v < 0) { v = slot[h] = this.add(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], C[o], C[o + 1], C[o + 2]); } this.idx[i] = v;
    }
  }
  private same(q: number, P: ArrayLike<number>, N: ArrayLike<number>, C: ArrayLike<number>, o: number): boolean {
    for (let k = 0; k < 3; k++) if (Math.abs(this.pos[q + k] - P[o + k]) > 6e-5 || Math.abs(this.nor[q + k] - N[o + k]) > 0.01 || Math.abs(this.col[q + k] - C[o + k]) > 0.002) return false;
    return true;
  }
  private add(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    const v = this.n++, o = v * 3, K = this.seams * 7;
    if (o + 3 > this.pos.length) { const room = v + (v >> 1) + 32; for (const k of ['pos', 'nor', 'col', 'saw'] as const) { const a = new Float32Array(room * (k === 'saw' ? K : 3)); a.set(this[k]); this[k] = a; } }
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z; this.nor[o] = nx; this.nor[o + 1] = ny; this.nor[o + 2] = nz; this.col[o] = r; this.col[o + 1] = g; this.col[o + 2] = b;
    const S = this.saw, px = x + this.at[0], py = y + this.at[1], pz = z + this.at[2];
    for (let q = 0; q < this.seams; q++) {
      const { form, wide, both } = this.by[q], s = both && pz < 0 ? -1 : 1, i = v * K + q * 7; if (!form.look(px, py, pz * s, wide)) { S[i] = -1; continue; }
      S[i] = near.d; S[i + 1] = near.nx; S[i + 2] = near.ny; S[i + 3] = near.nz * s; S[i + 4] = near.r; S[i + 5] = near.g; S[i + 6] = near.b;
    }
    return v;
  }
  /** How long an edge may be at a corner, or 0 where no seam is near. */
  private fine(v: number): number { let l = 0; for (let q = 0; q < this.seams; q++) { const d = this.saw[(v * this.seams + q) * 7], w = this.by[q].wide; if (d >= 0 && d < w * 0.75) l = Math.max(l, w * GRAIN); } return l; }
  /** Long edges beside a seam are halved, or there would be no corners there to round it with. An edge decides for itself
   *  from its two ends, so that the triangles on either side of it always agree. What a triangle gains goes to the end of the list. */
  refine(loose: readonly [number, number][]): void {
    const idx = this.idx, hair = new Uint8Array(idx.length); for (const [a, b] of loose) hair.fill(1, a / 3, b / 3);
    for (let pass = 0; pass < 2; pass++) {
      const gap = new Float32Array(this.n), mid = new Map<number, number>(), N = this.n * 2, count = idx.length; for (let v = 0; v < this.n; v++) gap[v] = this.fine(v);
      const half = (a: number, b: number): number => {      // the corner halfway, or -1 to leave the edge whole
        const p = gap[a], q = gap[b]; if (!p && !q) return -1; const s = p && q ? Math.min(p, q) : Math.max(p, q) * 1.5, A = a * 3, B = b * 3, P = this.pos, x = P[A] - P[B], y = P[A + 1] - P[B + 1], z = P[A + 2] - P[B + 2];
        if (x * x + y * y + z * z <= s * s) return -1; const key = a < b ? a * N + b : b * N + a, have = mid.get(key); if (have !== undefined) return have;
        const M = this.nor, C = this.col, nx = M[A] + M[B], ny = M[A + 1] + M[B + 1], nz = M[A + 2] + M[B + 2], l = Math.hypot(nx, ny, nz) || 1, v = this.add((P[A] + P[B]) / 2, (P[A + 1] + P[B + 1]) / 2, (P[A + 2] + P[B + 2]) / 2, nx / l, ny / l, nz / l, (C[A] + C[B]) / 2, (C[A + 1] + C[B + 1]) / 2, (C[A + 2] + C[B + 2]) / 2);
        mid.set(key, v); return v;
      };
      for (let i = 0; i < count; i += 3) {
        const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (hair[i] || !gap[a] && !gap[b] && !gap[c]) continue; const x = half(a, b), y = half(b, c), z = half(c, a), first = (p: number, q: number, r: number) => { idx[i] = p; idx[i + 1] = q; idx[i + 2] = r; };
        if (x >= 0 && y >= 0 && z >= 0) { first(a, x, z); idx.push(x, b, y, z, y, c, x, y, z); }
        else if (x >= 0 && y >= 0) { first(x, b, y); idx.push(a, x, y, a, y, c); } else if (y >= 0 && z >= 0) { first(z, y, c); idx.push(a, b, y, a, y, z); } else if (x >= 0 && z >= 0) { first(a, x, z); idx.push(x, b, c, x, c, z); }
        else if (x >= 0) { first(a, x, c); idx.push(x, b, c); } else if (y >= 0) { first(a, b, y); idx.push(a, y, c); } else if (z >= 0) { first(a, b, z); idx.push(z, b, c); }
      }
    }
  }
  /** Draw every corner beside a seam out into the fillet, turn its normal and tint it. */
  round(): void {
    const { pos, nor, col, saw } = this;
    for (let v = 0, i = 0; v < this.n; v++, i += 3) for (let q = 0; q < this.seams; q++) {
      const o = (v * this.seams + q) * 7, d = saw[o], wide = this.by[q].wide; if (d < 0) continue;
      const h = 1 - d / wide, m = h * 0.5, turn = Math.min(1, Math.max(0, 1 - (nor[i] * saw[o + 1] + nor[i + 1] * saw[o + 2] + nor[i + 2] * saw[o + 3])));
      const nx = nor[i] + (saw[o + 1] - nor[i]) * m, ny = nor[i + 1] + (saw[o + 2] - nor[i + 1]) * m, nz = nor[i + 2] + (saw[o + 3] - nor[i + 2]) * m, l = Math.hypot(nx, ny, nz) || 1, push = 0.25 * h * h * wide * turn / l;
      nor[i] = nx / l; nor[i + 1] = ny / l; nor[i + 2] = nz / l; pos[i] += nx * push; pos[i + 1] += ny * push; pos[i + 2] += nz * push;
      // Two coats that differ meet in a line, like a stocking. Only shades of one color run together.
      const c = m * h * Math.max(0, 1 - 4 * (Math.abs(saw[o + 4] - col[i]) + Math.abs(saw[o + 5] - col[i + 1]) + Math.abs(saw[o + 6] - col[i + 2]))); for (let k = 0; k < 3; k++) col[i + k] += (saw[o + 4 + k] - col[i + k]) * c;
    }
  }
  build(from: BufferGeometry): BufferGeometry {
    const g = new BufferGeometry(), n = this.idx.length; g.userData = { ...from.userData };
    for (const [name, a] of [['position', this.pos], ['color', this.col], ['normal', this.nor]] as const) { const b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = this.idx[i] * 3; b[i * 3] = a[v]; b[i * 3 + 1] = a[v + 1]; b[i * 3 + 2] = a[v + 2]; } g.setAttribute(name, new BufferAttribute(b, 3)); }
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

/** Reflect a finished part left to right, about its own joint. */
function mirrored(g: BufferGeometry, own: BufferGeometry): BufferGeometry {
  // Its few facets for further off are its own: those of the other side would point a lizard's leg in through the body.
  const out = new BufferGeometry(); out.userData = { ...g.userData, mirrored: !g.userData.mirrored, rough: own.userData.rough };
  for (const name of ['position', 'normal', 'color']) {
    const a = g.attributes[name].array, b = new Float32Array(a.length), s = name === 'color' ? 1 : -1;
    for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const from = i + [3, 0, 6][k], to = i + k * 3; b[to] = a[from]; b[to + 1] = a[from + 1]; b[to + 2] = a[from + 2] * s; }
    out.setAttribute(name, new BufferAttribute(b, 3));
  }
  out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}

/** Give every part of a rig that grows out of another its share of the seam between them. Parts and keys that change are replaced
 *  in the two lists. With `cut` the drawing gets more corners along the seam as well. `made` holds what has been drawn for this species already: the same part between the same neighbors is made once. */
export function weld(parts: readonly Part[], geo: BufferGeometry[], keys: string[], made: Map<string, BufferGeometry>, end: (i: number) => readonly number[], cut = false): void {
  const joins: [child: number, parent: number][] = [];
  parts.forEach((p, i) => { if (p.parent >= 0 && !p.preserveProfile && GROWS.test(p.name) && geo[i].userData.solid?.length && geo[p.parent].userData.solid?.length) joins.push([i, p.parent]); });
  if (!joins.length) return;
  const forms = new Map<number, Form>(), form = (i: number) => { let f = forms.get(i); if (!f) forms.set(i, f = new Form(geo[i], parts[i].at)); return f; };
  const wide = new Map<number, number>(), width = (i: number) => { let w = wide.get(i); if (w === undefined) wide.set(i, w = 0.62 * form(i).girth(parts[i].at, end(i))); return w; };
  const names = keys.slice(), done: [number, BufferGeometry][] = [];
  for (const i of new Set(joins.flat())) {
    const mine = joins.filter(j => j.includes(i)), key = names[i] + mine.map(([c, p]) => '&' + names[c === i ? p : c]).join(''); keys[i] = key;
    let g = made.get(key);
    if (!g) made.set(key, g = join(geo[i], parts[i].at, mine.map(([c, p]) => ({ form: form(c === i ? p : c), wide: width(c), both: parts[c].side > 0 && !parts[i].side })), cut));
    done.push([i, g]);
  }
  for (const [i, g] of done) geo[i] = g;
  // The left limb is the right one in a mirror, seam and all.
  parts.forEach((p, i) => {
    if (!LEFT.test(p.name)) return; const r = parts.findIndex(q => q.name === p.name.slice(0, -1) + 'R'); if (r < 0 || keys[r] === names[r]) return;
    const key = keys[r] + '~'; let g = made.get(key); if (!g) made.set(key, g = mirrored(geo[r], geo[i])); geo[i] = g; keys[i] = key;
  });
}

function join(g: BufferGeometry, at: readonly number[], seams: Seam[], cut: boolean): BufferGeometry {
  const s = new Sheet(g, at, seams); if (cut) s.refine((g.userData.loose as [number, number][] | undefined) ?? []); s.round(); return s.build(g);
}
