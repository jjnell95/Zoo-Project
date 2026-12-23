// The midway. Local coordinates put the door along +z. The ride seats, wheel and cabins
// use the same measurements in the thumbnail, the construction preview and the live park.
import { Kit } from './kit.ts';
import { disc, hoop, lathe, pipe, ring, rod, TAU, type V2, type V3 } from './models-util.ts';
import { C, type Build, corners, egg, flagpole, globe, log, paste, planter, plinth, post, roof, SHINGLE, wedges } from './models-parts.ts';
import type { Spot } from './models-shows.ts';

const colors = [C.red, C.orange, C.yellow, C.teal, C.blue, C.purple];
const navy = '#18507D', ivory = '#FFF8DC';
function star(k: Kit, radius: number, p: V3, color: string, r: V3 = [0, 0, 0]) {
  const points = Array.from({ length: 10 }, (_, i): V2 => {
    const a = i * Math.PI / 5, d = radius * (i % 2 ? 0.49 : 1);
    return [Math.sin(a) * d, Math.cos(a) * d];
  });
  k.slab(points, radius * 0.3, color, { p, r });
}

export const WHEEL = { center: 2.15, radius: 1.57, cars: 10 };
export function hub(i: number, angle: number): V3 {
  const a = angle + TAU * i / WHEEL.cars;
  return [WHEEL.radius * Math.cos(a), WHEEL.center + WHEEL.radius * Math.sin(a), 0];
}
// The spokes turn around a horizontal axle. The ten hanging cabins stay level.
export function spokes(k: Kit) {
  const { center: y, radius: r, cars: n } = WHEEL;
  for (const f of [-1, 1]) {
    const z = 0.305 * f;
    for (const radius of [r, r - 0.14, 0.41]) k.add(hoop(radius, radius, 0.032, 36, 4), radius === r ? C.red : C.gold, { p: [0, y, z] });
    for (let i = 0; i < n; i++) {
      const [x, h] = hub(i, 0);
      k.add(rod([0, y, z], [x, h, z], 0.027, 5), ivory);
      k.add(rod([0, y, z], [(h - y) * 0.23, y - x * 0.23, z], 0.029), C.orange);
      const a = TAU * (i + 0.5) / n;
      k.add(rod([x, h, z], [(r - 0.14) * Math.cos(a), y + (r - 0.14) * Math.sin(a), z], 0.016), C.red);
      globe(k, x, h, z * 1.07, 0.063, C.yellow, 6, 3);
      if (f === 1) k.add(rod([x, h, -z], [x, h, z], 0.028, 5), navy);
    }
  }
}
export function gondola(i: number) {
  const k = new Kit(), color = colors[i % 5];
  k.box(0.54, 0.14, 0.4, color, { p: [0, -0.38, 0] });
  k.box(0.54, 0.04, 0.4, ivory, { p: [0, -0.31, 0] });
  k.box(0.56, 0.045, 0.47, color, { p: [0, 0.095, 0] });
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.18, 0.18]) post(k, x, z, -0.32, 0.1, 0.017, ivory);
    k.box(0.035, 0.14, 0.38, color, { p: [x, -0.23, 0] });
  }
  k.box(0.5, 0.18, 0.045, color, { p: [0, -0.23, -0.18] });
  k.add(rod([-0.25, -0.135, 0.18], [0.25, -0.135, 0.18], 0.019, 5), C.gold);
  return k;
}
const wheel: Build = ({ b, s }) => {
  const y = WHEEL.center;
  plinth(b, 3.96, 1.95, 0.08, C.slabDark, '#F9DEB1');
  for (const f of [-1, 1]) {
    const z = f * 0.69;
    for (const x of [-1.16, 1.16]) {
      b.box(0.4, 0.18, 0.35, navy, { p: [x, 0.17, z] });
      b.add(rod([x, 0.2, z], [0, y, f * 0.42], 0.091, 7, 0.065), C.blue);
      b.add(rod([x, 0.22, z + 0.08 * f], [0, y, f * 0.5], 0.027, 5), C.yellow);
    }
    b.add(rod([-0.94, 0.6, z * 0.92], [0.94, 0.6, z * 0.92], 0.04), navy);
    b.add(rod([0, y, 0], [0, y, f * 0.56], 0.246, 20), C.red);
    star(b, 0.22, [0, y, f * 0.57], C.yellow);
    flagpole(b, f * 1.78, 0.8, 0.08, 1.25, [C.red, C.yellow], 0.35, f > 0 ? Math.PI : 0);
    planter(b, f * 1.42, 0.77, 0.78, 0.31, [C.orange, C.white, C.red]);
  }
  spokes(s);
  for (let i = 0; i < WHEEL.cars; i++) paste(s, gondola(i), { p: hub(i, 0) });
};
const wheelSeats: Spot[] = Array.from({ length: WHEEL.cars * 2 }, (_, i) => {
  const [x, y] = hub(i >> 1, 0);
  return { x: x + (i % 2 ? 0.12 : -0.12), y: y - 0.29, z: 0, heading: Math.PI / 2, sit: true };
});

const orbit = 1.02;
const turtles: Build = ({ b, s }) => {
  b.add(disc(1.46, 0.09, 36), C.blueDark, { top: C.water });
  b.add(ring(1.47, 1.39, 0.13, 36), C.yellow);
  wedges(s, disc(1.35, 0.045, 36), 36, [C.sky, C.waterLight]);
  s.cyl(0.09, 0.23, 1.19, C.teal);
  s.add(lathe([[0, 1.01], [0.53, 1.04], [0.46, 1.19], [0.07, 1.32]], 18), C.gold);
  star(s, 0.27, [0, 1.39, 0], C.red);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, k = new Kit();
    k.cyl(0.34, 0.23, 0.17, C.green, { seg: 12 });
    k.add(ring(0.346, 0.28, 0.19, 12), colors[i], { p: [0, 0.15, 0] });
    k.add(ring(0.35, 0.28, 0.039, 12), C.yellow, { p: [0, 0.33, 0] });
    egg(k, [0.38, 0.29, 0], [0.145, 0.16, 0.15], C.lime);
    for (const f of [-1, 1]) {
      egg(k, [0.43, 0.33, f * 0.13], 0.032, navy);
      egg(k, [0, 0.105, f * 0.3], [0.16, 0.03, 0.094], C.lime);
    }
    paste(s, k, { p: [Math.cos(a) * orbit, 0.09, Math.sin(a) * orbit], r: [0, Math.PI / 2 - a, 0] });
  }
};
const turtleSeats: Spot[] = Array.from({ length: 12 }, (_, i) => {
  const a = (i >> 1) * TAU / 6, r = orbit + (i % 2 ? -0.12 : 0.12);
  return { x: Math.cos(a) * r, y: 0.26, z: Math.sin(a) * r, heading: a - Math.PI / 2, sit: true };
});

const playground: Build = ({ b }) => {
  plinth(b, 2.98, 1.98, 0.045, C.log, '#F2C787');
  for (const x of [-0.88, 0.88]) {
    corners(b, 0.64, 0.62, 0.04, 1.17, 0.038, C.log, x, -0.34);
    b.box(0.78, 0.09, 0.76, C.logLight, { p: [x, 0.71, -0.34] });
    roof(b, { x, z: -0.34, w: 0.99, d: 0.96, y: 1.16, h: 0.36, courses: 2, tones: x < 0 ? SHINGLE.red : SHINGLE.blue });
    flagpole(b, x, -0.34, 1.4, 1.75, [C.yellow], 0.24);
    for (const f of [-1, 1]) log(b, [x + f * 0.32, 0.95, -0.65], [x + f * 0.32, 0.95, -0.03], 0.024);
  }
  for (let i = -4; i <= 4; i++) b.box(0.11, 0.04, 0.4, C.logLight, { p: [i * 0.12, 0.6 + 0.006 * i * i, -0.35] });
  for (const z of [-0.55, -0.15]) {
    b.add(pipe([[-0.56, 1, z], [0, 0.86, z], [0.56, 1, z]], [0.02, 0.02, 0.02]), C.cream);
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) post(b, x, z, 0.61, 0.87 + Math.abs(x) * 0.23, 0.012, C.cream);
  }
  for (const x of [-1.07, -0.69]) b.add(rod([x, 0.045, 0.48], [x, 0.92, -0.03], 0.03), C.green);
  for (let i = 0; i < 5; i++) b.add(rod([-1.07, 0.12 + i * 0.137, 0.44 - i * 0.08], [-0.69, 0.12 + i * 0.137, 0.44 - i * 0.08], 0.029), C.gold);
  const ramp = (x: number): V3[] => [[x, 0.76, -0.08], [x, 0.71, 0.11], [x, 0.21, 0.63], [x, 0.15, 0.84]];
  for (const x of [0.67, 1.09]) b.add(pipe(ramp(x), [0.045, 0.045, 0.045, 0.045], 6), C.orange);
  const l = ramp(0.67), r = ramp(1.09);
  b.sheet([0, 1, 2].flatMap(i => [[l[i], l[i + 1], r[i + 1], r[i]], [r[i], r[i + 1], l[i + 1], l[i]]]), C.yellow);
};
const splash: Build = ({ b, s }) => {
  b.add(disc(1.47, 0.044, 32), C.sky, { top: '#52CAE1' });
  for (let i = 0; i < 3; i++) b.add(ring(1.45 - i * 0.32, 1.4 - i * 0.32, 0.052, 32), [C.blue, C.yellow, C.white][i]);
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * 0.63, path = Array.from({ length: 17 }, (_, j): V3 => [0.88 * Math.cos(Math.PI * j / 16), 1.06 * Math.sin(Math.PI * j / 16), z]);
    b.add(pipe(path, path.map(() => 0.043), 7), [C.red, C.gold, C.green][i]);
    for (let x = -0.6; x <= 0.6; x += 0.2) b.add(rod([x, 0.96 - 0.65 * x * x, z], [x, 0.045, z], 0.01), C.waterLight);
  }
  for (const x of [-1.16, 1.16]) {
    post(b, x, 0, 0.05, 1.16, 0.055, C.yellow);
    b.add(lathe([[0, 0], [0.3, 0.02], [0.27, 0.14], [0, 0.26]], 12), C.red, { p: [x, 1.15, 0] });
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      b.add(rod([x + Math.cos(a) * 0.28, 1.16, Math.sin(a) * 0.28], [x + Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32], 0.013), '#B8F9FA');
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14;
    globe(s, Math.cos(a) * 1.29, 0.1 + 0.15 * (i % 3), Math.sin(a) * 1.29, 0.041, ivory);
  }
};
export const MIDWAY = { ferris_wheel: wheel, turtle_twirl: turtles, splash_pad: splash, playground };
export const MIDWAY_SEATS = { ferris_wheel: wheelSeats, turtle_twirl: turtleSeats };
