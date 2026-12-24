import { Kit } from './kit.ts';
import { TAU, disc, lathe, pipe, ring, rod, type V3 } from './models-util.ts';
import { C, type Build, awning, corners, egg, paste, pick, planter, plinth, post } from './models-parts.ts';
import type { Spot } from './models-shows.ts';

const brown = '#814220', jade = '#26524D', white = '#FFF5D6';
const point = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const rows = [-0.46, 0.46], sides = [-1, 1];

function table(x: number, z: number): Spot[] {
  return sides.flatMap(side => [-0.245, 0, 0.245].map((offset): Spot => ({
    x: x + offset, z: z + side * 0.29, y: 0.236, heading: -side * Math.PI / 2, sit: true,
  })));
}

export const shelterSeats = {
  picnic_pavilion: rows.flatMap(z => [...table(-0.425, z), ...table(0.425, z)]),
  tea_garden: sides.flatMap(side => [-0.31, 0, 0.31].map((z): Spot => ({
    x: 0.719 * side, z, heading: side < 0 ? 0 : Math.PI, y: 0.228, sit: true,
  }))),
};

export const pavilion: Build = ({ b }) => {
  plinth(b, 1.98, 1.98, 0.048, C.stone, '#DABF98');
  corners(b, 1.824, 1.799, 0.04, 1.29, 0.046, jade);
  for (const z of rows) {
    for (let i = -1; i <= 1; i++) b.box(1.568, 0.047, 0.109, i ? C.log : C.logLight, { p: [0, 0.37, z + 0.114 * i] });
    for (const side of sides) {
      b.box(1.56, 0.052, 0.139, brown, { p: [0, 0.21, z + side * 0.29], top: C.logLight });
      for (const x of [-0.59, 0.59]) b.add(rod([x, 0.05, z + side * 0.31], [x, 0.36, z + side * 0.083], 0.033), jade);
    }
    for (const x of [-0.52, 0.065, 0.46]) {
      b.add(disc(0.069, 0.015), C.cream, { p: [x, 0.39, z] });
      b.add(disc(0.029, 0.08, 6), x < 0 ? C.red : C.yellow, { p: [x - 0.103, 0.39, z] });
    }
  }
  awning(b, 2, 2, 1.28, 1.605, 0.85, 12, 12, [C.teal, white]);
  b.box(0.324, 0.089, 0.324, jade, { p: [0, 1.626, 0] });
  egg(b, [0, 1.68, 0], 0.052, C.gold);
};

function bridge(k: Kit) {
  for (let i = -5; i <= 5; i++) {
    const z = 0.131 * i, y = 0.137 + 0.17 * Math.cos(i * 0.29);
    k.box(0.435, 0.056, 0.129, i % 2 ? C.logLight : C.log, { p: [0, y, z] });
    for (const f of sides) {
      if (i % 2) post(k, 0.2 * f, z, y, y + 0.25, 0.022, C.redDark);
      if (i > -5) k.add(rod([f * 0.2, y + 0.21, z], [f * 0.2, 0.347 + 0.17 * Math.cos((i - 1) * 0.29), z - 0.131], 0.018), C.red);
    }
  }
}
function lantern(b: Kit, g: Kit, x: number, z: number, y: number) {
  const tone = '#75808A';
  b.add(lathe([[0.18, 0], [0.13, 0.1], [0.071, 0.108], [0.05, 0.31], [0.17, 0.36], [0.17, 0.404], [0, 0.405]], 8), tone, { p: [x, y, z] });
  g.box(0.18, 0.151, 0.18, '#FFE998', { p: [x, y + 0.473, z] });
  corners(b, 0.18, 0.18, y + 0.391, y + 0.563, 0.016, tone, x, z);
  b.add(lathe([[0, 0], [0.253, 0], [0.149, 0.05], [0.043, 0.133], [0, 0.138]], 6), tone, { p: [x, y + 0.54, z], top: C.stoneLight });
  egg(b, [x, y + 0.718, z], 0.056, tone);
}

export const teaGarden: Build = ({ b, g }) => {
  plinth(b, 1.968, 1.988, 0.06, C.sandstone, '#D7B77C');
  b.box(0.924, 0.04, 1.46, '#328E98', { p: [0, 0.076, 0], top: '#5FC6C8' });
  bridge(b);
  for (const f of sides) {
    b.box(0.208, 0.056, 0.922, C.logLight, { p: [f * 0.719, 0.2, 0] });
    b.box(0.052, 0.246, 0.922, C.log, { p: [f * 0.801, 0.316, 0] });
    corners(b, 0.116, 0.75, 0.05, 0.19, 0.022, jade, f * 0.719);
    planter(b, f * 0.732, 0.696, 0.33, 0.253, [C.pink, C.red, white]);
    for (let i = 0; i < 9; i++) {
      const p: V3 = [0.471 * f, 0.092, (i - 4) * 0.166];
      egg(b, p, [0.056, 0.04 + 0.05 * pick(i, f), 0.078], i % 3 ? C.stone : C.stoneLight, [0, 0, 0], 6, 3);
    }
  }
  lantern(b, g, -0.684, -0.727, 0.063);
  b.add(pipe([[0.71, 0.05, -0.75], [0.77, 0.46, -0.72], [0.53, 0.994, -0.664], [0.165, 1.324, -0.575]], [0.109, 0.065, 0.053, 0.026], 7), brown);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, x = 0.286 + Math.cos(a) * i / 21, z = -0.644 + 0.227 * Math.sin(a), y = 1.351 - (i / 36) ** 2;
    b.add(rod([0.53, 0.884, -0.664], [x, y, z], 0.026, 4, 0.018), brown);
    egg(b, [x, y, z], [0.257, 0.174, 0.212], i % 2 ? C.pink : '#EF6C91', [0, a, 0], 7, 4);
    for (let j = 0; j < 6; j++) egg(b, [x + 0.18 * Math.cos(j), y + 0.124, z + 0.13 * Math.sin(j)], 0.054, '#FFBBCC', [0, 0, 0], 5, 3);
  }
};

export const waterGarden: Build = ({ b, s, g }) => {
  b.add(disc(0.99, 0.084, 24), '#197378', { top: '#47BAC3' });
  b.add(ring(0.965, 0.828, 0.12, 24), C.stone);
  for (let i = 0; i < 33; i++) {
    const a = TAU * i / 33;
    egg(b, point(a, 0.908, 0.122), [0.131, 0.05 + pick(i) * 0.062, 0.109], i % 2 ? '#948774' : C.stoneLight, [0, -a, 0], 6, 3);
  }
  lantern(b, g, 0, 0, 0.087);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399, r = 0.377 + i * 0.046;
    const fish = new Kit(), col = i % 2 ? C.orange : C.white;
    egg(fish, [0, 0, 0], [0.043, 0.018, 0.116], col, [0, 0, 0], 7, 4);
    fish.add(rod([0, 0, -0.098], [0.014, 0, -0.163], 0.007, 4, 0.032), C.orange);
    egg(fish, [0, 0.017, 0.059], [0.035, 0.009, 0.031], i % 3 ? C.red : C.cream, [0, 0, 0], 6, 3);
    paste(s, fish, { p: point(a, r, 0.092), r: [0, Math.PI - a, 0] });
    b.add(disc(0.074, 0.01, 8), C.green, { p: point(i / 4 + 3.4, 0.774 + pick(i) * 0.043, 0.087) });
  }
};

export const arch: Build = ({ b }) => {
  const curve: V3[] = Array.from({ length: 15 }, (_, i) => [Math.cos(i * Math.PI / 14) * 0.405, 1.086 + Math.sin(i * Math.PI / 14) * 0.42, 0]);
  curve.unshift([0.405, 0, 0]); curve.push([-0.405, 0, 0]);
  for (const f of sides) {
    b.add(pipe(curve, curve.map(() => 0.032), 6), white, { p: [0, 0, f * 0.173] });
    b.box(0.113, 0.152, 0.488, C.stoneLight, { p: [f * 0.406, 0.076, 0] });
  }
  for (const p of curve.slice(1, -1)) {
    b.box(0.049, 0.044, 0.41, C.cream, { p });
    for (const f of sides) {
      egg(b, [p[0], p[1] + 0.025, 0.159 * f], [0.104, 0.084, 0.1], C.greenDark, [0, 0, 0], 5, 3);
      egg(b, [p[0], p[1] + 0.075, 0.211 * f], 0.057, pick(p[0], f) > 0.66 ? C.pink : C.red, [0, 0, 0], 5, 3);
    }
  }
  for (const f of sides) for (let i = 0; i < 6; i++) {
    const y = 0.212 + i * 0.146;
    b.add(rod([0.403 * f, y, -0.157], [0.403 * f, y + 0.148, 0.161], 0.018), C.cream);
    egg(b, [0.409 * f, y, 0.107 * Math.sin(i)], [0.103, 0.148, 0.126], i % 2 ? C.green : jade, [0, 0, 0], 5, 3);
    egg(b, [0.409 * f, y, 0.185], 0.055, C.red, [0, 0, 0], 5, 3);
  }
};

export const statue: Build = ({ b }) => {
  const bronze = '#A76A37', gilt = '#DFAC5B', old = '#775134';
  plinth(b, 1.909, 0.944, 0.087, C.stone);
  b.box(1.751, 0.255, 0.804, '#485759', { p: [0, 0.182, 0], top: '#86909B' });
  b.box(0.45, 0.135, 0.018, gilt, { p: [0, 0.192, 0.413] });
  b.box(1.815, 0.05, 0.851, '#7A858A', { p: [0, 0.314, 0] });
  egg(b, [-0.214, 1.052, 0], [0.656, 0.519, 0.338], bronze, [0, 0, 0.129], 14, 8);
  egg(b, [0.411, 1.379, 0], [0.369, 0.385, 0.301], bronze);
  for (const f of sides) {
    for (const x of [-0.594, 0.154]) {
      const p: V3 = [x + f * 0.062, 0.322, 0.162 * f];
      b.add(pipe([p, [x, 0.724, f * 0.186], [x, 1.016, f * 0.166]], [0.137, 0.099, 0.184], 8), bronze);
      for (let i = 0; i < 4; i++) b.add(rod([x - 0.116 + i * 0.077, 0.967, f * 0.296], [x - 0.163 + i * 0.083, 0.677, f * 0.237], 0.057, 5, 0.001), old);
    }
    egg(b, [0.296, 1.362, f * 0.266], [0.175, 0.23, 0.068], old, [0, 0, 0.375]);
    egg(b, [0.606, 1.382, f * 0.247], 0.025, C.dark);
    b.add(pipe([[0.569, 1.216, 0.143 * f], [0.76, 1.041, 0.255 * f], [0.978, 1.068, f * 0.278], [1.106, 1.226, f * 0.231], [1.088, 1.364, f * 0.15]], [0.075, 0.065, 0.049, 0.031, 0.003], 7), gilt);
  }
  b.add(pipe([[0.583, 1.382, 0], [0.727, 1.191, 0], [0.715, 0.863, 0], [0.871, 0.75, 0], [0.979, 0.882, 0]], [0.159, 0.112, 0.07, 0.049, 0.04], 8), bronze);
};
