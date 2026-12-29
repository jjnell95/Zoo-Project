// The builder's yard: everything the zoo's buildings are put together from. Log posts, plank walls, fieldstone, thatch, shingles,
// striped awnings, flags, flowers and the big painted signs. Colours are the zoo's own: warm wood, straw, stone, and toy-box brights.
import * as THREE from 'three';
import { Kit, type Place } from './kit.ts';
import type { Metal } from '../content/awards.ts';
import { lathe, orb, pipe, rod, disc, many, upper, decal, facet, rect, circle, TAU, type Tones, type V2, type V3 } from './models-util.ts';

/** One building under construction: solid, lit, transparent and turning parts. */
export interface Site { b: Kit; g: Kit; t: Kit; s: Kit; /** Stretches of `b` that plain copies must leave alone. */ keep: [from: number, count: number][]; /** What a trophy is cast in. */ metal?: Metal }
/** Draw something that has to stay readable from as far away as anybody can zoom: the sign over the gate. */
export const whole = (q: Site, draw: () => void) => { const at = q.b.size; draw(); q.keep.push([at, q.b.size - at]); };
export type Build = (q: Site) => void;

/** The zoo's paint shop. */
export const C = {
  log: '#8F5E34', logDark: '#66401F', logLight: '#B78350', logEnd: '#E6C48F', dark: '#33241A', ink: '#3A2A14',
  thatch: '#D8B25A', straw: '#EBCF82', stone: '#B4A998', stoneLight: '#D2C9B8', mortar: '#877D6D', slab: '#DCD5C6', slabDark: '#B5AD9D',
  cream: '#FDF0D0', plaster: '#F3DCAE', sandstone: '#DDB37A', white: '#FFFFFF', steel: '#A9B4BA', steelDark: '#6D7A82', rubber: '#34302F',
  red: '#E0382B', redDark: '#AD2A20', yellow: '#FFC933', gold: '#F2A81D', orange: '#F2822B', blue: '#2C84D0', blueDark: '#1C5C99', sky: '#8FD2EE',
  green: '#3F9E3F', greenDark: '#2C7431', lime: '#94CB4B', pink: '#F78FB6', purple: '#8557C0', teal: '#1E9C97', water: '#46B4D8', waterLight: '#A6E4F2', window: '#7CBAD2', shine: '#C4E8F2',
} as const;
export const LOGS = ['#8F5E34', '#9C693B', '#84552E'], PLANK = ['#B6804A', '#A6723F', '#C28E57'], WALNUT = ['#8A5C35', '#7A4F2C', '#96673E'];
export const THATCH = ['#E3C06B', '#D3AC55', '#C39A45'], SHINGLE = { green: ['#4C9A48', '#418A3E', '#58A752'], red: ['#D0503A', '#BE4330', '#DC6047'], blue: ['#3F8FCB', '#347FB9', '#4F9FD8'], brown: ['#9A6B41', '#8A5D36', '#A97A4D'], slate: ['#7F8B93', '#717D86', '#8D989F'], purple: ['#8A62BE', '#7B54AE', '#9A73CB'], sand: ['#D9AE72', '#CB9E62', '#E3BC84'] } as const;
export const LOOKOUT_LEAVES = ['#ACC659','#86A846','#628F38','#407438','#2E5D39'];
export const FOLIAGE: Tones = ['#8CC653', '#5FA63F', '#3E7F33'];
// Names the street outside still uses.
export const DARK = '#38293F', OPAL = '#FFF6DC', WARM = '#FFE3A0', STEEL = '#A7B4B8';

/** A number from 0 to 1 that is always the same for the same place. */
export const pick = (a: number, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + 1.3) * 43758.5453; return v - Math.floor(v); };
const tint = (c: readonly string[], a: number, b = 0) => c[Math.floor(pick(a, b, 5) * c.length) % c.length];
/** Points on the four sides of a block. 0 = front, then right, back and left. x runs left to right as you stand and look at that side. */
export const sideOf = (w: number, d: number, side: number, ox = 0, oz = 0) => { const half = (side % 2 ? w : d) / 2, c = Math.cos(side * Math.PI / 2), s = Math.sin(side * Math.PI / 2); return (x: number, y: number, out = 0): V3 => { const z = half + out; return [ox + x * c + z * s, y, oz - x * s + z * c]; }; };
const sideLen = (w: number, d: number, side: number) => (side % 2 ? d : w);

/** The turn that stands something upright on a slope: its y axis goes along `n`. */
export const upright = (n: V3): V3 => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n).normalize())); return [e.x, e.y, e.z]; };
/** Set a finished sub-model into a Kit, keeping its colours. */
export function paste(k: Kit, sub: Kit, o: Place = {}, paint: (hex: string) => string = c => c) { if (!sub.empty) stamp(k, sub.build(), o, paint); }
/** The same for any coloured geometry. */
export function stamp(k: Kit, g: THREE.BufferGeometry, o: Place = {}, paint: (hex: string, up: number, i: number) => string = c => c) {
  const p = g.attributes.position, c = g.attributes.color, by = new Map<string, number[]>(), col = new THREE.Color(), A = p.array as Float32Array;
  for (let i = 0; i < p.count; i += 3) {
    const o3 = i * 3, ux = A[o3 + 3] - A[o3], uy = A[o3 + 4] - A[o3 + 1], uz = A[o3 + 5] - A[o3 + 2], vx = A[o3 + 6] - A[o3], vy = A[o3 + 7] - A[o3 + 1], vz = A[o3 + 8] - A[o3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const key = paint('#' + col.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHexString(), ny / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), i / 3); let a = by.get(key); if (!a) by.set(key, a = []);
    for (let j = 0; j < 9; j++) a.push(A[o3 + j]);
  }
  for (const [key, pos] of by) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); k.add(geo, key, o); }
}

/* ------------------------------------------------------------------ wood */
/** Round timber with pale sawn ends. */
export function log(k: Kit, a: V3, b: V3, r: number, color: string = C.log, seg = 7, end: string = C.logEnd) {
  k.tube([a, b], [r, r], color, { seg });
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const s of [1, -1]) { const t = d.clone().multiplyScalar(s); if (t.y < -0.7) continue; e.setFromQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t)); const at = s > 0 ? b : a; decal(k, circle(r * 0.8, 0, 0, seg), end, { p: [at[0] + t.x * 0.003, at[1] + t.y * 0.003, at[2] + t.z * 0.003], r: [e.x, e.y, e.z] }); }
}
export const post = (k: Kit, x: number, z: number, y0: number, y1: number, r = 0.016, color: string = C.steel, seg = 5) => k.add(rod([x, y0, z], [x, y1, z], r, seg), color);
/** Four posts at the corners of a rectangle. */
export const corners = (k: Kit, w: number, d: number, y0: number, y1: number, r = 0.035, color: string = C.log, x = 0, z = 0) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) log(k, [x + a * w / 2, y0, z + b * d / 2], [x + a * w / 2, y1, z + b * d / 2], r, color); };
/** The same colour, deeper. */
export const deeper = (hex: string, k = 0.8) => { const v = parseInt(hex.slice(1), 16); return '#' + [v >> 16, (v >> 8) & 255, v & 255].map(c => Math.round(c * k).toString(16).padStart(2, '0')).join(''); };
/** Fan a small face out from its middle. Whole little forms survive being made plainer for far away; single triangles do not. */
export const fan = (q: V3[]): V3[][] => { const n = q.length, m: V3 = [0, 1, 2].map(j => q.reduce((a, p) => a + p[j], 0) / n) as V3; return q.map((p, i): V3[] => [m, p, q[(i + 1) % n]]); };
/** A block clad in boards, upright unless `flat`. Two triangles a board. */
export function planks(k: Kit, w: number, h: number, d: number, p: V3, tones: readonly string[] = PLANK, o: { flat?: boolean; size?: number; back?: string; sides?: number[] } = {}) {
  k.box(w, h, d, o.back ?? deeper(tones[0], 0.74), { p: [p[0], p[1] + h / 2, p[2]] }); const sets = new Map<string, V3[][]>(), size = o.size ?? 0.095, g = 0.005;
  for (const s of o.sides ?? [0, 1, 2, 3]) {
    const at = sideOf(w, d, s, p[0], p[2]), L = sideLen(w, d, s), n = Math.max(1, Math.round((o.flat ? h : L) / size));
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, c = tint(tones, i + s * 31, n), q: V3[] = o.flat ? [at(-L / 2, p[1] + h * a + g, 0.006), at(L / 2, p[1] + h * a + g, 0.006), at(L / 2, p[1] + h * b, 0.006), at(-L / 2, p[1] + h * b, 0.006)] : [at(-L / 2 + L * a + g, p[1], 0.006), at(-L / 2 + L * b, p[1], 0.006), at(-L / 2 + L * b, p[1] + h, 0.006), at(-L / 2 + L * a + g, p[1] + h, 0.006)]; const l = sets.get(c); if (l) l.push(q); else sets.set(c, [q]); }
  }
  for (const [c, q] of sets) upper(k, q, c);
}
/** Log cabin walls: round logs laid on one another, crossing at the corners. */
export function cabin(k: Kit, w: number, h: number, d: number, p: V3, o: { r?: number; tones?: readonly string[]; over?: number } = {}) {
  const r = o.r ?? 0.05, tones = o.tones ?? LOGS, over = o.over ?? 0.07, n = Math.max(2, Math.round(h / (r * 1.85))), step = h / n;
  k.box(w - r, h, d - r, C.logDark, { p: [p[0], p[1] + h / 2, p[2]] });
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const y = p[1] + (i + 0.5) * step, half = step * 0.5; log(k, [p[0] - w / 2 - over, y - half * 0.4, p[2] + s * d / 2], [p[0] + w / 2 + over, y - half * 0.4, p[2] + s * d / 2], step * 0.56, tones[(i * 2 + (s > 0 ? 0 : 1)) % tones.length], 6); log(k, [p[0] + s * w / 2, y + half * 0.4, p[2] - d / 2 - over], [p[0] + s * w / 2, y + half * 0.4, p[2] + d / 2 + over], step * 0.56, tones[(i * 2 + 1 + (s > 0 ? 0 : 1)) % tones.length], 6); }
}

/* ------------------------------------------------------------------ stone */
// Shared weathered outcrop colours, from a sunlit shelf down into a crevice.
export const ROCK: Tones[] = [
  ['#ADA48F', '#998C77', '#746A5D'],
  ['#A39785', '#8C8171', '#665D52'],
  ['#B6AA95', '#A0937D', '#796D5F'],
];
export const SILT: Tones = ['#977C58', '#826344', '#684C37'];
export const MOSS: Tones = ['#849446', '#65793D', '#46532D'];
export const STONES = ['#C2B7A4', '#A99E8C', '#D1C7B5', '#948A7A', '#B8A98F'];
/** A block faced with fieldstone: every stone its own shape and shade. */
export function fieldstone(k: Kit, w: number, h: number, d: number, p: V3, o: { size?: number; cap?: number; tones?: readonly string[]; sides?: number[]; mortar?: string } = {}) {
  const cap = o.cap ?? 0, H = h - cap * 0.6, size = o.size ?? 0.1, tones = o.tones ?? STONES, sets = new Map<string, V3[][]>(); k.box(w, H, d, o.mortar ?? C.mortar, { p: [p[0], p[1] + H / 2, p[2]] });
  for (const s of o.sides ?? [0, 1, 2, 3]) {
    const at = sideOf(w, d, s, p[0], p[2]), L = sideLen(w, d, s), rows = Math.max(1, Math.round(H / size));
    for (let j = 0; j < rows; j++) { const y0 = p[1] + (j / rows) * H, y1 = p[1] + ((j + 1) / rows) * H; let x = -L / 2, i = 0; while (x < L / 2 - 1e-3) {
      let a = size * (1.05 + pick(i, j, s) * 1.1); if (L / 2 - x - a < size * 0.7) a = L / 2 - x; const m = size * 0.06, u = (n: number) => (pick(i * 3 + n, j, s + 7) - 0.5) * size * 0.22, c = size * 0.24, z = 0.006 + pick(i, j, s + 3) * 0.012, l = x + m, r = x + a - m, b = y0 + m * 0.7, t = y1 - m * 0.7;
      const q: V3[] = [at(l + c + u(0), b, z), at(r - c * 0.7, b, z), at(r, b + c * 0.8 + u(1) * 0.5, z), at(r - c + u(2), t, z), at(l + c * 0.6, t, z), at(l, t - c + u(3) * 0.5, z)], col = tint(tones, i * 3 + j * 7, s); const have = sets.get(col); if (have) have.push(...fan(q)); else sets.set(col, fan(q)); x += a; i++; } }
  }
  for (const [c, q] of sets) upper(k, q, c); if (cap) k.box(w + cap * 1.1, cap, d + cap * 1.1, C.stoneLight, { p: [p[0], p[1] + h - cap / 2, p[2]], top: '#E3DCCD' });
}
export const plinth = (k: Kit, w: number, d: number, h = 0.03, color: string = C.slab, top = '#E8E2D5') => k.box(w, h, d, color, { p: [0, h / 2, 0], top });

/* ------------------------------------------------------------------ roofs */
/** One line round a roof. `round`: 2 is an oval, 5 a soft rectangle, 50 and up a true one. */
function rim(a: number, b: number, round: number, n: number): V2[] {
  if (round >= 50) { const per = 2 * (a + b), out: V2[] = [], ea = Math.max(1, Math.round((n * a) / per / 1) || 1), eb = Math.max(1, Math.round((n * b) / per) || 1), P: [V2, V2, number][] = [[[a, -b], [a, b], eb], [[a, b], [-a, b], ea], [[-a, b], [-a, -b], eb], [[-a, -b], [a, -b], ea]]; for (const [s, e, c] of P) for (let i = 0; i < c * 2; i++) { const t = i / (c * 2); out.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]); } return out; }
  return Array.from({ length: n }, (_, i): V2 => { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t), r = (Math.abs(c / a) ** round + Math.abs(s / b) ** round) ** (-1 / round); return [c * r, s * r]; });
}
export interface Roof { w: number; d: number; y: number; h: number; ridge?: number; x?: number; z?: number; round?: number; courses?: number; n?: number; tones?: readonly string[]; edge?: string; under?: string; jag?: number; lip?: number; curve?: number; top?: number }
/** A hipped or conical roof laid in courses, each lapping over the one below. `ridge` is the length of the ridge along the longer side. `top` stops it short, 0..1, for something to stand on. */
export function roof(k: Kit, o: Roof) {
  const { w, d, y, h } = o, ridge = o.ridge ?? 0, ox = o.x ?? 0, oz = o.z ?? 0, N = o.courses ?? 4, round = o.round ?? 5, n = o.n ?? 40, tones = o.tones ?? THATCH, jag = o.jag ?? 0.02, lip = o.lip ?? 0.03, end = o.top ?? 1, alongX = w >= d, curve = o.curve ?? 1;
  const at = (q: number, out: number): V3[] => { const s = 1 - q, a = (alongX ? ridge / 2 : 0) + (w / 2 - (alongX ? ridge / 2 : 0)) * s + out, b = (alongX ? 0 : ridge / 2) + (d / 2 - (alongX ? 0 : ridge / 2)) * s + out; return rim(Math.max(0.012, a), Math.max(0.012, b), round, n).map(([x, z]): V3 => [ox + x, y + h * q ** curve, oz + z]); };
  const sets = new Map<string, V3[][]>(), put = (c: string, q: V3[]) => { const l = sets.get(c); if (l) l.push(q); else sets.set(c, [q]); }, edge = o.edge ?? '#9A7230', low = at(0, 0);
  for (let i = 0; i < N; i++) {
    const lo = at((i / N) * end, i ? lip * 0.55 : 0).map(([x, yy, z], j): V3 => [x, yy - pick(j, i, 9) * jag - (i ? lip * 0.25 : 0), z]), hi = at(((i + 1) / N) * end, 0), m = lo.length;
    for (let j = 0; j < m; j++) { const q = (j + 1) % m, c = tint(tones, j * 7 + i * 3, i); put(c, [lo[j], hi[j], hi[q], lo[q]]); const under = (v: V3): V3 => [ox + (v[0] - ox) * 0.985, v[1] - lip, oz + (v[2] - oz) * 0.985]; put(edge, [under(lo[j]), lo[j], lo[q], under(lo[q])]); if (!i) low[j] = under(lo[j]); }
  }
  for (const [c, q] of sets) upper(k, q, c); upper(k, [low], o.under ?? '#6B4A28');
  if (end < 1) upper(k, [[...at(end, 0)].reverse()], tones[0]);
  else if (ridge > 0.05 && round < 50) { const a: V3 = alongX ? [ox - ridge / 2 - 0.03, y + h, oz] : [ox, y + h, oz - ridge / 2 - 0.03], b: V3 = alongX ? [ox + ridge / 2 + 0.03, y + h, oz] : [ox, y + h, oz + ridge / 2 + 0.03]; k.add(pipe([a, b], [0.045, 0.045], 7), tones[2] ?? tones[0]); for (let i = 0; i <= 4; i++) { const t = i / 4, p: V3 = [a[0] + (b[0] - a[0]) * t, y + h, a[2] + (b[2] - a[2]) * t]; for (const s of [-1, 1]) k.add(alongX ? rod([p[0] - 0.05 * s, p[1] + 0.085, p[2] - 0.05], [p[0] + 0.05 * s, p[1] - 0.04, p[2] + 0.07], 0.011, 4) : rod([p[0] - 0.05, p[1] + 0.085, p[2] - 0.05 * s], [p[0] + 0.07, p[1] - 0.04, p[2] + 0.05 * s], 0.011, 4), C.logDark); } }
}
/** A gabled roof of shingles with bargeboards. The ridge runs along x, or along z when `turn` is set. */
export function gable(k: Kit, o: { w: number; d: number; y: number; h: number; x?: number; z?: number; turn?: boolean; courses?: number; size?: number; tones?: readonly string[]; edge?: string; board?: string; fill?: readonly string[] | null; wall?: number }) {
  const { w, d, y, h } = o, ox = o.x ?? 0, oz = o.z ?? 0, tones = o.tones ?? SHINGLE.green, N = o.courses ?? 5, half = d / 2, M = (x: number, yy: number, z: number): V3 => (o.turn ? [ox + z, yy, oz - x] : [ox + x, yy, oz + z]), sets = new Map<string, V3[][]>(), put = (c: string, q: V3[]) => { const l = sets.get(c); if (l) l.push(q); else sets.set(c, [q]); };
  const n = Math.max(3, Math.round(w / (o.size ?? 0.13))), T = 0.02, edge = o.edge ?? '#5C4226';
  for (const s of [1, -1]) {
    for (let i = 0; i < N; i++) { const q0 = i / N, q1 = (i + 1) / N, P = (x: number, q: number, up: number) => M(x, y + h * q + up, s * half * (1 - q)); for (let j = -1; j < n; j++) { const off = i % 2 ? 0.5 : 0, a = Math.max(-w / 2, -w / 2 + ((j + off) / n) * w), b = Math.min(w / 2, -w / 2 + ((j + 1 + off) / n) * w); if (b - a < 1e-4) continue; const dr = pick(j, i, s) * 0.008, c = tint(tones, j * 5 + i, i + s); const lo0 = P(a, q0 - 0.03, T + 0.012 - dr), lo1 = P(b, q0 - 0.03, T + 0.012 - dr), hi0 = P(a, q1, T), hi1 = P(b, q1, T); put(c, s > 0 ? [lo0, lo1, hi1, hi0] : [lo1, lo0, hi0, hi1]); const f = (v: V3): V3 => [v[0], v[1] - 0.026, v[2]]; put(edge, s > 0 ? [f(lo0), f(lo1), lo1, lo0] : [f(lo1), f(lo0), lo0, lo1]); } }
    const e0 = M(-w / 2, y - 0.02, s * half), e1 = M(w / 2, y - 0.02, s * half), r0 = M(-w / 2, y + h - 0.02, 0), r1 = M(w / 2, y + h - 0.02, 0); put('#6B4A28', s > 0 ? [r0, r1, e1, e0] : [r1, r0, e0, e1]);
    for (const x of [-1, 1]) { const p = (q: number, u: number): V3 => M(x * (w / 2 + 0.008), y + h * q + u, s * half * (1 - q)), i = (q: number, u: number): V3 => M(x * (w / 2 - 0.03), y + h * q + u, s * half * (1 - q)), board = o.board ?? C.cream, out: V3[] = [p(-0.035, -0.035), p(-0.035, 0.045), p(1, 0.045), p(1, -0.045)]; put(board, s * x > 0 ? out.reverse() : out); const lid: V3[] = [i(-0.035, 0.045), i(1, 0.045), p(1, 0.045), p(-0.035, 0.045)]; put(board, s * x > 0 ? lid.reverse() : lid); }
  }
  for (const [c, q] of sets) upper(k, q, c);
  k.add(pipe([M(-w / 2 - 0.02, y + h + 0.025, 0), M(w / 2 + 0.02, y + h + 0.025, 0)], [0.028, 0.028], 6), o.board ?? C.cream);
  if (o.fill !== null) { const f = o.fill ?? PLANK, W = o.wall ?? w - 0.16, m = Math.max(4, Math.round(d / 0.11)); for (const x of [-1, 1]) { const q: V3[][] = [], q2: V3[][] = []; for (let i = 0; i < m; i++) { const a = -half + (i / m) * d + 0.004, b = -half + ((i + 1) / m) * d, t = (z: number) => y + h * (1 - Math.abs(z) / half) - 0.015, mid = a < 0 && b > 0 ? 0 : null, poly: V3[] = [M(x * W / 2, y - 0.03, a), M(x * W / 2, y - 0.03, b), M(x * W / 2, Math.max(y - 0.03, t(b)), b), ...(mid !== null ? [M(x * W / 2, t(0), 0)] : []), M(x * W / 2, Math.max(y - 0.03, t(a)), a)]; (i % 2 ? q : q2).push(x > 0 ? poly.reverse() : poly); } upper(k, q, f[0]); upper(k, q2, f[1] ?? f[0]); } }
}

/** Colour a round form in wedges: beach-ball canopies, striped counters. */
export function wedges(k: Kit, g: THREE.BufferGeometry, n: number, colors: readonly string[], phase = 0) {
  const p = g.attributes.position.array, sets: V3[][][] = colors.map(() => []);
  for (let i = 0; i < p.length; i += 9) {
    const a = Math.atan2(p[i + 2] + p[i + 5] + p[i + 8], p[i] + p[i + 3] + p[i + 6]) - phase, w = Math.floor((((a / TAU) % 1 + 1) % 1) * n + 1e-6);
    sets[w % colors.length].push([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]]);
  }
  sets.forEach((s, i) => upper(k, s, colors[i]));
}
const scallop = (a: V3, b: V3, drop: number): V3[] => { const at = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - y, a[2] + (b[2] - a[2]) * t]; return [a, at(0, drop * 0.45), at(0.2, drop * 0.88), at(0.5, drop), at(0.8, drop * 0.88), at(1, drop * 0.45), b]; };
/** Striped awning on all four sides of a rectangle, scalloped at the hem. Its top is left open for a roof. */
export function awning(k: Kit, w: number, d: number, y0: number, y1: number, inset: number, nx: number, nz: number, colors: readonly string[] = [C.red, C.white], o: { x?: number; z?: number; scallop?: number } = {}) {
  const sets: [V3[][], V3[][]] = [[], []], drop = o.scallop ?? 0.06;
  for (let side = 0; side < 4; side++) {
    const long = sideLen(w, d, side), n = side % 2 ? nz : nx, at = sideOf(w, d, side, o.x ?? 0, o.z ?? 0);
    for (let i = 0; i < n; i++) { const u0 = i / n - 0.5, u1 = (i + 1) / n - 0.5, a = at(u0 * long, y0), b = at(u1 * long, y0), c = at(u1 * (long - 2 * inset), y1, -inset), e = at(u0 * (long - 2 * inset), y1, -inset); sets[i % 2].push([a, b, c, e], scallop(a, b, drop)); }
  }
  k.sheet(sets[0], colors[0]); k.sheet(sets[1], colors[1]);
}
/** Striped awning over one side: hung at y1 on the wall (z = 0), falling to y0 at z = out. */
export function canopy(k: Kit, w: number, out: number, y0: number, y1: number, n: number, colors: readonly string[] = [C.red, C.white], o: Place = {}, drop = 0.055) {
  const sets: [V3[][], V3[][]] = [[], []], g = new Kit();
  for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * w, b = ((i + 1) / n - 0.5) * w; sets[i % 2].push([[a, y0, out], [b, y0, out], [b, y1, 0], [a, y1, 0]], scallop([a, y0, out], [b, y0, out], drop)); }
  for (const s of [-1, 1]) sets[s < 0 ? 0 : (n - 1) % 2].push([[s * w / 2, y0, out], [s * w / 2, y1, 0], [s * w / 2, y0 - drop * 0.4, 0], [s * w / 2, y0 - drop * 0.45, out]]);
  g.sheet(sets[0], colors[0]); g.sheet(sets[1], colors[1]); paste(k, g, o);
}

/* ------------------------------------------------------------------ openings */
/** A window with a painted frame, a cross of bars, a sill and, if there is room, shutters. Faces +z. */
export function pane(k: Kit, w: number, h: number, o: Place, frame: string = C.cream, x: { shutters?: string; bars?: number; glass?: string; box?: string } = {}) {
  const g = new Kit(), glass = x.glass ?? C.window, n = x.bars ?? 1; g.box(w + 0.05, h + 0.05, 0.02, frame, {}); decal(g, rect(w, h), glass, { p: [0, 0, 0.013] }); decal(g, [[-w * 0.42, -h * 0.5], [-w * 0.12, -h * 0.5], [w * 0.32, h * 0.5], [w * 0.02, h * 0.5]], C.shine, { p: [0, 0, 0.0145] });
  for (let i = 1; i <= n; i++) decal(g, rect(0.016, h, -w / 2 + (i / (n + 1)) * w), frame, { p: [0, 0, 0.018] }); decal(g, rect(w, 0.016), frame, { p: [0, 0, 0.018] }); g.box(w + 0.09, 0.022, 0.045, frame, { p: [0, -h / 2 - 0.025, 0.012] });
  if (x.shutters) for (const s of [-1, 1]) { g.box(w * 0.42, h + 0.03, 0.014, x.shutters, { p: [s * (w / 2 + 0.03 + w * 0.21), 0, 0.008] }); decal(g, rect(w * 0.26, h * 0.34, 0, h * 0.24), C.dark, { p: [s * (w / 2 + 0.03 + w * 0.21), 0, 0.016] }); decal(g, rect(w * 0.26, h * 0.34, 0, -h * 0.24), C.dark, { p: [s * (w / 2 + 0.03 + w * 0.21), 0, 0.016] }); }
  if (x.box) { g.box(w + 0.06, 0.05, 0.07, C.log, { p: [0, -h / 2 - 0.05, 0.045] }); many(g, Array.from({ length: 6 }, (_, i) => { const e = orb(0.024, 5, 3); e.translate(-w / 2 + (i + 0.5) * w / 6, -h / 2 - 0.035, 0.05 + (i % 2) * 0.012); return e; }), x.box); many(g, Array.from({ length: 5 }, (_, i) => { const e = orb(0.026, 5, 2); e.translate(-w / 2 + (i + 1) * w / 6, -h / 2 - 0.045, 0.04); return e; }), C.green); }
  paste(k, g, o);
}
/** A plank door in a frame, standing on y = 0 and facing +z. */
export function door(k: Kit, w: number, h: number, o: Place, color: string = C.green, frame: string = C.cream, x: { arch?: boolean; window?: boolean } = {}) {
  const g = new Kit(), shape = (a: number, t: number): V2[] => (x.arch ? [[-a / 2, 0], [a / 2, 0], [a / 2, t - a * 0.42], [a * 0.42, t - a * 0.2], [a * 0.24, t - a * 0.05], [0, t], [-a * 0.24, t - a * 0.05], [-a * 0.42, t - a * 0.2], [-a / 2, t - a * 0.42]] : [[-a / 2, 0], [a / 2, 0], [a / 2, t], [-a / 2, t]]);
  g.slab(shape(w + 0.07, h + 0.04), 0.03, frame); decal(g, shape(w, h), color, { p: [0, 0, 0.0165] }); for (let i = 1; i < 4; i++) decal(g, rect(0.007, h * (x.arch ? 0.8 : 0.96), -w / 2 + (i / 4) * w, h * (x.arch ? 0.42 : 0.49)), C.dark, { p: [0, 0, 0.0185] });
  if (x.window) { decal(g, circle(w * 0.2, 0, h * 0.7, 10), frame, { p: [0, 0, 0.0195] }); decal(g, circle(w * 0.15, 0, h * 0.7, 10), C.window, { p: [0, 0, 0.0205] }); }
  g.add(orb(0.016, 6, 4), C.gold, { p: [w * 0.34, h * 0.44, 0.026] }); paste(k, g, o);
}
/** An open doorway: dark inside, with a frame round it. */
export function doorway(k: Kit, w: number, h: number, o: Place, frame: string = C.log, dark = '#2A1C12') { const g = new Kit(); decal(g, rect(w, h, 0, h / 2), dark, { p: [0, 0, 0.004] }); for (const s of [-1, 1]) g.box(0.055, h + 0.05, 0.06, frame, { p: [s * (w / 2 + 0.02), (h + 0.05) / 2, 0.012] }); g.box(w + 0.16, 0.065, 0.075, frame, { p: [0, h + 0.03, 0.014] }); paste(k, g, o); }

/* ------------------------------------------------------------------ signs, flags, flowers */
export const globe = (g: Kit, x: number, y: number, z: number, r = 0.05, color: string = OPAL, seg = 7, rings = 4) => g.add(orb(r, seg, rings), color, { p: [x, y - r, z] });
/** Free-standing board with the same picture on both faces. Shapes are polygons in a unit square, y up, centred. */
export function board(k: Kit, w: number, h: number, bg: string, shapes: { pts: V2[]; color: string }[], o: Place = {}, t = 0.03, scale = 1, frame?: string) {
  const g = new Kit(); if (frame) { g.box(w + 0.05, h + 0.05, t * 0.7, frame, {}); } g.box(w, h, t, bg, {});
  shapes.forEach((s, i) => { const pts = s.pts.map(([x, y]): V2 => [x * w * scale, y * h * scale]), z = t / 2 + 0.003 + i * 0.0006; decal(g, pts, s.color, { p: [0, 0, z] }); decal(g, pts, s.color, { p: [0, 0, -z], r: [0, Math.PI, 0] }); });
  paste(k, g, o);
}
/** A flag that has caught the wind. It flies toward +x before turning. */
export function flag(k: Kit, x: number, y: number, z: number, len: number, high: number, colors: readonly string[] = [C.red], turn = 0, tail = false) {
  const n = 4, c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number): V3 => { const w = Math.sin(u * 4.6 + 0.4) * 0.11 * len * u, a = u * len; return [x + a * c + w * s, y - v * high - u * high * 0.12, z - a * s + w * c]; }, sets: V3[][][] = colors.map(() => []);
  for (let i = 0; i < n; i++) for (let j = 0; j < colors.length; j++) { const u0 = i / n, u1 = (i + 1) / n, sq = (u: number, v: number) => (tail ? 0.5 + (v - 0.5) * (1 - u) : v), v0 = j / colors.length, v1 = (j + 1) / colors.length; sets[j].push([at(u0, sq(u0, v1)), at(u1, sq(u1, v1)), at(u1, sq(u1, v0)), at(u0, sq(u0, v0))]); }
  sets.forEach((q, i) => k.sheet(q, colors[i]));
}
/** Pole, gilt knob and flag. */
export const flagpole = (k: Kit, x: number, z: number, y0: number, y1: number, colors: readonly string[] = [C.red], len = 0.34, turn = 0, tail = true, r = 0.014) => { k.add(rod([x, y0, z], [x, y1, z], r, 6, r * 0.75), C.cream); k.add(orb(r * 2.2, 7, 4), C.gold, { p: [x, y1 - r, z] }); flag(k, x, y1 - 0.03, z, len, len * 0.62, colors, turn, tail); };
/** Little triangular flags on a line that sags. */
export function bunting(k: Kit, a: V3, b: V3, n: number, colors: readonly string[], sag = 0.08, size = 0.1) {
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t], sets: V3[][][] = colors.map(() => []);
  k.add(pipe(Array.from({ length: 7 }, (_, i) => at(i / 6)), Array(7).fill(0.005), 3), C.cream); for (let i = 0; i < n; i++) { const u = at((i + 0.12) / n), v = at((i + 0.88) / n), m = at((i + 0.5) / n); sets[i % colors.length].push([u, v, [m[0], m[1] - size, m[2]]]); } sets.forEach((q, i) => k.sheet(q, colors[i]));
}
/** An egg: any size on any axis, about its middle. */
export const egg = (k: Kit, p: V3, r: V3 | number, color: string, turn: V3 = [0, 0, 0], seg = 10, rings = 6) => { const g = orb(1, seg, rings); g.translate(0, -1, 0); return k.add(g, color, { p, s: typeof r === 'number' ? [r, r, r] : r, r: turn }); };
/** A leafy bush, clumped, in three greens. */
export function bush(k: Kit, x: number, y: number, z: number, r: number, tones: Tones = FOLIAGE, seed = 1) {
  const n = r > 0.12 ? 4 : 3; for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, q = i ? r * 0.55 : 0; facet(k, lathe([[0, -0.6], [0.8, -0.45], [1, 0], [0.74, 0.55], [0, 0.85]], 8, { wob: 0.12, seed: seed * 7 + i, stagger: true }), tones, { p: [x + Math.cos(a) * q, y + r * (i ? 0.42 : 0.6), z + Math.sin(a) * q], s: i ? r * 0.62 : r * 0.8 }, 0.22); }
}
/** A patch of flowers over leaves, for planters and borders. */
export function blooms(k: Kit, x: number, y: number, z: number, w: number, d: number, n: number, colors: readonly string[], size = 0.024) {
  const heads: THREE.BufferGeometry[][] = colors.map(() => []), leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) { const u = (i * 0.618) % 1 - 0.5, v = (i * 0.3819 + 0.2) % 1 - 0.5, px = x + u * w, pz = z + v * d, h = 0.035 + pick(i, n) * 0.035; const e = lathe([[0, 0], [size, size * 0.5], [size * 0.8, size], [0, size * 0.8]], 6, { rib: 0.25 }); e.translate(px, y + h, pz); heads[i % colors.length].push(e); if (i % 2) { const l = orb(size * 1.25, 5, 2); l.translate(px + 0.015, y - size * 0.2, pz - 0.01); leaves.push(l); } }
  many(k, leaves, C.green); heads.forEach((h, i) => many(k, h, colors[i]));
}
/** A wooden tub or a stone trough full of flowers. */
export function planter(k: Kit, x: number, z: number, w: number, d: number, colors: readonly string[], o: { h?: number; stone?: boolean; y?: number } = {}) {
  const h = o.h ?? 0.13, y = o.y ?? 0.03; if (o.stone) fieldstone(k, w, h, d, [x, y, z], { size: 0.07 }); else planks(k, w, h, d, [x, y, z], WALNUT, { size: 0.06 }); k.box(w + 0.02, 0.02, d + 0.02, o.stone ? C.stoneLight : C.logLight, { p: [x, y + h, z] }); k.box(w - 0.03, 0.012, d - 0.03, '#5B3F28', { p: [x, y + h + 0.008, z] }); blooms(k, x, y + h + 0.01, z, w * 0.82, d * 0.7, Math.max(6, Math.round(w * d * 340)), colors);
}
/** The letters of the big sign, cut from thick board. Only the ones a zoo needs. */
export function letter(k: Kit, c: 'Z' | 'O' | 'i', h: number, depth: number, color: string, o: Place = {}, fat = 0) {
  const s = new THREE.Shape(), f = fat, P = (pts: V2[]) => { s.setFromPoints(pts.map(([x, y]) => new THREE.Vector2(x * h, y * h))); };
  if (c === 'Z') P([[-0.36 - f, 0.5 + f], [0.36 + f, 0.5 + f], [0.36 + f, 0.25 - f * 0.4], [0.06 + f * 1.2, -0.24 + f], [0.36 + f, -0.24 + f], [0.36 + f, -0.5 - f], [-0.38 - f, -0.5 - f], [-0.38 - f, -0.26 + f * 0.4], [-0.08 - f * 1.2, 0.24 - f], [-0.36 - f, 0.24 - f]]);
  else { const n = 20; P(Array.from({ length: n }, (_, i): V2 => { const a = (i / n) * TAU; return [Math.cos(a) * (0.47 + f), Math.sin(a) * (0.51 + f)]; })); const hole = new THREE.Path(); hole.setFromPoints(Array.from({ length: n }, (_, i) => { const a = -(i / n) * TAU; return new THREE.Vector2(Math.cos(a) * (0.2 - f) * h, Math.sin(a) * (0.235 - f) * h); })); if (f < 0.19) s.holes.push(hole); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); k.add(g, color, o);
}

/* ------------------------------------------------------------------ odds and ends */
/** Wooden cart wheel standing in the x/y plane. */
export function wheel(k: Kit, x: number, y: number, z: number, r: number, rim: string, spoke: string, n = 12) {
  const g = new Kit(), pts = Array.from({ length: n + 1 }, (_, i): V3 => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, 0]);
  g.add(pipe(pts, pts.map(() => r * 0.13), 5), rim); many(g, [0, 1, 2, 3].map(i => rod([Math.cos(i * 0.785) * r * 0.92, Math.sin(i * 0.785) * r * 0.92, 0], [-Math.cos(i * 0.785) * r * 0.92, -Math.sin(i * 0.785) * r * 0.92, 0], r * 0.07, 4)), spoke);
  egg(g, [0, 0, 0], r * 0.2, rim, [0, 0, 0], 7, 4); paste(k, g, { p: [x, y, z] });
}
/** Round table with stools, and a striped parasol if asked. `seat` is how high the stools are. */
export function table(k: Kit, x: number, z: number, parasol?: readonly string[], seat = 0.17) {
  k.add(lathe([[0.07, 0], [0.018, 0.03], [0.018, 0.25]], 8), C.log, { p: [x, 0.03, z] }); k.add(disc(0.14, 0.022, 14), C.logLight, { p: [x, 0.275, z] });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; k.add(lathe([[0.04, 0], [0.036, seat - 0.03], [0.052, seat - 0.028], [0.052, seat], [0, seat]], 8), C.log, { p: [x + Math.cos(a) * 0.23, 0.03, z + Math.sin(a) * 0.23], top: parasol?.[0] ?? C.red }); }
  if (!parasol) return; post(k, x, z, 0.28, 0.88, 0.011, C.cream, 5);
  const g = new Kit(); wedges(g, lathe([[0.34, 0], [0.335, 0.012], [0.2, 0.1], [0, 0.17]], 16), 8, parasol); g.add(lathe([[0, -0.004], [0.33, 0]], 16), parasol[0]); egg(g, [0, 0.18, 0], 0.02, C.gold, [0, 0, 0], 6, 4); paste(k, g, { p: [x, 0.76, z] });
}
export const lit = (g: Kit, w: number, h: number, o: Place, color = WARM) => decal(g, rect(w, h), color, o);
export const CROSS: V2[] = [[-0.13, -0.4], [0.13, -0.4], [0.13, -0.13], [0.4, -0.13], [0.4, 0.13], [0.13, 0.13], [0.13, 0.4], [-0.13, 0.4], [-0.13, 0.13], [-0.4, 0.13], [-0.4, -0.13], [-0.13, -0.13]];
export const DROP: V2[] = [[0, 0.45], [0.2, 0.08], [0.27, -0.13], [0.19, -0.33], [0, -0.42], [-0.19, -0.33], [-0.27, -0.13], [-0.2, 0.08]];
export const PAW = (c: string) => [{ pts: [[-0.2, -0.2], [-0.12, -0.32], [0.12, -0.32], [0.2, -0.2], [0.14, 0], [0.06, 0.08], [-0.06, 0.08], [-0.14, 0]] as V2[], color: c }, ...[[-0.29, 0.06], [-0.11, 0.25], [0.11, 0.25], [0.29, 0.06]].map(([x, y]) => ({ pts: circle(0.09, x, y, 9), color: c }))];
/** The two figures on every restroom door in the world. */
export const FIGURE = (skirt: boolean, c: string) => [{ pts: circle(0.105, 0, 0.33, 10), color: c }, { pts: (skirt ? [[-0.27, -0.16], [0.27, -0.16], [0.1, 0.2], [-0.1, 0.2]] : [[-0.12, -0.16], [0.12, -0.16], [0.2, 0.2], [-0.2, 0.2]]) as V2[], color: c }, { pts: rect(0.085, 0.3, -0.065, -0.29), color: c }, { pts: rect(0.085, 0.3, 0.065, -0.29), color: c }];

