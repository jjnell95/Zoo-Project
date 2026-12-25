// Animals of the treetops, drawn in metres: the siamang, the spider monkey, the golden lion tamarin and the two-toed sloth.
// Arms are drawn hanging and hands half closed, with the place where a rope goes through them at `grip` below the wrist.
import type { SpeciesId } from '../core/types.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import { limbsOf, reach } from './animals-climbing.ts';
import { bands, blot, shade, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';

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
    headDown: -0.1, neckMax: 0.4, tilt: 0, waterline: 0.8, grip: [0.062, 0.05], carry: { at: [0.115, 0.7, 0], how: 'chest', mine: [0.09, 0.66, 0] }, dress: sing, pose: siamangArms,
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
        s.frontEye(w * 0.03, 1.011, 0.0128, '#7A4526', 0.0082, 0.8);
      }
      for (const w of [1, -1]) {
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

/* ---- black-handed spider monkey: a pot belly on five long limbs, the fifth of them a tail ---- */
const TAN = '#A9713D', TAN_D = '#7E4F2B', TAN_L = '#D2A66B', BUFF = '#E3C795', COAL = '#2A2424', ROSE = '#C49A83', ROSE_L = '#DDB9A2';
/** Long hands without a thumb: four hooked fingers below a narrow palm at (x, y). */
function hooks(s: Shape, x: number, y: number, z: number, r: number, long: number, skin: string, n = 4): void {
  for (let k = 0; k < n; k++) { const q = z + (k - (n - 1) / 2) * r * 0.62; s.jointed([[x, y + r * 0.6, q], [x - r * 0.1, y - long * 0.5, q], [x + long * 0.34, y - long * 0.98, q], [x + long * 0.82, y - long * 0.86, q]], [r * 0.4, r * 0.37, r * 0.33, r * 0.2], skin, 5); }
}
const spider: RigSpec = {
  size: 0.17, len: 0.66, young: 0.4, female: 0.95,
  plan: {
    walk: 'diagonal', run: 'bound', eat: 'hold', hand: [0.26, 0.38, 0.02], sit: 'upright', rear: 0.78, sleep: ['curl'], headDown: -0.4, stoop: [0.3, 0.36], squat: ['groom'], walkNeck: 0.05, runNeck: -0.1, neckMax: 1.4, tail: 'sway', tailRest: 0.12, tailRun: -0.2, tailUp: 0.5,
    heave: 0.05, shy: 0.45, look: 1.3, stride: 1.05, oneLeg: 0, grip: [0.004, 0.004], erect: 1.05, slung: 0.42, carry: { at: [-0.05, 0.522, 0], how: 'back', mine: [0, 0.318, 0] },
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', F = kid ? ROSE_L : ROSE, fur = shade(TAN_D, TAN, BUFF, 46, 112), limb = shade(TAN, TAN, TAN_L, 60, 150);
    b.part('torso', null, [0, 0.42, 0], s => {
      s.hull([[-0.215, 0.475, 0.39, 0.03], [-0.18, 0.515, 0.345, 0.075], [-0.09, 0.525, 0.315, 0.096], [0.03, 0.515, 0.32, 0.098], [0.13, 0.51, 0.335, 0.088], [0.195, 0.495, 0.37, 0.06], [0.225, 0.47, 0.405, 0.028]], fur, { seg: 9 });
    }, { tag });
    b.part('neck', 'torso', [0.185, 0.45, 0], s => s.limb([[0.125, 0.425, 0.05, 0.048], [0.165, 0.447, 0.071, 0.066], [0.22, 0.488, 0.062, 0.058], [0.262, 0.522, 0.054, 0.053]], shade(TAN_D, TAN, BUFF, 60, 120), { seg: 8 }), { tag });
    b.part('head', 'neck', [0.255, 0.52, 0], s => {
      s.hull([[0.185, 0.565, 0.5, 0.035], [0.215, 0.604, 0.478, 0.06], [0.262, 0.62, 0.474, 0.0685], [0.302, 0.602, 0.482, 0.057], [0.318, 0.58, 0.497, 0.042]], (a: number) => (a > 104 ? TAN_L : COAL), { seg: 9 });
      // A pale mask round each eye and over the muzzle, in a dark hood.
      s.hull([[0.292, 0.59, 0.492, 0.051], [0.314, 0.587, 0.487, 0.049], [0.331, 0.562, 0.484, 0.039], [0.349, 0.535, 0.487, 0.03], [0.358, 0.518, 0.495, 0.016]], shade(F, F, kid ? F : '#A87D6B'), { seg: 9 });
      s.stamp([[-0.007, 0.6], [0.007, 0.6], [0.011, 0.55], [-0.011, 0.55]], '#7A5A4C', { from: 'front', last: true, eps: 0.0012 });
      for (const w of [1, -1]) {
        s.stamp(blot(w * 0.0225, 0.556, 0.0155, 9, 0.05, 1.1, 0.95), '#3A2A26', { from: 'front', last: true, eps: 0.001 }); s.frontEye(w * 0.0225, 0.556, 0.0115, '#7A4A24', 0.0072, 0.72);
      }
      for (const w of [1, -1]) {
        s.stud([0.354, 0.522, 0.0085 * w], [1, 0, 0.8 * w], 0.0048, 0.0014, '#2A1B18', { sides: 6 });
        s.lock([0.252, 0.612, 0.028 * w], [0.186, 0.572, 0.044 * w], 0.05, [-0.4, 0.8, w * 0.5], COAL, COAL); s.lock([0.268, 0.545, 0.06 * w], [0.232, 0.484, 0.069 * w], 0.036, [0.1, 0, w], TAN_L, BUFF);
        s.limb([[0.243, 0.565, 0.013, 0.004], [0.252, 0.548, 0.0135, 0.005], [0.256, 0.533, 0.008, 0.003]], F, { seg: 6, z: 0.0685 * w });
      }
      s.stamp([[0.324, 0.5005], [0.353, 0.504], [0.353, 0.5015], [0.324, 0.4975]], '#6B453B', { eps: 0.0012 });
    }, { tag });
    // Five links, so that it can take hold of a rope and still hang in a curve.
    const T: [number, number, number][] = [[-0.2, 0.44, 0.032], [-0.335, 0.475, 0.027], [-0.45, 0.565, 0.0235], [-0.5, 0.705, 0.021], [-0.45, 0.845, 0.0185], [-0.325, 0.905, 0.012]], shades = [TAN_D, TAN_D, '#5E3E27', '#3B2B24', COAL];
    for (let i = 0; i < 5; i++) {
      const [x, y, r] = T[i], [x1, y1, r1] = T[i + 1], a = Math.atan2(y1 - y, x1 - x), bend = i ? 0.012 : 0, c = shades[i];
      b.part(i ? `tail${i + 1}` : 'tail', i > 1 ? `tail${i}` : i ? 'tail' : 'torso', [x, y, 0], s => { s.limb([[x - Math.cos(a) * r * 0.6, y - Math.sin(a) * r * 0.6, r * 0.8], [x, y, r], [(x + x1) / 2 - Math.sin(a) * bend, (y + y1) / 2 + Math.cos(a) * bend, (r + r1) / 2], [x1, y1, r1], [x1 + Math.cos(a) * r1 * 0.8, y1 + Math.sin(a) * r1 * 0.8, r1 * (i < 4 ? 0.7 : 0.3)]], c, { seg: 7 }); if (i === 4) s.limb([[x + 0.02, y - 0.006, 0.0125, 0.0115], [x1 - 0.005, y1 - 0.008, 0.009, 0.0085]], ROSE, { seg: 6 }); }, { tag });
    }
    b.leg('front', {
      hip: [0.15, 0.435, 0.07], knee: [0.105, 0.225, 0.078], sole: [0.155, 0, 0.078], bend: 1, chiral: true, tag,
      upper: s => s.limb([[0.158, 0.485, 0.02, 0.018], [0.155, 0.462, 0.043, 0.034], [0.145, 0.41, 0.043, 0.036], [0.122, 0.305, 0.028, 0.026], [0.106, 0.225, 0.0245, 0.023], [0.1, 0.203, 0.016, 0.015]], limb, { seg: 7, z: [0.045, 0.054, 0.066, 0.076, 0.078, 0.078] }),
      lower: s => { s.limb([[0.106, 0.248, 0.015, 0.015], [0.105, 0.225, 0.0245, 0.023], [0.118, 0.15, 0.0225, 0.021], [0.14, 0.06, 0.0165, 0.0165], [0.15, 0.028, 0.017, 0.02], [0.163, 0.006, 0.0125, 0.021]], bands(TAN_D, '#4A342A', COAL), { seg: 7, z: 0.078, caps: 'both' }); for (let k = 0; k < 4; k++) { const z = 0.0605 + k * 0.0118; s.jointed([[0.158, 0.012, z], [0.19, 0.011, z], [0.214, 0.0055, z]], [0.0075, 0.0072, 0.0046], COAL, 5); } },
    });
    b.leg('hind', {
      hip: [-0.155, 0.43, 0.062], knee: [-0.09, 0.235, 0.078], sole: [-0.165, 0, 0.078], bend: -1, chiral: true, tag,
      upper: s => s.limb([[-0.16, 0.482, 0.022, 0.02], [-0.158, 0.455, 0.055, 0.04], [-0.142, 0.39, 0.055, 0.044], [-0.112, 0.3, 0.037, 0.033], [-0.091, 0.235, 0.0275, 0.026], [-0.084, 0.21, 0.017, 0.016]], limb, { seg: 7, z: [0.04, 0.05, 0.066, 0.076, 0.078, 0.078] }),
      lower: s => { s.limb([[-0.093, 0.26, 0.016, 0.016], [-0.09, 0.235, 0.0275, 0.0255], [-0.115, 0.155, 0.0245, 0.023], [-0.158, 0.06, 0.0165, 0.017], [-0.163, 0.026, 0.021, 0.0205], [-0.135, 0.008, 0.0125, 0.0225]], bands(TAN_D, TAN_D, COAL), { seg: 7, z: 0.078, caps: 'both' }); for (let k = 0; k < 4; k++) { const z = 0.061 + k * 0.012; s.jointed([[-0.145, 0.012, z], [-0.1, 0.011, z], [-0.072, 0.0055, z]], [0.0078, 0.0075, 0.0048], COAL, 5); } s.jointed([[-0.16, 0.014, 0.062], [-0.135, 0.011, 0.045], [-0.112, 0.006, 0.042]], [0.0085, 0.008, 0.005], COAL, 5); },
    });
    b.muzzle = [0.357, 0.505];
  },
};

/* ---- golden lion tamarin: a squirrel's body in a lion's mane ---- */
const GOLD = '#CF741F', GOLD_D = '#A95A18', GOLD_L = '#EDA743', MANE = '#E48F2A', ASH = '#5B4A48', ASH_L = '#7E6560';
const tamarin: RigSpec = {
  size: 0.15, len: 0.42, young: 0.42,
  plan: {
    walk: 'lateral', run: 'bound', eat: 'hold', hand: [0.125, 0.165, 0.012], sit: 'upright', rear: 0.7, sleep: ['curl'], headDown: -0.35, walkNeck: 0, runNeck: -0.12, neckMax: 1.2, tail: 'sway', tailRest: 0, tailRun: 0.35, heave: 0.02, shy: 0.4, look: 1.5, stride: 1.05, oneLeg: 0, grip: [0.004, 0.004], erect: 1.2, carry: { at: [0.02, 0.17, 0.012], how: 'back', mine: [0, 0.094, 0] },
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', fur = shade(kid ? MANE : GOLD, kid ? MANE : GOLD, GOLD_L, 40, 116);
    b.part('torso', null, [0, 0.13, 0], s => {
      s.hull([[-0.108, 0.148, 0.112, 0.013], [-0.088, 0.17, 0.1, 0.034], [-0.03, 0.172, 0.094, 0.0395], [0.035, 0.168, 0.09, 0.039], [0.075, 0.163, 0.093, 0.034], [0.1, 0.152, 0.106, 0.018]], fur, { seg: 9 });
    }, { tag });
    b.part('neck', 'torso', [0.08, 0.142, 0], s => s.limb([[0.06, 0.136, 0.034, 0.032], [0.095, 0.158, 0.035, 0.034], [0.115, 0.175, 0.03, 0.03]], fur, { seg: 8 }), { tag });
    b.part('head', 'neck', [0.112, 0.176, 0], s => {
      s.hull([[0.078, 0.197, 0.163, 0.018], [0.094, 0.214, 0.153, 0.0325], [0.117, 0.219, 0.151, 0.035], [0.137, 0.209, 0.156, 0.0275]], shade(GOLD_D, GOLD, GOLD), { seg: 9 });
      // The mane is a hood of fur with long locks laid over it like silk, from the brow and the cheeks back over the shoulders.
      const m = kid ? 0.82 : 1, hood = [[0.134, 0.212, 0.151, 0.0305], [0.119, 0.2235, 0.14, 0.039], [0.097, 0.222, 0.129, 0.0425], [0.074, 0.206, 0.12, 0.0385], [0.055, 0.186, 0.124, 0.027]].map(([x, u, d, z]) => [x, 0.182 + (u - 0.182) * m, 0.182 + (d - 0.182) * m, z * m] as [number, number, number, number]);
      s.hull(hood, MANE, { seg: 12, caps: 'end' });
      for (const w of [1, -1]) for (const [row, th] of [[0, 0.3], [0, 0.95], [0, 1.6], [0, 2.2], [0, 2.8], [1, 0.02], [1, 0.62], [1, 1.28], [1, 1.92], [1, 2.52], [2, 0.3], [2, 1.0], [2, 1.65], [2, 2.3]]) {
        if (th < 0.1 && w < 0) continue;
        const [x, u, d, z] = hood[row], c = Math.cos(th), n = Math.sin(th), out = row ? 0.006 : 0.011, y = (u + d) / 2 + (u - d) / 2 * c, long = (0.05 + 0.007 * n + (row > 1 ? 0.012 : 0)) * m, up = 0.0016;
        s.lock([x - 0.004, y + up * c, (z + up) * n * w], [x - long, y + out * c - (0.006 + 0.026 * n + (c < 0 ? 0.008 : 0)) * m, (z + out) * n * w], 0.0225 * m, [0.3, c, n * w], (row + Math.round(th * 2)) % 2 ? MANE : GOLD_L, row ? MANE : GOLD_L);
      }
      s.hull([[0.127, 0.207, 0.157, 0.0265], [0.142, 0.203, 0.155, 0.024], [0.156, 0.189, 0.155, 0.0165], [0.166, 0.179, 0.159, 0.009]], shade(ASH, ASH_L, ASH, 44, 118), { seg: 9 });
      for (const w of [1, -1]) {
        s.stamp(blot(w * 0.0125, 0.1885, 0.0088, 10, 0.05, 1.12, 0.92), '#231A1C', { from: 'front', last: true, eps: 0.0014, crumb: 2e-7 }); s.frontEye(w * 0.0128, 0.1885, 0.0074, '#8E5626', 0.0047, 0.6);
      }
      for (const w of [1, -1]) {
        s.stud([0.1645, 0.1705, 0.0042 * w], [1, 0, 0.7 * w], 0.0024, 0.0008, '#1D1414', { sides: 6 });
      }
      s.stamp([[0.151, 0.1625], [0.1645, 0.1645], [0.1645, 0.163], [0.151, 0.1605]], '#2E2020', { eps: 0.0008 });
    }, { tag });
    const T: [number, number, number][] = [[-0.098, 0.138, 0.0135], [-0.162, 0.098, 0.0135], [-0.232, 0.062, 0.0145], [-0.318, 0.05, 0.0075]];
    for (let i = 0; i < 3; i++) { const [x, y, r] = T[i], [x1, y1, r1] = T[i + 1], a = Math.atan2(y1 - y, x1 - x); b.part(i ? `tail${i + 1}` : 'tail', i > 1 ? 'tail2' : i ? 'tail' : 'torso', [x, y, 0], s => { s.limb([[x - Math.cos(a) * 0.012, y - Math.sin(a) * 0.012, r * 0.8], [x, y, r], [(x + x1) / 2, (y + y1) / 2 - 0.002, r * 1.12], [x1, y1, r1], [x1 + Math.cos(a) * 0.01, y1 + Math.sin(a) * 0.01, r1 * 0.5]], i > 1 ? shade(GOLD_D, GOLD, GOLD_L) : fur, { seg: 7 }); }, { tag }); }
    const low = bands(GOLD, GOLD_D, '#7A4A22');
    b.leg('front', {
      hip: [0.065, 0.128, 0.03], knee: [0.045, 0.068, 0.034], sole: [0.066, 0, 0.034], bend: 1, chiral: true, tag,
      upper: s => s.limb([[0.068, 0.152, 0.009, 0.008], [0.067, 0.142, 0.021, 0.016], [0.062, 0.118, 0.0195, 0.016], [0.05, 0.085, 0.0125, 0.0115], [0.044, 0.062, 0.0095, 0.009]], fur, { seg: 7, z: [0.02, 0.024, 0.029, 0.034, 0.034] }),
      lower: s => { s.limb([[0.045, 0.075, 0.0065, 0.0065], [0.045, 0.067, 0.0112, 0.0105], [0.052, 0.04, 0.0092, 0.0088], [0.061, 0.014, 0.0064, 0.0068], [0.067, 0.004, 0.0052, 0.0085]], low, { seg: 7, z: 0.034, caps: 'both' }); for (let k = 0; k < 4; k++) { const z = 0.0265 + k * 0.005; s.jointed([[0.066, 0.0055, z], [0.083, 0.0052, z], [0.0955, 0.0022, z]], [0.0031, 0.0029, 0.0012], '#7A4A22', 4); } },
    });
    b.leg('hind', {
      hip: [-0.07, 0.132, 0.028], knee: [-0.036, 0.077, 0.036], sole: [-0.072, 0, 0.036], bend: -1, chiral: true, tag,
      upper: s => s.limb([[-0.075, 0.158, 0.009, 0.008], [-0.074, 0.147, 0.0265, 0.018], [-0.066, 0.118, 0.026, 0.0195], [-0.046, 0.09, 0.0165, 0.0145], [-0.034, 0.072, 0.0112, 0.0105]], fur, { seg: 7, z: [0.018, 0.022, 0.03, 0.035, 0.036] }),
      lower: s => { s.limb([[-0.037, 0.085, 0.0068, 0.0068], [-0.036, 0.076, 0.0124, 0.0115], [-0.05, 0.047, 0.0102, 0.0096], [-0.071, 0.016, 0.0068, 0.007], [-0.071, 0.006, 0.0072, 0.0078], [-0.058, 0.0035, 0.0045, 0.0085]], low, { seg: 7, z: 0.036, caps: 'both' }); for (let k = 0; k < 4; k++) { const z = 0.0285 + k * 0.005; s.jointed([[-0.062, 0.005, z], [-0.04, 0.0048, z], [-0.024, 0.0022, z]], [0.0032, 0.003, 0.0012], '#7A4A22', 4); } },
    });
    b.muzzle = [0.166, 0.163];
  },
};

/* ---- two-toed sloth: a shaggy hammock with a pink nose and a smile ---- */
const HUSK = '#A58C6C', HUSK_D = '#7C654A', HUSK_L = '#CDB692', MOSSY = '#94916A', FACE = '#D3B894', SNOUT = '#A6796A', CLAW = '#5D5145';
const sloth: RigSpec = {
  size: 0.17, len: 0.7, young: 0.36,
  plan: {
    walk: 'sprawl', run: 'sprawl', stride: 0.8, lift: 0.8, eat: 'gnaw', sit: 'sternal', sleep: ['sternal'], headDown: -0.2, neckMax: 1, walkNeck: 0.1, runNeck: 0.1, tail: 'still', heave: 0.05, shy: 0.6, look: 1.4, chin: 0.9, grip: [0.004, 0.004], erect: 1.15, carry: { at: [0.02, 0.035, 0], how: 'belly', mine: [0, 0.035, 0] }, sentry: 0,
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', fur = shade(HUSK_D, HUSK, HUSK_L, 44, 118);
    b.part('torso', null, [0, 0.165, 0], s => {
      s.hull([[-0.245, 0.19, 0.1, 0.045], [-0.215, 0.24, 0.05, 0.095], [-0.12, 0.27, 0.028, 0.125], [0.02, 0.268, 0.028, 0.126], [0.13, 0.25, 0.045, 0.11], [0.195, 0.225, 0.08, 0.075], [0.22, 0.2, 0.11, 0.04]], fur, { seg: 9 });
      // It hangs belly up, so its hair is parted on the belly and falls away toward the back in long wisps.
      for (const w of [1, -1]) for (let i = 0; i < 6; i++) { const x = 0.16 - i * 0.068, y = 0.17 + 0.012 * (i % 2); s.lock([x, y, 0.112 * w], [x - 0.035, y + 0.09, 0.078 * w], 0.045, [0, 0.4, w], HUSK, i % 2 ? MOSSY : HUSK_D); }
      for (let i = 0; i < 6; i++) { const x = 0.15 - i * 0.062, z = i % 2 ? 0.035 : -0.035; s.lock([x, 0.262, z], [x - 0.085, 0.262, z * 1.6], 0.05, [0, 1, z * 4], HUSK_D, i % 2 ? MOSSY : HUSK_D); }
    }, { tag });
    b.part('neck', 'torso', [0.195, 0.17, 0], s => s.limb([[0.15, 0.165, 0.085, 0.078], [0.225, 0.185, 0.075, 0.07], [0.275, 0.2, 0.064, 0.062]], fur, { seg: 8 }), { tag });
    b.part('head', 'neck', [0.27, 0.198, 0], s => {
      s.hull([[0.2, 0.232, 0.168, 0.035], [0.232, 0.274, 0.143, 0.07], [0.285, 0.287, 0.137, 0.0785], [0.325, 0.272, 0.143, 0.069]], shade(HUSK, HUSK, HUSK_L, 40, 116), { seg: 9 });
      s.hull([[0.308, 0.267, 0.146, 0.0695], [0.332, 0.258, 0.147, 0.06], [0.356, 0.233, 0.15, 0.0435], [0.383, 0.215, 0.156, 0.033]], FACE, { seg: 10 });
      for (const w of [1, -1]) { s.stamp(blot(w * 0.034, 0.2265, 0.0205, 10, 0.05, 1.1, 0.92), '#7A5E45', { from: 'front', last: true, eps: 0.0014 }); s.frontEye(w * 0.034, 0.2265, 0.0142, '#54331C', 0.0098); }
      s.hull([[0.366, 0.219, 0.17, 0.028], [0.39, 0.2165, 0.171, 0.0275], [0.403, 0.208, 0.176, 0.0205], [0.409, 0.2, 0.183, 0.01]], shade(SNOUT, SNOUT, '#8E6558'), { seg: 9 });
      for (const w of [1, -1]) {
        s.stud([0.4045, 0.196, 0.0105 * w], [1, 0.1, 0.55 * w], 0.0052, 0.002, '#4A2C2A', { sides: 7 });
        // The corner of the mouth turns up. It cannot help it.
        s.tube([[0.396, 0.1635, 0.012 * w], [0.377, 0.1655, 0.0305 * w], [0.353, 0.1735, 0.0445 * w], [0.343, 0.1825, 0.0505 * w]], [0.0022, 0.0027, 0.0025, 0.0015], '#6B4336', 4);
        for (const [x, y, z, dx, dy, dz] of [[0.318, 0.268, 0.03, -0.08, 0.02, 0.016], [0.316, 0.246, 0.058, -0.085, 0.004, 0.018], [0.316, 0.212, 0.066, -0.085, -0.008, 0.016], [0.314, 0.178, 0.062, -0.08, -0.02, 0.014]]) s.lock([x, y, z * w], [x + dx, y + dy, (z + dz) * w], 0.04, [0.1, dy > 0.01 ? 0.7 : 0.1, w], '#B79D7A', HUSK);
      }
    }, { tag });
    const shag = (s: Shape, pts: number[][]) => { for (const [x, y, z, dx, dy, dz] of pts) s.lock([x, y, z], [x + dx, y + dy, z + dz], 0.034, [0, 1, 0.3], HUSK, HUSK); };
    b.leg('front', {
      hip: [0.155, 0.15, 0.08], knee: [0.18, 0.17, 0.33], sole: [0.36, 0, 0.42], bend: 1, sprawl: true, chiral: true, tag,
      upper: s => { s.tube([[0.15, 0.152, 0.045], [0.155, 0.151, 0.09], [0.166, 0.158, 0.2], [0.18, 0.17, 0.33], [0.183, 0.17, 0.349]], [0.045, 0.056, 0.039, 0.0325, 0.017], HUSK, 8); shag(s, [[0.14, 0.18, 0.13, -0.03, -0.012, 0.075], [0.15, 0.18, 0.22, -0.03, -0.01, 0.075]]); },
      lower: s => { s.tube([[0.164, 0.18, 0.325], [0.18, 0.17, 0.33], [0.246, 0.108, 0.363], [0.316, 0.044, 0.398], [0.343, 0.02, 0.411]], [0.018, 0.0325, 0.031, 0.024, 0.0185], HUSK, 8); shag(s, [[0.185, 0.18, 0.336, 0.03, -0.085, 0.02], [0.235, 0.135, 0.36, 0.035, -0.078, 0.02]]);
        for (const q of [-1, 1]) s.jointed([[0.34, 0.024, 0.41 + q * 0.0105], [0.366, 0.01, 0.422 + q * 0.0115], [0.395, 0.011, 0.436 + q * 0.0115], [0.417, 0.028, 0.446 + q * 0.0115]], [0.0115, 0.0105, 0.008, 0.0028], CLAW, 5); },
    });
    b.leg('hind', {
      hip: [-0.17, 0.14, 0.08], knee: [-0.12, 0.155, 0.285], sole: [-0.23, 0, 0.37], bend: 1, sprawl: true, chiral: true, tag,
      upper: s => { s.tube([[-0.175, 0.142, 0.045], [-0.17, 0.141, 0.09], [-0.148, 0.146, 0.185], [-0.12, 0.155, 0.285], [-0.115, 0.155, 0.303]], [0.05, 0.06, 0.042, 0.0345, 0.018], HUSK, 8); shag(s, [[-0.175, 0.175, 0.12, -0.025, -0.012, 0.07], [-0.155, 0.172, 0.2, -0.02, -0.01, 0.068]]); },
      lower: s => { s.tube([[-0.105, 0.165, 0.279], [-0.12, 0.155, 0.285], [-0.16, 0.097, 0.318], [-0.203, 0.04, 0.35], [-0.219, 0.02, 0.361]], [0.0195, 0.0345, 0.0325, 0.0255, 0.02], HUSK, 8); shag(s, [[-0.13, 0.165, 0.292, -0.045, -0.075, 0.02]]);
        for (const q of [-1, 0, 1]) s.jointed([[-0.216, 0.024, 0.36 + q * 0.0125], [-0.194, 0.01, 0.376 + q * 0.0135], [-0.168, 0.011, 0.392 + q * 0.0135], [-0.148, 0.027, 0.402 + q * 0.0135]], [0.0115, 0.0105, 0.008, 0.0028], CLAW, 5); },
    });
    b.muzzle = [0.412, 0.168];
  },
};

export const TREETOP_RIGS: Partial<Record<SpeciesId, RigSpec>> = { siamang, spider_monkey: spider, golden_lion_tamarin: tamarin, two_toed_sloth: sloth };
