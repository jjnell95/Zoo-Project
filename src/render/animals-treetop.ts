// Animals of the treetops, drawn in metres: the siamang, the spider monkey, the golden lion tamarin and the two-toed sloth.
// Arms are drawn hanging and hands half closed, with the place where a rope goes through them at `grip` below the wrist.
import type { SpeciesId } from '../core/types.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import { limbsOf, reach } from './animals-climbing.ts';
import { blot, shade, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };

/** A long hand that hangs from the wrist at (x, y) and closes round whatever lies `g` below it: palm behind, four fingers in front, thumb aside. */
function hook(s: Shape, x: number, y: number, z: number, g: number, r: number, skin: string, dark: string, thumb: number): void {
  s.limb([[x, y + r * 0.9, r * 0.92, r * 1.05], [x - r * 0.35, y - g * 0.42, r * 0.72, r * 1.3], [x - r * 0.5, y - g * 0.86, r * 0.5, r * 1.25]], (a, i) => (i < 1 ? dark : skin), { seg: 7, z });
  for (let k = 0; k < 4; k++) { const q = z + (k - 1.5) * r * 0.66, w = r * 0.36; s.jointed([[x - r * 0.5, y - g * 0.7, q], [x - r * 0.45, y - g * 1.22, q], [x + r * 0.35, y - g * 1.42, q], [x + r * 1.05, y - g * 1.2, q], [x + r * 1.12, y - g * 0.82, q]], [w * 1.1, w * 1.15, w * 1.05, w, w * 0.7], skin, 5); }
  if (thumb) s.jointed([[x - r * 0.2, y - g * 0.18, z - r * 0.9 * Math.sign(z)], [x + r * 0.5, y - g * 0.5, z - r * 1.35 * Math.sign(z)], [x + r * 0.7, y - g * 0.5 - thumb, z - r * 1.1 * Math.sign(z)]], [r * 0.42, r * 0.36, r * 0.22], skin, 5);
}

/* ---- siamang: the largest gibbon, all arms, with a balloon under its chin ---- */
const JET = '#29272A', JET_D = '#1B191C', JET_L = '#3D393C', SKIN = '#443B3B', SKIN_L = '#625351', SAC = '#A48A83', SAC_L = '#C9ABA1';
/** How far through a phrase of its song it is: 0 quiet, 1 with the throat full. The same clock as the sound of any other call. */
const song = (c: Cue) => { const u = (c.t * 0.42 + c.seed) % 1; return c.act !== 'roar' ? 0 : u < 0.3 ? smooth(u / 0.3) : u < 0.74 ? 1 : 1 - smooth((u - 0.74) / 0.26); };
/** The throat fills and empties, and the mouth opens for the bark between two booms. */
function sing(j: Joints, c: Cue): void {
  const k = song(c), n = j.at('sac'), full = c.act === 'roar' ? 0.42 + 0.58 * k : 0.08, throb = c.act === 'roar' ? 0.03 * Math.sin(c.t * 31) * k : 0; if (n < 0) return;
  j.sx[n] = j.sy[n] = j.sz[n] = full * (1 + throb); const jaw = j.at('jaw'); if (jaw >= 0 && c.act === 'roar') { const bark = Math.max(0, Math.sin(c.t * 7.4)) * (1 - 0.5 * k); j.rz[jaw] = -0.1 - 0.42 * bark; }
}
/** On its feet, arms held up out of the way. Sitting, elbows on its knees, or busy with one hand. */
function siamangArms(j: Joints, c: Cue): void {
  const r = j.rig, L = limbsOf(r), t = c.t, s = c.seed, H = c.phase * Math.PI * 2, sat = Math.min(1, Math.max(0, c.p.dh)), walk = c.mv * (1 - sat), b = r.belly, act = c.act;
  if (act === 'sleep') { j.rz[0] -= 0.34; j.rz[r.head] = -0.95; j.ry[r.head] = 0.2 * (s - 0.5); }
  if (act === 'groom') { j.rz[r.head] = -0.42 + 0.03 * Math.sin(t * 5); j.ry[r.head] = -0.4 * (s > 0.5 ? 1 : -1); }
  if (act === 'roar') j.rz[r.head] = 0.16 + 0.3 * song(c);
  for (const l of [L[0], L[1]]) {
    const w = l.side, sh = r.parts[l.upper].at, A = l.a + l.b + l.tip, mine = w > 0 === s > 0.5, sway = Math.sin(t * 0.7 + w);
    const down: V3 = [sh[0] + 0.05 + 0.02 * sway, sh[1] - 0.98 * A, sh[2] + 0.05 * w], up: V3 = [sh[0] + 0.02 + 0.05 * Math.sin(H + (w > 0 ? 0 : Math.PI)), sh[1] + mix(0.3, 0.42, c.run) * A, sh[2] + w * (0.34 + 0.06 * Math.sin(H * 2)) * A], lap: V3 = [0.29 + 0.01 * sway, b + 0.08, 0.075 * w], face: V3 = [r.muzzle[0] + 0.04, r.muzzle[1] - 0.035, 0.015 * w];
    let p = mixV(mixV(down, up, walk), lap, sat), pole = mixV(mixV([-1, -0.4, w * 0.35], [-0.3, -0.4, w * 1.1], walk), [0.1, -0.6, w], sat);
    if (act === 'eat' && mine) p = mixV(lap, face, smooth(0.5 + 0.75 * Math.sin(t * 1.7 + s * 9)));
    else if (act === 'groom' && sat > 0.4) p = mine ? [0.2, b + 0.22 + 0.04 * Math.sin(t * 6), 0.09 * w] : [0.24, b + 0.14 + 0.02 * Math.sin(t * 6), 0.02 * w];
    else if (act === 'enrich') p = [0.34, b + 0.16 + 0.08 * Math.sin(t * 3 + w), 0.08 * w];
    else if (act === 'social' && mine) p = [0.46, sh[1] - 0.12 + 0.05 * Math.sin(t * 2), 0.05 * w];
    else if (act === 'sleep') p = [0.24, b + 0.14, -0.03 * w];
    else if (act === 'hide') { p = [0.13, r.parts[r.head].at[1] + 0.05, 0.075 * w]; pole = [0.3, -1, w * 0.6]; }
    reach(j, l, p[0], p[1], p[2], pole);
    j.rz[l.foot] = 0.5 * walk + 0.15; j.rx[l.foot] = j.ry[l.foot] = 0;
  }
  sing(j, c);
}
const mixV = (p: V3, q: V3, k: number): V3 => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
const siamang: RigSpec = {
  size: 0.21, len: 0.92, young: 0.36, female: 0.93,
  plan: {
    walk: 'biped', run: 'biped', stride: 1.1, lift: 1.25, eat: 'hold', hand: [0.18, 0.92, 0.02], squat: ['eat', 'groom', 'social', 'roar', 'enrich'], drink: 'reach', sit: 'perch', sleep: ['sternal'], voice: 'howl', walkNeck: 0, runNeck: 0, tail: 'still', heave: 0.1, shy: 0.8, look: 1.2, oneLeg: 0, sentry: 0,
    headDown: -0.1, neckMax: 0.4, tilt: 0, waterline: 0.8, grip: [0.062, 0.05], dress: sing, pose: siamangArms,
  },
  build(b: RigBuilder) {
    const kid = b.v.young, fur = shade(JET_L, JET, JET_D, 38, 124), back = shade(JET, JET, JET_L, 60, 130), F = kid ? '#8D7672' : SKIN, FL = kid ? '#B39A92' : SKIN_L, tag = kid ? 'kid' : '';
    // A deep barrel of a chest on a narrow waist, under a long loose coat.
    b.part('torso', null, [-0.02, 0.6, 0], s => {
      s.limb([[-0.055, 0.375, 0.05, 0.06], [-0.045, 0.43, 0.098, 0.112], [-0.025, 0.54, 0.108, 0.122], [-0.005, 0.68, 0.13, 0.152], [0.0, 0.79, 0.131, 0.17], [0.003, 0.865, 0.1, 0.14], [0.018, 0.93, 0.062, 0.072]], back, { seg: 9 });
      for (const w of [1, -1]) {
        // Loose hair over the shoulders and down the flanks, close to the body and no lighter than it.
        for (const [x, y, z, dx, dy, dz, k] of [[-0.05, 0.9, 0.09, -0.04, -0.2, 0.055, 0.075], [0.02, 0.89, 0.105, 0.0, -0.18, 0.05, 0.07], [-0.1, 0.76, 0.07, -0.022, -0.22, 0.03, 0.08], [-0.065, 0.62, 0.105, -0.02, -0.2, 0.0, 0.07], [-0.075, 0.5, 0.06, -0.012, -0.15, 0.015, 0.07]] as number[][])
          s.lock([x, y, z * w], [x + dx, y + dy, (z + dz) * w], k, [x * 6, 0.2, w * 0.8], JET, JET);
      }
    }, { tag });
    b.part('head', 'torso', [0.015, 0.935, 0], s => {
      // A low round skull, a short bare face, deep brows and a broad nose.
      s.hull([[-0.082, 1.025, 0.955, 0.045], [-0.045, 1.068, 0.92, 0.083], [0.012, 1.088, 0.912, 0.094], [0.06, 1.066, 0.92, 0.083], [0.083, 1.035, 0.94, 0.066]], fur, { seg: 9 });
      s.hull([[0.045, 1.05, 0.925, 0.07], [0.082, 1.046, 0.915, 0.0665], [0.108, 1.02, 0.918, 0.052], [0.128, 0.985, 0.92, 0.04], [0.138, 0.962, 0.932, 0.025]], shade(FL, F, F, 42, 120), { seg: 9 });
      for (const w of [1, -1]) {
        s.stamp(blot(w * 0.03, 1.012, 0.0185, 9, 0.05, 1.25, 0.85), kid ? '#5E4B48' : '#2B2424', { from: 'front', last: true, eps: 0.0012 });
        s.frontEye(w * 0.03, 1.011, 0.0122, '#7A4526', 0.0078);
        s.tube([[0.09, 1.031, -0.002 * w], [0.092, 1.035, 0.024 * w], [0.077, 1.033, 0.05 * w], [0.048, 1.022, 0.071 * w]], [0.0085, 0.0105, 0.0095, 0.004], kid ? '#7A6662' : '#3E3535', 5);
        s.stud([0.133, 0.975, 0.0135 * w], [1, -0.1, 0.6 * w], 0.0075, 0.002, '#1A1516', { sides: 6 });
        // Ruffs of longer hair on the cheeks.
        s.lock([0.05, 1.0, 0.076 * w], [0.012, 0.91, 0.092 * w], 0.05, [0.2, 0.1, w], JET, JET_L); s.lock([0.015, 1.05, 0.074 * w], [-0.035, 0.96, 0.098 * w], 0.055, [0, 0.4, w], JET, JET);
        s.limb([[-0.004, 1.018, 0.016, 0.006], [0.008, 1.0, 0.019, 0.008], [0.012, 0.982, 0.011, 0.005]], F, { seg: 6, z: 0.092 * w });
      }
      s.hull([[0.1, 0.998, 0.97, 0.02], [0.125, 0.99, 0.966, 0.027], [0.138, 0.981, 0.967, 0.018]], shade(FL, F, F), { seg: 7 });
    }, { tag });
    b.part('jaw', 'head', [0.05, 0.945, 0], s => { s.hull([[0.035, 0.948, 0.905, 0.05], [0.09, 0.94, 0.899, 0.042], [0.127, 0.936, 0.909, 0.026], [0.134, 0.931, 0.918, 0.015]], shade('#241A1A', FL, F, 48, 116), { seg: 8 }); }, { tag });
    // The throat sac: a fold of loose skin until it sings, and then as large as its head.
    b.part('sac', 'head', [0.066, 0.905, 0], s => { s.hull([[-0.034, 0.882, 0.812, 0.035], [-0.012, 0.915, 0.776, 0.075], [0.03, 0.936, 0.742, 0.1], [0.075, 0.94, 0.734, 0.106], [0.12, 0.925, 0.75, 0.095], [0.155, 0.893, 0.784, 0.066], [0.171, 0.858, 0.818, 0.028]], shade(SAC, kid ? SAC_L : SAC_L, SAC, 40, 128), { seg: 9 }); });
    const arm = { chiral: true, tag };
    b.pair('arm', 'torso', [0.0, 0.86, 0.128], s => {
      s.limb([[-0.004, 0.922, 0.018, 0.016], [-0.004, 0.902, 0.05, 0.044], [0, 0.862, 0.069, 0.06], [0.002, 0.77, 0.053, 0.05], [0.0, 0.66, 0.042, 0.04], [0, 0.565, 0.039, 0.036], [0.001, 0.528, 0.024, 0.022]], back, { seg: 7, z: [0.1, 0.108, 0.122, 0.137, 0.138, 0.138, 0.138] });
      for (const [y, x, l] of [[0.83, -0.05, 0.16], [0.7, -0.034, 0.15]]) s.lock([x, y, 0.136], [x - 0.01, y - l, 0.14], 0.055, [-0.9, 0.1, 0.35], JET, JET);
    }, arm);
    b.pair('fore', 'arm', [0, 0.565, 0.138], s => {
      s.limb([[-0.002, 0.6, 0.024, 0.022], [0, 0.565, 0.039, 0.036], [0.002, 0.5, 0.041, 0.038], [0.002, 0.38, 0.031, 0.03], [0, 0.27, 0.023, 0.024], [0, 0.235, 0.021, 0.024]], back, { seg: 7, z: 0.138 });
      for (const [y, x, l] of [[0.53, -0.03, 0.16], [0.41, -0.022, 0.13]]) s.lock([x, y, 0.136], [x - 0.012, y - l, 0.138], 0.05, [-0.95, 0.1, 0.25], JET, JET);
    }, arm);
    b.pair('hand', 'fore', [0, 0.238, 0.138], s => hook(s, 0, 0.238, 0.138, 0.062, 0.023, kid ? '#5D4E4C' : '#3F3738', JET_D, 0.03), arm);
    b.leg('hind', {
      hip: [-0.045, 0.46, 0.072], knee: [0.018, 0.255, 0.082], ankle: [-0.03, 0.05, 0.082], sole: [-0.01, 0, 0.082], bend: -1, chiral: true, tag,
      upper: s => { s.limb([[-0.055, 0.505, 0.05, 0.045], [-0.045, 0.455, 0.077, 0.064], [-0.012, 0.36, 0.06, 0.053], [0.016, 0.262, 0.041, 0.039], [0.022, 0.222, 0.025, 0.024]], back, { seg: 7, z: [0.045, 0.066, 0.078, 0.082, 0.082] }); s.lock([-0.06, 0.42, 0.09], [-0.045, 0.26, 0.105], 0.06, [-0.6, 0.1, 0.8], JET, JET); },
      lower: s => { s.limb([[0.02, 0.292, 0.024, 0.024], [0.018, 0.252, 0.041, 0.038], [0.0, 0.18, 0.036, 0.034], [-0.022, 0.095, 0.025, 0.025], [-0.03, 0.045, 0.023, 0.025]], back, { seg: 7, z: 0.082 }); s.lock([-0.022, 0.2, 0.09], [-0.046, 0.09, 0.09], 0.044, [-1, 0.1, 0.3], JET, JET); },
      foot: s => {
        const c = kid ? '#5D4E4C' : '#3F3738'; s.limb([[-0.062, 0.03, 0.019, 0.02], [-0.03, 0.033, 0.033, 0.026], [0.03, 0.022, 0.021, 0.029], [0.075, 0.014, 0.0135, 0.029]], (a, i) => (i < 1 ? JET_D : c), { seg: 7, z: 0.082 });
        for (let k = 0; k < 4; k++) { const z = 0.06 + k * 0.0155; s.jointed([[0.06, 0.017, z], [0.098, 0.016, z + 0.001], [0.124 - 0.006 * Math.abs(k - 1), 0.009, z + 0.002]], [0.0105, 0.0105, 0.0065], c, 5); }
        s.jointed([[-0.005, 0.02, 0.06], [0.034, 0.017, 0.038], [0.06, 0.01, 0.036]], [0.013, 0.0125, 0.0075], c, 5);
      },
    });
    b.muzzle = [0.142, 0.94];
  },
};

export const TREETOP_RIGS: Partial<Record<SpeciesId, RigSpec>> = { siamang };
