// Gazelle, wildebeest, gemsbok and ibex. Drawn in metres from side elevations of adults.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';

const INK = '#241E20', MILK = '#F8F2E6';
/** Both horns at once, drawn for the right side. */
const horns = (s: Shape, pts: V3[], radii: number[], color: string, seg = 5) => { for (const z of [1, -1]) s.tube(pts.map(([x, y, w]): V3 => [x, y, w * z]), radii, color, seg); };

/* ---- Thomson's gazelle: a black bar between fawn and white, and ringed horns ---- */
const FAWN = '#D19A57', FAWN_D = '#B57C3F';
const gazelle: RigSpec = {
  size: 0.27, len: 1, young: 0.42, female: 0.92, plan: { sleep: ['sternal'], chin: 0.35, walkNeck: -0.04, runNeck: -0.25, headDown: -0.35, tail: 'swish', stride: 1.2, shy: 0.45, run: 'bound', oneLeg: 0.15 },
  build(b) {
    const k = b.v.young ? 0.12 : b.v.male ? 1 : 0.5;
    b.part('torso', null, [-0.02, 0.54, 0], s => s.hull([[-0.37, 0.6, 0.5, 0.035], [-0.31, 0.685, 0.45, 0.105], [-0.15, 0.7, 0.405, 0.135], [0.03, 0.685, 0.37, 0.145], [0.18, 0.7, 0.355, 0.13], [0.29, 0.64, 0.4, 0.09], [0.345, 0.55, 0.47, 0.035]],
      (a, i) => (i < 1 ? MILK : a < 34 ? FAWN_D : a < 84 ? FAWN : a < 112 && i > 1 && i < 5 ? INK : a < 112 ? FAWN : MILK), { soft: 4 }));
    b.part('neck', 'torso', [0.24, 0.57, 0], s => s.limb([[0.18, 0.52, 0.108, 0.078], [0.32, 0.7, 0.08, 0.056], [0.405, 0.86, 0.06, 0.046]], a => (a > 128 ? MILK : a < 45 ? FAWN_D : FAWN)));
    b.part('head', 'neck', [0.4, 0.86, 0], s => {
      s.limb([[0.36, 0.885, 0.04, 0.04], [0.42, 0.87, 0.066, 0.052], [0.51, 0.805, 0.047, 0.038], [0.595, 0.74, 0.031, 0.029], [0.62, 0.72, 0.022, 0.023]], (a, i) => (i > 2 && a < 90 ? INK : a > 112 ? MILK : a < 40 ? '#B06A38' : FAWN), { seg: 8, caps: 'end' });
      s.stamp(stripe([[0.452, 0.872], [0.52, 0.8], [0.585, 0.732]], [0.012, 0.024, 0.014]), INK).stamp(stripe([[0.42, 0.915], [0.5, 0.85], [0.55, 0.795]], [0.018, 0.018, 0.008]), MILK).gaze(0.447, 0.88, 0.0155, undefined, { ...DOE, tilt: -0.3 });
      horns(s, [[0.408, 0.915, 0.026], [0.392, 0.915 + 0.12 * k, 0.034], [0.345, 0.915 + 0.24 * k, 0.05], [0.352, 0.915 + 0.34 * k, 0.05]], [0.02, 0.0185, 0.0135, 0.003], INK, 5);
    }, { tag: b.v.young ? 'fawn' : b.v.male ? 'buck' : '' });
    b.pair('ear', 'head', [0.378, 0.91, 0.034], s => s.leaf([0.38, 0.905, 0.032], [0.315, 1.005, 0.095], 0.058, [0.7, 0, 0.7], FAWN, MILK, { broad: 0.45 }), { chiral: true });
    b.part('tail', 'torso', [-0.355, 0.62, 0], s => s.limb([[-0.345, 0.63, 0.022], [-0.405, 0.54, 0.02], [-0.42, 0.42, 0.005]], INK, { seg: 5 }));
    const mark = (s: Shape) => s.stamp(stripe([[-0.33, 0.66], [-0.31, 0.55], [-0.3, 0.46]], [0.02, 0.022, 0]), INK);
    hoofLeg(b, 'front', { x: 0.21, y: 0.5, k: 0.27, z: 0.068, top: 0.095, wide: 0.055, arm: 0.036, bone: 0.0165, hoof: 0.027, up: FAWN, low: bands(FAWN, FAWN, '#E9CFA4', INK) });
    hoofLeg(b, 'hind', { x: -0.19, y: 0.55, k: 0.305, z: 0.07, top: 0.125, wide: 0.066, arm: 0.042, bone: 0.0172, hoof: 0.026, back: 0.09, foot: -0.055, up: FAWN, low: bands(FAWN, FAWN, '#E9CFA4', INK), mark });
    b.muzzle = [0.635, 0.695];
  },
};

/* ---- blue wildebeest: high in the shoulder, black in the face, with a beard ---- */
const SLATE = '#7D7672', SLATE_D = '#5C5654', SHAG = '#2D2626';
const wildebeest: RigSpec = {
  size: 0.55, len: 2.15, young: 0.46, female: 0.93, plan: { sleep: ['sternal', 'stand'], chin: 0.35, walkNeck: -0.02, runNeck: 0.02, headDown: -0.45, stride: 1.1, shy: 0.25, heave: 0.03 },
  build(b) {
    const calf = b.v.young, A = calf ? '#B98E5E' : SLATE, D = calf ? '#96703F' : SLATE_D, k = calf ? 0.16 : b.v.male ? 1 : 0.8, tag = calf ? 'calf' : '';
    b.part('torso', null, [-0.05, 0.95, 0], s => {
      s.hull([[-0.75, 1.02, 0.86, 0.06], [-0.66, 1.15, 0.74, 0.19], [-0.38, 1.21, 0.65, 0.265], [0, 1.24, 0.56, 0.3], [0.3, 1.38, 0.53, 0.28, 0.45], [0.5, 1.34, 0.6, 0.2], [0.64, 1.1, 0.76, 0.09]], shade(D, A, D, 34, 128));
      if (!calf) for (const [x, w] of [[0.02, 0.03], [0.13, 0.036], [0.24, 0.04], [0.35, 0.042], [0.46, 0.04]]) s.stamp(stripe([[x - 0.05, 1.32], [x, 1.1], [x + 0.015, 0.84]], [w, w * 1.05, 0]), SHAG);
    }, { tag });
    b.part('neck', 'torso', [0.42, 1.08, 0], s => {
      s.limb([[0.36, 1.03, 0.27, 0.16], [0.62, 1.22, 0.205, 0.125], [0.82, 1.36, 0.145, 0.1]], calf ? A : a => (a > 140 ? SHAG : A), { seg: 7 });
      if (calf) return; for (let i = 0; i < 9; i++) { const t = i / 8, x = 0.3 + 0.5 * t, y = 1.33 + 0.2 * t; for (const z of [1, -1]) s.lock([x, y, 0.02 * z], [x - 0.17, y - 0.25 - 0.06 * (i % 2), 0.165 * z], 0.12, [-0.3, 0.7, z], SHAG); }        // the mane falls to both sides
      for (let i = 0; i < 6; i++) { const t = i / 5, x = 0.46 + 0.4 * t, y = 0.9 + 0.27 * t; for (const z of [1, -1]) s.lock([x, y + 0.06, 0.05 * z], [x - 0.04, y - 0.19, 0.02 * z], 0.09, [0.3, -0.1, z], SHAG, '#4A3F3C'); }        // and the beard hangs
    }, { tag });
    b.part('head', 'neck', [0.8, 1.36, 0], s => {
      s.limb([[0.73, 1.42, 0.09, 0.085], [0.87, 1.36, 0.145, 0.112], [1.03, 1.15, 0.108, 0.082], [1.17, 0.95, 0.092, 0.086], [1.22, 0.88, 0.066, 0.076]], calf ? (_, i) => (i > 1 ? '#5A4636' : A) : (a, i) => (i === 0 && a > 90 ? SLATE_D : SHAG), { seg: 8, caps: 'end' });
      if (!calf) for (const z of [0.05, -0.05, 0]) s.lock([0.84, 1.5, z], [0.98, 1.36, z * 2], 0.09, [0.6, 0.8, z * 4], SHAG);
      horns(s, [[0.83, 1.45, 0.06], [0.84, 1.45 - 0.04 * k, 0.06 + 0.16 * k], [0.86, 1.45 + 0.02 * k, 0.06 + 0.28 * k], [0.87, 1.45 + 0.17 * k, 0.06 + 0.29 * k], [0.86, 1.45 + 0.27 * k, 0.06 + 0.2 * k]], [0.062, 0.055, 0.046, 0.03, 0.005], '#6B5D55', 6);
      s.gaze(0.945, 1.335, 0.026, calf ? '#1B1418' : '#0D0A0C', { ...DOE, tilt: -0.45 }).stamp(stripe([[1.2, 0.94], [1.235, 0.9]], [0.012, 0.018]), '#6B5F5C');
    }, { tag: calf ? 'calf' : b.v.male ? 'bull' : '' });
    b.pair('ear', 'head', [0.78, 1.42, 0.09], s => s.leaf([0.78, 1.42, 0.085], [0.68, 1.36, 0.25], 0.1, [0.7, 0.1, 0.6], A, SHAG, { broad: 0.5 }), { chiral: true, tag });
    b.part('tail', 'torso', [-0.72, 1.05, 0], s => { s.limb([[-0.7, 1.08, 0.036], [-0.82, 0.86, 0.028], [-0.87, 0.6, 0.054], [-0.87, 0.3, 0.01]], bands(D, SHAG, SHAG), { seg: 5 }); }, { tag });
    const L = calf ? '#A67C4C' : '#8A7460';
    hoofLeg(b, 'front', { x: 0.4, y: 0.88, k: 0.46, z: 0.135, top: 0.19, wide: 0.1, arm: 0.083, bone: 0.04, hoof: 0.058, up: bands(A, A, L), low: bands(L, L, L, INK), tag });
    hoofLeg(b, 'hind', { x: -0.44, y: 0.94, k: 0.5, z: 0.14, top: 0.235, wide: 0.12, arm: 0.09, bone: 0.04, hoof: 0.056, back: 0.15, foot: -0.1, up: bands(A, A, A, L), low: bands(L, L, L, INK), tag });
    b.muzzle = [1.25, 0.835];
  },
};

/* ---- gemsbok: a painted face and two straight swords ---- */
const DUST = '#BDA68B', DUST_D = '#9C866E';
const gemsbok: RigSpec = {
  size: 0.5, len: 1.95, young: 0.44, female: 0.95, plan: { sleep: ['sternal'], chin: 0.35, walkNeck: -0.06, runNeck: -0.2, headDown: -0.4, stride: 1.1, shy: 0.3 },
  build(b) {
    const calf = b.v.young, A = calf ? '#C39B69' : DUST, K = calf ? '#8A6A4A' : INK, tag = calf ? 'calf' : '', k = calf ? 0.08 : b.v.male ? 0.92 : 1;
    b.part('torso', null, [-0.04, 0.95, 0], s => s.hull([[-0.74, 1.02, 0.86, 0.06], [-0.65, 1.17, 0.74, 0.19], [-0.36, 1.22, 0.64, 0.275], [0, 1.19, 0.575, 0.305], [0.3, 1.25, 0.555, 0.275], [0.5, 1.18, 0.62, 0.19], [0.63, 1.0, 0.78, 0.085]],
      (a, i) => (a < 12 ? K : a < 98 ? (a < 40 ? DUST_D : A) : a < 122 && i > 0 && i < 5 ? K : a < 122 ? A : MILK), { soft: 4 }), { tag });
    b.part('neck', 'torso', [0.42, 1.0, 0], s => s.limb([[0.36, 0.97, 0.25, 0.165], [0.61, 1.22, 0.18, 0.115], [0.79, 1.43, 0.125, 0.09]], a => (a < 14 || a > 156 ? K : A), { seg: 7, soft: 4 }), { tag });
    b.part('head', 'neck', [0.78, 1.44, 0], s => {
      s.limb([[0.71, 1.5, 0.078, 0.076], [0.84, 1.46, 0.128, 0.1], [1.0, 1.3, 0.095, 0.072], [1.13, 1.16, 0.074, 0.064], [1.18, 1.1, 0.05, 0.054]], (_, i) => (i === 0 ? A : MILK), { seg: 8, caps: 'end' });
      s.stamp([[0.86, 1.6], [0.98, 1.47], [1.08, 1.34], [1.02, 1.32], [0.92, 1.43], [0.82, 1.52]], K).stamp(stripe([[0.84, 1.58], [0.92, 1.45], [0.93, 1.32], [0.88, 1.2]], [0.04, 0.062, 0.06, 0.03]), K).stamp(stripe([[1.05, 1.31], [1.14, 1.2], [1.16, 1.12]], [0.05, 0.1, 0.05]), K).gaze(0.925, 1.455, 0.025, '#0E0A0C', { ...DOE, tilt: -0.45 });
      horns(s, [[0.8, 1.56, 0.045], [0.8 - 0.26 * k, 1.56 + 0.46 * k, 0.045 + 0.05 * k], [0.8 - 0.5 * k, 1.56 + 0.92 * k, 0.045 + 0.1 * k]], [0.036, 0.028, 0.004], '#2E2726', 6);
    }, { tag: calf ? 'calf' : b.v.male ? 'bull' : '' });
    b.pair('ear', 'head', [0.75, 1.54, 0.07], s => s.leaf([0.755, 1.53, 0.068], [0.67, 1.66, 0.21], 0.105, [0.7, 0, 0.7], A, MILK, { broad: 0.5 }), { chiral: true, tag });
    b.part('tail', 'torso', [-0.71, 1.06, 0], s => s.limb([[-0.69, 1.09, 0.034], [-0.81, 0.86, 0.027], [-0.86, 0.62, 0.055], [-0.86, 0.32, 0.01]], bands(K, K, K), { seg: 5 }), { tag });
    hoofLeg(b, 'front', { x: 0.4, y: 0.86, k: 0.45, z: 0.14, top: 0.18, wide: 0.1, arm: 0.082, bone: 0.04, hoof: 0.06, up: bands(A, K, K), low: bands(MILK, MILK, MILK, INK), tag, mark: s => s.stamp(stripe([[0.41, 0.5], [0.41, 0.4]], [0.12, 0.05]), K) });
    hoofLeg(b, 'hind', { x: -0.42, y: 0.94, k: 0.49, z: 0.145, top: 0.24, wide: 0.125, arm: 0.095, bone: 0.041, hoof: 0.058, back: 0.15, foot: -0.1, up: bands(A, A, K, K), low: bands(MILK, MILK, MILK, INK), tag });
    b.muzzle = [1.205, 1.05];
  },
};

/* ---- Alpine ibex: short legs, thick neck, and horns that sweep back over the shoulders ---- */
const ROCK = '#A08566', ROCK_D = '#6F5743', ROCK_L = '#D8C7AB';
const ibex: RigSpec = {
  size: 0.36, len: 1.4, young: 0.4, female: 0.8, plan: { sleep: ['sternal'], chin: 0.35, walkNeck: -0.02, runNeck: -0.2, headDown: -0.4, stride: 1, shy: 0.35, run: 'bound', oneLeg: 0.15 },
  build(b) {
    const billy = b.v.male && !b.v.young, k = b.v.young ? 0.12 : b.v.male ? 1 : 0.36, low = bands(ROCK_D, ROCK_D, '#4A3A2E', INK);
    b.part('torso', null, [-0.02, 0.7, 0], s => s.hull([[-0.53, 0.76, 0.6, 0.05], [-0.45, 0.88, 0.49, 0.15], [-0.22, 0.915, 0.42, 0.215], [0.04, 0.9, 0.375, 0.235], [0.26, 0.93, 0.365, 0.21], [0.4, 0.86, 0.43, 0.145], [0.485, 0.72, 0.55, 0.055]], shade(ROCK_D, ROCK, ROCK_L, 24, 136)));
    b.part('neck', 'torso', [0.3, 0.76, 0], s => s.limb([[0.25, 0.72, 0.19, 0.14], [0.44, 0.92, 0.155, 0.115], [0.56, 1.06, 0.11, 0.088]], shade(ROCK_D, ROCK, ROCK, 24, 150), { seg: 7 }));
    b.part('head', 'neck', [0.55, 1.06, 0], s => {
      s.limb([[0.5, 1.1, 0.066, 0.066], [0.6, 1.075, 0.1, 0.084], [0.72, 0.98, 0.074, 0.06], [0.82, 0.9, 0.054, 0.05], [0.855, 0.87, 0.036, 0.042]], (a, i) => (i > 2 ? '#7A6350' : a < 45 ? ROCK_D : a > 130 ? ROCK_L : ROCK), { seg: 8, caps: 'end' });
      horns(s, [[0.6, 1.14, 0.045], [0.6 - 0.08 * k, 1.14 + 0.27 * k, 0.045 + 0.05 * k], [0.6 - 0.26 * k, 1.14 + 0.44 * k, 0.045 + 0.11 * k], [0.6 - 0.48 * k, 1.14 + 0.42 * k, 0.045 + 0.16 * k], [0.6 - 0.62 * k, 1.14 + 0.24 * k, 0.045 + 0.19 * k]], [0.052, 0.05, 0.042, 0.03, 0.006], '#6E5B48', 6);
      if (billy) for (const z of [1, -1]) for (const [x, y, w, a] of [[0.605, 1.26, 0.06, 0.35], [0.585, 1.37, 0.08, 0.7], [0.525, 1.48, 0.1, 1.05], [0.44, 1.56, 0.125, 1.4], [0.335, 1.605, 0.15, 1.7], [0.225, 1.59, 0.175, 2.05]] as [number, number, number, number][]) s.stud([x, y, w * z], [Math.cos(a), Math.sin(a), 0], 0.036, 0.03, '#8E7860', { long: 1, sides: 4 });     // knobs along the front of each horn
      if (billy) for (const z of [0.012, -0.012]) s.lock([0.74, 0.92, z], [0.7, 0.79, z], 0.06, [0.4, 0, z * 80], ROCK_D);
      s.gaze(0.665, 1.06, 0.021, undefined, { ...DOE, tilt: -0.35 });
    }, { tag: b.v.young ? 'kid' : b.v.male ? 'billy' : '' });
    b.pair('ear', 'head', [0.53, 1.12, 0.06], s => s.leaf([0.53, 1.115, 0.058], [0.46, 1.17, 0.16], 0.072, [0.7, 0, 0.6], ROCK, ROCK_L, { broad: 0.5 }), { chiral: true });
    b.part('tail', 'torso', [-0.5, 0.8, 0], s => s.limb([[-0.49, 0.81, 0.032], [-0.57, 0.76, 0.024], [-0.6, 0.69, 0.006]], ROCK_D, { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.29, y: 0.66, k: 0.34, z: 0.105, top: 0.14, wide: 0.08, arm: 0.06, bone: 0.032, hoof: 0.044, up: bands(ROCK, ROCK, ROCK_D), low });
    hoofLeg(b, 'hind', { x: -0.27, y: 0.71, k: 0.375, z: 0.11, top: 0.18, wide: 0.095, arm: 0.068, bone: 0.032, hoof: 0.042, back: 0.11, foot: -0.06, up: bands(ROCK, ROCK, ROCK, ROCK_D), low });
    b.muzzle = [0.875, 0.835];
  },
};

type Browser = 'red_deer' | 'bongo' | 'kudu' | 'scimitar_oryx';
function antlers(s: Shape): void {
  const bone = '#A77D54', ivory = '#E7C897';
  // Beam, brow, bez, trez, and a branching crown.
  horns(s, [[0.838, 1.55, 0.069], [0.824, 1.73, 0.133], [0.637, 1.945, 0.302], [0.405, 2.184, 0.398], [0.337, 2.443, 0.45]], [0.047, 0.044, 0.038, 0.033, 0.006], bone);
  for (const [x, y, z, dx, dy] of [[0.83, 1.635, 0.112, 0.245, 0.14], [0.819, 1.74, 0.144, 0.16, 0.211], [0.655, 1.917, 0.282, 0.163, 0.243], [0.415, 2.165, 0.398, 0.138, 0.243], [0.413, 2.17, 0.397, -0.295, 0.123], [0.365, 2.306, 0.425, 0.021, 0.17]]) {
    horns(s, [[x, y, z], [x + dx * 0.67, y + dy * 0.46, z + 0.031], [x + dx, y + dy, z + 0.048]], [0.029, 0.019, 0.003], ivory);
  }
}
function spiral(s: Shape, long: boolean): void {
  const line: V3[] = [], widths: number[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18, theta = u * Math.PI * (long ? 4.7 : 2.56), r = (long ? 0.121 : 0.071) * Math.min(1, u * 5);
    line.push([0.84 - u * (long ? 0.345 : 0.457) + Math.sin(theta) * r, 1.55 + u * (long ? 1.05 : 0.67), 0.061 + u * (long ? 0.29 : 0.155) - Math.cos(theta) * r]);
    widths.push(0.004 + (1 - u ** 1.72) * 0.047);
  }
  horns(s, line, widths, long ? '#5F4940' : '#3A2923', 6);
}
function browsingDeer(kind: Browser): RigSpec {
  const deer = kind === 'red_deer', kudu = kind === 'kudu', bongo = kind === 'bongo', oryx = kind === 'scimitar_oryx';
  const wine = bongo ? '#A34026' : deer ? '#A5532A' : kudu ? '#96755F' : '#F1E2C9';
  const umber = bongo ? '#6B281B' : deer ? '#613529' : kudu ? '#60534C' : '#B55639';
  const neck = oryx ? '#C46B45' : deer ? '#77402C' : wine;
  const broad = bongo ? 1.16 : deer ? 1.045 : 1;
  const shoulder = kudu ? 1.32 : bongo ? 1.196 : 1.257;
  return {
    size: kudu ? 0.61 : bongo ? 0.57 : 0.55, len: 2.06, young: 0.385, female: deer ? 0.81 : kudu ? 0.87 : 0.96,
    plan: { sleep: ['sternal'], chin: 0.33, walkNeck: -0.064, runNeck: -0.23, headDown: -0.44, stride: kudu ? 1.25 : 1.09, shy: 0.38 },
    build(b) {
      const tag = b.v.young ? 'calf' : b.v.male ? 'adultMale' : 'adultFemale';
      const stock = deer && tag === 'adultMale';
      b.part('torso', null, [0, 0.967, 0], s => {
        s.hull([[-0.768, 1.066, 0.83, 0.079], [-0.648, 1.226, 0.746, 0.195 * broad], [-0.428, 1.29, 0.7, 0.248 * broad], [-0.05, shoulder - 0.043, 0.597, 0.296 * broad], [0.306, shoulder, 0.566, 0.247 * broad], [0.495, shoulder - 0.05, 0.63, 0.186], [0.658, 1.022, 0.771, 0.081]],
          (a, i) => deer && i === 0 ? '#EED3A2' : a < 14 && !oryx ? umber : a < 126 ? wine : bongo ? '#D68652' : '#EFDABB', { soft: 3 });
        if (bongo || kudu) {
          const n = bongo ? 12 : 7;
          for (let i = 0; i < n; i++) {
            const x = -0.63 + i * 1.017 / (n - 1);
            s.stamp(stripe([[x, 1.332], [x, 1.155], [x + 0.032, 0.967], [x + 0.068, 0.731 + 0.045 * Math.sin(i * 7)]], [0.018, 0.026, 0.024, 0]), MILK);
          }
        }
        if (deer && b.v.young) for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) s.stamp(blot(i * 0.105 - 0.584, 1.102 - j * 0.147 + 0.041 * Math.sin(11 * i + j), 0.029, 5, 0.13), MILK);
      }, { tag: b.v.young && deer ? 'spots' : '' });
      b.part('neck', 'torso', [0.415, 1.022, 0], s => {
        s.limb([[0.327, 0.992, stock ? 0.315 : 0.244, 0.186], [0.573, 1.194, stock ? 0.246 : 0.183, 0.127], [0.806, 1.443, 0.138, 0.101]], a => a < 18 ? umber : neck, { seg: 7 });
        if (kudu || stock) for (let i = 0; i < 5; i++) {
          const x = 0.526 + 0.064 * i, y = 0.821 + 0.089 * i;
          s.lock([x, y, 0], [x - 0.044, y - 0.22, 0], 0.177, [1, 0.35, 0], umber, '#513B2F');
        }
        if (bongo) s.stamp(stripe([[0.613, 0.93], [0.637, 1.036], [0.609, 1.237]], [0.065, 0.052, 0]), MILK);
      }, { tag: stock ? 'mane' : '' });
      b.part('head', 'neck', [0.8, 1.449, 0], s => {
        s.limb([[0.719, 1.5, 0.078, 0.085], [0.838, 1.463, 0.14, 0.116], [0.963, 1.364, 0.098, 0.087], [1.11, 1.252, 0.089, 0.074], [1.177, 1.2, 0.075, 0.065], [1.20, 1.193, 0.053, 0.047]], (a, i) => i === 4 ? INK : a > 122 ? MILK : kudu ? umber : wine, { seg: 8, caps: 'end' });
        if (!deer) {
          s.stamp(stripe([[0.902, 1.603], [0.975, 1.436], [1.085, 1.393]], [0.05, 0.049, 0.019]), oryx ? umber : MILK);
          s.stamp(blot(0.91, 1.343, 0.036, 6, 0), oryx ? umber : MILK);
          if (bongo) s.stamp(blot(0.841, 1.328, 0.022, 5, 0.08), MILK);
        }
        s.gaze(0.921, 1.472, 0.023, undefined, { ...DOE, tilt: -0.4 });
        if (b.v.young) return;
        if (stock) antlers(s);
        if (bongo || kudu && b.v.male) spiral(s, kudu);
        if (oryx) horns(s, [[0.836, 1.55, 0.053], [0.771, 1.758, 0.081], [0.627, 1.922, 0.11], [0.421, 2.049, 0.127], [0.139, 2.121, 0.148], [-0.12, 2.13, 0.153]], [0.042, 0.039, 0.034, 0.026, 0.016, 0.002], '#362E2D', 6);
      }, { tag });
      b.pair('ear', 'head', [0.774, 1.53, 0.08], s => s.leaf([0.774, 1.53, 0.08], [0.686, kudu ? 1.77 : 1.671, kudu || bongo ? 0.321 : 0.211], kudu || bongo ? 0.16 : 0.106, [0.81, 0, 0.51], umber, MILK, { broad: 0.39 }), { chiral: true });
      b.part('tail', 'torso', [-0.718, 1.09, 0], s => {
        if (deer) s.limb([[-0.685, 1.131, 0.052], [-0.772, 1.077, 0.056], [-0.813, 0.984, 0.021]], bands(wine, MILK), { seg: 5 });
        else s.limb([[-0.694, 1.082, 0.039], [-0.791, 0.872, 0.033], [-0.827, 0.609, 0.058], [-0.814, 0.381, 0.014]], bands(wine, umber, INK), { seg: 5 });
      });
      const low = deer ? bands(wine, wine, umber, INK) : bands(bongo || kudu ? INK : wine, MILK, MILK, INK);
      hoofLeg(b, 'front', { x: 0.406, y: 0.885, k: 0.466, z: 0.139, top: 0.165, wide: 0.102, arm: 0.085, bone: 0.039, hoof: 0.059, up: bands(wine, wine, bongo ? INK : wine), low });
      hoofLeg(b, 'hind', { x: -0.465, y: 0.963, k: 0.495, z: 0.152, top: 0.236, wide: 0.126, arm: 0.1, bone: 0.042, hoof: 0.061, back: 0.142, foot: -0.076, up: bands(wine, wine, wine, bongo ? INK : wine), low });
      b.muzzle = [1.2, 1.139];
    },
  };
}

export const ANTELOPES: Partial<Record<SpeciesId, RigSpec>> = { gazelle, wildebeest, gemsbok, ibex, red_deer: browsingDeer('red_deer'), bongo: browsingDeer('bongo'), kudu: browsingDeer('kudu'), scimitar_oryx: browsingDeer('scimitar_oryx') };
