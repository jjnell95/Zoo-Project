// Thirteen ways to keep an animal in. One unit long on x, visitors on the +z side (a moat shows its wall to +z instead).
// Ends carry a post or a rounded cap on the vertex, the near one a hair fatter, so runs and corners close without seams or shimmer.
import { Kit, PAL } from './kit.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { BARRIERS } from '../content/barriers.ts';
import type { BarrierId } from '../core/types.ts';
import { lathe, orb, pipe, rod, many, upper, decal, facet, circle, rect, seeded, type Tones, type V2, type V3 } from './models-util.ts';
import { paste, STEEL } from './models-parts.ts';

export const barrierHeight = (id: BarrierId) => (id === 'tank_glass' ? TANK_DEPTH + 0.13 : BARRIERS[id].height * 0.25);

interface Works { k: Kit; t: Kit; h: number }
interface Fence {
  /** Fill between two x positions. */
  run(w: Works, a: number, b: number, r: () => number): void;
  /** Posts or caps on the two vertices. */
  ends(w: Works): void;
  leaf: string; frame: string;
}
const seg = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((i + 0.5) / n) * (b - a));
const both = (make: (x: number, fat: number) => void) => { make(-0.5, 1.045); make(0.5, 1); };
const poles = (r: number, color: string, extra = 0.02, sides = 6, cap?: string) => (w: Works) => both((x, f) => { w.k.add(lathe([[r * f, 0], [r * f, w.h + extra + (f - 1) * 0.05], [0, w.h + extra + 0.012]], sides, { phase: f > 1 ? 0.3 : 0 }), color, { p: [x, 0, 0], top: cap }); });
/** Ribbon wire: flat, two-sided, cheap enough to weave. */
const wire = (a: V3, b: V3, t: number): V3[] => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * t, ny = (dx / l) * t; return [[a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] + nx, a[1] + ny, a[2]]]; };

const TIES = ['#6B5042', '#5C443A', '#7A5D4B'], PALE = ['#B0845A', '#9C7148', '#C0966B'];

const FENCES: Record<BarrierId, Fence> = {
  split_rail: {
    leaf: '#B08A62', frame: '#86643F',
    run({ k, h }, a, b, r) {
      for (let i = 0; i < 3; i++) { const y = h * (0.26 + i * 0.29), z = i % 2 ? 0.012 : -0.012; k.add(rod([a - 0.02, y + (r() - 0.5) * 0.02, z], [b + 0.02, y + (r() - 0.5) * 0.02, -z], 0.02, 3), i % 2 ? '#B08A62' : '#A07A54'); }
      if (b - a > 0.5) k.add(lathe([[0.026, 0], [0.024, h * 0.98], [0, h]], 5), '#86643F', { p: [(a + b) / 2, 0, 0] });
    },
    ends: poles(0.031, '#86643F', 0.01, 5, '#C9A67A'),
  },
  chain_link: {
    leaf: '#8E9CA2', frame: STEEL,
    run({ k, h }, a, b) {
      const lo = 0.025, hi = h - 0.025, n = Math.round((b - a) * 9), q: V3[][] = [], H = hi - lo;
      for (let i = -Math.ceil(H * 9); i < n + 9 * H; i++) for (const s of [1, -1]) {
        let x0 = a + i / 9, x1 = x0 + H, y0 = lo, y1 = hi; if (x1 <= a || x0 >= b) continue;
        if (x0 < a) { y0 += a - x0; x0 = a; } if (x1 > b) { y1 -= x1 - b; x1 = b; }
        q.push(wire([s > 0 ? x0 : a + b - x0, y0, s * 0.003], [s > 0 ? x1 : a + b - x1, y1, s * 0.003], 0.0038));
      }
      k.sheet(q, '#AEB9BC'); k.add(rod([a, h - 0.02, 0], [b, h - 0.02, 0], 0.013, 5), STEEL); k.add(rod([a, 0.03, 0], [b, 0.03, 0], 0.007, 3), STEEL);
    },
    ends: poles(0.024, '#8E9CA2', 0.015, 7),
  },
  stockade: {
    leaf: '#9C7148', frame: '#6E4A33',
    run({ k, h }, a, b, r) {
      const n = Math.round((b - a) * 9);
      seg(a, b, n).forEach((x, i) => { const w = ((b - a) / n) * 0.515, top = h * (0.93 + r() * 0.07); k.add(lathe([[w, 0], [w, top - 0.05], [0, top]], 5, { phase: i }), PALE[i % 3], { p: [x, 0, 0], s: [1, 1, 0.8] }); });
      for (const y of [h * 0.28, h * 0.72]) k.box(b - a, 0.045, 0.03, '#7A5638', { p: [(a + b) / 2, y, -0.052] });
    },
    ends(w) { both((x, f) => w.k.add(lathe([[0.062 * f, 0], [0.062 * f, w.h * 0.98], [0, w.h + 0.03 * f]], 6, { phase: f }), '#86603F', { p: [x, 0, 0] })); },
  },
  hedge: {
    leaf: '#5E8C4A', frame: '#6E4A33',
    run({ k, h }, a, b, r) {
      const n = Math.max(2, Math.round((b - a) * 5)), W = 0.105, side: V3[][][] = [[], []], top: V3[][] = [], at = (i: number) => a + (i / n) * (b - a), bulge = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0 : (r() - 0.5) * 0.016));
      for (let i = 0; i < n; i++) for (const s of [1, -1]) {
        const x0 = at(i), x1 = at(i + 1), z0 = (W + bulge[i]) * s, z1 = (W + bulge[i + 1]) * s, e = h - 0.045, f = (q: V3[]) => (s > 0 ? q : q.reverse());
        side[i % 2].push(f([[x0, 0, z0 * 0.92], [x1, 0, z1 * 0.92], [x1, e, z1], [x0, e, z0]])); top.push(f([[x0, e, z0], [x1, e, z1], [x1, h, z1 * 0.62], [x0, h, z0 * 0.62]]));
        if (s > 0) top.push([[x0, h, z0 * 0.62], [x1, h, z1 * 0.62], [x1, h, -(W + bulge[i + 1]) * 0.62], [x0, h, -(W + bulge[i]) * 0.62]]);
      }
      if (a > -0.5) side[0].push([[a, 0, -W * 0.92], [a, 0, W * 0.92], [a, h - 0.045, W], [a, h, W * 0.62], [a, h, -W * 0.62], [a, h - 0.045, -W]]); if (b < 0.5) side[0].push([[b, 0, W * 0.92], [b, 0, -W * 0.92], [b, h - 0.045, -W], [b, h, -W * 0.62], [b, h, W * 0.62], [b, h - 0.045, W]]);
      upper(k, side[0], '#5B8A48'); upper(k, side[1], '#578546'); upper(k, top, '#7BA657');
      const light: V3[][] = [], dark: V3[][] = []; for (let i = 0; i < (b - a) * 26; i++) { const s = i % 2 ? 1 : -1, x = a + 0.03 + r() * (b - a - 0.06), y = 0.04 + r() * (h - 0.12), z = (W + 0.012) * s, q = 0.015, p: V3[] = [[x - q * s, y - q, z], [x + q * s, y, z], [x + q * s * 0.4, y + q * 1.5, z]]; (i % 3 ? dark : light).push(p); }
      upper(k, light, '#8DB562'); upper(k, dark, '#44703C');
    },
    ends({ k, h }) { both((x, f) => facet(k, lathe([[0.094 * f, 0], [0.102 * f, h - 0.047], [0.062 * f, h - 0.003], [0, h - 0.003]], 8, { phase: f > 1 ? 0.2 : 0 }), ['#7BA657', '#5B8A48', '#5B8A48'], { p: [x, 0, 0] }, 0)); },
  },
  bamboo_screen: {
    leaf: '#C3AE5C', frame: '#7A6A3A',
    run({ k, h }, a, b, r) {
      const n = Math.round((b - a) * 16), sets: ReturnType<typeof lathe>[][] = [[], [], []];
      seg(a, b, n).forEach((x, i) => { const g = lathe([[0.017, 0], [0.0165, h * (0.86 + r() * 0.13)], [0, h * 0.995]], 4, { phase: i }); g.translate(x + (r() - 0.5) * 0.012, 0, i % 2 ? 0.01 : -0.01); sets[(i * 7) % 3].push(g); });
      ['#D3BE6B', '#B9A24E', '#A9AE5A'].forEach((c, i) => many(k, sets[i], c)); for (const y of [0.2, 0.55, 0.83]) k.add(rod([a, h * y, 0.027], [b, h * y, 0.027], 0.012, 4), '#8E7B3C');
    },
    ends: poles(0.032, '#7A6A3A', 0.01, 6, '#D8C987'),
  },
  steel_mesh: {
    leaf: '#6B7A82', frame: PAL.slate,
    run({ k, h }, a, b) {
      const q: V3[][] = [], nx = Math.round((b - a) * 13), ny = 11, H = h - 0.05; for (let i = 1; i < nx; i++) q.push(wire([a + ((b - a) * i) / nx, 0.05, 0], [a + ((b - a) * i) / nx, H, 0], 0.0042)); for (let j = 1; j < ny; j++) q.push(wire([a, 0.05 + ((H - 0.05) * j) / ny, 0.002], [b, 0.05 + ((H - 0.05) * j) / ny, 0.002], 0.0042));
      k.sheet(q, '#8996A0'); k.box(b - a, 0.05, 0.05, PAL.concrete, { p: [(a + b) / 2, 0.025, 0] }); k.box(b - a, 0.026, 0.026, PAL.slate, { p: [(a + b) / 2, H, 0] }); k.box(b - a, 0.018, 0.02, PAL.slate, { p: [(a + b) / 2, h * 0.5, 0] });
      // A smooth cuff leaning over the animals: nothing to hold.
      k.sheet([[[a, H, 0], [b, H, 0], [b, h, -0.1], [a, h, -0.1]]], '#5F6D77');
    },
    ends(w) { both((x, f) => { w.k.add(lathe([[0.027 * f, 0], [0.027 * f, w.h - 0.04]], 6, { phase: f }), PAL.slate, { p: [x, 0, 0] }); w.k.add(rod([x, w.h - 0.05, 0], [x, w.h + 0.004, -0.105 * f], 0.017 * f, 4), PAL.slate); }); },
  },
  stone_wall: {
    leaf: '#8A6A50', frame: '#6F6A66',
    run({ k, h }, a, b, r) {
      const W = 0.075, top = h - 0.07, rows = 5, tone = ['#A49D92', '#8F887E', '#B2AA9D', '#988A7B'], sets: V3[][][] = [[], [], [], []]; k.box(b - a, top, W * 2, '#6F6963', { p: [(a + b) / 2, top / 2, 0] });
      for (const s of [1, -1]) for (let j = 0; j < rows; j++) { let x = a, i = 0; const y0 = (j / rows) * top + 0.008, y1 = ((j + 1) / rows) * top - 0.006; while (x < b - 0.001) { let w = 0.15 + r() * 0.13; if (b - x - w < 0.1) w = b - x; const z = (W + 0.006 + r() * 0.012) * s, m = 0.007, c = r() * 0.014, q: V3[] = [[x + m, y0 + c, z], [x + w - m, y0, z], [x + w - m, y1, z], [x + m + c, y1, z]]; sets[(i * 3 + j * 2 + (s > 0 ? 0 : 1)) % 4].push(s > 0 ? q : q.reverse()); x += w; i++; } }
      sets.forEach((q, i) => upper(k, q, tone[i])); const n = Math.max(1, Math.round((b - a) * 3)); seg(a, b, n).forEach((x, i) => k.box((b - a) / n - 0.008, 0.07, 0.2, i % 2 ? '#B9B2A6' : '#C6BFB2', { p: [x, h - 0.035 - (i % 2) * 0.006, 0] }));
    },
    ends({ k, h }) { both((x, f) => { k.add(lathe([[0.076 * f, 0], [0.076 * f, h - 0.07]], 8), '#8F887E', { p: [x, 0, 0] }); k.add(lathe([[0.098 * f, h - 0.074], [0.098 * f, h - 0.008], [0, h - 0.008]], 8), '#BFB8AB', { p: [x, 0, 0] }); }); },
  },
  glass_wall: {
    leaf: PAL.lagoon, frame: PAL.chalk,
    run({ k, t, h }, a, b) {
      k.box(b - a, 0.09, 0.09, PAL.bone, { p: [(a + b) / 2, 0.045, 0] }); k.box(b - a, 0.02, 0.092, PAL.lagoon, { p: [(a + b) / 2, 0.075, 0] }); k.box(b - a, 0.026, 0.04, PAL.chalk, { p: [(a + b) / 2, h - 0.013, 0] }); t.sheet([[[a, 0.09, 0], [b, 0.09, 0], [b, h - 0.026, 0], [a, h - 0.026, 0]]], PAL.glass);
      if (b - a > 0.5) k.box(0.014, h - 0.1, 0.022, PAL.chalk, { p: [(a + b) / 2, h / 2 + 0.03, 0] });
      // Leaning rail, elbow height, visitors' side.
      k.add(rod([a, 0.255, 0.075], [b, 0.255, 0.075], 0.011, 4), PAL.timber); for (const x of seg(a, b, Math.max(1, Math.round((b - a) * 2)))) k.add(rod([x, 0.235, 0.004], [x, 0.255, 0.075], 0.006, 3), STEEL);
    },
    ends(w) { both((x, f) => { w.k.box(0.036 * f, w.h + 0.004 * f, 0.036 * f, PAL.chalk, { p: [x, w.h / 2, 0] }); w.k.box(0.094 * f, 0.092 * f, 0.094 * f, PAL.bone, { p: [x, 0.046 * f, 0] }); }); },
  },
  moat: {
    leaf: PAL.timber, frame: PAL.timberDark,
    run({ k }, a, b, r) {
      const D = 0.69, x = (a + b) / 2, L = b - a;
      // The land is cut away along +z by whoever draws the ground. This lines the cut: pale concrete going down into shade.
      for (const s of [1, -1]) { const q = (y0: number, y1: number, z0: number, z1: number): V3[] => { const p: V3[] = [[a, y0, z0 * s], [b, y0, z0 * s], [b, y1, z1 * s], [a, y1, z1 * s]]; return s > 0 ? p : p.reverse(); }; upper(k, [q(-0.24, 0, 0.022, 0.02)], '#B7AEA0'); upper(k, [q(-0.48, -0.24, 0.026, 0.022)], '#8B8178'); upper(k, [q(-D, -0.48, 0.03, 0.026)], '#5F5650'); upper(k, [q(-D, -D - 0.002, 0.36, 0.03)], '#453B3C'); }
      k.box(L, 0.075, 0.12, '#D5CDBF', { p: [x, 0.0375, -0.018] }); k.box(L, 0.012, 0.128, PAL.chalk, { p: [x, 0.081, -0.018] });
      // Planted lip on the visitors' side: soft, knee-high, and nobody steps over flowers.
      k.box(L, 0.05, 0.1, '#6B4E3B', { p: [x, 0.025, -0.125] }); const n = Math.round(L * 7), tint: Tones[] = [['#8DB860', '#6C9A50', '#4D7A43'], ['#A6BE66', '#7F9F50', '#5C7C42']]; seg(a, b, n).forEach((px, i) => facet(k, lathe([[0.8, 0], [1, 0.4], [0, 1]], 5, { wob: 0.12, seed: i + 2, flat: true }), tint[i % 2], { p: [px, 0.035, -0.13 + (r() - 0.5) * 0.03], s: [0.075, 0.07 + r() * 0.045, 0.058] }, 0.1));
      many(k, seg(a, b, Math.round(L * 5)).map(px => { const o = orb(0.017, 4, 2); o.translate(px + (r() - 0.5) * 0.08, 0.108 + r() * 0.025, -0.13 + (r() - 0.5) * 0.06); return o; }), PAL.flamingo);
    },
    ends({ k }) { both((x, f) => k.add(lathe([[0.083 * f, 0], [0.083 * f, 0.0885], [0, 0.0885]], 8), PAL.chalk, { p: [x, 0, 0] })); },
  },
  electric: {
    leaf: '#C9B238', frame: PAL.plum,
    run({ k, h }, a, b) {
      const n = 5; many(k, Array.from({ length: n }, (_, i) => { const y = h * (0.16 + (i / (n - 1)) * 0.78); return pipe([[a, y, 0.018], [(a + b) / 2, y - 0.006 * (b - a), 0.018], [b, y, 0.018]], [0.0048, 0.0048, 0.0048], 3); }), '#9AA7AC');
      if (b - a > 0.5) { k.add(lathe([[0.014, 0], [0.012, h]], 5), PAL.plum); for (let i = 0; i < n; i++) k.add(lathe([[0.017, -0.012], [0.017, 0.012], [0, 0.014]], 5), PAL.chalk, { p: [0, h * (0.16 + (i / (n - 1)) * 0.78), 0.014] });
        const s = new Kit(), bolt: V2[] = [[0.012, 0.045], [-0.028, -0.006], [-0.003, -0.006], [-0.012, -0.045], [0.028, 0.008], [0.004, 0.008]]; decal(s, [[-0.075, -0.055], [0.075, -0.055], [0, 0.085]], PAL.citron); decal(s, bolt.map(([x, y]): V2 => [x * 0.85, y * 0.85 - 0.004]), PAL.plum, { p: [0, 0, 0.003] }); paste(k, s, { p: [0.25, h * 0.55, 0.032] }); paste(k, s, { p: [0.25, h * 0.55, 0.004], r: [0, Math.PI, 0] }); }
    },
    ends(w) { both((x, f) => { w.k.add(lathe([[0.024 * f, 0], [0.021 * f, w.h + 0.02], [0, w.h + 0.026]], 6, { phase: f }), PAL.plum, { p: [x, 0, 0] }); for (let i = 0; i < 5; i++) w.k.add(lathe([[0.03 * f, -0.014], [0.03 * f, 0.014]], 6), PAL.chalk, { p: [x, w.h * (0.16 + (i / 4) * 0.78), 0] }); }); },
  },
  heavy_timber: {
    leaf: '#6B5042', frame: '#4B4148',
    run({ k, h }, a, b) {
      const n = 4, gap = 0.05, H = (h - gap * n) / n; for (let i = 0; i < n; i++) { const y = gap + H / 2 + i * (H + gap); k.box(b - a, H, 0.12, TIES[(i * 2) % 3], { p: [(a + b) / 2, y, 0], top: '#8B6C57' }); for (const x of b - a > 0.5 ? [-0.36, 0.36] : [(a + b) / 2]) for (const s of [1, -1]) k.add(lathe([[0.02, 0], [0.012, 0.012], [0, 0.013]], 6), '#A9AFB2', { p: [x, y, s * 0.06], r: [s * Math.PI / 2, 0, 0] }); }
      if (b - a > 0.5) for (const s of [1, -1]) k.box(0.07, h - 0.02, 0.022, '#4B4148', { p: [0, h / 2 - 0.01, s * 0.07] });
    },
    ends(w) { both((x, f) => { w.k.box(0.15 * f, w.h + 0.015 * f, 0.15 * f, '#54404A', { p: [x, (w.h + 0.015) / 2, 0], top: '#6E5A60' }); }); },
  },
  rampart: {
    leaf: PAL.lagoon, frame: '#7E7A74',
    run({ k, h }, a, b) {
      k.box(b - a, 0.2, 0.3, '#A8A39A', { p: [(a + b) / 2, 0.1, 0], top: '#C9C4BA' }); k.box(b - a, 0.11, 0.2, '#D6D1C7', { p: [(a + b) / 2, h - 0.055, 0] }); k.box(b - a, 0.03, 0.206, PAL.flamingo, { p: [(a + b) / 2, h - 0.125, 0] });
      // Fins set edge-on to the crowd: a wall from the side, a picket of windows from the front.
      const n = Math.round((b - a) * 4); seg(a, b, n).forEach((x, i) => k.slab([[-0.15, 0.18], [0.15, 0.18], [0.085, h - 0.1], [-0.085, h - 0.1]], 0.075, i % 2 ? '#C4BFB5' : '#B4AFA6', { p: [x, 0, 0], r: [0, Math.PI / 2, 0] }));
      k.box(b - a, 0.05, 0.05, '#8E8A83', { p: [(a + b) / 2, h * 0.52, 0] });
    },
    ends(w) { both((x, f) => { w.k.add(lathe([[0.19 * f, 0], [0.165 * f, w.h + 0.02 * f], [0, w.h + 0.022 * f]], 8, { phase: Math.PI / 8 }), '#ABA69D', { p: [x, 0, 0], top: '#DDD8CE' }); w.k.add(lathe([[0.173 * f, w.h - 0.25], [0.173 * f, w.h - 0.2]], 8, { phase: Math.PI / 8 }), PAL.citron, { p: [x, 0, 0] }); }); },
  },
  tank_glass: {
    leaf: PAL.slate, frame: PAL.lagoonDark,
    run({ k, t, h }, a, b) {
      const x = (a + b) / 2, L = b - a; k.box(L, 0.17, 0.15, PAL.concrete, { p: [x, 0.085, 0.03] }); k.box(L, 0.035, 0.156, PAL.lagoon, { p: [x, 0.15, 0.03] }); t.sheet([[[a, 0.17, 0.012], [b, 0.17, 0.012], [b, h - 0.09, 0.012], [a, h - 0.09, 0.012]]], PAL.glass);
      k.box(L, 0.09, 0.12, PAL.lagoon, { p: [x, h - 0.045, 0.02], top: PAL.chalk }); k.add(rod([a, 0.3, 0.13], [b, 0.3, 0.13], 0.011, 4), PAL.timber); for (const px of seg(a, b, Math.max(1, Math.round(L * 2)))) k.add(rod([px, 0.16, 0.09], [px, 0.3, 0.13], 0.007, 3), STEEL);
    },
    ends(w) { both((x, f) => { w.k.box(0.075 * f, w.h + 0.02 * f, 0.075 * f, PAL.lagoonDark, { p: [x, (w.h + 0.02) / 2, 0], top: PAL.citron }); w.k.box(0.18 * f, 0.176 * f, 0.18 * f, PAL.concrete, { p: [x, 0.088 * f, 0] }); w.k.box(0.13 * f, 0.09, 0.13 * f, PAL.lagoon, { p: [x, w.h - 0.043, 0], top: PAL.chalk }); }); },
  },
};

const GAP = 0.235;
/** Every barrier wears the same gate, so a keeper's way in can be spotted from the air: lagoon frame, citron disc, a leaf in the barrier's own stuff. */
function gate(w: Works, id: BarrierId, f: Fence) {
  const { k, h } = w, H = id === 'moat' ? 0.4 : id === 'tank_glass' ? 0.72 : Math.max(0.36, Math.min(0.66, h));
  for (const s of [-1, 1]) k.box(0.045, H + 0.07, 0.075, PAL.lagoon, { p: [s * GAP, (H + 0.07) / 2, 0] });
  if (h > 0.36 || id === 'moat') k.box(GAP * 2 + 0.045, 0.045, 0.075, PAL.lagoon, { p: [0, H + 0.05, 0] });
  k.box(GAP * 2 - 0.06, H - 0.05, 0.03, f.leaf, { p: [0, H / 2 + 0.005, 0] });
  for (const s of [1, -1]) { const g = new Kit(), W = GAP * 2 - 0.06; decal(g, rect(W, 0.03, 0, H * 0.2), PAL.bone); decal(g, rect(W, 0.03, 0, H * 0.82), PAL.bone); g.sheet([wire([-W / 2 + 0.02, H * 0.22, 0], [W / 2 - 0.02, H * 0.8, 0], 0.015)], PAL.bone); g.box(0.045, 0.018, 0.02, PAL.plum, { p: [W / 2 - 0.05, H * 0.5, 0.01] }); paste(k, g, { p: [0, 0, s * 0.017], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  // Disc with a key cut out of it, both ways round.
  const low = id === 'split_rail', y = H + 0.145, dx = low ? -GAP : 0; k.add(lathe([[0, -0.012], [0.075, -0.012], [0.075, 0.012], [0, 0.012]], 12), PAL.citron, { p: [dx, y, 0], r: [Math.PI / 2, 0, 0] });
  for (const s of [1, -1]) { const g = new Kit(); decal(g, circle(0.026, -0.03, 0, 7), PAL.plum); decal(g, rect(0.062, 0.014, 0.018, 0), PAL.plum); decal(g, rect(0.012, 0.022, 0.04, -0.012), PAL.plum); paste(k, g, { p: [dx, y, s * 0.0135], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  if (h > H + 0.14 && id !== 'moat') { // what is left above a tall barrier's door
    if (id === 'tank_glass') { k.box(GAP * 2, h - H - 0.07, 0.05, PAL.lagoonDark, { p: [0, (h + H + 0.07) / 2, 0] }); for (const s of [-1, 1]) k.add(rod([s * 0.09, H + 0.1, 0.05], [s * 0.09, h, 0.05], 0.012, 4), PAL.chalk); many(k, Array.from({ length: 9 }, (_, i) => rod([-0.09, H + 0.26 + i * 0.16, 0.05], [0.09, H + 0.26 + i * 0.16, 0.05], 0.009, 3)), PAL.chalk); }
    else if (id === 'rampart') k.box(GAP * 2 + 0.04, h - H - 0.07, 0.16, '#B4AFA6', { p: [0, (h + H + 0.07) / 2, 0], top: '#D6D1C7' });
    else if (id === 'glass_wall') { k.box(GAP * 2, 0.026, 0.04, PAL.chalk, { p: [0, h - 0.013, 0] }); w.t.sheet([[[-GAP, H + 0.07, 0], [GAP, H + 0.07, 0], [GAP, h, 0], [-GAP, h, 0]]], PAL.glass); }
    else if (id === 'steel_mesh') { k.box(GAP * 2, h - H - 0.12, 0.03, f.frame, { p: [0, (h - 0.05 + H + 0.07) / 2, 0] }); k.sheet([[[-GAP, h - 0.05, 0], [GAP, h - 0.05, 0], [GAP, h, -0.1], [-GAP, h, -0.1]]], '#5F6D77'); }
    else k.box(GAP * 2, h - H - 0.07, 0.03, f.frame, { p: [0, (h + H + 0.07) / 2, 0] });
  }
  if (id === 'moat') { // a plank down into the ditch for the feed barrow
    for (const s of [1, -1]) k.sheet([[[-0.16, 0.05, s * 0.05], [0.16, 0.05, s * 0.05], [0.16, -0.64, s * 0.5], [-0.16, -0.64, s * 0.5]]], PAL.timber); k.box(GAP * 2, 0.05, 0.13, '#D5CDBF', { p: [0, 0.025, -0.018] });
  }
}

export function buildBarrier(id: BarrierId, gated: boolean): { k: Kit; t: Kit } {
  const w: Works = { k: new Kit(), t: new Kit(), h: barrierHeight(id) }, f = FENCES[id], r = seeded(id.length * 31 + id.charCodeAt(0));
  if (gated) { f.run(w, -0.5, -GAP, r); f.run(w, GAP, 0.5, r); gate(w, id, f); } else f.run(w, -0.5, 0.5, r);
  f.ends(w); return w;
}
