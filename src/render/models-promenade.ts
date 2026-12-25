// Lakeside attractions. Models and riders share a local coordinate system,
// with the entrance at +z. The rotating kit turns around the y axis.
import { Kit } from './kit.ts';
import { TAU, disc, lathe, pipe, ring, rod, type V3 } from './models-util.ts';
import { C, SHINGLE, type Build, awning, canopy, corners, door, doorway, egg, gable, globe, pane, paste, planter, plinth, post, roof, whole } from './models-parts.ts';
import { DECK_Y, type Spot } from './models-shows.ts';
import { waterGarden, statue, arch, teaGarden, pavilion, shelterSeats } from './models-promenade-garden.ts';

const quarter = Math.PI / 2, coal = '#263647', forest = '#235842', ivory = '#FFF5CE', persimmon = '#EF5C23';
const radial = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const orbit = (bee: boolean) => bee
  ? { count: 4, r: 1.055, bench: 0.27, level: (i: number) => 0.46 + 0.58 * (i % 2) }
  : { count: 5, r: 1.365, bench: 0.207, level: (_i: number) => 0.128 };
function seats(bee: boolean) {
  const { count, r, bench, level } = orbit(bee);
  return Array.from({ length: count * 2 }, (_, i): Spot => {
    const row = i >> 1, a = TAU * row / count;
    const [x, y, z] = radial(a, r + (i % 2 ? 0.122 : -0.122), level(row) + bench);
    return { x, y, z, heading: a - quarter, sit: true };
  });
}
export const PROMENADE_SEATS = { swan_lake: seats(false), bee_flight: seats(true), ...shelterSeats };

function swanBoat(trim: string) {
  const k = new Kit();
  k.add(lathe([[0.24, 0], [0.33, 0.14], [0.35, 0.23], [0.29, 0.24], [0.23, 0.115], [0, 0.115]], 14), C.white, { s: [1, 1, 1.49] });
  k.add(ring(0.334, 0.319, 0.032, 14), trim, { p: [0, 0.116, 0], s: [1, 1, 1.49] });
  k.box(0.51, 0.06, 0.185, trim, { p: [0, 0.177, 0] });
  k.box(0.51, 0.145, 0.04, trim, { p: [0, 0.249, -0.097] });
  k.add(pipe([[0, 0.19, 0.32], [0, 0.32, 0.45], [0, 0.55, 0.354], [0, 0.72, 0.42], [0, 0.71, 0.493]], [0.132, 0.084, 0.068, 0.061, 0.077], 8), C.white);
  egg(k, [0, 0.717, 0.5], [0.103, 0.096, 0.13], C.white, [0, 0, 0], 8, 4);
  egg(k, [0, 0.69, 0.644], [0.07, 0.035, 0.113], C.orange, [0, 0, 0], 6, 3);
  for (const f of [-1, 1]) {
    egg(k, [0.085 * f, 0.739, 0.548], 0.02, coal, [0, 0, 0], 5, 3);
    for (let i = 0; i < 3; i++)
      egg(k, [0.319 * f, 0.24 + i * 0.056, -0.096 - i * 0.056], [0.041, 0.069, 0.293 - i * 0.02], i % 2 ? '#E0EAF3' : C.white, [0.37, 0, 0], 7, 4);
    for (let i = 0; i < 4; i++)
      egg(k, [f * (0.21 + 0.052 * i), 0.015, -0.41 - i * 0.09], [0.042, 0.009, 0.112], '#9FFFFA', [0, -0.38 * f, 0], 5, 3);
  }
  return k;
}
const swans: Build = ({ b, s }) => {
  b.add(disc(1.968, 0.128, 48), '#36ABBF', { top: '#68D9DF' });
  b.add(ring(1.99, 1.873, 0.174, 48), C.stone, { top: C.cream });
  b.add(lathe([[0.765, 0.09], [0.61, 0.24], [0.39, 0.31], [0, 0.32]], 16), '#BF9255', { top: C.lime });
  for (let i = 0; i < 3; i++) {
    const p = radial(i * 2.4, 0.252, i === 0 ? 1.232 : 0.83);
    b.add(pipe([[0, 0.27, 0], [p[0], 0.5, p[2]], p], [0.09, 0.052, 0.038], 6), '#A16739');
    for (let j = 0; j < 9; j++) {
      const a = TAU * j / 9, c = Math.cos(a), d = Math.sin(a);
      b.add(pipe([p, [p[0] + c * 0.24, p[1] + 0.114, p[2] + d * 0.24], [p[0] + c * 0.44, p[1] - 0.1 - 0.06 * (j % 2), p[2] + d * 0.44]], [0.05, 0.078, 0.001], 4), j % 2 ? C.green : C.lime);
    }
  }
  const { count, r, level } = orbit(false);
  for (let i = 0; i < count; i++) {
    const a = TAU * i / count;
    paste(s, swanBoat([C.red, C.teal, C.blue, C.orange, C.purple][i]), { p: radial(a, r, level(i)), r: [0, Math.PI - a, 0] });
  }
  for (let i = 0; i < 9; i++) b.box(0.114, 0.065, 0.31, i % 2 ? C.log : C.logLight, { p: [(i - 4) * 0.117, 0.195, 1.824] });
};

function gondola() {
  const k = new Kit();
  k.add(lathe([[0.215, 0], [0.29, 0.093], [0.31, 0.245], [0.27, 0.266], [0.244, 0.134], [0, 0.134]], 12), C.yellow, { s: [1, 1, 1.45] });
  k.box(0.488, 0.061, 0.186, coal, { p: [0, 0.24, 0] });
  k.box(0.488, 0.136, 0.046, coal, { p: [0, 0.319, -0.081] });
  egg(k, [0, 0.234, 0.372], [0.207, 0.167, 0.148], C.gold, [0, 0, 0], 9, 5);
  for (const f of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(0.045, 0.167, 0.077, coal, { p: [f * (i ? 0.288 : 0.251), 0.176, i * 0.177 - 0.219], r: [0.165, 0, 0] });
    egg(k, [f * 0.113, 0.278, 0.487], [0.063, 0.071, 0.028], C.white, [0, 0, 0], 6, 4);
    egg(k, [f * 0.111, 0.282, 0.506], 0.036, coal, [0, 0, 0], 5, 3);
    egg(k, [f * 0.325, 0.267, -0.181], [0.118, 0.041, 0.224], '#C1F3F6', [0.37, -0.21 * f, f * 0.61], 8, 4);
    const end: V3 = [f * 0.14, 0.49, 0.443];
    k.add(rod([f * 0.067, 0.31, 0.385], end, 0.012), coal);
    egg(k, end, 0.036, coal, [0, 0, 0], 5, 3);
  }
  return k;
}
const flight: Build = ({ b, s, g }) => {
  b.add(disc(1.475, 0.104, 36), forest, { top: '#8CC849' });
  b.add(ring(1.474, 1.388, 0.128, 36), C.yellow);
  post(b, 0, 0, 0.11, 2.1, 0.143, C.greenDark, 10);
  b.add(lathe([[0.4, 0], [0.45, 0.179], [0.28, 0.39], [0.19, 0.48]], 14), C.gold, { p: [0, 0.12, 0] });
  const { count, r, level } = orbit(true);
  for (let i = 0; i < count; i++) {
    const a = TAU * i / count, y = level(i);
    s.add(rod([0, 0.7, 0], radial(a, r, y + 0.03), 0.066, 7), C.yellow);
    paste(s, gondola(), { p: radial(a, r, y), r: [0, Math.PI - a, 0] });
  }
  for (let i = 0; i < 10; i++) egg(b, radial(i * TAU / 10, 0.36, 1.984), [0.285, 0.086, 0.132], i % 2 ? C.white : ivory, [0, -i * TAU / 10, 0.34]);
  globe(g, 0, 2.071, 0, 0.216, C.gold, 10, 5);
};

const taco: Build = q => {
  const { b } = q;
  for (const f of [-1, 1]) for (const x of [-0.61, 0.633]) {
    const wheel = { p: [x, 0.168, f * 0.361] as V3, r: [quarter, 0, 0] as V3 };
    b.add(disc(0.168, 0.073 * f), coal, wheel);
    b.add(disc(0.092, 0.082 * f), C.steel, wheel);
  }
  b.box(1.911, 0.343, 0.774, C.teal, { p: [0, 0.416, 0] });
  b.box(1.908, 0.084, 0.793, C.yellow, { p: [0, 0.468, 0] });
  b.box(1.322, 0.635, 0.809, C.teal, { p: [-0.291, 0.799, -0.025] });
  b.box(0.485, 0.402, 0.71, '#1F5262', { p: [0.611, 0.705, 0] });
  b.box(0.543, 0.068, 0.768, C.teal, { p: [0.611, 0.912, 0] });
  for (const x of [0.365, 0.843]) post(b, x, 0.35, 0.56, 0.91, 0.03, C.cream);
  b.box(1.38, 0.073, 0.867, ivory, { p: [-0.292, 1.107, -0.034] });
  b.box(1.15, 0.349, 0.032, coal, { p: [-0.281, 0.774, 0.381] });
  b.box(1.221, 0.048, 0.222, C.yellow, { p: [-0.27, 0.6, 0.43] });
  canopy(b, 1.27, 0.264, 0.905, 1.063, 9, [C.red, ivory], { p: [-0.281, 0, 0.359] });
  for (let i = 0; i < 5; i++) b.add(disc(0.032, 0.117, 6), [C.red, C.green, C.gold][i % 3], { p: [-0.774 + i * 0.083, 0.625, 0.428] });
  whole(q, () => {
    for (let i = 0; i < 9; i++) egg(b, [-0.26 + (i - 4) * 0.062, 1.387 - (i - 4) ** 2 * 0.009, 0], [0.087, 0.091, 0.102], i % 3 ? C.lime : C.red);
    for (const f of [-1, 1]) egg(b, [-0.26, 1.27, f * 0.116], [0.402, 0.207, 0.032], C.yellow, [f * 0.185, 0, 0], 9, 5);
    egg(b, [-0.219, 1.463, 0.048], 0.08, C.red);
  });
};

const noodle: Build = ({ b, g }) => {
  plinth(b, 2.978, 1.951, 0.072, '#71644A');
  b.box(2.73, 1.03, 1.636, '#FFE5A9', { p: [0, 0.57, -0.067] });
  b.box(2.742, 0.271, 1.656, persimmon, { p: [0, 0.179, -0.07] });
  for (const side of [-1, 1]) {
    pane(b, 0.77, 0.47, { p: [side * 0.812, 0.649, 0.758] }, forest, { bars: 4 });
    pane(b, 1.222, 0.49, { p: [side * 1.373, 0.649, -0.049], r: [0, side * quarter, 0] }, C.redDark, { bars: 5 });
    planter(b, side * 1.007, 0.902, 0.596, 0.187, [C.red, C.yellow, C.pink]);
    for (const x of [0.382, 1.303]) post(b, side * x, 0.818, 0.058, 1.125, 0.057, C.redDark);
    for (let i = 0; i < 3; i++) {
      const p: V3 = [side * (0.518 + i * 0.285), 0.93, 0.953];
      egg(g, p, [0.083, 0.125, 0.083], C.red);
      post(b, p[0], p[2], 0.789, 1.124, 0.036, C.gold);
    }
  }
  doorway(b, 0.608, 0.872, { p: [0, 0.071, 0.764] }, C.redDark);
  roof(b, { w: 2.951, d: 1.977, y: 1.07, h: 0.433, ridge: 1.59, tones: [forest, '#397E79', '#297973'], edge: C.gold, courses: 5 });
  b.add(lathe([[0.202, 0], [0.294, 0.032], [0.472, 0.283], [0.481, 0.38], [0.423, 0.38], [0.319, 0.25]], 16), C.red, { p: [0, 1.47, 0], top: C.cream });
  egg(b, [0, 1.802, 0], [0.407, 0.149, 0.407], '#FFE58D', [0, 0, 0], 12, 5);
  for (const x of [0.495, 0.649]) b.add(rod([0.069, 1.8, 0.055], [x, 2.221, 0.105], 0.02, 6, 0.036), C.logDark);
  for (let i = 0; i < 6; i++) egg(b, radial(i, 0.233, 1.929), [0.074, 0.024, 0.052], i % 2 ? C.green : C.orange);
};

type Stand = 'shake' | 'chips' | 'hats' | 'umbrella' | 'sponsor';
function kiosk(type: Stand): Build {
  return q => {
    const { b } = q, tone = { shake: '#DC3870', chips: C.blue, hats: C.log, umbrella: '#8E46B6', sponsor: forest }[type];
    plinth(b, 0.925, 0.847, 0.047);
    b.box(0.831, 0.459, 0.717, tone, { p: [0, 0.274, -0.03] });
    b.box(0.911, 0.067, 0.844, ivory, { p: [0, 0.509, -0.013] });
    b.box(0.826, 0.431, 0.049, forest, { p: [0, 0.733, -0.339] });
    corners(b, 0.766, 0.654, 0.524, 0.996, 0.027, tone);
    awning(b, 1.019, 0.97, 0.977, 1.208, 0.337, 10, 8, [tone, ivory]);
    b.box(0.414, 0.058, 0.368, tone, { p: [0, 1.203, 0] });
    for (let j = 0; j < 7; j++) {
      const p: V3 = [-0.309 + 0.104 * j, 0.561, 0.274];
      b.add(disc(0.049, 0.061, 7), j % 2 ? C.gold : C.teal, { p });
      post(b, p[0], 0.427, 0.109, 0.412, 0.014, ivory);
    }
    whole(q, () => {
      if (type === 'shake') {
        b.add(lathe([[0.117, 0], [0.158, 0.303], [0, 0.304]], 10), '#FE4079', { p: [0, 1.205, 0] });
        b.add(disc(0.178, 0.038), C.white, { p: [0, 1.502, 0] });
        b.add(rod([0, 1.525, 0], [0.126, 1.704, 0], 0.024), C.green);
        egg(b, [-0.156, 1.484, 0.047], [0.125, 0.125, 0.038], C.orange);
      } else if (type === 'chips') {
        egg(b, [0.037, 1.405, 0], [0.319, 0.158, 0.123], '#4FC6E8');
        for (const f of [-1, 1]) {
          b.add(rod([-0.189, 1.4, 0], [-0.37, 1.412 + f * 0.127, 0], 0.047, 5, 0.082), C.blueDark);
          egg(b, [0.225, 1.449, f * 0.09], 0.032, coal);
          b.add(rod([0, 1.532, 0], [-0.082, 1.613, 0], 0.041, 4, 0.095), C.gold);
        }
      } else if (type === 'hats') {
        b.add(lathe([[0.408, 0], [0.413, 0.044], [0.245, 0.077], [0.199, 0.256], [0.128, 0.298], [0, 0.306]], 14), '#DB9B3A', { p: [0, 1.224, 0], top: C.straw });
        b.add(ring(0.253, 0.202, 0.059), C.logDark, { p: [0, 1.315, 0] });
      } else if (type === 'umbrella') {
        post(b, 0, 0, 1.17, 1.581, 0.028, C.gold);
        for (let i = 0; i < 8; i++) {
          const a = TAU * i / 8;
          egg(b, radial(a, 0.153, 1.404), [0.246, 0.058, 0.135], [C.pink, C.yellow, C.teal, C.red][i % 4], [0, -a, -0.415], 7, 4);
        }
      } else {
        egg(b, [0, 1.355, 0], [0.209, 0.188, 0.178], C.logLight);
        for (const f of [-1, 1]) {
          egg(b, [0.136 * f, 1.492, 0], 0.096, C.log);
          egg(b, [0.079 * f, 1.409, 0.163], 0.023, coal);
          egg(b, [0.067 * f, 1.592, 0.085], 0.083, C.red);
        }
        egg(b, [0, 1.343, 0.165], [0.093, 0.067, 0.069], C.cream);
        egg(b, [0, 1.357, 0.226], 0.032, coal);
      }
    });
  };
}

const washrooms: Build = ({ b }) => {
  plinth(b, 2.954, 0.952, 0.063);
  b.box(2.795, 1.083, 0.764, ivory, { p: [0, 0.563, -0.044] });
  b.box(2.817, 0.264, 0.786, C.teal, { p: [0, 0.181, -0.044] });
  gable(b, { w: 2.948, d: 0.946, y: 1.061, h: 0.361, tones: [C.teal, '#3AA992', forest], courses: 3 });
  for (const side of [-1, 1]) {
    door(b, 0.416, 0.738, { p: [side * 0.627, 0.066, 0.352] }, C.blueDark);
    pane(b, 0.275, 0.241, { p: [side * 1.108, 0.655, 0.358] }, C.teal);
    pane(b, 0.36, 0.241, { p: [side * 1.404, 0.688, 0], r: [0, side * quarter, 0] }, C.teal);
  }
  b.box(0.693, 0.648, 0.063, C.blueDark, { p: [0, 1.317, 0.428] });
  for (const side of [-1, 1]) {
    const x = side * 0.146;
    egg(b, [x, 1.508, 0.466], 0.058, C.white);
    b.box(0.115, 0.186, 0.022, C.white, { p: [x, 1.326, 0.468] });
    for (const f of [-1, 1]) b.box(0.034, 0.155, 0.021, C.white, { p: [x + 0.036 * f, 1.169, 0.467] });
    if (side > 0) b.add(lathe([[0.119, 0], [0.043, 0.196]], 5), C.white, { p: [x, 1.203, 0.474] });
  }
};

const hatchery: Build = ({ b }) => {
  plinth(b, 2.932, 1.972, 0.05);
  b.box(2.68, 0.948, 1.53, ivory, { p: [0, 0.504, -0.113] });
  gable(b, { w: 2.868, d: 1.798, z: -0.083, y: 0.963, h: 0.52, tones: SHINGLE.red });
  for (const f of [-1, 1]) {
    pane(b, 0.709, 0.507, { p: [f * 0.855, 0.576, 0.66] }, C.teal, { bars: 2 });
    planter(b, f * 0.846, 0.801, 0.763, 0.24, [C.red, C.pink, C.yellow]);
    pane(b, 0.832, 0.52, { p: [f * 1.353, 0.565, -0.183], r: [0, f * quarter, 0] }, C.redDark);
  }
  door(b, 0.569, 0.81, { p: [0, 0.059, 0.658] }, forest);
  canopy(b, 0.827, 0.34, 0.85, 1.026, 8, [C.teal, ivory], { p: [0, 0, 0.661] });
  for (let i = 0; i < 18; i++) {
    const a = TAU * i / 18;
    b.add(rod(radial(a - 0.52, 0.45, 1.405), radial(a + 0.52, 0.42, 1.567), 0.047, 4), i % 2 ? C.logLight : C.thatch);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3, p = radial(a, 0.219, 1.723);
    egg(b, p, [0.195, 0.344, 0.195], i ? '#FFF4C9' : '#A2E2E0', [0, -a, -0.223], 10, 5);
    for (let j = 0; j < 5; j++) egg(b, [p[0] + 0.172 * Math.cos(j), p[1] + 0.139 * Math.sin(j * 2.4), p[2] + 0.172 * Math.sin(j)], 0.043, '#9F8555', [0, 0, 0], 5, 3);
  }
};

const nightHouse: Build = ({ b, g }) => {
  plinth(b, 2.942, 1.956, 0.069, '#534968');
  b.box(2.493, 1.196, 1.45, '#4F435D', { p: [0, 0.682, -0.103] });
  for (let i = 0; i < 17; i++) {
    const a = TAU * i / 17;
    if (Math.sin(a) > 0.84) continue;
    const y = 0.84 + 0.312 * Math.sin(a * 3.16);
    b.add(lathe([[0.278, 0], [0.304, 0.278], [0.255, y], [0.187, y + 0.29], [0, y + 0.37]], 7, { wob: 0.191, seed: i }),
      i % 2 ? '#796674' : '#76637E', { p: [Math.cos(a) * 1.172, 0.066, Math.sin(a) * 0.75 - 0.014], top: '#9B91AC' });
  }
  roof(b, { w: 2.784, d: 1.793, y: 1.205, h: 0.54, z: -0.122, tones: ['#464063', '#53447B', '#653886'], ridge: 1.295 });
  doorway(b, 0.875, 0.916, { p: [0, 0.076, 0.641] }, C.logDark);
  for (const f of [-1, 1]) {
    b.add(rod([f * 0.437, 0.072, 0.681], [f * 0.358, 1.154, 0.687], 0.125, 6), '#56404C');
    b.add(rod([0, 1.134, 0.819], [f * 0.424, 0.977, 0.824], 0.133, 6), C.stone);
    globe(g, f * 0.487, 0.774, 0.822, 0.078, '#FFAA36');
  }
  globe(g, 0, 1.796, 0.175, 0.364, '#FFDA5C', 14, 7);
  egg(b, [0.126, 1.795, 0.239], 0.335, '#4E3A78');
  for (const f of [-1, 1]) {
    b.add(pipe([[0, 1.566, 0.619], [f * 0.34, 1.697, 0.589], [f * 0.64, 1.846, 0.548], [f * 0.837, 1.775, 0.511]], [0.127, 0.174, 0.109, 0.005], 4), coal);
    b.add(rod([0.106 * f, 1.663, 0.641], [f * 0.154, 1.908, 0.581], 0.072, 4, 0.002), coal);
  }
  egg(b, [0, 1.594, 0.631], [0.158, 0.201, 0.127], coal);
  for (const f of [-1, 1]) globe(g, f * 0.064, 1.672, 0.745, 0.033, C.yellow);
};

const panMine: Build = ({ b }) => {
  plinth(b, 1.952, 1.942, 0.065, '#A27B59', '#DFA956');
  for (const f of [-1, 1]) {
    b.box(0.414, 0.393, 1.324, C.logLight, { p: [f * 0.65, 0.24, 0.186] });
    b.box(0.352, 0.027, 1.288, C.water, { p: [f * 0.65, 0.436, 0.186] });
    for (let j = 0; j < 6; j++) {
      const p: V3 = [f * (0.615 + 0.079 * Math.sin(j * 2.4)), 0.439, 0.195 * j - 0.322];
      b.add(lathe([[0.061, 0], [0.072, 0.071], [0, 0.126]], 5), [C.purple, C.teal, C.gold][j % 3], { p });
    }
    post(b, f * 0.766, -0.659, 0.06, 1.553, 0.063, C.log);
  }
  b.box(1.729, 0.266, 0.085, C.log, { p: [0, 1.462, -0.67] });
  roof(b, { w: 1.889, d: 0.65, y: 1.57, h: 0.251, ridge: 1.491, z: -0.645, tones: SHINGLE.red, courses: 2 });
  b.add(lathe([[0.312, 0], [0.327, 0.44], [0, 0.451]], 12), C.logLight, { p: [0, 0.083, -0.613] });
  post(b, 0, -0.599, 0.5, 1.056, 0.051, C.log);
  b.add(ring(0.33, 0.26, 0.083, 12), C.logDark, { p: [0, 0.879, -0.551], r: [quarter, 0, 0] });
  for (let i = 0; i < 5; i++) b.box(0.617, 0.039, 0.072, C.logLight, { p: [0, 0.879, -0.586], r: [0, 0, i * Math.PI / 5] });
};

const talk: Build = ({ b }) => {
  plinth(b, 1.93, 0.971, 0.064, C.log, C.logLight);
  for (const f of [-1, 1]) post(b, f * 0.827, -0.343, 0.06, 1.264, 0.052, C.log);
  awning(b, 1.952, 0.909, 1.174, 1.435, 0.307, 11, 6, [forest, C.straw]);
  b.box(1.36, 0.03, 0.32, forest, { p: [0, 1.435, 0] });
  b.box(1.61, 0.586, 0.062, ivory, { p: [0, 0.745, -0.368] });
  b.box(1.619, 0.112, 0.081, forest, { p: [0, 0.984, -0.366] });
  for (let i = 0; i < 5; i++) b.box(0.488 - i * 0.049, 0.015, 0.013, coal, { p: [0.305, 0.865 - i * 0.062, -0.332] });
  egg(b, [-0.324, 0.663, -0.318], [0.128, 0.108, 0.037], C.logDark);
  for (let i = -1; i <= 1; i++) egg(b, [-0.324 + i * 0.113, 0.827 - i * i * 0.049, -0.323], [0.046, 0.054, 0.025], C.logDark);
  b.box(0.531, 0.314, 0.314, C.log, { p: [-0.576, 0.223, 0.184] });
  for (let j = 0; j < 7; j++) egg(b, [-0.774 + j * 0.072, 0.389, 0.18 + 0.074 * Math.sin(j)], 0.071, [C.red, C.lime, C.orange][j % 3]);
  b.add(lathe([[0.104, 0], [0.151, 0.296], [0.115, 0.286], [0, 0.224]], 9), C.steel, { p: [0.725, 0.061, -0.14] });
};

const terrace: Build = ({ b }) => {
  const y = DECK_Y;
  corners(b, 2.734, 0.712, 0, y + 0.414, 0.064, C.log);
  for (let i = 0; i < 20; i++) b.box(0.144, 0.101, 0.907, i % 2 ? C.log : C.logLight, { p: [i * 0.147 - 1.396, y - 0.05, 0] });
  for (const f of [-1, 1]) {
    for (let j = 0; j < 4; j++) post(b, f * (0.406 + j * 0.306), 0.38, y, y + 0.33, 0.025, C.logDark);
    b.box(1.021, 0.074, 0.094, C.logLight, { p: [f * 0.881, y + 0.353, 0.38] });
    post(b, f * 1.36, -0.34, y - 0.348, y + 0.727, 0.064, forest);
    post(b, f * 0.744, -0.254, y, y + 0.459, 0.04, C.steelDark);
    for (const x of [-0.06, 0.06]) b.add(rod([f * 0.744 + x, y + 0.474, -0.12], [f * 0.744 + x, y + 0.526, -0.435], 0.061, 8, 0.086), C.blueDark);
  }
  awning(b, 2.943, 0.883, 1.692, 1.881, 0.364, 15, 6, [C.orange, ivory]);
  b.box(2.24, 0.03, 0.18, C.orange, { p: [0, 1.881, 0] });
  for (let j = 0; j < 7; j++) b.box(0.723, 0.127, 0.131, C.logLight, { p: [0, 0.067 + j * 0.123, 0.474 - j * 0.119] });
};

export const PROMENADE = {
  swan_lake: swans, bee_flight: flight, pan_mine: panMine, bat_cave: nightHouse, nursery: hatchery, encounter: talk, high_walk: terrace,
  taco_truck: taco, fish_chips: kiosk('chips'), smoothie: kiosk('shake'), noodle_house: noodle, safari_hats: kiosk('hats'), umbrella_cart: kiosk('umbrella'), sponsor: kiosk('sponsor'),
  washrooms, picnic_pavilion: pavilion, tea_garden: teaGarden, flower_arch: arch, koi: waterGarden, mammoth_statue: statue,
} satisfies Record<string, Build>;
