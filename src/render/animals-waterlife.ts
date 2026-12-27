// Platypus, giant otter, great white pelican and leafy seadragon. Proportions follow live animals measured from the bill, nose or snout to the tip
// of the tail. How deep they are, when they come up and when the bills go in is worked out in animals-dips.ts.
import type { SpeciesId } from '../core/types.ts';
import { BIRD } from './animals-birds.ts';
import { scoop } from './animals-dips.ts';
import { pawLeg } from './animals-limbs.ts';
import type { Joints, RigSpec } from './animals-motion.ts';
import { blot, shade, stripe, type Paint, type Shape, type V2, type V3 } from './animals-rig.ts';

const TAU = Math.PI * 2, INK = '#1B1618';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ platypus, drawn at twice life */
const platypus: RigSpec = {
  size: .166, len: 1, young: .42, female: .87,
  plan: { walk: 'sprawl', run: 'sprawl', stride: 1.1, eat: 'gnaw', drink: 'reach', sleep: ['prone', 'sternal'], sit: 'sternal', neckMax: .8, headDown: -.1, walkNeck: -.03, runNeck: -.03,
    tail: 'sway', tailRest: .05, tailRun: .05, tailUp: .2, heave: .01, look: .7, waterline: .7, swimPitch: 0, shy: .8, chin: 1, voice: 'stamp', shutEyed: true,
    pose: (j, c) => {
      const wet = c.p.limp * (c.act === 'swim' ? 1 : 0), dive = c.dive ?? 0, t = c.t, s = c.seed * 9;
      if (c.act === 'sleep') {       // rolled up in its burrow, bill and tail tucked in to the same side
        const q = c.seed > .5 ? 1 : -1, k = Math.min(1, c.p.df); j.ry[j.rig.neck[0]] = -.85 * q * k; j.ry[j.rig.head] = -1.35 * q * k; j.rz[j.rig.neck[0]] = j.rz[j.rig.head] = 0; j.rx[j.rig.head] = 0; j.ry[j.rig.tail[0]] = 1.05 * q * k; j.rx[j.rig.tail[0]] = 0; j.ry[0] += .1 * q * k; j.oy[0] -= .02 * k;
      }
      if (!wet) return;
      // Nose down to go under, tail up behind it. Along the bottom the bill swings from side to side all the while.
      const sweep = Math.sin(t * 4.3 + s) * dive, B = t * 5.2 + s, go = .4 + .6 * c.mv;
      j.rz[0] += -.62 * (c.plunge ?? 0) - .07 * dive + .022 * Math.sin(2 * B) * go; j.ry[0] += -.13 * sweep + .035 * Math.sin(B) * go; j.rx[0] += .06 * Math.sin(B) * go;
      j.ry[j.rig.neck[0]] += .3 * sweep; j.ry[j.rig.head] += .46 * sweep; j.rz[j.rig.head] += -.17 * dive + .1 * (1 - dive);
      j.rz[j.at('jaw')] -= (1 - dive) * (1 - c.mv) * .13 * (.5 + .5 * Math.sin(t * 11)) + dive * .07;          // it chews when it is up
      const tail = j.rig.tail[0]; j.rz[tail] += .24 * (c.plunge ?? 0) + .05 * Math.sin(B * .5) - .12 * wet; j.ry[tail] += clamp(c.turn * .3, -.4, .4); j.rx[tail] += .1 * Math.sin(B * .5);
    },
    // The forefeet row by turns, broad side back and edge on forward. The hind feet trail and steer.
    stroke: (j, c) => {
      const wet = c.p.limp * (c.act === 'swim' ? 1 : 0);
      if (c.act === 'sleep' || c.act === 'sit' || c.act === 'hide') for (const l of j.rig.legs) { const q = l.side; j.ry[l.upper] += q * (l.front ? .95 : -.9) * c.p.df; j.rx[l.upper] -= q * .2 * c.p.df; }      // feet drawn in along the flanks
      if (!wet) return;
      const pull = .32 + .68 * c.mv + .25 * (c.dive ?? 0);
      for (const l of j.rig.legs) {
        const q = l.side, turn = clamp(c.turn * .4, -.5, .5) * q;
        if (l.front) {
          const f = c.t * 5.2 + c.seed * 9 + (q > 0 ? 0 : Math.PI), row = Math.sin(f), back = Math.max(0, -Math.cos(f)), k = Math.min(1, pull);
          j.ry[l.upper] = mix(j.ry[l.upper], q * (.12 + .82 * k * row - .3 * turn), wet); j.rx[l.upper] = mix(j.rx[l.upper], q * (.18 + .3 * back * k), wet); j.rz[l.upper] = 0;
          j.ry[l.lower] = mix(j.ry[l.lower], q * (.35 * row * k), wet); j.rx[l.lower] = mix(j.rx[l.lower], -q * (.42 * (1 - back)), wet); j.rz[l.lower] = mix(j.rz[l.lower], -.85 * back * k, wet);
          if (l.foot >= 0) { j.sx[l.foot] = 1 + .2 * wet; j.sz[l.foot] = 1 + .45 * wet * (.4 + .6 * back); j.rz[l.foot] = -.5 * back * k * wet; }
        } else {
          j.ry[l.upper] = mix(j.ry[l.upper], q * (-.72 + .5 * turn), wet); j.rx[l.upper] = mix(j.rx[l.upper], q * .1, wet); j.ry[l.lower] = mix(j.ry[l.lower], -q * .5, wet); j.rz[l.lower] = mix(j.rz[l.lower], -.5, wet); j.rx[l.lower] = 0;
        }
      }
    } },
  build(b) {
    const young = b.v.young, male = b.v.male && !young, tag = young ? 'puggle' : '';
    const back = young ? '#6B4A35' : '#48301F', side = young ? '#8B6143' : '#6A4429', under = young ? '#D3B48C' : '#C19A66', slate = young ? '#6E6E74' : '#43464E', lip = '#A08A84';
    const fur = shade(back, side, under, 52, 118);
    b.part('torso', null, [-.03, .115, 0], s => {
      s.hull([[-.285, .137, .052, .056], [-.245, .168, .037, .092], [-.14, .2, .026, .122], [-.01, .212, .022, .13], [.1, .2, .028, .118], [.175, .18, .042, .094], [.215, .163, .06, .07]], fur, { seg: 11 });
    }, { tag });
    b.part('neck', 'torso', [.165, .112, 0], s => s.limb([[.12, .113, .078, .1], [.2, .11, .066, .089], [.262, .108, .058, .08]], fur, { seg: 10 }), { tag });
    b.part('head', 'neck', [.245, .108, 0], s => {
      s.grain = 1e-6;
      s.hull([[.205, .158, .055, .068], [.25, .17, .046, .081], [.3, .166, .05, .076], [.34, .134, .062, .058], [.365, .108, .074, .046]], shade(back, side, under, 55, 112), { seg: 11 });
      // A bare shield of skin folds back from the bill over the forehead. The bill is broad, flat and soft, widest near the end.
      s.hull([[.325, .152, .083, .052], [.345, .1455, .08, .061], [.366, .125, .078, .057]], slate, { seg: 10, soft: 3 });
      s.hull([[.345, .124, .078, .05], [.385, .11, .077, .054], [.43, .1, .0755, .064], [.468, .094, .0745, .066], [.49, .089, .074, .052], [.502, .083, .0745, .026]], (a, i) => (a > 104 ? lip : i > 3 ? '#565A64' : slate), { seg: 12, square: .9 });
      for (const z of [1, -1]) s.stamp(blot(.472, .0175 * z, .0052, 7, .05, 1.35, .8), INK, { from: 'top', eps: .0016 });
      // Eye and ear share one groove, high on the head, with a pale patch before it.
      s.stamp(blot(.32, .13, .0095, 9, .1, 1.35, .72), '#BC9058', { eps: .0025 }).stamp(stripe([[.313, .147], [.288, .146], [.262, .14]], [.004, .009, .003]), '#2B1C14', { eps: .003 });
      s.gaze(.306, .1475, .009, '#120D0D', { iris: '#33211A', lid: '#38261A' });
    }, { tag });
    b.part('jaw', 'head', [.345, .079, 0], s => s.hull([[.335, .079, .06, .045], [.385, .0765, .062, .051], [.44, .075, .0635, .058], [.474, .0745, .065, .053], [.492, .0745, .068, .03]], a => (a > 80 ? '#C4AAA0' : lip), { seg: 10, square: .9 }), { tag });
    b.part('tail', 'torso', [-.255, .092, 0], s => {
      s.hull([[-.503, .058, .04, .026], [-.48, .072, .03, .063], [-.41, .088, .024, .084], [-.335, .108, .028, .079], [-.27, .136, .04, .066], [-.235, .15, .055, .055]], shade(back, young ? side : '#54371F', young ? under : '#8E6B45', 70, 122), { seg: 11 });
    }, { tag });
    const limb = (which: 'front' | 'hind', hip: V3, knee: V3, wrist: V3, sole: V3, r: number, foot: (s: Shape) => void) => b.leg(which, { hip, knee, ankle: which === 'front' ? wrist : undefined, sole, bend: which === 'front' ? 1 : -1, sprawl: true, chiral: true, tag: which === 'hind' && male ? 'spur' : tag,
      upper: s => s.tube([[hip[0], hip[1], hip[2] * .5], [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 + r * .2, (hip[2] + knee[2]) / 2], knee], [r * 1.3, r * 1.15, r * .8], side, 7),
      lower: s => { s.tube([[knee[0], knee[1] + r * .25, knee[2]], [(knee[0] + wrist[0]) / 2, (knee[1] + wrist[1]) / 2, (knee[2] + wrist[2]) / 2], wrist], [r * .84, r * .7, r * .5], back, 6); if (which === 'hind') foot(s); }, foot: which === 'front' ? foot : undefined });
    // Five toes to a foot. In front the web reaches past the claws.
    const fan = (s: Shape, at: V3, reach: number, spread: number, turn: number, web: number) => {
      const tip = (a: number, k = 1): V3 => [at[0] + Math.cos(a) * reach * k, .004 + .004 * (1 - k), at[2] + Math.sin(a) * reach * k], toes = s.fine ? [-1, -.5, 0, .5, 1] : [-1, 0, 1];
      s.foil([[tip(turn - spread, web), [at[0] - .012, .012, at[2] - .02], .003], [tip(turn - spread * .45, web * 1.06), [at[0] - .02, .014, at[2] - .008], .005], [tip(turn, web * 1.09), [at[0] - .022, .015, at[2]], .006], [tip(turn + spread * .45, web * 1.06), [at[0] - .02, .014, at[2] + .008], .005], [tip(turn + spread, web), [at[0] - .012, .012, at[2] + .02], .003]], [0, 1, 0], '#3A2C27', '#5A4640');
      for (const k of toes) { const a = turn + k * spread * .86; s.jointed([[at[0], at[1] + .003, at[2]], tip(a, .55).map((v, i) => (i === 1 ? .015 : v)) as V3, tip(a, .97).map((v, i) => (i === 1 ? .006 : v)) as V3], [.0085, .0065, .0022], '#2A1F1C', 4); if (s.fine) s.stud(tip(a, .93).map((v, i) => (i === 1 ? .008 : v)) as V3, [Math.cos(a), -.12, Math.sin(a)], .0034, .017, '#D9CDB8', { sides: 4 }); }
    };
    limb('front', [.115, .088, .082], [.108, .074, .142], [.132, .022, .166], [.137, 0, .17], .037, s => fan(s, [.132, .018, .166], .074, .78, .24, 1.12));
    limb('hind', [-.17, .09, .078], [-.152, .078, .136], [-.182, .022, .156], [-.177, 0, .16], .039, s => {
      fan(s, [-.182, .018, .156], .062, .66, .5, .7);
      if (male) s.stud([-.197, .03, .14], [-.7, .1, -.55], .0055, .026, '#E4D3AE', { sides: 6 });          // the spur, on the inside of the ankle
    });
    b.muzzle = [.498, .071];
  },
};

/* ------------------------------------------------------------------ giant otter */
const COCOA = '#6B4128', COCOA_D = '#452819', COCOA_L = '#8C5B39', CREAM = '#F2DDB4';
/** No two have the same throat, so a dog otter and his mate are marked apart. */
/** `cream` and `brown` lie on either side of the throat, and `front` across the middle of it, given as (z, y). */
const BIB: Record<'m' | 'f' | 'pup', { cream: V2[][]; brown: [number, number, number][]; front: V2[] }> = {
  m: { cream: [[[.3, .169], [.33, .234], [.375, .226], [.4, .264], [.45, .264], [.475, .294], [.53, .299], [.53, .244], [.42, .184]]], brown: [[.375, .202, .016], [.44, .249, .013], [.335, .178, .012]], front: [[-.08, .305], [0, .32], [.08, .305], [.084, .24], [.07, .19], [.042, .172], [.012, .19], [-.02, .163], [-.055, .178], [-.078, .215]] },
  f: { cream: [[[.35, .179], [.365, .236], [.41, .239], [.425, .279], [.48, .289], [.53, .304], [.53, .244], [.45, .194]], [[.29, .164], [.3, .196], [.33, .199], [.33, .169]]], brown: [[.4, .204, .012], [.462, .264, .015]], front: [[-.078, .31], [0, .32], [.078, .31], [.07, .262], [.036, .238], [.03, .2], [-.012, .186], [-.05, .206], [-.044, .248], [-.076, .27]] },
  pup: { cream: [[[.36, .189], [.38, .234], [.44, .254], [.53, .294], [.53, .244], [.45, .199]]], brown: [[.43, .226, .012]], front: [[-.07, .305], [0, .315], [.07, .305], [.058, .245], [.024, .216], [-.03, .222], [-.06, .25]] },
};
const giant_otter: RigSpec = {
  size: .43, len: 1.66, young: .36, female: .93,
  plan: { sleep: ['sternal', 'side'], sit: 'sternal', eat: 'hold', hand: [.63, .165, .055], run: 'bound', stride: 1.12, walkNeck: .05, runNeck: -.12, headDown: -.3, tail: 'sway', tailRest: .1, tailRun: .3, heave: .035,
    waterline: .9, swimPitch: .04, voice: 'howl', shy: .3, look: 1.2, gape: .75, chin: 1,
    pose: (j, c) => {
      const [neck, head, jaw, tail, tail2, fish] = [j.rig.neck[0], j.rig.head, j.rig.jaw, j.rig.tail[0], j.rig.tail[1], j.at('fish')], p = c.p, t = c.t;
      const eating = c.act === 'eat' ? p.reach : 0, held = Math.max(eating, c.carry ? 1 : 0);
      j.sx[fish] = j.sy[fish] = j.sz[fish] = Math.max(.0001, held);
      if (eating > .01) {        // lying on the bank with the fish under both paws, it bites, pulls and chews with its chin up
        const pull = Math.max(0, Math.sin(t * 1.35 + c.seed * 9)), chew = Math.abs(Math.sin(t * 6.5));
        j.rz[neck] += (-.36 + .2 * pull) * eating; j.rz[head] += (-.1 + .3 * pull) * eating; j.rx[head] += .2 * Math.sin(t * .9 + c.seed * 5) * eating; j.rz[jaw] -= (.12 + .16 * chew) * eating; j.ry[neck] += .1 * Math.sin(t * .7) * eating;
      } else if (c.carry) j.rz[jaw] -= .2;
      if (c.act === 'sleep') { const k = p.df * (1 - Math.min(1, Math.abs(p.roll))); j.rz[neck] = mix(j.rz[neck], -.46, k); j.rz[head] = mix(j.rz[head], .33, k); }        // chin on the mud, no more bent than it has to be
      const wet = p.limp * (c.act === 'swim' ? 1 : 0); if (!wet) return;
      const B = t * (3.4 + 2.2 * c.mv) + c.seed * 9, go = (.3 + .7 * c.mv) * wet, up = (c.peer ?? 0) * wet, roll = c.plunge ?? 0;
      // Under way the whole back works, and the flat tail drives. Going down it arches over and the tail follows it through the surface.
      j.rz[0] += -.8 * roll + .05 * Math.sin(B) * go * (1 - up); j.rz[neck] += (-.32 * roll - .06 * Math.sin(B - .5) * go + .14 * (1 - (c.dive ?? 0))) * (1 - up); j.rz[head] += (.1 * (1 - (c.dive ?? 0)) - .1 * roll) * (1 - up);
      j.rz[tail] += (.3 * Math.sin(B - 1.1) * go + .4 * roll - .1) * (1 - up); j.rz[tail2] += .42 * Math.sin(B - 2) * go * (1 - up); j.rx[tail] = j.rx[tail2] = 0; j.ry[tail] += clamp(c.turn * .3, -.4, .4); j.ry[tail2] += clamp(c.turn * .3, -.4, .4);
      // The look round: bolt upright, treading water, the pale throat to whoever is there.
      if (up > .001) { const nod = Math.sin(t * 2.3 + c.seed * 7); j.rz[0] += (1.06 + .035 * nod) * up; j.oy[0] += (.12 + .022 * nod) * up; j.rz[neck] += -.12 * up; j.rz[head] += -1.12 * up; j.ry[head] += .45 * Math.sin(t * .8 + c.seed * 5) * up; j.rz[jaw] -= .14 * Math.max(0, Math.sin(t * 3.1)) * up; j.rz[tail] += .5 * up; }
    } },
  sitter: c => { c.p.nyaw = .3; c.p.hyaw = .25; },
  build(b) {
    const young = b.v.young, who = young ? 'pup' : b.v.male ? 'm' : 'f', tag = young ? 'pup' : '', D = young ? '#4C3024' : COCOA_D, M = young ? '#6B4632' : COCOA, L = young ? '#8A6045' : COCOA_L;
    const fur = shade(D, M, L, 46, 134), bib = BIB[who];
    b.part('torso', null, [-.05, .22, 0], s => s.hull([[-.44, .25, .152, .052], [-.39, .306, .112, .098], [-.28, .352, .086, .13], [-.12, .357, .078, .134], [.08, .338, .08, .127], [.24, .344, .098, .12], [.33, .336, .134, .093], [.39, .31, .175, .056]], fur, { seg: 11 }), { tag });
    b.part('neck', 'torso', [.27, .235, 0], s => {
      s.limb([[.2, .212, .1, .1], [.33, .247, .108, .106], [.44, .302, .102, .104], [.53, .35, .093, .102]], shade(D, M, L, 46, 140), { seg: 11 });
      for (const p of bib.cream) s.stamp(p, CREAM, { eps: .004, min: .03 }); s.stamp(bib.front, CREAM, { from: 'front', eps: .003, min: .03 });
      for (const [x, y, r] of bib.brown) s.stamp(blot(x, y, r, 7, .25, 1.2, .8), M, { eps: .0065, min: .03 });
    }, { tag: who });
    b.part('head', 'neck', [.495, .342, 0], s => {
      // Broad and flat on top, with a short blunt muzzle. Even the nose is furred, all but the two slits.
      s.limb([[.44, .345, .074, .082], [.505, .368, .087, .102], [.585, .372, .088, .11], [.655, .357, .069, .096], [.71, .34, .055, .077], [.742, .333, .036, .053]], (a, i) => (a > 128 && i > 1 ? CREAM : a < 40 ? D : M), { seg: 12 });
      for (const z of [1, -1]) {
        s.limb([[.655, .329, .027, .028], [.708, .322, .037, .037], [.75, .321, .024, .029]], a => (a > 84 ? CREAM : L), { z: .04 * z, seg: 8 });
        s.limb([[.502, .406, .019, .013], [.492, .42, .0255, .0155], [.482, .4335, .021, .0125], [.476, .441, .008, .005]], D, { z: [.082 * z, .094 * z, .102 * z, .105 * z], seg: 7 }).stud([.507, .4235, .1 * z], [.75, .1, .65 * z], .0125, .001, '#8A6048', { sides: 7 });
      }
      // Even the nose is covered in fur. Only the two slits show, and they shut under water.
      s.hull([[.69, .377, .335, .035], [.728, .366, .331, .037], [.752, .354, .332, .029], [.76, .347, .336, .016]], D, { seg: 9 });
      for (const z of [1, -1]) s.stamp(stripe([[.0075 * z, .3535], [.0155 * z, .3445], [.0275 * z, .3465]], [.002, .0085, .002]), INK, { from: 'front', last: true, eps: .0016, min: .02 });
      s.gaze(.642, .386, .0178, '#140E0D', { iris: '#4A2A1A', lid: '#2A1710', fold: L, tilt: -.25 });
      if (s.fine) for (const z of [1, -1]) for (let i = 0; i < 6; i++) s.jointed([[.716 - .006 * i, .33 - .007 * (i % 3), .06 * z], [.746 - .01 * i, .314 - .012 * (i % 3), .12 * z], [.726 - .02 * i, .289 - .013 * (i % 3), .17 * z]], [.0012, .0009, .0002], '#D9CBB2');
    }, { tag });
    b.part('jaw', 'head', [.61, .32, 0], s => s.limb([[.585, .315, .027, .062], [.655, .305, .025, .054], [.713, .304, .017, .037], [.73, .308, .008, .022]], a => (a < 74 ? '#8E4A48' : CREAM), { seg: 9 }));
    b.part('fish', 'head', [.73, .313, 0], s => {
      s.tube([[.725, .308, .175], [.737, .31, .125], [.741, .311, .05], [.737, .308, -.04], [.727, .303, -.11], [.72, .299, -.15]], [.006, .03, .043, .038, .02, .009], '#9FB0B5', 7);
      s.tube([[.741, .335, .1], [.745, .34, .03], [.737, .331, -.06], [.728, .313, -.11]], [.004, .021, .018, .004], '#54707A', 5);
      s.sheet([[[.72, .299, -.14], [.725, .335, -.215], [.72, .303, -.187], [.715, .263, -.21]]], '#C96F4A').sheet([[[.745, .355, .05], [.747, .383, 0], [.741, .347, -.04]]], '#C96F4A');
      for (const q of [-1, 1]) s.stud([.737 + q * .028, .315, .14], [q, .2, .2], .008, .003, INK, { sides: 6 });
    });
    b.part('tail', 'torso', [-.38, .21, 0], s => s.hull([[-.72, .112, .06, .084], [-.62, .146, .074, .088], [-.51, .196, .096, .09], [-.42, .254, .12, .096], [-.35, .288, .142, .084]], fur, { seg: 10 }), { tag });
    // Flattened toward the end like a paddle, with a keel down either side.
    b.part('tail2', 'tail', [-.7, .087, 0], s => s.hull([[-1.06, .05, .042, .012], [-1.03, .054, .034, .038], [-.93, .066, .036, .066], [-.82, .086, .046, .08], [-.68, .124, .066, .085]], shade(D, M, M, 60, 150), { seg: 10 }), { tag });
    pawLeg(b, 'front', { x: .255, y: .212, k: .1, z: .096, top: .09, arm: .048, bone: .036, paw: .053, toe: 1.6, up: M, low: D, toes: D, tag });
    pawLeg(b, 'hind', { x: -.275, y: .228, k: .118, z: .1, top: .122, arm: .058, bone: .038, paw: .06, toe: 1.95, flat: true, up: M, low: D, toes: D, tag });
    b.muzzle = [.742, .288];
  },
};

/* ------------------------------------------------------------------ great white pelican */
const SNOW = '#FBF6EF', ROSE = '#F6E3D8', JET = '#26242B';
/** Bring both wings out by k: the arm swings up from the flank and the folded hand opens away from it. */
function openWing(j: Joints, k: number, droop: number, beat = 0): void {
  for (const n of j.rig.wings) {
    const q = j.rig.parts[n].side, h = j.at(q > 0 ? 'handR' : 'handL');
    j.rx[n] = q * (-(1.5 - droop) * k - beat); j.ry[n] = -q * .12 * k; j.rz[n] = .1 * k; j.sx[n] = 1; j.sy[n] = mix(1, 1.9, k);
    j.rz[h] = 1.2 * k; j.rx[h] = q * (.26 * k + beat * .5); j.sy[h] = mix(.42, 1, k); j.sz[h] = 1;
  }
}
export function pelicanRig(kind:'white'|'brown'|'australian'):RigSpec {
  const brown=kind==='brown',aus=kind==='australian';
  return {
  joinedNeck: true,
  size:brown?.337:aus?.419:.4, len: 1.5, young: .33, female: .86, wingspan: 2.5,
  plan: { ...BIRD, walk: 'waddle', run: 'waddle', stride: 1.15, bob: 0, neckW: [.42, .58], neckMax: 2.7, headDown: -.75, eat: 'peck', drink: 'peck', sleep: ['tuck'], sit: 'perch', oneLeg: .05, shy: .4, look: 1.1, waterline: .43, swimPitch: .06, airing: true, runNeck: -.05,
    stroke: (j,c)=>{
      if(!brown||c.act!=='swim')return;
      const lift=(c.peer??0)*c.p.limp;
      for(const l of j.rig.legs){
        j.rz[l.upper]=mix(j.rz[l.upper],-1.08,lift);
        j.rz[l.lower]=mix(j.rz[l.lower],-.94,lift);
      }
    },
    pose: (j, c) => {
      const [n1, n2, head, jaw, pouch] = [j.rig.neck[0], j.rig.neck[1], j.rig.head, j.rig.jaw, j.at('pouch')], p = c.p, t = c.t, s = c.seed * 9, wet = p.limp * (c.act === 'swim' ? 1 : 0);
      // Wings: held out and stirred now and then to dry, half open in a hurry or a quarrel.
      const air = c.act === 'rear' ? p.wing / .9 : 0, k = Math.max(air, .55 * c.run * c.mv, .4 * p.wing * (1 - air));
      openWing(j, k, .12 + .16 * air, k * (.05 * Math.sin(t * 1.3 + s) + (air > .5 ? .22 * Math.sin(t * 9) * Math.max(0, Math.sin(t * .7 + s) - .75) * 4 : 0) + .4 * c.run * c.mv * Math.sin(t * 13)));
      if (c.act === 'sleep') { j.rz[head] = -1.3; j.ry[head] = 0; j.ry[n1] = j.ry[n2] = 0; j.rz[n1] = .95; j.rz[n2] = -.5; j.rx[head] = 0; }        // the bill laid down on the breast
      let hang = 1, wide = 1, open = 0;
      if (wet > .01) {
        if(brown){
          const lift=(c.peer??0)*wet, tilt=(c.plunge??0)*wet;
          const beat=c.beat??-1, dive=beat<0?0:beat>.8?clamp((beat-.96)*8,0,1):clamp(.9-Math.abs(beat-.065)*8,0,1);
          j.oy[0]+=lift*1.26;
          j.rz[0]+=.094*lift-.32*tilt-.49*dive;
          j.rz[n1]-=.62*lift+.23*dive;
          j.rz[head]+=.51*lift-.19*dive;
          if(lift>.01)openWing(j,Math.min(1,lift*1.46)*(1-.54*dive),.07,lift*.54*Math.sin(t*14.2+s));
        }
        const d = scoop(c.beat ?? -1), paddle = Math.sin(t * 4.6 + s) * c.mv;
        // Down together: the neck throws the bill in as far as the eyes, the pouch balloons, and up it comes to drain on the breast before the toss.
        j.rz[n1] += (-1.02 * d.down + .1 * d.full * (1 - d.down)) * wet; j.rz[n2] += (-.9 * d.down + .16 * d.toss) * wet; j.rz[head] += (.86 * d.down - .34 * d.full * (1 - d.down) * (1 - d.toss) + 1.1 * d.toss) * wet;
        j.rz[0] += (-.11 * d.down + .05 * d.toss) * wet; j.rx[0] += .035 * paddle * wet; j.ry[0] += .03 * paddle * wet; j.oy[0] += .008 * Math.sin(t * 1.4 + s) * wet;
        open = .42 * d.open; hang = 1 + 2.5 * d.full + 1.1 * d.open; wide = 1 + .95 * d.open + .8 * d.full;
      }
      if (c.act === 'eat') { const gulp = clamp(Math.sin(t * 1.9 + s), 0, 1); hang += .8 * gulp; wide += .4 * gulp; }
      if (c.act === 'roar' || c.act === 'groom' && Math.sin(t * .5 + s) > .8) { const g = Math.max(p.jaw, .5); hang += .9 * g; }
      hang += .1 * Math.sin(t * 7) * c.mv; j.rz[jaw] -= open; j.sy[pouch] = hang; j.sz[pouch] = wide;
    } },
  sitter: c => { c.p.nyaw = .1; c.p.hyaw = .12; },
  build(b) {
    const chick = b.v.young, cock = b.v.male && !chick, tag = chick ? 'chick' : '', W=chick?'#8E7763':brown?'#766B65':SNOW,
      S=chick?'#7A6452':brown?'#A59D91':'#F1E9E1', R=chick?'#A8937E':brown?'#4F403D':ROSE,
      F=chick?'#55463F':brown?'#393033':JET, crown=brown&&!chick?'#FBE19A':W,
      dark=aus&&!chick?JET:W, wing=aus&&!chick?'#34333B':brown&&!chick?'#56535B':S;
    const face = chick ? '#8C7F79' : brown?'#67493E':aus?'#F3CF5A':cock?'#F0B79A':'#F08B42',
      leg=chick?'#7C6C62':brown?'#594D4B':aus?'#8B7975':'#F0A06A';
    b.part('torso', null, [-.05, .45, 0], s => {
      s.hull([[-.5, .5, .42, .05], [-.42, .565, .345, .128], [-.24, .645, .262, .198], [-.02, .676, .24, .222], [.16, .662, .272, .19], [.27, .6, .335, .128], [.32, .53, .4, .06]], shade(W, W, R, 50, 128), { seg: 11 });
      if (!chick&&!aus&&!brown) s.stamp(blot(0, .455, .075, 12, .12, .9, 1.1), '#F4DFA6', { from: 'front', eps: .003 });
    }, { tag });
    b.part('tail', 'torso', [-.44, .49, 0], s => { for (let i = -3; i <= 3; i++) s.lock([-.42, .515 - .004 * i * i, .024 * i], [-.625 + .012 * i * i, .44, .05 * i], .07, [.1, 1, .06 * i], dark, aus?F:S, true); }, { tag });
    // The arm, with the long white feathers that lie over everything else when it is shut, and the dark row that only shows along its edge.
    b.pair('wing', 'torso', [.15, .605, .16], s => {
      s.limb([[-.36, .5, .035, .012], [-.2, .53, .08, .03], [0, .55, .105, .044], [.13, .55, .085, .04], [.2, .54, .04, .02]], shade(W, W, S, 40, 140), { seg: 8, z: [.15, .185, .205, .195, .165] });
      const n = s.fine ? 7 : 5;
      for (let i = 0; i < n; i++) { const u = i / (n - 1); s.lock([-.02 - .16 * u, .4 + .17 * u, .2 - .004 * u], [-.47 - .05 * Math.sin(u * 3), .33 + .18 * u, .168], .075, [-.1, -.05, 1], F, F, true); }
      for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const u = i / (n - 1), x = .13 - .13 * r; s.lock([x - .02 * u, .43 + .185 * u, .222 - .02 * u], [x - .24 - .045 * r, .365 + .19 * u, .205 - .012 * r - .02 * u], .08, [-.12, -.05 + .3 * u, 1], r ? dark : S, r===1&&brown?S:wing, true); }
    }, { chiral: true, tag });
    // The hand folds back along the flank under them. Drawn open, black to the wrist.
    b.pair('hand', 'wing', [.13, .415, .212], s => {
      const n = s.fine ? 11 : 6;
      for (let i = 0; i < n; i++) { const u = i / (n - 1), l = .78 - .34 * u ** 1.5; s.lock([.1 - .1 * u, .425 - .01 * u, .208 - .003 * i], [.1 - .1 * u - l * Math.cos(.62 * u), .425 - l * Math.sin(.62 * u) * .92, .196 - .003 * i], .085, [0, -.06, 1], F, F, true); }
      for (let i = 0; i < 6; i++) { const u = i / 5; s.lock([.135 - .09 * u, .43, .218], [-.16 + .03 * u, .425 - .2 * u, .21], .075, [0, 0, 1], dark, wing, true); }
      s.limb([[.15, .42, .022, .012], [0, .43, .02, .012], [-.16, .428, .008, .005]], dark, { z: .214, seg: 6 });
    }, { chiral: true, tag });
    b.part('neck', 'torso', [.215, .52, 0], s => s.limb([[.12, .49, .15, .15], [.235, .565, .108, .1], [.315, .66, .072, .066], [.342, .76, .057, .053], [.325, .835, .0525, .0485]], brown&&!chick?shade('#733930','#E4D4B7',SNOW,79,125):shade(W, W, R, 40, 135), { seg: 10, bends: 3, caps: 'start' }), { tag });
    b.part('neck2', 'neck', [.33, .815, 0], s => {
      s.limb([[.337, .775, .046, .042], [.327, .826, .0533, .0493], [.3, .885, .05, .046], [.263, .97, .047, .043], [.255, 1.045, .05, .046], [.285, 1.105, .056, .052]], brown&&!chick?shade('#733930','#E4D4B7',SNOW,79,125):shade(W, W, R, 40, 135), { seg: 9, bends: 2 });
    }, { tag });
    b.part('head', 'neck2', [.275, 1.09, 0], s => {
      s.limb([[.225, 1.11, .044, .044], [.27, 1.136, .062, .056], [.322, 1.136, .058, .052], [.368, 1.12, .042, .038], [.4, 1.106, .024, .03]], shade(crown,crown,brown&&!chick?SNOW:W,60,101), { seg: 10 });
      // Bare skin round the eye runs into the bill, and the feathers come down between in a point.
      s.stamp([[.285, 1.134], [.31, 1.164], [.352, 1.156], [.405, 1.125], [.41, 1.094], [.35, 1.093], [.305, 1.108]], face, { eps: .003 });
      if (!chick) for (let i = 0; i < (cock ? 5 : 8); i++) s.lock([.236 - .004 * i, 1.158 - .012 * i, .01 * Math.sin(i * 3)], [(cock ? .17 : .135) + .008 * i, 1.135 - .03 * i, .026 * Math.sin(i * 5)], .02, [-.4, .8, .2], crown, '#F2E2BF');
      if (cock&&!aus&&!brown) s.limb([[.345, 1.15, .012, .018], [.378, 1.142, .018, .022], [.41, 1.118, .008, .016]], '#F5B25A', { seg: 8 });
      s.hull([[.372, 1.118, 1.086, .032], [.46, 1.094, 1.068, .026], [.62, 1.052, 1.034, .027], [.745, 1.018, 1.0, .032], [.8, 1.0, .984, .026], [.816, .99, .978, .014]], (a, i) => (chick ? '#77706E' : aus?(a>62?'#DF7A77':'#FFBBB2'):brown?(a>66?'#9F8771':'#BAB1A4'):a > 62 || i > 3 ? '#E9A98A' : '#9FB0BE'), { seg: 9, soft: 14 });
      s.limb([[.79, .996, .011, .015], [.822, .985, .012, .013], [.834, .962, .004, .004]], chick ? '#5B5250' : '#DB4B32', { seg: 6 });
      if(aus&&!chick)s.stamp(blot(.334,1.133,.025,14,.006,1.12,1),'#FFDD26',{eps:.004});
      s.gaze(.334, 1.133, .0155, '#170D0D', { iris: chick ? '#5B473D' :aus?'#ECE0C8':brown?'#ACA9A5':'#7E2A1E', lid: chick ? '#6E615B' : aus?'#312826':brown?'#392B28':'#D9785A' });
    }, { tag: chick ? 'chick' : cock ? 'cock' : 'hen' });
    b.part('jaw', 'head', [.365, 1.083, 0], s => { for (const z of [1, -1]) s.jointed([[.35, 1.085, .034 * z], [.5, 1.054, .03 * z], [.66, 1.019, .029 * z], [.785, .983, .012 * z]], [.011, .009, .0075, .005], chick ? '#77706E' :aus?'#CA6068':brown?'#A45244':'#E2A07E', 6); }, { tag });
    b.part('pouch', 'jaw', [.42, 1.06, 0], s => s.hull([[.285, 1.09, 1.045, .02], [.33, 1.092, 1.008, .034], [.42, 1.074, .992, .036], [.56, 1.044, .998, .031], [.69, 1.014, .991, .027], [.785, .986, .98, .01]], (a, i) => (chick ? '#8D817B' : aus?(a>115?'#D6848A':'#FAC2BC'):brown?(a>120?'#523434':'#7C5350'):a > 128 ? '#F2A640' : i < 1 ? '#F6C98A' : '#F8C255'), { seg: 10 }), { tag });
    b.leg('hind', { hip: [-.03, .34, .1], knee: [-.085, .165, .1], sole: [.015, 0, .1], bend: 1, tag,
      upper: s => s.limb([[-.02, .4, .095, .075], [-.035, .3, .085, .066], [-.068, .215, .045, .038], [-.086, .16, .023, .021]], (_, i) => (i < 2 ? W : leg), { z: .1, seg: 8, caps: 'none' }),
      lower: s => {
        s.limb([[-.087, .18, .024, .022], [-.07, .12, .018, .017], [-.02, .035, .018, .017], [.0, .016, .016, .018]], leg, { z: .1, seg: 6 });
        // All four toes are joined by web, even the one that points in and back.
        s.foil([[[.17, .006, .01], [-.03, .014, .085], .004], [[.205, .006, .075], [-.035, .02, .095], .007], [[.195, .006, .13], [-.035, .02, .105], .007], [[.13, .006, .185], [-.03, .014, .115], .004]], [0, 1, 0], leg, brown||aus?leg:'#D98452');
        for (const [x, z] of [[.17, .012], [.208, .076], [.196, .13], [.13, .184]]) { s.jointed([[-.02, .022, .1], [x * .55, .016, mix(.1, z, .6)], [x, .008, z]], [.012, .0095, .005], leg, 5); if (s.fine) s.stud([x, .008, z], [1, -.2, (z - .1) * 5], .005, .02, '#5B463D', { sides: 4 }); }
      } });
    b.muzzle = [.825, .965];
  },
};

}
const pelican=pelicanRig('white');

/* ------------------------------------------------------------------ leafy seadragon, drawn at three times life */
const WEED = '#A9A43A', HONEY = '#D9A73C', STRAW = '#F1DE8E', PLUM = '#7A3B3F';
/** A flat lobe like a blade of kelp: base, tip, half width. The edge swells and narrows `waves` times on the way out and ends round. */
function lobe(s: Shape, base: V3, tip: V3, half: number, color: string, back: string, waves = 2): void {
  const d: V3 = [tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]], l = Math.hypot(...d), U: V3 = [d[0] / l, d[1] / l, d[2] / l], a = Math.atan2(U[1], U[0]), dot = -U[0] * Math.sin(a) + U[1] * Math.cos(a);
  const V1: V3 = [-Math.sin(a) - U[0] * dot, Math.cos(a) - U[1] * dot, -U[2] * dot], m = Math.hypot(...V1), V: V3 = [V1[0] / m, V1[1] / m, V1[2] / m], up: V2[] = [], down: V2[] = [], n = s.fine ? 5 + 4 * waves : 3;
  for (let i = 0; i < n; i++) { const t = .1 + .84 * i / (n - 1), w = half * (.3 + .7 * Math.sin(Math.PI * Math.min(.84, t))) * (t > .9 ? .72 : 1), v = s.fine ? .26 * Math.cos(t * TAU * waves) : 0; up.push([l * t, w * (1 - v)]); down.unshift([l * t, -w * (1 + v)]); }
  s.plate([[0, half * .12], ...up, [l, half * .1], ...down, [0, -half * .12]], base, U, V, color, { back, bow: .16 });
}
/** One spray of weed: a stalk and the lobes that branch from it. */
function spray(s: Shape, root: V3, turn: number, size: number, lean: number, forks: readonly (readonly [at: number, turn: number, long: number, wide: number])[]): void {
  const at = (t: number): V3 => [root[0] + Math.cos(turn) * size * t, root[1] + Math.sin(turn) * size * t, root[2] + lean * size * t];
  s.jointed([root, at(.28), at(.55)], [.012, .008, .005], HONEY, 5);
  forks.slice(0, s.fine ? 9 : 4).forEach(([t, a, long, wide], i) => { const p = at(t), q = turn + a, l = long * size, z = lean + (i === 0 ? 0 : (i % 2 ? .3 : -.3) * (1 + i % 3)); lobe(s, p, [p[0] + Math.cos(q) * l, p[1] + Math.sin(q) * l, p[2] + z * l], wide * size, WEEDS[i % 4], i % 2 ? '#8A8430' : '#B6A03E', i ? 1 : 2); });
}
const WEEDS = ['#8E9636', WEED, '#C39A35', '#7F8A34'];
const SPRAY = [[.36, .1, .74, .2], [.26, .82, .52, .17], [.2, -.72, .5, .165], [.42, -.42, .44, .13], [.46, .5, .5, .12], [.12, 1.25, .34, .12]] as const, SPRIG = [[.26, .28, .78, .22], [.16, -.62, .58, .18], [.34, .85, .46, .14]] as const;
const leafy_seadragon: RigSpec = {
  size: .18, len: 1.3, young: .4, female: 1.04,
  plan: { skin: 'wet', tail: 'still', heave: 0, tilt: 0, look: .7, swimmer: { axis: 'none', amp: 0, stride: .5, idle: .2, limber: .3, ride: null, leap: 0 },
    pose: (j, c) => {
      const k = 1 - c.dry, t = c.t, s = c.seed * 9, still = c.act === 'sit' || c.act === 'hide' || c.act === 'sleep' ? 1 : 0, hang = Math.max(c.p.limp, still * .8), surge = Math.sin(t * .92 + s * .2);
      // It lets the swell carry it to and fro like the weed next to it. Only the clear little fins keep it where it wants to be.
      j.rz[0] = j.rz[0] * .5 + k * (.075 * Math.sin(t * .92 + s * .2 + .8) - .3 * hang * k); j.rx[0] = j.rx[0] * .4 + k * .11 * Math.sin(t * .71 + s); j.ox[0] += k * .085 * surge * (.45 + .55 * still); j.oy[0] += k * .03 * Math.sin(t * 1.31 + s) + .33 * c.dry;
      const beat = t * 38 + s; j.ry[j.at('dorsal')] = .5 * Math.sin(beat) * k; for (const n of j.rig.fins) { const q = j.rig.parts[n].side; j.ry[n] = q * (.35 + .4 * Math.sin(beat * .8 + q)); j.rx[n] = -q * .2 + .2 * Math.sin(beat * .8) * k; }
      j.rz[j.rig.neck[0]] += .06 * Math.sin(t * .8 + s) * k; j.rz[j.rig.head] += (c.act === 'eat' ? .16 * Math.max(0, Math.sin(t * 5.1)) : 0) + .1 * hang;
      const [a, b] = j.rig.tail; j.rz[a] = k * (.06 * Math.sin(t * .92 + s * .2 - .7) - .05); j.rz[b] = k * (.13 * Math.sin(t * .92 + s * .2 - 1.4)); j.ry[a] += .1 * Math.sin(t * .63 + s) * k;
      // Every spray answers the swell a little later than the one before it.
      for (let i = 0; i < SPRAYS.length; i++) { const n = j.at(SPRAYS[i]); if (n < 0) continue; const w = .92 * t + s * .2 - .5 - i * .37; j.rz[n] = k * (.15 * Math.sin(w) + .035 * Math.sin(t * 2.7 + i * 2)) - .14 * c.mv * k; j.rx[n] = k * .2 * Math.sin(t * .8 + i * 1.3 + s); }
      const eggs = j.at('eggs'); if (eggs >= 0) j.sx[eggs] = j.sy[eggs] = j.sz[eggs] = c.brooding ? 1 : .001;
    } },
  sitter: c => { c.t = .6; c.seed = .1; },
  build(b) {
    const young = b.v.young, father = b.v.male && !young, skin: Paint = shade('#B08A2E', HONEY, STRAW, 44, 122);
    const lines = (s: Shape, x0: number, x1: number, n: number, y: (x: number) => number, h: number) => { for (let i = 0; i < n; i++) { const x = mix(x0, x1, i / (n - 1)), c = y(x); s.stamp(stripe([[x - .008, c + h], [x + .004, c], [x - .006, c - h]], [.004, .0135, .004]), PLUM, { eps: .002 }); s.stamp(stripe([[x - .007, c + h * .9], [x + .005, c], [x - .005, c - h * .9]], [.001, .0065, .001]), '#FBF3D2', { eps: .0034 }); } };
    const spine = (s: Shape, x: number, y: number, dx: number, dy: number, z = 0) => s.tube([[x, y, z], [x + dx, y + dy, z * 1.35]], [.007, .0006], '#C98F35', 4);
    b.part('torso', null, [0, 0, 0], s => {
      s.grain = 5e-6;
      s.limb([[-.21, -.022, .046, .038], [-.13, -.006, .07, .05], [-.04, .012, .096, .062], [.05, .024, .1, .062], [.13, .046, .07, .05], [.19, .085, .046, .04]], skin, { seg: 10, square: .86 });
      lines(s, -.16, .13, 7, x => .012 + .1 * x, .062);
      for (const [x, y, dx, dy] of [[-.12, .064, -.03, .04], [.0, .118, -.02, .05], [.1, .125, .0, .05], [-.02, -.085, -.02, -.045], [.09, -.072, .01, -.04]] as const) spine(s, x, y, dx, dy);
      for (const z of [1, -1]) spine(s, .04, .03, -.03, .012, .058 * z);
    });
    b.part('neck', 'torso', [.165, .068, 0], s => { s.grain = 5e-6; s.limb([[.13, .045, .062, .046], [.195, .095, .045, .037], [.25, .15, .037, .032], [.292, .197, .037, .032]], skin, { seg: 9, square: .88 }); lines(s, .19, .25, 3, x => .095 + 1 * (x - .195), .03); });
    b.part('head', 'neck', [.28, .185, 0], s => {
      s.grain = 1e-6;
      s.limb([[.255, .196, .033, .03], [.3, .213, .049, .038], [.345, .203, .042, .034], [.385, .184, .023, .021], [.45, .166, .0165, .0145], [.54, .146, .0165, .0145], [.592, .134, .0215, .017], [.606, .131, .013, .012]], (a, i) => (a > 126 ? STRAW : i > 5 ? '#B9802F' : HONEY), { seg: 10 });
      s.stamp(stripe([[.3, .19], [.35, .178], [.42, .166]], [.003, .011, .002]), '#FBF3D2', { eps: .002 }).stamp(stripe([[.46, .183], [.5, .176], [.56, .162]], [.001, .005, .001]), PLUM, { eps: .002 });
      s.gaze(.322, .216, .0255, '#2A1A10', { iris: '#F4C75A', lid: PLUM });
      spine(s, .305, .258, -.012, .036); spine(s, .35, .157, .008, -.03);
    });
    b.part('dorsal', 'torso', [-.17, .04, 0], s => s.plate([[.055, .008], [.04, .036], [.008, .055], [-.03, .052], [-.058, .032], [-.062, .004], [-.05, -.02], [.02, -.012]], [-.17, .04, 0], [1, .24, 0], [-.24, 1, 0], '#E6DCA6', { round: true }));
    b.pair('fin', 'neck', [.262, .157, .03], s => s.foil([[[.275, .175, .03], [.247, .142, .03], .004], [[.258, .19, .062], [.226, .148, .06], .002], [[.243, .188, .078], [.222, .158, .074], .0008]], [1, 0, .4], '#F7EFCB', '#F7EFCB'), { chiral: true });
    b.part('tail', 'torso', [-.19, -.02, 0], s => { s.grain = 5e-6; s.limb([[-.165, -.016, .054, .042], [-.26, -.034, .038, .032], [-.36, -.055, .029, .026], [-.45, -.078, .024, .021]], skin, { seg: 8, square: .84 }); lines(s, -.41, -.25, 4, x => .02 + .21 * x, .026); spine(s, -.3, -.012, -.02, .03); spine(s, -.38, -.09, -.02, -.028); });
    b.part('tail2', 'tail', [-.44, -.076, 0], s => s.limb([[-.425, -.072, .0245, .021], [-.53, -.105, .018, .016], [-.61, -.148, .012, .011], [-.655, -.205, .007, .006], [-.66, -.25, .002, .002]], skin, { seg: 7 }));
    if (father) b.part('eggs', 'tail', [-.31, -.075, 0], s => { for (let i = 0; i < (s.fine ? 26 : 9); i++) { const u = (i % (s.fine ? 13 : 5)) / (s.fine ? 13 : 5), z = (i % 2 ? 1 : -1) * (.008 + .012 * (i % 3) / 2); s.stud([-.23 - .2 * u, -.066 - .043 * u, z], [.05, -1, z * 14], .0125, .019, i % 4 ? '#F08A8E' : '#F6B4A4', { sides: s.fine ? 6 : 4 }); } });
    // Crown, two on the back, one under the belly, two on the tail and one near its tip.
    b.part('crown', 'head', [.292, .255, 0], s => { spray(s, [.292, .25, 0], 1.72, .27, .1, SPRAY); spray(s, [.34, .165, 0], -1.35, .13, -.05, SPRIG); });
    b.part('mane', 'torso', [.07, .115, 0], s => { spray(s, [.07, .11, 0], 1.95, .33, -.12, SPRAY); });
    b.part('ridge', 'torso', [-.08, .08, 0], s => { spray(s, [-.08, .075, .01], 2.25, .33, .16, SPRAY); spray(s, [-.02, .1, -.01], 1.7, .19, -.3, SPRIG); });
    b.part('skirt', 'torso', [.01, -.08, 0], s => { spray(s, [.03, -.075, 0], -1.75, .32, .14, SPRAY); spray(s, [-.08, -.06, 0], -2.05, .22, -.16, SPRIG); });
    b.part('frond', 'tail', [-.3, -.02, 0], s => { spray(s, [-.29, -.015, 0], 2.0, .27, -.1, SPRAY); spray(s, [-.33, -.07, 0], -1.9, .24, .1, SPRAY); });
    b.part('plume', 'tail2', [-.55, -.11, 0], s => { spray(s, [-.53, -.09, 0], 2.15, .22, .1, SPRAY); spray(s, [-.6, -.15, 0], -2.3, .19, -.12, SPRIG); });
    b.muzzle = [.607, .13];
  },
};
export const SPRAYS = ['crown', 'mane', 'ridge', 'skirt', 'frond', 'plume'];

/** The giant otter keeps the id it has always had in the saves. */
export const WATERLIFE: Partial<Record<SpeciesId, RigSpec>> = { platypus, river_otter: giant_otter, pelican, leafy_seadragon };
