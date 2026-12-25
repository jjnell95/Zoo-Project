// A hot spring in a ring of dark mountain stones, with a bamboo spout. The moving water and the steam are drawn over it by view-springs.ts.
import * as THREE from 'three';
import { Kit } from './kit.ts';
import { lathe, many, needle, orb, rod, seeded, TAU, type Tones, type V3 } from './models-util.ts';
import type { Build } from './models-parts.ts';
import { SPRING } from '../core/springs.ts';

const SLATE: Tones[] = [['#8C8780', '#7B766F', '#625E59'], ['#989287', '#867F75', '#6B665E'], ['#818386', '#707377', '#585B60']], WET: Tones = ['#5F5D5B', '#535150', '#434241'], CANE = '#C9B064', CANE_D = '#9A8142', MOSS: Tones = ['#8FA653', '#6E8841', '#516A34'];
/** Where the lantern stands. */
const LANTERN = [0.9, -0.36] as const;
const stone = (seed: number, seg = 11, wob = 0.11) => lathe([[0.86, 0], [1, 0.26], [0.93, 0.58], [0.66, 0.88], [0.24, 1], [0, 1.01]], seg, { wob, seed, stagger: true });
interface Rock { p: V3; s: V3; r: V3; seed: number; seg: number; wob: number; tones: Tones }
/** The ring, the wet stones at the water line and the boulders at the back. Two low, flat stones on the near side make a way in. */
function rocks(): { ring: Rock[]; wet: Rock[]; moss: Rock[] } {
  const { rx, rz } = SPRING, r = seeded(11), ring: Rock[] = [], wet: Rock[] = [], moss: Rock[] = [], n = 15;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + 0.12, front = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.42, k = 0.82 + 0.34 * r(), h = front ? 0.165 : 0.19 + 0.13 * r(), out = front ? 0.03 : 0.035 + 0.04 * r();
    const p: V3 = [Math.cos(a) * (rx + 0.1 + out * 0.6), 0, Math.sin(a) * (rz + 0.1 + out * 0.6)];
    ring.push({ p, s: [0.145 * k, h, (front ? 0.2 : 0.175) * k], r: [0, -a + 0.25 * (r() - 0.5), 0], seed: i + 3, seg: 11, wob: 0.11, tones: i % 5 === 1 ? WET : SLATE[i % 3] });
    if (i % 2) wet.push({ p: [Math.cos(a + 0.2) * (rx + 0.015), 0, Math.sin(a + 0.2) * (rz + 0.015)], s: [0.075, 0.145 + 0.03 * r(), 0.09], r: [0, a, 0], seed: i + 40, seg: 8, wob: 0.11, tones: WET });
    if (!front && i % 3 === 0) moss.push({ p: [p[0] * 1.09, h * 0.72, p[2] * 1.09], s: [0.085 * k, 0.05, 0.1 * k], r: [0, a, 0], seed: i + 60, seg: 9, wob: 0.16, tones: MOSS });
  }
  for (const [x, z, sx, h, sz, q] of [[-0.62, -0.7, 0.27, 0.5, 0.24, 71], [-0.33, -0.86, 0.2, 0.33, 0.13, 72], [0.72, -0.66, 0.2, 0.3, 0.2, 73], [0.84, 0.62, 0.13, 0.2, 0.15, 74]] as const) ring.push({ p: [x, 0, z], s: [sx, h, sz], r: [0, q, 0], seed: q, seg: 12, wob: 0.13, tones: SLATE[q % 3] });
  moss.push({ p: [-0.68, 0.4, -0.74], s: [0.13, 0.07, 0.12], r: [0, 0, 0], seed: 81, seg: 10, wob: 0.15, tones: MOSS }); return { ring, wet, moss };
}
/** Pillows of snow for the stones, one to each and none on the wet ones. view-springs.ts lays them on when the ground is white. */
export function springSnow(): THREE.BufferGeometry {
  const k = new Kit(); rocks().ring.forEach(({ p, s, r, seed }, i) => { const w = 0.78 + 0.12 * Math.sin(i * 2.3); k.add(lathe([[0.9, -0.1], [1, 0.2], [0.78, 0.74], [0, 1.03]], 9, { wob: 0.07, seed: seed + 5, stagger: true }), '#F4F8FC', { p: [p[0] * 1.015, s[1] * 0.8, p[2] * 1.015], s: [s[0] * w, Math.min(0.075, s[1] * 0.34), s[2] * w], r }); });
  return k.build();
}
/** Everything between the ground and the grass outside: gravel bed, pool, stones, moss and spout. */
export const hotSpring: Build = ({ b, g }) => {
  const { water, rx, rz } = SPRING, r = seeded(11);
  b.add(lathe([[1, 0], [0.95, 0.02], [0.8, 0.04]], 40, { flat: true, wob: 0.045, seed: 5 }), '#857B69', { s: [0.93, 1, 0.9] });
  // Milky mineral water, paler over the shallow shelf.
  b.add(lathe([[1.06, 0.02], [1.04, water - 0.012], [0, water - 0.01]], 36), '#8FC7BE', { s: [rx, 1, rz] }); b.add(lathe([[0.84, water - 0.0095], [0, water - 0.007]], 36), '#7BBAB6', { s: [rx, 1, rz] });
  const { ring, wet, moss } = rocks(); for (const q of [...ring, ...wet, ...moss]) b.add(stone(q.seed, q.seg + 3, q.wob * 0.75), q.tones[1], { p: q.p, s: q.s, r: q.r, top: q.tones[0] });
  // A stone lantern among the boulders, for bathing after dark.
  const [lx, lz] = LANTERN; b.add(lathe([[0.1, 0], [0.085, 0.05], [0.04, 0.08], [0.034, 0.3], [0.088, 0.33], [0.088, 0.36], [0, 0.36]], 6), SLATE[1][1], { p: [lx, 0, lz], top: SLATE[1][0] });
  g.add(lathe([[0.05, 0], [0.05, 0.1], [0, 0.1]], 6), '#FFD58A', { p: [lx, 0.36, lz] }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; b.add(rod([lx + Math.cos(a) * 0.056, 0.35, lz + Math.sin(a) * 0.056], [lx + Math.cos(a) * 0.056, 0.47, lz + Math.sin(a) * 0.056], 0.011, 4), SLATE[1][2]); }
  b.add(lathe([[0.125, -0.012], [0.13, 0.008], [0.05, 0.062], [0.022, 0.07], [0.026, 0.1], [0, 0.122]], 6), SLATE[0][1], { p: [lx, 0.468, lz], top: SLATE[0][0] });
  // The spout that keeps it hot.
  const from: V3 = [-0.55, 0.47, -0.62], to: V3 = [-0.31, 0.375, -0.38], along = (t: number, y = 0): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + y, from[2] + (to[2] - from[2]) * t];
  b.add(rod(from, to, 0.032, 9), CANE); b.add(rod(along(0.985), along(1.002), 0.024, 9), '#3A2F1C'); for (const t of [0.28, 0.72]) b.add(rod(along(t - 0.02), along(t + 0.02), 0.036, 9), CANE_D);
  for (const [dx, dz] of [[-0.05, 0.05], [0.05, -0.05]]) { const m = along(0.8); b.add(rod([m[0] + dx * 1.5, 0, m[2] + dz * 1.5], [m[0] - dx * 0.35, 0.42, m[2] - dz * 0.35], 0.012, 6), CANE_D); }
  // Hot water falling from it, in one smooth thread.
  b.add(lathe([[0.014, 0], [0.011, 0.1], [0.016, 0.2]], 7), '#D9F1EE', { p: [to[0] + 0.012, water - 0.01, to[2] + 0.012], r: [-0.05, 0, 0.05] });
  many(b, Array.from({ length: 26 }, (_, i) => { const a = [0.9, 2.5, 4.05, 5.6][i % 4] + (r() - 0.5) * 0.3, R = 0.93 + r() * 0.05, x = Math.cos(a) * R, z = Math.sin(a) * R; return needle([x, 0.02, z], [x + (r() - 0.5) * 0.09, 0.13 + 0.05 * r(), z + (r() - 0.5) * 0.09], 0.017); }), '#7CA046');
  many(b, Array.from({ length: 12 }, (_, i) => { const a = i * 1.93, g = orb(0.02 + 0.014 * r(), 6, 3); g.translate(Math.cos(a) * 0.95, 0.02, Math.sin(a) * 0.93); return g; }), '#9C9385');
};
