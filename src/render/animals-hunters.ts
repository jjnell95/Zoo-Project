// Cats, the wolf, bears and the red panda. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad, shade, stripe, type Paint, type RigBuilder, type Shape, type V2, type V3 } from './animals-rig.ts';
import { brown_bear, black_bear, polar_bear } from './animals-bears.ts';
import { giant_panda, red_panda } from './animals-pandas.ts';
import { gray_wolf } from './animals-wolf.ts';
import { CAT, lion, cheetah, tiger, leopard, black_panther, snow_leopard, jaguar } from './animals-big-cats.ts';
import { hyena } from './animals-hyena.ts';
import { pawLeg } from './animals-limbs.ts';

/* ------------------------------------------------------------------ cats: one plan, five builds */
export interface Cat {
  L: number; H: number; D: number; W: number;    // trunk length, height at the shoulder, depth of chest, half width
  rump?: number; tuck: number;                   // hip height against shoulder, belly rise at the waist
  neck: V2; nr: number;                          // head joint, half depth of the neck
  S: number; nose?: number;                      // head length, muzzle length factor
  leg: number; paw: number;                      // half thickness of the forearm, half width of the paw
  ear?: (s: Shape, x: number, y: number, S: number) => void;
  eyes?: (s: Shape, x: number, y: number, S: number) => void;
  tail: Ringy; ears?: number; tufts?: boolean; pawColor?: string;
  coat: Paint; main: string; pale: string; dark: string; inner: string;
  body?: (s: Shape) => void; face?: (s: Shape, x: number, y: number, S: number) => void; arm?: (s: Shape) => void; thigh?: (s: Shape) => void; nape?: (s: Shape) => void;
  tailPaint: Paint; tail2Paint: Paint; iris?: string; leather?: string;
  tag?: string;
}
type Ringy = [number, number, number][];         // tail stations, the middle one is the second joint
export { CAT } from './animals-big-cats.ts';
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
    if (!o.eyes) s.gaze(hx+.177*S,hy+.113*S,.058*S,'#251915')
     .gaze(hx+.184*S,hy+.11*S,.041*S,o.iris ?? '#C88C3D')
     .gaze(hx+.19*S,hy+.112*S,.026*S);
    o.face?.(s, hx, hy, S);
    o.eyes?.(s, hx, hy, S);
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
    if (o.ear) { o.ear(s, hx, hy, S); return; }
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
  b.part('tail', 'torso', [o.tail[0][0] + 0.03 * L, o.tail[0][1], 0], s => s.limb(o.tail, tailBands, { span: [0, mid], seg: 5, bends: 2, caps: 'none' }), {tag:o.tag});
  b.part('tail2', 'tail', [o.tail[mid][0], o.tail[mid][1], 0], s => s.limb(o.tail, tailBands, { span: [mid, o.tail.length - 1], seg: 5, bends: 2, caps: 'end' }), {tag:o.tag});
  pawLeg(b, 'front', { x: e - 0.17 * L, y: H * 0.72, k: H * 0.47, z: W * 0.66, top: D * 0.36, wide: W * 0.44, arm: o.leg * 1.2, bone: o.leg, paw: o.paw, up: o.main, low: o.pawColor ?? o.main, mark: o.arm, toes: o.pawColor ?? o.main, toe: 1.37, tag:o.tag });
  pawLeg(b, 'hind', { x: a + 0.2 * L, y: hr * 0.72, k: H * 0.27, z: W * 0.66, top: D * 0.44, wide: W * 0.46, arm: o.leg * 1.2, bone: o.leg * 0.84, paw: o.paw * 0.95, up: o.main, low: o.pawColor ?? o.main, mark: o.thigh, toes: o.pawColor ?? o.main, toe: 1.37, tag:o.tag });
  b.muzzle = [hx + (0.28 + 0.22 * (o.nose ?? 1)) * S, hy - 0.24 * S];
}

const SNOWY = '#F8F1E2', INK = '#241C1E';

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
