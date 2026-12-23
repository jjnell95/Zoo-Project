// Marsh plants, kelp, coral, and the plants that were here before flowers.
import { lathe, pipe, rod, many, blade, orb, upper, TAU, type Tones, type V3 } from './models-util.ts';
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

const kelp: Grow = (k, v, _s, r) => {
  const n = [4, 3, 5][v], stipes = [], floats = [], fronds: [V3[][], V3[][]] = [[], []];
  k.add(lathe([[0.17, 0], [0.12, 0.05], [0, 0.09]], 7, { wob: 0.25, seed: v }), '#6B5A34');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + v, c = Math.cos(a), q = Math.sin(a), ph = r() * TAU, H = 1.78 + r() * 0.12;
    const at = (t: number): V3 => [c * (0.05 + 0.1 * t) + Math.sin(t * 5 + ph) * 0.045, H * t, q * (0.05 + 0.1 * t) + Math.cos(t * 4 + ph) * 0.045];
    stipes.push(pipe([0, 0.25, 0.5, 0.75, 1].map(at), [0.017, 0.015, 0.014, 0.012, 0.008], 3));
    const m = 44 / n | 0;
    for (let j = 0; j < m; j++) {
      const t = 0.1 + (j / m) * 0.86, p = at(t), d = j * 2.4 + i, l = 0.17 + 0.07 * Math.sin(t * 3);
      fronds[j % 2].push(...blade(p, d, l * 1.15, 0.078, 0.7, 0.9, 2, u => (u < 0.1 ? 0.3 : 1)));
      if (j % 3 === 0) { const o = lathe([[0, 0], [0.017, 0.022], [0, 0.05]], 4); o.translate(p[0] + Math.cos(d) * 0.02, p[1], p[2] + Math.sin(d) * 0.02); floats.push(o); }
    }
    // The top of the plant lies along the surface.
    const top = at(1); for (let j = 0; j < 4; j++) fronds[j % 2].push(...blade(top, ph + j * 0.7 - 1, 0.27, 0.06, 0.5, 0.9, 3, u => (u < 0.1 ? 0.5 : 1)));
  }
  many(k, stipes, '#8E7B33'); many(k, floats, '#C7A83F'); upper(k, fronds[0], '#C2A646'); upper(k, fronds[1], '#978A3C');
};

const staghorn: Grow = (k, v, _s, r) => {
  const [body, tip] = [['#F0A03A', '#FFF1C4'], ['#F27BA6', '#FFE3EE'], ['#B79BEA', '#F3ECFF']][v], g: ReturnType<typeof pipe>[] = [], tips: ReturnType<typeof pipe>[] = [];
  const grow = (p: V3, dir: number, e: number, l: number, q: number, depth: number) => {
    const t: V3 = [p[0] + Math.cos(dir) * Math.cos(e) * l, p[1] + Math.sin(e) * l, p[2] + Math.sin(dir) * Math.cos(e) * l];
    g.push(pipe([p, t], [q, q * 0.78], 4));
    if (!depth) { const o = lathe([[q * 0.8, 0], [0, 0.045]], 4); o.rotateZ(-(Math.PI / 2 - e)); o.rotateY(-dir); o.translate(...t); tips.push(o); return; }
    for (const s of [-1, 1]) grow(t, dir + s * (0.5 + r() * 0.35), Math.min(1.5, e + 0.12 + r() * 0.3), l * 0.78, q * 0.76, depth - 1);
  };
  for (let i = 0; i < 5; i++) grow([Math.cos(i * 1.257) * 0.03, 0, Math.sin(i * 1.257) * 0.03], i * 1.257 + r() * 0.5, i === 0 ? 1.35 : 0.72 + r() * 0.2, 0.15, 0.03, 2);
  many(k, g, body); many(k, tips, tip);
};

const brainCoral: Grow = (k, v) => {
  const quads: [V3[][], V3[][]] = [[], []];
  const [ridge, groove, base] = [['#F0CC62', '#B08333', '#86632E'], ['#F09A86', '#B55A5A', '#87434C'], ['#B4D487', '#6F9458', '#526C49']][v];
  const heads = [[[0, 0, 0.23, 0.35], [0.2, 0.13, 0.1, 0.16]], [[-0.04, 0.02, 0.24, 0.33], [0.19, -0.1, 0.12, 0.2]], [[-0.1, 0, 0.18, 0.31], [0.13, 0.06, 0.15, 0.25]]][v];
  heads.forEach(([x, z, R, h], hi) => {
    const seg = hi ? 12 : 18, rings = hi ? 4 : 6, g = lathe(Array.from({ length: rings + 1 }, (_, i): [number, number] => { const t = (i / rings) * Math.PI / 2; return [i === rings ? 0 : Math.cos(t) * R * (i ? 1 : 0.92), Math.sin(t) * h]; }), seg).attributes.position.array;
    // Quads coloured by a wandering stripe: enough maze to read as one, for no extra triangles.
    const sets: number[][] = [[], []];
    for (let q = 0; q < g.length / 9; q++) { const cx = (g[q * 9] + g[q * 9 + 3] + g[q * 9 + 6]) / 3, cy = (g[q * 9 + 1] + g[q * 9 + 4] + g[q * 9 + 7]) / 3, cz = (g[q * 9 + 2] + g[q * 9 + 5] + g[q * 9 + 8]) / 3, w = Math.sin(cx * 34 + Math.sin(cz * 26 + v) * 2.1 + cy * 12); sets[w > -0.1 ? 0 : 1].push(...g.slice(q * 9, q * 9 + 9)); }
    sets.forEach((p, i) => { for (let t = 0; t < p.length; t += 9) quads[i].push([[p[t], p[t + 1], p[t + 2]], [p[t + 3], p[t + 4], p[t + 5]], [p[t + 6], p[t + 7], p[t + 8]]].map(q => [q[0] + x, q[1], q[2] + z] as V3)); });
  });
  upper(k, quads[0], ridge); upper(k, quads[1], groove);
  heads.forEach(([x, z, R]) => k.add(lathe([[R * 0.8, 0], [R * 0.95, 0.03]], 9), base, { p: [x, 0, z] }));
};

const seaFan: Grow = (k, v, _s, r) => {
  const [rib, web] = [['#DE3C85', '#FF9CC4'], ['#E8A02C', '#FFDF85'], ['#9A5CC4', '#D6ACF0']][v];
  const fan = (x: number, z: number, turn: number, size: number) => {
    const ribs: ReturnType<typeof rod>[] = [], net: V3[][] = [], c = Math.cos(turn), q = Math.sin(turn), P = (a: number, d: number, bow = 0): V3 => [x + (Math.cos(a) * d * c) * size - q * bow, 0.1 * size + Math.sin(a) * d * size, z + (Math.cos(a) * d * q) * size + c * bow];
    k.add(rod([x, 0, z], [x, 0.13 * size, z], 0.022 * size, 5, 0.018 * size), rib);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = 0.16 + (i / (n - 1)) * (Math.PI - 0.32), R = 0.5 * (0.84 + 0.16 * Math.sin(a) + (r() - 0.5) * 0.08), b = Math.sin(i * 2) * 0.015;
      ribs.push(rod(P(a, 0.02), P(a, R, b), 0.011 * size, 3, 0.004));
      if (i + 1 < n) for (const [t0, t1] of [[0.16, 0.36], [0.44, 0.62], [0.69, 0.95]]) { const a2 = a + (Math.PI - 0.32) / (n - 1) * (i % 2 ? 0.86 : 1); net.push([P(a + 0.03, R * t0), P(a + 0.02, R * t1, b), P(a2 - 0.02, R * t1), P(a2 - 0.03, R * t0)]); }
    }
    many(k, ribs, rib); k.sheet(net, web);
  };
  fan(0, 0, 0.35 + v * 0.7, 1); fan(0.1, 0.12, 1.5 + v * 0.7, 0.6);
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

export const WATER = { papyrus, water_lily: waterLily, kelp, staghorn_coral: staghorn, brain_coral: brainCoral, sea_fan: seaFan, seagrass, cycad, horsetail } satisfies Record<string, Grow>;
