// The family end of the park. All measurements are in tiles, with the front at +z.
import { Kit } from './kit.ts';
import { disc, lathe, pipe, ring, rod, TAU, type V3 } from './models-util.ts';
import { C, type Build, SHINGLE, awning, bunting, door, egg, flagpole, gable, globe, log, pane, paste, pick, planter, plinth, post, roof, whole } from './models-parts.ts';
import { DECK_Y, type Spot } from './models-shows.ts';

const forest = '#266144', coal = '#313A43', bone = '#FFF0C7', half = Math.PI / 2;
const orbit = 1.97, cars = [C.red, C.green, C.blue, C.orange, C.teal, C.purple];
const angle = (i: number) => i * 0.575 - 0.48;
// Each carriage faces the tangent. The same transform moves the seats, riders and footboards.
function track(a: number, x: number, y: number, z: number): V3 {
  return [Math.cos(a) * (orbit + z) + Math.sin(a) * x, y, Math.sin(a) * (orbit + z) - Math.cos(a) * x];
}
export const trainSeats: Spot[] = cars.slice(1).flatMap((_, i) =>
  [-0.21, 0.21].flatMap(dx => [-0.131, 0.131].map(dz => {
    const a = angle(i + 1), [x, y, z] = track(a, dx, 0.423, dz);
    return { x, y, z, heading: a - half, sit: true };
  })));
function trainCar(i: number) {
  const k = new Kit(), paint = cars[i];
  k.box(1.13, 0.057, 0.16, coal, { p: [0, 0.2, 0] });
  k.box(1.018, 0.077, 0.63, C.redDark, { p: [0, 0.275, 0] });
  for (const f of [-1, 1]) {
    for (const x of [-0.32, 0.32]) {
      k.add(rod([x, 0.2, 0.165 * f], [x, 0.2, 0.263 * f], 0.104, 10), coal);
      k.add(rod([x, 0.2, 0.266 * f], [x, 0.2, 0.286 * f], 0.06, 8), C.gold);
    }
    k.box(1.015, 0.026, 0.032, C.yellow, { p: [0, 0.29, f * 0.316] });
  }
  if (i === 0) {
    k.box(0.41, 0.58, 0.58, paint, { p: [-0.28, 0.602, 0] });
    k.box(0.55, 0.065, 0.7, forest, { p: [-0.28, 0.91, 0] });
    for (const f of [-1, 1]) {
      k.box(0.25, 0.23, 0.035, bone, { p: [-0.28, 0.68, 0.29 * f] });
      k.box(0.215, 0.187, 0.04, coal, { p: [-0.28, 0.68, 0.299 * f] });
    }
    k.add(rod([-0.13, 0.53, 0], [0.475, 0.53, 0], 0.22, 12), C.red);
    for (const x of [0, 0.25, 0.42]) k.add(rod([x, 0.53, 0], [x + 0.04, 0.53, 0], 0.229, 12), C.gold);
    k.add(rod([0.45, 0.53, 0], [0.5, 0.53, 0], 0.212, 12), coal);
    globe(k, 0.492, 0.57, 0, 0.094, C.yellow);
    k.add(lathe([[0.074, 0], [0.063, 0.13], [0.118, 0.21], [0.119, 0.26], [0, 0.26]], 10), coal, { p: [0.306, 0.72, 0] });
    globe(k, 0.057, 0.756, 0, 0.072, C.gold);
  } else {
    for (const x of [-0.21, 0.21]) {
      k.box(0.2, 0.11, 0.56, C.cream, { p: [x, 0.368, 0] });
      k.box(0.046, 0.23, 0.56, paint, { p: [x - 0.12, 0.434, 0] });
    }
    for (const f of [-1, 1]) {
      k.box(0.93, 0.21, 0.05, paint, { p: [0, 0.403, 0.284 * f] });
      k.box(0.97, 0.028, 0.064, C.yellow, { p: [0, 0.53, 0.284 * f] });
      for (const x of [-0.412, 0.412]) globe(k, x, 0.562, 0.28 * f, 0.042, C.gold);
    }
  }
  return k;
}
const railway: Build = ({ b, s }) => {
  b.add(disc(2.47, 0.036, 48), '#78AF50');
  b.add(ring(2.34, 1.59, 0.048, 56), '#A69980');
  for (let i = 0; i < 56; i++) {
    const a = TAU * i / 56;
    b.box(0.096, 0.04, 0.62, C.logDark, { p: track(a, 0, 0.063, 0), r: [0, half - a, 0] });
  }
  for (const r of [1.758, 2.182]) b.add(ring(r + 0.022, r - 0.022, 0.054, 64), C.steelDark, { p: [0, 0.06, 0], top: C.steel });
  for (let i = 0; i < cars.length; i++) paste(s, trainCar(i), { p: track(angle(i), 0, 0, 0), r: [0, half - angle(i), 0] });
  // A tiny alpine landscape in the middle of the loop.
  for (const [x, z, y, r] of [[0.1, -0.29, 1.86, 0.93], [-0.6, 0.1, 1.27, 0.68], [0.72, 0.17, 1.1, 0.73]]) {
    b.add(lathe([[r, 0], [r * 0.7, y * 0.44], [r * 0.27, y * 0.8], [0.02, y]], 8, { wob: 0.16 }), '#82938F', { p: [x, 0, z] });
    b.add(lathe([[r * 0.445, 0], [r * 0.222, y * 0.185], [0, y * 0.313]], 8, { wob: 0.14 }), C.white, { p: [x, y * 0.687, z] });
  }
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16, x = 1.23 * Math.cos(a), z = 1.23 * Math.sin(a);
    if (Math.abs(x) < 0.6 && z > 0) continue;
    post(b, x, z, 0, 0.45, 0.046, C.log);
    for (let j = 0; j < 3; j++) b.add(lathe([[0.264 - j * 0.043, 0], [0, 0.386]], 7), [forest, C.greenDark, '#60A943'][j], { p: [x, 0.21 + 0.14 * j, z] });
  }
  b.box(1.03, 0.51, 0.61, C.plaster, { p: [0, 0.285, 0.99] });
  gable(b, { w: 1.23, d: 0.77, y: 0.54, h: 0.38, z: 0.99, tones: SHINGLE.red, courses: 3 });
  door(b, 0.28, 0.445, { p: [0, 0.036, 1.307] }, forest);
  for (const f of [-1, 1]) pane(b, 0.18, 0.231, { p: [f * 0.332, 0.32, 1.307] });
  flagpole(b, 1.14, 0.76, 0, 1.22, [C.red, C.yellow], 0.3);
};

/** A goat at the petting farm. The kids have shorter horns and woollier faces. */
function goat(k: Kit, x: number, z: number, turn: number, hair: string, size: number) {
  const g = new Kit();
  for (const a of [-1, 1]) for (const d of [-1, 1]) {
    post(g, a * 0.132, d * 0.068, 0, 0.245, 0.023, hair);
    post(g, a * 0.132, d * 0.068, 0, 0.052, 0.028, coal);
  }
  egg(g, [0, 0.24, 0], [0.23, 0.132, 0.12], hair);
  g.add(rod([0.13, 0.26, 0], [0.215, 0.402, 0], 0.084, 8, 0.066), hair);
  egg(g, [0.24, 0.426, 0], [0.122, 0.1, 0.082], hair, [0, 0, -0.48]);
  egg(g, [0.32, 0.37, 0], [0.065, 0.05, 0.061], bone);
  globe(g, 0.365, 0.38, 0, 0.024, C.logDark);
  for (const f of [-1, 1]) {
    globe(g, 0.27, 0.44, f * 0.078, 0.018, coal);
    egg(g, [0.153, 0.45, 0.08 * f], [0.08, 0.034, 0.026], hair, [0, f * 0.57, 0.5]);
    g.add(rod([0.217, 0.494, 0.042 * f], [0.164, 0.593, 0.058 * f], 0.023, 6, 0.006), C.sandstone);
  }
  egg(g, [-0.22, 0.313, 0], [0.061, 0.036, 0.035], bone, [0, 0, -0.98]);
  paste(k, g, { p: [x, 0.055, z], r: [0, turn, 0], s: [size, size, size] });
}
const petting: Build = ({ b }) => {
  plinth(b, 2.96, 2.96, 0.05, C.stone, '#B3C65E');
  b.box(1.69, 1.01, 1.1, C.redDark, { p: [-0.167, 0.548, -0.822] });
  for (let i = 0; i < 15; i++) b.box(0.103, 0.996, 0.028, i % 2 ? C.red : '#E85036', { p: [-0.95 + 0.112 * i, 0.542, -0.269] });
  gable(b, { w: 1.88, d: 1.32, y: 1.054, h: 0.66, x: -0.167, z: -0.822, tones: SHINGLE.slate, fill: [C.red, C.redDark], turn: true });
  b.box(0.72, 0.73, 0.044, C.logDark, { p: [-0.167, 0.413, -0.243] });
  for (const f of [-1, 1]) {
    const x = -0.167 + f * 0.207;
    b.box(0.4, 0.75, 0.036, C.redDark, { p: [x, 0.425, -0.22] });
    for (const d of [-1, 1]) b.add(rod([x - 0.191, 0.42 - d * 0.357, -0.18], [x + 0.191, 0.42 + d * 0.357, -0.18], 0.025), bone);
    post(b, x + f * 0.21, -0.18, 0.05, 0.805, 0.03, bone);
    pane(b, 0.24, 0.28, { p: [f * 0.627 - 0.167, 0.61, -0.194] });
  }
  b.box(0.933, 0.055, 0.075, bone, { p: [-0.167, 0.81, -0.193] });
  b.add(disc(0.312, 1.728, 16), C.cream, { p: [1.07, 0, -0.948] });
  for (let i = 0; i < 6; i++) b.add(ring(0.321, 0.3, 0.041, 16), C.steel, { p: [1.07, 0.221 + i * 0.288, -0.948] });
  egg(b, [1.07, 1.728, -0.948], [0.341, 0.312, 0.341], C.red, [0, 0, 0], 16);
  for (const f of [-1, 1]) {
    for (let i = 0; i <= 5; i++) post(b, f * 1.455, -1.4 + 0.566 * i, 0.04, 0.436, 0.04, C.cream);
    for (const x of [0.425, 0.949]) post(b, f * x, 1.43, 0.04, 0.436, 0.04, C.cream);
    for (const y of [0.18, 0.34]) {
      b.box(0.05, 0.065, 2.9, bone, { p: [f * 1.455, y, 0] });
      b.box(1.01, 0.065, 0.05, bone, { p: [f * 0.94, y, 1.43] });
    }
    post(b, f * 0.442, 1.43, 0.03, 1.12, 0.046, C.log);
    globe(b, f * 0.442, 1.12, 1.43, 0.067, C.yellow);
  }
  bunting(b, [-0.443, 1.08, 1.43], [0.443, 1.08, 1.43], 6, [C.red, C.yellow, C.blue], 0.073);
  goat(b, -0.87, 0.48, -0.55, C.cream, 1.15);
  goat(b, 0.93, 0.24, -2.18, '#B67641', 1.08);
  goat(b, 0.13, 0.78, 2.87, '#FFFEF5', 0.79);
  for (const x of [-1.183, 1.046]) {
    b.box(0.423, 0.256, 0.32, C.straw, { p: [x, 0.18, 1.087] });
    for (const f of [-1, 1]) b.box(0.029, 0.262, 0.33, C.log, { p: [x + f * 0.12, 0.18, 1.087] });
  }
};

const waterfall: Build = ({ b }) => {
  const stone = ['#898785', '#68706C', '#8C8F7D', '#697773'];
  egg(b, [0, 0.047, 0], [1.48, 0.072, 0.982], '#6D9341', [0, 0, 0], 22);
  egg(b, [0, 0.127, 0.285], [1.217, 0.064, 0.682], '#46C6D2', [0, 0, 0], 24);
  for (let j = 0; j < 23; j++) {
    const a = j * TAU / 23, y = 0.103 + 0.054 * pick(j);
    egg(b, [1.321 * Math.cos(a), 0.145, 0.85 * Math.sin(a)], [0.223, y, 0.14], stone[j % 4], [0, -a, 0], 7, 4);
  }
  for (let i = 0; i < 7; i++) {
    const x = -1.036 + 0.345 * i, h = [1.23, 1.92, 1.76, 1.68, 1.81, 2.25, 1.45][i];
    b.add(lathe([[0.369, 0], [0.34, h * 0.56], [0.308, h - 0.11], [0.194, h], [0, h]], 8, { wob: 0.17, seed: i + 2 }), stone[i % 4], { p: [x, 0, -0.51] });
    if (i === 0 || i === 6) for (let j = 0; j < 4; j++) {
      const y = 0.32 + j * 0.23;
      egg(b, [x, y, 0.164 - j * 0.074], [0.3, 0.25, 0.363], stone[j], [0, 0, 0], 7, 4);
    }
  }
  b.box(1.11, 0.13, 0.67, stone[1], { p: [0, 1.682, -0.26] });
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.082, z = 0.41 + pick(i, 8) * 0.16;
    b.add(pipe([[x, 1.768, -0.374], [x, 1.765, -0.063], [x, 1.695, 0.072], [x, 1.49, 0.22], [x, 1.03, z - 0.102], [x, 0.15, z]], [0.072, 0.084, 0.089, 0.073, 0.082, 0.11], 6),
      [C.water, '#53C7EB', C.waterLight, '#77D6EB'][(i + 8) % 4]);
    globe(b, x, 0.223, z + 0.015, 0.12 + 0.066 * pick(i, 1), i % 2 ? C.waterLight : '#DBFBF8', 7);
  }
  for (const f of [-1, 1]) for (const [dx, y, z] of [[1.016, 1.04, 0.005], [1.28, 0.25, 0.341], [0.757, 0.78, -0.097], [0.9, 0.185, 0.667]]) {
    for (let j = 0; j < 8; j++) {
      const a = TAU * j / 8;
      egg(b, [f * dx + Math.sin(a) * 0.13, y + (j % 3) * 0.059, z + Math.cos(a) * 0.13], [0.076, 0.048, 0.237], [forest, C.lime, C.green][j % 3], [0.27, a, 0], 6, 4);
    }
    for (let i = 0; i < 3; i++) globe(b, f * dx + 0.073 * (i - 1), y + 0.125 + 0.08 * pick(i), z, 0.052, i % 2 ? C.yellow : C.orange);
  }
};
const beacon: Build = ({ b, g, s }) => {
  b.add(disc(0.95, 0.097, 16), C.stone);
  const r = (i: number) => 0.638 - i * 0.048;
  for (let i = 0; i < 6; i++) b.add(lathe([[r(i), 0], [r(i + 1), 0.376]], 16), i % 2 ? C.red : C.white, { p: [0, 0.094 + 0.375 * i, 0] });
  for (const y of [1.027, 1.775]) for (let i = 0; i < 4; i++) {
    const a = i * half, d = (2.35 - y) * 0.13 + 0.346;
    pane(b, 0.152, 0.23, { p: [Math.sin(a) * d, y, Math.cos(a) * d], r: [0, a, 0] }, C.steelDark);
  }
  door(b, 0.386, 0.691, { p: [0, 0.092, 0.592] }, C.blueDark, C.cream, { arch: true });
  b.add(disc(0.611, 0.07, 20), coal, { p: [0, 2.332, 0] });
  for (let i = 0; i < 12; i++) post(b, Math.sin(i * TAU / 12) * 0.56, Math.cos(i * TAU / 12) * 0.56, 2.38, 2.68, 0.017, coal);
  b.add(ring(0.59, 0.548, 0.043, 24), coal, { p: [0, 2.678, 0] });
  b.add(disc(0.315, 0.42, 12), '#FFF5BF', { p: [0, 2.4, 0] });
  g.add(disc(0.312, 0.37, 12), '#FFF5A0', { p: [0, 2.42, 0] });
  s.add(rod([0, 2.611, 0], [0, 2.611, 0.41], 0.152, 12), C.gold);
  globe(s, 0, 2.611, 0.403, 0.126, C.white);
  b.add(lathe([[0.428, 0], [0.38, 0.074], [0.091, 0.252], [0, 0.27]], 14), C.red, { p: [0, 2.817, 0] });
  post(b, 0, 0, 3.038, 3.248, 0.033, coal);
};

const lookout: Build = ({ b }) => {
  const y = DECK_Y;
  for (const x of [-0.84, 0.84]) for (const z of [-0.86, 0.446]) {
    log(b, [x, 0, z], [x, y + 0.37, z], 0.065);
    const dx = x > 0 ? -0.53 : 0.53;
    log(b, [x, 0.273, z], [x + dx, y, z], 0.045);
  }
  for (let i = 0; i < 14; i++) b.box(0.134, 0.075, 1.48, i % 2 ? C.log : C.logLight, { p: [-0.9 + i * 0.139, y - 0.043, -0.227] });
  for (const f of [-1, 1]) for (const h of [y + 0.155, y + 0.31]) {
    log(b, [-0.84, h, f * 0.655 - 0.206], [f === 1 ? 0.364 : 0.84, h, f * 0.655 - 0.206], 0.029);
    log(b, [0.84 * f, h, -0.86], [0.84 * f, h, 0.446], 0.03);
  }
  for (let j = 0; j < 10; j++) b.box(0.108, 0.03, 0.437, C.logLight, { p: [-0.51 + j * 0.119, y * (j + 1) / 10 - 0.023, 0.73] });
  for (const z of [0.51, 0.943]) log(b, [-0.595, 0.26, z], [0.675, y + 0.28, z], 0.023);
  log(b, [0, 0, -0.123], [0, 2.15, -0.123], 0.159);
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8, x = 0.681 * Math.cos(a), z = 0.59 * Math.sin(a) - 0.145, top = 1.951 + pick(i) * 0.21;
    log(b, [0, 1.38, -0.123], [x, top, z], 0.064);
    egg(b, [x, top, z], [0.542, 0.312, 0.56], ['#669E37', forest, '#77AC3F'][i % 3], [0, a, 0], 8, 5);
    egg(b, [x * 0.46, top + 0.22, z * 0.57], [0.477, 0.27, 0.563], i % 2 ? '#7FBA37' : '#8EC949', [0, a, 0], 7, 4);
  }
  egg(b, [0, 2.36, -0.143], [0.61, 0.31, 0.54], '#9ACC43');
  bunting(b, [-0.881, 1.18, 0.455], [0.374, 1.18, 0.455], 7, [C.orange, C.sky, C.yellow]);
};
const fossils: Build = q => {
  const { b } = q;
  plinth(b, 1.967, 1.952);
  b.box(1.682, 0.966, 1.56, C.sandstone, { p: [0, 0.5, -0.128] });
  roof(b, { w: 1.945, d: 1.88, z: -0.114, y: 0.949, h: 0.32, ridge: 1.08, tones: SHINGLE.green, courses: 3 });
  for (const f of [-1, 1]) {
    pane(b, 0.362, 0.431, { p: [0.555 * f, 0.529, 0.663] }, C.logDark);
    pane(b, 0.933, 0.39, { p: [0.85 * f, 0.549, -0.066], r: [0, half * f, 0] }, C.logDark);
    planter(b, 0.607 * f, 0.807, 0.435, 0.291, [C.red, C.orange, C.cream]);
  }
  door(b, 0.548, 0.73, { p: [0, 0.026, 0.653] }, forest);
  awning(b, 1.79, 0.521, 0.866, 1.019, 0.165, 10, 4, [C.orange, C.cream], { z: 0.691 });
  // A bone-white tyrannosaur skull on the ridge, with a hinged jaw and conical teeth.
  const skull = new Kit();
  egg(skull, [-0.19, 0.444, 0], [0.355, 0.254, 0.256], bone);
  egg(skull, [0.216, 0.335, 0], [0.458, 0.156, 0.214], bone, [0, 0, -0.099]);
  egg(skull, [0.04, 0.07, 0], [0.565, 0.069, 0.158], C.plaster, [0, 0, -0.073]);
  for (const f of [-1, 1]) {
    egg(skull, [-0.12, 0.452, 0.219 * f], [0.126, 0.138, 0.055], coal);
    globe(skull, 0.471, 0.348, f * 0.166, 0.046, coal);
    for (let i = 0; i < 6; i++) {
      const x = 0.029 + i * 0.092;
      skull.add(rod([x, 0.252, f * 0.117], [x + 0.012, 0.133 - 0.011 * i, f * 0.134], 0.044, 6, 0.004), C.white);
    }
  }
  whole(q, () => paste(b, skull, { p: [0, 1.253, 0.02], r: [0, -0.494, 0] }));
};
export const PARK = { wildlife_express: railway, petting_farm: petting, rock_falls: waterfall, lighthouse: beacon, tree_house: lookout, fossil_store: fossils };
