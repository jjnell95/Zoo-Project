// Cats, the wolf, bears and the red panda. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad, scatter, shade, stripe, type Paint, type RigBuilder, type Ring, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';

/* ------------------------------------------------------------------ cats: one plan, five builds */
export interface Cat {
  L: number; H: number; D: number; W: number;    // trunk length, height at the shoulder, depth of chest, half width
  rump?: number; tuck: number;                   // hip height against shoulder, belly rise at the waist
  neck: V2; nr: number;                          // head joint, half depth of the neck
  S: number; nose?: number;                      // head length, muzzle length factor
  leg: number; paw: number;                      // half thickness of the forearm, half width of the paw
  tail: Ringy; ears?: number; tufts?: boolean; pawColor?: string;
  coat: Paint; main: string; pale: string; dark: string; inner: string;
  body?: (s: Shape) => void; face?: (s: Shape, x: number, y: number, S: number) => void; arm?: (s: Shape) => void; thigh?: (s: Shape) => void; nape?: (s: Shape) => void;
  tailPaint: Paint; tail2Paint: Paint; iris?: string; leather?: string;
  tag?: string;
}
type Ringy = [number, number, number][];         // tail stations, the middle one is the second joint
export const CAT: Partial<Plan> = { run: 'bound', sleep: ['side', 'sternal', 'curl'], sit: 'dog', eat: 'gnaw', headDown: -0.35, walkNeck: -0.2, runNeck: -0.12, tail: 'sway', tailRun: 0.5, shy: 0.62, look: 1.1, waterline: 0.8, heave: 0.03, neckMax: 1.5 };
/** The color of the paw itself, when a leg is painted in stretches. */
const hue = (low: Paint): string => (typeof low === 'string' ? low : low(0, 2));
/** A small dark eye set into the side of a broad face, looking a little forward. */
const peer = (s: Shape, x: number, y: number, r: number, iris = '#3B2215', lid = '#17100F'): Shape => { const z = s.reach(x, y, 0, [0, 0, 1]); return s.orb(x, y, z > 0 ? z : r, r * 1.08, [0.42, 0.1, 0.9], iris, lid, 0.66, 0.3); };
/** The nose of a bear or a dog: a round black button, set on whatever muzzle it is given. */
const button = (s: Shape, x: number, y: number, n: number): Shape => { const out = s.reach(x - n * 2, y, 0.001, [1, 0, 0]); nosePad(s, out > 0 ? x - n * 2 + out - n * 0.1 : x, y, n * 0.74, 0.72); return s; };
export function cat(b: RigBuilder, o: Cat): void {
  const { L, H, D, W, S } = o, a = -L / 2, e = L / 2, hr = H * (o.rump ?? 0.98), low = H - D, [hx, hy] = o.neck;
  b.part('torso', null, [0, H * 0.72, 0], s => {
    s.hull([[a, hr * 0.9, hr * 0.7, W * 0.3], [a + 0.09 * L, hr * 0.985, low + o.tuck * 1.25, W * 0.78], [a + 0.28 * L, hr, low + o.tuck, W * 0.92], [a + 0.55 * L, H * 0.955, low + o.tuck * 0.55, W * 0.97], [a + 0.78 * L, H, low, W], [a + 0.93 * L, H * 0.975, low + D * 0.08, W * 0.8], [e, H * 0.88, low + D * 0.36, W * 0.36]], o.coat);
    o.body?.(s);
  }, { tag: o.tag });
  b.part('neck', 'torso', [e - 0.15 * L, H * 0.78, 0], s => { s.limb([[e - 0.17 * L, H * 0.76, o.nr * 1.0, o.nr * 0.94], [(e - 0.1 * L + hx) / 2 + 0.02, (H * 0.8 + hy) / 2, o.nr * 1.02, o.nr * 0.84], [hx - 0.12 * S, hy, o.nr * 0.82, o.nr * 0.76]], o.coat, { seg: 7 }); o.nape?.(s); }, { tag: o.tag });
  b.part('head', 'neck', [hx - 0.2 * S, hy, 0], s => {
    const m = o.nose ?? 1;
    s.limb([[hx - 0.42 * S, hy + 0.04 * S, 0.22 * S, 0.22 * S], [hx - 0.14 * S, hy + 0.06 * S, 0.33 * S, 0.37 * S], [hx + 0.11 * S, hy + 0.02 * S, 0.3 * S, 0.3 * S, 0.32 * S], [hx + 0.24 * S, hy - 0.03 * S, 0.2 * S, 0.2 * S, 0.24 * S], [hx + (0.24 + 0.2 * m) * S, hy - 0.06 * S, 0.16 * S, 0.165 * S, 0.2 * S], [hx + (0.29 + 0.22 * m) * S, hy - 0.08 * S, 0.09 * S, 0.11 * S, 0.16 * S]],
      (q, i) => ((i > 2 && q > 50) || q > 115 ? o.pale : o.main), { seg: 8, caps: 'end' });
    const nx = hx + (0.295 + 0.22 * m) * S, ny = hy + 0.025 * S;
    // The nose: a broad dark cushion on the end of the muzzle, the line under it, and the corners of the mouth. Without them a cat is a lizard.
    s.limb([[nx - 0.1 * S, ny - 0.012 * S, 0.022 * S, 0.05 * S], [nx - 0.03 * S, ny - 0.016 * S, 0.048 * S, 0.1 * S], [nx + 0.022 * S, ny - 0.04 * S, 0.052 * S, 0.082 * S], [nx + 0.036 * S, ny - 0.07 * S, 0.018 * S, 0.026 * S]], o.leather ?? '#4A2726', { seg: 7 });
    s.sheet([[[nx + 0.03 * S, ny - 0.08 * S, 0.011 * S], [nx + 0.03 * S, ny - 0.08 * S, -0.011 * S], [nx + 0.022 * S, ny - 0.165 * S, -0.011 * S], [nx + 0.022 * S, ny - 0.165 * S, 0.011 * S]]], '#4A2726');
    // Dark lids, iris and pupil. The upper lid follows the brow.
    s.stamp(stripe([[hx+.033*S,hy+.164*S],[hx+.155*S,hy+.159*S],[hx+.226*S,hy+.126*S],[hx+.269*S,hy+.064*S]],
      [.006*S,.045*S,.039*S,.004*S]),'#39251C',{eps:.006*S});
    s.gaze(hx+.177*S,hy+.113*S,.058*S,'#251915')
     .gaze(hx+.184*S,hy+.11*S,.041*S,o.iris ?? '#C88C3D')
     .gaze(hx+.19*S,hy+.112*S,.026*S);
    o.face?.(s, hx, hy, S);
    if (s.fine) for (const z of [-1,1]) {
      // Whisker pads flank the nose, on either side of the philtrum.
      s.limb([[nx-.256*S,hy-.127*S,.078*S,.064*S],[nx-.122*S,hy-.114*S,.108*S,.099*S],
        [nx-.01*S,hy-.13*S,.091*S,.072*S],[nx+.021*S,hy-.155*S,.039*S,.037*S]],
        a => a>135 ? '#AB8B6D' : o.pale, {z:z*.093*S,seg:6});
      for(let i=0; i<5; i++) {
        const x=nx-(.048+.035*i)*S,y=hy-(.112+.024*Math.sin(i*2))*S;
        const p: V3 = [x,y,z*(.154+.032*Math.sin(i*.68))*S];
        s.stud(p, [.24,.03,z], .009*S,.01*S,'#4B3528',{sides:5});
        const t: V3 = [x+(.17-i*.062)*S,y-(.023+.081*Math.abs(i-2))*S,z*(.42+.036*Math.cos(i*4))*S];
        s.sheet([[p,[p[0]-.004*S,p[1]+.005*S,p[2]],t]],'#E5D6B9');
      }
      for(let j=0; j<6; j++) {
        const x=hx+(.113-.013*j)*S,y=hy-(.04+j*.033)*S;
        s.lock([x,y,z*(.315-.009*j)*S],[x-(.235+.063*Math.sin(j*3))*S,y-(.091+.039*j)*S,z*(.366-.006*j)*S],.091*S,[.21,-.26,z],j<2 ? o.main : o.pale,o.pale);
      }
    }
    for (const z of [1, -1]) s.tube([[hx + (0.25 + 0.18 * m) * S, hy - 0.13 * S, 0.09 * S * z], [hx + (0.236 + 0.18 * m) * S, hy - 0.286 * S, 0.076 * S * z]], [0.033 * S, 0.005 * S], '#F7F0DE', 4);      // eyeteeth, out of sight until it yawns
  }, { tag: o.tag });
  const m0 = o.nose ?? 1; b.part('jaw', 'head', [hx + 0.02 * S, hy - 0.16 * S, 0], s => s.limb([[hx - 0.02 * S, hy - 0.215 * S, 0.075 * S, 0.17 * S], [hx + (0.18 + 0.08 * m0) * S, hy - 0.245 * S, 0.062 * S, 0.135 * S], [hx + (0.25 + 0.19 * m0) * S, hy - 0.245 * S, 0.04 * S, 0.085 * S]], a => (a < 38 ? '#A2504E' : o.pale), { seg: 7 }));
  b.pair('ear', 'head', [hx - 0.16 * S, hy + 0.32 * S, 0.2 * S], s => {
    s.leaf([hx - 0.15 * S, hy + 0.244 * S, 0.203 * S], [hx - 0.215 * S, hy + (0.255 + 0.217 * (o.ears ?? 1)) * S, 0.306 * S], (o.ears && o.ears > 1.9 ? .416 : .242) * S, [0.86, 0.28, 0.47], o.dark, o.inner, { broad: o.tufts ? 0.25 : 0.62, foot: 0.9 });
    if (o.tufts) s.tube([[hx - 0.196 * S, hy + 0.54 * S, 0.28 * S], [hx - 0.21 * S, hy + 0.67 * S, 0.31 * S], [hx - 0.27 * S, hy + 0.92 * S, 0.36 * S]], [0.048 * S, 0.039 * S, 0.001 * S], INK, 5);
  }, { chiral: true });
  const mid = (o.tail.length - 1) >> 1;
  // The two halves share one cross-section at the bend. In a tight
  // curl even a slight difference in their tangents used to open a gap.
  const tailBands: Paint = (a, i) => {
    const dye = i < mid ? o.tailPaint : o.tail2Paint;
    return typeof dye === 'string' ? dye : dye(a, i < mid ? i : i - mid);
  };
  b.part('tail', 'torso', [o.tail[0][0] + 0.03 * L, o.tail[0][1], 0], s => s.limb(o.tail, tailBands, { span: [0, mid], seg: 5, bends: 2, caps: 'none' }));
  b.part('tail2', 'tail', [o.tail[mid][0], o.tail[mid][1], 0], s => s.limb(o.tail, tailBands, { span: [mid, o.tail.length - 1], seg: 5, bends: 2, caps: 'end' }));
  pawLeg(b, 'front', { x: e - 0.17 * L, y: H * 0.72, k: H * 0.47, z: W * 0.66, top: D * 0.36, wide: W * 0.44, arm: o.leg * 1.2, bone: o.leg, paw: o.paw, up: o.main, low: o.pawColor ?? o.main, mark: o.arm, toes: o.pawColor ?? o.main, toe: 1.37 });
  pawLeg(b, 'hind', { x: a + 0.2 * L, y: hr * 0.72, k: H * 0.27, z: W * 0.66, top: D * 0.44, wide: W * 0.46, arm: o.leg * 1.2, bone: o.leg * 0.84, paw: o.paw * 0.95, up: o.main, low: o.pawColor ?? o.main, mark: o.thigh, toes: o.pawColor ?? o.main, toe: 1.37 });
  b.muzzle = [hx + (0.28 + 0.22 * (o.nose ?? 1)) * S, hy - 0.24 * S];
}

/* ---- lion ---- */
const SAND = '#D9A862', SAND_L = '#F3E2C0', MANE = '#8A4A22', MANE_D = '#532C1A', MANE_L = '#B5702F';
/** Locks set round a head or a neck. Each row: where it is rooted along x, half height and half width of the ring it springs from, how far back and out the tips reach, how many, how wide, colours. */
const ruff = (s: Shape, cy: number, rows: { x: number; y?: number; h: number; w: number; low?: number; back: number; out: number; drop: number; n: number; wide: number; c: string[]; tip?: string; from?: number }[]) => rows.forEach((r, j) => {
  for (let i = 0; i < r.n; i++) { const a = (r.from ?? 0) + ((i + .21*Math.sin(i*5.1) + (j % 2 ? 0.5 : 0)) / r.n) * (360 - 2 * (r.from ?? 0)), c = Math.cos((a * Math.PI) / 180), q = Math.sin((a * Math.PI) / 180), y = (r.y ?? cy) + c * (c > 0 ? r.h : r.low ?? r.h), z = q * r.w, k = 0.63 + 0.33 * Math.abs(Math.sin(i * 2.4 + j)); s.lock([r.x, y, z], [r.x - r.back * k, y + c * r.out * k - r.drop * (0.4 + 0.6 * Math.abs(q)), z + q * r.out * k * 0.85], r.wide*.87, [0.35, c, q], r.c[i % r.c.length], r.tip ?? r.c[i % r.c.length]);
    if(s.fine && i%2) s.lock([r.x-.03,y,z],[r.x-r.back*k*1.1,y+c*r.out*k*.92-r.drop*.91,z+q*r.out*k],r.wide*.33,[.24,c,q],r.c[(i+1)%r.c.length],r.tip ?? r.c[i%r.c.length]); }
});
const lion: RigSpec = {
  size: 0.55, len: 2.2, young: 0.36, female: 0.88, plan: { ...CAT, tailRest: 0.12 },
  build(b) {
    const king = b.v.male && !b.v.young;
    cat(b, {
      L: 1.36, H: 1.14, D: 0.56, W: 0.255, tuck: 0.1, neck: [0.86, 1.24], nr: 0.2, S: 0.6, nose: 1.0, leg: 0.075, paw: 0.088, ears: 0.95,
      coat: shade('#C8924F', SAND, SAND_L, 34, 132), main: SAND, pale: SAND_L, dark: '#8A623C', inner: '#5C3A32',
      tail: [[-0.66, 0.98, 0.05], [-0.88, 0.72, 0.036], [-0.98, 0.45, 0.031], [-1.06, 0.3, 0.03], [-1.13, 0.25, 0.07], [-1.28, 0.24, 0.012]], tailPaint: SAND, tail2Paint: bands(SAND, SAND, MANE_D),
      tag: king ? 'king' : '',
      face: king ? (s, x, y, S) => {
        s.limb([[x - 0.56 * S, y - 0.02 * S, 0.5 * S, 0.42 * S, 0.62 * S], [x - 0.3 * S, y + 0.03 * S, 0.58 * S, 0.5 * S, 0.7 * S], [x - 0.06 * S, y + 0.05 * S, 0.46 * S, 0.44 * S, 0.54 * S], [x + 0.06 * S, y + 0.03 * S, 0.32 * S, 0.32 * S, 0.36 * S]], bands(MANE_D, MANE, MANE_L), { seg: 9, caps: 'none' });
        ruff(s, y + 0.02 * S, [{ x: x - 0.01 * S, h: 0.3 * S, w: 0.3 * S, low: 0.34 * S, back: 0.24 * S, out: 0.36 * S, drop: 0.05 * S, n: 14, wide: 0.24 * S, c: [MANE_L, '#C6803A', '#A5622C'] }, { x: x - 0.14 * S, h: 0.44 * S, w: 0.42 * S, low: 0.5 * S, back: 0.36 * S, out: 0.3 * S, drop: 0.1 * S, n: 15, wide: 0.28 * S, c: [MANE, '#99542A', MANE], tip: MANE_D }, { x: x - 0.36 * S, h: 0.52 * S, w: 0.47 * S, low: 0.62 * S, back: 0.4 * S, out: 0.22 * S, drop: 0.2 * S, n: 14, wide: 0.3 * S, c: [MANE_D, MANE], tip: MANE_D }]);
      } : undefined,
      nape: king ? s => {
        s.limb([[0.24, 0.88, 0.22, 0.2, 0.26], [0.42, 0.95, 0.28, 0.26, 0.42], [0.6, 1.07, 0.32, 0.28, 0.46], [0.78, 1.18, 0.3, 0.27, 0.42]], bands(MANE_L, MANE, MANE_D), { seg: 9, caps: 'none' });
        ruff(s, 1.0, [{ x: 0.62, y: 1.06, h: 0.27, w: 0.26, low: 0.4, back: 0.3, out: 0.06, drop: 0.16, n: 13, wide: 0.2, c: [MANE_D, MANE], tip: MANE_D }, { x: 0.46, y: 0.98, h: 0.24, w: 0.25, low: 0.38, back: 0.28, out: 0.02, drop: 0.12, n: 12, wide: 0.2, c: [MANE, '#99542A'], tip: MANE_L }]);
      } : undefined,
    });
  },
};

/* ---- tiger ---- */
const FLAME = '#E08434', SNOWY = '#F8F1E2', INK = '#241C1E';
const tiger: RigSpec = {
  size: 0.6, len: 2.4, young: 0.34, female: 0.9, plan: { ...CAT, tailRest: 0.2 },
  build(b) {
    cat(b, {
      L: 1.5, H: 1.03, D: 0.575, W: 0.266, tuck: 0.097, neck: [0.96, 1.03], nr: 0.226, S: 0.64, nose: 0.73, leg: 0.079, paw: 0.099, ears: 0.8,
      coat: shade('#CB6E26', FLAME, SNOWY, 26, 128), main: FLAME, pale: SNOWY, dark: INK, inner: '#B5655A',
      face: (s, x, y, S) => {
        // White ruff and brows, then the bars that frame them.
        for (const z of [1, -1]) for (const [u, v, l] of [[-0.02, -0.06, 0.2], [-0.12, -0.16, 0.22], [-0.24, -0.2, 0.2]]) s.lock([x + u * S, y + v * S, 0.29 * S * z], [x + (u - l) * S, y + (v - 0.13) * S, 0.38 * S * z], 0.2 * S, [0.2, -0.1, z], SNOWY);
        s.stamp(blot(x + 0.17 * S, y + 0.22 * S, 0.07 * S, 6, 0.1, 1.2, 0.8), SNOWY);
        for (const [u, v, l] of [[0.03, 0.38, 0.13], [-0.09, 0.42, 0.16], [-0.21, 0.42, 0.18]]) s.stamp(stripe([[x + u * S, y + v * S], [x + (u - 0.02) * S, y + (v - l) * S]], [0.055 * S, 0.02 * S]), INK);
        s.stamp(stripe([[x + 0.0 * S, y + 0.12 * S], [x - 0.1 * S, y - 0.04 * S], [x - 0.08 * S, y - 0.24 * S]], [0.02 * S, 0.06 * S, 0]), INK, { lift: 1.5 }).stamp(stripe([[x - 0.16 * S, y + 0.14 * S], [x - 0.24 * S, y - 0.04 * S], [x - 0.22 * S, y - 0.2 * S]], [0.03 * S, 0.06 * S, 0]), INK, { lift: 1.5 });
      },
      tail: [[-0.72, 0.9, 0.055], [-0.92, 0.66, 0.046], [-1.02, 0.42, 0.044], [-1.09, 0.33, 0.043], [-1.17, 0.285, 0.042], [-1.27, 0.27, 0.04], [-1.43, 0.33, 0.022]], tailPaint: bands(FLAME, INK, FLAME), tail2Paint: bands(INK, FLAME, INK),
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
      L: 1.12, H: 0.75, D: 0.42, W: 0.2, tuck: 0.05, rump: 0.99, neck: [0.73, 0.8], nr: 0.165, S: 0.47, nose: 0.75, leg: 0.056, paw: 0.062, ears: 0.75,
      coat: shade('#C98C38', GOLD, SNOWY, 30, 130), main: GOLD, pale: SNOWY, dark: INK, inner: '#8C4F48',
      face: (s, x, y, S) => { for (const [u, v] of [[-0.05, 0.3], [-0.2, 0.2], [-0.12, 0.05], [-0.24, 0]]) s.stamp(blot(x + u * S, y + v * S, 0.045 * S, 4), INK); },
      tail: [[-0.54, 0.65, 0.04], [-0.7, 0.46, 0.034], [-0.78, 0.28, 0.032], [-0.88, 0.2, 0.03], [-0.99, 0.2, 0.026], [-1.07, 0.24, 0.015]], tailPaint: bands(GOLD, INK), tail2Paint: bands(GOLD, INK, INK),
    });
  },
};

/* ---- leopard, and the black one: lighter than a jaguar, with small open rosettes and a long tail ---- */
const HONEY = '#DBA653', NOIR = '#332E37', NOIR_D = '#17131A';
const pard = (b: RigBuilder, black: boolean): void => {
  const A = black ? NOIR : HONEY, B = black ? '#2A252E' : '#C68C3C', C = black ? '#3B3540' : SNOWY, R = black ? NOIR_D : INK, M = black ? '#27222B' : '#B87D35', dot = (l: V2[], r: number) => (s: Shape) => { for (const [x, y] of l) s.stamp(blot(x, y, r, 5), R); };
  cat(b, {
    L: 1.1, H: 0.7, D: 0.35, W: 0.165, tuck: 0.06, rump: 1, neck: [0.7, 0.79], nr: 0.135, S: 0.4, nose: 0.8, leg: 0.05, paw: 0.06, ears: 0.8, iris: black ? '#D8C24A' : undefined,
    coat: shade(B, A, C, 30, 132), main: A, pale: black ? '#3B3540' : SNOWY, dark: R, inner: black ? '#4A3B40' : '#8C4F48',
    ...(black ? {
    body: (s: Shape) => scatter({ flank: [[-0.47, 0.6], [-0.36, 0.64], [-0.4, 0.51], [-0.24, 0.62], [-0.28, 0.5], [-0.12, 0.64], [-0.16, 0.52], [0.0, 0.62], [-0.04, 0.5], [0.12, 0.64], [0.09, 0.51], [0.24, 0.62], [0.21, 0.49], [0.37, 0.62], [0.34, 0.49]], back: [[-0.43, 0.05], [-0.3, 0.075], [-0.17, 0.05], [-0.04, 0.075], [0.09, 0.05], [0.22, 0.075], [0.34, 0.05]] }, (x, y, how) => rosette(s, x, y, how.from ? 0.042 : 0.05, R, M, false, how)),
    nape: dot([[0.46, 0.76], [0.52, 0.66], [0.55, 0.82], [0.6, 0.72], [0.65, 0.86]], 0.024), arm: dot([[0.3, 0.56], [0.39, 0.6], [0.34, 0.47], [0.42, 0.5], [0.35, 0.38], [0.4, 0.4]], 0.022), thigh: dot([[-0.45, 0.6], [-0.33, 0.56], [-0.43, 0.48], [-0.31, 0.44], [-0.42, 0.36], [-0.46, 0.28]], 0.025),
    } : {}),
    face: (s, x, y, S) => { for (const [u, v] of [[-0.02, 0.32], [-0.14, 0.26], [-0.24, 0.16], [-0.08, 0.08], [-0.2, 0.02], [-0.12, -0.08]]) s.stamp(blot(x + u * S, y + v * S, 0.036 * S, 4), R); },
    tail: [[-0.53, 0.62, 0.038], [-0.7, 0.42, 0.033], [-0.8, 0.25, 0.031], [-0.88, 0.17, 0.03], [-0.98, 0.135, 0.029], [-1.09, 0.14, 0.027], [-1.23, 0.22, 0.014]], tailPaint: A, tail2Paint: bands(R, A, R),
  });
};
const leopard: RigSpec = { size: 0.38, len: 1.45, young: 0.36, female: 0.86, plan: { ...CAT, tailRest: 0.2 }, build: b => pard(b, false) };
const black_panther: RigSpec = { size: 0.38, len: 1.45, young: 0.36, female: 0.88, plan: { ...CAT, tailRest: 0.2 }, build: b => pard(b, true) };

/* ---- snow leopard: short legs, broad paws, and a tail as long as the rest of it ---- */
const FROST = '#C9C6BE', SMOKE = '#5B5757', ASH = '#A9A49C';
const snow_leopard: RigSpec = {
  size: 0.4, len: 1.55, young: 0.38, female: 0.92, plan: { ...CAT, tailRest: 0.15 },
  build(b) {
    cat(b, {
      L: 0.98, H: 0.64, D: 0.34, W: 0.17, tuck: 0.04, rump: 1.03, neck: [0.63, 0.67], nr: 0.14, S: 0.38, nose: 0.85, leg: 0.05, paw: 0.064, ears: 0.65,
      coat: shade('#BDB9B1', FROST, '#F3F0E9', 30, 120), main: FROST, pale: '#F3F0E9', dark: SMOKE, inner: '#9C7A74',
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
      L: 0.92, H: 0.82, D: 0.32, W: 0.125, tuck: 0.12, rump: 0.99, neck: [0.6, 0.94], nr: 0.097, S: 0.29, nose: 0.75, leg: 0.034, paw: 0.038, ears: 0.8,
      coat: shade(STRAW, STRAW, SNOWY, 30, 125), main: STRAW, pale: SNOWY, dark: INK, inner: INK,
      face: (s, x, y, S) => { s.stamp(stripe([[x + 0.17 * S, y + 0.12 * S], [x + 0.29 * S, y - 0.02 * S], [x + 0.36 * S, y - 0.2 * S]], [0.04 * S, 0.055 * S, 0.05 * S]), INK); },
      tail: [[-0.44, 0.73, 0.032], [-0.58, 0.56, 0.026], [-0.66, 0.38, 0.026], [-0.76, 0.27, 0.027], [-0.88, 0.23, 0.028], [-0.98, 0.25, 0.028], [-1.06, 0.29, 0.02]], tailPaint: STRAW, tail2Paint: bands(STRAW, INK, STRAW, INK),
    });
  },
};

/* ------------------------------------------------------------------ gray wolf */
const PEWTER = '#A39B90', PEWTER_D = '#4D4744', OAT = '#EBDFC8';
/** A ruff of loose hair on a dog-shaped neck or cheek. */
const thatch = (s: Shape, l: [number, number, number, number, number][], wide: number, c: string[], tip?: string) => l.forEach(([x, y, z, dx, dy], i) => { for (const q of [1, -1]) s.lock([x, y, z * q], [x + dx, y + dy, (z + 0.02) * q], wide, [-0.1, y > 0.8 ? 0.5 : 0.1, q], c[i % c.length], tip ?? c[i % c.length]); });
const gray_wolf: RigSpec = {
  size: 0.36, len: 1.4, young: 0.36, female: 0.93,
  plan: { voice: 'howl', run: 'gallop', walk: 'lateral', eat: 'gnaw', sleep: ['curl', 'sternal'], sit: 'dog', headDown: -0.35, walkNeck: -0.2, runNeck: -0.25, tail: 'sway', tailRun: 0.6, shy: 0.55, look: 1.1, heave: 0.015, waterline: 0.8 },
  build(b) {
    const pup = b.v.young, tag = pup ? 'pup' : '';
    b.part('torso', null, [0, 0.6, 0], s => { s.hull([[-0.45, 0.73, 0.57, 0.055], [-0.37, 0.81, 0.5, 0.125], [-0.16, 0.825, 0.465, 0.145], [0.08, 0.82, 0.41, 0.16], [0.28, 0.86, 0.37, 0.158], [0.41, 0.81, 0.41, 0.125], [0.49, 0.68, 0.5, 0.055]], shade(PEWTER_D, PEWTER, OAT, 38, 128)); if (!pup) for (let i = 0; i < 6; i++) for (const z of [0.05, -0.05]) s.lock([0.32 - i * 0.12, 0.82 - i * 0.004, z], [0.17 - i * 0.12, 0.785, z * 2.2], 0.11, [0, 1, z * 6], i % 2 ? '#5C5551' : PEWTER_D, PEWTER); }, { tag });
    b.part('neck', 'torso', [0.31, 0.65, 0], s => {
      s.limb([[0.24, 0.67, 0.14, 0.125], [0.42, 0.76, 0.165, 0.148], [0.56, 0.87, 0.145, 0.135], [0.62, 0.92, 0.1, 0.1]], shade(PEWTER_D, PEWTER, OAT, 38, 118), { seg: 7 });
      if (!pup) thatch(s, [[0.56, 0.97, 0.08, -0.17, -0.02], [0.57, 0.89, 0.12, -0.18, -0.06], [0.55, 0.81, 0.12, -0.16, -0.09], [0.52, 0.73, 0.08, -0.13, -0.1], [0.44, 0.87, 0.1, -0.17, -0.05], [0.43, 0.77, 0.13, -0.16, -0.09], [0.4, 0.66, 0.1, -0.13, -0.1]], 0.1, [PEWTER_D, PEWTER, PEWTER, OAT, PEWTER_D, PEWTER, OAT]);
    }, { tag });
    b.part('head', 'neck', [0.6, 0.91, 0], s => {
      s.limb([[0.54, 0.935, 0.1, 0.13], [0.65, 0.94, 0.128, 0.132], [0.745, 0.905, 0.092, 0.092], [0.8, 0.88, 0.064, 0.062], [0.905, 0.85, 0.052, 0.047], [0.94, 0.842, 0.03, 0.033]], (a, i) => (a > 96 || (i < 2 && a > 72) ? '#F3EAD8' : i > 1 && a < 44 ? '#6E6863' : a < 44 ? PEWTER_D : PEWTER), { seg: 8, caps: 'end' });
      if (!pup) thatch(s, [[0.67, 0.93, 0.115, -0.13, -0.05], [0.67, 0.87, 0.11, -0.12, -0.08], [0.61, 0.95, 0.125, -0.12, -0.04]], 0.075, ['#F3EAD8', '#F3EAD8', PEWTER]);
      button(s, 0.94, 0.868, 0.034).stamp(blot(0.752, 0.982, 0.02, 5, 0.1, 1.3, 0.8), OAT).gaze(0.75, 0.945, 0.0175, '#D9A53C').gaze(0.753, 0.945, 0.009);
    }, { tag });
    b.part('jaw', 'head', [0.72, 0.84, 0], s => s.limb([[0.7, 0.835, 0.026, 0.05], [0.82, 0.818, 0.02, 0.036], [0.915, 0.812, 0.012, 0.022]], a => (a < 38 ? '#A2504E' : '#F3EAD8'), { seg: 6 }));
    b.pair('ear', 'head', [0.61, 1.03, 0.062], s => s.leaf([0.61, 1.02, 0.062], [0.59, 1.165, 0.09], 0.105, [0.9, 0, 0.4], PEWTER_D, OAT, { broad: 0.32, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.43, 0.7, 0], s => { s.limb([[-0.41, 0.73, 0.04], [-0.52, 0.6, 0.066], [-0.58, 0.43, 0.076]], shade(PEWTER_D, PEWTER, OAT, 70, 120), { seg: 6, caps: 'none' }); });
    b.part('tail2', 'tail', [-0.58, 0.43, 0], s => s.limb([[-0.58, 0.44, 0.076], [-0.6, 0.31, 0.062], [-0.6, 0.18, 0.012]], bands(PEWTER, INK), { seg: 6 }));
    pawLeg(b, 'front', { x: 0.31, y: 0.6, k: 0.39, z: 0.09, top: 0.13, wide: 0.066, arm: 0.047, bone: 0.032, paw: 0.041, toe: 1.6, toes: OAT, claw: '#3A3432', up: bands(PEWTER, PEWTER, OAT), low: OAT });
    pawLeg(b, 'hind', { x: -0.28, y: 0.62, k: 0.225, z: 0.09, top: 0.15, wide: 0.068, arm: 0.05, bone: 0.03, paw: 0.039, toe: 1.6, toes: OAT, claw: '#3A3432', up: bands(PEWTER, PEWTER, PEWTER, OAT), low: OAT });
    b.muzzle = [0.945, 0.805];
  },
};

/* ------------------------------------------------------------------ spotted hyena: all shoulder in front, all slope behind */
const KHAKI = '#C2A477', KHAKI_D = '#9C7E55', KHAKI_L = '#D8C19A', PEPPER = '#4F3B2D', MUZZLE = '#4B3A31';
const hyena: RigSpec = {
  size: 0.36, len: 1.42, young: 0.36, female: 1.06,
  plan: { run: 'gallop', walk: 'lateral', eat: 'gnaw', sleep: ['side', 'sternal'], sit: 'dog', headDown: -0.4, walkNeck: -0.25, runNeck: -0.1, tail: 'sway', tailRest: 0.1, tailRun: 0.9, shy: 0.4, look: 1.1, heave: 0.03, waterline: 0.8 },
  build(b) {
    const cub = b.v.young, A = cub ? '#6E5745' : KHAKI, D = cub ? '#554234' : KHAKI_D, L = cub ? '#7D6553' : KHAKI_L, tag = cub ? 'cub' : '';
    b.part('torso', null, [0, 0.62, 0], s => {
      s.hull([[-0.5, 0.62, 0.47, 0.055], [-0.42, 0.71, 0.4, 0.14], [-0.2, 0.785, 0.375, 0.175], [0.06, 0.86, 0.36, 0.195], [0.28, 0.945, 0.36, 0.19], [0.43, 0.9, 0.42, 0.145], [0.51, 0.75, 0.53, 0.06]], shade(D, A, L, 28, 132));
      if (!cub) { scatter({ flank: [[-0.4, 0.6], [-0.3, 0.68], [-0.28, 0.54], [-0.17, 0.62], [-0.15, 0.48], [-0.04, 0.72], [-0.03, 0.58], [0.08, 0.66], [0.09, 0.5], [0.2, 0.75], [0.21, 0.58], [0.33, 0.67], [0.34, 0.52]], back: [[-0.34, 0.06], [-0.18, 0.09], [-0.02, 0.07]] }, (x, y, how) => s.stamp(blot(x, y, 0.029, 6, 0.25, 1.15, 0.95), PEPPER, how)); for (let i = 0; i < 6; i++) s.lock([0.4 - i * 0.09, 0.92 - i * 0.02, 0.012 * (i % 2 ? 1 : -1)], [0.27 - i * 0.09, 0.975 - i * 0.028, 0.02 * (i % 2 ? 1 : -1)], 0.09, [0, 0.35, i % 2 ? 1 : -1], KHAKI_D, PEPPER); }
    }, { tag });
    b.part('neck', 'torso', [0.33, 0.7, 0], s => { s.limb([[0.26, 0.7, 0.2, 0.155], [0.47, 0.87, 0.18, 0.14], [0.62, 0.98, 0.145, 0.12]], shade(D, A, L, 28, 130), { seg: 7 }); if (!cub) { for (const [x, y] of [[0.4, 0.8], [0.47, 0.72], [0.5, 0.9]]) s.stamp(blot(x, y, 0.024, 5), PEPPER); for (let i = 0; i < 5; i++) s.lock([0.62 - i * 0.07, 1.12 - i * 0.05, 0.012 * (i % 2 ? 1 : -1)], [0.5 - i * 0.07, 1.15 - i * 0.045, 0.03 * (i % 2 ? 1 : -1)], 0.09, [0, 0.35, i % 2 ? 1 : -1], KHAKI_D, PEPPER); } }, { tag });
    b.part('head', 'neck', [0.6, 0.99, 0], s => {
      s.limb([[0.54, 1.0, 0.115, 0.125], [0.67, 1.01, 0.155, 0.15], [0.785, 0.965, 0.12, 0.108], [0.855, 0.935, 0.092, 0.082], [0.96, 0.9, 0.078, 0.072], [0.995, 0.89, 0.048, 0.054]], (a, i) => (i > 2 || (i === 2 && a > 40) ? MUZZLE : a > 128 ? L : A), { seg: 8, caps: 'end' });
      button(s, 1.0, 0.925, 0.039).gaze(0.785, 1.02, 0.02, '#120D0E');
    }, { tag });
    b.part('jaw', 'head', [0.76, 0.88, 0], s => s.limb([[0.73, 0.872, 0.034, 0.07], [0.87, 0.845, 0.03, 0.058], [0.97, 0.838, 0.018, 0.036]], a => (a < 38 ? '#A2504E' : MUZZLE), { seg: 6 }), { tag });
    b.pair('ear', 'head', [0.61, 1.12, 0.09], s => s.leaf([0.61, 1.11, 0.085], [0.575, 1.255, 0.14], 0.145, [0.9, 0, 0.45], D, MUZZLE, { broad: 0.6, foot: 0.9 }), { chiral: true, tag });
    b.part('tail', 'torso', [-0.47, 0.6, 0], s => { s.limb([[-0.46, 0.61, 0.032], [-0.55, 0.5, 0.03], [-0.6, 0.36, 0.05], [-0.61, 0.21, 0.008]], bands(A, D, PEPPER), { seg: 6 }); }, { tag });
    const dots = (l: V2[]) => (cub ? undefined : (s: Shape) => { for (const [x, y] of l) s.stamp(blot(x, y, 0.024, 5), PEPPER); });
    pawLeg(b, 'front', { x: 0.33, y: 0.64, k: 0.42, z: 0.105, top: 0.155, wide: 0.08, arm: 0.056, bone: 0.039, paw: 0.049, toe: 1.6, tag, toes: MUZZLE, claw: '#2B2422', up: A, low: bands(A, D, MUZZLE), mark: dots([[0.29, 0.6], [0.36, 0.55], [0.3, 0.48]]) });
    pawLeg(b, 'hind', { x: -0.31, y: 0.54, k: 0.21, z: 0.1, top: 0.16, wide: 0.078, arm: 0.055, bone: 0.035, paw: 0.046, toe: 1.6, tag, toes: MUZZLE, claw: '#2B2422', up: A, low: bands(A, D, MUZZLE), mark: dots([[-0.36, 0.55], [-0.27, 0.5], [-0.36, 0.42], [-0.29, 0.38], [-0.4, 0.33]]) });
    b.muzzle = [1.0, 0.84];
  },
};

/* ------------------------------------------------------------------ bears */
interface Bear {
  hull: Parameters<Shape['hull']>[0]; coat: Paint;
  neck: Parameters<Shape['limb']>[0]; neckPaint: Paint; neckAt: V3; bib?: (s: Shape) => void;
  head: Parameters<Shape['limb']>[0]; headPaint: Paint; headAt: V3;
  eye: [number, number, number]; ear: [V3, V3, number, string, string]; nose: V3; ns: number; face?: (s: Shape) => void;
  front: [number, number, number, number]; hind: [number, number, number, number];     // x, y, z, middle joint
  leg: number; paw: number; top: number; arms: Paint; legs: Paint; armLow: Paint; legLow: Paint; tail: [V3, V3, number, string]; muzzle: V2;
}
const BEAR: Partial<Plan> = { run: 'gallop', eat: 'gnaw', sleep: ['side', 'sternal'], sit: 'dog', headDown: -0.7, walkNeck: -0.15, runNeck: -0.05, tail: 'still', tailRun: 0, heave: 0.055, stride: 1.05, waterline: 0.82, shy: 0.45, look: 1 };
function bear(b: RigBuilder, o: Bear): void {
  b.part('torso', null, [0, o.front[1], 0], s => s.hull(o.hull, o.coat));
  b.part('neck', 'torso', o.neckAt, s => { s.limb(o.neck, o.neckPaint, { seg: 7 }); o.bib?.(s); });
  b.part('head', 'neck', o.headAt, s => { s.limb(o.head, o.headPaint, { seg: 8, caps: 'end' }); o.face?.(s); peer(s, ...o.eye); button(s, o.nose[0], o.nose[1], o.ns); });
  const [mx, my] = o.muzzle, q = mx - o.headAt[0]; b.part('jaw', 'head', [mx - q * 0.52, my + q * 0.1, 0], s => s.limb([[mx - q * 0.56, my + q * 0.07, q * 0.09, q * 0.17], [mx - q * 0.28, my + q * 0.035, q * 0.075, q * 0.13], [mx - q * 0.07, my + q * 0.035, q * 0.045, q * 0.085]], a => (a < 38 ? '#A2504E' : typeof o.headPaint === 'string' ? o.headPaint : o.headPaint(150, 3)), { seg: 7 }));
  b.pair('ear', 'head', [o.ear[0][0], o.ear[0][1], o.ear[0][2]], s => s.leaf(o.ear[0], [0, 1, 2].map(i => o.ear[0][i] + (o.ear[1][i] - o.ear[0][i]) * 0.72) as V3, o.ear[2] * 1.12, [0.9, 0, 0.45], o.ear[3], o.ear[4], { broad: 0.56, foot: 1 }), { chiral: true });
  b.part('tail', 'torso', o.tail[0], s => s.limb([[o.tail[0][0], o.tail[0][1], o.tail[2]], [o.tail[1][0], o.tail[1][1], o.tail[2] * 0.3]], o.tail[3], { seg: 5 }));
  pawLeg(b, 'front', { x: o.front[0], y: o.front[1], z: o.front[2], k: o.front[3], top: o.top, arm: o.leg * 1.25, bone: o.leg, paw: o.paw, toe: 1.7, toes: hue(o.armLow), claw: '#2A2421', up: o.arms, low: o.armLow, foot: 0.02 });
  pawLeg(b, 'hind', { x: o.hind[0], y: o.hind[1], z: o.hind[2], k: o.hind[3], top: o.top * 1.1, arm: o.leg * 1.3, bone: o.leg * 1.02, paw: o.paw * 0.95, toe: 1.8, flat: true, toes: hue(o.legLow), claw: '#2A2421', up: o.legs, low: o.legLow });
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
const SABLE = '#322B2C', SABLE_L = '#4A3F3E', TAN = '#B58A5C';
const black_bear: RigSpec = {
  size: 0.42, len: 1.66, young: 0.34, female: 0.86, plan: { ...BEAR, eat: 'gnaw' },
  build(b) {
    bear(b, {
      hull: [[-0.58, 0.68, 0.48, 0.07], [-0.5, 0.83, 0.37, 0.2], [-0.27, 0.87, 0.31, 0.25], [0.02, 0.86, 0.285, 0.265], [0.24, 0.88, 0.29, 0.245], [0.41, 0.83, 0.335, 0.2], [0.54, 0.68, 0.44, 0.095]], coat: shade(SABLE_L, SABLE, '#241E20', 30, 120),
      neck: [[0.34, 0.68, 0.19, 0.17], [0.55, 0.79, 0.165, 0.145]], neckPaint: SABLE, neckAt: [0.36, 0.68, 0],
      head: [[0.49, 0.83, 0.11, 0.125], [0.6, 0.835, 0.15, 0.145], [0.71, 0.79, 0.115, 0.103], [0.77, 0.755, 0.076, 0.07], [0.9, 0.725, 0.06, 0.056], [0.93, 0.72, 0.036, 0.04]], headPaint: (a, i) => (i > 2 || (i === 2 && a > 60) ? TAN : SABLE), headAt: [0.54, 0.8, 0],
      eye: [0.735, 0.822, 0.0165], ear: [[0.57, 0.93, 0.1], [0.55, 1.035, 0.145], 0.11, SABLE, SABLE_L], nose: [0.93, 0.752, 0], ns: 0.04, face: s => { s.stamp(blot(0.742, 0.825, 0.026, 6, 0.1), TAN, { eps: 0.004 }); },
      front: [0.31, 0.64, 0.14, 0.38], hind: [-0.34, 0.62, 0.14, 0.35], leg: 0.072, paw: 0.076, top: 0.165, arms: SABLE, legs: SABLE, armLow: '#2A2425', legLow: '#2A2425', tail: [[-0.55, 0.7, 0], [-0.63, 0.63, 0], 0.045, SABLE], muzzle: [0.925, 0.67],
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
      peer(button(s, 0.388, 0.312, 0.02), 0.327, 0.345, 0.0105);
    });
    b.pair('ear', 'head', [0.24, 0.4, 0.058], s => s.leaf([0.24, 0.395, 0.058], [0.228, 0.462, 0.098], 0.08, [0.9, 0, 0.3], CREAMY, '#5C2A1C', { broad: 0.45, foot: 1 }), { chiral: true });
    const tail: Ring[] = [[-.19,.275,.034],[-.28,.25,.05],[-.33,.225,.054],[-.38,.195,.055],
      [-.42,.175,.055],[-.47,.158,.054],[-.52,.148,.052],[-.57,.145,.048],[-.64,.155,.014]];
    const rings = bands(RUST, '#DDA06A', RUST, '#DDA06A', RUST, '#DDA06A', RUST, RUST_D);
    b.part('tail', 'torso', [-.21,.27,0], s => s.limb(tail, rings, { span:[0,3], seg:6, caps:'none' }));
    b.part('tail2', 'tail', [-.38,.195,0], s => s.limb(tail, rings, { span:[3,8], seg:6, caps:'end' }));
    pawLeg(b, 'front', { x: 0.13, y: 0.22, k: 0.135, z: 0.06, top: 0.06, wide: 0.04, arm: 0.034, bone: 0.028, paw: 0.03, toe: 1.5, toes: COAL, claw: '#D8CDBE', up: COAL, low: COAL });
    pawLeg(b, 'hind', { x: -0.14, y: 0.23, k: 0.13, z: 0.062, top: 0.075, wide: 0.045, arm: 0.036, bone: 0.028, paw: 0.029, toe: 1.7, flat: true, toes: COAL, claw: '#D8CDBE', up: bands(RUST, COAL), low: COAL });
    b.muzzle = [0.385, 0.27];
  },
};

/* ------------------------------------------------------------------ meerkat: small, brown and always on the lookout */
const BISCUIT = '#C9A274', BISCUIT_D = '#8D6A47', BISCUIT_L = '#EBDCC0';
const meerkat: RigSpec = {
  size: 0.15, len: 0.42, young: 0.42, sitter: c => { c.mv = 0; const p = c.p; p.rear = 1.2; p.hx = 0.12; p.dh = 0.04; p.reach = 0.6; p.n0 = -0.5; p.head = -0.55; p.tail = -0.4; p.nyaw = 0.5; p.hyaw = 0.4; },      // on guard, as everybody knows it
  plan: { run: 'bound', eat: 'gnaw', hand: [0.15, 0.13, 0.02], sleep: ['curl', 'side'], sit: 'upright', rear: 1.25, sentry: 0.62, headDown: -0.3, walkNeck: 0.05, tail: 'sway', tailRest: 0.15, tailRun: 0.9, heave: 0.03, shy: 0.6, neckMax: 1.2, look: 1.4, oneLeg: 0 },
  build(b) {
    b.part('torso', null, [0, 0.115, 0], s => { s.hull([[-0.135, 0.135, 0.095, 0.014], [-0.112, 0.165, 0.068, 0.04], [-0.05, 0.172, 0.06, 0.05], [0.03, 0.17, 0.062, 0.049], [0.09, 0.165, 0.075, 0.038], [0.13, 0.14, 0.095, 0.014]], shade(BISCUIT_D, BISCUIT, BISCUIT_L, 26, 118)); for (const x of [-0.105, -0.075, -0.045, -0.015, 0.015]) s.stamp(stripe([[x, 0.18], [x - 0.004, 0.155], [x + 0.004, 0.13]], [0.011, 0.01, 0]), BISCUIT_D, { eps: 0.002 }); });
    b.part('neck', 'torso', [0.085, 0.135, 0], s => s.limb([[0.07, 0.13, 0.046, 0.038], [0.135, 0.172, 0.036, 0.034]], shade(BISCUIT_D, BISCUIT, BISCUIT_L, 26, 112)));
    b.part('head', 'neck', [0.13, 0.172, 0], s => {
      s.limb([[0.11, 0.18, 0.032, 0.034], [0.148, 0.182, 0.043, 0.043], [0.182, 0.172, 0.031, 0.029], [0.202, 0.164, 0.018, 0.017], [0.226, 0.158, 0.011, 0.011]], (a, i) => (i > 2 ? BISCUIT_D : a > 78 ? BISCUIT_L : BISCUIT), { seg: 8, caps: 'end' });
      s.stamp(blot(0.176, 0.186, 0.0125, 6, 0.1, 1.25, 1), '#33241E', { eps: 0.0014 }).gaze(0.177, 0.187, 0.0062, '#0D0908').box(0.008, 0.008, 0.011, INK, [0.229, 0.163, 0]);
    });
    b.pair('ear', 'head', [0.13, 0.186, 0.037], s => s.leaf([0.133, 0.176, 0.037], [0.122, 0.2, 0.048], 0.024, [0.7, 0, 0.8], '#33241E', '#33241E', { broad: 0.6, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.125, 0.13, 0], s => s.limb([[-0.12, 0.132, 0.016], [-0.18, 0.11, 0.0125], [-0.235, 0.085, 0.0105]], BISCUIT, { seg: 5, caps: 'none' }));
    b.part('tail2', 'tail', [-0.235, 0.085, 0], s => s.limb([[-0.232, 0.086, 0.0105], [-0.285, 0.07, 0.009], [-0.33, 0.066, 0.003]], bands(BISCUIT, '#33241E'), { seg: 5 }));
    pawLeg(b, 'front', { x: 0.075, y: 0.105, k: 0.063, z: 0.028, top: 0.032, wide: 0.019, arm: 0.0155, bone: 0.0115, paw: 0.0135, toe: 1.7, toes: BISCUIT, claw: '#4A382C', up: BISCUIT, low: BISCUIT });
    pawLeg(b, 'hind', { x: -0.075, y: 0.11, k: 0.065, z: 0.03, top: 0.043, wide: 0.024, arm: 0.019, bone: 0.0125, paw: 0.0135, toe: 2.1, flat: true, toes: BISCUIT, claw: '#4A382C', up: BISCUIT, low: BISCUIT });
    b.muzzle = [0.232, 0.146];
  },
};

// A puma kitten keeps a spotted coat for the first few months. The broad
// black upper lip and the dark end of the long balancing tail persist.
const cougar: RigSpec = {
  size: 0.64, len: 2.25, female: 0.83, young: 0.29, plan: { ...CAT, tailRest: 0.17 },
  build(b) {
    const tawny = '#BD804C', sand = '#F4DBAD', coffee = '#50332A';
    cat(b, {
      L: 1.32, H: 0.8, D: 0.41, W: 0.204, tuck: 0.095, rump: 1.05, neck: [0.893, 0.82], nr: 0.163, S: 0.415, leg: 0.055, paw: 0.069,
      tail: [[-0.59, 0.71, 0.071], [-0.78, 0.61, 0.053], [-0.93, 0.39, 0.047], [-1.15, 0.25, 0.045], [-1.3, 0.255, 0.043], [-1.4, 0.34, 0.041], [-1.425, 0.42, 0.018]],
      tailPaint: tawny, tail2Paint: bands(tawny, '#915338', coffee), coat: shade('#A7693D', tawny, sand, 40, 114),
      main: tawny, pale: sand, dark: coffee, inner: sand, leather: '#724239', iris: '#DCBA70', tag: b.v.young ? 'spotted' : '',
      body(s) {
        if (!b.v.young) return;
        for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) s.stamp(blot(-0.48 + 0.12 * i + 0.042 * j, 0.68 - 0.12 * j + 0.02 * Math.sin(i * 5), 0.039, 5, 0.21), coffee);
      },
      face(s, x, y) {
        s.stamp([[x + 0.08, y + 0.018], [x + 0.121, y - 0.04], [x + 0.186, y - 0.048], [x + 0.118, y - 0.065], [x + 0.083, y - 0.05]], coffee);
        s.stamp([[x + 0.072, y + 0.073], [x + 0.005, y + 0.09], [x + 0.055, y + 0.056]], sand);
      },
    });
  },
};
const clouded_leopard: RigSpec = {
  size: 0.48, len: 1.82, female: 0.84, young: 0.32, plan: { ...CAT, tailRest: 0.24, tailRun: 0.35 },
  build(b) {
    const buff = '#CA9959', ash = '#98714B', ink = '#302521';
    cat(b, {
      L: 0.86, H: 0.465, D: 0.25, W: 0.126, tuck: 0.039, rump: 1.09, neck: [0.548, 0.486], nr: 0.107, S: 0.296, leg: 0.04, paw: 0.054, ears: 0.85,
      tail: [[-0.38, 0.42, 0.055], [-0.49, 0.37, 0.044], [-0.59, 0.27, 0.039], [-0.68, 0.189, 0.038], [-0.8, 0.139, 0.037], [-0.935, 0.13, 0.037], [-1.04, 0.151, 0.037], [-1.14, 0.226, 0.036], [-1.19, 0.34, 0.036], [-1.18, 0.432, 0.033], [-1.135, 0.477, 0.019]],
      tailPaint: bands(ink, buff, ink, buff, ink), tail2Paint: bands(buff, ink, buff, ink, ink), coat: shade(ash, buff, SNOWY, 32, 119),
      main: buff, pale: SNOWY, dark: ink, inner: SNOWY, iris: '#DCCA74',
      face(s, x, y) {
        s.stamp(stripe([[x + 0.048, y + 0.02], [x - 0.022, y + 0.008], [x - 0.106, y + 0.008]], [0, 0.022, 0.01]), ink);
        s.stamp(stripe([[x + 0.055, y - 0.012], [x + 0.02, y - 0.025], [x - 0.07, y - 0.039]], [0, 0.018, 0.006]), ink);
      },
    });
  },
};
const lynx: RigSpec = {
  size: 0.36, len: 1.15, female: 0.89, young: 0.32, plan: { ...CAT, tail: 'still', tailRun: 0.1 },
  build(b) {
    const fur = '#C28953', pearl = '#F6E7CD', spots = '#56382E';
    cat(b, {
      L: 0.791, H: 0.663, D: 0.321, W: 0.143, tuck: 0.06, rump: 1.055, neck: [0.45, 0.704], nr: 0.131, S: 0.32, leg: 0.048, paw: 0.068, ears: 1.43, tufts: true,
      tail: [[-0.367, 0.63, 0.046], [-0.458, 0.55, 0.043], [-0.473, 0.461, 0.028]],
      tailPaint: fur, tail2Paint: INK, coat: shade('#9E673F', fur, pearl, 33, 121),
      main: fur, pale: pearl, dark: INK, inner: pearl, iris: '#DDB84F',
      body(s) {
        for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) s.stamp(blot(i * 0.074 - 0.32 + j * 0.02, 0.588 - 0.081 * j + 0.02 * Math.sin(i * 3 + j), 0.017 + (i % 3) * 0.002, 4, 0.11), spots);
      },
      face(s, x, y) {
        for (const z of [1, -1]) for (let i = 0; i < 3; i++) s.lock([x - 0.055 + 0.03 * i, y + 0.01, z * 0.105], [x - 0.104 + 0.042 * i, y - 0.078 - 0.021 * i, z * (0.176 - i * 0.012)], 0.08, [0.24, 0, z], pearl, i === 1 ? INK : '#CCAE91');
      },
    });
  },
};
/** Caracals and servals differ dramatically in leg length, ears and tail.
 * The ocelot is lower, with a broad head and a much longer banded tail. */
function spottedCat(kind: 'caracal'|'serval'|'ocelot'): RigSpec {
  const serval = kind==='serval', caramel=kind==='caracal';
  const main=caramel?'#C77239':serval?'#DAA44E':'#C38951', ink='#231C1A', pale='#FAEFDB';
  const shoulder=serval?.654:caramel?.52:.444, h=shoulder-.067;
  return {
    size:serval?.3:caramel?.29:.32,len:serval?1.138:caramel?1.167:1.298,young:.323,female:.87,
    plan:{...CAT,look:1.38,headDown:serval?-.45:-.34,stride:serval?1.24:1.06,tailRun:.25},
    build(b) {
      const x=serval?.522:caramel?.563:.59;
      cat(b,{
        L:serval?.791:caramel?.875:.947, H:shoulder, D:serval?.234:.26, W:serval?.093:caramel?.114:.123,
        rump:serval?1.073:1.04, tuck:serval?.071:.038, neck:[x,shoulder+(serval?.103:.036)],
        nr:serval?.097:.115, S:serval?.259:.307, leg:serval?.034:.04,paw:serval?.047:.053,
        ears:serval?2.076:caramel?1.545:.96,tufts:caramel,
        tail:serval||caramel?
          [[-.367,h,.036],[-.445,h-.056,.038],[-.499,h-.131,.032],[-.531,h-.213,.031],[-.569,h-.27,.029],[-.598,h-.284,.022],[-.622,h-.276,.014]]:
          [[-.411,h,.046],[-.506,h-.029,.042],[-.577,.239,.04],[-.632,.161,.038],[-.727,.102,.033],[-.828,.089,.034],[-.934,.118,.031],[-1,.199,.029],[-1.038,.294,.015]],
        tailPaint:caramel?main:bands(main,ink,main,ink),tail2Paint:caramel?bands(main,main,ink):bands(ink,main,ink,ink),
        coat:shade(caramel?'#AD592C':'#B47B3F',main,pale,36,117),main,pale,dark:ink,inner:caramel?'#C78362':'#E4C2A0',
        pawColor:caramel?'#AE5E2E':'#E2BD82',iris:serval?'#C9A750':caramel?'#AABB87':'#C8AC69',
        face(s,x,y,S) {
          s.stamp(stripe([[x-.39*S,y+.14*S],[x-.08*S,y+.106*S],[x+.16*S,y+.101*S]], [.003,.058*S,.003]),ink);
          s.stamp(stripe([[x-.29*S,y-.076*S],[x-.05*S,y-.013*S],[x+.139*S,y-.017*S]], [.002,.062*S,.003]),ink);
          if (!caramel) for(let j=0;j<3;j++) {
            s.stamp(stripe([[x-.37*S,y+(.176+.078*j)*S],[x-.11*S,y+(.13+.07*j)*S],[x+(.043+.061*j)*S,y+(.159+.083*j)*S]],[.003,.008,.001]),ink);
          } else {
            s.stamp(stripe([[x+.16*S,y+.102*S],[x+.223*S,y+.072*S],[x+.281*S,y-.006*S]], [.009,.017,.003]),ink);
          }
        },
      });
    }
  };
}

const spectacled_bear: RigSpec = {
  size:.54,len:1.91,young:.32,female:.79,plan:{...BEAR,look:1.08,stride:1.01},
  build(b) {
    const sable='#332725',jet='#201D1E',gold='#E1BE87';
    bear(b,{
      hull:[[-.807,.783,.52,.085],[-.681,.982,.387,.245],[-.465,1.071,.32,.298],[-.106,1.03,.274,.326],[.255,1.076,.313,.321],[.473,1.02,.373,.259],[.601,.88,.471,.175]],coat:shade('#4A3830',sable,jet),
      neck:[[.321,.729,.277,.239],[.49,.841,.274,.25],[.693,.938,.221,.189]],neckAt:[.409,.758,0],neckPaint:sable,
      bib(s) {
        s.stamp([[.376,.858],[.637,.814],[.745,.677],[.611,.545],[.545,.668]],gold);
        for (const side of [-1,1]) for (let i=0;i<6;i++) s.lock([.50+i*.031,.865,side*.15],[.306+i*.034,.646+.031*Math.cos(i*5),side*.26],.123,[0,.09,side],sable,jet);
      },
      head:[[.53,1.01,.161,.156],[.71,1.063,.232,.223],[.854,1.038,.195,.17],[.948,.941,.147,.143],[1.053,.901,.094,.089],[1.112,.876,.058,.071]],
      headAt:[.644,.978,0], headPaint:(_,i)=>i>=3?gold:sable, eye:[.858,1.066,.027],
      face(s){
        s.stamp(stripe([[.979,.982],[.884,1.011],[.779,1.018],[.751,1.085],[.805,1.149],[.891,1.136],[.95,1.073]],
          [.058,.036,.026,.03,.033,.041,.03]),gold);
        s.stamp(blot(.801,.923,.037,8,.17),gold);
        s.stamp(stripe([[.924,.832],[1.033,.825],[1.093,.847]],[.004,.011,.006]),jet);
      },
      ear:[[.621,1.163,.171],[.574,1.337,.215],.153,jet,'#695146'],nose:[1.097,.935,0],ns:.07,
      front:[.391,.731,.182,.437],hind:[-.472,.757,.189,.421],leg:.101,paw:.107,top:.207,arms:sable,legs:sable,armLow:jet,legLow:jet,
      tail:[[-.771,.757,0],[-.877,.662,0],.063,jet],muzzle:[1.116,.834],
    });
  }
};

const sun_bear: RigSpec = {
  size: 0.36, len: 1.38, young: 0.34, female: 0.85, plan: { ...BEAR, headDown: -0.59, stride: 0.97 },
  build(b) {
    const jet = '#2F2827', gold = '#F6AC55', tawny = '#D8A76C';
    bear(b, {
      hull: [[-0.52, 0.61, 0.42, 0.064], [-0.44, 0.71, 0.305, 0.161], [-0.22, 0.75, 0.281, 0.214], [0.06, 0.74, 0.24, 0.235], [0.30, 0.77, 0.274, 0.199], [0.454, 0.61, 0.338, 0.12]], coat: shade('#463B36', jet, '#201D23', 31, 117),
      neck: [[0.246, 0.532, 0.217, 0.207], [0.38, 0.597, 0.204, 0.207], [0.501, 0.68, 0.163, 0.14]], neckPaint: jet, neckAt: [0.28, 0.55, 0],
      bib(s) {
        s.stamp([[-0.18, 0.67], [-0.062, 0.525], [0.062, 0.525], [0.18, 0.67], [0.148, 0.515], [0, 0.388], [-0.148, 0.515]], gold, { from: 'front' });
        s.stamp([[0.31, 0.651], [0.394, 0.485], [0.499, 0.417], [0.467, 0.517]], gold);
      },
      head: [[0.403, 0.73, 0.115, 0.118], [0.535, 0.746, 0.161, 0.152], [0.627, 0.703, 0.12, 0.133], [0.656, 0.681, 0.1, 0.086], [0.749, 0.652, 0.064, 0.059], [0.78, 0.642, 0.04, 0.05]], headPaint: (a, i) => i >= 3 || i === 2 && a > 52 ? tawny : jet, headAt: [0.473, 0.715, 0],
      eye: [0.637, 0.743, 0.018], ear: [[0.482, 0.835, 0.112], [0.45, 0.935, 0.153], 0.098, jet, '#65534A'], nose: [0.768, 0.679, 0], ns: 0.044,
      front: [0.281, 0.538, 0.135, 0.32], hind: [-0.309, 0.546, 0.139, 0.317], leg: 0.074, paw: 0.08, top: 0.156, arms: jet, legs: jet, armLow: '#221D20', legLow: '#221D20', tail: [[-0.491, 0.613, 0], [-0.546, 0.56, 0], 0.029, jet], muzzle: [0.757, 0.599],
    });
  },
};

export const HUNTERS: Partial<Record<SpeciesId, RigSpec>> = { caracal:spottedCat('caracal'), serval:spottedCat('serval'), ocelot:spottedCat('ocelot'), spectacled_bear,
  cougar, clouded_leopard, lynx, sun_bear, lion, tiger, jaguar, leopard, black_panther, snow_leopard, cheetah, gray_wolf, hyena, brown_bear, black_bear, polar_bear, giant_panda, red_panda, meerkat };
