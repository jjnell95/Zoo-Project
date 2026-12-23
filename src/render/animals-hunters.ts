// Cats, the wolf, bears and the red panda. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, scatter, shade, stripe, type Paint, type RigBuilder, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';

/* ------------------------------------------------------------------ cats: one plan, five builds */
export interface Cat {
  L: number; H: number; D: number; W: number;    // trunk length, height at the shoulder, depth of chest, half width
  rump?: number; tuck: number;                   // hip height against shoulder, belly rise at the waist
  neck: V2; nr: number;                          // head joint, half depth of the neck
  S: number; nose?: number;                      // head length, muzzle length factor
  leg: number; paw: number;                      // half thickness of the forearm, half width of the paw
  tail: Ringy; ears?: number;
  coat: Paint; main: string; pale: string; dark: string; inner: string;
  body?: (s: Shape) => void; face?: (s: Shape, x: number, y: number, S: number) => void; arm?: (s: Shape) => void; thigh?: (s: Shape) => void; nape?: (s: Shape) => void;
  tailPaint: Paint; tail2Paint: Paint;
  tag?: string;
}
type Ringy = [number, number, number][];         // tail stations, the middle one is the second joint
export const CAT: Partial<Plan> = { run: 'bound', sleep: ['side', 'sternal', 'curl'], sit: 'dog', eat: 'gnaw', headDown: -0.35, walkNeck: -0.2, runNeck: -0.12, tail: 'sway', tailRun: 0.5, shy: 0.62, look: 1.1, waterline: 0.8, heave: 0.03, neckMax: 1.5 };
export function cat(b: RigBuilder, o: Cat): void {
  const { L, H, D, W, S } = o, a = -L / 2, e = L / 2, hr = H * (o.rump ?? 0.98), low = H - D, [hx, hy] = o.neck;
  b.part('torso', null, [0, H * 0.72, 0], s => {
    s.hull([[a, hr * 0.9, hr * 0.7, W * 0.3], [a + 0.09 * L, hr * 0.985, low + o.tuck * 1.25, W * 0.78], [a + 0.28 * L, hr, low + o.tuck, W * 0.92], [a + 0.55 * L, H * 0.955, low + o.tuck * 0.55, W * 0.97], [a + 0.78 * L, H, low, W], [a + 0.93 * L, H * 0.975, low + D * 0.08, W * 0.8], [e, H * 0.88, low + D * 0.36, W * 0.36]], o.coat);
    o.body?.(s);
  });
  b.part('neck', 'torso', [e - 0.15 * L, H * 0.78, 0], s => { s.limb([[e - 0.17 * L, H * 0.76, o.nr * 1.0, o.nr * 0.94], [(e - 0.1 * L + hx) / 2 + 0.02, (H * 0.8 + hy) / 2, o.nr * 1.02, o.nr * 0.84], [hx - 0.12 * S, hy, o.nr * 0.82, o.nr * 0.76]], o.coat, { seg: 7 }); o.nape?.(s); }, { tag: o.tag });
  b.part('head', 'neck', [hx - 0.2 * S, hy, 0], s => {
    const m = o.nose ?? 1;
    s.limb([[hx - 0.42 * S, hy + 0.04 * S, 0.22 * S, 0.22 * S], [hx - 0.14 * S, hy + 0.06 * S, 0.33 * S, 0.37 * S], [hx + 0.11 * S, hy + 0.02 * S, 0.3 * S, 0.3 * S, 0.32 * S], [hx + 0.24 * S, hy - 0.03 * S, 0.2 * S, 0.2 * S, 0.24 * S], [hx + (0.24 + 0.2 * m) * S, hy - 0.06 * S, 0.16 * S, 0.165 * S, 0.2 * S], [hx + (0.29 + 0.22 * m) * S, hy - 0.08 * S, 0.09 * S, 0.11 * S, 0.16 * S]],
      (q, i) => ((i > 2 && q > 50) || q > 115 ? o.pale : o.main), { seg: 8, caps: 'end' });
    const nx = hx + (0.295 + 0.22 * m) * S, ny = hy + 0.025 * S;
    s.sheet([[[nx - 0.02 * S, ny, 0.075 * S], [nx - 0.02 * S, ny, -0.075 * S], [nx + 0.012 * S, ny - 0.1 * S, 0]]], o.inner);   // nose leather
    s.gaze(hx + 0.19 * S, hy + 0.11 * S, 0.05 * S);
    o.face?.(s, hx, hy, S);
  }, { tag: o.tag });
  b.pair('ear', 'head', [hx - 0.16 * S, hy + 0.32 * S, 0.2 * S], s => s.leaf([hx - 0.16 * S, hy + 0.28 * S, 0.2 * S], [hx - 0.2 * S, hy + (0.28 + 0.24 * (o.ears ?? 1)) * S, 0.3 * S], 0.25 * S, [0.9, 0.1, 0.35], o.dark, o.pale, { broad: 0.62, foot: 0.9 }), { chiral: true });
  const mid = (o.tail.length - 1) >> 1;
  b.part('tail', 'torso', [o.tail[0][0] + 0.03 * L, o.tail[0][1], 0], s => s.limb(o.tail.slice(0, mid + 1), o.tailPaint, { seg: 5, caps: 'none' }));
  b.part('tail2', 'tail', [o.tail[mid][0], o.tail[mid][1], 0], s => s.limb(o.tail.slice(mid), o.tail2Paint, { seg: 5 }));
  pawLeg(b, 'front', { x: e - 0.17 * L, y: H * 0.72, k: H * 0.47, z: W * 0.66, top: D * 0.36, wide: W * 0.44, arm: o.leg * 1.2, bone: o.leg, paw: o.paw, up: o.main, low: o.main, mark: o.arm });
  pawLeg(b, 'hind', { x: a + 0.2 * L, y: hr * 0.72, k: H * 0.27, z: W * 0.66, top: D * 0.44, wide: W * 0.46, arm: o.leg * 1.2, bone: o.leg * 0.84, paw: o.paw * 0.95, up: o.main, low: o.main, mark: o.thigh });
  b.muzzle = [hx + (0.28 + 0.22 * (o.nose ?? 1)) * S, hy - 0.24 * S];
}

/* ---- lion ---- */
const SAND = '#D2A568', SAND_L = '#EFDDBC', MANE = '#7A4526', MANE_D = '#4A2B1E';
const lion: RigSpec = {
  size: 0.55, len: 2.2, young: 0.36, female: 0.88, plan: { ...CAT, chin: 0.5 },
  build(b) {
    const king = b.v.male && !b.v.young;
    cat(b, {
      L: 1.36, H: 1.12, D: 0.52, W: 0.225, tuck: 0.09, neck: [0.86, 1.2], nr: 0.18, S: 0.5, nose: 1.05, leg: 0.066, paw: 0.074,
      coat: shade('#C4935A', SAND, SAND_L, 30, 130), main: SAND, pale: SAND_L, dark: '#8A623C', inner: '#5C3A32',
      tail: [[-0.66, 0.98, 0.045], [-0.88, 0.72, 0.033], [-0.98, 0.45, 0.028], [-1.06, 0.3, 0.026], [-1.14, 0.25, 0.055], [-1.26, 0.24, 0.012]], tailPaint: SAND, tail2Paint: bands(SAND, MANE_D),
      tag: king ? 'king' : '',
      face: king ? (s, x, y, S) => s.limb([[x - 0.52 * S, y - 0.04 * S, 0.62 * S, 0.5 * S, 0.8 * S], [x - 0.26 * S, y + 0.02 * S, 0.68 * S, 0.58 * S, 0.86 * S], [x - 0.02 * S, y + 0.04 * S, 0.5 * S, 0.45 * S, 0.66 * S], [x + 0.1 * S, y + 0.02 * S, 0.3 * S, 0.28 * S, 0.34 * S]], bands(MANE, '#9A5F34', '#B9803F'), { seg: 9, caps: 'none' }) : undefined,
      nape: king ? s => s.limb([[0.2, 0.86, 0.24, 0.2, 0.2], [0.4, 0.92, 0.33, 0.27, 0.45], [0.6, 1.04, 0.37, 0.3, 0.5], [0.8, 1.14, 0.33, 0.28, 0.44]], bands('#8E5730', MANE_D, MANE), { seg: 9, caps: 'end' }) : undefined,
    });
  },
};

/* ---- tiger ---- */
const FLAME = '#D9803A', SNOWY = '#F6EEDF', INK = '#2A2022';
const tigerStripes: [V2[], number[]][] = [
  [[[-0.66, 1.0], [-0.6, 0.82], [-0.63, 0.62]], [0.05, 0.05, 0]], [[[-0.47, 1.04], [-0.42, 0.84], [-0.46, 0.6]], [0.06, 0.055, 0]], [[[-0.29, 1.03], [-0.25, 0.8], [-0.27, 0.56]], [0.04, 0.06, 0]], [[[-0.12, 1.0], [-0.08, 0.76], [-0.12, 0.54]], [0.06, 0.05, 0]],
  [[[0.06, 1.0], [0.08, 0.8], [0.04, 0.62]], [0.04, 0.055, 0]], [[[0.23, 1.02], [0.24, 0.76], [0.2, 0.5]], [0.06, 0.05, 0]], [[[0.41, 1.04], [0.4, 0.84], [0.44, 0.66]], [0.045, 0.055, 0]], [[[0.58, 0.98], [0.56, 0.8]], [0.05, 0.02]],
];
const tiger: RigSpec = {
  size: 0.6, len: 2.4, young: 0.34, female: 0.9, plan: { ...CAT, tailRest: 0.2 },
  build(b) {
    cat(b, {
      L: 1.5, H: 1.02, D: 0.5, W: 0.23, tuck: 0.07, neck: [0.96, 1.0], nr: 0.185, S: 0.52, nose: 0.7, leg: 0.068, paw: 0.078, ears: 0.9,
      coat: shade('#C76F2E', FLAME, SNOWY, 30, 115), main: FLAME, pale: SNOWY, dark: INK, inner: '#B5655A',
      body: s => { for (const [p, w] of tigerStripes) s.stamp(stripe(p, w), INK); },
      nape: s => { for (const x of [0.66, 0.8]) s.stamp(stripe([[x - 0.04, 1.24], [x + 0.03, 1.02], [x, 0.88]], [0.045, 0.045, 0]), INK); },
      arm: s => { for (const y of [0.74, 0.6]) s.stamp(stripe([[0.32, y + 0.02], [0.62, y - 0.02]], [0.05, 0.015]), INK); },
      thigh: s => { for (const [y, l] of [[0.8, 0.34], [0.65, 0.3], [0.5, 0.26]]) s.stamp(stripe([[-0.72, y], [-0.72 + l, y - 0.07]], [0.05, 0.02]), INK); },
      face: (s, x, y, S) => {
        for (const [u, v, l] of [[-0.02, 0.36, 0.14], [-0.14, 0.4, 0.17]]) s.stamp(stripe([[x + u * S, y + v * S], [x + (u - 0.02) * S, y + (v - l) * S]], [0.05 * S, 0.02 * S]), INK);
        s.stamp(stripe([[x - 0.1 * S, y + 0.06 * S], [x - 0.2 * S, y - 0.2 * S]], [0.055 * S, 0.02 * S]), INK).stamp(stripe([[x + 0.02 * S, y + 0.02 * S], [x - 0.04 * S, y - 0.2 * S]], [0.05 * S, 0.02 * S]), INK);
        s.stamp(blot(x + 0.18 * S, y + 0.23 * S, 0.055 * S, 4, 0.1), SNOWY);
      },
      tail: [[-0.72, 0.9, 0.05], [-0.92, 0.66, 0.042], [-1.02, 0.42, 0.04], [-1.14, 0.29, 0.038], [-1.28, 0.27, 0.036], [-1.42, 0.33, 0.022]], tailPaint: bands(FLAME, INK), tail2Paint: bands(FLAME, INK, INK),
    });
  },
};

/* ---- jaguar: the heaviest head and the shortest leg of the spotted cats ---- */
const GOLD = '#D9A047', EMBER = '#B97A33';
/** Broken ring with a darker middle and a dot. */
const rosette = (s: Shape, x: number, y: number, r: number, ring: string, mid: string, dot: boolean, how: { from?: 'side' | 'top'; min: number }) => { s.stamp(blot(x, y, r, 5, 0.12), ring, how).stamp(blot(x + 0.004, y, r * 0.56, 5, 0.1), mid, { ...how, lift: 1.8 }); if (dot) s.stamp(blot(x, y, r * 0.2, 3, 0.1), ring, { ...how, lift: 2.6 }); };
const jaguar: RigSpec = {
  size: 0.45, len: 1.8, young: 0.36, female: 0.88, plan: CAT,
  build(b) {
    cat(b, {
      L: 1.12, H: 0.74, D: 0.4, W: 0.19, tuck: 0.04, rump: 0.99, neck: [0.73, 0.78], nr: 0.155, S: 0.42, nose: 0.75, leg: 0.056, paw: 0.062, ears: 0.75,
      coat: shade('#C98C38', GOLD, SNOWY, 30, 130), main: GOLD, pale: SNOWY, dark: INK, inner: '#8C4F48',
      body: s => scatter({ flank: [[-0.46, 0.6], [-0.31, 0.63], [-0.36, 0.48], [-0.13, 0.62], [-0.2, 0.47], [0.05, 0.63], [-0.02, 0.48], [0.22, 0.61], [0.15, 0.46], [0.38, 0.62], [0.34, 0.47]], back: [[-0.41, 0.07], [-0.22, 0.06], [-0.03, 0.07], [0.15, 0.06], [0.33, 0.07]] }, (x, y, how, i) => rosette(s, x, y, how.from ? 0.056 : 0.075, INK, EMBER, i % 3 === 0 && !how.from, how)),
      nape: s => { for (const [x, y] of [[0.52, 0.8], [0.6, 0.68], [0.65, 0.84]]) s.stamp(blot(x, y, 0.036, 5), INK); },
      arm: s => { for (const [x, y] of [[0.32, 0.56], [0.43, 0.6], [0.36, 0.42], [0.44, 0.46]]) s.stamp(blot(x, y, 0.03, 5), INK); },
      thigh: s => { for (const [x, y] of [[-0.44, 0.6], [-0.32, 0.55], [-0.42, 0.45], [-0.3, 0.42], [-0.44, 0.34]]) s.stamp(blot(x, y, 0.034, 5), INK); },
      face: (s, x, y, S) => { for (const [u, v] of [[-0.05, 0.3], [-0.2, 0.2], [-0.12, 0.05], [-0.24, 0]]) s.stamp(blot(x + u * S, y + v * S, 0.045 * S, 4), INK); },
      tail: [[-0.54, 0.65, 0.04], [-0.7, 0.46, 0.034], [-0.78, 0.28, 0.032], [-0.88, 0.2, 0.03], [-0.99, 0.2, 0.026], [-1.07, 0.24, 0.015]], tailPaint: bands(GOLD, INK), tail2Paint: bands(GOLD, INK, INK),
    });
  },
};

/* ---- snow leopard: short legs, broad paws, and a tail as long as the rest of it ---- */
const FROST = '#C9C6BE', SMOKE = '#5B5757', ASH = '#A9A49C';
const snow_leopard: RigSpec = {
  size: 0.4, len: 1.55, young: 0.38, female: 0.92, plan: { ...CAT, tailRest: 0.15 },
  build(b) {
    cat(b, {
      L: 0.98, H: 0.64, D: 0.34, W: 0.17, tuck: 0.04, rump: 1.03, neck: [0.63, 0.66], nr: 0.13, S: 0.33, nose: 0.85, leg: 0.05, paw: 0.064, ears: 0.65,
      coat: shade('#BDB9B1', FROST, '#F3F0E9', 30, 120), main: FROST, pale: '#F3F0E9', dark: SMOKE, inner: '#9C7A74',
      body: s => scatter({ flank: [[-0.36, 0.53], [-0.18, 0.55], [-0.25, 0.4], [0.01, 0.54], [-0.06, 0.4], [0.2, 0.54], [0.13, 0.4], [0.35, 0.5]], back: [[-0.27, 0.065], [-0.08, 0.06], [0.11, 0.065], [0.29, 0.06]] }, (x, y, how) => rosette(s, x, y, how.from ? 0.054 : 0.076, SMOKE, ASH, false, how)),
      nape: s => { for (const [x, y] of [[0.46, 0.68], [0.52, 0.58]]) s.stamp(blot(x, y, 0.034, 5), SMOKE); },
      arm: s => { for (const [x, y] of [[0.28, 0.46], [0.36, 0.5], [0.32, 0.34]]) s.stamp(blot(x, y, 0.03, 5), SMOKE); },
      thigh: s => { for (const [x, y] of [[-0.36, 0.5], [-0.27, 0.42], [-0.38, 0.36]]) s.stamp(blot(x, y, 0.036, 5), SMOKE); },
      face: (s, x, y, S) => { for (const [u, v] of [[-0.06, 0.3], [-0.2, 0.16], [-0.14, 0]]) s.stamp(blot(x + u * S, y + v * S, 0.045 * S, 4), SMOKE); },
      tail: [[-0.47, 0.6, 0.05], [-0.62, 0.45, 0.056], [-0.72, 0.28, 0.06], [-0.84, 0.17, 0.064], [-1.02, 0.12, 0.066], [-1.2, 0.17, 0.062], [-1.33, 0.29, 0.04]], tailPaint: bands(FROST, SMOKE, FROST), tail2Paint: bands(FROST, SMOKE, FROST, SMOKE),
    });
  },
};

/* ---- cheetah: a greyhound's frame, a small round head ---- */
const STRAW = '#DDB26C';
const cheetah: RigSpec = {
  size: 0.38, len: 1.5, young: 0.4, plan: { ...CAT, tail: 'counter', stride: 1.15, walkNeck: -0.1 },
  build(b) {
    cat(b, {
      L: 0.92, H: 0.82, D: 0.32, W: 0.125, tuck: 0.12, rump: 0.99, neck: [0.6, 0.93], nr: 0.092, S: 0.25, nose: 0.75, leg: 0.034, paw: 0.038, ears: 0.8,
      coat: shade(STRAW, STRAW, SNOWY, 30, 125), main: STRAW, pale: SNOWY, dark: INK, inner: INK,
      body: s => { const flank: V2[] = [], back: V2[] = []; for (let c = 0; c < 9; c++) { const x = -0.4 + c * 0.098, up = (c % 2) * 0.036; for (let q = 0; q < 3; q++) if (0.745 - q * 0.078 - up > 0.55) flank.push([x, 0.745 - q * 0.078 - up]); back.push([x, c % 2 ? 0.028 : 0.062]); } scatter({ flank, back }, (x, y, how) => s.stamp(blot(x, y, 0.0215, 4, 0.12), INK, how)); },
      nape: s => { for (const [x, y] of [[0.4, 0.86], [0.46, 0.76], [0.51, 0.9]]) s.stamp(blot(x, y, 0.02, 4), INK); },
      arm: s => { for (const [x, y] of [[0.26, 0.66], [0.33, 0.6], [0.28, 0.53], [0.29, 0.44]]) s.stamp(blot(x, y, 0.019, 4), INK); },
      thigh: s => { for (const [x, y] of [[-0.35, 0.68], [-0.26, 0.64], [-0.34, 0.56], [-0.24, 0.52], [-0.36, 0.44], [-0.27, 0.42]]) s.stamp(blot(x, y, 0.02, 4), INK); },
      face: (s, x, y, S) => { s.stamp(stripe([[x + 0.17 * S, y + 0.12 * S], [x + 0.29 * S, y - 0.02 * S], [x + 0.36 * S, y - 0.2 * S]], [0.04 * S, 0.055 * S, 0.05 * S]), INK); },
      tail: [[-0.44, 0.73, 0.032], [-0.58, 0.56, 0.026], [-0.66, 0.38, 0.026], [-0.76, 0.27, 0.027], [-0.88, 0.23, 0.028], [-0.98, 0.25, 0.028], [-1.06, 0.29, 0.02]], tailPaint: STRAW, tail2Paint: bands(STRAW, INK, STRAW, INK),
    });
  },
};

/* ------------------------------------------------------------------ gray wolf */
const PEWTER = '#98928A', PEWTER_D = '#474341', OAT = '#E3D8C3';
const gray_wolf: RigSpec = {
  size: 0.36, len: 1.4, young: 0.36, female: 0.93,
  plan: { run: 'gallop', walk: 'lateral', eat: 'gnaw', sleep: ['curl', 'sternal'], sit: 'dog', headDown: -0.35, walkNeck: -0.28, runNeck: -0.25, tail: 'sway', tailRun: 0.6, shy: 0.55, look: 1.1, heave: 0.015, waterline: 0.8 },
  build(b) {
    b.part('torso', null, [0, 0.6, 0], s => s.hull([[-0.45, 0.72, 0.57, 0.05], [-0.38, 0.8, 0.5, 0.115], [-0.18, 0.81, 0.48, 0.13], [0.08, 0.8, 0.43, 0.145], [0.28, 0.84, 0.38, 0.145], [0.41, 0.79, 0.42, 0.115], [0.49, 0.66, 0.5, 0.05]], shade(PEWTER_D, PEWTER, OAT, 40, 125)));
    b.part('neck', 'torso', [0.31, 0.65, 0], s => { s.limb([[0.24, 0.66, 0.12, 0.11], [0.42, 0.73, 0.145, 0.13], [0.56, 0.83, 0.13, 0.12], [0.63, 0.87, 0.085, 0.085]], shade(PEWTER_D, PEWTER, OAT, 40, 115), { seg: 7 }); });
    b.part('head', 'neck', [0.6, 0.88, 0], s => {
      s.limb([[0.54, 0.895, 0.085, 0.115], [0.65, 0.9, 0.108, 0.108], [0.745, 0.868, 0.08, 0.076], [0.8, 0.848, 0.054, 0.05], [0.93, 0.815, 0.042, 0.037], [0.955, 0.808, 0.024, 0.026]], (a, i) => (a > 95 ? '#EFE7D6' : i > 1 && a < 50 ? '#6E6863' : a < 50 ? PEWTER_D : PEWTER), { seg: 8, caps: 'end' });
      s.box(0.026, 0.028, 0.032, INK, [0.952, 0.836, 0]).gaze(0.742, 0.906, 0.014);
    });
    b.pair('ear', 'head', [0.6, 0.985, 0.055], s => s.leaf([0.6, 0.975, 0.055], [0.58, 1.1, 0.075], 0.085, [0.9, 0, 0.4], PEWTER_D, OAT, { broad: 0.3, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.43, 0.7, 0], s => s.limb([[-0.41, 0.72, 0.032], [-0.52, 0.58, 0.052], [-0.57, 0.42, 0.058]], shade(PEWTER_D, PEWTER, OAT, 70, 120), { seg: 6, caps: 'none' }));
    b.part('tail2', 'tail', [-0.57, 0.42, 0], s => s.limb([[-0.57, 0.43, 0.058], [-0.585, 0.29, 0.042], [-0.585, 0.19, 0.01]], bands(PEWTER, INK), { seg: 6 }));
    pawLeg(b, 'front', { x: 0.31, y: 0.6, k: 0.39, z: 0.085, top: 0.12, wide: 0.06, arm: 0.042, bone: 0.029, paw: 0.034, toe: 1.7, up: bands(PEWTER, PEWTER, OAT), low: OAT });
    pawLeg(b, 'hind', { x: -0.28, y: 0.62, k: 0.225, z: 0.085, top: 0.135, wide: 0.06, arm: 0.044, bone: 0.027, paw: 0.033, toe: 1.7, up: bands(PEWTER, PEWTER, PEWTER, OAT), low: OAT });
    b.muzzle = [0.955, 0.775];
  },
};

/* ------------------------------------------------------------------ bears */
interface Bear {
  hull: Parameters<Shape['hull']>[0]; coat: Paint;
  neck: Parameters<Shape['limb']>[0]; neckPaint: Paint; neckAt: V3;
  head: Parameters<Shape['limb']>[0]; headPaint: Paint; headAt: V3;
  eye: [number, number, number]; ear: [V3, V3, number, string, string]; nose: V3; ns: number; face?: (s: Shape) => void;
  front: [number, number, number, number]; hind: [number, number, number, number];     // x, y, z, middle joint
  leg: number; paw: number; top: number; arms: Paint; legs: Paint; armLow: Paint; legLow: Paint; tail: [V3, V3, number, string]; muzzle: V2;
}
const BEAR: Partial<Plan> = { run: 'gallop', eat: 'gnaw', sleep: ['side', 'sternal'], sit: 'dog', headDown: -0.7, walkNeck: -0.15, runNeck: -0.05, tail: 'still', tailRun: 0, heave: 0.055, stride: 1.05, waterline: 0.82, shy: 0.45, look: 1 };
function bear(b: RigBuilder, o: Bear): void {
  b.part('torso', null, [0, o.front[1], 0], s => s.hull(o.hull, o.coat));
  b.part('neck', 'torso', o.neckAt, s => s.limb(o.neck, o.neckPaint, { seg: 7 }));
  b.part('head', 'neck', o.headAt, s => { s.limb(o.head, o.headPaint, { seg: 8, caps: 'end' }).box(o.ns, o.ns * 0.9, o.ns * 1.3, INK, o.nose).gaze(...o.eye); o.face?.(s); });
  b.pair('ear', 'head', [o.ear[0][0], o.ear[0][1], o.ear[0][2]], s => s.leaf(o.ear[0], o.ear[1], o.ear[2], [0.9, 0, 0.45], o.ear[3], o.ear[4], { broad: 0.62, foot: 0.95 }), { chiral: true });
  b.part('tail', 'torso', o.tail[0], s => s.limb([[o.tail[0][0], o.tail[0][1], o.tail[2]], [o.tail[1][0], o.tail[1][1], o.tail[2] * 0.3]], o.tail[3], { seg: 5 }));
  pawLeg(b, 'front', { x: o.front[0], y: o.front[1], z: o.front[2], k: o.front[3], top: o.top, arm: o.leg * 1.25, bone: o.leg, paw: o.paw, toe: 1.7, up: o.arms, low: o.armLow, foot: 0.02 });
  pawLeg(b, 'hind', { x: o.hind[0], y: o.hind[1], z: o.hind[2], k: o.hind[3], top: o.top * 1.1, arm: o.leg * 1.3, bone: o.leg * 1.02, paw: o.paw * 0.95, toe: 1.8, flat: true, up: o.legs, low: o.legLow });
  b.muzzle = o.muzzle;
}
const UMBRE = '#7E5232', UMBRE_D = '#5A3823', UMBRE_L = '#A87A4C';
const brown_bear: RigSpec = {
  size: 0.52, len: 2.05, young: 0.36, female: 0.86, plan: BEAR,
  build(b) {
    bear(b, {
      hull: [[-0.72, 0.8, 0.6, 0.08], [-0.63, 0.98, 0.46, 0.24], [-0.34, 1.02, 0.4, 0.3], [0.02, 1.02, 0.37, 0.32], [0.3, 1.18, 0.38, 0.29, 0.45], [0.5, 1.1, 0.42, 0.24], [0.66, 0.86, 0.54, 0.11]], coat: shade(UMBRE_L, UMBRE, UMBRE_D, 30, 115),
      neck: [[0.42, 0.84, 0.23, 0.2], [0.68, 0.95, 0.2, 0.17]], neckPaint: UMBRE, neckAt: [0.44, 0.84, 0],
      head: [[0.6, 1.0, 0.13, 0.15], [0.74, 1.0, 0.185, 0.175], [0.87, 0.94, 0.14, 0.125], [0.94, 0.89, 0.085, 0.08], [1.1, 0.85, 0.066, 0.062], [1.13, 0.845, 0.04, 0.045]], headPaint: (_, i) => (i > 2 ? UMBRE_L : UMBRE), headAt: [0.66, 0.96, 0],
      eye: [0.9, 0.975, 0.018], ear: [[0.7, 1.09, 0.115], [0.68, 1.22, 0.16], 0.125, UMBRE_D, UMBRE_L], nose: [1.12, 0.88, 0], ns: 0.045,
      front: [0.38, 0.78, 0.17, 0.46], hind: [-0.42, 0.74, 0.17, 0.42], leg: 0.085, paw: 0.088, top: 0.2, arms: bands(UMBRE, UMBRE, UMBRE_D), legs: bands(UMBRE, UMBRE, UMBRE_D), armLow: UMBRE_D, legLow: UMBRE_D, tail: [[-0.68, 0.84, 0], [-0.79, 0.76, 0], 0.05, UMBRE_D], muzzle: [1.12, 0.79],
    });
  },
};
const IVORY = '#F1E9D3', IVORY_D = '#DACFB2';
const polar_bear: RigSpec = {
  size: 0.6, len: 2.4, young: 0.3, female: 0.82, plan: { ...BEAR, waterline: 0.86, walkNeck: -0.25 },
  build(b) {
    bear(b, {
      hull: [[-0.86, 0.92, 0.68, 0.08], [-0.76, 1.16, 0.52, 0.26], [-0.42, 1.22, 0.46, 0.33], [0, 1.14, 0.42, 0.35], [0.36, 1.12, 0.42, 0.31], [0.58, 1.04, 0.47, 0.24], [0.74, 0.88, 0.58, 0.1]], coat: shade('#FBF6E8', IVORY, IVORY_D, 30, 120),
      neck: [[0.38, 0.8, 0.27, 0.24], [0.66, 0.87, 0.25, 0.21], [0.86, 0.95, 0.18, 0.155], [1.0, 1.0, 0.135, 0.12]], neckPaint: IVORY, neckAt: [0.48, 0.82, 0],
      head: [[0.84, 1.03, 0.14, 0.15], [0.98, 1.04, 0.205, 0.19], [1.14, 0.99, 0.165, 0.148], [1.25, 0.94, 0.122, 0.108], [1.41, 0.875, 0.098, 0.088], [1.45, 0.86, 0.062, 0.066]], headPaint: (_, i) => (i > 2 ? IVORY_D : IVORY), headAt: [0.9, 1.0, 0],
      eye: [1.17, 1.04, 0.021], ear: [[0.93, 1.15, 0.13], [0.91, 1.27, 0.175], 0.125, IVORY_D, '#8F8371'], nose: [1.445, 0.91, 0], ns: 0.062,
      front: [0.44, 0.8, 0.19, 0.48], hind: [-0.5, 0.84, 0.19, 0.46], leg: 0.098, paw: 0.112, top: 0.23, arms: IVORY, legs: IVORY, armLow: bands(IVORY, IVORY_D), legLow: bands(IVORY, IVORY_D), tail: [[-0.82, 0.96, 0], [-0.94, 0.86, 0], 0.055, IVORY_D], muzzle: [1.45, 0.79],
    });
  },
};
const COAL = '#2A2529', RICE = '#F3EFE6';
const giant_panda: RigSpec = {
  size: 0.4, len: 1.6, young: 0.3, plan: { ...BEAR, eat: 'hold', sit: 'upright', rear: 0.6, hand: [0.7, 0.62, 0.05], heave: 0.08, sleep: ['side', 'prone'] },
  build(b) {
    bear(b, {
      hull: [[-0.56, 0.6, 0.42, 0.08], [-0.48, 0.76, 0.3, 0.23], [-0.22, 0.82, 0.25, 0.29], [0.06, 0.82, 0.24, 0.29], [0.2, 0.82, 0.25, 0.275], [0.4, 0.78, 0.29, 0.21], [0.52, 0.66, 0.4, 0.1]], coat: (a, i) => (i > 2 ? COAL : a > 125 ? '#DAD3C6' : RICE),
      neck: [[0.34, 0.64, 0.17, 0.165], [0.54, 0.75, 0.175, 0.17]], neckPaint: RICE, neckAt: [0.36, 0.64, 0],
      head: [[0.46, 0.8, 0.16, 0.18], [0.57, 0.81, 0.2, 0.215], [0.69, 0.77, 0.165, 0.165], [0.76, 0.735, 0.09, 0.09], [0.86, 0.715, 0.07, 0.068], [0.885, 0.71, 0.04, 0.045]], headPaint: RICE, headAt: [0.5, 0.77, 0],
      eye: [0.735, 0.81, 0.016], ear: [[0.52, 0.93, 0.135], [0.5, 1.06, 0.19], 0.145, COAL, COAL], nose: [0.88, 0.745, 0], ns: 0.042,
      face: s => { s.stamp(stripe([[0.745, 0.85], [0.7, 0.79], [0.675, 0.72]], [0.04, 0.075, 0.03]), COAL, { eps: 0.006 }); },
      front: [0.29, 0.58, 0.16, 0.34], hind: [-0.32, 0.56, 0.16, 0.32], leg: 0.078, paw: 0.08, top: 0.16, arms: COAL, legs: bands(RICE, COAL), armLow: COAL, legLow: COAL, tail: [[-0.54, 0.6, 0], [-0.62, 0.52, 0], 0.045, RICE], muzzle: [0.88, 0.655],
    });
  },
};

/* ------------------------------------------------------------------ red panda */
const RUST = '#B4532B', RUST_D = '#7E3520', CREAMY = '#F4E6D0';
const red_panda: RigSpec = {
  size: 0.26, len: 1.04, young: 0.4,
  plan: { run: 'bound', eat: 'hold', hand: [0.27, 0.27, 0.03], sleep: ['curl', 'prone'], sit: 'upright', rear: 0.65, headDown: -0.3, walkNeck: 0, tail: 'sway', tailRest: 0.25, tailRun: 0.6, heave: 0.05, shy: 0.45, neckMax: 1.2 },
  build(b) {
    b.part('torso', null, [0, 0.24, 0], s => s.hull([[-0.23, 0.27, 0.18, 0.035], [-0.19, 0.335, 0.135, 0.085], [-0.05, 0.345, 0.12, 0.1], [0.09, 0.33, 0.125, 0.095], [0.18, 0.31, 0.145, 0.07], [0.23, 0.26, 0.19, 0.03]], shade('#C9683A', RUST, COAL, 40, 105)));
    b.part('neck', 'torso', [0.16, 0.26, 0], s => s.limb([[0.13, 0.26, 0.085, 0.07], [0.24, 0.32, 0.075, 0.07]], shade(RUST, RUST, COAL, 50, 120)));
    b.part('head', 'neck', [0.22, 0.32, 0], s => {
      s.limb([[0.19, 0.335, 0.062, 0.072], [0.255, 0.335, 0.085, 0.098], [0.315, 0.32, 0.07, 0.074], [0.345, 0.305, 0.04, 0.042], [0.385, 0.297, 0.03, 0.03]], (a, i) => (i > 2 || (i > 1 && a > 100) ? CREAMY : a > 110 ? COAL : RUST), { seg: 8, caps: 'end' });
      // The mask: pale cheeks and brows, a russet tear track between them.
      s.stamp([[0.31, 0.335], [0.345, 0.3], [0.32, 0.265], [0.27, 0.27], [0.255, 0.315]], CREAMY).stamp(blot(0.312, 0.385, 0.016, 4, 0.05), CREAMY).stamp(stripe([[0.325, 0.345], [0.305, 0.3], [0.285, 0.262]], [0.012, 0.022, 0.014]), RUST_D, { lift: 1.8 });
      s.box(0.016, 0.016, 0.022, INK, [0.388, 0.312, 0]).gaze(0.33, 0.343, 0.009);
    });
    b.pair('ear', 'head', [0.24, 0.4, 0.058], s => s.leaf([0.24, 0.395, 0.058], [0.225, 0.478, 0.105], 0.075, [0.9, 0, 0.3], CREAMY, '#5C2A1C', { broad: 0.35, foot: 1 }), { chiral: true });
    b.part('tail', 'torso', [-0.21, 0.27, 0], s => s.limb([[-0.19, 0.275, 0.034], [-0.28, 0.25, 0.05], [-0.33, 0.225, 0.054], [-0.38, 0.195, 0.055]], bands(RUST, '#DDA06A', RUST), { seg: 6, caps: 'none' }));
    b.part('tail2', 'tail', [-0.38, 0.195, 0], s => s.limb([[-0.375, 0.197, 0.055], [-0.42, 0.175, 0.055], [-0.47, 0.158, 0.054], [-0.52, 0.148, 0.052], [-0.57, 0.145, 0.048], [-0.64, 0.155, 0.014]], bands('#DDA06A', RUST, '#DDA06A', RUST, RUST_D), { seg: 6 }));
    pawLeg(b, 'front', { x: 0.13, y: 0.22, k: 0.135, z: 0.06, top: 0.06, wide: 0.04, arm: 0.034, bone: 0.028, paw: 0.03, toe: 1.5, up: COAL, low: COAL });
    pawLeg(b, 'hind', { x: -0.14, y: 0.23, k: 0.13, z: 0.062, top: 0.075, wide: 0.045, arm: 0.036, bone: 0.028, paw: 0.029, toe: 1.7, flat: true, up: bands(RUST, COAL), low: COAL });
    b.muzzle = [0.385, 0.27];
  },
};

export const HUNTERS: Partial<Record<SpeciesId, RigSpec>> = { lion, tiger, jaguar, snow_leopard, cheetah, gray_wolf, brown_bear, polar_bear, giant_panda, red_panda };
