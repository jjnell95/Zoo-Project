// Plainer copies of the models for when they are a few pixels tall. Every model is a pile of small closed forms, so
// each form is treated by its own size: specks go, stems become a stick, leaves a single cut, clumps a cut stone, and anything
// else has its corners gathered on a coarse grid. Colours and wind come along.
import * as THREE from 'three';
import { embeddedWorker } from '../core/embedded-worker.ts';
import { type Packet, type Cut as Work, pack, unpack } from './raster/model-wire.ts';
import { soften } from './kit.ts';
import { WINDOW, lampOf } from './surface-tag.ts';

/** The camera never drops below 35 degrees, so nothing that faces down this steeply can ever be seen. It still casts a shadow. */
const UNDER = -0.86;
type P3 = [number, number, number];
const norm = (q: ArrayLike<number>, o: number): P3 => { const ux = q[o + 3] - q[o], uy = q[o + 4] - q[o + 1], uz = q[o + 5] - q[o + 2], vx = q[o + 6] - q[o], vy = q[o + 7] - q[o + 1], vz = q[o + 8] - q[o + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
const len = (v: P3) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
/** Principal axes of a symmetric matrix, longest first. */
function axes(xx: number, xy: number, xz: number, yy: number, yz: number, zz: number): THREE.Vector3[] {
  const a = [[xx, xy, xz], [xy, yy, yz], [xz, yz, zz]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 10; sweep++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(a[p][q]) < 1e-12) continue; const h = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(h || 1) / (Math.abs(h) + Math.sqrt(h * h + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 3; k++) { const u = a[k][p], w = a[k][q]; a[k][p] = c * u - s * w; a[k][q] = s * u + c * w; } for (let k = 0; k < 3; k++) { const u = a[p][k], w = a[q][k]; a[p][k] = c * u - s * w; a[q][k] = s * u + c * w; }
    for (let k = 0; k < 3; k++) { const u = v[k][p], w = v[k][q]; v[k][p] = c * u - s * w; v[k][q] = s * u + c * w; }
  }
  return [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]).map(i => new THREE.Vector3(v[0][i], v[1][i], v[2][i]));
}

/** Triangles: three positions each, the source vertex every corner takes its wind from, and the source triangle that lends its colour. */
interface Cut { pos: number[]; from: number[]; dye: number[] }
/** Triangles that share corners, sorted into the forms they make up. Also the welded number of every corner. */
function formsOf(P: Float32Array): { forms: number[][]; id: Int32Array } {
  const n = P.length / 9, key = new Map<number, number>(), id = new Int32Array(n * 3), root: number[] = [], grid = (v: number) => Math.round(v * 4096) + 65536;
  for (let i = 0; i < n * 3; i++) { const k = (grid(P[i * 3]) * 131072 + grid(P[i * 3 + 1])) * 131072 + grid(P[i * 3 + 2]); let v = key.get(k); if (v === undefined) { v = root.length; key.set(k, v); root.push(v); } id[i] = v; }
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let t = 0; t < n; t++) { const a = find(id[t * 3]); root[find(id[t * 3 + 1])] = a; root[find(id[t * 3 + 2])] = find(a); }
  const at = new Map<number, number[]>(); for (let t = 0; t < n; t++) { const r = find(id[t * 3]), l = at.get(r); if (l) l.push(t); else at.set(r, [t]); }
  return { forms: [...at.values()], id };
}
/** `cell` is the smallest size worth keeping, in the units of the model. Markings lie in the ranges `marks` and are kept as they are if they measure `least` times that size, or else go. */
function plain(P: Float32Array, forms: number[][], id: Int32Array, cell: number, marks: [number, number][], least: number, hearts: [number, number][] = [], keep = 0, heads: [number, number][] = [], glass: (t: number) => boolean = () => false, built = false): Cut {
  const out: Cut = { pos: [], from: [], dye: [] }, area = (o: number) => len(norm(P, o)) / 2, copy = (t: number) => { for (let k = 0; k < 9; k++) out.pos.push(P[t * 9 + k]); out.from.push(t * 3, t * 3 + 1, t * 3 + 2); out.dye.push(t); };
  const p = new THREE.Vector3(), c = new THREE.Vector3(), many = forms.reduce((k, l) => k + (l.length <= 4 ? 1 : 0), 0) > 40; let turn = 0, nth = 0;
  for (const list of forms) {
    let sum = 0, big = list[0], most = 0; c.set(0, 0, 0); for (const t of list) { const a = area(t * 9); sum += a; if (a > most) { most = a; big = t; } for (let k = 0; k < 9; k += 3) { c.x += P[t * 9 + k] * a; c.y += P[t * 9 + k + 1] * a; c.z += P[t * 9 + k + 2] * a; } }
    if (sum < 1e-9) continue; c.multiplyScalar(1 / (3 * sum));
    let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0; for (const t of list) for (let k = 0; k < 9; k += 3) { const x = P[t * 9 + k] - c.x, y = P[t * 9 + k + 1] - c.y, z = P[t * 9 + k + 2] - c.z; xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z; }
    const ax = axes(xx, xy, xz, yy, yz, zz), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    for (const t of list) for (let k = 0; k < 9; k += 3) { p.set(P[t * 9 + k], P[t * 9 + k + 1], P[t * 9 + k + 2]).sub(c); for (let j = 0; j < 3; j++) { const d = p.dot(ax[j]); if (d < lo[j]) lo[j] = d; if (d > hi[j]) hi[j] = d; } }
    const long = hi[0] - lo[0], wide = Math.max(hi[1] - lo[1], hi[2] - lo[2]), thin = Math.min(hi[1] - lo[1], hi[2] - lo[2]);
    if (heads.some(([at, n]) => list[0] * 3 >= at && list[0] * 3 < at + n)) {     // the head of a flower: a square of its colour, and further off every second one, larger
      const far = cell > 0.06; if (far && nth++ % 2) continue; const r = long * (far ? 0.62 : 0.42), u = ax[0].clone().multiplyScalar(r), v = ax[1].clone().multiplyScalar(r); if (u.clone().cross(v).y < 0) v.negate();
      const q = [u.clone().add(v), v.clone().sub(u), u.clone().add(v).negate(), u.clone().sub(v)].map(d => d.add(c).toArray() as P3); for (const t of [[0, 1, 2], [0, 2, 3]]) { for (const k of t) out.pos.push(...q[k]); out.from.push(big * 3, big * 3, big * 3); out.dye.push(big); } continue;
    }
    if (glass(list[0]) && list.length <= 12 && wide > cell) { list.forEach(copy); continue; }        // a window stays a window: half a pane looks broken, most of all when it is lit
    if (long < cell || (list.length <= 2 && wide < cell * 2)) continue;
    // Facets on different sides of a form are often painted differently, so colour goes by the way a face looks, then by place. A corner bends in the wind like the nearest old one.
    const dir = list.map(t => { const n = norm(P, t * 9), l = len(n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; });
    const near = (q: P3) => { let b = big * 3, d = 9e9; for (const t of list) for (let k = 0; k < 3; k++) { const o = t * 9 + k * 3, x = P[o] - q[0], y = P[o + 1] - q[1], z = P[o + 2] - q[2], f = x * x + y * y + z * z; if (f < d) { d = f; b = t * 3 + k; } } return b; };
    const face = (a: P3, b: P3, d: P3) => {
      const n = norm([...a, ...b, ...d], 0), l = len(n) || 1; let best = list[0], top = -9e9;
      list.forEach((t, i) => { const o = t * 9; let far = 0; for (let j = 0; j < 3; j++) far += ((P[o + j] + P[o + 3 + j] + P[o + 6 + j] - a[j] - b[j] - d[j]) / 3) ** 2; const v = (dir[i][0] * n[0] + dir[i][1] * n[1] + dir[i][2] * n[2]) / l - (far / (long * long)) * 2; if (v > top) { top = v; best = t; } });
      for (const v of [a, b, d]) { out.pos.push(...v); out.from.push(near(v)); } out.dye.push(best);
    };
    if (hearts.some(([at, n]) => list[0] * 3 >= at && list[0] * 3 < at + n)) { // eight faces round the same middle, as far out as the lump goes
      const grow = cell > 0.1 ? 1.22 : 1.08, m = [0, 0, 0, 0, 0, 0]; for (const t of list) for (let k = 0; k < 9; k += 3) { const x = P[t * 9 + k] - c.x, y = P[t * 9 + k + 1] - c.y, z = P[t * 9 + k + 2] - c.z; m[0] = Math.max(m[0], x); m[1] = Math.max(m[1], -x); m[2] = Math.max(m[2], y); m[3] = Math.max(m[3], -y); m[4] = Math.max(m[4], z); m[5] = Math.max(m[5], -z); }
      for (let j = 0; j < 6; j++) m[j] *= grow;      // fewer bunches lie over it, so it comes out to meet them
      const X: P3 = [c.x + m[0], c.y, c.z], x: P3 = [c.x - m[1], c.y, c.z], T: P3 = [c.x, c.y + m[2], c.z], U: P3 = [c.x, c.y - m[3], c.z], Z: P3 = [c.x, c.y, c.z + m[4]], z: P3 = [c.x, c.y, c.z - m[5]]; face(T, Z, X); face(T, X, z); face(T, z, x); face(T, x, Z); face(U, X, Z); face(U, z, X); face(U, x, z); face(U, Z, x); continue;
    }
    if (list.length < keep && !marks.some(([at, n]) => list[0] * 3 >= at && list[0] * 3 < at + n)) { list.forEach(copy); continue; }
    if (marks.some(([at, n]) => list[0] * 3 >= at && list[0] * 3 < at + n)) { if (long > cell * least) list.forEach(copy); continue; }
    if (list.length <= 4 && thin < cell) {
      // A blade or a leaf: one triangle does for each side of it, a little broader for what it stands for. Of very many, every second one goes.
      const sheet = built && wide > cell * 1.4;                    // on a building it is a door or a notice, and there is no second one like it
      if (many && !sheet && turn++ % 2) continue; const pts: P3[] = []; for (const t of list) for (let j = 0; j < 9; j += 3) { const o = t * 9 + j; if (!pts.some(v => Math.abs(v[0] - P[o]) + Math.abs(v[1] - P[o + 1]) + Math.abs(v[2] - P[o + 2]) < 1e-5)) pts.push([P[o], P[o + 1], P[o + 2]]); }
      if (sheet || wide > cell * 2.4 || pts.length < 4 || pts.length > 7) { list.forEach(copy); continue; }
      let best: P3[] = pts, top = -1; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) { const m = len(norm([...pts[i], ...pts[j], ...pts[k]], 0)); if (m > top + 1e-9) { top = m; best = [pts[i], pts[j], pts[k]]; } }
      const all: P3 = [0, 0, 0]; let turned = 0; for (const t of list) { const f = norm(P, t * 9); for (let j = 0; j < 3; j++) all[j] += f[j]; turned += len(f); }
      const k = many ? 2 : 1.25, apart = (i: number) => { const u = best[(i + 1) % 3], v = best[(i + 2) % 3]; return Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); }, tip = best[[0, 1, 2].reduce((a, b) => (apart(b) < apart(a) ? b : a))], foot = best.filter(v => v !== tip), mid = [0, 1, 2].map(j => (foot[0][j] + foot[1][j]) / 2), [a, b, d] = best.map(v => (v === tip ? v : v.map((x, j) => mid[j] + (x - mid[j]) * k) as P3)), f = norm([...a, ...b, ...d], 0), both = len(all) < turned * 0.4, fits = f[0] * all[0] + f[1] * all[1] + f[2] * all[2] >= 0;
      if (both || fits) face(a, b, d); if (both || !fits) face(d, b, a); continue;
    }
    if (list.length <= 12 && wide > cell * 2) { list.forEach(copy); continue; }         // a board is as plain as can be
    const girth = sum / (Math.PI * 2 * long), slim = girth < cell * 0.9;
    if (list.length > 8 && thin > wide * 0.3 && (slim || (long > wide * 3 && thin > wide * 0.6))) {
      // Anything long and thin: a stem, a post, a rail. It keeps its taper.
      const end = (s: number): [number, number, number] => {      // half thickness there, and how far the middle has bent off the line
        const at: number[] = []; let u = 0, v = 0, r = 0; for (const t of list) for (let k = 0; k < 9; k += 3) { p.set(P[t * 9 + k], P[t * 9 + k + 1], P[t * 9 + k + 2]).sub(c); const d = p.dot(ax[0]); if (s < 0 ? d < lo[0] + long * 0.3 : d > hi[0] - long * 0.3) { const x = p.dot(ax[1]), y = p.dot(ax[2]); at.push(x, y); u += x; v += y; } }
        const n = at.length / 2; if (!n) return [girth, 0, 0]; u /= n; v /= n; for (let i = 0; i < at.length; i += 2) r += Math.sqrt((at[i] - u) ** 2 + (at[i + 1] - v) ** 2); return [r / n, u, v];
      };
      // As wide on average, seen from any side, as what it stands for.
      const sides = girth < cell * 0.6 ? 3 : 4, e0 = end(-1), e1 = end(1), fit = (girth * 2.42) / (sides === 3 ? 1 : 1.09) / Math.max(1e-6, e0[0] + e1[0]), ring = (s: number, [r, u, v]: [number, number, number]) => Array.from({ length: sides }, (_, k): P3 => { const t = ((k + 0.5) / sides) * Math.PI * 2; return p.copy(c).addScaledVector(ax[0], s).addScaledVector(ax[1], u + Math.cos(t) * r * fit).addScaledVector(ax[2], v + Math.sin(t) * r * fit).toArray(); });
      const A = ring(lo[0], e0), B = ring(hi[0], e1), right = p.crossVectors(ax[1], ax[2]).dot(ax[0]) > 0, put = (a: P3, b: P3, d: P3) => (right ? face(a, b, d) : face(a, d, b));
      for (let k = 0; k < sides; k++) { const q = (k + 1) % sides; put(A[k], A[q], B[q]); put(A[k], B[q], B[k]); } if (sides === 4) { put(B[0], B[1], B[2]); put(B[0], B[2], B[3]); } continue;
    }
    if (list.length >= 20 && long < wide * 1.9 && thin > cell) {
      const egg = 4 * Math.PI * (((((long * wide) / 4) ** 1.6 + ((long * thin) / 4) ** 1.6 + ((wide * thin) / 4) ** 1.6) / 3) ** (1 / 1.6)); let round = 0, low = 9e9;
      list.forEach((t, i) => { const o = t * 9; let d = 0; for (let j = 0; j < 3; j++) d += dir[i][j] * ((P[o + j] + P[o + 3 + j] + P[o + 6 + j]) / 3 - c.getComponent(j)); if (d > 0) round += area(o); low = Math.min(low, P[o + 1], P[o + 4], P[o + 7]); });
      if (low > 0.04 && round > sum * 0.93 && sum > egg * 0.72 && sum < egg * 1.3) {
        // A rounded clump: a cut stone of the same reach, upright so that its top still catches the light.
        const reach = (x: number, y: number, z: number) => { let m = 0; for (const t of list) for (let k = 0; k < 9; k += 3) m = Math.max(m, (P[t * 9 + k] - c.x) * x + (P[t * 9 + k + 1] - c.y) * y + (P[t * 9 + k + 2] - c.z) * z); return m; }, up = reach(0, 1, 0), down = reach(0, -1, 0), S = long < cell * 7 ? 4 : 5;
        const ring = (h: number, q: number, o: number) => Array.from({ length: S }, (_, k): P3 => { const t = ((k + o) / S) * Math.PI * 2, x = Math.cos(t), z = -Math.sin(t), r = reach(x, 0, z) * q; return [c.x + x * r, c.y + h, c.z + z * r]; }), A = ring(up * 0.5, 0.82, 0), B = ring(-down * 0.35, 0.96, 0.5), T: P3 = [c.x, c.y + up, c.z], U: P3 = [c.x, c.y - down, c.z];
        for (let k = 0; k < S; k++) { const q = (k + 1) % S; face(T, A[k], A[q]); face(A[k], B[k], A[q]); face(A[q], B[k], B[q]); face(B[q], B[k], U); } continue;
      }
    }
    // Otherwise gather corners on a grid. The corner furthest from the middle speaks for its cell, which keeps the outline.
    // A board on a building that is thinner than a cell has a front and a back all the same: gathered into one, it would only be there from one side.
    const s = Math.max(cell, Math.min(cell * 2.6, long / 3.2)), flat = built && thin < s ? ax[hi[1] - lo[1] < hi[2] - lo[2] ? 1 : 2] : null, cells = new Map<number, [number, number]>(), who = (i: number): number => {
      const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z, k = (((Math.round(x / s) + 512) * 1024 + Math.round(y / s) + 512) * 1024 + Math.round(z / s) + 512) * 2 + (flat && x * flat.x + y * flat.y + z * flat.z > 0 ? 1 : 0), d = x * x + y * y + z * z, h = cells.get(k);
      if (!h) { cells.set(k, [i, d]); return i; } if (d > h[1] + 1e-9) { h[0] = i; h[1] = d; } return h[0];
    };
    for (const t of list) for (let k = 0; k < 3; k++) who(t * 3 + k);
    const seen = new Set<number>(), q: number[] = [], f: number[] = []; let left = 0;
    for (const t of list) {
      const a = who(t * 3), b = who(t * 3 + 1), d = who(t * 3 + 2), i = id[a], j = id[b], k = id[d]; if (i === j || j === k || k === i) continue;
      const m = Math.min(i, j, k), [u, v] = m === i ? [j, k] : m === j ? [k, i] : [i, j], name = (m * 8192 + u) * 8192 + v; if (seen.has(name)) continue; seen.add(name);
      const o = q.length; for (const v of [a, b, d]) q.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); const w = len(norm(q, o)) / 2; if (w < 1e-7) { q.length = o; continue; } left += w; f.push(t);
    }
    if (left < sum * 0.45 || f.length > list.length * 0.85) list.forEach(copy); else { for (const v of q) out.pos.push(v); for (const t of f) { out.from.push(t * 3, t * 3 + 1, t * 3 + 2); out.dye.push(t); } }
  }
  return out;
}

/** Which bunches and fronds are left at a distance, and how much wider each grows to fill in for the rest. Whole ones only, picked evenly so that the crown keeps its shape. */
function thinned(g: THREE.BufferGeometry, cell: number): { list: number[]; wide: (at: number) => number } {
  const { from, runs, blooms } = g.userData.leaves as { from: number; runs: number[]; blooms?: boolean[] }, petals = new Set<number>(), share = cell <= 0.06 ? 0.5 : 0.15, few = runs.length < 14 ? Math.min(1, share * 1.6) : share, list: number[] = []; let at = from, owed = 0.5, petal = 0.5;
  for (const [j, n] of runs.entries()) {
    if (blooms?.[j]) { petal += 0.6; if (petal >= 1) { petal -= 1; for (let i = 0; i < n * 6; i++) { list.push(at + i); petals.add(at + i); } } at += n * 6; continue; }     // blossom is small and counts for a lot: most of it stays, at nearly its own size
    owed += few; if (owed >= 1) { owed -= 1; for (let i = 0; i < n * 6; i++) list.push(at + i); } at += n * 6; } const wide = Math.pow(1 / few, 0.42); return { list, wide: i => (petals.has(i) ? 1.2 : wide) };
}
/** A model at one size of detail. `userData.seen` corners come first, those that can ever face the camera; the rest only the lamp sees. */
export function version(g: THREE.BufferGeometry, cell: number, least = 0): THREE.BufferGeometry {
  const all = g.attributes.position.array as Float32Array, leaves = g.userData.leaves as { from: number; runs: number[]; small: [number, number][]; hearts: [number, number][]; heads?: [number, number][] } | undefined, P = leaves ? all.subarray(0, leaves.from * 3) : all, { forms, id } = formsOf(P), tags = leaves ? null : g.attributes.aGlow, q = plain(P, forms, id, cell, leaves ? (leaves.runs.length < 24 && !leaves.hearts.length ? [] : leaves.small) : g.userData.marks ?? [], leaves ? 99 : least, leaves?.hearts, leaves && cell <= 0.06 ? 60 : 0, leaves?.heads, t => !!tags && lampOf(tags.getX(t * 3)) === WINDOW, !!tags && !g.attributes.aSway),      // a trunk with a bend in it stays as it is a little longer, and in winter, with no crown over them, the limbs are not left out
    n = q.dye.length, up: number[] = [], under: number[] = [], N = new Float32Array(n * 9);
  const L = leaves ? thinned(g, cell) : { list: [] as number[], wide: () => 1 }, m = L.list.length, total = n * 3 + m, pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), src = new Uint32Array(total), dye = new Uint32Array(total);
  for (let t = 0; t < n; t++) { const f = norm(q.pos, t * 9), l = len(f) || 1; (f[1] < UNDER * l ? under : up).push(t); }
  if (n) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); soften(t, 68); N.set(t.attributes.normal.array); }      // still round to the eye, only with fewer corners
  let v = 0; const lay = (list: number[]) => { for (const t of list) for (let k = 0; k < 3; k++, v++) { for (let j = 0; j < 3; j++) { pos[v * 3 + j] = q.pos[t * 9 + k * 3 + j]; nor[v * 3 + j] = N[t * 9 + k * 3 + j]; } src[v] = q.from[t * 3 + k]; dye[v] = q.dye[t] * 3 + k; } };
  lay(up); const own = g.attributes.normal.array; for (const i of L.list) { for (let j = 0; j < 3; j++) { pos[v * 3 + j] = all[i * 3 + j]; nor[v * 3 + j] = own[i * 3 + j]; } src[v] = dye[v] = i; v++; } lay(under);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  for (const k of Object.keys(g.attributes)) { if (k === 'position' || k === 'normal') continue; const A = g.attributes[k] as THREE.BufferAttribute, s = A.itemSize, from = k === 'color' || k === 'aMask' || k === 'aGlow' ? dye : src, to = new (A.array.constructor as Float32ArrayConstructor)(total * s); for (let i = 0; i < total; i++) for (let j = 0; j < s; j++) to[i * s + j] = A.array[from[i] * s + j]; if (k === 'aLeaf') for (let i = 0; i < total; i++) { const w = L.wide(src[i]); to[i * 4 + 2] *= w; to[i * 4 + 3] *= w; }
    o.setAttribute(k, new THREE.BufferAttribute(to, s, A.normalized)); }
  o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; o.userData.seen = up.length * 3 + m; if (leaves) o.userData.cast = up.length * 3 + Math.ceil(m / 12) * 6; return o;
}

/* ---- copies are made as they are wanted, a few milliseconds' worth a frame, so that neither opening a zoo nor zooming out has to wait */
interface Job { g: THREE.BufferGeometry; cell: number; least: number; now: boolean; to: Map<number, THREE.BufferGeometry | Job> }
const made = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry | Job>>(), queue: Job[] = [];
/** The plainer copy of a model, or null while it is still to be made. With `later` it is only put at the back of the queue. */
export function plainer(g: THREE.BufferGeometry, cell: number, least = 0, later = false): THREE.BufferGeometry | null {
  let m = made.get(g); if (!m) made.set(g, m = new Map()); const key = Math.round(cell * 1e6) * 1000 + Math.min(999, Math.round(least * 10)), have = m.get(key); if (have instanceof THREE.BufferGeometry) return have;
  if (!have) { const job = { g, cell, least, now: !later, to: m }; m.set(key, job); later ? queue.unshift(job) : queue.push(job); }
  else if (!later && !have.now) {
    have.now = true;
    const i=queue.indexOf(have);
    if(i>=0){queue.splice(i,1);queue.push(have);} // work already in flight stays there
  }
  return null;
}
// A large park can introduce hundreds of shapes in the same frame. Send
// bounded batches to one worker. Keep the originals in the current scene
// and transfer only the new geometry back. The synchronous queue can
// always finish the jobs if workers are blocked or unavailable.
declare const ZOO_MODEL_WORKER:string;
let helper: Worker|null|undefined, pending:Job[]=[];
function finish(j:Job,g:THREE.BufferGeometry) {
  for(const [k,v] of j.to) if(v===j) j.to.set(k,g);
}
function recover() {
  helper?.terminate(); helper=null;
  for(const j of pending.reverse()) j.now?queue.push(j):queue.unshift(j);
  pending=[];
}
function send() {
  if(!helper||pending.length||!queue.length)return;
  try {
    const list:Work[]=[];
    let vertices=0;
    while(queue.length && vertices<36000 && list.length<24) {
      const j=queue.pop()!;
      pending.push(j);
      vertices+=j.g.attributes.position.count;
      list.push({input:pack(j.g),cell:j.cell,least:j.least});
    }
    helper.postMessage(list);
  } catch {recover();}
}
/** Benchmarks and reference pictures step the view by hand, and need the same copies on the same frame every time. */
let inline = false;
export const carveInline = (on: boolean): void => { inline = on; };
/** Have the copies made beside the game. `ms` is how long a frame may spend on them where there is no worker to do it. */
export function carvePark(ms:number) {
  if(!queue.length)return;
  if(inline){carve(ms);return;}
  if(helper===undefined) {
    helper=null;
    if(typeof ZOO_MODEL_WORKER!=='undefined'&&typeof Worker!=='undefined'){
      try {
        helper=embeddedWorker(ZOO_MODEL_WORKER,'Zoo scenery');
        helper.onmessage=({data}:MessageEvent<Packet[]>)=>{
          for(let i=0;i<data.length;i++) {
            const j=pending[i];
            finish(j,unpack(data[i],j.g));
          }
          pending=[];send();
        };
        helper.onerror=e=>{e.preventDefault();recover();};
        helper.onmessageerror=recover;
      } catch {recover();}
    }
  }
  if(helper)send();
  else if(ms>0)carve(ms);
}
/** Is anything on screen waiting for its copy? */
export const wanted = (): boolean => (queue.length > 0 && queue[queue.length - 1].now) || pending.some(j => j.now);
/** Work on the queue for about this long. Returns how many are left. */
export function carve(ms: number): number {
  if (!queue.length) return 0;
  const from = performance.now(), until = from + ms; while (queue.length && performance.now() < until) { const j = queue.pop()!; finish(j,version(j.g,j.cell,j.least)); }
  toil += performance.now() - from; return queue.length;
}
let toil = 0;
/** Milliseconds gone on the queue since this was last asked. That time is not drawing and must not be taken for it. */
export function carved(): number { const t = toil; toil = 0; return t; }
/** Other work done ahead of time, which says as little about how heavy the picture is. */
export const alsoCarved = (ms: number): void => { toil += ms; };
