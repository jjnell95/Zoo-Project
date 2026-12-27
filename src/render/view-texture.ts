// Pictures painted by the game itself when it starts: one board of leaves, cut out and laid over trees, bushes and grasses, and
// one stack of grounds. Every one is a heap of small strokes, leaf over leaf and blade over blade, the way the painters of old
// sprite sheets worked. Plain arithmetic on arrays, so it runs without a browser too.
import * as THREE from 'three';
import { seeded } from './models-util.ts';

const TAU = Math.PI * 2;
type Outline = (t: number) => number;
/** Half width along a leaf, 0 at the stalk to 1 at the tip. */
const OVAL: Outline = t => Math.sin(Math.PI * Math.pow(t, 0.8)), LANCE: Outline = t => Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - t * 0.25), BLADE: Outline = t => 1 - t * t * 0.9, NEEDLE: Outline = t => 1 - t * 0.75;

/** The same outline as a list of numbers, for speed. */
const tables = new Map<Outline, Float32Array>(), tableOf = (f: Outline) => { let t = tables.get(f); if (!t) tables.set(f, t = Float32Array.from({ length: 49 }, (_, i) => Math.max(0, f(i / 48)))); return t; };

/** A square to paint on. Red, green and blue are how light a dot is against the plain colour of the thing, where 0.7 changes nothing. */
class Board {
  readonly c: Float32Array;
  constructor(readonly w: number, readonly h: number, tone = 0.6, alpha = 0) { this.c = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { this.c[i * 4] = tone; this.c[i * 4 + 1] = tone; this.c[i * 4 + 2] = tone; this.c[i * 4 + 3] = alpha; } }
  /** Whether strokes that leave on one side come back on the other. */
  round = false; x0 = 0; y0 = 0; x1 = Infinity; y1 = Infinity;
  put(x: number, y: number, r: number, g: number, b: number, a: number, cover = a): void {
    if (this.round) { x = ((x % this.w) + this.w) % this.w; y = ((y % this.h) + this.h) % this.h; } else if (x < this.x0 || y < this.y0 || x >= Math.min(this.w, this.x1) || y >= Math.min(this.h, this.y1)) return;
    const i = (y * this.w + x) * 4, c = this.c; c[i] += (r - c[i]) * a; c[i + 1] += (g - c[i + 1]) * a; c[i + 2] += (b - c[i + 2]) * a; c[i + 3] += (1 - c[i + 3]) * cover;
  }
  /** One leaf from its stalk at (x,y), heading `a`: a light rib, one half in shade, and a soft shadow on what it lies over. `warm` above 0 leans to yellow, below to blue. */
  leaf(x: number, y: number, a: number, len: number, wide: number, tone: number, warm: number, o: { shape?: Outline; rib?: number; fold?: number; shade?: number; tip?: number; cover?: boolean; bend?: number } = {}): void {
    const shape = o.shape ?? OVAL, rib = o.rib ?? 0.12, fold = o.fold ?? 0.105, shade = o.shade ?? 0.4, tip = o.tip ?? 0.17, bend = o.bend ?? 0, ca = Math.cos(a), sa = Math.sin(a), cover = o.cover !== false, reach = len + wide + 3;
    const mx = x + ca * len / 2, my = y + sa * len / 2, hx = Math.abs(ca) * len / 2 + Math.abs(sa) * (wide + Math.abs(bend)) + 3, hy = Math.abs(sa) * len / 2 + Math.abs(ca) * (wide + Math.abs(bend)) + 3; if (reach <= 0) return;
    const table = tableOf(shape), near = wide + Math.abs(bend) + 3;
    for (let j = Math.floor(my - hy); j <= my + hy; j++) for (let i = Math.floor(mx - hx); i <= mx + hx; i++) {
      const dx = i + 0.5 - x, dy = j + 0.5 - y, across = -dx * sa + dy * ca; if (across > near || across < -near) continue; const t = (dx * ca + dy * sa) / len; if (t < -0.04 || t > 1.04) continue;
      const s = across - bend * t * t, k = Math.min(1, Math.max(0, t)), d = Math.abs(s) - table[(k * 48 + 0.5) | 0] * wide, in1 = Math.min(1, Math.max(0, 0.5 - d)) * Math.min(1, Math.max(0, (1.04 - t) * len * 0.7)) * Math.min(1, Math.max(0, (t + 0.04) * len * 0.7));
      if (in1 <= 0) { if (shade && d < 2.2) { const p = this.round ? this.at(i, j) : i >= 0 && j >= 0 && i < this.w && j < this.h ? (j * this.w + i) * 4 : -1; if (p >= 0 && (this.round || (i >= this.x0 && i < this.x1 && j >= this.y0 && j < this.y1))) { const f = 1 - shade * (1 - d / 2.2) * 0.8, c = this.c; c[p] *= f; c[p + 1] *= f; c[p + 2] *= f; } } continue; }
      const v = tone + (s > 0 ? fold : -fold) + tip * (k - 0.4) + (Math.abs(s) < 0.55 ? rib : 0) - Math.max(0, d + 1.4) * 0.05; this.put(i, j, v * (1 + 0.16 * warm), v * (1 + 0.02 * warm), v * (1 - 0.22 * warm), in1, cover ? in1 : 0);
    }
  }
  private at(i: number, j: number): number { return ((((j % this.h) + this.h) % this.h) * this.w + (((i % this.w) + this.w) % this.w)) * 4; }
  /** A round thing lit from the upper left: pebbles, berries, drops. */
  stone(x: number, y: number, r: number, squash: number, turn: number, tone: number, warm: number, o: { shade?: number; cover?: boolean; flat?: number } = {}): void {
    const ca = Math.cos(turn), sa = Math.sin(turn), R = r + 3, shade = o.shade ?? 0.35, flat = o.flat ?? 0.5;
    for (let j = Math.floor(y - R); j <= y + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) {
      const dx = i + 0.5 - x, dy = j + 0.5 - y, u = dx * ca + dy * sa, v = (-dx * sa + dy * ca) / squash, q = Math.sqrt(u * u + v * v), d = q - r, in1 = Math.min(1, Math.max(0, 0.5 - d));
      if (in1 <= 0) { if (shade && d < 2.5 && dx - dy > -r * 0.4) { const p = this.round ? this.at(i, j) : -1; if (p >= 0) { const f = 1 - shade * (1 - d / 2.5); this.c[p] *= f; this.c[p + 1] *= f; this.c[p + 2] *= f; } } continue; }
      const lit = (-dx + dy) / (r * 1.42), w = tone + 0.13 * lit * flat * 2 - 0.05 * (q / r); this.put(i, j, w * (1 + 0.14 * warm), w, w * (1 - 0.18 * warm), in1, o.cover === false ? 0 : in1);
    }
  }
  bytes(): Uint8Array<ArrayBuffer> { const o = new Uint8Array(this.c.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(this.c[i] * 255))); return o; }
}

/* ------------------------------------------------------------------ leaves */
/** What is on the board. `solid` is plain and full: anything that is no leaf looks there. */
export const LEAF = { solid: 0, broad: 1, small: 2, winter: 3, spray: 4, palm: 5, banana: 6, fern: 7, bamboo: 8, grass: 9, split: 10, bloom: 11, plume: 12, strand: 13, hedge: 14, puff: 15,
  oak: 16, maple: 17, compound: 18, silver: 19, fan: 20, fig: 21, poplar: 22, thorn: 23,
  pine: 24, cedar: 25, tuft: 26, willow: 27, rosette: 28, spire: 29, ribbon: 30, bladder: 31,
  net: 32, petal: 33, umbels: 34, tentacle: 35,
} as const;
export type LeafId = keyof typeof LEAF;
const CELL = 128, GRID = 6;
export const LEAF_GRID = GRID, LEAF_PIXELS = CELL * GRID;
/** Corner and size of a picture on the board, a little inside its square so that neighbors never show. */
export const leafCell = (id: LeafId): [u: number, v: number, size: number] => { const n = LEAF[id], pad = 1.5 / (CELL * GRID); return [(n % GRID) / GRID + pad, Math.floor(n / GRID) / GRID + pad, 1 / GRID - pad * 2]; };

function paintLeaves(): Board {
  const b = new Board(CELL * GRID, CELL * GRID, 0.52), C = CELL, M = C / 2;
  const on = (id: LeafId, seed: number, f: (r: () => number, X: number, Y: number) => void) => { const n = LEAF[id], X = (n % GRID) * C, Y = Math.floor(n / GRID) * C; b.x0 = X + 2; b.y0 = Y + 2; b.x1 = X + C - 2; b.y1 = Y + C - 2; f(seeded(seed), X, Y); };
  { const X = 0, Y = 0; for (let j = Y; j < Y + C; j++) for (let i = X; i < X + C; i++) { const p = (j * b.w + i) * 4; b.c[p] = b.c[p + 1] = b.c[p + 2] = 0.7; b.c[p + 3] = 1; } }
  /** Leaves pointing out from the middle in rings, the outer ones first, so that they overlap like tiles on a roof. */
  const bunch = (r: () => number, X: number, Y: number, n: number, len: number, wide: number, shape: Outline, spread = 0.7, R = M - 4) => {
    for (let i = 0; i < n; i++) { const k = 1 - i / n, q = Math.sqrt(k) * (R - len * 0.72), a = i * 2.4 + r() * 0.8, l = len * (0.8 + r() * 0.35), h = a + (r() - 0.5) * 2 * spread; b.leaf(X + M + Math.cos(a) * q - Math.cos(h) * l * 0.25, Y + M + Math.sin(a) * q - Math.sin(h) * l * 0.25, h, l, wide * (0.85 + r() * 0.3), 0.42 + 0.34 * (1 - k) + r() * 0.24, (r() - 0.35) * 1.3, { shape, bend: (r() - 0.5) * len * .32 }); }
  };
  on('broad', 3, (r, X, Y) => bunch(r, X, Y, 64, 25, 7.8, OVAL)); on('small', 5, (r, X, Y) => bunch(r, X, Y, 146, 14, 4.2, OVAL, 1.1));
  // The finest winter twigs are too thin for solid geometry.
  on('winter',7,(r,X,Y) => {
    const fork = (x: number,y: number,a: number,len: number,depth: number) => {
      const t = .36 + .31*r();
      b.leaf(x,y,a,len,.87+depth*.38,.53+r()*.19,.42,{shape:NEEDLE,fold:.03,rib:0,shade:.12});
      if (!depth) return;
      const c = Math.cos(a)*len, s = Math.sin(a)*len;
      fork(x+c*.95,y+s*.95,a+r()*.57-.285,len*.67,depth-1);
      for (const d of [-1,1]) {
        const along = t + d*.14;
        fork(x+c*along,y+s*along,a+d*(.35+r()*.61),len*(.51+r()*.27),depth-1);
      }
    };
    for (let i = 0; i < 3; i++) fork(X+M,Y+1,Math.PI/2+(i-1)*.43,42+r()*7,4);
  });
  // A twig of needles growing up the square, thinner to the tip.
  on('spray', 9, (r, X, Y) => { for (let s = 0; s < 2; s++) for (let i = 0; i < 44; i++) { const t = i / 44, y = Y + 4 + t * 104, l = (s ? 40 : 52) * (1 - t * 0.66) * (0.8 + r() * 0.3); for (const d of [-1, 1]) b.leaf(X + M + (r() - 0.5) * 5, y, Math.PI / 2 - d * (0.95 - t * 0.45 + (r() - 0.5) * 0.2), l, 2.3, 0.44 + s * 0.16 + t * 0.12 + r() * 0.14, (r() - 0.4) * 0.6, { shape: NEEDLE, rib: 0, fold: 0.05, shade: 0.2 }); } b.leaf(X + M, Y + 2, Math.PI / 2, 120, 2, 0.5, 0.8, { shape: NEEDLE }); });
  on('palm', 11, (r, X, Y) => { for (let i = 0; i < 24; i++) { const t = i / 24, y = Y + 4 + t * 108, l = 62 * Math.sin(Math.PI * Math.min(1, 0.24 + t * 0.7)) + 4; for (const d of [-1, 1]) b.leaf(X + M, y, Math.PI / 2 - d * (1.08 - t * 0.6 + (r() - 0.5) * 0.1), l, 2.7, 0.54 + 0.14 * t + r() * 0.16 + (d > 0 ? 0.05 : 0), (r() - 0.3) * 0.7, { shape: LANCE, shade: 0.3, bend: -d * 4 }); } b.leaf(X + M, Y, Math.PI / 2, 124, 2.2, 0.86, 0.6, { shape: NEEDLE }); });
  on('banana', 13, (r, X, Y) => { const tears = Array.from({ length: 11 }, () => [r(), r() < 0.5 ? -1 : 1, 0.012 + r() * 0.02, 0.25 + r() * 0.4]); for (let j = 2; j < C - 2; j++) for (let i = 2; i < C - 2; i++) {
    const t = (j - 2) / (C - 4), s = (i + 0.5 - M) / (M - 5), w = Math.min(1, 0.45 + t * 4) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.35) / 0.65, 2.4))), e = Math.abs(s), vein = t - e * 0.16; let a = Math.min(1, Math.max(0, (w - e) * (M - 5) + 0.5)); for (const [at, side, wide, deep] of tears) if (side * s > 0 && e > deep) a *= Math.min(1, Math.max(0, (Math.abs(vein - at) - wide * (e - deep) * 1.6) * 90));
    if (a <= 0) continue; const v = 0.63 + 0.07 * Math.sin(vein * 150) + (s > 0 ? 0.07 : -0.03) - e * 0.07 + (e < 0.045 ? 0.26 : 0); b.put(X + i, Y + j, v * 1.03, v, v * 0.9, a); } });
  on('fern', 15, (r, X, Y) => { for (let i = 0; i < 17; i++) { const t = i / 17, y = Y + 3 + t * 114, l = 56 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.78)), 0.8) + 3; for (const d of [-1, 1]) b.leaf(X + M, y, Math.PI / 2 - d * (1.22 - t * 0.4), l, 2.95, 0.52 + r() * 0.2 + t * 0.1, (r() - 0.3) * 0.6, { shape: LANCE, shade: 0.26 }); } b.leaf(X + M, Y, Math.PI / 2, 122, 1.7, 0.5, 0.9, { shape: NEEDLE }); });
  // Long narrow leaves hanging from the top of the square.
  on('bamboo', 17, (r, X, Y) => { for (let i = 0; i < 24; i++) { const k = i / 24, a = -Math.PI / 2 + (r() - 0.5) * 2.5, q = r() * 20; b.leaf(X + M + (r() - 0.5) * 38, Y + C - 14 - q, a, 48 + r() * 36, 4.7, 0.48 + k * 0.26 + r() * 0.14, (r() - 0.3) * 0.8, { shape: LANCE, bend: (r() - 0.5) * 12 }); } });
  const tuft = (r: () => number, X: number, Y: number, n: number, wide: number, high: number) => { for (let i = 0; i < n; i++) { const k = i / n, x = X + M + (r() - 0.5) * 40, a = Math.PI / 2 - (x - X - M) * 0.016 - (r() - 0.5) * 0.6; b.leaf(x, Y + 1, a, high * (0.62 + r() * 0.4) * (0.75 + 0.25 * Math.sin(a)), wide, 0.4 + k * 0.28 + r() * 0.12, (r() - 0.3) * 0.8, { shape: BLADE, tip: 0.36, rib: 0.03, bend: (r() - 0.5) * 34 }); } };
  on('grass', 19, (r, X, Y) => tuft(r, X, Y, 36, 1.73, 118));
  on('plume', 21, (r, X, Y) => { tuft(r, X, Y, 31, 1.56, 97); for (let i = 0; i < 6; i++) { const x = X + M + (i - 2.5) * 7 + (r() - 0.5) * 16, h = 79 + r() * 33, a = Math.PI / 2 - (i - 2.5) * 0.087 + (r()-.5)*.18, tx = x + Math.cos(a) * h, ty = Y + Math.sin(a) * h; b.leaf(x, Y + 1, a, h, 1.1, 0.74, 0.9, { shape: NEEDLE }); for (let j = 0; j < 16; j++) b.leaf(tx - Math.cos(a) * j * 1.7, ty - Math.sin(a) * j * 1.7, a + (j % 2 ? 0.42 : -0.42), 6.3, 1.28, 0.7 + r() * 0.15, 1, { shape: LANCE, shade: 0.12 }); } });
  on('split', 23, (r, X, Y) => { // a big heart of a leaf, slit to the rib
    for (let j = 2; j < C - 2; j++) for (let i = 2; i < C - 2; i++) { const t = (j - 6) / (C - 12), s = (i + 0.5 - M) / (M - 4), e = Math.abs(s); if (t < 0 || t > 1) continue; const w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.7), vein = t - e * 0.42, slit = Math.abs(((vein * 6.5 + 40) % 1) - 0.5) * 2, cut = e > 0.34 ? Math.min(1, Math.max(0, (slit - 0.59 * (e - 0.14) * 1.43) * 12)) : 1, a = Math.min(1, Math.max(0, (w - e) * (M - 4) + 0.5)) * (t < 0.12 ? 1 : cut); if (a <= 0) continue; const v = 0.62 + (s > 0 ? 0.08 : -0.03) + 0.15 * Math.pow(slit, 4) - e * 0.12 + (e < 0.052 ? 0.31 : 0); b.put(X + i, Y + j, v, v, v * 0.92, a); } void r; });
  on('bloom', 25, (r, X, Y) => { for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt(1 - i / 34) * 48; b.leaf(X + M + Math.cos(a) * q * 0.7, Y + M + Math.sin(a) * q * 0.7, a, 17, 5, 0.34 + r() * 0.12, -0.4, { shape: OVAL }); } for (let i = 0; i < 26; i++) { const k = 1 - i / 26, a = i * 2.4 + 1, q = Math.sqrt(k) * 46, x = X + M + Math.cos(a) * q, y = Y + M + Math.sin(a) * q, h = r() * TAU, t = 0.86 + r() * 0.12; for (let p = 0; p < 5; p++) b.leaf(x, y, h + (p / 5) * TAU, 11.5, 4.6, t, 0, { shape: OVAL, rib: -0.03, fold: 0.02, shade: 0.16 }); b.stone(x, y, 2.6, 1, 0, 0.82, 2.4, { shade: 0 }); } });
  on('strand', 27, (r, X, Y) => { for (let s = 0; s < 5; s++) { const x = X + 16 + s * 24 + (r() - 0.5) * 6, top = 122 - r() * 30; b.leaf(x, Y + 2, Math.PI / 2, top, 1, 0.55, 0.6, { shape: NEEDLE }); for (let i = 0; i < 26; i++) { const t = i / 26, d = i % 2 ? 1 : -1; b.leaf(x, Y + 4 + t * (top - 12), Math.PI / 2 - d * (0.5 + r() * 0.3), 18, 2.9, 0.5 + r() * 0.26, (r() - 0.2) * 0.8, { shape: LANCE, shade: 0.2 }); } } });
  on('hedge', 29, (r, X, Y) => { for (let j = Y; j < Y + C; j++) for (let i = X; i < X + C; i++) { const p = (j * b.w + i) * 4; b.c[p] = b.c[p + 1] = b.c[p + 2] = 0.42; b.c[p + 3] = 1; } b.x0 = X; b.y0 = Y; b.x1 = X + C; b.y1 = Y + C; for (let i = 0; i < 520; i++) b.leaf(X + r() * C, Y + r() * C, r() * TAU, 11 + r() * 5, 3.8, 0.42 + (i / 520) * 0.3 + r() * 0.14, (r() - 0.35) * 0.8); });
  on('puff', 31, (r, X, Y) => { for (let i = 0; i < 210; i++) { const k = 1 - i / 210, a = r() * TAU, q = Math.sqrt(k) * 30 * r(); b.leaf(X + M + Math.cos(a) * q, Y + M + Math.sin(a) * q, a + (r() - 0.5) * 0.5, 22 + r() * 10, 1.9, 0.44 + 0.3 * (1 - k) + r() * 0.12, (r() - 0.4) * 0.6, { shape: NEEDLE, rib: 0, shade: 0.24 }); } });
  // Paint sprays around branching stems. Light and the age of the leaves
  // change together from the fork to the growing tip of each shoot.
  const oak: Outline = t => Math.sin(Math.PI * t ** 1.32) ** .6 * (.8 + .2 * Math.cos(t * 31 - 1.4));
  const toothed: Outline = t => OVAL(t) * (.86 + .14 * Math.cos(t * 39));
  const heart: Outline = t => Math.sin(Math.PI * t ** .53) ** .75;
  const fan: Outline = t => (.13 + t) * (1 - Math.max(0, t - .87) * 4);
  const sprigs = (id: LeafId, seed: number, shape: Outline, arms: number, pairs: number, size: number, wide: number) => {
    on(id, seed, (r, X, Y) => {
      const compound = id === 'compound' || id === 'thorn', maple = id === 'maple';
      for (let j = 0; j < arms; j++) {
        const q = j / arms, h = 2.4 * j + r() * .39, a = h + (r() - .5) * .8;
        const d = j < arms * .69 ? 9 + 7 * r() : r() * 7;
        const l = (j < arms * .69 ? (52 - d) : 24) * (.79 + r() * .24);
        const x = X + M + d * Math.cos(h), y = Y + M + d * Math.sin(h);
        const c = Math.cos(a), s = Math.sin(a), bend = 11 * (r() - .5);
        b.leaf(x, y, a, l, 1.14, .32 + q * .22, 1.84, { shape: NEEDLE, fold: .03, rib: 0, bend, shade: .2 });
        for (let i = 0; i <= pairs * 2; i++) {
          const last = i === pairs * 2, side = last ? 0 : i % 2 ? -1 : 1;
          const t = .08 + i / (2 * pairs) * .91, dl = bend * t * t;
          const ax = x + c * t * l - s * dl, ay = y + s * t * l + c * dl;
          const spread = compound ? 1.17 - t * .34 + .12 * r() : .83 + .37 * r() - t * .24;
          const angle = a + .037 * bend * t + side * spread;
          const light = .3 + .26 * q + .18 * t + r() * .26, tint = r() * 1.45 - .6 + t * .36;
          const len = size * (.65 + .48 * r()) * (last ? .78 : 1), width = wide * (.63 + r() * .54);
          const turn = (r() - .5) * len * .49;
          if (maple) for (const off of [-1.13, 1.13, -.64, .64]) {
            b.leaf(ax, ay, angle + off, len * (1.08 - .36 * Math.abs(off)), width * .85, light * .98, tint,
              { shape: toothed, rib: .09, shade: .16, bend: turn * .3 });
          }
          b.leaf(ax, ay, angle, len, width, light, tint, { shape, shade: maple ? .21 : .34, tip: .24, rib: .115, fold: .117, bend: turn });
        }
      }
    });
  };
  sprigs('oak', 41, oak, 14, 5, 17, 5.1);
  sprigs('maple', 43, toothed, 11, 3, 12.6, 3.8);
  sprigs('compound', 45, OVAL, 20, 8, 9.7, 3.2);
  sprigs('silver', 47, LANCE, 11, 6, 21, 3.2);
  sprigs('fan', 49, fan, 14, 4, 14, 7);
  sprigs('fig', 51, heart, 13, 4, 16, 6.4);
  sprigs('poplar', 53, heart, 16, 6, 11, 4.2);
  sprigs('thorn', 55, OVAL, 18, 8, 9.4, 2.6);

  // Conifers branch again along each bough, and carry needles in
  // whorls (larches) or in rows on opposite sides of the stem.
  for (const [j, id] of (['pine','cedar','tuft'] as const).entries()) on(id, 56 + j, (r, X, Y) => {
    const x = X + M, y = Y + 1, n = j === 1 ? 24 : 18;
    b.leaf(x, y, Math.PI / 2, 121, 2.7, .46, 1.8, { shape: NEEDLE, rib: 0 });
    for (let i = 0; i < n; i++) {
      const t = i / n, side = i % 2 ? 1 : -1, a = Math.PI * .5 + (1.03 + r() * .25 - t * .3) * side;
      const l = Math.min(58 - t * 32, (123 - t * 105) * 1.22) * (.78 + .2 * r());
      const x0 = x - side, y0 = y + t * 105 + r() * 7, c = Math.cos(a), s = Math.sin(a);
      b.leaf(x0, y0, a, l, 1.6, .41 + .18 * t, 1.3, { shape: NEEDLE });
      for (let u = 0; u < l; u += j === 2 ? 8 : 2.5) {
        const v = u / l, f = .34 + t * .11 + v * .24;
        const rays = j === 2 ? 15 : 4;
        for (let w = 0; w < rays; w++) {
          const angle = j === 2 ? a + w / rays * TAU : a + (w % 2 ? 1 : -1) * (.42 + r() * .76 - v * .23);
          b.leaf(x0 + c * u, y0 + s * u, angle, (j === 1 ? 9 : 12.9) * (.54 + r() * .64), j === 1 ? 1.95 : 1.12,
            f + r() * .25, r() - .36, { shape: NEEDLE, rib: 0, fold: .04, shade: .17, bend: r() * 3 - 1.5 });
        }
      }
    }
  });
  on('willow', 59, (r, X, Y) => {
    for (let i = 0; i < 6; i++) {
      const x = X + 11 + i * 21, max = 79 + r() * 46, bend = (r() - .5) * 18;
      b.leaf(x, Y + 126, -Math.PI * .5, max, 1.04, .46, 1, { shape: NEEDLE, bend });
      for (let q = 0; q < 22; q++) {
        const v = q / 23, d = q % 2 ? -1 : 1;
        b.leaf(x + v * v * bend, Y + 126 - (max - 12) * v, -Math.PI * .5 + d * (.44 + .6 * r()),
          14 + r() * 21, 2.28, .42 + .33 * r() + i % 2 * .09, r(), { shape: LANCE, bend: -d * r() * 10 });
      }
    }
  });

  // Large leaves, traced one vein at a time. A pair of basal lobes
  // curves back around the petiole of an elephant ear.
  on('rosette', 62, (_r,X,Y) => {
    for (let j = 2; j < C-2; j++) for (let i = 2; i < C-2; i++) {
      const x = (i+.5-M)/58, u = Math.abs(x), y = (j-7)/114;
      const f = y - .14 * Math.exp(-u*u*38) + .03 * Math.sin(Math.PI*u);
      if (f < 0 || f > 1) continue;
      const w = Math.sin(Math.PI * f ** .51) ** .81 + .016 * Math.cos(f*39);
      const v = Math.abs(((f-u*(.25+f*.25)+2)*6 % 1)-.5);
      const edge = w-u, a = Math.min(1,edge*64);
      if (a <= 0) continue;
      const rib = Math.min(1,Math.max(0,1.1-u*19)) + .6 * Math.max(0,1-v*15);
      const t = .54 + .12*x + f*.22 + rib*.38 + .054*Math.cos(v*11) - Math.max(0,.06-edge);
      b.put(i+X,j+Y,t*(1+rib*.34),t,t*.88,a);
    }
  });
  on('spire', 63, (r,X,Y) => {
    b.leaf(X+M,Y+2,Math.PI*.5,111,3,.37,.76,{shape:NEEDLE});
    for (let j = 0; j < 115; j++) {
      const t = j/115, a = j*2.4, d = Math.cos(a), z = Math.sin(a), w = .91-.6*t*t;
      const x = X + M + d*28*w, y = Y + 22 + t*89 + 4*z;
      const light = .46 + .26*t + .17*z + .13*r();
      b.leaf(x,y,Math.PI*.55-d*.92,15,8*w,light+.06,.18,{shape:OVAL,tip:.29,fold:.08});
      b.stone(x,y,6.1*w,1,0,light,.4);
    }
  });
  on('ribbon',64,(r,X,Y) => {
    for (let j = 2; j < C-2; j++) {
      const t = (j-2)/124, w = 43*Math.sin(Math.PI*t**1.22)**.49*(.88+.08*Math.cos(t*50)+r()*.08)+3;
      for (let i = 2; i < C-2; i++) {
        const x = (i-M-11*Math.sin(t*12)*t)/w, e = Math.abs(x);
        if (e > 1) continue;
        const v = .56 + .13*t + .13*x + .08*Math.sin(t*33-e*6)*e + .13*Math.max(0,1-e*12)
          + .032*Math.sin(t*199-e*11) + .081*Math.sin(x*10);
        b.put(X+i,Y+j,v*1.06,v,v*(.91+.12*e),Math.min(1,(1-e)*w));
      }
    }
  });
  on('bladder',67,(r,X,Y) => {
    for (let i = 0; i < 18; i++) {
      const y = Y+6+i*5.81, d = i%2 ? 1 : -1, a = Math.PI*.5+d*(.56+r()*.34);
      const n = 32+r()*25-i*.9;
      b.leaf(X+M,y,a,n,8.1,.5+r()*.25,r()*.67,{shape:toothed,bend:d*5,rib:.21,tip:.2});
      for (const u of [.41,.69]) b.stone(X+M+Math.cos(a)*n*u,y+Math.sin(a)*n*u,4,.83,a,.71,1.37);
    }
    b.leaf(X+M,Y+2,Math.PI*.5,119,3,.58,.62,{shape:NEEDLE});
  });
  // Sea fans form a connected web. New branches fork as each layer
  // widens, then rejoin across the current. Short pale ends around
  // the rim leave a different silhouette from the strong inner ribs.
  on('net',70,(r,X,Y)=>{
    type Node=[x:number,y:number,shade:number];
    function branch([x,y,tone]:Node,[u,v,tip]:Node,a:number,end:number){
      const w=Math.max(a,end)+.52,dx=u-x,dy=v-y,ll=dx*dx+dy*dy||1;
      for(let i=Math.floor(Math.min(x,u)-w);i<=Math.max(x,u)+w;i++){
        for(let j=Math.floor(Math.min(y,v)-w);j<=Math.max(y,v)+w;j++){
          const t=Math.max(0,Math.min(1,((i+.5-x)*dx+(j+.5-y)*dy)/ll));
          const h=i+.5-x-t*dx,k=j+.5-y-t*dy,d=Math.hypot(h,k),rad=a+(end-a)*t;
          if(d>=rad+.52)continue;
          const ink=(tone+(tip-tone)*t)*(.93-.119*h+.103*k-.107*d/rad);
          b.put(X+i,Y+j,ink*1.06,ink,ink*.974,Math.min(1,rad+.52-d));
        }
      }
    }
    let previous:Node[]=[[64,2,.36]];
    const layers=22;
    for(let step=1;step<=layers;step++){
      const t=step/layers,spread=Math.sin(t*1.781)**.748;
      const width=spread*(55+Math.sin(step*1.031)*1.21);
      const n=Math.floor(1+spread*24+r()*1.83);
      const next:Node[]=[];
      for(let i=0;i<n;i++){
        const side=i*2/(n-1)-1;
        const x=64+side*width+3.24*Math.sin(6*t+side*2.17)+3.37*(r()-.5);
        const y=4+t*(112-side*side*24+5*Math.sin(5*side+3*t)+2.647*Math.sin(11*side))+
          (r()-.5)*(3.38+1.64*t);
        const q:Node=[x,y,.436+.228*t+.223*r()];
        const near=Math.round(i*(previous.length-1)/(n-1)),p=previous[near];
        const thick=.69+r()*.31+(1-t)**4*.51;
        branch(p,q,thick,thick*.825);
        if(i&&step>1&&r()>.168){
          const mid=next[i-1],f=r()*.816;
          const pt:Node=[x+(p[0]-x)*f,y+(p[1]-y)*f,q[2]];
          branch(mid,pt,.69+r()*.23,.54);
        }
        if(near>0&&step>2&&r()<.236){
          branch(previous[near-1],q,.612,.791);
        }
        if(step===layers||step>3&&(i===0||i===n-1)){
          const reach=2.46+r()*4.21;
          branch(q,[x+side*reach*.66+(r()-.5)*3,y+reach*(1.14-.65*Math.abs(side)),.986],.915,.578);
        }else if(r()<.26)b.stone(X+x,Y+y,1.08,.926,r()*TAU,.892,.66);
        next.push(q);
      }
      previous=next;
    }
  });
  const petal: Outline = t => Math.sin(Math.PI * t**1.44)**.53;
  on('petal',73,(r,X,Y) => {
    for (let i = 0; i < 12; i++) {
      const a = i*2.4+r()*.19;
      b.leaf(X+M,Y+M,a,58-1.73*i,21-r()*3,.58+i*.014,.04,
        {shape:petal,tip:.56,rib:.03,fold:.104,shade:.52,bend:5*(r()-.5)});
    }
    for (let j = 0; j < 23; j++) {
      const a = j*2.4, d = 10*r();
      b.stone(X+M+Math.cos(a)*d,Y+M+Math.sin(a)*d,3+r(),.88,a,.82,2.55);
    }
  });
  on('umbels',74,(r,X,Y) => {
    for (let i = 0; i < 39; i++) {
      const a = i*2.4, d = Math.sqrt(1-i/39)*47;
      const x = X+M+Math.cos(a)*d, y = Y+M+Math.sin(a)*d;
      b.stone(x,y,11.5+r()*3,.96,a,.46+i/102,.1,{flat:1.34});
      b.stone(x-4,y+4,2.8,.79,a,1.11,.22);
    }
  });
  on('tentacle',77,(r,X,Y) => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, d = (1 - i/46)*38 + 14, c = Math.cos(a), s = Math.sin(a);
      const x = X+M, y = Y+M, bend = r()*21-10;
      b.leaf(x,y,a,d,2.9,.55+r()*.16,.24,{shape:BLADE,bend,tip:.42});
      b.stone(x+c*d-s*bend,y+s*d+c*bend,3.29,1,a,.92,.5);
    }
    b.stone(X+M,Y+M,9,.87,.17,.71,.15,{flat:1});
    b.stone(X+M,Y+M,4.1,.68,.17,.23,0,{flat:.4});
  });

  return b;
}
let board: THREE.DataTexture | null = null;
/** The board of leaves, painted once and kept for the session. */
export function leafBoard(): THREE.DataTexture {
  if (board) return board; const b = paintLeaves(), t = board = new THREE.DataTexture(b.bytes(), b.w, b.h, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* ------------------------------------------------------------------ grounds */
/** Layers of the stack. Red: how light, 0.5 is plain. Green: which of the ground's two colours. Blue: how high it stands, which decides what shows where two grounds meet. Alpha: something else lying there (soil, a pebble, a flower). */
export const SOIL = { turf: 0, meadow: 1, litter: 2, needles: 3, sand: 4, rock: 5, mud: 6, snow: 7, reef: 8, fall: 9, bamboo: 10, crust: 11, shingle: 12 } as const;
const SIDE = 256;          // a power of two: strokes wrap round with a mask
/** Tiles of land one picture covers. */
export const SOIL_SPAN = 2.2;
/** On this board red, green and blue are tone, hue and height, so strokes carry all three. */
class Earth {
  readonly d = new Float32Array(SIDE * SIDE * 4);
  constructor(tone: number, hue: number, high: number) { for (let i = 0; i < SIDE * SIDE; i++) { this.d[i * 4] = tone; this.d[i * 4 + 1] = hue; this.d[i * 4 + 2] = high; } }
  at(x: number, y: number): number { return ((y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))) * 4; }
  mix(p: number, tone: number, hue: number, high: number, other: number, a: number): void { const d = this.d; d[p] += (tone - d[p]) * a; d[p + 1] += (hue - d[p + 1]) * a; d[p + 2] += (high - d[p + 2]) * a; d[p + 3] += (other - d[p + 3]) * a; }
  /** Soft rolling noise that repeats at the edges, added to what is there. */
  roll(cells: number, seed: number, tone: number, hue: number, high: number): void {
    const r = seeded(seed), g = Float32Array.from({ length: cells * cells }, () => r() * 2 - 1), k = cells / SIDE;
    for (let y = 0; y < SIDE; y++) { const v = y * k, j = Math.floor(v), f = v - j, fy = f * f * (3 - 2 * f), j1 = (j + 1) % cells; for (let x = 0; x < SIDE; x++) { const u = x * k, i = Math.floor(u), e = u - i, fx = e * e * (3 - 2 * e), i1 = (i + 1) % cells, n = (g[j * cells + i] * (1 - fx) + g[j * cells + i1] * fx) * (1 - fy) + (g[j1 * cells + i] * (1 - fx) + g[j1 * cells + i1] * fx) * fy, p = (y * SIDE + x) * 4; this.d[p] += n * tone; this.d[p + 1] += n * hue; this.d[p + 2] += n * high; } }
  }
  /** A blade or a leaf lying on the ground, with its shadow. */
  stroke(x: number, y: number, a: number, len: number, wide: number, tone: number, hue: number, high: number, o: { shape?: Outline; tip?: number; other?: number; shade?: number; fold?: number } = {}): void {
    const shape = tableOf(o.shape ?? BLADE), ca = Math.cos(a), sa = Math.sin(a), shade = o.shade ?? 0.12, tip = o.tip ?? 0.16, fold = o.fold ?? 0, mx = x + ca * len / 2, my = y + sa * len / 2, hx = Math.abs(ca) * len / 2 + Math.abs(sa) * wide + 2, hy = Math.abs(sa) * len / 2 + Math.abs(ca) * wide + 2;
    for (let j = Math.floor(my - hy); j <= my + hy; j++) { const row = (j & (SIDE - 1)) * SIDE, dy = j + 0.5 - y; for (let i = Math.floor(mx - hx); i <= mx + hx; i++) {
      const dx = i + 0.5 - x, s = -dx * sa + dy * ca; if (s > wide + 2 || s < -wide - 2) continue; const t = (dx * ca + dy * sa) / len; if (t < 0 || t > 1) continue; const d = Math.abs(s) - shape[(t * 48 + 0.5) | 0] * wide, p = (row + (i & (SIDE - 1))) * 4; if (d > 0.5) { if (d < 1.8) this.d[p] -= shade * (1.8 - d) * 0.5; continue; }
      this.mix(p, tone + tip * (t - 0.4) + (s > 0 ? fold : -fold), hue, high + t * 0.15, o.other ?? this.d[p + 3], Math.min(1, 0.5 - d));
    } }
  }
  /** A stone or a clod, lit from the upper left, rough round the edge. */
  lump(x: number, y: number, r: number, squash: number, turn: number, tone: number, hue: number, high: number, o: { other?: number; swell?: number; shade?: number; rough?: number } = {}): void {
    const ca = Math.cos(turn), sa = Math.sin(turn), R = r * 1.3 + 3, swell = o.swell ?? 0.2, shade = o.shade ?? 0.3, rough = o.rough ?? 0.1;
    for (let j = Math.floor(y - R); j <= y + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) {
      const dx = i + 0.5 - x, dy = j + 0.5 - y, u = dx * ca + dy * sa, v = (-dx * sa + dy * ca) / squash, q = Math.sqrt(u * u + v * v); if (q > r * 1.2 + 3) continue; const an = rough ? Math.atan2(v, u) : 0, d = q - r * (1 + rough * (Math.sin(an * 3 + turn * 5) + Math.sin(an * 5 + turn * 9) * 0.6)), p = ((j & (SIDE - 1)) * SIDE + (i & (SIDE - 1))) * 4;
      if (d > 0.5) { if (shade && d < 3 && dx - dy > 0) this.d[p] -= shade * (1 - d / 3) * 0.4; continue; } this.mix(p, tone + swell * (-dx + dy) / (r * 1.42) - 0.06 * (q / r) ** 2, hue, high + (1 - (q / r) ** 2) * 0.2, o.other ?? 0, Math.min(1, 0.5 - d));
    }
  }
  /** Cracks: the seams between scattered points, `deep` dark and `wide` across. Every block gets a shade of its own. */
  blocks(n: number, seed: number, deep: number, wide: number, own: number, hue: number, bent = 0): void {
    const w = new Earth(0, 0, 0); if (bent) { w.roll(6, seed + 90, bent, bent, 0); w.roll(6, seed + 91, 0, bent, 0); w.roll(15, seed + 92, bent * 0.45, 0, 0); w.roll(15, seed + 93, 0, bent * 0.45, 0); }
    const r = seeded(seed), pts = Array.from({ length: n * n }, (_, i) => [((i % n) + 0.1 + r() * 0.8) / n * SIDE, (Math.floor(i / n) + 0.1 + r() * 0.8) / n * SIDE, r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), size = SIDE / n;
    for (let y0 = 0; y0 < SIDE; y0++) for (let x0 = 0; x0 < SIDE; x0++) {
      const p = (y0 * SIDE + x0) * 4, x = (x0 + w.d[p] + SIDE) % SIDE, y = (y0 + w.d[p + 1] + SIDE) % SIDE, cx = Math.floor(x / size), cy = Math.floor(y / size); let a = 1e9, b = 1e9, who = pts[0], wx = 0, wy = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = pts[((cy + j + n) % n) * n + ((cx + i + n) % n)], px = q[0] + (cx + i < 0 ? -SIDE : cx + i >= n ? SIDE : 0), py = q[1] + (cy + j < 0 ? -SIDE : cy + j >= n ? SIDE : 0), d = (px - x) * (px - x) + (py - y) * (py - y); if (d < a) { b = a; a = d; who = q; wx = x - px; wy = y - py; } else if (d < b) b = d; }
      const seam = Math.min(1, Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / wide)); this.d[p] += who[2] * own + (who[3] * wx + who[4] * wy) / size * own * 1.6 - seam * seam * deep; this.d[p + 1] += who[3] * hue; this.d[p + 2] -= seam * 0.4;
    }
  }
}
const EARTHS: Record<keyof typeof SOIL, () => Earth> = {
  fall: () => {
    const e = new Earth(.39, .76, .28), r = seeded(89);
    e.roll(8, 91, .12, .32, .17);
    const maple: Outline = t => Math.sin(Math.PI * t) * (.69 + .28 * Math.cos(t * 21));
    for (let i = 0; i < 590; i++) {
      const x = r() * SIDE, y = r() * SIDE, a = r() * TAU, l = 9 + r() * 14;
      e.stroke(x, y, a, l, .44 * l, .41 + r() * .22, r(), .55, { shape: maple, fold: .075, shade: .24, other: r() > .78 ? 1 : 0 });
      e.stroke(x, y, a, l * .8, .5, .64, .6, .62, { tip: 0, shade: 0 });
    }
    return e;
  },
  bamboo: () => {
    const e = new Earth(.39, .74, .27), r = seeded(97);
    e.roll(5, 98, .08, .22, .12);
    for (let i = 0; i < 580; i++) {
      const x = r() * SIDE, y = r() * SIDE, a = r() * TAU;
      e.stroke(x, y, a, 15 + r() * 27, 1.2 + r() * 2, .38 + .23 * r(), r(), .26 + .5 * r(),
        { shape: LANCE, fold: .1, tip: .17, other: r() > .84 ? 1 : 0 });
    }
    return e;
  },
  crust: () => {
    const e = new Earth(.54, .39, .55);
    e.roll(5, 106, .053, .28, .11); e.blocks(5, 101, .36, 4.5, .075, .3, 9);
    e.blocks(13, 105, .16, 1.35, .035, .08, 3);
    e.roll(37, 107, .036, .18, .047); return e;
  },
  shingle: () => {
    const e = new Earth(.41, .68, .31), r = seeded(113);
    e.roll(4, 111, .036, .25, .08);
    for (let i = 0; i < 1300; i++) {
      const x = r() * SIDE, y = r() * SIDE, a = r() * TAU, radius = 1.3 + r() ** 2 * 6;
      e.lump(x, y, radius, .48 + r() * .42, a, .43 + r() * .22, r(), .57,
        { swell: .27, shade: .4, rough: .065, other: r() > .76 ? .85 : 0 });
    }
    return e;
  },
  turf: () => { // short grass: thousands of blades in every direction, clover and a daisy here and there
    const e = new Earth(0.4, 0.55, 0.35), r = seeded(41); e.roll(6, 3, 0.05, 0.2, 0.1); e.roll(17, 4, 0.05, 0.12, 0.12);
    for (let i = 0; i < 2392; i++) { const k = i / 2392; e.stroke(r() * SIDE, r() * SIDE, r() * TAU, 8 + r() * 8, 1.15, 0.36 + k * 0.17 + r() * 0.1, 0.5 + (r() - 0.5) * 0.9, 0.35 + k * 0.4, { tip: 0.14, shade: 0.07 }); }
    for (let i = 0; i < 16; i++) { const x = r() * SIDE, y = r() * SIDE; for (let q = 0; q < 4; q++) { const a = q * 1.6 + r(), X = x + (r() - 0.5) * 16, Y = y + (r() - 0.5) * 16; for (let l = 0; l < 3; l++) e.lump(X + Math.cos(a + l * 2.1) * 2.1, Y + Math.sin(a + l * 2.1) * 2.1, 1.9, 1, 0, 0.5, 0.95, 0.85, { swell: 0.05, shade: 0.12, rough: 0 }); } }
    return e; },
  meadow: () => { // long dry grass lying over in the wind, with bare earth showing between
    const e = new Earth(0.33, 0.8, 0.2), r = seeded(43); e.roll(5, 5, 0.05, 0.12, 0.1); e.roll(13, 6, 0.06, 0.1, 0.16); for (let i = 0; i < SIDE * SIDE; i++) e.d[i * 4 + 3] = Math.max(0, Math.min(1, 0.75 - e.d[i * 4 + 2] * 1.8));
    for (let i = 0; i < 414; i++) { const k = i / 414, x = r() * SIDE, y = r() * SIDE, a0 = 0.9 + Math.sin((x / SIDE) * TAU) * 0.5 + Math.cos((y / SIDE) * TAU) * 0.5 + (r() - 0.5) * 0.7, hue = 0.45 + (r() - 0.5) * 0.7; for (let b = 0; b < 6; b++) e.stroke(x + (r() - 0.5) * 9, y + (r() - 0.5) * 9, a0 + (r() - 0.5) * 0.9, 17 + r() * 19, 1.35, 0.36 + k * 0.17 + r() * 0.12, hue + (r() - 0.5) * 0.3, 0.35 + k * 0.45, { tip: 0.22, shade: 0.09, other: 0 }); }
    return e; },
  litter: () => { // fallen leaves on dark earth
    const e = new Earth(0.28, 0.9, 0.2), r = seeded(47); e.roll(9, 7, 0.07, 0.1, 0.1); for (let i = 0; i < 230; i++) e.stroke(r() * SIDE, r() * SIDE, r() * TAU, 10 + r() * 24, 0.9, 0.25 + r() * 0.2, 0.9, 0.3, { tip: 0, shade: 0.06, other: 0.6 });
    for (let i = 0; i < 575; i++) { const k = i / 575; e.stroke(r() * SIDE, r() * SIDE, r() * TAU, 9 + r() * 9, 3 + r() * 1.6, 0.34 + k * 0.17 + r() * 0.17, r(), 0.3 + k * 0.4, { shape: OVAL, tip: 0.06, shade: 0.16, fold: 0.035, other: r() < 0.32 ? 0.3 : 0 }); }
    return e; },
  needles: () => { // brown needles, cushions of moss, a cone or two
    const e = new Earth(0.36, 0.85, 0.2), r = seeded(53); e.roll(7, 8, 0.05, 0.1, 0.12); for (let i = 0; i < 1932; i++) { const k = i / 1932; e.stroke(r() * SIDE, r() * SIDE, r() * TAU, 9 + r() * 10, 0.8, 0.33 + k * 0.14 + r() * 0.14, 0.5 + (r() - 0.5) * 0.9, 0.2 + k * 0.3, { tip: 0.05, shade: 0.06, shape: NEEDLE }); }
    for (let i = 0; i < 21; i++) { const x = r() * SIDE, y = r() * SIDE, R = 9 + r() * 20; for (let q = 0; q < R * 5; q++) { const a = r() * TAU, d = Math.sqrt(r()) * R; e.lump(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1.5 + r() * 1.1, 1, 0, 0.42 + r() * 0.16 + (1 - d / R) * 0.06, 0.2, 0.55 + (1 - d / R) * 0.3, { other: 1, swell: 0.08, shade: 0.05, rough: 0 }); } }
    for (let i = 0; i < 12; i++) e.lump(r() * SIDE, r() * SIDE, 4.6, 0.62, r() * TAU, 0.3 + r() * 0.1, 1, 0.8, { swell: 0.12, rough: 0.12 }); return e; },
  sand: () => { // wind ripples, a few shells and small stones
    const e = new Earth(0.5, 0.5, 0.3), r = seeded(59); e.roll(4, 9, 0.02, 0.2, 0.1); e.roll(11, 10, 0.02, 0.15, 0.05); const g = new Earth(0, 0, 0); g.roll(4, 11, 1, 0, 0); g.roll(9, 12, 0.35, 0, 0);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const p = (y * SIDE + x) * 4, w = Math.sin(((x * 3 + y * 9) / SIDE) * TAU + g.d[p] * 3.4), s = w > 0 ? w : w * 0.6; e.d[p] += s * 0.03 + (r() - 0.5) * 0.05; e.d[p + 2] += s * 0.05; }
    for (let i = 0; i < 32; i++) e.lump(r() * SIDE, r() * SIDE, 1.4 + r() * 2.2, 0.75, r() * TAU, 0.5 + r() * 0.16, r(), 0.8, { other: r() < 0.5 ? 1 : 0, swell: 0.16, shade: 0.22 }); return e; },
  rock: () => { // slabs with cracks between them and gravel in the cracks
    const e = new Earth(0.5, 0.5, 0.6), r = seeded(61); e.roll(4, 26, 0.05, 0.3, 0.1); e.blocks(2, 13, 0.24, 6, 0.09, 0.3, 26); e.blocks(5, 14, 0.13, 3.2, 0.055, 0.2, 14); e.roll(23, 15, 0.03, 0.1, 0.05); e.roll(41, 16, 0.028, 0.05, 0.04);
    for (let i = 0; i < 120; i++) e.lump(r() * SIDE, r() * SIDE, 1.6 + r() * r() * 6.5, 0.6 + r() * 0.35, r() * TAU, 0.44 + r() * 0.16, r(), 0.9, { swell: 0.17, shade: 0.42, rough: 0.14 }); return e; },
  mud: () => { // smooth wet hollows between ridges, cracked where it dries
    const e = new Earth(0.46, 0.5, 0.4), r = seeded(67); const g = new Earth(0, 0, 0); g.roll(5, 17, 1, 0, 0); g.roll(12, 18, 0.55, 0, 0); g.roll(27, 19, 0.25, 0, 0);
    for (let i = 0; i < SIDE * SIDE; i++) { const n = g.d[i * 4], wet = Math.min(1, Math.max(0, (-n - 0.12) * 5)); e.d[i * 4] += n * 0.08 - wet * 0.07; e.d[i * 4 + 1] += n * 0.35; e.d[i * 4 + 2] += n * 0.3; e.d[i * 4 + 3] = wet; }
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const p = (y * SIDE + x) * 4, a = g.d[e.at(x - 2, y + 2)], c = g.d[e.at(x + 2, y - 2)]; e.d[p] += (c - a) * -0.34; }
    for (let i = 0; i < 41; i++) e.lump(r() * SIDE, r() * SIDE, 1.5 + r() * 3.5, 0.8, r() * TAU, 0.4 + r() * 0.12, 0.6, 0.8, { swell: 0.12, other: 0 }); for (let i = 0; i < 74; i++) e.stroke(r() * SIDE, r() * SIDE, r() * TAU, 7 + r() * 12, 0.9, 0.36 + r() * 0.2, 0.3, 0.7, { tip: 0.05, shade: 0.08 }); return e; },
  snow: () => { const e = new Earth(0.52, 0.35, 0.5), r = seeded(71), g = new Earth(0, 0, 0); g.roll(4, 21, 1, 0, 0); g.roll(9, 22, 0.5, 0, 0); g.roll(21, 23, 0.16, 0, 0);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const p = (y * SIDE + x) * 4, a = g.d[e.at(x - 4, y + 4)], c = g.d[e.at(x + 4, y - 4)], s = (a - c) * 0.42; e.d[p] += s * 0.5; e.d[p + 1] += -s * 1.8; e.d[p + 2] += g.d[p] * 0.2; } for (let i = 0; i < 193; i++) { const p = e.at(Math.floor(r() * SIDE), Math.floor(r() * SIDE)); e.d[p] += 0.12; e.d[p + 3] = 1; } return e; },
  reef: () => { const e = new Earth(0.46, 0.5, 0.4), r = seeded(73); e.roll(5, 24, 0.05, 0.3, 0.1); e.blocks(5, 25, 0.13, 5, 0.06, 0.4, 16); for (let i = 0; i < 285; i++) e.lump(r() * SIDE, r() * SIDE, 1.5 + r() * r() * 8, 0.7 + r() * 0.3, r() * TAU, 0.42 + r() * 0.2, r(), 0.6 + r() * 0.3, { swell: 0.16, shade: 0.3, rough: 0.16, other: r() < 0.16 ? 1 : 0 }); return e; },
};
let stack: THREE.DataArrayTexture | null = null;
/** The stack of grounds, painted once and kept for the session. */
export function soilStack(): THREE.DataArrayTexture {
  if (stack) return stack; const ids = Object.keys(SOIL) as (keyof typeof SOIL)[], n = SIDE * SIDE * 4, all = new Uint8Array(n * ids.length);
  for (const id of ids) { const d = EARTHS[id]().d, at = SOIL[id] * n; for (let i = 0; i < n; i++) all[at + i] = Math.max(0, Math.min(255, Math.round(d[i] * 255))); }
  const t = stack = new THREE.DataArrayTexture(all, SIDE, SIDE, ids.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** For looking at while tuning. */
export const paintedLeaves = () => { const b = paintLeaves(); return { w: b.w, h: b.h, data: b.bytes() }; };
