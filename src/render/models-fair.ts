// Food signs are sculptures large enough to read at park scale. No external textures.
import { Kit } from './kit.ts';
import { disc, hoop, lathe, pipe, ring, rod, TAU, type V3 } from './models-util.ts';
import { C, type Build, PAW, FIGURE, SHINGLE, awning, board, bunting, corners, door, egg, flagpole, globe, log, pane, paste, planter, planks, plinth, post, roof, table, whole } from './models-parts.ts';
import type { Spot } from './models-shows.ts';

const ink = '#342839', bone = '#FFF1C4', olive = '#548836', jade = '#16847D';
const confetti = [C.red, C.yellow, C.pink, C.sky];
const half = Math.PI / 2;

function counter(paint: string, label: (k: Kit) => void): Build {
  return q => {
    const { b } = q;
    plinth(b, 0.96, 0.96);
    planks(b, 0.76, 0.34, 0.62, [0, 0.03, 0], [paint, paint, C.cream]);
    b.box(0.84, 0.045, 0.74, C.cream, { p: [0, 0.39, 0] });
    corners(b, 0.71, 0.59, 0.38, 0.89, 0.026);
    b.box(0.68, 0.47, 0.04, C.plaster, { p: [0, 0.64, -0.31] });
    board(b, 0.33, 0.25, paint, PAW(C.white), { p: [0, 0.22, 0.32] }, 0.018, 0.24, C.gold);
    b.box(0.18, 0.1, 0.13, ink, { p: [-0.21, 0.46, 0.19] });
    b.box(0.14, 0.06, 0.14, C.steel, { p: [-0.21, 0.5, 0.19] });
    for (let i = 0; i < 4; i++) b.cyl(0.028, 0.032, 0.1 + i * 0.02, confetti[i], { p: [0.03 + i * 0.07, 0.4, 0.22] });
    awning(b, 1, 0.98, 0.82, 1, 0.22, 8, 8, [paint, C.cream]);
    b.box(0.6, 0.04, 0.58, paint, { p: [0, 1, 0] });
    const k = new Kit(); label(k);
    whole(q, () => paste(b, k, { p: [0, 1.02, 0], r: [0, -0.36, 0] }));
  };
}
const candy = counter(C.pink, k => {
  post(k, 0, 0, 0, 0.46, 0.027, C.cream);
  for (let i = 0; i < 3; i++) egg(k, [0, 0.24 + i * 0.14, 0], [0.16 + i * 0.04, 0.215, 0.16 + i * 0.036], ['#F889B5', '#FCA2C5', '#FFC8DA'][i]);
  for (let i = 0; i < 8; i++) globe(k, Math.cos(i) * 0.155, 0.4 + i * 0.026, Math.sin(i) * 0.155, 0.091, i % 2 ? C.pink : '#FFD0E1');
});
const pizza = counter(C.red, k => {
  k.slab([[-0.32, 0.54], [0, 0], [0.32, 0.54]], 0.09, C.yellow);
  k.add(pipe([[-0.32, 0.53, 0], [0, 0.56, 0], [0.32, 0.53, 0]], [0.055, 0.065, 0.055], 7), '#C86B24');
  for (const [x, y] of [[-0.14, 0.43], [0.12, 0.42], [0, 0.25]]) egg(k, [x, y, 0], [0.066, 0.063, 0.06], C.red);
});
const pretzel = counter(C.orange, k => {
  const pts: V3[] = [[-0.19, 0.07, 0.02], [0.09, 0.29, 0.04], [0.17, 0.4, 0], [0.29, 0.34, 0], [0.31, 0.2, 0], [0.18, 0.09, 0], [0, 0.05, 0], [-0.18, 0.09, 0], [-0.31, 0.2, 0], [-0.29, 0.34, 0], [-0.17, 0.4, 0], [0.19, 0.07, 0]];
  k.add(pipe(pts, pts.map(() => 0.063), 8), '#C56A25');
  for (const [x, y, z] of pts) globe(k, x, y, z + 0.062, 0.015);
});
const lemonade = counter(C.lime, k => {
  egg(k, [0, 0.23, 0], [0.35, 0.22, 0.22], '#FFDA15', [0, 0, 0.26], 16);
  egg(k, [0.11, 0.49, 0], [0.16, 0.052, 0.084], olive, [0, 0, 0.38]);
  k.add(rod([0, 0.38, 0], [0, 0.55, 0], 0.018), C.log);
});
const coffee = counter('#93432A', k => {
  k.add(disc(0.32, 0.04, 14), bone);
  k.cyl(0.24, 0.17, 0.34, C.cream, { p: [0, 0.04, 0], seg: 16, top: '#5F372C' });
  k.add(hoop(0.11, 0.1, 0.038), bone, { p: [0.24, 0.23, 0] });
  k.add(ring(0.238, 0.2, 0.09, 16), C.red, { p: [0, 0.21, 0] });
  for (const x of [-0.08, 0.08]) k.add(pipe([[x, 0.38, 0], [x - 0.04, 0.47, 0], [x + 0.02, 0.58, 0]], [0.018, 0.025, 0.005]), C.white);
});
const photo = counter(C.blue, k => {
  k.box(0.72, 0.42, 0.35, ink, { p: [0, 0.22, 0] });
  k.box(0.24, 0.14, 0.3, C.steel, { p: [0, 0.46, 0] });
  k.box(0.12, 0.06, 0.1, C.red, { p: [0.24, 0.46, 0] });
  for (const f of [-1, 1]) {
    k.add(rod([0, 0.22, 0], [0, 0.22, f * 0.26], 0.164, 15), C.cream);
    k.add(rod([0, 0.22, 0], [0, 0.22, f * 0.28], 0.132, 15), C.blueDark);
    globe(k, -0.04, 0.26, f * 0.277, 0.034, C.shine);
  }
});
const paint = counter(C.purple, k => {
  egg(k, [0, 0.285, 0], [0.34, 0.28, 0.22], C.orange);
  for (const f of [-1, 1]) {
    globe(k, f * 0.23, 0.51, 0, 0.105, ink);
    globe(k, f * 0.115, 0.32, 0.196, 0.044, ink);
    egg(k, [f * 0.08, 0.19, 0.195], [0.102, 0.09, 0.08], bone);
    for (let i = 0; i < 3; i++) k.add(rod([f * 0.29, 0.26 + i * 0.052, 0.12], [f * 0.19, 0.225 + i * 0.052, 0.18], 0.027, 5, 0.005), ink);
  }
  globe(k, 0, 0.24, 0.27, 0.045, ink);
});

const cafeTables = [-1.04, -0.35, 0.35, 1.04];
const cafe: Build = ({ b }) => {
  plinth(b, 2.95, 1.97);
  planks(b, 2.65, 1.04, 0.89, [0, 0.03, -0.48]);
  for (const x of [-0.8, 0, 0.8]) pane(b, 0.6, 0.46, { p: [x, 0.65, -0.018] }, bone, { shutters: jade });
  b.box(2.68, 0.07, 0.21, C.logDark, { p: [0, 0.395, 0.033] });
  corners(b, 2.73, 0.94, 0, 1.11, 0.052, C.log, 0, -0.43);
  roof(b, { w: 3.12, d: 1.34, z: -0.45, y: 1.03, h: 0.68, ridge: 1.48, jag: 0.031, courses: 5 });
  bunting(b, [-1.4, 1.02, 0.23], [1.4, 1.02, 0.23], 15, confetti, 0.15, 0.15);
  for (const x of cafeTables) table(b, x, 0.61, [x < 0 ? jade : C.red, C.cream]);
  egg(b, [0, 1.78, -0.43], [0.19, 0.24, 0.19], '#F7911A');
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    b.add(rod([0, 1.96, -0.43], [0.23 * Math.cos(a), 2.15, -0.43 + 0.23 * Math.sin(a)], 0.067, 5, 0.002), i % 2 ? olive : C.lime);
  }
};
const stools: Spot[] = cafeTables.flatMap(x => [0, 1, 2].map(i => {
  const a = 2.1 * i + x;
  return { x: x + Math.cos(a) * 0.23, y: 0.2, z: 0.61 + Math.sin(a) * 0.23, heading: a + Math.PI, sit: true };
}));
const family: Build = ({ b }) => {
  plinth(b, 1.97, 1.97);
  planks(b, 1.71, 1.13, 1.65, [0, 0.03, 0], ['#F4D797', C.cream]);
  corners(b, 1.71, 1.65, 0, 1.2, 0.052, C.log);
  roof(b, { w: 2.08, d: 2.06, y: 1.12, h: 0.66, tones: SHINGLE.blue, courses: 4 });
  globe(b, 0, 1.78, 0, 0.14, C.gold);
  door(b, 0.58, 0.73, { p: [0, 0.03, 0.837] }, jade);
  for (const f of [-1, 1]) {
    board(b, 0.36, 0.38, C.blueDark, FIGURE(f < 0, C.white), { p: [f * 0.57, 0.69, 0.85] }, 0.04, 0.34);
    pane(b, 0.9, 0.28, { p: [f * 0.87, 0.82, 0], r: [0, half * f, 0] });
    planter(b, f * 0.56, 0.944, 0.45, 0.21, confetti);
  }
};
const gazebo: Build = ({ b }) => {
  b.add(disc(0.98, 0.055, 8), C.stoneLight);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    post(b, Math.cos(a) * 0.89, Math.sin(a) * 0.89, 0.04, 1.17, 0.045, bone, 7);
    if (i === 2) continue;
    b.add(rod([Math.cos(a) * 0.89, 0.51, Math.sin(a) * 0.89], [Math.cos(a + TAU / 8) * 0.89, 0.51, Math.sin(a + TAU / 8) * 0.89], 0.028), C.log);
  }
  for (const x of [-0.48, 0.48]) b.box(0.24, 0.18, 1.03, C.log, { p: [x, 0.14, 0], top: C.logLight });
  roof(b, { w: 2.12, d: 2.12, y: 1.09, h: 0.57, round: 2, n: 8, courses: 3, tones: SHINGLE.red });
  globe(b, 0, 1.72, 0, 0.12, C.gold);
};
const benches: Spot[] = [-1, 1].flatMap(f => [-0.37, -0.12, 0.12, 0.37].map(z => ({ x: 0.48 * f, y: 0.23, z, heading: f < 0 ? 0 : Math.PI, sit: true })));

const sign: Build = ({ b }) => {
  post(b, 0, 0, 0, 1, 0.045, C.log);
  globe(b, 0, 1, 0, 0.055, C.gold);
  for (const [j, col] of [C.blue, C.red, C.green].entries()) {
    const r: V3 = [0, 0.38 + j * 1.89, 0];
    b.slab([[-0.26, -0.06], [0.17, -0.06], [0.17, -0.11], [0.32, 0], [0.17, 0.11], [0.17, 0.06], [-0.26, 0.06]], 0.066, col, { p: [0, 0.91 - j * 0.17, 0], r });
  }
};
const arch: Build = ({ b }) => {
  for (const f of [-1, 1]) {
    b.box(0.42, 0.33, 0.73, C.stone, { p: [f * 0.77, 0.17, 0] });
    b.box(0.45, 0.08, 0.77, C.sandstone, { p: [f * 0.77, 0.33, 0] });
    for (let j = 0; j < 4; j++) b.cone(0.072, 0.22 + j % 2 * 0.1, bone, { p: [f * (0.77 - j * 0.15), 0.3, 0] });
  }
  const teeth: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = i * Math.PI / 16, x = 0.81 * Math.cos(a), y = 0.39 + Math.sin(a) * 1.42;
    teeth.push([x, y, 0]);
    b.add(rod([x, y, 0], [x * 0.67, y - Math.sin(a) * 0.36, 0], 0.111, 6, 0.005), bone);
  }
  b.add(pipe(teeth, teeth.map(() => 0.153), 8), '#CF985A');
  for (const z of [-0.152, 0.152]) b.add(pipe(teeth.map(([x, y]): V3 => [x, y, z]), teeth.map(() => 0.034), 4), C.cream);
};

const spout: Build = ({ b, s }) => {
  b.add(disc(0.97, 0.22, 20), C.stoneLight, { top: C.water });
  b.add(ring(0.986, 0.86, 0.29, 20), C.blueDark, { top: C.cream });
  egg(b, [0.12, 0.54, 0], [0.51, 0.39, 0.44], C.blue, [0, 0, 0.1], 14, 8);
  egg(b, [0.26, 0.4, 0], [0.4, 0.195, 0.4], C.shine);
  b.add(pipe([[-0.12, 0.56, 0], [-0.52, 0.41, 0], [-0.68, 0.59, 0], [-0.7, 0.85, 0]], [0.28, 0.2, 0.12, 0.055], 9), C.blue);
  for (const f of [-1, 1]) {
    egg(b, [-0.69, 0.89, f * 0.18], [0.11, 0.06, 0.24], C.blueDark, [-f * 0.45, 0, 0]);
    egg(b, [-0.05, 0.45, f * 0.43], [0.22, 0.074, 0.15], C.blueDark, [0, 0, 0.5]);
    globe(b, 0.36, 0.59, f * 0.375, 0.048, ink);
    globe(b, 0.377, 0.61, f * 0.41, 0.016, C.white);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, x = Math.cos(a), z = Math.sin(a);
    b.add(pipe([[0.08, 0.91, 0], [0.09, 1.28, 0], [x * 0.18, 1.51, z * 0.18], [x * 0.48, 1.39, z * 0.48]], [0.048, 0.03, 0.044, 0.01], 5), i % 2 ? C.sky : C.waterLight);
    globe(s, x * 0.37, 1.85 - 0.1 * (i % 3), z * 0.37, 0.051, C.waterLight);
  }
};
const dig: Build = ({ b }) => {
  plinth(b, 2.96, 1.93, 0.08, C.log, '#F2CE82');
  for (const f of [-1, 1]) {
    log(b, [-1.43, 0.09, 0.91 * f], [1.43, 0.09, 0.91 * f], 0.05);
    log(b, [1.42 * f, 0.09, -0.94], [1.42 * f, 0.09, 0.94], 0.05);
    flagpole(b, f * 1.29, -0.79, 0.05, 1.53, [C.green, C.lime], 0.32, f > 0 ? Math.PI : 0);
  }
  bunting(b, [-1.29, 1.36, -0.79], [1.29, 1.36, -0.79], 13, [C.red, C.cream, C.orange], 0.25, 0.14);
  for (let i = 0; i < 12; i++) {
    const x = i * 0.155 - 1.13, w = Math.sin(i / 11 * Math.PI);
    globe(b, x, 0.12, 0, 0.05 + w * 0.066, bone);
    if (i > 2) b.add(pipe([[x, 0.12, -0.45 * w], [x, 0.26 * w + 0.1, -0.19 * w], [x, 0.12, 0], [x, 0.26 * w + 0.1, 0.19 * w], [x, 0.12, 0.45 * w]], [0.03, 0.045, 0.048, 0.045, 0.03], 5), bone);
  }
  egg(b, [0.92, 0.19, 0], [0.34, 0.19, 0.29], bone);
  for (const f of [-1, 1]) globe(b, 0.92, 0.25, f * 0.22, 0.088, C.logDark);
  for (let i = 0; i < 4; i++) b.cyl(0.123, 0.08, 0.16, confetti[i], { p: [i * 0.25 - 1.23, 0.075, 0.65] });
};
const tide: Build = ({ b }) => {
  b.add(disc(0.89, 0.32, 18), C.blue, { top: '#48D9DD' });
  b.add(ring(0.9, 0.81, 0.34, 18), C.cream);
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 9;
    for (let j = 0; j < 5; j++) {
      const t = j * TAU / 5 + i, x = 0.55 * Math.cos(a), z = 0.55 * Math.sin(a);
      b.add(rod([x, 0.337, z], [x + 0.17 * Math.cos(t), 0.32, z + 0.17 * Math.sin(t)], 0.048, 5, 0.012), [C.orange, C.red, C.purple][i % 3]);
    }
  }
  for (const f of [-1, 1]) post(b, 0.57 * f, -0.7, 0, 1.09, 0.037, C.log);
  awning(b, 1.45, 0.62, 0.97, 1.19, 0.16, 8, 4, [C.teal, C.white], { z: -0.65 });
  b.box(1.15, 0.03, 0.32, C.teal, { p: [0, 1.19, -0.65] });
};
const aquarium: Build = ({ b, t, s }) => {
  plinth(b, 3.97, 2.98, 0.11, C.blueDark, C.water);
  for (const f of [-1, 1]) {
    b.box(1.21, 0.62, 2.87, jade, { p: [f * 1.33, 0.37, 0], top: C.sky });
    t.box(1.19, 0.78, 2.86, C.sky, { p: [f * 1.33, 1.07, 0] });
    for (let j = -1; j <= 1; j++) {
      b.box(1.22, 0.075, 0.083, C.cream, { p: [f * 1.33, 1.46, j * 1.37] });
      post(b, f * 1.92, j * 1.37, 0.65, 1.46, 0.052, C.blueDark);
    }
    planter(b, f * 1.35, 1.47, 0.92, 0.21, confetti);
  }
  const curve = (z: number) => Array.from({ length: 17 }, (_, i): V3 => [Math.cos(i * Math.PI / 16) * 0.94, 0.77 + Math.sin(i * Math.PI / 16) * 1.15, z]);
  for (let i = -2; i <= 2; i++) {
    const edge = curve(i * 0.72);
    b.add(pipe(edge, edge.map(() => 0.061), 6), i % 2 ? C.gold : C.blueDark);
    if (i < 2) {
      const next = curve((i + 1) * 0.72);
      t.sheet(next.slice(1).map((_, j) => [edge[j], edge[j + 1], next[j + 1], next[j]]), '#81DAF5');
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 9, fish = new Kit(), col = [C.orange, C.yellow, C.pink][i % 3];
    egg(fish, [0, 0, 0], [0.15, 0.088, 0.055], col, [0, 0, 0], 8, 4);
    fish.slab([[-0.11, 0], [-0.23, 0.08], [-0.23, -0.08]], 0.026, col);
    for (const f of [-1, 1]) globe(fish, 0.078, 0.018, f * 0.04, 0.019, ink, 5, 3);
    paste(s, fish, { p: [Math.cos(a) * 0.53, 1.38 + 0.16 * Math.sin(3 * a), Math.sin(a) * 0.53], r: [0, half - a, 0] });
  }
  b.add(rod([-0.54, 1.94, 0], [0.55, 1.94, 0], 0.115, 8, 0.18), C.blue);
  b.slab([[-0.1, 1.96], [-0.36, 2.34], [0.23, 1.96]], 0.11, C.blueDark);
  b.slab([[-0.4, 1.94], [-0.79, 2.24], [-0.7, 1.94], [-0.79, 1.72]], 0.08, C.blue);
  for (const f of [-1, 1]) globe(b, 0.43, 2, f * 0.148, 0.046, C.white);
};
const butterflies: Build = ({ b, s, t }) => {
  b.add(disc(1.48, 0.08, 24), C.slab, { top: C.lime });
  b.add(ring(1.48, 1.38, 0.34, 24), C.log, { top: C.cream });
  t.add(lathe([[1.43, 0.3], [1.43, 0.81], [1.32, 1.3], [1, 1.73], [0.54, 2], [0.01, 2.09]], 24), C.shine);
  for (const [r, y] of [[1.44, 0.8], [1.33, 1.3], [1.01, 1.74], [0.55, 2]]) b.add(ring(r, r - 0.05, 0.04, 24), bone, { p: [0, y, 0] });
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, x = Math.cos(a), z = Math.sin(a);
    const arc = [[1.44, 0.34], [1.44, 0.81], [1.33, 1.31], [1.01, 1.74], [0.55, 2.02], [0, 2.1]].map(([r, y]): V3 => [x * r, y, z * r]);
    b.add(pipe(arc, arc.map(() => 0.027), 5), jade);
    egg(b, [x * 1.03, 0.26, z * 1.03], [0.28, 0.3, 0.28], olive, [0, 0, 0], 7, 4);
    for (let j = 0; j < 4; j++) globe(b, x * 1.05 + Math.cos(j * 2) * 0.15, 0.49, z * 1.05 + Math.sin(j * 2) * 0.15, 0.079, confetti[(i + j) % 4], 5, 3);
    for (const f of [-1, 1]) egg(s, [0.81 * x + f * 0.07, 0.97 + 0.31 * Math.sin(a * 5), 0.81 * z], [0.089, 0.025, 0.13], confetti[i % 4], [a, 0, f * 0.75], 7, 4);
  }
  globe(b, 0, 2.1, 0, 0.124, C.gold);
  door(b, 0.69, 0.93, { p: [0, 0.02, 1.474] }, '#4A966F', bone, { arch: true });
  awning(b, 1.04, 0.46, 0.87, 1.08, 0.14, 6, 4, [C.pink, bone], { z: 1.4 });
  b.box(0.78, 0.03, 0.2, C.pink, { p: [0, 1.08, 1.4] });
};
export const FAIR = {
  cotton_candy: candy, pizza_stand: pizza, pretzel_cart: pretzel, lemonade, coffee, photo_booth: photo, face_paint: paint,
  rainforest_cafe: cafe, family_room: family, gazebo, trail_sign: sign, fossil_arch: arch,
  whale_fountain: spout, fossil_pit: dig, touch_pool: tide, reef_tunnel: aquarium, butterfly_dome: butterflies,
};
export const FAIR_SEATS = { rainforest_cafe: stools, gazebo: benches };
