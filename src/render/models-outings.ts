// Attractions around the picnic green. All coordinates here are local to the building.
import { Kit } from './kit.ts';
import { disc, hoop, lathe, ring, rod, TAU } from './models-util.ts';
import { awning, C, corners, egg, globe, paste, planter, plinth, post, wedges, type Build } from './models-parts.ts';
import type { Spot } from './models-shows.ts';

const navy = '#22547A', jade = '#11776C', berry = '#C03242', honey = '#E9A73E';
const flights = [berry, C.teal, C.orange, C.blue, C.purple, C.green];
const orbit = 1.38;
const baskets = flights.map((color, i) => {
  const a = TAU * i / flights.length;
  return { x: orbit * Math.cos(a), z: orbit * Math.sin(a), y: i % 2 ? .68 : .22, a, color };
});
const balloons: Build = ({ b, g, s }) => {
  b.add(disc(1.96, .09, 48), navy, { top: C.sky });
  b.add(ring(1.96, 1.86, .13, 48), C.gold);
  b.add(ring(1.78, 1.73, .098, 48), C.white);
  for (let i = 0; i < 24; i++) {
    const a = TAU * i / 24;
    globe(g, 1.91 * Math.cos(a), .14, 1.91 * Math.sin(a), .038, C.cream);
  }
  b.cyl(.105, .22, 2.38, navy, { seg: 12 });
  for (let i = 0; i < 5; i++) b.cyl(.22 - i * .022, .228 - i * .022, .13, C.gold, { p: [0, .15 + i * .45, 0], seg: 12 });
  s.cyl(.25, .32, .21, C.gold, { p: [0, 2.25, 0], seg: 16 });
  wedges(s, lathe([[0, 2.43], [.55, 2.43], [.48, 2.56], [.18, 2.75], [0, 2.77]], 24), 12, [berry, C.cream]);
  globe(g, 0, 2.83, 0, .107, C.yellow);
  for (const { x, z, y, a, color } of baskets) {
    const k = new Kit();
    s.add(rod([0, 2.36, 0], [x, y + 1.05, z], .045, 7), navy);
    s.add(rod([0, 2.17, 0], [x, y + 1.05, z], .021), C.gold);
    // Woven basket and twin bench, with a clear opening for passengers.
    k.box(.63, .11, .48, honey, { p: [0, .055, 0] });
    k.box(.55, .07, .23, C.log, { p: [0, .145, .07] });
    for (const f of [-1, 1]) {
      k.box(.055, .21, .48, honey, { p: [.286 * f, .19, 0] });
      k.box(.62, .21, .045, honey, { p: [0, .19, .218 * f] });
      k.box(.64, .048, .064, color, { p: [0, .299, .218 * f] });
      for (const q of [-1, 1]) k.add(rod([.28 * f, .29, .203 * q], [.13 * f, .92, .09 * q], .015, 5), C.logDark);
    }
    k.cyl(.17, .15, .075, color, { p: [0, .887, 0] });
    wedges(k, lathe([[.15, .94], [.25, 1.07], [.43, 1.31], [.486, 1.54],
      [.43, 1.73], [.31, 1.87], [.14, 1.94], [0, 1.96]], 24, { rib: .05 }), 12, [color, C.cream]);
    k.cyl(.17, .18, .043, color, { p: [0, 1.929, 0] });
    paste(s, k, { p: [x, y, z], r: [0, -a, 0] });
  }
};
const passengers: Spot[] = baskets.flatMap(({ a, y }) => [-.126, .126].map(d => ({
  x: (orbit + d) * Math.cos(a) - .07 * Math.sin(a), z: (orbit + d) * Math.sin(a) + .07 * Math.cos(a),
  y: y + .18, heading: a - Math.PI / 2, sit: true,
})));

const buns: Build = ({ b, g }) => {
  plinth(b, .98, .96, .05, C.logDark);
  b.box(.86, .44, .72, jade, { p: [0, .26, -.03] });
  for (const y of [.13, .43]) b.box(.89, .045, .748, honey, { p: [0, y, -.03] });
  b.box(.99, .06, .89, C.logEnd, { p: [0, .5, 0] });
  corners(b, .77, .61, .52, 1.06, .035, berry);
  b.box(.75, .44, .065, jade, { p: [0, .75, -.29] });
  for (const x of [-.28, 0, .28]) {
    b.cyl(.123, .127, .08, honey, { p: [x, .53, .21], seg: 10 });
    for (const dx of [-.05, .05]) globe(b, x + dx, .62, .21, .049, C.cream);
  }
  awning(b, 1.09, 1.04, .96, 1.11, .17, 7, 7, [berry, C.cream]);
  for (const x of [-.397, .397]) {
    post(b, x, .41, .815, .982, .012, C.ink);
    egg(g, [x, .808, .41], [.067, .092, .067], '#FFB439');
  }
  // The rooftop steamer holds a panda-shaped bun.
  b.box(.76, .05, .71, jade, { p: [0, 1.11, 0] });
  b.cyl(.426, .412, .145, honey, { p: [0, 1.13, 0], seg: 18 });
  b.add(ring(.44, .389, .044, 18), C.logDark, { p: [0, 1.24, 0] });
  egg(b, [0, 1.454, 0], [.39, .298, .343], '#FFF5DF', [0, 0, 0], 16, 10);
  for (const f of [-1, 1]) {
    globe(b, .256 * f, 1.655, -.04, .115, C.dark, 10, 6);
    egg(b, [.151 * f, 1.498, .304], [.095, .117, .038], C.dark, [0, .36 * f, .44 * f]);
    globe(b, .137 * f, 1.536, .341, .026, C.white);
    egg(b, [.232 * f, 1.406, .266], [.051, .024, .016], C.pink, [0, .51 * f, 0]);
  }
  egg(b, [0, 1.446, .343], [.051, .034, .024], C.ink);
};

function paw(k: Kit, size: number, x: number, y: number, z: number, color: string, vertical = false) {
  const stamp = new Kit();
  egg(stamp, [0, -.28, 0], [.54, .38, .05], color);
  for (const f of [-1, 1]) {
    egg(stamp, [f * .242, .424, 0], [.182, .268, .05], color, [0, 0, -.21 * f]);
    egg(stamp, [f * .615, .137, 0], [.167, .23, .05], color, [0, 0, -.52 * f]);
  }
  paste(k, stamp, { p: [x, y, z], r: [vertical ? 0 : -Math.PI / 2, 0, 0], s: size });
}
const tracks: Build = ({ b, g, t }) => {
  plinth(b, 1.98, 1.98, .055, C.log, '#E3C797');
  for (const f of [-1, 1]) {
    post(b, f * .75, -.81, .05, 1.218, .071, C.logDark);
    globe(g, .75 * f, 1.252, -.81, .083, C.straw);
    planter(b, f * .785, .767, .36, .32, [C.yellow, C.red, C.cream], { y: .055 });
  }
  b.box(1.62, .703, .11, jade, { p: [0, .777, -.81] });
  b.box(1.76, .08, .158, honey, { p: [0, 1.117, -.81] });
  // A paw print under a large magnifying glass marks the activity from a distance.
  b.add(hoop(.333, .333, .058, 22, 7), navy, { p: [.08, 1.405, -.75] });
  b.add(rod([-.159, 1.17, -.75], [-.526, .816, -.75], .083), honey);
  t.add(disc(.327, .012, 20), C.shine, { p: [.08, 1.405, -.75], r: [Math.PI / 2, 0, 0] });
  paw(b, .293, .08, 1.405, -.725, C.logDark, true);
  corners(b, 1.18, .42, .05, .326, .048, C.logDark);
  b.box(1.43, .084, .57, jade, { p: [0, .322, 0] });
  for (const x of [-.484, 0, .484]) {
    b.box(.44, .036, .513, C.cream, { p: [x, .374, 0] });
    if (!x) paw(b, .218, x, .4, 0, C.logDark);
    else if (x > 0) for (const f of [-1, 1]) egg(b, [x + .075 * f, .398, 0], [.062, .017, .14], C.logDark, [0, -.18 * f, 0]);
    else for (const dx of [-.13, 0, .13]) b.add(rod([x, .4, .12], [x + dx, .4, dx ? -.085 : -.16], .02, 6), C.logDark);
  }
};
const trackers: Spot[] = [-.54, -.18, .18, .54].flatMap(x => [-1, 1].map(f => ({
  x, y: .055, z: f * .49, heading: -f * Math.PI / 2, sit: false,
})));

const glade: Build = ({ b, g, s }) => {
  plinth(b, 2.97, 1.97, .052, C.log, '#819C58');
  b.add(disc(.68, .061, 22), '#D8AE79', { top: '#D7C99F' });
  for (const f of [-1, 1]) {
    // Benches look inward over a clearing. Curved stalks carry glowing mushroom caps.
    for (const z of [-.399, .399]) b.box(.237, .175, .081, C.logDark, { p: [f * .855, .132, z] });
    b.box(.31, .061, 1.18, C.logLight, { p: [f * .855, .223, 0] });
    b.box(.067, .223, 1.19, C.log, { p: [f * .993, .33, 0] });
    for (const z of [-.71, .06, .74]) {
      const x = f * 1.213, y = z < 0 ? .96 : z > .5 ? .484 : .672;
      b.tube([[x, .047, z], [x + .046 * f, y * .61, z], [x, y, z]], [.088, .058, .08], C.plaster);
      egg(g, [x, y, z], [.223, .081, .22], '#FFE579');
      egg(b, [x, y + .074, z], [.267, .138, .257], z > .4 ? C.orange : C.red);
      for (let j = 0; j < 5; j++) {
        const a = TAU * j / 5;
        globe(b, x + .173 * Math.sin(a), y + .171, z + .166 * Math.cos(a), .032, C.cream);
      }
      for (const angle of [-.82, 0, .82]) egg(b, [x + .13 * Math.sin(angle), .164, z + .13 * Math.cos(angle)], [.061, .062, .22], angle ? C.greenDark : C.lime, [.51, angle, 0], 6, 4);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = TAU * i / 14, radius = .31 + .11 * (i % 4);
    const x = radius * Math.cos(a), y = .22 + .132 * (i % 6), z = radius * Math.sin(a);
    globe(s, x, y, z, .031, '#FFF966', 6, 4);
    for (const f of [-1, 1]) egg(s, [x + f * .025, y + .025, z], [.031, .009, .016], '#F8FFFF', [0, 0, .52 * f], 5, 3);
  }
};
const resting: Spot[] = [-.435, -.145, .145, .435].flatMap(z => [-1, 1].map(f => ({
  x: f * .85, y: .254, z, heading: f > 0 ? Math.PI : 0, sit: true,
})));

export const OUTINGS = { balloon_safari: balloons, panda_buns: buns, track_lab: tracks, firefly_glade: glade };
export const OUTING_SEATS = { balloon_safari: passengers, track_lab: trackers, firefly_glade: resting };
