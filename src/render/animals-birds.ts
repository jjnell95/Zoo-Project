// Ostrich, flamingo, two penguins and peafowl. Drawn in metres. The joint halfway down a bird's leg is its ankle, so it points back.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, shade, type Paint, type RigBuilder, type Shape, type V2, type V3 } from './animals-rig.ts';

const INK = '#2A2226';
export interface BirdLeg { hip: V3; ankle: V2; sole: V2; thigh: number; shin: number; bone: number; toe: number; claws?: boolean; up: Paint; low: string; feather?: number; tag?: string }
/** Thigh hidden in plumage, bare shin, ankle, long foot bone and splayed toes. */
export function birdLeg(b: RigBuilder, o: BirdLeg): void {
  const [hx, hy, z] = o.hip, [ax, ay] = o.ankle, [sx] = o.sole, f = o.feather ?? 0.5, t = o.toe, r = o.bone;
  b.leg('hind', {
    hip: o.hip, knee: [ax, ay, z], sole: [sx, 0, z], bend: 1, tag: o.tag,
    upper: s => s.limb([[hx, hy, o.thigh, o.thigh * 0.7], [hx + (ax - hx) * f, hy + (ay - hy) * f, o.shin, o.shin * 0.85], [ax, ay, r * 1.5, r * 1.4]], o.up, { z, seg: 5, caps: 'none' }),
    lower: s => { s.limb([[ax, ay + r, r * 1.5, r * 1.4], [ax + (sx - ax) * 0.25, ay * 0.75, r, r * 0.9], [sx, t * 0.12, r * 1.1, r]], o.low, { z, seg: 4 });
      if (s.fine && o.claws) {
        for (const dir of [-1,0,1,2]) {
          const x=dir===2?-.43:dir===0?.96:.78, w=dir===2?0:dir*.48;
          s.tube([[sx,.116*t,z],[sx+x*t*.523,.057*t,z+.55*t*w],[sx+t*x,.033*t,z+t*w]],
            [t*.081,t*.044,t*.022],o.low,4);
          s.stud([sx+t*x,.032*t,z+t*w],[x,-.259,w],t*.028,t*.093,INK,{sides:4});
        }
        return;
      }
      s.sheet([[[sx - t * 0.18, 0.004, z], [sx + t * 0.72, 0.004, z - t * 0.42], [sx + t * 0.42, 0.006, z - t * 0.12], [sx + t, 0.004, z], [sx + t * 0.42, 0.006, z + t * 0.12], [sx + t * 0.72, 0.004, z + t * 0.42]]], o.low).sheet([[[sx - r, t * 0.2, z], [sx + t * 0.7, 0.008, z], [sx - r, 0.004, z]]], o.low); },
  });
}
export const BIRD: Partial<Plan> = { walk: 'biped', run: 'sprint', eat: 'peck', drink: 'peck', sleep: ['tuck'], sit: 'perch', tail: 'still', tailRun: 0.1, bob: 0.22, heave: 0.02, oneLeg: 0.1, headDown: -0.7, neckMax: 2.6, walkNeck: 0, runNeck: -0.12, shy: 0.55, look: 1.3 };

/* ---- ostrich ---- */
const SKIN = '#D9B3A0', DOWN = '#6E625C';
const ostrich: RigSpec = {
  size: 0.45, len: 1.75, young: 0.3, female: 0.93, plan: { ...BIRD, bob: 0.12, neckW: [0.88, 0.12], neckMax: 3.1, stride: 1.1, headDown: -1.0, shy: 0.75, oneLeg: 0 },
  build(b) {
    const cock = b.v.male && !b.v.young, C = cock ? '#2B272B' : '#8A7A6C', D = cock ? '#1D1A1E' : DOWN, PL = cock ? '#F6F2EA' : '#B9A998', tag = cock ? 'cock' : '';
    b.part('torso', null, [0, 1.2, 0], s => s.hull([[-0.52, 1.3, 1.12, 0.1], [-0.42, 1.46, 0.95, 0.26], [-0.12, 1.52, 0.86, 0.33], [0.18, 1.46, 0.9, 0.29], [0.36, 1.34, 1.0, 0.19], [0.46, 1.24, 1.1, 0.08]], shade(C, C, D), { seg: 8 }), { tag });
    b.pair('wing', 'torso', [0.22, 1.36, 0.25], s => {
      s.hull([[-0.46, 1.26, 1.14, 0.03], [-0.28, 1.44, 1.02, 0.09], [-0.02, 1.48, 0.96, 0.12], [0.2, 1.42, 1.06, 0.09], [0.32, 1.32, 1.18, 0.02]], shade(C, C, D), { seg: 7, z: [0.2, 0.23, 0.26, 0.23, 0.2] });
      s.sheet([[[0.14, 1.12, 0.33], [0.1, 0.88, 0.34], [0, 0.98, 0.36], [-0.07, 0.82, 0.36], [-0.17, 0.95, 0.35], [-0.3, 0.86, 0.33], [-0.32, 1.06, 0.29], [-0.1, 1.12, 0.36]]], PL);
    }, { chiral: true, tag });
    b.part('tail', 'torso', [-0.46, 1.3, 0], s => { for (const [y, z, l] of [[1.36, 0, 0.36], [1.28, 0.09, 0.32], [1.28, -0.09, 0.32], [1.16, 0.06, 0.34], [1.16, -0.06, 0.34]]) s.sheet([[[-0.44, y + 0.07, z], [-0.46 - l * 0.6, y + 0.1, z * 1.6], [-0.46 - l, y - 0.06, z * 1.8], [-0.46 - l * 0.7, y - 0.14, z * 1.5], [-0.44, y - 0.09, z]]], PL); }, { tag });
    b.part('neck', 'torso', [0.38, 1.24, 0], s => { s.limb([[0.32, 1.24, 0.13, 0.12], [0.5, 1.38, 0.065, 0.058], [0.56, 1.62, 0.046, 0.042], [0.57, 1.8, 0.04, 0.036]], cock ? bands('#F6F2EA', SKIN) : bands(C, '#C9AD9A'), { caps: 'none' }); }, { tag });
    b.part('neck2', 'neck', [0.57, 1.8, 0], s => s.limb([[0.57, 1.78, 0.04, 0.036], [0.55, 2.0, 0.036, 0.032], [0.56, 2.16, 0.036, 0.033]], cock ? SKIN : '#C9AD9A', { caps: 'none' }), { tag });
    b.part('head', 'neck2', [0.56, 2.16, 0], s => s.limb([[0.52, 2.18, 0.035, 0.04], [0.58, 2.19, 0.056, 0.055], [0.66, 2.17, 0.036, 0.042], [0.76, 2.145, 0.018, 0.034], [0.79, 2.14, 0.008, 0.018]], (_, i) => (i > 1 ? '#C98F7B' : DOWN), { seg: 7 }).gaze(0.61, 2.195, 0.02));
    birdLeg(b, { hip: [0.02, 1.1, 0.16], ankle: [-0.1, 0.56], sole: [0.03, 0], thigh: 0.2, shin: 0.075, bone: 0.032, toe: 0.2, up: bands(cock ? SKIN : '#C9AD9A', cock ? SKIN : '#C9AD9A'), low: '#B98A76', feather: 0.55, tag });
    b.muzzle = [0.8, 2.12];
  },
};

/* ---- American flamingo ---- */
const CORAL = '#F58E86', CORAL_D = '#EE6A66', SALMON = '#F9AEA2';
const flamingo: RigSpec = {
  size: 0.3, len: 1.1, young: 0.35, female: 0.92,
  plan: { ...BIRD, eat: 'filter', bob: 0.1, neckW: [0.9, 0.1], headDown: -2.1, neckMax: 3.2, sleep: ['stork'], oneLeg: 0.5, shy: 0.2, wade: true, heave: 0.015 },
  build(b) {
    const chick = b.v.young, A = chick ? '#B9B0A6' : CORAL, B = chick ? '#A39A91' : CORAL_D, L = chick ? '#CFC7BC' : SALMON, tag = chick ? 'gray' : '';
    b.part('torso', null, [0, 0.86, 0], s => s.hull([[-0.34, 0.86, 0.81, 0.03], [-0.24, 0.95, 0.77, 0.09], [-0.04, 1.0, 0.72, 0.125], [0.12, 0.98, 0.74, 0.105], [0.22, 0.91, 0.79, 0.05]], shade(L, A, B, 40, 120), { seg: 7 }), { tag });
    b.pair('wing', 'torso', [0.1, 0.94, 0.09], s => s.hull([[-0.42, 0.855, 0.825, 0.008], [-0.26, 0.94, 0.8, 0.035], [-0.04, 0.98, 0.785, 0.048], [0.14, 0.93, 0.83, 0.02]], (a, i) => (i === 0 && !chick ? INK : a < 70 ? L : B), { seg: 6, z: [0.035, 0.075, 0.095, 0.085] }), { chiral: true, tag });
    b.part('neck', 'torso', [0.18, 0.86, 0], s => s.limb([[0.14, 0.86, 0.075, 0.065], [0.26, 0.88, 0.046, 0.04], [0.36, 0.97, 0.034, 0.03], [0.375, 1.1, 0.03, 0.027], [0.33, 1.24, 0.028, 0.025]], A, { seg: 5, caps: 'none' }), { tag });
    b.part('neck2', 'neck', [0.33, 1.24, 0], s => s.limb([[0.33, 1.23, 0.028, 0.025], [0.285, 1.36, 0.026, 0.024], [0.285, 1.5, 0.026, 0.024], [0.34, 1.58, 0.027, 0.025]], A, { seg: 5, caps: 'none' }), { tag });
    b.part('head', 'neck2', [0.34, 1.58, 0], s => {
      s.limb([[0.31, 1.57, 0.032, 0.03], [0.365, 1.595, 0.046, 0.04], [0.415, 1.575, 0.034, 0.031]], A, { seg: 6 });
      s.limb([[0.405, 1.58, 0.032, 0.027], [0.465, 1.553, 0.029, 0.023], [0.497, 1.505, 0.028, 0.021], [0.488, 1.447, 0.006, 0.006]], bands('#F3E3D0', '#F1A89A', INK), { seg: 5 }).gaze(0.385, 1.6, 0.01, '#E9D9A0');
    }, { tag });
    birdLeg(b, { hip: [-0.02, 0.8, 0.045], ankle: [-0.05, 0.4], sole: [0.0, 0], thigh: 0.05, shin: 0.017, bone: 0.0125, toe: 0.11, up: bands(A, chick ? '#8C847C' : '#EA7C7E'), low: chick ? '#8C847C' : '#EA7C7E', feather: 0.25, tag });
    b.muzzle = [0.465, 1.495];
  },
};

/* ---- African penguin ---- */
const TUX = '#2B2A31', SHIRT = '#F7F3EA';
const penguin: RigSpec = {
  size: 0.16, len: 0.64, young: 0.4, female: 0.95,
  plan: { ...BIRD, walk: 'waddle', run: 'waddle', bob: 0, sleep: ['stand', 'prone'], sit: 'haunch', oneLeg: 0, swimPitch: -1.45, waterline: 0.62, headDown: -0.2, neckMax: 1.4, shy: 0.15, tail: 'still', heave: 0,
    pose: (j, c) => { for (const w of j.rig.wings) { const s = j.rig.parts[w].side; j.rx[w] = -s * (0.12 + 0.3 * c.mv + (c.act === 'swim' ? 0.5 + 0.55 * Math.sin(c.t * 7 + c.seed * 9) : 0) + c.p.wing * 0.8 + 0.04 * Math.sin(c.t * 1.3 + c.seed * 20)); } } },
  build(b) {
    const chick = b.v.young, K = chick ? '#7B706B' : TUX, W = chick ? '#B8ACA2' : SHIRT, tag = chick ? 'down' : '';
    b.part('torso', null, [-0.02, 0.3, 0], s => {
      s.limb([[0.02, 0.535, 0.055, 0.06], [0.014, 0.465, 0.088, 0.094, 0.078], [0.012, 0.42, 0.106, 0.11, 0.088], [0.014, 0.32, 0.128, 0.13, 0.098], [0.01, 0.19, 0.126, 0.132, 0.102], [-0.01, 0.095, 0.09, 0.106, 0.088], [-0.02, 0.052, 0.045, 0.062, 0.055]], (a, i) => (a > 85 ? K : !chick && (i === 1 && a < 85 || (a > 50 && i > 1 && i < 5)) ? K : W), { seg: 10 });
      if (!chick) for (const [y, z] of [[0.33, 0.03], [0.28, -0.035], [0.24, 0.02]]) s.sheet([[[0.139, y + 0.009, z - 0.007], [0.14, y, z + 0.009], [0.139, y - 0.009, z - 0.004]]], K);
    }, { tag });
    b.part('neck', 'torso', [0.02, 0.51, 0], s => s.limb([[0.018, 0.49, 0.066, 0.07], [0.025, 0.56, 0.05, 0.052]], (a, _) => (a > 70 ? K : W), { seg: 7, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.025, 0.56, 0], s => {
      s.limb([[-0.03, 0.585, 0.035, 0.036], [0.02, 0.592, 0.055, 0.052], [0.065, 0.582, 0.04, 0.037], [0.088, 0.574, 0.022, 0.02], [0.135, 0.56, 0.014, 0.012], [0.15, 0.55, 0.004, 0.004]], (a, i) => (i > 1 ? (chick ? K : TUX) : chick ? K : i === 0 && a > 40 && a < 140 ? W : K), { seg: 8 });
      if (!chick) s.stamp([[0.04, 0.615], [0.075, 0.6], [0.07, 0.588], [0.045, 0.592]], '#E79A93'); s.gaze(0.055, 0.59, 0.009, chick ? INK : '#120E12');
    }, { tag });
    b.pair('wing', 'torso', [0.01, 0.43, 0.105], s => s.plate([[0.03, 0.02], [0.035, -0.08], [0, -0.2], [-0.035, -0.23], [-0.045, -0.12], [-0.03, 0.01]], [0.01, 0.43, 0.115], [1, 0, 0], [0, 0.98, -0.16], K, { back: W, thick: 0.012 }), { chiral: true, tag });
    b.part('tail', 'torso', [-0.06, 0.09, 0], s => s.limb([[-0.05, 0.1, 0.03, 0.03], [-0.12, 0.03, 0.01, 0.02]], K, { seg: 4 }), { tag });
    b.leg('hind', { hip: [-0.01, 0.12, 0.05], knee: [0.004, 0.06, 0.05], sole: [-0.005, 0, 0.05], bend: -1, upper: s => s.limb([[-0.01, 0.13, 0.03], [0.004, 0.055, 0.02]], W, { z: 0.05, seg: 5 }), lower: s => { s.limb([[0.004, 0.065, 0.02], [-0.005, 0.014, 0.018]], TUX, { z: 0.05, seg: 4 }).plate([[-0.03, -0.012], [0.05, -0.03], [0.04, -0.008], [0.062, 0], [0.04, 0.012], [0.05, 0.032], [-0.03, 0.012]], [-0.005, 0.006, 0.05], [1, 0, 0], [0, 0, -1], TUX, { thick: 0.012 }); }, tag });
    b.muzzle = [0.15, 0.545];
  },
};

/* ---- emperor penguin: twice the height, a gray-blue back, and gold at the ear ---- */
const DUSK = '#4E5966', DUSK_D = '#23242C', GOLD = '#F2B63C', GOLD_L = '#F9E3A0';
const emperor_penguin: RigSpec = {
  size: 0.28, len: 1.14, young: 0.36, female: 0.96,
  plan: { ...BIRD, walk: 'waddle', run: 'waddle', bob: 0, sleep: ['stand', 'prone'], sit: 'haunch', oneLeg: 0, swimPitch: -1.45, waterline: 0.62, headDown: -0.2, neckMax: 1.6, shy: 0.1, tail: 'still', heave: 0,
    pose: (j, c) => { for (const w of j.rig.wings) { const s = j.rig.parts[w].side; j.rx[w] = -s * (0.05 + 0.18 * c.mv + (c.act === 'swim' ? 0.5 + 0.55 * Math.sin(c.t * 5 + c.seed * 9) : 0) + c.p.wing * 0.7 + 0.03 * Math.sin(c.t * 1.1 + c.seed * 20)); } } },
  build(b) {
    const chick = b.v.young, K = chick ? '#A9AEB2' : DUSK, E = chick ? '#989DA2' : DUSK_D, W = chick ? '#C7CACB' : SHIRT, tag = chick ? 'down' : '';
    b.part('torso', null, [-0.03, 0.56, 0], s => {
      s.limb([[0.045, 1.0, 0.085, 0.095], [0.035, 0.9, 0.13, 0.145, 0.12], [0.03, 0.8, 0.165, 0.18, 0.145], [0.035, 0.6, 0.212, 0.215, 0.165], [0.03, 0.36, 0.215, 0.222, 0.175], [-0.01, 0.17, 0.155, 0.18, 0.15], [-0.03, 0.09, 0.08, 0.11, 0.1]], (a, i) => (a > 92 ? K : !chick && a > 78 && i < 5 ? E : !chick && i === 0 ? GOLD_L : W), { seg: 10, soft: 4 });
    }, { tag });
    b.part('neck', 'torso', [0.04, 0.95, 0], s => s.limb([[0.04, 0.92, 0.108, 0.115], [0.045, 1.05, 0.078, 0.082]], (a) => (a > 88 ? E : chick ? W : GOLD_L), { seg: 8, caps: 'none', soft: 4 }), { tag });
    b.part('head', 'neck', [0.045, 1.05, 0], s => {
      s.limb([[-0.035, 1.085, 0.055, 0.058], [0.035, 1.095, 0.085, 0.082], [0.105, 1.085, 0.06, 0.056], [0.14, 1.075, 0.034, 0.03], [0.205, 1.045, 0.017, 0.016], [0.232, 1.026, 0.006, 0.006]], (a, i) => (chick ? (i > 2 ? '#2F3036' : i > 0 && a > 40 ? '#F4F2EC' : E) : i > 2 && a > 100 ? '#E8806A' : E), { seg: 8, soft: 4 });
      if (!chick) for (const z of [1, -1]) s.stamp([[0.045, 1.115], [0.075, 1.085], [0.06, 1.035], [0.02, 1.01], [-0.03, 1.015], [-0.035, 1.06], [0, 1.1]], GOLD, { eps: 0.004, side: z as 1 | -1 });
      s.gaze(0.098, 1.1, 0.012, chick ? INK : '#7A5A3A');
    }, { tag });
    b.pair('wing', 'torso', [0.02, 0.84, 0.17], s => s.plate([[0.05, 0.03], [0.06, -0.12], [0.02, -0.34], [-0.04, -0.4], [-0.075, -0.22], [-0.05, 0.02]], [0.02, 0.84, 0.185], [1, 0, 0], [0, 0.985, -0.13], K, { back: chick ? K : W, thick: 0.02, round: true }), { chiral: true, tag });
    b.part('tail', 'torso', [-0.1, 0.16, 0], s => s.limb([[-0.09, 0.18, 0.05, 0.05], [-0.2, 0.05, 0.016, 0.035]], K, { seg: 5 }), { tag });
    b.leg('hind', { hip: [-0.015, 0.2, 0.085], knee: [0.005, 0.1, 0.085], sole: [-0.01, 0, 0.085], bend: -1, upper: s => s.limb([[-0.015, 0.22, 0.055], [0.005, 0.09, 0.036]], W, { z: 0.085, seg: 6 }), lower: s => { s.limb([[0.005, 0.11, 0.036], [-0.01, 0.022, 0.032]], E, { z: 0.085, seg: 5 }).plate([[-0.05, -0.022], [0.085, -0.052], [0.07, -0.014], [0.105, 0], [0.07, 0.02], [0.085, 0.055], [-0.05, 0.022]], [-0.01, 0.01, 0.085], [1, 0, 0], [0, 0, -1], '#2B2A30', { thick: 0.02 }); }, tag });
    b.muzzle = [0.235, 1.02];
  },
};

/* ---- Indian peafowl ---- */
const ROYAL = '#1F5FA8', TEAL = '#1D7F6F', BRONZE = '#6B6236', LEAF = '#4C7A3F';
const FEATHERS: [number, number][] = [];                       // length and angle of each eyed feather in the open fan
for (const [n, r, a] of [[11, 1.27, 1.48], [10, 1.0, 1.38], [7, 0.74, 1.2]]) for (let i = 0; i < n; i++) FEATHERS.push([r * (1 - 0.07 * Math.abs((i / (n - 1)) * 2 - 1)), ((i / (n - 1)) * 2 - 1) * a]);
const peafowl: RigSpec = {
  size: 0.28, len: 1.1, young: 0.35, female: 0.82,
  plan: { ...BIRD, bob: 0.3, neckW: [1], headDown: -0.9, shy: 0.7,
    // The train is drawn open and flat. Closed it is squeezed to a narrow bundle and trails, in display it opens and stands up behind him.
    pose: (j, c) => { const t = j.at('train'); if (t < 0) return; const f = c.p.fan, e = f * f * (3 - 2 * f), k = c.t * 26; j.sz[t] = 0.085 + 0.915 * e; j.sy[t] = 1.0; j.sx[t] = 1 - 0.12 * e; j.oy[t] = -0.08 * e + 0.005 * (1 - e); j.ox[t] = 0.07 - 0.12 * e; for (const w of j.rig.wings) j.rx[w] *= 0.35; j.rz[t] = 0.19 - 1.77 * e - 0.15 * c.p.df + 0.012 * Math.sin(k) * e; j.ry[t] = 0.05 * Math.sin(c.t * 1.2) * (1 - e) - c.turn * 0.12 * (1 - e); } },
  build(b) {
    const cock = b.v.male && !b.v.young, M = cock ? ROYAL : '#8B7355', N = cock ? ROYAL : '#4E7F6A', tag = cock ? 'cock' : '';
    b.part('torso', null, [0, 0.38, 0], s => {
      s.hull([[-0.24, 0.42, 0.34, 0.03], [-0.16, 0.48, 0.29, 0.085], [0, 0.5, 0.25, 0.11], [0.12, 0.48, 0.28, 0.09], [0.19, 0.42, 0.33, 0.04]], (a, i) => (cock ? (i > 1 ? ROYAL : a < 70 ? TEAL : '#2C3A4A') : a > 110 ? '#E3D6C0' : M), { seg: 8 });
    }, { tag });
    b.pair('wing', 'torso', [0.08, 0.44, 0.085], s => s.hull([[-0.25, 0.4, 0.36, 0.008], [-0.14, 0.45, 0.33, 0.028], [0.02, 0.475, 0.325, 0.04], [0.13, 0.44, 0.37, 0.012]], (_, i) => (i === 0 ? (cock ? '#C4702F' : '#6B5540') : cock ? '#B89A6C' : '#7A6449'), { seg: 6, z: [0.045, 0.07, 0.08, 0.07] }), { chiral: true, tag });
    b.part('neck', 'torso', [0.14, 0.42, 0], s => s.limb([[0.1, 0.4, 0.085, 0.075], [0.19, 0.51, 0.05, 0.045], [0.215, 0.64, 0.034, 0.03], [0.225, 0.72, 0.03, 0.028]], N, { seg: 6, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.225, 0.72, 0], s => {
      s.limb([[0.2, 0.735, 0.026, 0.026], [0.24, 0.74, 0.037, 0.033], [0.275, 0.732, 0.022, 0.02], [0.315, 0.718, 0.004, 0.005]], (_, i) => (i > 1 ? '#8C8276' : M), { seg: 6 });
      s.stamp([[0.235, 0.765], [0.275, 0.742], [0.262, 0.735], [0.232, 0.748]], '#F4F0E6').stamp([[0.225, 0.735], [0.262, 0.727], [0.24, 0.714]], '#F4F0E6').gaze(0.253, 0.743, 0.007);
      for (const a of [-0.5, -0.2, 0.1, 0.4]) s.sheet([[[0.232, 0.77, 0], [0.225 + Math.sin(a) * 0.085 - 0.012, 0.77 + Math.cos(a) * 0.085, 0], [0.225 + Math.sin(a) * 0.105, 0.77 + Math.cos(a) * 0.105, 0], [0.225 + Math.sin(a) * 0.085 + 0.012, 0.77 + Math.cos(a) * 0.085, 0]]], cock ? '#2A6FB8' : '#5C7A5A');
    }, { tag });
    if (cock) b.part('train', 'torso', [-0.2, 0.45, 0], s => {
      // Arched like a roof: closed it has a ridge and hanging sides, open it cups toward the hen.
      const at = (r: number, a: number, y: number): V3 => [-0.2 - Math.cos(a) * r, 0.43 + y + 0.13 * Math.min(1, r * 1.6) * (Math.cos(a) - 0.45) - 0.05 * r, Math.sin(a) * r];
      fan(s, at, 1.42, 1.55, 24, LEAF, BRONZE, 0); fan(s, at, 0.44, 1.5, 8, '#A9863A', BRONZE, 0.008);
      for (const [r, a] of FEATHERS) for (const [k, c, h] of [[0.088, '#B08B34', 0.005], [0.062, '#27A08B', 0.009], [0.034, '#1D2F6F', 0.013]] as [number, string, number][]) s.face([[at(r + k, a, h), at(r, a + (k * 0.9) / r, h), at(r - k, a, h), at(r, a - (k * 0.9) / r, h)]], c);
    });
    b.part('tail', 'torso', [-0.2, 0.42, 0], s => s.hull([[-0.52, 0.37, 0.35, 0.05], [-0.4, 0.42, 0.365, 0.07], [-0.16, 0.46, 0.37, 0.05]], '#6B5540', { seg: 6 }), { tag });
    birdLeg(b, { hip: [0.01, 0.34, 0.05], ankle: [-0.03, 0.17], sole: [0.02, 0], thigh: 0.06, shin: 0.022, bone: 0.01, toe: 0.085, up: bands(cock ? '#2C3A4A' : '#CDBFA6', '#9A8D7C'), low: '#9A8D7C', feather: 0.55, tag });
    b.muzzle = [0.32, 0.705];
  },
};
/** A half disc of feathers with a scalloped rim. */
function fan(s: Shape, at: (r: number, a: number, y: number) => V3, R: number, half: number, n: number, top: string, under: string, y: number): void {
  const rim: V3[] = [], f: V3[][] = [], u: V3[][] = [];
  for (let i = 0; i <= n; i++) rim.push(at(R * (i % 2 ? 1 : 0.94) * (1 - 0.06 * Math.abs((i / n) * 2 - 1)), ((i / n) * 2 - 1) * half, y));
  const o = at(0, 0, y);
  for (let i = 0; i < n; i++) { f.push([o, rim[i], rim[i + 1]]); u.push([[o[0], o[1] - 0.004, o[2]], [rim[i][0], rim[i][1] - 0.004, rim[i][2]], [rim[i + 1][0], rim[i + 1][1] - 0.004, rim[i + 1][2]]]); }
  s.sheet(f, top); s.sheet(u, under);
}

export const BIRDS: Partial<Record<SpeciesId, RigSpec>> = { ostrich, flamingo, penguin, emperor_penguin, peafowl };
