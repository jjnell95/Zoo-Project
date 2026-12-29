// Animals of the bare rock and the open beach. The booby is drawn in metres, bill to tail tip. Its body and folded wings lie along a slope, so both are
// measured from the shoulder in the bird's own frame: u toward the breast, v toward the back.
import type { OUTCROP_ANIMALS } from '../content/ids.ts';
import { BIRD } from './animals-birds.ts';
import { afloat, wing } from './animals-marine.ts';
import { elephantSealBody } from './animals-seals.ts';
import { pelt } from './animals-pelt.ts';
import { treadAt } from './animals-tread.ts';
import type { Joints, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V2, type V3 } from './animals-rig.ts';
import { SEAL_COW } from '../core/bodies.ts';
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

export const OUTCROP_RIGS: Record<typeof OUTCROP_ANIMALS[number], RigSpec> = { blue_footed_booby: booby, elephant_seal };
