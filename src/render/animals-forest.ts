// Forest birds share the macaw's articulated wrist, opposable toes and
// landing posture. The outer flight feathers extend further in raptors.
import { BIRD } from './animals-birds.ts';
import { branchBird, flightPose, macawTail, openWings, type Plumage } from './animals-flight.ts';
import { bands, shade, stripe, blot, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import type { FOREST_BIRD_IDS } from '../content/ids.ts';

const chalk = '#F5F1E0',
  snow = '#FFFCF1',
  slate = '#56515A',
  ink = '#18171D',
  ochre = '#E0A330',
  gold = '#FECB24',
  orange = '#E16420';
type Bird = {
  size: number;
  length: number;
  beat: number;
  tail: number;
  toes?: boolean;
  wing?: number;
  female?: number;
  young?: number;
  colors: (b: RigBuilder) => Plumage;
  face: (b: RigBuilder, p: Plumage, tag: string) => void;
  pose?: (j: Joints, c: Cue) => void;
  sitter?: (c: Cue) => void;
  glide?: number;
  tailPattern?: string;
  terminalBand?:boolean;
  markings?: (b: RigBuilder) => Partial<Plumage>;
};

export function coat(
  mantle: string,
  breast: string,
  belly: string,
  shoulder: string,
  coverts: string,
  secondaries: string,
  primaries: string,
  primaryEdge: string,
  rump: string,
  toes: string,
): Plumage {
  return { mantle, breast, belly, shoulder, coverts, secondaries, primaries, primaryEdge, rump, toes };
}

function foldedTail(b: RigBuilder, p: Plumage, bird: Bird, tag: string) {
  const length = bird.tail * (b.v.young ? 0.75 : 1);
  b.part(
    'tail',
    'torso',
    [-0.154, 0.168, 0],
    (s) => {
      for (let i = -4; i <= 4; i++) {
        const f = i / 4,
          w = Math.abs(f),
          q = 0.18 + (length - 0.18) * (1 - w * w * 0.126),
          y = 0.167 - (q - 0.18) * 0.36;
        const base: V3 = [-0.136, 0.165 - 0.028 * w, 0.052 * f],
          tip: V3 = [-q, y - 0.019 * w, 0.109 * f];
        s.lock(base, tip, 0.057, [-0.32, 1, f * 0.16], p.rump, p.rump, true);
        if (bird.tailPattern && s.fine) {
          for (let n = bird.terminalBand?1:0; n < 2; n++) {
            const k = 0.4 + 0.32 * n;
            const stripeAt = (t: number): V3 => [
              base[0] * (1 - t) + tip[0] * t,
              base[1] * (1 - t) + tip[1] * t + 0.014,
              base[2] * (1 - t) + tip[2] * t,
            ];
            s.lock(stripeAt(k + 0.09), stripeAt(k - 0.016), 0.034, [-0.1, 1, 0.09 * f], bird.tailPattern);
          }
        }
      }
    },
    { tag },
  );
}

export function flightBird(bird: Bird): RigSpec {
  return {
    size: bird.size,
    len: bird.length,
    wingspan: openWings(bird.wing),
    young: bird.young ?? 0.44,
    female: bird.female ?? 0.98,
    sitter: bird.sitter,
    plan: {
      ...BIRD,
      headDown: -0.895,
      oneLeg: 0,
      bob: 0.13,
      walkNeck: 0,
      neckMax: 2.95,
      shy: 0.27,
      look: 1.39,
      stride: 0.91,
      gape: 0.305,
      pose: (j, c) => {
        flightPose(j, c, bird.beat, bird.glide);
        if (bird.wing)
          for (const n of j.rig.wings) {
            const hand = j.at(j.rig.parts[n].side > 0 ? 'handR' : 'handL');
            j.sx[hand] = 1 + (bird.wing - 1) * c.p.flight;
          }
        bird.pose?.(j, c);
      },
    },
    build(b) {
      const p = { ...bird.colors(b), ...bird.markings?.(b) },
        tag = (b.v.young ? 'chick' : 'adult') + (b.v.male ? 'm' : 'f');
      branchBird(b, p, tag, !!bird.toes);
      if (bird.tail >= 0.6) macawTail(b, p);
      else foldedTail(b, p, bird, tag);
      bird.face(b, p, tag);
    },
  };
}

export function eye(s: Shape, x: number, y: number, r: number, color: string, pupil = 0.6) {
  s.gaze(x, y, r, color).gaze(x + r * 0.04, y, r * pupil);
}
function parrot(kind: 'hyacinth' | 'cockatoo' | 'lorikeet'): RigSpec {
  const blue = kind === 'hyacinth',
    white = kind === 'cockatoo';
  return flightBird({
    size: blue ? 0.26 : white ? 0.18 : 0.15,
    length: blue ? 0.89 : white ? 0.64 : 0.742,
    tail: blue ? 0.605 : white ? 0.361 : 0.491,
    toes: true,
    beat: blue ? 2.84 : white ? 3.63 : 5.56,
    wing: blue ? 1.1 : white ? 0.99 : 0.92,
    colors: () =>
      blue
        ? coat('#173087', '#2443B2', '#1D3193', '#2647B3', '#2646B1', '#132478', '#111847', '#0B246F', '#112891', '#463E49')
        : white
          ? coat('#EEEADD', '#FEFAF0', '#EBDFAE', snow, '#F5F5EC', '#E4E2D8', '#C8BFB2', chalk, '#EBDCA9', slate)
          : coat('#23713B', '#F57722', '#28549E', '#218848', '#5C9837', '#297E45', '#063E46', '#0C5666', '#5B9F37', slate),
    face(b, p, tag) {
      const chick = b.v.young;
      b.part(
        'head',
        'neck',
        [0.079, 0.361, 0],
        (s) => {
          const eyes = blue ? gold : white ? '#8BA6AF' : '#EE7534';
          const hood = blue ? '#2B46BC' : white ? snow : '#234280';
          const cheek = blue ? '#1B329B' : white ? chalk : '#11307E';
          s.hull(
            [
              [-0.016, 0.394, 0.301, 0.037],
              [0.028, 0.448, 0.286, 0.079],
              [0.092, 0.48, 0.269, 0.099],
              [0.158, 0.461, 0.291, 0.09],
              [0.199, 0.427, 0.317, 0.068],
              [0.211, 0.39, 0.346, 0.047],
            ],
            shade(hood, cheek, cheek, 77, 129),
            { seg: 9 },
          );
          if (blue) {
            s.stamp(
              [
                [0.116, 0.33],
                [0.144, 0.345],
                [0.185, 0.348],
                [0.208, 0.327],
                [0.192, 0.302],
                [0.157, 0.31],
                [0.126, 0.317],
              ],
              gold,
              { eps: 0.0033 },
            );
            s.stamp(blot(0.126, 0.381, 0.021, 9, 0.035), gold, { eps: 0.003 });
          } else if (!white) {
            for (const side of [-1, 1]) {
              for (let i = -3; i <= 3; i++)
                s.lock(
                  [0.033, 0.409, 0.074 * side],
                  [0.033 + i * 0.012, 0.342 - i * 0.004, 0.098 * side],
                  0.011,
                  [0.02, 0, side],
                  '#4A75AA',
                  '#4E7DDE',
                );
              s.lock([-0.004, 0.387, side * 0.046], [-0.052, 0.313, side * 0.06], 0.062, [0, 0.165, side], '#BDCA3B', '#D9E749', true);
            }
          } else if (s.fine) {
            s.stamp(blot(0.109, 0.329, 0.036, 8, 0.033, 1.4, 0.77), '#F0D993', { eps: 0.0027 });
          }
          eye(s, 0.126, 0.382, blue ? 0.012 : 0.015, chick ? '#67494A' : eyes, blue ? 0.85 : white ? 0.8 : 0.56);
          const tip = blue ? 0.302 : white ? 0.274 : 0.254;
          const k = blue ? 0.258 : white ? 0.281 : 0.299;
          const upper = blue ? '#2F3037' : white ? '#54525B' : chick ? slate : '#F5501B';
          const hook = blue || white ? '#1C1C22' : '#D93516';
          s.hull(
            [
              [0.177, 0.396, 0.342, 0.056],
              [0.201, 0.417, 0.325, 0.068],
              [tip - 0.04, 0.398, 0.333, 0.056],
              [tip - 0.011, 0.365, 0.316, 0.041],
              [tip, 0.339, k + 0.021, 0.015],
            ],
            bands(upper, upper, hook, blue || white ? '#25242B' : '#EE511D'),
            { seg: 8 },
          );
          s.stamp(blot(0.204, 0.398, 0.006, 6, 0.02, 1.37, 0.72), ink, { last: true, eps: 0.002 });
          s.limb(
            [
              [tip - 0.014, 0.345, 0.018, 0.032],
              [tip - 0.006, 0.323, 0.016, 0.023],
              [tip - 0.008, k + 0.017, 0.01, 0.012],
              [tip - 0.019, k, 0.002, 0.002],
            ],
            hook,
            { seg: 6 },
          );
        },
        { tag },
      );
      b.part('jaw', 'head', [0.171, 0.338, 0], (s) => {
        s.hull(
          [
            [0.159, 0.334, 0.299, 0.04],
            [0.196, 0.344, 0.28, 0.056],
            [blue ? 0.254 : 0.229, 0.342, 0.303, 0.038],
            [blue ? 0.281 : 0.24, 0.338, 0.325, 0.015],
          ],
          blue || white ? ink : '#DF4919',
          { seg: 6 },
        );
      });
      if (white)
        b.part('crest', 'head', [0.089, 0.455, 0], (s) => {
          for (let i = -4; i <= 4; i++) {
            const k = Math.abs(i) / 4,
              z = 0.009 * i;
            s.lock([0.151, 0.455, z], [-0.116 + 0.044 * k, 0.497 - 0.032 * k, z * 1.7], 0.059, [0.041, 1, 0.34 * i], chalk, '#FFD632', true);
            if (s.fine && i % 2 === 0)
              s.lock([0.12, 0.45, z], [-0.086, 0.512 - 0.026 * k, z * 1.83], 0.045, [0.046, 1, 0.26 * i], '#F9D539', '#EFBE11');
          }
        });
      b.muzzle = [blue ? 0.295 : white ? 0.266 : 0.246, blue ? 0.258 : white ? 0.281 : 0.299];
    },
    pose: white
      ? (j, c) => {
          const attention = Math.max(c.p.fan, c.p.jaw, c.act === 'roar' ? 1 : 0, 0.82 * Math.max(0, Math.sin(1.21 * c.t + c.seed * 5)) ** 8);
          j.rz[j.at('crest')] = -0.06 - 1.04 * attention * (1 - 0.92 * c.p.flight);
        }
      : undefined,
  });
}

function fruitBird(hornbill: boolean): RigSpec {
  const dark = '#19202A',
    pale = '#FFF8D8';
  return flightBird({
    size: hornbill ? 0.271 : 0.186,
    length: hornbill ? 0.967 : 0.854,
    tail: hornbill ? 0.477 : 0.375,
    toes: !hornbill,
    glide: hornbill ? 0.72 : 0.42,
    beat: hornbill ? 2.36 : 3.46,
    wing: hornbill ? 1.21 : 1.01,
    colors: () =>
      coat(
        dark,
        pale,
        hornbill ? chalk : '#D4301F',
        '#161924',
        '#222831',
        '#111623',
        '#12202A',
        '#0D1922',
        hornbill ? chalk : ink,
        hornbill ? '#656566' : '#6487A6',
      ),
    tailPattern: hornbill ? ink : undefined,
    face(b, p, tag) {
      const m = b.v.male,
        young = b.v.young;
      b.part(
        'head',
        'neck',
        [0.066, 0.355, 0],
        (s) => {
          s.hull(
            [
              [-0.013, 0.38, 0.294, 0.034],
              [0.027, 0.434, 0.273, 0.078],
              [0.087, 0.46, 0.256, 0.092],
              [0.142, 0.447, 0.27, 0.086],
              [0.189, 0.41, 0.302, 0.062],
              [0.206, 0.392, 0.348, 0.041],
            ],
            shade(dark, dark, hornbill ? dark : pale, 85, hornbill ? 157 : 94),
            { seg: 9 },
          );
          if (!hornbill) {
            s.stamp(blot(0.125, 0.38, 0.039, 11, 0.05, 1.14, 0.89), ochre, { eps: 0.0028 });
            s.stamp(blot(0.13, 0.378, 0.024, 9, 0.01), '#57AFD4', { eps: 0.0038 });
            s.stamp(
              stripe(
                [
                  [0.172, 0.357],
                  [0.125, 0.309],
                  [0.096, 0.3],
                ],
                [0.013, 0.021, 0.012],
              ),
              pale,
              { eps: 0.0046 },
            );
          } else {
            s.stamp(blot(0.135, 0.373, 0.021, 9, 0.02, 1.51, 0.86), m ? '#512825' : '#BEC6CC', { eps: 0.0028 });
          }
          eye(s, 0.128, 0.379, hornbill ? 0.016 : 0.013, hornbill ? (m ? '#B03023' : '#CDD8D4') : '#88BDCB', hornbill ? 0.5 : 0.83);
          if (hornbill) {
            // The hollow casque bends up and back. Young birds have only
            // a small ridge above the bill.
            const lift = young ? 0.026 : m ? 0.139 : 0.11;
            s.limb(
              [
                [0.102, 0.428, 0.022, 0.03],
                [0.17, 0.45, 0.038, 0.043],
                [0.237, 0.46, 0.044, 0.037],
                [0.294, 0.456 + 0.36 * lift, 0.028, 0.029],
                [0.318, 0.455 + 0.696 * lift, 0.021, 0.018],
                [0.298, 0.45 + lift, 0.003, 0.003],
              ],
              bands('#F18E15', '#ED8425', '#ED5B15', '#C43511', '#8E2619'),
              { seg: 9 },
            );
            s.hull(
              [
                [0.163, 0.42, 0.343, 0.054],
                [0.226, 0.448, 0.355, 0.059],
                [0.316, 0.436, 0.356, 0.042],
                [0.404, 0.397, 0.338, 0.032],
                [0.467, 0.342, 0.306, 0.014],
                [0.49, 0.293, 0.29, 0.003],
              ],
              bands('#E59041', '#FCC558', '#EEC181', '#FBDE9F', '#D99654'),
              { seg: 8 },
            );
          } else {
            s.hull(
              [
                [0.172, 0.405, 0.332, 0.052],
                [0.204, 0.446, 0.336, 0.058],
                [0.268, 0.462, 0.347, 0.063],
                [0.365, 0.445, 0.35, 0.05],
                [0.433, 0.408, 0.336, 0.035],
                [0.467, 0.369, 0.321, 0.017],
                [0.479, 0.334, 0.31, 0.006],
              ],
              bands(ink, '#FFC126', '#FCB423', '#F58C21', '#EE631A', '#662D1C'),
              { seg: 9 },
            );
            s.stamp(blot(0.426, 0.383, 0.036, 9, 0.04, 1.22, 0.99), '#271D23', { last: true, eps: 0.0036 });
            s.stamp(
              stripe(
                [
                  [0.217, 0.348],
                  [0.318, 0.36],
                  [0.404, 0.349],
                ],
                [0.002, 0.003, 0.002],
              ),
              '#AB4517',
              { last: true, eps: 0.003 },
            );
          }
        },
        { tag },
      );
      b.part('jaw', 'head', [0.178, 0.342, 0], (s) => {
        s.hull(
          [
            [0.163, 0.342, 0.297, 0.045],
            [0.215, 0.343, 0.287, 0.054],
            [0.294, 0.354, 0.296, 0.046],
            [0.398, 0.345, 0.309, 0.026],
            [0.451, 0.322, 0.314, 0.009],
          ],
          hornbill ? '#DCA251' : bands('#422F28', '#EF6B1F', '#E95016', '#B63B16'),
          { seg: 7 },
        );
      });
      b.muzzle = hornbill ? [0.49, 0.29] : [0.479, 0.31];
    },
  });
}

function kingfisher(laughing: boolean): RigSpec {
  const crown = laughing ? '#C3A77C' : '#126D9A',
    mask = laughing ? '#3F2E29' : '#0A4B6C';
  const edge = laughing ? '#7CACCD' : '#1FAAA8',
    gape = laughing ? '#D9B88C' : '#232027';
  return flightBird({
    size: laughing ? 0.16 : 0.15,
    length: laughing ? 0.757 : 0.787,
    tail: laughing ? 0.408 : 0.272,
    beat: laughing ? 3.54 : 6.13,
    wing: laughing ? 1 : 0.84,
    tailPattern: laughing ? ink : undefined,
    colors: (b) =>
      laughing
        ? coat('#806347', chalk, '#E1BE94', '#7E624E', '#644539', '#527D92', '#382725', '#26384F', '#B27140', '#6F6562')
        : coat(
            '#0A9CCC',
            '#EC8230',
            '#CF6621',
            '#137997',
            '#178BA8',
            '#114467',
            '#0D3956',
            '#184759',
            '#19A0B8',
            b.v.young ? '#866052' : '#CE4625',
          ),
    face(b, p, tag) {
      const tip = laughing ? 0.349 : 0.42;
      b.part(
        'head',
        'neck',
        [0.074, 0.368, 0],
        (s) => {
          s.hull(
            [
              [-0.056, 0.404, 0.327, 0.021],
              [-0.007, 0.457, 0.298, 0.068],
              [0.055, 0.47, 0.272, 0.094],
              [0.117, 0.46, 0.283, 0.097],
              [0.171, 0.433, 0.305, 0.078],
              [0.218, 0.394, 0.333, 0.042],
            ],
            shade(crown, laughing ? chalk : orange, chalk, 63, 105),
            { seg: 10 },
          );
          s.stamp(
            [
              [-0.008, 0.364],
              [0.031, 0.39],
              [0.104, 0.394],
              [0.178, 0.389],
              [0.202, 0.369],
              [0.104, 0.362],
              [0.054, 0.35],
              [0.021, 0.353],
            ],
            mask,
            { eps: 0.003 },
          );
          s.stamp(
            stripe(
              [
                [0.004, 0.414],
                [0.094, 0.41],
                [0.159, 0.397],
              ],
              [0.006, 0.012, 0.004],
            ),
            laughing ? chalk : edge,
            { eps: 0.004 },
          );
          if (laughing) {
            for (const side of [-1, 1])
              for (let i = 0; i < 6; i++) {
                s.lock(
                  [0.065, 0.449, 0.013 * i * side],
                  [-0.062, 0.446 + i * 0.003, 0.015 * i * side],
                  0.032,
                  [-0.16, 1, 0.18 * i * side],
                  crown,
                  i % 2 ? mask : crown,
                );
              }
          } else {
            s.stamp(blot(0.061, 0.337, 0.024, 8, 0.05, 1.86, 0.7), chalk, { eps: 0.0045 });
            if (s.fine)
              for (let i = 0; i < 7; i++)
                s.stamp(
                  stripe(
                    [
                      [0.007 + 0.018 * i, 0.431],
                      [0.017 + 0.018 * i, 0.414],
                    ],
                    [0.003, 0.001],
                  ),
                  '#46C1CB',
                  { eps: 0.004 },
                );
          }
          eye(s, 0.126, 0.381, 0.015, laughing ? '#744B33' : '#44332C', 0.78);
          s.hull(
            [
              [0.177, 0.385, 0.333, 0.044],
              [0.208, 0.413, 0.353, 0.051],
              [0.253, 0.401, 0.359, 0.039],
              [tip - 0.021, 0.365, 0.35, 0.014],
              [tip, 0.354, 0.349, 0.002],
            ],
            shade('#574D49', '#292124', ink, 35, 130),
            { seg: 7 },
          );
        },
        { tag },
      );
      b.part(
        'jaw',
        'head',
        [0.178, 0.341, 0],
        (s) => {
          s.hull(
            [
              [0.165, 0.348, 0.306, 0.044],
              [0.197, 0.354, 0.314, 0.043],
              [0.256, 0.355, 0.321, 0.03],
              [tip - 0.007, 0.354, 0.346, 0.005],
            ],
            laughing ? gape : b.v.male ? ink : '#E46433',
            { seg: 6 },
          );
        },
        { tag },
      );
      b.muzzle = [tip, 0.346];
    },
  });
}

function hunter(eagle: boolean): RigSpec {
  const brown = '#503728',
    umber = '#342620',
    blueGray = '#4A5764',
    lead = '#2A303E';
  return flightBird({
    size: eagle ? 0.29 : 0.182,
    length: eagle ? 0.694 : 0.707,
    tail: eagle ? 0.392 : 0.456,
    beat: eagle ? 2.28 : 4.24,
    toes: false,
    glide: eagle ? 0.98 : 0.87,
    wing: eagle ? 1.47 : 1.18,
    female: eagle ? 1.18 : 1.15,
    tailPattern: eagle ? undefined : '#353A42',
    markings: (b) => (eagle ? { collar: b.v.young ? '#76543E' : chalk, broad: true, spots: '#CCA26E' } : { spots: '#A4ACB4' }),
    colors: (b) =>
      eagle
        ? coat(brown, '#51382D', '#412A20', '#4F372F', '#60443A', '#382820', '#271E1C', '#271F20', b.v.young ? '#453324' : chalk, ochre)
        : coat(blueGray, chalk, '#DBBF96', '#575D66', '#546480', '#3B485D', lead, '#485266', '#556276', ochre),
    face(b, p, tag) {
      const young = b.v.young,
        light = eagle && !young,
        cap = eagle ? (light ? snow : '#735544') : lead;
      b.part(
        'head',
        'neck',
        [0.079, 0.364, 0],
        (s) => {
          s.hull(
            [
              [-0.025, 0.404, 0.302, 0.035],
              [0.007, 0.437, 0.274, 0.074],
              [0.065, 0.464, 0.264, 0.093],
              [0.113, 0.46, 0.275, 0.098],
              [0.169, 0.438, 0.31, 0.08],
              [0.202, 0.399, 0.34, 0.046],
            ],
            shade(cap, light ? chalk : eagle ? brown : lead, eagle ? (light ? '#E8E4CA' : umber) : chalk, 54, 103),
            { seg: 10 },
          );
          const iris = light ? '#E2BF68' : eagle ? '#815C39' : '#3C302B';
          if (eagle) {
            for (const side of [-1, 1])
              for (let n = 0; n < 9; n++) {
                const t = n / 8;
                s.lock(
                  [0.144 - 0.159 * t, 0.374, 0.084 * side],
                  [0.158 - 0.207 * t, 0.225 + 0.041 * t, (0.103 - 0.016 * t) * side],
                  0.048,
                  [-0.523 * t, -0.19, side],
                  cap,
                  n % 2 ? cap : light ? '#CDC4B0' : '#49332A',
                );
              }
          } else {
            s.stamp(
              [
                [0.096, 0.382],
                [0.142, 0.365],
                [0.117, 0.3],
                [0.084, 0.28],
                [0.093, 0.324],
              ],
              lead,
              { eps: 0.0034 },
            );
            s.stamp(blot(0.135, 0.381, 0.022, 9, 0.02, 1.1, 1), gold, { eps: 0.0039 });
            s.stamp(
              stripe(
                [
                  [0.034, 0.319],
                  [0.057, 0.345],
                  [0.087, 0.337],
                  [0.08, 0.29],
                ],
                [0.008, 0.025, 0.012, 0.009],
              ),
              chalk,
              { eps: 0.0045 },
            );
          }
          eye(s, 0.133, 0.384, eagle ? 0.016 : 0.015, iris, eagle ? 0.51 : 0.924);
          for (const side of [-1, 1])
            s.lock([0.074, 0.41, 0.083 * side], [0.178, 0.398, 0.078 * side], 0.019, [0.102, 0.8, 0.87 * side], cap, cap, true);
          const tip = eagle ? 0.302 : 0.251,
            bill = light ? '#F3B526' : '#3F4146';
          s.hull(
            [
              [0.157, 0.405, 0.335, 0.043],
              [0.188, 0.414, 0.339, 0.063],
              [0.217, 0.399, 0.348, 0.048],
              [tip - 0.013, 0.382, 0.342, 0.028],
              [tip, 0.345, 0.309, 0.013],
            ],
            bands(ochre, light ? gold : eagle ? '#755A31' : '#BDAD66', bill, bill),
            { seg: 8 },
          );
          s.stamp(blot(0.205, 0.383, 0.005, 6, 0.01, 1.35, 0.67), '#632F21', { last: true, eps: 0.0024 });
          s.limb(
            [
              [tip - 0.014, 0.36, 0.018, 0.024],
              [tip - 0.005, 0.336, 0.014, 0.019],
              [tip - 0.01, 0.313, 0.009, 0.01],
              [tip - 0.017, 0.295, 0.002, 0.002],
            ],
            light ? '#8B4C21' : ink,
            { seg: 6 },
          );
        },
        { tag },
      );
      b.part(
        'jaw',
        'head',
        [0.173, 0.342, 0],
        (s) => {
          s.hull(
            [
              [0.152, 0.339, 0.312, 0.04],
              [0.206, 0.348, 0.309, 0.05],
              [eagle ? 0.257 : 0.231, 0.343, 0.327, 0.016],
            ],
            light ? '#C8801D' : ink,
            { seg: 6 },
          );
        },
        { tag },
      );
      if (!eagle)
        b.part('barring', 'torso', [0.05, 0.172, 0], (s) => {
          for (const side of [-1, 1])
            for (let j = 0; j < 5; j++) {
              const y = 0.145 + 0.021 * j,
                x = 0.12 + 0.011 * j;
              s.jointed(
                [
                  [x - 0.032, y - 0.012, side * 0.092],
                  [x - 0.012, y, side * 0.067],
                  [x, y + 0.016, side * 0.048],
                ],
                [0.002, 0.005, 0.002],
                lead,
                3,
              );
            }
        });
      b.muzzle = [eagle ? 0.29 : 0.239, 0.295];
    },
  });
}

// Forward-facing eyes sit on separate facial discs. The pads shelter
// a hooked beak. The eagle-owl has a pair of dark ear tufts.
function owl(kind: 'snowy_owl' | 'barn_owl' | 'eagle_owl'): RigSpec {
  const snowBird = kind === 'snowy_owl',
    barn = kind === 'barn_owl';
  return flightBird({
    size: snowBird ? 0.215 : barn ? 0.156 : 0.233,
    length: 0.616,
    tail: snowBird ? 0.318 : barn ? 0.343 : 0.342,
    beat: barn ? 3.16 : 2.8,
    // Select the forward glance in the field guide, where a side view
    // would hide both eyes behind the thick rim of the facial disc.
    sitter: (c) => {
      c.t = (Math.PI - c.seed) / 0.71;
      c.p.hyaw = 0.48;
    },
    female: 1.09,
    glide: 0.74,
    wing: barn ? 1.06 : 1.17,
    toes: true,
    markings: (b) => ({
      broad: true,
      bars: snowBird ? (b.v.male && !b.v.young ? undefined : '#575053') : barn ? '#754B38' : '#3B261D',
      spots: barn ? snow : undefined,
    }),
    colors: (b) => {
      const pale = snowBird && b.v.male && !b.v.young;
      return snowBird
        ? coat('#DAD8D1', snow, chalk, snow, pale ? chalk : '#D3CEC3', chalk, '#A39D94', chalk, chalk, '#E2DCCD')
        : barn
          ? coat('#BC834A', chalk, '#E5CFAB', '#C89D61', '#A88256', '#99623E', '#6B4B34', '#DABE8A', '#BC9765', '#9D846C')
          : coat('#775032', '#CB935F', '#996A41', '#86522C', '#CAA068', '#60412B', '#372717', '#A8815C', '#805433', '#ACA286');
    },
    face(b, p, tag) {
      const skull = snowBird ? snow : barn ? '#C99359' : '#845331';
      const rim = snowBird ? '#DDDBD6' : barn ? '#87512C' : '#492F20';
      const pupil = snowBird ? gold : barn ? '#261D1C' : '#F88B1A';
      const disc = snowBird ? chalk : barn ? snow : '#D1A77A';
      b.part(
        'head',
        'neck',
        [0.061, 0.368, 0],
        (s) => {
          s.hull(
            [
              [-0.064, 0.429, 0.323, 0.041],
              [-0.021, 0.474, 0.272, 0.095],
              [0.046, 0.5, 0.248, 0.127],
              [0.117, 0.49, 0.259, 0.121],
              [0.166, 0.451, 0.279, 0.099],
              [0.196, 0.413, 0.316, 0.069],
            ],
            shade(skull, skull, p.breast, 58, 112),
            { seg: 10 },
          );
          for (const q of [-1, 1]) {
            const cz = 0.057 * q;
            s.hull(
              [
                [0.097, 0.445, 0.291, 0.033],
                [0.137, 0.46, 0.27, 0.065],
                [0.17, 0.464, 0.279, 0.068],
                [0.187, 0.437, 0.312, 0.053],
                [0.194, 0.404, 0.347, 0.038],
              ],
              bands(rim, rim, disc, disc),
              { z: [cz, cz, cz, cz, cz], seg: 9 },
            );
            s.stamp(blot(cz, 0.381, 0.034, 10, 0.042, 1.09, 1), snowBird ? '#AD9E85' : barn ? '#D7BB96' : '#51362B', {
              from: 'front',
              last: true,
              eps: 0.0026,
            });
            s.frontEye(cz, 0.381, barn ? 0.021 : 0.025, pupil, barn ? 0.019 : 0.014);
            s.lock([0.197, 0.397, q * 0.012], [0.157, 0.448, q * 0.113], 0.026, [1, 0.65, q * 0.1], disc, skull, true);
            if (!snowBird && !barn) {
              for (let i = 0; i < 5; i++)
                s.lock(
                  [0.154 - 0.009 * i, 0.415 + 0.006 * i, (0.036 + 0.012 * i) * q],
                  [0.079 - 0.018 * i, 0.501 + 0.01 * i, (0.116 + 0.008 * i) * q],
                  0.034,
                  [1, 0.24, q * 0.44],
                  i % 2 ? '#B98559' : rim,
                  '#361E11',
                );
            }
          }
          s.limb(
            [
              [0.165, 0.383, 0.024, 0.018],
              [0.205, 0.349, 0.019, 0.016],
              [0.224, 0.323, 0.011, 0.012],
              [0.213, 0.295, 0.002, 0.002],
            ],
            barn ? '#D49A61' : ink,
            { seg: 6 },
          );
        },
        { tag },
      );
      b.muzzle = [0.218, 0.308];
    },
    pose: (j, c) => {
      if (c.act === 'perch' || c.act === 'idle') {
        const lift = 0.19 * (1 - c.p.flight);
        j.rz[0] += lift;
        j.rz[j.rig.head] -= lift;
        j.ry[j.rig.head] += 0.59 * Math.tanh(Math.cos(c.t * 0.71 + c.seed) * 4.16);
      }
    },
  });
}

export const FOREST_BIRDS = {
  hyacinth: parrot('hyacinth'),
  cockatoo: parrot('cockatoo'),
  lorikeet: parrot('lorikeet'),
  toucan: fruitBird(false),
  hornbill: fruitBird(true),
  kookaburra: kingfisher(true),
  kingfisher: kingfisher(false),
  bald_eagle: hunter(true),
  peregrine: hunter(false),
  barn_owl: owl('barn_owl'),
  snowy_owl: owl('snowy_owl'),
  eagle_owl: owl('eagle_owl'),
  great_grey_owl: greatGreyOwl(),
} satisfies Record<(typeof FOREST_BIRD_IDS)[number] | 'great_grey_owl', RigSpec>;

// Strix nebulosa. There are no ear tufts. The small yellow eyes sit
// inside concentric rings on a very large, flat facial disc.
function greatGreyOwl():RigSpec{
  return flightBird({
    size:.235,length:.702,tail:.419,beat:2.473,wing:1.25,glide:.886,female:1.14,toes:true,
    sitter(c){ c.t=(Math.PI-c.seed)/.69;c.p.hyaw=.41; },
    markings:()=>({broad:true,bars:'#3F3936',streaks:'#6D665D'}),
    colors:b=>b.v.young
      ?coat('#93867C','#D5C8AF','#D6C8B4','#9B907D','#BCAF9F','#867566','#554D43','#D8CEB6','#897E6F','#DCD2BB')
      :coat('#67605D','#B1ABA1','#B8AC98','#7B7670','#C4BCAC','#696562','#373430','#B7B3A8','#817B73','#C7BBA9'),
    face(b,p,tag){
      const chick=b.v.young,cap=chick?'#9D9082':'#68635E',pale=chick?'#E9D9BC':'#DAD6CB';
      b.part('head','neck',[.048,.375,0],s=>{
        s.grain=.000003;
        // A single broad oval keeps the two discs continuous across
        // the bridge of the beak, even when seen edge on.
        s.hull([[-.091,.433,.301,.062],[-.049,.49,.244,.12],[.044,.512,.225,.148],
          [.14,.506,.23,.152],[.178,.493,.25,.138],[.193,.466,.279,.118],
          [.202,.443,.307,.092],[.205,.417,.337,.062]],
          bands(cap,cap,cap,'#726E68','#AAA69E','#918D87','#77736C'),{seg:10});
        for(const side of [-1,1]){
          const d=side*.056;
          // Feathers catch the light along broken arcs on the disc.
          const rows=s.detail>1?6:2;
          for(let j=0;j<rows;j++){
            const t=j/(rows-1),segments=s.detail>1?24:9;
            for(let i=0;i<segments;i++){
              const a=(i/segments-.5)*4.29,h=.003*Math.sin(i*4.73+j);
              const at=(w:number,r:number):[number,number]=>[
                d+side*(.04+.042*t+r+h)*Math.cos(a+w),.378+(.043+.069*t+r+h)*Math.sin(a+w)];
              const q=4.29/segments;
              s.stamp([at(0,0),at(q,0),at(q*.62,.006),at(.1*q,.005)],j%2?'#645F57':pale,
                {from:'front',last:true,eps:.0015,crumb:3e-7});
            }
          }
          s.stamp(blot(d,.378,.032,9,.05,1.12,1.07),ink,{from:'front',last:true,eps:.002});
          s.frontEye(d,.378,.019,gold,.011);
          s.lock([.21,.396,.012*side],[.193,.433,.11*side],.022,[1,.37,.17*side],pale,cap,true);
          s.lock([.194,.377,.013*side],[.21,.317,.066*side],.028,[1,.08,.22*side],snow,pale,true);
        }
        s.limb([[.171,.353,.037,.024],[.213,.345,.023,.019],
          [.236,.317,.012,.014],[.227,.296,.002,.002]],bands('#C99941','#EABE57','#F6DA7D'),{seg:6});
      },{tag});
      b.muzzle=[.228,.304];
    },
    pose(j,c){
      if(c.act!=='perch'&&c.act!=='idle')return;
      const lift=.243*(1-c.p.flight),look=c.t*.69+c.seed;
      j.rz[0]+=lift;
      j.rz[j.rig.head]-=lift;
      j.ry[j.rig.head]+=.698*Math.tanh(Math.cos(look)*3.8);
      j.rx[j.rig.head]+=.12*Math.sin(look*2.1);
    }
  });
}
