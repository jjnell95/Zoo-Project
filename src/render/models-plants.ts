// Grasses and shrubs.
import { lathe, pipe, facet, many, blade, needle, orb, upper, TAU, type Tones, type V3 } from './models-util.ts';
import { by, crown, twigs, SNOW, type Grow } from './models-trees.ts';

const elephantGrass: Grow = (k, v, s, r) => {
  const n = [24, 20, 26][v], leaves: [V3[][], V3[][], V3[][]] = [[], [], []];
  for (let i = 0; i < n; i++) { const a = i * 2.4, R = 0.02 + 0.13 * Math.sqrt(i / n); leaves[i % 3].push(...blade([Math.cos(a) * R, 0, Math.sin(a) * R], a + (r() - 0.5), 0.4 + r() * 0.12, 0.042, 1.45 - R * 2.4, 1.25, 3, t => (t < 0.1 ? 0.7 : 1))); }
  k.sheet(leaves[0], by(s, '#A9C25C', '#B8B455', '#CFB05A', '#D3BC7C')); k.sheet(leaves[1], by(s, '#86A84B', '#9A9F48', '#B8954A', '#BFA366')); k.sheet(leaves[2], by(s, '#6C9145', '#7F8C42', '#9C7F44', '#A98F5B'));
  const stems = [], heads = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + v, c = Math.cos(a) * 0.12, q = Math.sin(a) * 0.12, h = 0.38 + r() * 0.05; stems.push(needle([c * 0.5, 0, q * 0.5], [c, h + 0.03, q], 0.009)); const o = lathe([[0, 0], [0.019, 0.04], [0, 0.13]], 4); o.translate(c, h, q); heads.push(o); }
  many(k, stems, '#A89A56'); many(k, heads, by(s, '#D8C987', '#E2C77E', '#C99B62', '#E3D2A4'));
};

const thornScrub: Grow = (k, v, s, r) => {
  const n = [9, 8, 10][v], wood = [], thorns = [], pads: V3[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5, R = 0.15 + r() * 0.1, h = 0.24 + r() * 0.17, c = Math.cos(a), q = Math.sin(a), k1: V3 = [c * R * 0.55 - q * 0.05, h * 0.55, q * R * 0.55 + c * 0.05], k2: V3 = [c * R * 0.8 + q * 0.05, h * 0.8, q * R * 0.8 - c * 0.05], tip: V3 = [c * R * 1.2, h, q * R * 1.2];
    wood.push(pipe([[c * 0.02, 0, q * 0.02], k1, k2, tip], [0.02, 0.014, 0.01, 0.003], 3), needle(k1, [k1[0] - q * 0.12, k1[1] + 0.12, k1[2] + c * 0.12], 0.01), needle(k2, [k2[0] + q * 0.11, k2[1] + 0.07, k2[2] - c * 0.11], 0.008));
    for (let j = 0; j < 3; j++) { const p = [k1, k2, tip][j]; thorns.push(needle(p, [p[0] + c * 0.045, p[1] + 0.045 - j * 0.02, p[2] + q * 0.045], 0.006)); }
    for (const p of [k2, tip, [k1[0] - q * 0.1, k1[1] + 0.11, k1[2] + c * 0.1] as V3]) { const w = 0.05 + r() * 0.025, y = p[1] + 0.01; pads.push([[p[0] - w, y, p[2]], [p[0], y + 0.012, p[2] + w * 0.8], [p[0] + w, y, p[2]], [p[0], y + 0.018, p[2] - w * 0.8]]); }
  }
  many(k, wood, '#85705B'); many(k, thorns, '#EDE3CF');
  const dry = s === 'winter' ? 3 : s === 'autumn' ? 2 : 1;
  k.sheet(pads.filter((_, i) => i % 2 === 0 && i % dry === 0), by(s, '#A9B566', '#93A05A', '#B09A54', '#A59468')); k.sheet(pads.filter((_, i) => i % 2 === 1 && i % dry === 0 || (dry > 1 && i % 6 === 1)), by(s, '#8A9C53', '#76874B', '#957F47', '#8D7F5B'));
};

const philodendron: Grow = (k, v, s, r) => {
  const n = [9, 8, 10][v], leaf: [V3[][], V3[][]] = [[], []], stalks = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU * 2.4 + v, inner = i < 3, R = inner ? 0.05 : 0.13 + r() * 0.03, h = inner ? 0.36 + r() * 0.04 : 0.17 + r() * 0.1, c = Math.cos(a), q = Math.sin(a), b: V3 = [c * R, h, q * R];
    stalks.push(pipe([[0, 0, 0], [c * R * 0.4, h * 0.65, q * R * 0.4], b], [0.012, 0.011, 0.008], 3));
    // Alternating widths read as the deep splits of the leaf.
    leaf[i % 2].push(...blade([b[0] - c * 0.03, h, b[2] - q * 0.03], a, 0.24, 0.24, 0.35, 1.15, 5, t => [0.75, 1, 0.52, 0.86, 0.36][Math.round(t * 5)] ?? 0.4, 0.28));
  }
  many(k, stalks, '#7E9A52');
  k.sheet(leaf[0], by(s, '#6FA654', '#539148', '#5E8F4A', '#548347')); k.sheet(leaf[1], by(s, '#528C49', '#3C7543', '#477441', '#3F6C40'));
};

const bluestem: Grow = (k, v, s, r) => {
  const n = [30, 26, 32][v], sets: ReturnType<typeof needle>[][] = [[], [], []], heads = [], full = s === 'spring' ? 0.72 : 1;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, R = 0.02 + 0.09 * Math.sqrt(i / n), c = Math.cos(a), q = Math.sin(a), h = (0.3 + r() * 0.23) * full, out = 1 + r() * 1.4;
    sets[i % 3].push(needle([c * R, 0, q * R], [c * R * (1 + out), h, q * R * (1 + out)], 0.014));
    // Three-toed seed heads: the turkey foot.
    if (s !== 'spring' && i % 4 === 0) for (const d of [-0.7, 0, 0.7]) heads.push(needle([c * R * (1 + out), h - 0.02, q * R * (1 + out)], [c * R * (1 + out) + Math.cos(a + d * 2) * 0.05 * Math.abs(d), h + 0.075, q * R * (1 + out) + Math.sin(a + d * 2) * 0.05 * Math.abs(d)], 0.009));
  }
  by<[string, string, string]>(s, ['#A9C763', '#8AB05A', '#6F9A5A'], ['#7FA873', '#5F8F6B', '#A08C6A'], ['#D07A45', '#B85C3C', '#E0A05A'], ['#D9AE75', '#C4925D', '#E3C592']).forEach((c, i) => many(k, sets[i], c));
  many(k, heads, by(s, '', '#7D4F63', '#7A3B38', '#A87A55'));
};

const berryBush: Grow = (k, v, s, r) => {
  const lumps = [
    [[0, 0.36, 0, 0.16, 0.17], [0.14, 0.26, 0.06, 0.14, 0.15], [-0.13, 0.25, 0.08, 0.14, 0.15], [0.02, 0.24, -0.14, 0.14, 0.15]],
    [[0.04, 0.38, 0.02, 0.15, 0.16], [-0.13, 0.28, -0.05, 0.15, 0.17], [0.13, 0.22, -0.1, 0.13, 0.14], [0.02, 0.2, 0.15, 0.14, 0.14]],
    [[-0.04, 0.35, -0.03, 0.17, 0.18], [0.13, 0.28, 0.05, 0.15, 0.17], [-0.08, 0.2, 0.15, 0.13, 0.13]],
  ][v];
  many(k, lumps.map(([x, y, z]) => pipe([[x * 0.2, 0, z * 0.2], [x * 0.8, y, z * 0.8]], [0.018, 0.01], 3)), '#7A675C');
  if (s === 'winter') { twigs(k, '#8D7469', lumps, r, 9, 0.009); return; }
  // Blossom comes with the first leaves, so one mass stays green.
  if (s === 'spring') { crown(k, ['#FFFFFF', '#F1ECE2', '#C3D09A'], lumps.slice(0, -1), v + 81, 6); crown(k, ['#CBDD8E', '#A9C76F', '#82A857'], lumps.slice(-1), v + 85, 6); }
  else crown(k, by<Tones>(s, ['', '', ''], ['#84AE5B', '#5F8E4D', '#41703F'], ['#EE8E47', '#D65A3F', '#A33F41'], ['', '', '']), lumps, v + 81, 6);
  if (s === 'autumn') return;
  const dots = lumps.flatMap(([x, y, z, R, h]) => Array.from({ length: 5 }, (_, i) => { const a = i * 1.26 + r(), e = 0.15 + r() * 0.8, o = orb(0.019, 4, 2); o.translate(x + Math.cos(a) * Math.cos(e) * R * 0.98, y + Math.sin(e) * h * 0.7 - 0.01, z + Math.sin(a) * Math.cos(e) * R * 0.98); return o; }));
  many(k, dots, s === 'spring' ? '#B4CF78' : '#7A2C5A');
};

const juniper: Grow = (k, v, s, r) => {
  const n = [13, 11, 14][v], tones = by<Tones>(s, ['#A9C79E', '#83AB8E', '#628C7B'], ['#9DBD97', '#789F87', '#5A8274'], ['#97B392', '#739781', '#577B6E'], [SNOW, '#6C8F7F', '#52746A']);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, t = i / n, lean = 0.12 + t * 0.95, h = 0.44 - t * 0.17 + r() * 0.05, R = 0.02 + t * 0.09;
    facet(k, lathe([[0.02, 0], [0.062, h * 0.4], [0.034, h * 0.7], [0, h]], 6, { wob: 0.2, seed: i + v * 17, stagger: true, rib: 0.2 }), tones, { p: [Math.cos(a) * R, -0.01, Math.sin(a) * R], r: [Math.sin(a) * lean, 0, -Math.cos(a) * lean] }, 0.2, s === 'winter' ? 0.5 : 0.42);
  }
  if (s === 'autumn' || s === 'winter') many(k, Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, R = 0.07 + (i / 9) * 0.12, o = orb(0.014, 4, 2); o.translate(Math.cos(a) * R, 0.34 - i * 0.018, Math.sin(a) * R); return o; }), '#5D6FA0');
};

const cushionPlant: Grow = (k, v, s, r) => {
  const domes = [[[0, 0, 0.21, 0.11], [0.14, 0.12, 0.1, 0.07]], [[-0.03, 0.02, 0.18, 0.1], [0.14, -0.08, 0.12, 0.08], [-0.1, -0.15, 0.08, 0.05]], [[0, 0, 0.23, 0.12]]][v], bloom: V3[][] = [];
  const tones = by<Tones>(s, ['#86AC5B', '#68924F', '#4F7746'], ['#7BA157', '#5F884B', '#496F43'], ['#A39A57', '#7F8449', '#5F6B3F'], [SNOW, '#7C8A62', '#5F6E50']);
  domes.forEach(([x, z, R, h], d) => {
    facet(k, lathe([[R, 0], [R * 0.86, h * 0.55], [R * 0.5, h * 0.9], [0, h]], 9, { wob: 0.07, seed: d + v * 7, stagger: true }), tones, { p: [x, 0, z] }, 0.12, s === 'winter' ? 0.75 : 0.8);
    if (s === 'spring' || s === 'summer') for (let i = 0; i < Math.round(R * 95); i++) {
      const t = Math.sqrt((i + 0.5) / (R * 95)), a = i * 2.4, q = t * R * 0.9, y = h * (1 - t * t * 0.62) + 0.006, w = 0.015 + r() * 0.006, cx = x + Math.cos(a) * q, cz = z + Math.sin(a) * q;
      bloom.push([[cx - w, y, cz], [cx, y + 0.004, cz + w], [cx + w, y, cz], [cx, y + 0.006, cz - w]]);
    }
  });
  if (bloom.length) { k.sheet(bloom.filter((_, i) => i % 3), '#F07FA0'); k.sheet(bloom.filter((_, i) => i % 3 === 0), '#FBD3DC'); }
};

const dwarfWillow: Grow = (k, v, s, r) => {
  const n = [8, 7, 9][v], wood = [], cat = [], leaf: [V3[][], V3[][]] = [[], []], snow: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.4, c = Math.cos(a), q = Math.sin(a), R = 0.17 + r() * 0.07, h = 0.1 + r() * 0.1, m: V3 = [c * R * 0.55, 0.05 + r() * 0.03, q * R * 0.55], e: V3 = [c * R, h, q * R];
    wood.push(pipe([[0, 0, 0], m, e], [0.016, 0.012, 0.004], 3), needle(m, [m[0] - q * 0.06, h + 0.07, m[2] + c * 0.06], 0.008));
    for (const [p, y] of [[e, h], [m, 0.09], [[m[0] - q * 0.05, h + 0.05, m[2] + c * 0.05] as V3, h + 0.05]] as [V3, number][]) for (let j = 0; j < 3; j++) leaf[j % 2].push(...blade([p[0], y, p[2]], a + j * 2.1, 0.075, 0.05, 0.75, 0.5, 2, t => (t < 0.1 ? 0.35 : 1)));
    if (i % 2 === 0) { const o = lathe([[0, 0], [0.014, 0.02], [0, 0.075]], 4); o.translate(m[0] - q * 0.05, h + 0.05, m[2] + c * 0.05); cat.push(o); }
    if (i % 3 === 0) snow.push([m[0], 0.055, m[2]]);
  }
  many(k, wood, '#8C6B52');
  if (s === 'winter') { snow.forEach(([x, y, z], i) => k.add(lathe([[0.07, -0.05], [0.05, 0], [0, 0.02]], 6, { wob: 0.15, seed: i }), SNOW, { p: [x, y, z] })); return; }
  upper(k, leaf[0], by(s, '#B9CD85', '#96B26E', '#F0C24A', '')); upper(k, leaf[1], by(s, '#97B26B', '#7A9A60', '#DB9A3C', ''));
  if (s !== 'autumn') many(k, cat, s === 'spring' ? '#F3EFC9' : '#C9B78A');
};

const agave: Grow = (k, v) => {
  const n = [18, 16, 20][v], set: [V3[][], V3[][]] = [[], []], spikes = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4, lift = 0.22 + t * 1.12, len = 0.27 - Math.abs(t - 0.5) * 0.06, b: V3 = [Math.cos(a) * 0.03, 0.02 + t * 0.03, Math.sin(a) * 0.03];
    set[i % 2].push(...blade(b, a, len, 0.085 - t * 0.025, lift, -0.25, 2, u => (u < 0.1 ? 0.7 : 1), 0.55));
    const x = Math.cos(lift + 0.12) * len, y = Math.sin(lift + 0.12) * len; spikes.push(needle([b[0] + Math.cos(a) * x * 0.93, b[1] + y * 0.93, b[2] + Math.sin(a) * x * 0.93], [b[0] + Math.cos(a) * x * 1.1, b[1] + y * 1.1, b[2] + Math.sin(a) * x * 1.1], 0.006));
  }
  const [a, b] = [['#A9C6B4', '#83A898'], ['#B9CC9A', '#8FAE7C'], ['#9BBCB6', '#76A09C']][v];
  k.sheet(set[0], a); k.sheet(set[1], b); many(k, spikes, '#6B3F3A');
};

const spinifex: Grow = (k, v, s, r) => {
  const cols = by<Tones>(s, ['#DCDC90', '#BFC474', '#A2AA60'], ['#EBD690', '#D2BC70', '#B3A25E'], ['#E6CC8A', '#CBB06C', '#AC965C'], ['#DDCF9C', '#C0B47C', '#A09768']), sets: ReturnType<typeof needle>[][] = [[], [], []];
  // Old hummocks die from the middle out, which leaves a ring.
  const tufts = v === 2 ? Array.from({ length: 7 }, (_, i): V3 => [Math.cos((i / 7) * TAU) * 0.17, 0.66, Math.sin((i / 7) * TAU) * 0.17]) : v === 1 ? [[-0.07, 0.95, 0.02], [0.12, 0.7, -0.05], [0.02, 0.62, 0.13]] as V3[] : [[0, 1.05, 0]] as V3[];
  const per = Math.floor(66 / tufts.length);
  tufts.forEach(([x, size, z], t) => {
    k.add(lathe([[0.17 * size, 0], [0.13 * size, 0.13 * size], [0, 0.2 * size]], 7, { wob: 0.1, seed: t + v }), cols[2], { p: [x, 0, z] });
    for (let i = 0; i < per; i++) { const a = i * 2.4 + t, e = 0.08 + 1.42 * Math.sqrt(1 - (i + 0.5) / per), l = (0.29 + r() * 0.05) * size; sets[i % 2].push(needle([x + Math.cos(a) * 0.06 * size, 0.03, z + Math.sin(a) * 0.06 * size], [x + Math.cos(a) * Math.cos(e) * l, Math.max(0.02, Math.sin(e) * l), z + Math.sin(a) * Math.cos(e) * l], 0.017 * size + 0.004)); }
  });
  many(k, sets[0], cols[0]); many(k, sets[1], cols[1]);
};

const reeds: Grow = (k, v, s, r) => {
  const n = [15, 13, 17][v], stems: ReturnType<typeof needle>[][] = [[], []], plumes = [], leaf: V3[][] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, R = 0.03 + 0.17 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 0.42 + r() * 0.17, dx = 0.03 + r() * 0.04;
    stems[i % 2].push(pipe([[x, 0, z], [x + dx, h, z]], [0.012, 0.006], 3));
    const o = lathe([[0, 0], [0.022, 0.04], [0.012, 0.1], [0, 0.14]], 4); o.rotateZ(-0.35); o.translate(x + dx, h - 0.02, z); if (i % 3 !== 2) plumes.push(o);
    leaf.push(...blade([x + dx * 0.4, h * 0.4, z], a, 0.2, 0.03, 1.05, 0.7, 2, t => (t < 0.1 ? 0.8 : 1)), ...(i % 2 ? blade([x + dx * 0.6, h * 0.62, z], a + 2.6, 0.17, 0.026, 0.95, 0.8, 2, t => (t < 0.1 ? 0.8 : 1)) : []));
  }
  many(k, stems[0], by(s, '#9DB85E', '#87A652', '#C2AA5E', '#D9C08A')); many(k, stems[1], by(s, '#86A552', '#6F9149', '#AD9350', '#C4A874'));
  k.sheet(leaf, by(s, '#7FA955', '#66934D', '#B8A054', '#CDB37E')); many(k, plumes, by(s, '#A98F6C', '#7C5365', '#6F4A4E', '#A3876B'));
};
export const PLANTS = { elephant_grass: elephantGrass, thorn_scrub: thornScrub, philodendron, bluestem, berry_bush: berryBush, juniper, cushion_plant: cushionPlant, dwarf_willow: dwarfWillow, agave, spinifex, reeds } satisfies Record<string, Grow>;
