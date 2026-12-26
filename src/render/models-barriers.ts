// Sixteen ways to keep an animal in. One unit long on x, guests on the +z side (a moat shows its wall to +z instead).
// Ends carry a post or a rounded cap on the vertex, the near one a hair fatter, so runs and corners close without seams or shimmer.
import { Kit } from './kit.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { BARRIERS } from '../content/barriers.ts';
import type { BarrierId } from '../core/types.ts';
import { lathe, orb, pipe, rod, many, upper, decal, facet, circle, rect, seeded, type Tones, type V2, type V3 } from './models-util.ts';
import { C, PLANK, WALNUT, LOGS, STONES, ROCK, MOSS, PAW, paste, egg, fan, pick } from './models-parts.ts';

/** Metres to tiles, drawn tall enough to look as if they would hold what is behind them. */
export const barrierHeight = (id: BarrierId) => (id === 'tank_glass' ? TANK_DEPTH + 0.13 : BARRIERS[id].height * 0.3);

interface Works { k: Kit; t: Kit; h: number }
interface Fence {
  /** Fill between two x positions. */
  run(w: Works, a: number, b: number, r: () => number): void;
  /** Posts or caps on the two vertices. */
  ends(w: Works): void;
  /** What the keeper's door is made of. */
  leaf: string; bars?: boolean;
}
const seg = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((i + 0.5) / n) * (b - a));
const both = (make: (x: number, fat: number) => void) => { make(-0.5, 1.04); make(0.5, 1); };
/** Ribbon wire: flat, two-sided, cheap enough to weave. */
const wire = (a: V3, b: V3, t: number): V3[] => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * t, ny = (dx / l) * t; return [[a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] + nx, a[1] + ny, a[2]]]; };
/** Stones on both faces of a wall between a and b, up to `top`, `half` thick. */
function stones(k: Kit, a: number, b: number, y0: number, top: number, half: number, size: number, r: () => number, tone: readonly string[] = STONES, mortar = '#877D6D') {
  k.box(b - a, top - y0, half * 2, mortar, { p: [(a + b) / 2, (top + y0) / 2, 0] }); const sets = new Map<string, V3[][]>(), rows = Math.max(1, Math.round((top - y0) / size));
  for (const s of [1, -1]) for (let j = 0; j < rows; j++) { let x = a; const u0 = y0 + (j / rows) * (top - y0) + size * 0.05, u1 = y0 + ((j + 1) / rows) * (top - y0) - size * 0.05; while (x < b - 0.001) { let w = size * (1.05 + r() * 1.1); if (b - x - w < size * 0.7) w = b - x; const z = (half + 0.004 + r() * 0.012) * s, m = size * 0.05, c = size * 0.22, q: V3[] = [[x + m + c * r(), u0, z], [x + w - m - c * 0.6, u0, z], [x + w - m, u0 + c * r(), z], [x + w - m - c * r(), u1, z], [x + m + c * 0.5, u1, z], [x + m, u1 - c * r(), z]], col = tone[Math.floor(r() * tone.length)]; const l = sets.get(col); const face = fan(s > 0 ? q : q.reverse()); if (l) l.push(...face); else sets.set(col, face); x += w; } }
  for (const [c, q] of sets) upper(k, q, c);
}

const FENCES: Record<BarrierId, Fence> = {
  chain_link: {
    leaf: C.greenDark, bars: true,
    run({ k, h }, a, b) {
      const lo = 0.05, hi = h - 0.03, D = 8, q: V3[][] = [], H = hi - lo;
      for (let i = -Math.ceil(H * D); i < Math.round((b - a) * D) + D * H; i++) for (const s of [1, -1]) {
        let x0 = a + i / D, x1 = x0 + H, y0 = lo, y1 = hi; if (x1 <= a || x0 >= b) continue;
        if (x0 < a) { y0 += a - x0; x0 = a; } if (x1 > b) { y1 -= x1 - b; x1 = b; }
        q.push(wire([s > 0 ? x0 : a + b - x0, y0, s * 0.003], [s > 0 ? x1 : a + b - x1, y1, s * 0.003], 0.0046));
      }
      k.sheet(q, '#D3DBDD'); k.add(rod([a, h - 0.022, 0], [b, h - 0.022, 0], 0.017, 6), C.greenDark); k.add(rod([a, 0.075, 0], [b, 0.075, 0], 0.011, 5), C.greenDark); k.box(b - a, 0.04, 0.08, C.slabDark, { p: [(a + b) / 2, 0.02, 0], top: C.slab });
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.03 * f, 0], [0.03 * f, h + 0.01 * f], [0.04 * f, h + 0.012 * f], [0.036 * f, h + 0.036 * f], [0, h + 0.045 * f]], 9, { phase: f > 1 ? 0.3 : 0 }), C.greenDark, { p: [x, 0, 0] }); }); },
  },
  split_rail: {
    leaf: PLANK[0],
    run({ k, h }, a, b) {
      // Two ropes with a little slack, and a low post halfway.
      for (const [y, sag] of [[h * 0.84, 0.035], [h * 0.48, 0.03]]) { const c = (a + b) / 2, L = b - a; k.add(pipe([[a, y, 0], [a + L * 0.13, y - sag * 0.7, 0], [a + L * 0.25, y - sag, 0], [a + L * 0.38, y - sag * 0.7, 0], [c, y, 0], [c + L * 0.13, y - sag * 0.7, 0], [c + L * 0.25, y - sag, 0], [c + L * 0.38, y - sag * 0.7, 0], [b, y, 0]], Array(9).fill(0.017), 6), y > h * 0.6 ? '#E6CD97' : '#D3B679'); }
      if (b - a > 0.5) { k.add(lathe([[0.042, 0], [0.038, h * 0.96], [0, h * 0.98]], 8), LOGS[1], { p: [0, 0, 0], top: C.logEnd }); for (const y of [h * 0.84, h * 0.48]) k.add(lathe([[0.05, -0.016], [0.053, 0], [0.05, 0.016]], 8), '#D3B679', { p: [0, y, 0] }); }
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.056 * f, 0], [0.05 * f, h - 0.012], [0.03 * f, h + 0.012 * f], [0, h + 0.014 * f]], 9, { phase: f }), LOGS[0], { p: [x, 0, 0], top: C.logEnd }); for (const y of [h * 0.84, h * 0.48]) k.add(lathe([[0.06 * f, -0.02], [0.065 * f, 0], [0.06 * f, 0.02]], 9), '#E6CD97', { p: [x, y, 0] }); }); },
  },
  stockade: {
    leaf: PLANK[1],
    run({ k, h }, a, b) {
      // Dog-eared boards, shoulder to shoulder.
      const n = Math.round((b - a) * 8); seg(a, b, n).forEach((x, i) => { const w = ((b - a) / n) * 0.47, t = h - 0.01 - pick(i, n) * 0.02, e = 0.045; k.slab([[-w, 0.02], [w, 0.02], [w, t - e], [w * 0.45, t], [-w * 0.45, t], [-w, t - e]], 0.026, PLANK[(i * 2 + 1) % 3], { p: [x, 0, 0.012] }); });
      for (const y of [h * 0.24, h * 0.76]) k.box(b - a, 0.05, 0.03, WALNUT[1], { p: [(a + b) / 2, y, -0.02] });
    },
    ends({ k, h }) { both((x, f) => { k.box(0.085 * f, h + 0.02 * f, 0.085 * f, WALNUT[0], { p: [x, (h + 0.02 * f) / 2, 0] }); k.box(0.11 * f, 0.022, 0.11 * f, WALNUT[2], { p: [x, h + 0.022 * f, 0], top: C.logLight }); }); },
  },
  hedge: {
    leaf: PLANK[0],
    run({ k, h }, a, b, r) {
      const n = Math.max(2, Math.round((b - a) * 5)), W = 0.12, side: V3[][][] = [[], []], top: V3[][] = [], at = (i: number) => a + (i / n) * (b - a), bulge = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0 : (r() - 0.5) * 0.02));
      for (let i = 0; i < n; i++) for (const s of [1, -1]) {
        const x0 = at(i), x1 = at(i + 1), z0 = (W + bulge[i]) * s, z1 = (W + bulge[i + 1]) * s, e = h - 0.05, f = (q: V3[]) => (s > 0 ? q : q.reverse());
        side[i % 2].push(f([[x0, 0, z0 * 0.92], [x1, 0, z1 * 0.92], [x1, e, z1], [x0, e, z0]])); top.push(f([[x0, e, z0], [x1, e, z1], [x1, h, z1 * 0.62], [x0, h, z0 * 0.62]]));
        if (s > 0) top.push([[x0, h, z0 * 0.62], [x1, h, z1 * 0.62], [x1, h, -(W + bulge[i + 1]) * 0.62], [x0, h, -(W + bulge[i]) * 0.62]]);
      }
      if (a > -0.5) side[0].push([[a, 0, -W * 0.92], [a, 0, W * 0.92], [a, h - 0.05, W], [a, h, W * 0.62], [a, h, -W * 0.62], [a, h - 0.05, -W]]); if (b < 0.5) side[0].push([[b, 0, W * 0.92], [b, 0, -W * 0.92], [b, h - 0.05, -W], [b, h, -W * 0.62], [b, h, W * 0.62], [b, h - 0.05, W]]);
      upper(k, side[0], '#4F9A3D'); upper(k, side[1], '#4A933A'); upper(k, top, '#79BC4C');
      const light: V3[][] = [], dark: V3[][] = []; for (let i = 0; i < (b - a) * 46; i++) { const s = i % 2 ? 1 : -1, x = a + 0.03 + r() * (b - a - 0.06), y = 0.04 + r() * (h - 0.12), z = (W + 0.014) * s, q = 0.017, p: V3[] = [[x - q * s, y - q, z], [x + q * s, y, z], [x + q * s * 0.4, y + q * 1.5, z]]; (i % 3 ? dark : light).push(p); }
      upper(k, light, '#8FCB58'); upper(k, dark, '#387A2E'); const f: ReturnType<typeof orb>[] = []; for (let i = 0; i < (b - a) * 9; i++) { const s = i % 2 ? 1 : -1, o = orb(0.014, 5, 2); o.translate(a + 0.05 + r() * (b - a - 0.1), 0.1 + r() * (h - 0.2), s * (W + 0.006)); f.push(o); } many(k, f, C.white);
    },
    ends({ k, h }) { both((x, f) => facet(k, lathe([[0.108 * f, 0], [0.117 * f, h - 0.052], [0.074 * f, h - 0.003], [0, h - 0.003]], 10, { phase: f > 1 ? 0.2 : 0 }), ['#79BC4C', '#4F9A3D', '#4F9A3D'], { p: [x, 0, 0] }, 0)); },
  },
  bamboo_screen: {
    leaf: '#CDB35A',
    run({ k, h }, a, b, r) {
      const n = Math.round((b - a) * 13), sets: ReturnType<typeof lathe>[][] = [[], [], []]; seg(a, b, n).forEach((x, i) => { const y = h * (0.9 + r() * 0.1), g = lathe([[0.024, 0], [0.023, y], [0, y]], 6, { phase: i }); g.translate(x + (r() - 0.5) * 0.01, 0, i % 2 ? 0.012 : -0.012); sets[(i * 7) % 3].push(g); });
      ['#E3CB74', '#CDB35A', '#B9BE62'].forEach((c, i) => many(k, sets[i], c, {})); for (const y of [0.22, 0.78]) { k.add(rod([a, h * y, 0.042], [b, h * y, 0.042], 0.018, 6), '#A98F45'); for (const x of seg(a, b, Math.round((b - a) * 4))) k.add(pipe([[x, h * y - 0.028, 0.02], [x, h * y, 0.064], [x, h * y + 0.028, 0.02]], [0.009, 0.01, 0.009], 4), '#F0DDA8'); }
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.046 * f, 0], [0.044 * f, h + 0.014 * f], [0, h + 0.016 * f]], 9, { phase: f }), '#B79C4A', { p: [x, 0, 0], top: '#F0DDA8' }); for (const y of [0.2, 0.5, 0.8]) k.add(lathe([[0.049 * f, h * y - 0.008], [0.053 * f, h * y], [0.049 * f, h * y + 0.008]], 9), '#8E7734', { p: [x, 0, 0] }); }); },
  },
  steel_mesh: {
    leaf: '#2B2A2E', bars: true,
    run({ k, h }, a, b) {
      // Park railings, painted black, with gilt points: tall, elegant and very hard to climb.
      const I = '#2F2E33', n = Math.round((b - a) * 8), g: ReturnType<typeof rod>[] = [], tips: ReturnType<typeof rod>[] = []; seg(a, b, n).forEach(x => { g.push(rod([x, 0.09, 0], [x, h - 0.075, 0], 0.0125, 5)); const t = lathe([[0.012, 0], [0.024, 0.025], [0, 0.075]], 5); t.translate(x, h - 0.078, 0); tips.push(t); }); many(k, g, I); many(k, tips, C.gold);
      for (const y of [0.13, h - 0.15]) k.box(b - a, 0.028, 0.034, I, { p: [(a + b) / 2, y, 0], top: '#4A494F' }); stones(k, a, b, 0, 0.075, 0.055, 0.075, pickOf(3)); k.box(b - a, 0.022, 0.135, C.stoneLight, { p: [(a + b) / 2, 0.086, 0] });
    },
    ends({ k, h }) { both((x, f) => { k.box(0.15 * f, 0.11, 0.15 * f, C.stoneLight, { p: [x, 0.055, 0] }); k.box(0.055 * f, h - 0.06, 0.055 * f, '#2F2E33', { p: [x, (h - 0.06) / 2, 0] }); k.box(0.078 * f, 0.02, 0.078 * f, '#2F2E33', { p: [x, h - 0.055, 0] }); egg(k, [x, h - 0.012, 0], 0.036 * f, C.gold, [0, 0, 0], 8, 5); }); },
  },
  stone_wall: {
    leaf: WALNUT[0],
    run({ k, h }, a, b, r) {
      stones(k, a, b, 0, h - 0.06, 0.09, 0.14, r); const n = Math.max(1, Math.round((b - a) * 3)); seg(a, b, n).forEach((x, i) => k.box((b - a) / n - 0.008, 0.066, 0.24, i % 2 ? '#C9BFAE' : '#D8CFBF', { p: [x, h - 0.033 - (i % 2) * 0.005, 0], top: i % 2 ? '#DDD5C6' : '#E7E0D2' }));
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.093 * f, 0], [0.093 * f, h - 0.06]], 10), '#A99E8C', { p: [x, 0, 0] }); k.add(lathe([[0.122 * f, h - 0.066], [0.122 * f, h - 0.002], [0, h - 0.002]], 12), '#D8CFBF', { p: [x, 0, 0], top: '#E7E0D2' }); }); },
  },
  electric: {
    leaf: C.steel, bars: true,
    run({ k, h }, a, b) {
      const n = 5, Y = (i: number) => h * (0.14 + (i / (n - 1)) * 0.8); many(k, Array.from({ length: n }, (_, i) => pipe([[a, Y(i), 0.03], [(a + b) / 2, Y(i) - 0.008 * (b - a), 0.03], [b, Y(i), 0.03]], [0.0075, 0.0075, 0.0075], 4)), '#D6DEE2');
      if (b - a > 0.5) { k.add(lathe([[0.02, 0], [0.018, h]], 7), '#F1EFE8', { p: [0, 0, 0] }); for (let i = 0; i < n; i++) k.add(lathe([[0.027, -0.016], [0.027, 0.016], [0, 0.018]], 7), C.yellow, { p: [0, Y(i), 0.014] });
        const s = new Kit(), bolt: V2[] = [[0.02, 0.06], [-0.036, -0.008], [-0.004, -0.008], [-0.016, -0.06], [0.036, 0.01], [0.005, 0.01]]; decal(s, [[-0.125, -0.085], [0.125, -0.085], [0, 0.135]], C.ink); decal(s, [[-0.105, -0.075], [0.105, -0.075], [0, 0.112]], C.yellow, { p: [0, 0, 0.002] }); decal(s, bolt.map(([x, y]): V2 => [x * 0.86, y * 0.86 - 0.012]), C.ink, { p: [0, 0, 0.004] }); paste(k, s, { p: [0.25, h * 0.56, 0.042] }); paste(k, s, { p: [0.25, h * 0.56, 0.018], r: [0, Math.PI, 0] }); }
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.036 * f, 0], [0.032 * f, h + 0.02], [0, h + 0.034]], 8, { phase: f }), '#F1EFE8', { p: [x, 0, 0] }); for (let i = 0; i < 5; i++) k.add(lathe([[0.043 * f, -0.018], [0.046 * f, 0], [0.043 * f, 0.018]], 8), C.yellow, { p: [x, h * (0.14 + (i / 4) * 0.8), 0] }); }); },
  },
  concrete_wall: {
    leaf: C.steelDark,
    run({ k, h }, a, b) {
      const x = (a + b) / 2, L = b - a, c = '#D5CEBF'; k.box(L, h - 0.06, 0.12, c, { p: [x, (h - 0.06) / 2, 0] }); k.box(L, 0.12, 0.18, '#BDB5A5', { p: [x, 0.06, 0], top: '#CFC8B9' }); k.box(L, 0.065, 0.19, '#E4DED1', { p: [x, h - 0.0325, 0], top: '#EFEADF' });
      // Cast panels with a leafy stripe the painters added.
      for (const s of [1, -1]) { const g = new Kit(), w = L - 0.12, y0 = 0.19, y1 = h - 0.13; decal(g, rect(w, y1 - y0, 0, (y0 + y1) / 2), '#C3BBAB', { p: [0, 0, 0.002] }); decal(g, rect(w - 0.03, y1 - y0 - 0.03, 0.006, (y0 + y1) / 2 - 0.006), '#DDD7C9', { p: [0, 0, 0.004] }); if (L > 0.5) { const m = (y0 + y1) / 2; decal(g, rect(w - 0.03, 0.17, 0, m), '#8CC653', { p: [0, 0, 0.006] }); for (let i = 0; i < 5; i++) decal(g, [[-0.075, 0], [-0.02, 0.04], [0.075, 0], [-0.02, -0.04]].map(([u, v]): V2 => [u - 0.32 + i * 0.16, v + m]), i % 2 ? '#5FA63F' : '#3E8A35', { p: [0, 0, 0.008], r: [0, 0, 0] }); } paste(k, g, { p: [x, 0, s * 0.061], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
    },
    ends({ k, h }) { both((x, f) => { k.box(0.17 * f, h + 0.01 * f, 0.17 * f, '#C9C1B1', { p: [x, (h + 0.01 * f) / 2, 0] }); k.box(0.215 * f, 0.05, 0.215 * f, '#E4DED1', { p: [x, h + 0.02 * f, 0], top: '#EFEADF' }); }); },
  },
  heavy_timber: {
    leaf: WALNUT[0],
    run({ k, h }, a, b) {
      // Whole logs, bolted through. Something the size of a truck can lean on this.
      const n = 4, R = 0.076, step = (h - 0.06 - R * 2) / (n - 1); for (let i = 0; i < n; i++) k.add(rod([a, 0.05 + R + i * step, 0], [b, 0.05 + R + i * step, 0], R, 9), LOGS[(i * 2) % 3]); if (b - a > 0.5) for (const s of [1, -1]) { k.add(rod([0, 0, s * 0.1], [0, h - 0.02, s * 0.1], 0.052, 8), LOGS[2]); for (let i = 0; i < n; i++) k.add(lathe([[0.022, 0], [0.018, 0.012], [0, 0.014]], 7), C.steelDark, { p: [0, 0.05 + R + i * step, s * 0.152], r: [s * Math.PI / 2, 0, 0] }); }
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.13 * f, 0], [0.122 * f, h + 0.02 * f], [0.1 * f, h + 0.045 * f], [0, h + 0.046 * f]], 11, { phase: f }), C.log, { p: [x, 0, 0], top: C.logEnd }); for (const y of [0.24, 0.72]) k.add(lathe([[0.128 * f, h * y - 0.035], [0.139 * f, h * y], [0.128 * f, h * y + 0.035]], 11), '#D3B679', { p: [x, 0, 0] }); }); },
  },
  moat: {
    leaf: PLANK[1],
    run({ k }, a, b, r) {
      const D = 0.69, x = (a + b) / 2, L = b - a;
      // The land is cut away on one side. Line both faces so the same
      // wall still works when a second enclosure shares the edge.
      const shades = [
        ['#807361','#6B6754','#716450'], ['#A89A83','#897B6B','#8D8968'],
        ['#B7A889','#A99880','#AD9E86'], ['#D4C5A7','#C2B599','#C4AD90'],
      ];
      const faces = new Map<string,V3[][]>();
      const add = (c: string, verts: V3[]) => {
        let group = faces.get(c);
        if (!group) faces.set(c, group=[]);
        group.push(verts);
      };
      for (const s of [1,-1]) {
        const bed = (y0:number, y1:number, z0:number, z1:number, ink:string) => {
          const points: V3[] = [[a,y0,z0*s],[b,y0,z0*s],[b,y1,z1*s],[a,y1,z1*s]];
          add(ink, s>0 ? points : points.reverse());
        };
        bed(-.24,0,.022,.02,'#998B74');
        bed(-.48,-.24,.026,.022,'#7C6D5E');
        bed(-D,-.48,.03,.026,'#534834');
        bed(-D,-D-.002,.36,.03,'#4A4034');
        for (let j=0; j<4; j++) {
          let u=a;
          const y0 = -.58 + j*.145, y1 = y0+.136;
          while (u < b-.001) {
            let w = .164 + r()*.157;
            if (b-u-w < .104) w = b-u;
            const z = (.031+r()*.012)*s, nick = .006 + r()*.028;
            const p: V3[] = [
              [u+.007,y0+r()*.016,z], [u+w-.005,y0,z], [u+w-.006,y1-nick,z],
              [u+w-nick,y1,z], [u+.004,y1-.014*r(),z],
            ];
            add(shades[j][Math.floor(r()*3)],s>0 ? p : p.reverse());
            u += w;
          }
        }
      }
      const n = Math.max(1, Math.round(L * 4));
      seg(a, b, n).forEach((px, i) => k.box(L/n-.008,.085,.14,i%2 ? '#C9BFAE':'#D8CFBF',
        { p:[px,.0425-(i%2)*.004,-.018], top:'#E7E0D2' }));

      // Flowering border on the visitors' side. Plant every blossom into
      // the leaves and tilt its cup, keeping the view into the exhibit open.
      k.box(L,.05,.11,'#6B4A2E',{p:[x,.025,-.135]});
      const palette = ['#356333','#417934','#6B9B36','#94AC36'];
      const stems = Math.max(1, Math.round(L*9));
      for (const px of seg(a,b,stems)) {
        const cx = px + (r()-.5)*.055, z = -.138 + (r()-.5)*.044, y = .106+.055*r();
        const base:V3 = [cx,.044,z], petal:V3 = [cx+.016*(r()-.5),y,z];
        add('#417934',wire(base,petal,.005));
        for (let j=0; j<7; j++) {
          const angle = (j+r()*.45)*Math.PI*2/7, dx=Math.sin(angle), dz=Math.cos(angle);
          const reach=.068+.039*r(), h=.067+.045*r();
          const side = (s:number):V3 => [cx+reach*dx*.57+dz*s*.028,h-.012,z+dz*reach*.57-dx*s*.028];
          const tip:V3 = [cx+reach*dx,h,z+reach*dz*.71];
          add(palette[Math.floor(r()*3)], [base,side(-1),tip]);
          add(palette[1+Math.floor(r()*3)], [base,tip,side(1)]);
        }
        const petals = [C.red, '#FF8039', '#FFE57F', C.white, '#E35737'][Math.floor(r()*5)];
        const turn = r()*6.28;
        const at = (j:number, d:number, up:number):V3 => {
          const a = turn + j*Math.PI*.2, dz=Math.cos(a)*d;
          return [petal[0]+Math.sin(a)*d,y+up+.3*dz,z+dz];
        };
        for (let j=0; j<10; j+=2) {
          add(petals,[petal,at(j,.019,.005),at(j+1,.035,.017),at(j+2,.019,.005)]);
        }
        add('#FFBC36',[at(0,.012,.009),at(3,.012,.009),at(6,.012,.009),at(8,.012,.009)]);
      }
      for (const [ink,quads] of faces) upper(k,quads,ink);
    },

    ends({ k }) { both((x, f) => k.add(lathe([[0.096 * f, 0], [0.096 * f, 0.092], [0, 0.094]], 10), '#D8CFBF', { p: [x, 0, 0], top: '#EFE9DC' })); },
  },
  rock_bluff: {
    leaf:'#836047',
    run({k,h},a,b,r){
      // A handful of broad faults travel through all the beds in a section.
      // Match profiles across posts and gates, including the recessed seams.
      const L=b-a, n=L<.4?2:7;
      const levels=[0,.214,.525,.684,1], ledges=[.216,.184,.207,.152,.171];
      const fault=r()*6, curl=r()*6;
      const cuts=Array.from({length:n+1},(_,i)=>{
        const t=i/n, middle=i&&i<n?Math.sin(t*Math.PI):0;
        return {x:a+L*t, middle, dip:middle*(.046*Math.sin(5*t+fault)+.024*Math.sin(9*t+curl)),
          ridge:middle*(.044+.041*Math.cos(7*t+curl)+.025*r())};
      });
      const beds=levels.map((level,j)=>cuts.map(({x,middle,dip},i):V2=>[
        x+middle*(r()-.5)*.34*L/n, j===0?0:j===4?h-middle*(.008+.05*r()):
          h*level+dip+middle*(.022*Math.sin(i*.86+j*2.4)+.023*(r()-.5))]));
      k.box(L,h-.1,.17,ROCK[1][2],{p:[(a+b)/2,(h-.1)*.5,0]});
      for(const s of [1,-1]){
        const side=(face:V3[])=>s>0?face:face.reverse();
        const surface=beds.map((row,j)=>row.map(([x,y],i):V3=>
          [x,y,s*(ledges[j]+cuts[i].ridge+cuts[i].middle*.028*r())]));
        for(let j=0;j<levels.length-1;j++){
          const low=surface[j],high=surface[j+1];
          const foot=low.map(([x,y,z],i):V3=>[x,y+(j?.028+cuts[i].middle*.021*r():0),z+s*.031]);
          const lip=high.map(([x,y,z],i):V3=>[x,y-.033-cuts[i].middle*r()*.052,z+s*(.021+cuts[i].middle*.036*r())]);
          const shoulder=foot.map(([x,y,z],i):V3=>{
            const u=lip[i], t=.36+cuts[i].middle*.28*r();
            return [x+(u[0]-x)*t,y+(u[1]-y)*t,z+(u[2]-z)*t+s*cuts[i].middle*(.031*r()-.008)];
          });
          const band=(lo:V3[],hi:V3[],colour:string)=>upper(k,lo.slice(1).map((v,i)=>
            side([lo[i],v,hi[i+1],hi[i]])),colour);
          const tones=ROCK[[1,0,1,2][j]];
          if(j)band(low,foot,tones[2]);
          band(foot,shoulder,tones[1]);
          band(shoulder,lip,tones[1]);
          band(lip,high,tones[0]);
          if(j===3)band(high,high.map(([x,y]):V3=>[x,y,0]),tones[0]);
          for(const i of [0,n]){
            const u=low[i],v=high[i],edge:V3[]=[u,foot[i],lip[i],v,[v[0],v[1],0],[u[0],u[1],0]];
            upper(k,[side(i?edge:edge.reverse())],tones[1]);
          }
        }
        if(n>2){
          // A few arching, folded leaves spill out of a damp crevice.
          const [x,y,z]=surface[r()<.56?3:1][1+Math.floor(r()*(n-1))];
          const top:V3[][]=[],under:V3[][]=[];
          for(let i=-3;i<=3;i++){
            const dx=i*.039, w=.011+.01*r(), h=.051+r()*.066;
            const root:V3=[x+dx*.24,y-.012,z+s*.018];
            const mid:V3=[x+dx*.57,y+h*.64,z+s*.09];
            const tip:V3=[x+dx,y+h*(.92-.23*Math.abs(i)),z+s*(.123+.044*r())];
            const wing=(d:number):V3=>[mid[0]+w*d,mid[1]-.013,mid[2]+s*.008];
            top.push([root,wing(-1),mid],[mid,wing(-1),tip]);
            under.push([root,mid,wing(1)],[mid,tip,wing(1)]);
          }
          k.sheet(top,MOSS[0]); k.sheet(under,MOSS[1]);
        }
      }
    },
    ends({k,h}){
      both((x,f)=>k.add(lathe([[.104*f,0],[.127*f,h*.31],[.116*f,h*.7],[.126*f,h-.07],[.081*f,h],[0,h]],6),
        ROCK[0][1],{p:[x,0,0],top:ROCK[2][0]}));
    },
  },
  reinforced_glass: {
    leaf:'#294A43',bars:true,
    run({k,t,h},a,b){
      const L=b-a,x=(a+b)/2;
      k.box(L,.103,.134,'#9c8870',{p:[x,.052,0],top:'#c8b290'});
      k.box(L,.039,.158,'#294A43',{p:[x,.117,0],top:'#416358'});
      k.box(L,.049,.082,'#294A43',{p:[x,h-.026,0],top:'#537669'});
      k.box(L,.012,.086,'#d49e53',{p:[x,h-.062,0]});
      t.sheet([[[a,.128,0],[b,.128,0],[b,h-.041,0],[a,h-.041,0]]],'#cceef2');
      // A pair of short reflected strokes leaves the middle clear.
      if(L>.5){
        for(const [u,w,z] of [[.12,.034,.49],[.2,.013,.33]]){
          const x=a+u,y=h-.14;
          t.sheet([[[x,y-z,.006],[x+w,y-z,.006],[x+w+.13,y,.006],[x+.13,y,.006]]],'#faffff');
        }
      }
    },
    ends({k,h}){
      both((x,f)=>{
        k.box(.069*f,h,.074*f,'#294A43',{p:[x,h/2,0]});
        k.box(.15*f,.17,.16*f,'#416358',{p:[x,.085,0]});
        for(const y of [.19,h-.1])k.box(.1*f,.036,.098*f,'#ddaa5e',{p:[x,y,0]});
        k.box(.099*f,.036,.101*f,'#416358',{p:[x,h-.009,0],top:'#769384'});
      });
    }
  },
  glass_wall: {
    leaf: C.log,
    run({ k, t, h }, a, b, r) {
      // Fieldstone to the knee, timber round the edges, and nothing at all in between.
      const S = 0.2, x = (a + b) / 2, L = b - a; stones(k, a, b, 0, S - 0.03, 0.06, 0.09, r); k.box(L, 0.035, 0.16, C.stoneLight, { p: [x, S - 0.0175, 0], top: '#EFE9DC' }); k.box(L, 0.055, 0.07, C.logLight, { p: [x, h - 0.0275, 0] }); t.sheet([[[a, S, 0], [b, S, 0], [b, h - 0.055, 0], [a, h - 0.055, 0]]], '#CDEEF6');
      // A little shine, so nobody walks into it.
      const g = [0.12, 0.2].map((o, i): V3[] => { const w = i ? 0.012 : 0.03, y0 = S + 0.1, y1 = h - 0.16, u = a + L * 0.2 + o; return [[u, y0, 0.004], [u + w, y0, 0.004], [u + w + 0.18, y1, 0.004], [u + 0.18, y1, 0.004]]; }).filter(q => q[2][0] < b); if (L > 0.5) { k.sheet(g, '#EAF8FC'); k.box(0.03, h - S - 0.05, 0.035, C.logLight, { p: [0, (h + S) / 2 - 0.025, 0] }); }
    },
    ends({ k, h }) { both((x, f) => { k.box(0.17 * f, 0.215 * f, 0.17 * f, C.stoneLight, { p: [x, 0.1075 * f, 0] }); k.add(lathe([[0.056 * f, 0.2], [0.053 * f, h + 0.014 * f], [0, h + 0.018 * f]], 9, { phase: f }), C.log, { p: [x, 0, 0], top: C.logEnd }); }); },
  },
  tank_glass: {
    leaf: C.blueDark,
    run({ k, t, h }, a, b) {
      const x = (a + b) / 2, L = b - a; k.box(L, 0.2, 0.17, C.slabDark, { p: [x, 0.1, 0.03], top: C.slab }); k.box(L, 0.05, 0.176, C.blue, { p: [x, 0.15, 0.03] }); t.sheet([[[a, 0.2, 0.012], [b, 0.2, 0.012], [b, h - 0.12, 0.012], [a, h - 0.12, 0.012]]], '#CDEEF6');
      // A continuous marine-grade rail reads at park scale. The old strip
      // of white decals aliased into a flashing line as the camera moved.
      k.box(L,.112,.126,'#235369',{ p:[x,h-.062,.02], top:'#6899a0' });
      k.box(L,.032,.146,'#4a8992',{ p:[x,h-.012,.02], top:'#b6d7ce' });
      k.box(L,.017,.134,'#adc6b4',{ p:[x,h-.086,.02] });
      k.add(rod([a, 0.36, 0.15], [b, 0.36, 0.15], 0.016, 6), C.logLight); for (const px of seg(a, b, Math.max(1, Math.round(L * 2)))) k.add(rod([px, 0.19, 0.1], [px, 0.36, 0.15], 0.01, 4), C.steel);
    },
    ends({ k, h }) { both((x, f) => { k.box(0.09 * f, h + 0.02 * f, 0.09 * f, C.blueDark, { p: [x, (h + 0.02) / 2, 0], top: C.white }); k.box(0.2 * f, 0.21 * f, 0.2 * f, C.slab, { p: [x, 0.105 * f, 0], top: '#E8E2D5' }); k.box(.158*f,.135,.158*f,'#163c4c',{ p:[x,h-.046,0],top:'#729599' });
      k.box(.134*f,.026,.134*f,'#96763e',{p:[x,h+.027,0],top:'#e1bd73'}); }); },
  },
  rampart: {
    leaf: C.steelDark, bars: true,
    run({ k, h }, a, b) {
      const L = b - a, x = (a + b) / 2; k.box(L, 0.26, 0.26, '#B9B0A0', { p: [x, 0.13, 0], top: '#D8D0C1' }); k.box(L, 0.05, 0.264, C.ink, { p: [x, 0.21, 0] }); const n = Math.round(L * 8); for (const s of [1, -1]) seg(a, b, n).forEach((px, i) => { if (i % 2) return; const w = L / n / 2; decal(k, [[-w - 0.02, -0.025], [w - 0.02, -0.025], [w + 0.02, 0.025], [-w + 0.02, 0.025]], C.yellow, { p: [px, 0.21, s * 0.1335], r: [0, s > 0 ? 0 : Math.PI, 0] }); });
      // Cable as thick as an arm, seven strands of it, and mesh behind.
      const m = 7, y = (i: number) => 0.4 + (i / (m - 1)) * (h - 0.56); many(k, Array.from({ length: m }, (_, i) => rod([a, y(i), 0.03], [b, y(i), 0.03], 0.021, 6)), '#8A959C'); const q: V3[][] = []; seg(a, b, Math.round(L * 6)).forEach(px => q.push(wire([px, 0.26, 0], [px, h - 0.1, 0], 0.007))); k.sheet(q, '#6D7A82'); k.box(L, 0.09, 0.12, C.steelDark, { p: [x, h - 0.075, 0], top: '#8A959C' });
    },
    ends({ k, h }) { both((x, f) => { k.box(0.32 * f, 0.34 * f, 0.32 * f, '#A89E8D', { p: [x, 0.17 * f, 0], top: '#CFC6B5' }); k.box(0.15 * f, h - 0.02, 0.2 * f, '#59656D', { p: [x, (h - 0.02) / 2, 0] }); k.box(0.21 * f, h - 0.03, 0.05 * f, '#6D7A82', { p: [x, (h - 0.03) / 2, 0] }); for (let i = 0; i < 3; i++) k.box(0.156 * f, 0.055, 0.206 * f, i % 2 ? C.ink : C.yellow, { p: [x, h - 0.2 - i * 0.055, 0] }); k.box(0.24 * f, 0.05, 0.24 * f, '#59656D', { p: [x, h - 0.035, 0] }); k.add(lathe([[0.06 * f, 0], [0.05 * f, 0.045], [0, 0.06]], 9), C.red, { p: [x, h - 0.02, 0] }); }); },
  },
};
const pickOf = (n: number) => { let i = 0; return () => pick(i++, n); };

const GAP = 0.27;
/** Every barrier wears the same gate, so the zookeepers' way in can be spotted from the air: log frame, plank or barred door, and a green sign with a paw on it. */
function gate(w: Works, id: BarrierId, f: Fence) {
  const { k, h } = w, H = id === 'moat' ? 0.62 : 0.74, top = H + 0.07;
  for (const s of [-1, 1]) { k.add(lathe([[0.056, 0], [0.052, top + 0.05], [0.04, top + 0.07], [0, top + 0.072]], 9, { phase: s }), C.log, { p: [s * GAP, 0, 0], top: C.logEnd }); }
  k.add(rod([-GAP - 0.07, top, 0], [GAP + 0.07, top, 0], 0.042, 8), C.logLight); const W = GAP * 2 - 0.09;
  if (f.bars) { for (const y of [0.09, H * 0.52, H - 0.03]) k.box(W, 0.04, 0.035, f.leaf, { p: [0, y, 0] }); many(k, Array.from({ length: 6 }, (_, i) => rod([-W / 2 + 0.02 + i * (W - 0.04) / 5, 0.06, 0], [-W / 2 + 0.02 + i * (W - 0.04) / 5, H - 0.01, 0], 0.013, 5)), f.leaf); }
  else { for (let i = 0; i < 4; i++) k.box(W / 4 - 0.006, H - 0.05, 0.034, i % 2 ? PLANK[1] : PLANK[0], { p: [-W / 2 + (i + 0.5) * W / 4, H / 2 + 0.01, 0] }); for (const s of [1, -1]) for (const y of [0.17, H - 0.14]) k.box(W - 0.03, 0.045, 0.01, WALNUT[1], { p: [0, y, s * 0.02] }); }
  for (const s of [1, -1]) { k.box(0.07, 0.075, 0.02, C.gold, { p: [W / 2 - 0.06, H * 0.52, s * 0.026] }); }
  // The sign, both ways round, on a stalk so it clears a hedge.
  const y = Math.max(top + 0.18, id === 'moat' || h < top + 0.1 ? 0 : id === 'tank_glass' || id === 'rampart' ? 0 : h + 0.13), S = 0.135; k.box(0.05, y - top, 0.03, C.log, { p: [0, (top + y) / 2, 0] }); const at: V3 = [0, y, id === 'tank_glass' || id === 'rampart' ? 0.13 : 0]; k.add(lathe([[0, -0.018], [S, -0.018], [S, 0.018], [0, 0.018]], 18), C.yellow, { p: at, r: [Math.PI / 2, 0, 0] });
  for (const s of [1, -1]) { const g = new Kit(); decal(g, circle(S * 0.84, 0, 0, 18), C.green); for (const q of PAW(C.white)) decal(g, q.pts.map(([x, v]): V2 => [x * 0.22, v * 0.22]), q.color, { p: [0, 0, 0.002] }); paste(k, g, { p: [at[0], at[1], at[2] + s * 0.021], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  if (h > top + 0.06 && id !== 'moat') { // what is left above a tall barrier's door
    if (id === 'tank_glass') { k.box(GAP * 2, h - top - 0.05, 0.05, C.blueDark, { p: [0, (h + top + 0.05) / 2, 0] }); for (const s of [-1, 1]) k.add(rod([s * 0.1, top + 0.36, 0.06], [s * 0.1, h, 0.06], 0.014, 5), C.white); many(k, Array.from({ length: 6 }, (_, i) => rod([-0.1, top + 0.42 + i * 0.16, 0.06], [0.1, top + 0.42 + i * 0.16, 0.06], 0.011, 4)), C.white); }
    else if (id === 'rampart') { many(k, Array.from({ length: 5 }, (_, i) => rod([-GAP, top + 0.1 + i * ((h - top - 0.26) / 4), 0.03], [GAP, top + 0.1 + i * ((h - top - 0.26) / 4), 0.03], 0.021, 6)), '#8A959C'); k.box(GAP * 2, 0.09, 0.12, C.steelDark, { p: [0, h - 0.075, 0] }); }
    else if (id === 'rock_bluff') {
      k.box(GAP*2,h-top,.19,'#8c735e',{p:[0,(h+top)/2,0]});
      k.box(GAP*2,.084,.32,'#b3977c',{p:[0,h-.043,0],top:'#dfcbb1'});
      k.box(GAP*2,.056,.24,'#b09174',{p:[0,top+.107,0]});
    }
    else if (id === 'glass_wall'||id==='reinforced_glass') { k.box(GAP * 2, 0.055, 0.07, C.logLight, { p: [0, h - 0.0275, 0] }); w.t.sheet([[[-GAP, top, 0], [GAP, top, 0], [GAP, h - 0.05, 0], [-GAP, h - 0.05, 0]]], '#CDEEF6'); }
    else if (id === 'steel_mesh') { many(k, seg(-GAP, GAP, 5).map(x => rod([x, top, 0], [x, h - 0.075, 0], 0.0125, 5)), '#2F2E33'); many(k, seg(-GAP, GAP, 5).map(x => { const t = lathe([[0.012, 0], [0.024, 0.025], [0, 0.075]], 5); t.translate(x, h - 0.078, 0); return t; }), C.gold); k.box(GAP * 2, 0.028, 0.034, '#2F2E33', { p: [0, h - 0.15, 0] }); }
  }
  if (id === 'moat') { // a plank down into the ditch for the feed barrow
    for (const s of [1, -1]) k.sheet([[[-0.2, 0.05, s * 0.05], [0.2, 0.05, s * 0.05], [0.2, -0.64, s * 0.5], [-0.2, -0.64, s * 0.5]]], PLANK[0]); k.box(GAP * 2, 0.05, 0.13, '#D8CFBF', { p: [0, 0.025, -0.018] });
  }
}

export function buildBarrier(id: BarrierId, gated: boolean, variant=0): { k: Kit; t: Kit } {
  const w: Works = { k: new Kit(), t: new Kit(), h: barrierHeight(id) }, f = FENCES[id], r = seeded(id.length * 31 + id.charCodeAt(0)+variant*731);
  if (gated) { f.run(w, -0.5, -GAP, r); f.run(w, GAP, 0.5, r); gate(w, id, f); } else f.run(w, -0.5, 0.5, r);
  f.ends(w); return w;
}
