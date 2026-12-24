// Marsh plants, eelgrass and the plants that were here before flowers.
import { lathe, pipe, orb, TAU, type Tones, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { ramp, rgb } from './models-foliage.ts';

const papyrus: Grow = (k, v, s, r) => {
  const n = [9, 8, 10][v], T = by<Tones>(s, ['#D6F07C', '#93C653', '#4F8C3C'], ['#C2E66A', '#7DB546', '#417C36'], ['#E8D870', '#B9A94E', '#77762F'], ['#EADBA0', '#BFAA6C', '#857344']);
  for (let i = 0; i < n; i++) { const a = i * 2.4 + v, R = 0.02 + 0.14 * Math.sqrt(i / n), h = 0.48 + r() * 0.2, lean = 0.4 + r() * 0.5, x = Math.cos(a) * R, z = Math.sin(a) * R, t: V3 = [x * (1 + lean), h, z * (1 + lean)]; k.dress(pipe([[x, 0, z], t], [0.017, 0.01], 4), (_x, y) => ramp(T, 0.35 + y * 0.7)); for (let j = 0; j < 3; j++) k.bunch('puff', [t[0] + Math.cos(j * 2.1) * 0.03, h + 0.03 + j * 0.012, t[2] + Math.sin(j * 2.1) * 0.03], 0.115, ramp(T, 0.35 + j * 0.2 + r() * 0.2), [x, 1.2, z], j, 0.8); }
};

const waterLily: Grow = (k, v, s, r) => {
  const n = by(s, 5, 7, 6, 3), pads: V3[][][] = [[], [], []], at = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + v * 1.3, R = 0.2 * Math.sqrt((i + 0.35) / n); return [Math.cos(a) * R, Math.sin(a) * R, 0.068 + r() * 0.035]; });
  at.forEach(([x, z, q], i) => { const a0 = r() * TAU, y = 0.012 + (i % 3) * 0.004; for (let j = 0; j < 8; j++) { const t0 = a0 + 0.3 + (j / 8) * 5.7, t1 = a0 + 0.3 + ((j + 1) / 8) * 5.7; pads[i % 3].push([[x, y, z], [x + Math.cos(t0) * q, y + 0.003, z + Math.sin(t0) * q], [x + Math.cos(t1) * q, y + 0.003, z + Math.sin(t1) * q]]); } });
  by<[string, string, string]>(s, ['#8DBB57', '#74A64E', '#A9B45A'], ['#6FA650', '#57914A', '#84AF55'], ['#A8A04E', '#C08B49', '#7F9048'], ['#9A8B55', '#86784D', '#9A8B55']).forEach((c, i) => k.sheet(pads[i], c));
  if (s === 'winter') return;
  at.filter((_, i) => i % 3 === 0).slice(0, s === 'autumn' ? 1 : 3).forEach(([x, z], i) => {
    const petals = (m: number, l: number, lift: number, w: number) => Array.from({ length: m }, (_, j): V3[] => { const a = (j / m) * TAU + lift, c = Math.cos(a), q = Math.sin(a); return [[x, 0.018, z], [x + c * l * 0.6 - q * w, 0.02 + lift * l * 0.5, z + q * l * 0.6 + c * w], [x + c * l, 0.02 + lift * l, z + q * l], [x + c * l * 0.6 + q * w, 0.02 + lift * l * 0.5, z + q * l * 0.6 - c * w]]; });
    const pink = (i + v) % 2 === 0;
    k.sheet(petals(8, 0.062, 0.3, 0.017), pink ? '#F58BAA' : '#FFFFFF'); k.sheet(petals(6, 0.042, 0.95, 0.013), pink ? '#FBC3D2' : '#FBF3E4');
    k.add(orb(0.012, 5, 2), '#E9D43A', { p: [x, 0.024, z] });
  });
};

const seagrass: Grow = (k, v, _s, r) => {
  const T: Tones = ['#A5E07E', '#57AE66', '#246F50'], n = [9, 8, 10][v]; for (let i = 0; i < n; i++) { const a = i * 2.4, R = 0.2 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 0.38 + r() * 0.1, u = r() * 0.4; k.frond('grass', [[x, 0, z], [x + 0.04, h * 0.6, z + 0.03], [x + 0.13, h, z + 0.08]], 0.12, ramp(T, 0.1 + u), { tip: ramp(T, 0.6 + u) }); }
};

const cycad: Grow = (k, v, s, r) => {
  const h = [0.22, 0.15, 0.27][v], n = [17, 16, 16][v], T = by<Tones>(s, ['#A4DC5C', '#58A745', '#21622F'], ['#86C852', '#40903E', '#17532A'], ['#93BE50', '#4E8A3C', '#1E522A'], ['#84B252', '#42803C', '#1B4E2A']);
  k.dress(lathe([[0.11, -0.01], [0.13, h * 0.25], [0.1, h * 0.45], [0.125, h * 0.65], [0.09, h * 0.85], [0.05, h]], 9, { stagger: true, rib: 0.1 }), (x, y, z) => { const m = 0.75 + 0.3 * Math.abs(Math.sin(y * 40 + Math.atan2(z, x) * 3)); return [0.24 * m, 0.14 * m, 0.075 * m]; });
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.2, ring = i / n, L = 0.36, lift = 1.2 - ring * 0.95, c = Math.cos(a), q = Math.sin(a), at = (t: number): V3 => [c * (0.02 + L * t), h - 0.01 + L * (Math.tan(Math.min(1.1, lift)) * t * 0.62 - t * t * 0.72), q * (0.02 + L * t)], u = 0.65 - ring * 0.45 + r() * 0.2; k.frond('fern', [at(0), at(0.35), at(0.7), at(1)], 0.082, ramp(T, u - 0.2), { tip: ramp(T, u + 0.25) }); }
  if (v !== 1) k.add(lathe([[0.03, 0], [0.058, 0.05], [0.042, 0.12], [0, 0.18]], 8, { stagger: true, wob: 0.06 }), '#F09A3A', { p: [0, h - 0.02, 0] });
};

const horsetail: Grow = (k, v, s, r) => {
  const n = [8, 7, 9][v], T = by<Tones>(s, ['#B7E67C', '#6FB35A', '#347A46'], ['#9AD46A', '#55A050', '#266A3E'], ['#C3C765', '#8AA04C', '#4E7038'], ['#C6BE7A', '#94945A', '#5C6A42']);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, R = 0.17 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = (0.62 + r() * 0.2) * (i % 4 === 3 ? 0.6 : 1), at = (t: number): V3 => [x * (1 + 0.35 * t), h * t, z * (1 + 0.35 * t)]; k.dress(pipe([at(0), at(1)], [0.021, 0.013], 5), (_x, y) => (((y / h) * 5) % 1 < 0.12 ? rgb('#2E4A3A') : ramp(T, 0.45)));
    for (let j = 1; j <= 5; j++) { const t = j / 5.4; k.bunch('puff', at(t), 0.13 * (1.12 - t * 0.7), ramp(T, 0.15 + t * 0.6 + r() * 0.2), [x * 2, 1, z * 2], j, 0.5); } k.dress(lathe([[0.012, 0], [0.024, 0.03], [0, 0.085]], 6), () => rgb(by(s, '#E8AE5E', '#C98448', '#B07040', '#94704E')), { p: [x * 1.35, h - 0.005, z * 1.35] });
  }
};

export const WATER = { papyrus, water_lily: waterLily, seagrass, cycad, horsetail } satisfies Record<string, Grow>;
