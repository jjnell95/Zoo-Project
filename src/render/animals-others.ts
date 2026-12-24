// The odd ones out: anteater, capybara, kangaroo, and the reptiles. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, shade, stripe, type Paint, type RigBuilder, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';

const INK = '#262125';

/* ---- giant anteater: a snout, a stripe, and a tail like a haystack ---- */
const GRIZZLE = '#7B7068', GRIZZLE_D = '#544B47', PALE = '#EFE8DA';
const giant_anteater: RigSpec = {
  size: 0.48, len: 1.95, young: 0.35,
  plan: { run: 'gallop', sleep: ['curl', 'side'], sit: 'sternal', headDown: -0.25, walkNeck: -0.2, runNeck: -0.15, neckMax: 1.2, tail: 'sway', tailRun: 0.15, heave: 0.03, shy: 0.45, look: 0.7, waterline: 0.75 },
  build(b) {
    b.part('torso', null, [0, 0.46, 0], s => {
      s.hull([[-0.42, 0.52, 0.36, 0.05], [-0.35, 0.63, 0.29, 0.13], [-0.12, 0.66, 0.25, 0.165], [0.12, 0.66, 0.25, 0.16], [0.32, 0.61, 0.29, 0.13], [0.42, 0.52, 0.34, 0.07]], shade(GRIZZLE_D, GRIZZLE, GRIZZLE_D, 40, 115));
      // The bib: a black wedge from the throat back over the shoulder, edged in white.
      s.stamp([[0.46, 0.62], [0.2, 0.62], [-0.2, 0.665], [0.12, 0.44], [0.24, 0.27], [0.46, 0.27]], PALE).stamp([[0.46, 0.57], [0.22, 0.575], [-0.06, 0.625], [0.14, 0.47], [0.29, 0.27], [0.46, 0.27]], INK, { lift: 1.8 });
      s.sheet([[[-0.36, 0.63, 0], [-0.3, 0.71, 0], [0, 0.73, 0], [0.3, 0.68, 0], [0.34, 0.6, 0]]], GRIZZLE_D);
    });
    b.part('neck', 'torso', [0.36, 0.48, 0], s => { s.limb([[0.3, 0.46, 0.14, 0.11], [0.52, 0.47, 0.09, 0.075]], (a) => (a > 100 ? INK : GRIZZLE)); s.stamp([[0.28, 0.5], [0.28, 0.42], [0.54, 0.42], [0.54, 0.46]], INK); });
    b.part('head', 'neck', [0.5, 0.48, 0], s => s.limb([[0.46, 0.485, 0.07, 0.066], [0.57, 0.47, 0.075, 0.062], [0.72, 0.43, 0.05, 0.043], [0.92, 0.365, 0.033, 0.029], [1.0, 0.335, 0.026, 0.024]], (a, i) => (i > 2 ? '#4B4442' : a > 110 ? GRIZZLE_D : GRIZZLE), { seg: 7 }).gaze(0.65, 0.475, 0.011));
    b.pair('ear', 'head', [0.53, 0.53, 0.05], s => s.leaf([0.53, 0.525, 0.05], [0.505, 0.585, 0.075], 0.05, [0.8, 0, 0.5], GRIZZLE_D, INK, { broad: 0.6, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.38, 0.5, 0], s => { s.limb([[-0.34, 0.5, 0.09, 0.07], [-0.52, 0.48, 0.1, 0.055], [-0.74, 0.42, 0.11, 0.05]], GRIZZLE_D, { caps: 'none' }); if (s.fine) { for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = -0.38 - i * 0.075; s.lock([x, 0.5, 0.05 * z], [x - 0.12, 0.14 + 0.05 * (i % 2), 0.05 * z], 0.15, [0, 0.1, z], i % 2 ? GRIZZLE : GRIZZLE_D); s.lock([x + 0.04, 0.58, 0.03 * z], [x - 0.16, 0.6, 0.02 * z], 0.12, [0, 0.8, z], GRIZZLE_D, GRIZZLE); } return; } s.sheet([[[-0.36, 0.56, 0.03], [-0.52, 0.66, 0], [-0.74, 0.64, 0], [-0.76, 0.36, 0.04]], [[-0.36, 0.56, -0.03], [-0.52, 0.66, 0], [-0.74, 0.64, 0], [-0.76, 0.36, -0.04]], [[-0.38, 0.42, 0.04], [-0.5, 0.18, 0.02], [-0.56, 0.24, 0.03], [-0.62, 0.12, 0.02], [-0.68, 0.18, 0.03], [-0.76, 0.1, 0.01], [-0.76, 0.42, 0.045]], [[-0.38, 0.42, -0.04], [-0.5, 0.18, -0.02], [-0.56, 0.24, -0.03], [-0.62, 0.12, -0.02], [-0.68, 0.18, -0.03], [-0.76, 0.1, -0.01], [-0.76, 0.42, -0.045]]], GRIZZLE_D); });
    b.part('tail2', 'tail', [-0.74, 0.42, 0], s => { s.limb([[-0.72, 0.425, 0.11, 0.05], [-0.92, 0.36, 0.08, 0.035], [-1.14, 0.26, 0.012, 0.01]], GRIZZLE, { caps: 'none' }); if (s.fine) { for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = -0.76 - i * 0.07, y = 0.44 - i * 0.03; s.lock([x, y, 0.035 * z], [x - 0.13, y - 0.32 + i * 0.022 + 0.04 * (i % 2), 0.03 * z], 0.15, [0, 0.1, z], i % 2 ? GRIZZLE_D : GRIZZLE); s.lock([x + 0.05, y + 0.08, 0.02 * z], [x - 0.17, y + 0.06 - i * 0.012, 0.01 * z], 0.12, [0, 0.8, z], GRIZZLE, '#948A80'); } return; } for (const z of [0.03, -0.03]) s.sheet([[[-0.72, 0.64, 0], [-0.92, 0.55, 0], [-1.16, 0.34, 0], [-1.2, 0.24, 0], [-0.74, 0.4, z]], [[-0.74, 0.44, z], [-0.76, 0.1, z * 0.4], [-0.84, 0.16, z * 0.4], [-0.9, 0.08, 0], [-0.98, 0.15, z * 0.3], [-1.06, 0.1, 0], [-1.1, 0.18, 0], [-1.2, 0.24, 0]]], GRIZZLE); });
    pawLeg(b, 'front', { x: 0.27, y: 0.45, k: 0.25, z: 0.105, top: 0.13, wide: 0.07, arm: 0.066, bone: 0.056, paw: 0.05, toe: 1.2, up: PALE, low: bands(PALE, INK, PALE), markLow: s => s.stamp(stripe([[0.14, 0.13], [0.36, 0.13]], [0.05, 0.05]), INK) });
    pawLeg(b, 'hind', { x: -0.26, y: 0.44, k: 0.23, z: 0.105, top: 0.15, wide: 0.075, arm: 0.066, bone: 0.052, paw: 0.05, toe: 1.7, flat: true, up: bands(GRIZZLE, GRIZZLE_D), low: INK });
    b.muzzle = [1.01, 0.31];
  },
};

/* ---- capybara: a barrel with the end of a barrel for a face ---- */
const HAZEL = '#A5744A', HAZEL_D = '#7D5535', HAZEL_L = '#BC8D5E';
const capybara: RigSpec = {
  size: 0.3, len: 1.2, young: 0.32,
  plan: { run: 'gallop', sleep: ['sternal'], sit: 'dog', headDown: -0.35, walkNeck: 0, runNeck: 0, neckMax: 1.2, tail: 'still', heave: 0.03, shy: 0.6, waterline: 0.88, swimPitch: 0.06, look: 0.8 },
  build(b) {
    b.part('torso', null, [-0.05, 0.36, 0], s => s.hull([[-0.55, 0.36, 0.25, 0.05], [-0.51, 0.46, 0.19, 0.13], [-0.41, 0.54, 0.145, 0.185], [-0.2, 0.585, 0.12, 0.215], [0.02, 0.575, 0.12, 0.21], [0.2, 0.545, 0.15, 0.175], [0.32, 0.49, 0.21, 0.11]], (a, i) => (a > 112 ? HAZEL_D : a < 38 ? (i < 2 ? HAZEL : HAZEL_L) : i < 2 ? '#946640' : HAZEL), { seg: 10 }));
    b.part('neck', 'torso', [0.24, 0.42, 0], s => s.limb([[0.13, 0.39, 0.165, 0.15], [0.27, 0.455, 0.15, 0.135], [0.37, 0.495, 0.13, 0.115]], shade(HAZEL_L, HAZEL, HAZEL_D, 40, 130), { seg: 8, caps: 'none' }));
    b.part('head', 'neck', [0.36, 0.5, 0], s => {
      // Eyes, ears and nostrils along the top, and a muzzle as deep as it is blunt.
      s.hull([[0.26, 0.585, 0.41, 0.08], [0.33, 0.645, 0.37, 0.108], [0.43, 0.65, 0.35, 0.112], [0.54, 0.628, 0.34, 0.1], [0.635, 0.605, 0.342, 0.096], [0.685, 0.58, 0.365, 0.08], [0.7, 0.54, 0.41, 0.05]], (a, i) => (i > 3 ? '#6B4730' : a < 40 ? HAZEL_L : a > 120 ? HAZEL_D : i > 2 ? '#946640' : HAZEL), { seg: 10 });
      for (const z of [1, -1]) s.box(0.022, 0.016, 0.022, INK, [0.685, 0.572, 0.03 * z]); s.stamp(stripe([[0.6, 0.425], [0.71, 0.418]], [0.006, 0.01]), INK).gaze(0.47, 0.607, 0.016);
    });
    b.pair('ear', 'head', [0.31, 0.63, 0.07], s => s.leaf([0.315, 0.625, 0.07], [0.3, 0.682, 0.095], 0.056, [0.7, 0, 0.6], HAZEL_D, '#5C3D2A', { broad: 0.6, foot: 0.9 }), { chiral: true });
    pawLeg(b, 'front', { x: 0.17, y: 0.32, k: 0.17, z: 0.115, top: 0.11, wide: 0.07, arm: 0.05, bone: 0.033, paw: 0.036, toe: 1.7, up: HAZEL, low: bands(HAZEL_D, HAZEL_D, '#5C3D2A') });
    pawLeg(b, 'hind', { x: -0.3, y: 0.33, k: 0.17, z: 0.125, top: 0.16, wide: 0.085, arm: 0.056, bone: 0.036, paw: 0.037, toe: 2, flat: true, back: -0.05, up: HAZEL, low: bands(HAZEL_D, HAZEL_D, '#5C3D2A') });
    b.muzzle = [0.69, 0.35];
  },
};

/* ---- red kangaroo ---- */
const ROO = '#B8683F', ROO_D = '#8E4B2E', ROO_L = '#EBD6BC', DOE = '#A08D82', DOE_D = '#7D6C63';
const kangaroo: RigSpec = {
  size: 0.38, len: 1.5, young: 0.3, female: 0.82,
  plan: { oneLeg: 0, walk: 'hop', run: 'hop', sleep: ['side'], sit: 'haunch', headDown: -0.9, stoop: [0.7, 0.7], walkNeck: 0, runNeck: 0.1, neckMax: 1.9, tail: 'counter', tailRun: 0, lift: 1, shy: 0.45, look: 1.3, heave: 0,
    // Small arms hang, swing with the hop, and come down as props when it feeds.
    pose: (j, c) => { for (const a of j.rig.arms) { const s = j.rig.parts[a].side, down = Math.max(0, c.p.df); j.rz[a] = -c.p.rear * 0.5 + down * 0.2 + c.mv * 0.35 * Math.sin(c.phase * Math.PI * 2) + c.p.reach * 0.6 + 0.04 * Math.sin(c.t * 1.3 + s); j.rx[a] = -s * 0.06; } } },
  build(b) {
    const buck = b.v.male, C = buck ? ROO : DOE, D = buck ? ROO_D : DOE_D, tag = buck ? 'buck' : '';
    b.part('torso', null, [-0.2, 0.7, 0], s => s.limb([[-0.42, 0.56, 0.08, 0.07], [-0.33, 0.62, 0.19, 0.155, 0.2], [-0.14, 0.76, 0.2, 0.175, 0.2], [0.04, 0.94, 0.15, 0.14, 0.15], [0.14, 1.07, 0.105, 0.105], [0.19, 1.15, 0.065, 0.065]], shade(D, C, ROO_L, 40, 115), { seg: 8 }), { tag });
    b.part('neck', 'torso', [0.15, 1.08, 0], s => s.limb([[0.12, 1.04, 0.09, 0.08], [0.24, 1.24, 0.058, 0.052]], shade(D, C, ROO_L, 40, 115)), { tag });
    b.part('head', 'neck', [0.24, 1.25, 0], s => s.limb([[0.19, 1.28, 0.045, 0.05], [0.26, 1.28, 0.068, 0.06], [0.35, 1.24, 0.05, 0.043], [0.44, 1.2, 0.036, 0.034], [0.465, 1.185, 0.02, 0.024]], (a, i) => (i > 2 ? INK : a > 110 ? ROO_L : C), { seg: 8 }).gaze(0.32, 1.28, 0.014), { tag });
    b.pair('ear', 'head', [0.215, 1.335, 0.035], s => s.leaf([0.215, 1.325, 0.035], [0.17, 1.5, 0.075], 0.075, [0.8, 0, 0.6], C, ROO_L, { broad: 0.45 }), { chiral: true, tag });
    b.pair('arm', 'torso', [0.12, 0.98, 0.1], s => { s.limb([[0.11, 1.0, 0.055], [0.12, 0.86, 0.036], [0.2, 0.76, 0.022], [0.27, 0.72, 0.026], [0.3, 0.7, 0.01]], bands(C, C, D, INK), { seg: 5, z: 0.11 }); }, { tag });
    b.part('tail', 'torso', [-0.36, 0.56, 0], s => s.limb([[-0.3, 0.6, 0.12, 0.1], [-0.48, 0.42, 0.09, 0.08], [-0.64, 0.24, 0.07, 0.062]], shade(C, C, D), { caps: 'none' }), { tag });
    b.part('tail2', 'tail', [-0.64, 0.24, 0], s => s.limb([[-0.63, 0.25, 0.07, 0.062], [-0.78, 0.13, 0.055, 0.05], [-0.98, 0.06, 0.042, 0.038], [-1.22, 0.035, 0.018, 0.016]], shade(C, C, D)), { tag });
    b.leg('hind', {
      hip: [-0.22, 0.62, 0.13], knee: [0.04, 0.42, 0.14], ankle: [-0.24, 0.09, 0.14], sole: [-0.24, 0, 0.14], bend: -1, tag, inset: true,
      upper: s => s.limb([[-0.36, 0.68, 0.13, 0.05], [-0.22, 0.61, 0.17, 0.085], [-0.06, 0.5, 0.125, 0.078], [0.05, 0.41, 0.055, 0.05]], C, { z: [0.07, 0.13, 0.14, 0.14], seg: 7 }),
      lower: s => s.limb([[0.05, 0.43, 0.055, 0.05], [-0.06, 0.29, 0.055, 0.045], [-0.2, 0.13, 0.026, 0.024], [-0.25, 0.08, 0.03, 0.026]], bands(C, C, D), { z: 0.14, seg: 5 }),
      foot: s => s.hull([[-0.28, 0.1, 0.02, 0.022], [-0.2, 0.085, 0, 0.03], [0, 0.055, 0, 0.03], [0.12, 0.035, 0, 0.026], [0.2, 0.008, 0, 0.008]], bands(D, D, INK, INK), { z: 0.14, seg: 5 }),
    });
    b.muzzle = [0.46, 1.155];
  },
};

/* ------------------------------------------------------------------ sprawling reptiles */
interface Sprawl { hip: V3; knee: V3; sole: V3; r: number; foot: number; c: Paint; claw: string }
/** Thigh out to the side, shin down, toes splayed. The solver swings it about the vertical. */
function sprawlLeg(b: RigBuilder, which: 'front' | 'hind', o: Sprawl): void {
  const [hx, hy, hz] = o.hip, [kx, ky, kz] = o.knee, [sx, , sz] = o.sole, f = o.foot, front = which === 'front', col = typeof o.c === 'string' ? o.c : o.c(60, 0);
  b.leg(which, {
    hip: o.hip, knee: o.knee, sole: o.sole, bend: front ? 1 : -1, sprawl: true, chiral: true,
    upper: s => s.tube([[hx, hy, hz * 0.6], [(hx + kx) / 2, (hy + ky) / 2 + o.r * 0.2, (hz + kz) / 2], [kx, ky, kz]], [o.r * 1.25, o.r * 1.1, o.r * 0.72], col, 6),
    lower: s => s.tube([[kx, ky + o.r * 0.3, kz], [(kx + sx) / 2, ky * 0.5, (kz + sz) / 2], [sx, f * 0.14, sz]], [o.r * 0.8, o.r * 0.62, o.r * 0.55], col, 5)
      .plate([[-0.3 * f, -0.22 * f], [0.5 * f, -0.5 * f], [0.55 * f, -0.2 * f], [f, -0.14 * f], [0.62 * f, 0.08 * f], [0.92 * f, 0.4 * f], [0.4 * f, 0.4 * f], [0.3 * f, 0.72 * f], [-0.3 * f, 0.3 * f]], [sx, f * 0.07, sz], [1, 0, 0], [0, 0, -1], o.claw, { thick: f * 0.14 }),
  });
}

/* ---- Nile crocodile ---- */
const OLIVE = '#6B7048', OLIVE_D = '#4A5036', BUFF = '#C9BE8E';
const scutes = (s: Shape, x0: number, x1: number, n: number, y0: number, y1: number, z: number, h: number) => {
  for (let i = 0; i < n; i++) { const t = i / (n - 1), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, d = Math.abs(x1 - x0) / n * 0.55; for (const q of z ? [z, -z] : [0]) s.sheet([[[x - d, y, q], [x - d * 0.6, y + h, q], [x + d, y, q]]], OLIVE_D); }
};
const crocodile: RigSpec = {
  size: 1, len: 4, young: 0.22,
  plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.3, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckW: [1], neckMax: 0.5, headDown: -0.05, walkNeck: 0, runNeck: 0, tail: 'still', tailRun: 0, heave: 0, shy: 0.9, look: 0.45, waterline: 0.86, swimPitch: 0, stride: 1.4,
    pose: (j, c) => { if (c.act === 'sleep' || c.act === 'sit') { const o = c.style > 0.35 ? 1 : 0; if (o && j.rig.jaw >= 0) { j.rz[j.rig.jaw] = -0.1 * c.p.df; j.rz[j.rig.head] += 0.3 * c.p.df; } } } },   // basks with its mouth open
  build(b) {
    const back = shade(OLIVE_D, OLIVE, BUFF, 40, 110);
    b.part('torso', null, [0, 0.32, 0], s => { s.hull([[-0.72, 0.42, 0.16, 0.18], [-0.5, 0.5, 0.11, 0.27], [-0.1, 0.52, 0.09, 0.33], [0.3, 0.5, 0.11, 0.29], [0.55, 0.45, 0.15, 0.2]], back, { flat: true }); scutes(s, -0.65, 0.45, 6, 0.47, 0.47, 0.08, 0.06); });
    b.part('neck', 'torso', [0.5, 0.32, 0], s => s.hull([[0.46, 0.46, 0.15, 0.21], [0.86, 0.43, 0.17, 0.19]], back, { flat: true, caps: 'end' }));
    b.part('head', 'neck', [0.84, 0.31, 0], s => {
      s.hull([[0.78, 0.44, 0.27, 0.2], [1.0, 0.46, 0.265, 0.205], [1.2, 0.4, 0.265, 0.15], [1.6, 0.345, 0.26, 0.105], [1.72, 0.35, 0.255, 0.115], [1.8, 0.33, 0.265, 0.07]], (a, i) => (a > 100 ? BUFF : i > 1 ? OLIVE : a < 60 ? OLIVE_D : OLIVE), { flat: true, square: 0.85 });
      for (const z of [1, -1]) s.box(0.11, 0.06, 0.06, OLIVE_D, [1.06, 0.475, 0.1 * z]).box(0.04, 0.025, 0.035, OLIVE_D, [1.73, 0.36, 0.04 * z]);
      s.eye(1.085, 0.48, 0.128, 0.022, '#D8B63A');
      const row: V3[][] = []; for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = 1.22 + i * 0.09, w = (0.148 - i * 0.0085) * z; row.push([[x - 0.022, 0.29, w], [x, 0.225, w], [x + 0.022, 0.29, w]]); } s.sheet(row, '#F1E9D3');
    });
    b.part('jaw', 'head', [0.84, 0.25, 0], s => s.hull([[0.78, 0.275, 0.17, 0.19], [1.05, 0.265, 0.165, 0.18], [1.3, 0.262, 0.19, 0.12], [1.68, 0.258, 0.205, 0.09], [1.76, 0.25, 0.225, 0.05]], (a) => (a < 40 ? '#D59A86' : a > 80 ? BUFF : OLIVE), { flat: true, square: 0.85 }));
    b.part('tail', 'torso', [-0.68, 0.32, 0], s => { s.hull([[-1.25, 0.41, 0.13, 0.12], [-0.95, 0.43, 0.13, 0.16], [-0.66, 0.44, 0.15, 0.19]], back); scutes(s, -0.75, -1.2, 4, 0.42, 0.4, 0.06, 0.09); });
    b.part('tail2', 'tail', [-1.25, 0.28, 0], s => { s.hull([[-1.75, 0.32, 0.1, 0.05], [-1.5, 0.37, 0.115, 0.085], [-1.23, 0.41, 0.13, 0.12]], back); scutes(s, -1.32, -1.7, 4, 0.38, 0.33, 0, 0.12); });
    b.part('tail3', 'tail2', [-1.75, 0.2, 0], s => { s.hull([[-2.18, 0.14, 0.11, 0.008], [-1.98, 0.23, 0.095, 0.025], [-1.73, 0.32, 0.1, 0.05]], back); scutes(s, -1.8, -2.08, 3, 0.3, 0.19, 0, 0.11); });
    sprawlLeg(b, 'front', { hip: [0.36, 0.32, 0.22], knee: [0.3, 0.26, 0.44], sole: [0.38, 0, 0.48], r: 0.075, foot: 0.17, c: OLIVE, claw: OLIVE_D });
    sprawlLeg(b, 'hind', { hip: [-0.5, 0.33, 0.2], knee: [-0.4, 0.28, 0.46], sole: [-0.5, 0, 0.5], r: 0.095, foot: 0.21, c: OLIVE, claw: OLIVE_D });
    b.muzzle = [1.78, 0.24];
  },
};

/* ---- Komodo dragon ---- */
const DRAKE = '#5F5A4C', DRAKE_D = '#35322C', DRAKE_L = '#8A7F62', TAWNY = '#B8A067';
const komodo_dragon: RigSpec = {
  size: 0.62, len: 2.45, young: 0.28, female: 0.85,
  plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.3, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckMax: 1, headDown: 0, walkNeck: -0.1, runNeck: -0.1, tail: 'still', tailRun: 0, heave: 0, shy: 0.85, look: 0.9, waterline: 0.8, swimPitch: 0.03, stride: 1.3,
    pose: (j, c) => { const t = j.at('tongue'); if (t < 0) return; const q = (c.t / 3.1 + c.seed) % 1; j.sx[t] = q < 0.16 && c.act !== 'sleep' ? 0.6 + 0.4 * Math.sin(q * 140) : 0.02; } },
  build(b) {
    const skin = shade(DRAKE_L, DRAKE, DRAKE_D, 35, 125);
    b.part('torso', null, [0, 0.27, 0], s => { s.hull([[-0.48, 0.36, 0.17, 0.12], [-0.34, 0.41, 0.12, 0.19], [-0.05, 0.435, 0.09, 0.235], [0.22, 0.42, 0.11, 0.2], [0.4, 0.37, 0.16, 0.13]], skin); for (const x of [0.33, 0.27]) s.stamp(stripe([[x + 0.02, 0.45], [x - 0.02, 0.28], [x + 0.02, 0.12]], [0.018, 0.026, 0.018]), DRAKE_D);
      for (const [x, y] of [[-0.36, 0.34], [-0.22, 0.38], [-0.08, 0.37], [0.06, 0.38], [0.18, 0.36]]) s.stamp(stripe([[x + 0.03, y + 0.06], [x, y - 0.05], [x + 0.02, y - 0.14]], [0.05, 0.034, 0]), DRAKE_L, { min: 0.25 }); });
    b.part('neck', 'torso', [0.36, 0.28, 0], s => { s.limb([[0.32, 0.275, 0.108, 0.108], [0.45, 0.295, 0.094, 0.096], [0.56, 0.325, 0.088, 0.09], [0.68, 0.38, 0.075, 0.075]], skin, { seg: 8, caps: 'none' }); for (const [x, y] of [[0.43, 0.29], [0.52, 0.31], [0.61, 0.35]]) s.stamp(stripe([[x + 0.0, y + 0.1], [x - 0.012, y], [x + 0.03, y - 0.1]], [0.01, 0.02, 0.014]), DRAKE_D); });
    b.part('head', 'neck', [0.68, 0.38, 0], s => s.hull([[0.61, 0.445, 0.315, 0.08], [0.71, 0.475, 0.315, 0.112], [0.82, 0.458, 0.322, 0.1], [0.98, 0.415, 0.326, 0.07], [1.035, 0.388, 0.335, 0.04]], (a, i) => (a > 125 ? DRAKE_L : i > 1 ? TAWNY : a < 60 ? DRAKE_L : DRAKE), { seg: 8 }).stamp(stripe([[0.68, 0.362], [1.03, 0.358]], [0.012, 0.008]), DRAKE_D).gaze(0.84, 0.415, 0.011));
    b.part('tongue', 'head', [1.0, 0.355, 0], s => s.sheet([[[1.0, 0.355, 0.006], [1.0, 0.355, -0.006], [1.1, 0.35, 0]], [[1.09, 0.35, 0], [1.17, 0.34, 0.025], [1.12, 0.348, 0]], [[1.09, 0.35, 0], [1.17, 0.34, -0.025], [1.12, 0.348, 0]]], '#F0C93A'));
    b.part('tail', 'torso', [-0.42, 0.28, 0], s => s.hull([[-0.86, 0.29, 0.12, 0.068], [-0.62, 0.33, 0.13, 0.1], [-0.4, 0.36, 0.16, 0.13]], skin));
    b.part('tail2', 'tail', [-0.86, 0.2, 0], s => s.hull([[-1.24, 0.17, 0.055, 0.036], [-1.05, 0.23, 0.085, 0.052], [-0.85, 0.29, 0.12, 0.068]], skin, { seg: 6 }));
    b.part('tail3', 'tail2', [-1.24, 0.115, 0], s => s.hull([[-1.62, 0.05, 0.025, 0.006], [-1.42, 0.11, 0.033, 0.024], [-1.23, 0.17, 0.055, 0.036]], skin, { seg: 6 }));
    sprawlLeg(b, 'front', { hip: [0.27, 0.28, 0.13], knee: [0.2, 0.27, 0.3], sole: [0.27, 0, 0.34], r: 0.064, foot: 0.14, c: DRAKE, claw: DRAKE_D });
    sprawlLeg(b, 'hind', { hip: [-0.34, 0.28, 0.12], knee: [-0.24, 0.28, 0.31], sole: [-0.33, 0, 0.36], r: 0.076, foot: 0.16, c: DRAKE, claw: DRAKE_D });
    b.muzzle = [1.02, 0.33];
  },
};

/* ---- Aldabra giant tortoise ---- */
const SHELL = '#5D5548', SHELL_L = '#857A64', HORN = '#3F3A34', LIMB = '#7A7264';
const giant_tortoise: RigSpec = {
  size: 0.3, len: 1.25, young: 0.16,
  plan: { skin: 'hide', walk: 'lateral', run: 'lateral', sleep: ['prone'], sit: 'sternal', headDown: 0, neckMax: 1.8, walkNeck: -0.2, runNeck: -0.2, tail: 'still', tailRun: 0, heave: 0.035, stride: 0.75, shy: 0.92, look: 0.9, waterline: 0.75, swimPitch: 0,
    // Trouble: head and forelegs go in, and the door is shut.
    pose: (j, c) => { const n = j.rig.neck[0], k = c.p.ears; j.ox[n] = -0.2 * k; j.oy[n] = -0.03 * k; j.rz[n] -= 0.25 * k; } },
  build(b) {
    b.part('torso', null, [0, 0.36, 0], s => {
      s.hull([[-0.52, 0.3, 0.17, 0.2, 0.3], [-0.44, 0.44, 0.145, 0.33, 0.3], [-0.22, 0.62, 0.13, 0.41, 0.26], [0.04, 0.67, 0.13, 0.42, 0.24], [0.28, 0.57, 0.14, 0.38, 0.28], [0.44, 0.4, 0.19, 0.27, 0.35], [0.5, 0.32, 0.23, 0.16, 0.4]], a => (a > 112 ? '#9A8D70' : SHELL), { seg: 10 });
      // Scutes as raised plates, each a shade lighter than the seams between them.
      const cut = (p: V2[], from: 'side' | 'top', c = SHELL_L) => s.stamp(p, c, { from, min: 0.16, eps: 0.014 });
      for (const [x0, x1, w0, w1] of [[-0.4, -0.22, 0.09, 0.14], [-0.19, 0.01, 0.15, 0.16], [0.04, 0.22, 0.16, 0.13], [0.25, 0.4, 0.12, 0.07]]) cut([[x0, -w0], [x1, -w1], [x1 + 0.015, 0], [x1, w1], [x0, w0], [x0 + 0.015, 0]], 'top');
      for (const [x0, x1, t0, t1] of [[-0.42, -0.25, 0.1, 0.17], [-0.22, -0.01, 0.18, 0.19], [0.02, 0.21, 0.19, 0.165], [0.24, 0.38, 0.155, 0.1]]) for (const z of [1, -1]) cut([[x0, t0 * z], [x1, t1 * z], [x1 * 0.98, (t1 + 0.165) * z], [x0 * 0.98, (t0 + 0.165) * z]], 'top', '#776C58');
    });
    b.part('neck', 'torso', [0.4, 0.29, 0], s => s.limb([[0.36, 0.27, 0.075, 0.07], [0.52, 0.32, 0.058, 0.053], [0.64, 0.43, 0.05, 0.045]], LIMB, { caps: 'none' }));
    b.part('head', 'neck', [0.63, 0.43, 0], s => s.limb([[0.6, 0.44, 0.048, 0.046], [0.67, 0.455, 0.064, 0.058], [0.75, 0.44, 0.05, 0.044], [0.79, 0.425, 0.026, 0.026]], (_, i) => (i > 1 ? HORN : LIMB), { seg: 7 }).gaze(0.725, 0.462, 0.01));
    b.part('tail', 'torso', [-0.48, 0.24, 0], s => s.limb([[-0.46, 0.25, 0.035], [-0.56, 0.17, 0.01]], LIMB, { seg: 5 }));
    pawLeg(b, 'front', { x: 0.3, y: 0.27, k: 0.16, z: 0.25, top: 0.1, wide: 0.075, arm: 0.075, bone: 0.066, paw: 0.062, toe: 1.25, foot: 0.03, up: LIMB, low: bands(LIMB, LIMB, HORN), seg: 7 });
    pawLeg(b, 'hind', { x: -0.31, y: 0.26, k: 0.15, z: 0.24, top: 0.1, wide: 0.08, arm: 0.075, bone: 0.068, paw: 0.066, toe: 1.1, flat: true, back: -0.02, foot: 0, up: LIMB, low: bands(LIMB, LIMB, HORN), seg: 7 });
    b.muzzle = [0.79, 0.4];
  },
};
// A sprawling synapsid. The sail follows the ribs. The long, tapering
// tail bends in three sections and carries through the turn.
const dimetrodon: RigSpec = {
  size: 0.88, len: 3.49, young: 0.224, female: 0.901,
  plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.233, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckMax: 1, headDown: -0.11, walkNeck: -0.1, runNeck: -0.095, tail: 'still', tailRun: 0.09, heave: 0.028, stride: 0.848, waterline: 0.824, look: 0.833 },
  build(b) {
    const dark = '#553C38', clay = '#9D6644', light = '#DEB776', skin = shade(dark, clay, light, 51, 118);
    const k = b.v.young ? 0.51 : 1;
    b.part('torso', null, [0, 0.417, 0], s => {
      s.hull([[-0.753, 0.57, 0.299, 0.139], [-0.607, 0.694, 0.169, 0.271], [-0.273, 0.79, 0.136, 0.366], [0.097, 0.766, 0.129, 0.344], [0.451, 0.681, 0.156, 0.272], [0.619, 0.594, 0.301, 0.184]], skin);
      const sail: V2[] = [[-0.729, 0.519], [-0.732, 0.683], [-0.648, 0.976], [-0.539, 1.289], [-0.346, 1.518], [-0.139, 1.651], [0.095, 1.689], [0.296, 1.606], [0.476, 1.381], [0.572, 1.1], [0.605, 0.773], [0.627, 0.527]];
      s.plate(sail.map(([x, y]): V2 => [x, y - 0.514]), [0, 0.514, 0], [1, 0, 0], [0, k, 0], '#CD5830', { thick: 0.034, round: true });
      sail.slice(1, -1).forEach(([x, y], i) => {
        const y1 = 0.514 + (y - 0.514) * k;
        s.tube([[x * 0.9, 0.555, 0], [x * 0.95, 0.525 + (y1 - 0.525) * 0.66, 0], [x, y1, 0]], [0.042, 0.029, 0.02], i % 2 ? '#ED993A' : '#912D2B', 5);
        if (i > 0) {
          const [x0, y0] = sail[i];
          s.tube([[x0, 0.514 + (y0 - 0.514) * k, 0], [x, y1, 0]], [0.024, 0.024], '#6A2424', 5);
        }
      });
      for (let i = 0; i < 8; i++) {
        const x = -0.584 + i * 0.154;
        s.stamp(stripe([[x, 0.786], [x - 0.051, 0.479], [x + 0.034, 0.224]], [0.076, 0.082, 0]), light, { min: 0.45 });
      }
    }, { tag: b.v.young ? 'smallSail' : '' });
    b.part('neck', 'torso', [0.494, 0.449, 0], s => s.limb([[0.398, 0.462, 0.202], [0.645, 0.484, 0.174], [0.815, 0.539, 0.14]], skin));
    b.part('head', 'neck', [0.748, 0.54, 0], s => {
      s.hull([[0.649, 0.633, 0.437, 0.093], [0.867, 0.753, 0.388, 0.164], [1.058, 0.746, 0.41, 0.155], [1.238, 0.637, 0.419, 0.129], [1.32, 0.571, 0.398, 0.091], [1.357, 0.44, 0.391, 0.042]], skin);
      s.gaze(0.978, 0.614, 0.054, '#EFB444').gaze(0.985, 0.615, 0.029).gaze(1.261, 0.543, 0.018);
      for (const z of [-1, 1]) for (let i = 0; i < 7; i++) {
        const x = 1.283 - i * 0.051;
        s.tube([[x, 0.453, z * (0.076 + 0.007 * i)], [x - 0.014, i === 2 ? 0.296 : 0.367, z * (0.069 + 0.007 * i)]], [0.023, 0.001], PALE, 4);
      }
    });
    b.part('jaw', 'head', [0.85, 0.403, 0], s => s.limb([[0.819, 0.427, 0.09, 0.113], [1.055, 0.363, 0.059, 0.101], [1.305, 0.36, 0.036, 0.059]], a => a < 52 ? '#AB4C40' : light));
    b.part('tail', 'torso', [-0.648, 0.438, 0], s => s.limb([[-0.627, 0.431, 0.184, 0.182], [-0.862, 0.377, 0.152], [-1.236, 0.287, 0.104]], skin));
    b.part('tail2', 'tail', [-1.185, 0.306, 0], s => s.limb([[-1.163, 0.297, 0.102], [-1.428, 0.253, 0.091], [-1.752, 0.182, 0.041]], bands(clay, dark)));
    b.part('tail3', 'tail2', [-1.715, 0.19, 0], s => s.limb([[-1.683, 0.194, 0.051], [-1.94, 0.132, 0.033], [-2.16, 0.117, 0.004]], bands(clay, dark)));
    sprawlLeg(b, 'front', { hip: [0.397, 0.42, 0.164], knee: [0.291, 0.346, 0.422], sole: [0.451, 0, 0.476], r: 0.098, foot: 0.216, c: clay, claw: dark });
    sprawlLeg(b, 'hind', { hip: [-0.507, 0.411, 0.173], knee: [-0.326, 0.373, 0.458], sole: [-0.483, 0, 0.506], r: 0.114, foot: 0.223, c: clay, claw: dark });
    b.muzzle = [1.337, 0.355];
  },
};

export const OTHERS: Partial<Record<SpeciesId, RigSpec>> = { giant_anteater, capybara, kangaroo, crocodile, komodo_dragon, giant_tortoise, dimetrodon };
