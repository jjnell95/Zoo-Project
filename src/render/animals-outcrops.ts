// Animals of the bare rock and the open beach. The booby is drawn in metres, bill to tail tip. Its body and folded wings lie along a slope, so both are
// measured from the shoulder in the bird's own frame: u toward the breast, v toward the back.
import type { OUTCROP_ANIMALS } from '../content/ids.ts';
import { BIRD } from './animals-birds.ts';
import { afloat, wing } from './animals-marine.ts';
import { elephantSealBody } from './animals-seals.ts';
import { pelt } from './animals-pelt.ts';
import { treadAt } from './animals-tread.ts';
import type { Joints, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Paint, type Ring, type Shape, type V2, type V3 } from './animals-rig.ts';
import { BABOON_FEMALE, SEAL_COW } from '../core/bodies.ts';
import { BABY } from '../core/grooming.ts';
import { hash2 } from '../core/rng.ts';
import { tone } from './animals-landlife.ts';
import { hand } from './animals-primate.ts';
import { clamp } from '../core/grid.ts';

const TAU = 2 * Math.PI;

/* ------------------------------------------------------------------ blue-footed booby */
const LEAN = .44, SX = .1, SY = .345, CO = Math.cos(LEAN), SI = Math.sin(LEAN);
const lean = (u: number, v: number): V2 => [SX + u * CO - v * SI, SY + u * SI + v * CO];
/** Long narrow wings. Shut, they lie along the sloping back. k opens them, `up` swings them above the shoulder with the tips in the air and `sweep` lays them back. */
function spread(j: Joints, k: number, up: number, sweep: number, beat: number): void {
  for (const n of j.rig.wings) {
    const q = j.rig.parts[n].side, h = j.at(q > 0 ? 'handR' : 'handL');
    j.rz[n] = LEAN * (1 - k); j.ry[n] = q * sweep * k; j.rx[n] = -q * ((1.42 + up) * k + beat); j.sy[n] = 1 + 1.15 * k;
    j.rz[h] = 1.24 * k; j.rx[h] = q * ((.16 - .62 * up) * k + beat * .55); j.sy[h] = .42 + .58 * k;
  }
}
/** Fine dark marks that follow the plumage down the neck, on both flanks and over the crown. `line` runs along the middle of the part. */
function streaks(s: Shape, n: number, line: (t: number) => V2, r: number, long: number, crown = false): void {
  s.grain = 1e-7;
  for (let i = 0; i < n; i++) {
    const [x, y] = line((i * .618 + .07) % 1), f = 2 * ((i * .37 + .11) % 1) - 1, dx = crown ? -long : -.35 * long, dy = crown ? -.3 * long : -long, u = crown ? x : x + f * r, v = crown ? y + f * r : y;
    s.stamp(stripe([[u - dx, v - dy], [u, v], [u + dx, v + dy]], [.001, .0074, .001]), '#7D5C45', { eps: .0012, min: .1 });
    if (crown) s.stamp(stripe([[u + long, f * r * .8], [u, f * r * .85], [u - long, f * r * .8]], [.001, .0074, .001]), '#7D5C45', { from: 'top', eps: .0012, min: .3 });
  }
}
const booby: RigSpec = {
  joinedNeck: true, size: .225, len: .8, young: .36, female: 1.07, wingspan: 1.5,
  plan: {
    ...BIRD, display: 'tread', walk: 'waddle', run: 'waddle', stride: 1.05, lift: 1.5, bob: .05, neckW: [.55, .45], neckMax: 2.6, headDown: -.7,
    sleep: ['tuck'], oneLeg: .12, shy: .3, look: 1.2, waterline: .4, swimPitch: -LEAN, airing: true, tailUp: 1, runNeck: -.05,
    pose: (j, c) => {
      const p = c.p, t = c.t, s = c.seed * 9, [n1, n2] = j.rig.neck, head = j.rig.head, wet = p.limp * (c.act === 'swim' ? 1 : 0), d = p.fan, step = treadAt(c);
      const air = c.act === 'rear' ? p.wing / .9 : 0, sky = step.sky * d, hurry = .5 * c.run * c.mv;
      let k = Math.max(air, hurry, .3 * p.wing * (1 - air) * (1 - d)), up = 0, sweep = 0, beat = k * (.05 * Math.sin(t * 1.3 + s) + (hurry ? .4 * Math.sin(t * 14) : 0));
      if (d > .001) {
        // It rocks over the foot it stands on. Then everything points up: bill, tail, and the tips of the half open wings.
        const lift = step.lift * d;
        j.rx[0] += step.side * .15 * lift; j.oz[0] -= step.side * .014 * lift; j.rz[head] -= .3 * lift;
        j.rz[n1] += .2 * sky; j.rz[n2] += .3 * sky; j.rz[head] += .94 * sky; j.rz[0] += .06 * sky; j.oy[0] += .012 * sky;
        j.rz[j.rig.tail[0]] -= .42 * sky;
        k = Math.max(k, .56 * sky); up = 1.5 * sky; sweep = -.35 * sky;
      }
      if (wet > .01) {
        // Up on quick beats, over on one wing tip, and down like a dart with the wings shut.
        const lift = (c.peer ?? 0) * wet, q = c.beat ?? -1, w = q < 0 ? 0 : (q + .27) % 1, drop = q < 0 ? 0 : clamp((w - .25) * 14, 0, 1) * clamp((.47 - w) * 14, 0, 1), rise = clamp((c.dive ?? 0) - drop, 0, 1) * wet;
        j.oy[0] += lift * 1.3 + .006 * Math.sin(t * 1.5 + s) * (1 - lift);
        j.rz[0] += .28 * lift * (1 - drop) - 1.24 * drop * wet + .5 * rise;
        // The neck reaches out ahead in the air, and bill, neck and body make one line on the way down.
        const out = Math.max(.62 * lift, drop * wet); j.rz[n1] -= .62 * out; j.rz[n2] -= .5 * out; j.rz[head] += 1.55 * out;
        const open = clamp(lift * 1.7, 0, 1) * (1 - drop); k = Math.max(k * (1 - lift), open, .3 * drop * lift); beat = open * .5 * Math.sin(t * 15 + s) + .05 * k; sweep = -1.1 * drop;
        const gulp = q < 0 ? 0 : clamp((q - .4) * 12, 0, 1) * clamp((.56 - q) * 12, 0, 1) * wet; j.rz[head] += .8 * gulp; j.rz[n2] += .2 * gulp;
      }
      spread(j, k, up, sweep, beat);
      if (j.rig.jaw >= 0) j.rz[j.rig.jaw] -= .1 * sky;
    },
    stroke: (j, c) => {
      const step = treadAt(c), d = c.p.fan * step.lift;
      for (const l of j.rig.legs) {
        // Tip the web up and turn it out, so that whoever stands opposite sees the whole of it.
        if (d > .001 && l.side === step.side && l.foot >= 0) { j.rz[l.foot] += .95 * d; j.rx[l.upper] -= l.side * .3 * d; }
        const lift = c.act === 'swim' ? Math.max(c.peer ?? 0, c.dive ?? 0) * c.p.limp : 0;
        if (lift > .001) { j.rz[l.upper] += (-.9 - j.rz[l.upper]) * lift; j.rz[l.lower] += (-.7 - j.rz[l.lower]) * lift; if (l.foot >= 0) j.rz[l.foot] += (-1 - j.rz[l.foot]) * lift; }
      }
    },
  },
  sitter: c => { c.p.nyaw = .12; c.p.hyaw = .16; },
  build(b) {
    const chick = b.v.young, tag = chick ? 'chick' : '', down = '#F7F4EC', tint = '#DDD9D1';
    const back = chick ? tint : '#6B5142', wing = chick ? down : '#5A4337', dark = chick ? tint : '#33272A', edge = chick ? '#FFFFFF' : '#8B7060', belly = chick ? down : '#FBF8F0';
    const throat = chick ? down : '#E9DAC3', bill = chick ? '#6A6E76' : '#7E93A0', mask = chick ? '#767C86' : '#5B707E';
    const foot = chick ? '#A9C0C8' : '#23A6E0', web = chick ? '#BCCFD4' : '#4CC3EE', vein = chick ? '#95AEB8' : '#157FBE';
    const ring = (u: number, v: number, r: number, w: number): [number, number, number, number] => [...lean(u, v), r, w];
    const P = (u: number, v: number, z: number): V3 => [...lean(u, v), z];
    b.part('torso', null, [...lean(-.12, -.04), 0], s => {
      s.limb([ring(-.35, -.03, .02, .026), ring(-.27, -.036, .053, .058), ring(-.16, -.05, .085, .086), ring(-.05, -.046, .098, .096), ring(.04, -.02, .088, .085), ring(.09, .01, .062, .06)], shade(back, belly, belly, 58, 118), { seg: 11 });
      if (chick) pelt(s, { n: 64, long: .034, wide: .03, flow: () => [-1, -.5, .05], tint: .06 });
      // A white patch between the shoulders and another above the tail.
      else { s.stamp(blot(lean(-.02, 0)[0], 0, .034, 9, .16, .8, 1.1), '#F2EADC', { from: 'top', min: .2 }); s.stamp(blot(lean(-.29, 0)[0], 0, .026, 8, .1, 1.1, 1), '#EFE6D8', { from: 'top', min: .2 }); }
    }, { tag });
    b.part('tail', 'torso', P(-.3, -.03, 0), s => {
      if (chick) { s.limb([ring(-.29, -.03, .036, .04), ring(-.36, -.034, .008, .01)], down, { seg: 6 }); return; }
      for (let i = -3; i <= 3; i++) { const a = Math.abs(i); s.lock(P(-.27, -.012 - .005 * a, .013 * i), P(-.585 + .035 * a, -.022 - .004 * a, .017 * i), .04, [-SI, CO, .14 * i], dark, a < 2 ? '#A08B78' : dark, true); }
    }, { tag });
    // Drawn level and leaned back into place by the pose, so that a wing can be thinned along its own chord when it shuts.
    b.pair('wing', 'torso', [SX, SY, .068], s => {
      const at = (u: number, v: number, z: number): V3 => [SX + u, SY + v, z];
      s.limb([[SX - .2, SY - .045, .026, .008], [SX - .1, SY - .032, .046, .017], [SX - .01, SY - .022, .054, .023], [SX + .045, SY - .018, .042, .02], [SX + .075, SY - .022, .02, .01]], shade(back, wing, wing), { seg: 8, z: [.084, .098, .105, .098, .084] });
      const n = s.fine ? 7 : 5;
      for (let i = 0; i < n; i++) { const u = i / (n - 1); s.lock(at(-.05 - .09 * u, -.085 + .072 * u, .106), at(-.27 - .035 * Math.sin(u * 3), -.112 + .085 * u, .09), .042, [-.1, -.05, 1], dark, dark, true); }
      for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const u = i / (n - 1), x = .055 - .062 * r; s.lock(at(x - .01 * u, -.078 + .078 * u, .122 - .012 * u), at(x - .115 - .018 * r, -.1 + .084 * u, .111 - .006 * r - .012 * u), .042, [-.12, -.05 + .3 * u, 1], wing, r === 2 ? dark : edge, true); }
    }, { chiral: true, tag });
    if (chick) b.pair('hand', 'wing', [SX + .03, SY - .09, .108], s => s.limb([[SX + .035, SY - .085, .016, .009], [SX - .06, SY - .092, .018, .009], [SX - .13, SY - .1, .006, .004]], down, { z: .11, seg: 6 }), { chiral: true, tag });
    else b.pair('hand', 'wing', [SX + .04, SY - .088, .108], s => {
      const n = s.fine ? 11 : 6, x = SX + .03, y = SY - .085;
      for (let i = 0; i < n; i++) { const u = i / (n - 1), l = .52 - .25 * u ** 1.4; s.lock([x - .045 * u, y - .004 * u, .107 - .0015 * i], [x - .045 * u - l * Math.cos(.52 * u), y - l * Math.sin(.52 * u) * .92, .101 - .0015 * i], .042, [0, -.06, 1], dark, dark, true); }
      for (let i = 0; i < 6; i++) { const u = i / 5; s.lock([x + .015 - .045 * u, y, .112], [x - .14 + .015 * u, y - .1 * u, .108], .04, [0, 0, 1], wing, dark, true); }
      s.limb([[x + .025, y, .012, .007], [x - .06, y + .004, .011, .007], [x - .15, y + .003, .004, .003]], wing, { z: .11, seg: 6 });
    }, { chiral: true, tag });
    b.part('neck', 'torso', [.108, .352, 0], s => {
      s.limb([[.082, .322, .074, .07], [.118, .366, .061, .057], [.14, .41, .05, .046], [.15, .452, .044, .041]], shade(throat, throat, belly, 60, 128), { seg: 9, bends: 2, caps: 'none' });
      if (!chick) streaks(s, 12, i => [.082 + .062 * i + .024 * (.5 - i), .35 + .1 * i], .05, .017);
    }, { tag });
    b.part('neck2', 'neck', [.149, .445, 0], s => {
      s.limb([[.148, .436, .0445, .0415], [.15, .476, .0415, .039], [.151, .512, .042, .039]], shade(throat, throat, chick ? down : '#F3E9D8', 60, 128), { seg: 9, bends: 2, caps: 'none' });
      if (!chick) streaks(s, 11, i => [.148, .447 + .062 * i], .036, .014);
    }, { tag });
    b.part('head', 'neck2', [.152, .507, 0], s => {
      s.limb([[.102, .515, .024, .026], [.134, .534, .043, .038], [.172, .537, .042, .036], [.205, .527, .031, .026], [.224, .519, .022, .019]], shade(chick ? down : '#D9C4A6', throat, chick ? down : '#F3E9D8', 66, 132), { seg: 10 });
      if (!chick) streaks(s, 13, i => [.112 + .066 * i, .53 + .012 * Math.sin(3 * i)], .035, .0165, true);
      s.stamp([[.196, .55], [.222, .541], [.236, .521], [.226, .504], [.203, .508], [.192, .528]], mask, { eps: .002 });
      s.gaze(.193, .54, .0088, '#14100E', { iris: chick ? '#6C6A63' : '#F2D560', lid: mask });
      s.limb([[.208, .523, .027, .022], [.25, .518, .0215, .0165], [.305, .506, .015, .0105], [.355, .493, .008, .006], [.376, .484, .002, .002]], shade(chick ? bill : '#93A7B2', bill, bill), { seg: 8 });
      s.stamp(stripe([[.226, .511], [.29, .5], [.36, .4865]], [.0015, .0028, .001]), '#3D4A54', { eps: .0015 });
    }, { tag });
    b.part('jaw', 'head', [.208, .512, 0], s => s.limb([[.2, .507, .013, .019], [.25, .502, .012, .0145], [.31, .493, .007, .008], [.364, .484, .002, .002]], chick ? '#5E626A' : '#6C808D', { seg: 6 }), { tag });
    b.leg('hind', { hip: [.005, .205, .05], knee: [-.03, .1, .052], ankle: [-.008, .022, .052], sole: [0, 0, .052], bend: 1, tag,
      upper: s => s.limb([[.008, .222, .052, .044], [-.004, .17, .043, .036], [-.02, .13, .024, .021], [-.03, .098, .0145, .013]], bands(belly, belly, foot), { z: .052, seg: 8, caps: 'none' }),
      lower: s => s.limb([[-.0305, .108, .014, .013], [-.024, .066, .0115, .011], [-.008, .018, .0125, .012]], foot, { z: .052, seg: 6 }),
      foot: s => {
        // All four toes share one web, much bigger than the bird seems to need.
        s.foil([[[.098, .004, -.012], [-.022, .009, .043], .0028], [[.129, .004, .032], [-.026, .012, .048], .0045], [[.125, .004, .076], [-.026, .012, .056], .0045], [[.082, .004, .112], [-.022, .009, .063], .0028]], [0, 1, 0], web, foot);
        for (const [x, z] of [[.1, -.012], [.133, .032], [.128, .076], [.084, .112]]) { s.jointed([[-.012, .015, .052], [x * .55, .0105, .052 + (z - .052) * .6], [x, .006, z]], [.0095, .0072, .0036], vein, 5); if (s.fine) s.stud([x, .006, z], [1, -.2, (z - .052) * 6], .0032, .012, '#3B4650', { sides: 4 }); }
        s.jointed([[-.012, .014, .054], [-.04, .005, .066]], [.007, .003], vein, 4);
      } });
    b.muzzle = [.374, .484];
  },
};

/* ------------------------------------------------------------------ southern elephant seal */
const elephant_seal: RigSpec = {
  continuous: true, size: .93, len: 2.18, young: .3, female: SEAL_COW,
  plan: afloat({ haul: 'elephant', amp: .25, idle: .2, stride: .93, limber: .92, ride: -.074, leap: .034 }, {
    look: .9, gape: .62,
    pose(j, c) {
      const u = Math.sin(c.phase * TAU), stroke = .2 + .8 * c.mv, push = .19 * Math.sin(c.phase * TAU + 1.3) * stroke;
      wing(j, 'fin', -.36 - .1 * u * stroke, -.34 + .27 * u * stroke, .16 * u * stroke);
      wing(j, 'foot', .04 * u, .14 + push, .06, -.04 * u, .14 - push);
      const nose = j.at('nose');
      if (nose < 0) return;
      // Slack it droops over the lip and swings as he heaves along. Blown up it stands off the face and throbs with the voice.
      const full = c.p.trunk, beat = full * c.p.jaw * Math.sin(c.t * 23);
      j.sx[nose] = .94 + .2 * full + .035 * beat; j.sy[nose] = .95 + .27 * full + .05 * beat; j.sz[nose] = .95 + .26 * full + .05 * beat;
      j.rz[nose] = -.05 - .1 * full + .035 * Math.sin(c.t * 1.1 + c.seed * 9) * (1 - full) + .05 * u * c.mv;
      j.ry[nose] = .05 * Math.sin(c.t * .8 + c.seed * 7) * (1 - full);
    },
  }),
  sitter: c => { c.dry = 1; if (c.male && c.grown > .6) { c.p.rear = .47; c.p.trunk = .6; } },
  build: elephantSealBody,
};

/* ------------------------------------------------------------------ hamadryas baboon */
const DUN = '#8A7051', DUN_D = '#6B543B', DUN_L = '#A98E69', SILVER = '#C9C5BB', SILVER_D = '#9C968B', SILVER_L = '#EFEDE5', ASHEN = '#8B857B', FLESH = '#DB9484', FLESH_D = '#B4685D', FLESH_L = '#EDB9A8', SOLE = '#4B3F3A';
const hamadryas: RigSpec = {
  size: .3, len: 1.11, young: BABY, female: BABOON_FEMALE,
  plan: { walk: 'lateral', run: 'gallop', eat: 'hold', hand: [.345, .23, .03], sit: 'squat', rear: .7, tuck: .2, sleep: ['huddle', 'huddle', 'side'], headDown: -.4, stoop: [.1, .1], walkNeck: -.04, runNeck: .05, neckMax: 1.5, tail: 'sway', tailRest: .1, tailRun: .3, tailUp: .4, heave: .035, shy: .4, look: 1.2, gape: .75, stride: 1.05 },
  build(b) {
    const kid = b.v.young, lord = b.v.male && !kid, tag = kid ? 'kid' : lord ? 'lord' : '';
    const A = kid ? '#3B3230' : lord ? ASHEN : DUN, D = kid ? '#2A2322' : lord ? '#746E65' : DUN_D, L = kid ? '#544642' : lord ? '#A59E93' : DUN_L;
    const R = kid ? '#EBAE9F' : lord ? FLESH : '#B07F70', RD = kid ? '#CC8778' : lord ? FLESH_D : '#85584D', RL = kid ? '#F6CDBF' : lord ? FLESH_L : '#C99C8B', fur = shade(D, A, L, 42, 124);
    // The muzzle grows long with age. A baby has a short pink face and ears that stick out.
    const X = (x: number) => kid && x > .385 ? .385 + (x - .385) * .55 : x;
    b.part('torso', null, [-.02, .46, 0], s => {
      s.hull([[-.3, .455, .375, .055], [-.27, .515, .315, .098], [-.16, .545, .29, .118], [-.02, .57, .285, .124], [.12, .6, .3, .13], [.205, .595, .345, .105], [.25, .55, .41, .06]], fur, { maxBends: 1, seg: 9, soft: 18 });
      // Bare pink skin round the seat, with the hard pads it sleeps on.
      s.stamp([[-.33, .47], [-.275, .47], [-.232, .41], [-.24, .335], [-.33, .3]], R, { min: .02, eps: .003 }).stamp([[-.33, .43], [-.285, .42], [-.272, .385], [-.285, .345], [-.33, .34]], RD, { min: .02, eps: .005 });
      if (lord) {
        // The cape: a mantle over the shoulders that hangs to the elbows and stops short at the waist.
        s.hull([[-.165, .565, .43, .1], [-.12, .605, .375, .152], [.0, .65, .335, .178], [.12, .675, .335, .182], [.2, .665, .37, .155], [.245, .62, .43, .09]], shade(SILVER, SILVER, '#B6B1A6', 60, 112), { maxBends: 1, seg: 10, soft: 20 });
        pelt(s, { n: 58, close: 150, far: 14, both: true, last: true, long: (x, y) => y < .5 ? .15 : .115, wide: .034, lift: .13, hang: .22, tint: .2, color: SILVER, keep: (x, y) => y > .37, flow: (x, y) => [-.75, y > .6 ? -.4 : -1.2, 0] });
      } else pelt(s, { n: kid ? 24 : 50, far: 8, both: true, long: kid ? .04 : .07, wide: .03, lift: .12, hang: .1, tint: .3, color: A, keep: (x, y) => x < .2 && !(x < -.22 && y < .47), flow: (x, y) => [-1, y > .5 ? -.35 : -1, 0] });
    }, { tag });
    b.part('neck', 'torso', [.19, .52, 0], s => {
      s.limb([[.1, .485, .09, .09], [.18, .53, .115, .112], [.265, .6, .1, .1], [.31, .645, .078, .078]], lord ? shade(SILVER, SILVER, SILVER_L, 60, 110) : fur, { maxBends: 1, seg: 9, soft: 16 });
      pelt(s, { n: lord ? 24 : 14, far: 6, both: true, long: lord ? .12 : .055, wide: lord ? .036 : .028, lift: .14, hang: .16, tint: .25, color: lord ? SILVER : A, keep: x => x > .14, flow: () => [-.7, -1, 0] });
    }, { tag });
    b.part('head', 'neck', [.3, .655, 0], s => {
      s.grain = 1e-6;
      // A small low skull behind a straight brow, and a long square muzzle like a dog's.
      const skin: Paint = (a, i) => a < 48 ? RL : a > 118 ? RD : R;
      if (!lord) s.hull([[.215, .72, .6, .05], [.25, .762, .575, .078], [.31, .775, .57, .086], [.352, .762, .58, .074]], fur, { maxBends: 1, seg: 9, soft: 16 });
      const face = [[.335, .748, .605, .07], [.366, .738, .6, .066], [.385, .713, .594, .056], [.42, .69, .586, .049], [.47, .662, .574, .044], [.52, .636, .562, .0395], [.55, .62, .556, .034], [.567, .603, .561, .022]] as const;
      s.hull(face.map(([x, u, d, w]) => [X(x), u, d, w] as [number, number, number, number]), skin, { maxBends: 1, seg: 9, soft: 12 });
      // Two ridges run down beside the nose, and the nostrils stand out past the lip.
      for (const z of [1, -1]) s.limb([[X(.398), .681, .008, .009], [X(.46), .6525, .0135, .0135], [X(.528), .6215, .0105, .011]], tone(R, RL, .35), { maxBends: 1, seg: 6, z: .024 * z });
      s.hull([[X(.53), .626, .593, .024], [X(.568), .619, .592, .021], [X(.58), .61, .596, .013]], tone(R, RD, .75), { maxBends: 1, seg: 7 });
      for (const z of [1, -1]) s.stamp(blot(.0088 * z, .607, .0052, 8, .05, .85, 1.1), '#3B1F1C', { from: 'front', last: true, eps: .0015, min: .02 });
      // One straight bar of bone over both eyes, and the hair begins right above it.
      s.hull([[.33, .752, .7, .067], [.362, .75, .705, .064], [.382, .741, .715, .052], [.39, .732, .7195, .03]], (a, i) => a > 100 ? RD : tone(R, RD, .3), { maxBends: 1, seg: 9, soft: 14 });
      s.orb(.383, .7105, .0285, .0142, [.92, .02, .36], kid ? '#6B4630' : '#A9702F', '#4A2A25', .5);
      // The lids are paler than the face, and flash when it raises its brows.
      if (!lord) for (const z of [1, -1]) s.limb(kid ? [[.29, .69, .022, .007], [.27, .703, .037, .01], [.252, .698, .022, .006]] : [[.285, .688, .016, .006], [.272, .698, .025, .008], [.26, .694, .015, .005]], R, { seg: 6, z: (kid ? .102 : .09) * z });
      if (lord) {
        // Side whiskers brushed up and back into two great fans that hide the ears.
        s.hull([[.14, .71, .54, .07], [.185, .785, .505, .128], [.24, .838, .49, .17], [.29, .846, .497, .182], [.33, .825, .515, .163], [.356, .795, .545, .118], [.366, .765, .585, .08]], shade(SILVER, SILVER_L, SILVER, 34, 128), { maxBends: 1, seg: 11, soft: 20 });
        pelt(s, { n: 44, close: 96, far: 14, both: true, last: true, long: (x, y) => y > .79 ? .05 : .085, wide: .032, lift: .24, hang: .03, tint: .14, color: SILVER_L, keep: x => x < .325, flow: (x, y, z) => y > .78 ? [-1, .25, z * 2] : [-1, (y - .68) * 2, z * 3] });
        const m = s.detail > 1 ? 28 : s.fine ? 30 : 8; s.thin = !(s.detail > 1);
        for (let i = 0; i < m; i++) {
          const a = .14 + (i + .4 * hash2(i, 17)) / m * 2.6, side = Math.sin(a), up = Math.cos(a), long = .035 + .045 * side + .026 * hash2(i, 21);
          for (const z of [1, -1]) s.lock([.352, .682 + up * .088, side * .079 * z], [.315 - .02 * hash2(i, 23), .682 + up * (.088 + long * .7), side * (.079 + long) * z], .52 / m + .01, [1, up * .4, side * .4 * z], SILVER_L, '#F8F6F0');
        }
        s.thin = false;
      } else {
        const m = s.detail > 1 ? 16 : s.fine ? 11 : 5; s.thin = !(s.detail > 1);
        for (let i = 0; i < m; i++) {
          const a = .15 + (i + .4 * hash2(i, 17)) / m * 2.4, side = Math.sin(a), up = Math.cos(a), long = (kid ? .018 : .034) + .02 * side;
          for (const z of [1, -1]) s.lock([.348, .682 + up * .082, side * .072 * z], [.292, .682 + up * (.084 + long * .4) - .012 * side, side * (.076 + long * .8) * z], .3 / m + .012, [1, up * .4, side * .4 * z], A, L);
        }
        s.thin = false;
      }
    }, { tag });
    b.part('jaw', 'head', [.36, .602, 0], s => {
      s.hull([[.345, .612, .548, .05], [X(.41), .597, .54, .045], [X(.48), .58, .54, .036], [X(.53), .57, .546, .026], [X(.548), .562, .552, .013]], shade('#7E3B38', RD, tone(R, RL, .4), 46, 100), { maxBends: 1, seg: 8, soft: 12 });
      if (lord) for (const z of [1, -1]) s.jointed([[.52, .562, .021 * z], [.528, .606, .0235 * z]], [.0075, .0014], '#F3E8CF', 5);
      for (let i = 0; i < (lord ? 7 : 4); i++) { const z = (i / (lord ? 6 : 3) - .5) * 1.6; s.lock([.42 - .03 * Math.abs(z), .548, .035 * z], [.36, .5 + .01 * Math.abs(z), .062 * z], .032, [.4, -1, z], lord ? SILVER : L, lord ? SILVER_L : A); }
    }, { tag });
    const T: Ring[] = [[-.265, .485, .027], [-.33, .5, .0235], [-.395, .475, .02], [-.44, .415, .018], [-.47, .34, .0165], [-.49, .265, .018], [-.5, .225, .009]];
    b.part('tail', 'torso', [-.275, .488, 0], s => s.limb(T, A, { span: [0, 3], seg: 6, bends: 2, caps: 'none' }), { tag });
    b.part('tail2', 'tail', [-.44, .415, 0], s => {
      s.limb(T, A, { span: [3, 6], seg: 6, bends: 2, caps: 'end' });
      for (let i = 0; i < (s.fine ? 8 : 3); i++) { const a = i * 2.4; s.lock([-.484 + .01 * Math.cos(a), .285, .014 * Math.sin(a)], [-.512 + .016 * Math.cos(a), .195 + .012 * (i % 3), .02 * Math.sin(a)], .028, [Math.cos(a), 0, Math.sin(a)], lord ? SILVER_D : D, L); }
    }, { tag });
    const arm = lord ? shade(ASHEN, '#7D766C', ASHEN, 40, 130) : fur;
    b.leg('front', {
      hip: [.16, .455, .092], knee: [.128, .268, .1], ankle: [.166, .05, .094], sole: [.182, 0, .093], bend: 1, chiral: true, tag,
      upper: s => s.limb([[.155, .53, .05, .034], [.163, .455, .074, .05], [.146, .35, .055, .045], [.13, .275, .044, .038], [.128, .235, .025, .025]], arm, { maxBends: 1, seg: 7, z: [.058, .084, .096, .1, .1] }),
      lower: s => s.limb([[.126, .305, .025, .025], [.128, .268, .043, .037], [.142, .175, .038, .032], [.158, .08, .0255, .0235], [.166, .042, .0195, .02]], (_, i) => i > 2 ? tone(A, SOLE, .7) : i > 1 ? tone(A, SOLE, .3) : A, { maxBends: 1, seg: 7, z: [.1, .1, .098, .095, .094] }),
      foot: s => { s.limb([[.15, .042, .0195, .0195], [.17, .036, .024, .024], [.198, .024, .0175, .027], [.219, .0165, .0115, .0245]], SOLE, { maxBends: 1, seg: 7, z: .093 }); hand(s, { x: .208, z: .093, palm: .0265, reach: .056, skin: SOLE, nail: '#231B19', thumb: .6, small: true }); },
    });
    b.leg('hind', {
      hip: [-.17, .43, .082], knee: [-.1, .24, .1], sole: [-.188, 0, .095], bend: -1, chiral: true, tag,
      upper: s => s.limb([[-.18, .52, .065, .05], [-.168, .43, .106, .064], [-.13, .315, .071, .053], [-.102, .242, .049, .044], [-.096, .2, .027, .028]], lord ? shade('#A0988D', '#9A9083', '#B79F92', 40, 126) : fur, { maxBends: 1, seg: 7, z: [.056, .08, .096, .1, .1] }),
      lower: s => { s.limb([[-.098, .285, .027, .027], [-.104, .24, .046, .041], [-.138, .145, .04, .034], [-.184, .06, .0265, .025], [-.178, .024, .03, .0255], [-.154, 0, .054, .028, .04]], (_, i) => i > 2 ? SOLE : A, { maxBends: 1, seg: 7, z: [.1, .1, .099, .096, .095, .095], sole: true }); hand(s, { x: -.118, z: .095, palm: .027, reach: .07, skin: SOLE, nail: '#231B19', thumb: .8, small: true }); },
    });
    b.muzzle = [X(.575), .557];
  },
};

export const OUTCROP_RIGS: Record<typeof OUTCROP_ANIMALS[number], RigSpec> = { blue_footed_booby: booby, elephant_seal, hamadryas_baboon: hamadryas };
