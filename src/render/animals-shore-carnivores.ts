import { pawLeg } from './animals-limbs.ts';
import { bands, blot, nosePad, shade, stripe } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const ink = '#211D21',
  coal = '#332A29',
  cream = '#F9EDD6';
/** Russet pack hunter and long-eared insect hunter. Thin legs on the fox,
 * a heavy brush on the dog, and a pale chin on both. */
function canid(fox: boolean): RigSpec {
  return {
    size: fox ? 0.22 : 0.36,
    len: fox ? 1.597 : 1.624,
    young: 0.37,
    female: fox ? 0.98 : 0.91,
    plan: {
      walk: 'trot',
      run: 'gallop',
      sleep: ['curl', 'side'],
      sit: 'dog',
      eat: 'gnaw',
      voice: 'howl',
      tail: 'sway',
      tailRun: 0.67,
      tailRest: 0.21,
      headDown: -0.81,
      stoop: [0.59, 0.13],
      walkNeck: -0.32,
      runNeck: -0.35,
      neckMax: 1.71,
      pose(j, c) {
        if (fox) {
          // A listening fox swivels one ear towards the sound and tips
          // its head. The two ears pick up a sound at slightly different times.
          const listen = (1 - c.p.still) * (1 - c.mv);
          for (const n of j.rig.ears) {
            j.ry[n] += listen * 0.34 * Math.cos(c.t * 2.224 + j.rig.parts[n].side + c.seed * 7);
            j.rz[n] += listen * 0.151 * Math.sin(c.t * 3.4 + j.rig.parts[n].side);
          }
          j.rx[j.rig.head] += listen * 0.174 * Math.sin(c.t * 1.33);
        }
      },
    },
    build(b) {
      const young = b.v.young,
        tag = young ? 'pup' : '';
      const back = fox ? '#675952' : young ? '#8C593E' : '#9B401E',
        flank = fox ? '#B5986F' : young ? '#C2814C' : '#CE6027',
        chest = fox ? '#EACF93' : '#F7D9AD';
      const legs = fox ? coal : flank,
        foot = fox ? ink : '#D8945E',
        coat = shade(back, flank, chest, 56, 117),
        h = fox ? 0.457 : 0.504;
      b.part(
        'torso',
        null,
        [0, h, 0],
        (s) => {
          const width = fox ? 0.884 : 1;
          s.hull(
            [
              [-0.425, h + 0.074, h - 0.074, 0.072],
              [-0.326, h + 0.144, h - 0.096, 0.13 * width],
              [-0.153, h + 0.141, h - 0.118, 0.142 * width],
              [0.069, h + 0.158, h - 0.171, 0.153 * width],
              [0.241, h + 0.181, h - 0.194, 0.162 * width],
              [0.332, h + 0.153, h - 0.15, 0.134 * width],
              [0.394, h + 0.056, h - 0.067, 0.08],
            ],
            coat,
            { seg: 10 },
          );
          if (fox) {
            for (let i = 0; i < 8; i++) {
              const x = -0.351 + 0.087 * i;
              s.stamp(
                stripe(
                  [
                    [x, h + 0.061],
                    [x + 0.086, h + 0.129],
                    [x + 0.139, h + 0.147],
                  ],
                  [0.001, 0.009, 0.002],
                ),
                '#8A7661',
              );
            }
          }
        },
        { tag },
      );
      b.part(
        'neck',
        'torso',
        [0.264, h + 0.043, 0],
        (s) => {
          s.limb(
            [
              [0.198, h + 0.019, 0.17, 0.146],
              [0.332, h + 0.098, 0.158, 0.145],
              [0.399, h + 0.148, 0.135, 0.129],
              [0.465, h + 0.17, 0.106, 0.101],
            ],
            shade(back, flank, chest, 53, 106),
            { seg: 9 },
          );
          for (const d of [-1, 1])
            for (let k = 0; k < 9; k++) {
              const x = 0.281 + 0.021 * k;
              s.lock(
                [x, h + 0.113, 0.086 * d],
                [x - 0.101, h - 0.009 + (k % 4) * 0.024, 0.143 * d],
                0.076,
                [0.49, 0, d],
                flank,
                k % 3 === 0 ? chest : flank,
              );
            }
        },
        { tag },
      );
      const hy = h + 0.203,
        nose = fox ? 0.684 : 0.754;
      b.part(
        'head',
        'neck',
        [0.439, hy, 0],
        (s) => {
          s.hull(
            [
              [0.356, hy + 0.064, hy - 0.073, 0.087],
              [0.439, hy + 0.127, hy - 0.123, 0.122],
              [0.526, hy + 0.123, hy - 0.114, 0.113],
              [0.581, hy + 0.054, hy - 0.092, 0.075],
              [nose - 0.035, hy + 0.004, hy - 0.085, fox ? 0.041 : 0.059],
              [nose, hy - 0.025, hy - 0.071, 0.035],
            ],
            shade(flank, flank, chest, 49, 106),
            { seg: 9 },
          );
          if (fox) {
            s.stamp(
              [
                [0.394, hy + 0.063],
                [0.493, hy + 0.074],
                [0.562, hy + 0.064],
                [0.648, hy - 0.001],
                [0.689, hy - 0.061],
                [0.59, hy - 0.049],
                [0.505, hy - 0.009],
                [0.455, hy - 0.027],
              ],
              coal,
            );
            s.stamp(
              stripe(
                [
                  [0.417, hy + 0.073],
                  [0.515, hy + 0.098],
                  [0.594, hy + 0.052],
                ],
                [0.004, 0.023, 0.008],
              ),
              cream,
            );
            s.stamp(
              stripe(
                [
                  [0.435, hy - 0.04],
                  [0.502, hy - 0.02],
                  [0.582, hy - 0.072],
                ],
                [0.004, 0.025, 0.005],
              ),
              cream,
            );
          } else {
            s.stamp(blot(0.545, hy + 0.029, 0.032, 8, 0.142, 1.68, 0.96), back);
            s.stamp(blot(0.543, hy + 0.075, 0.021, 7, 0.05, 1.55, 0.69), '#FFCB83');
            s.stamp(
              stripe(
                [
                  [0.474, hy - 0.051],
                  [0.538, hy - 0.096],
                  [0.733, hy - 0.073],
                ],
                [0.004, 0.04, 0.009],
              ),
              chest,
            );
          }
          s.gaze(0.548, hy + 0.031, young ? 0.027 : 0.022, '#AB662C').gaze(0.551, hy + 0.03, young ? 0.022 : 0.018);
          nosePad(s, nose - 0.002, hy - 0.039, fox ? 0.031 : 0.045);
          for (const d of [-1, 1])
            for (let i = 0; i < 5; i++)
              s.lock(
                [0.49 - i * 0.008, hy - 0.03, 0.104 * d],
                [0.341 - i * 0.01, hy - 0.094 + 0.033 * i, 0.133 * d],
                0.059,
                [0.41, 0, d],
                i > 2 ? flank : chest,
              );
          s.stamp(
            stripe(
              [
                [0.543, hy - 0.065],
                [0.606, hy - 0.081],
                [nose - 0.017, hy - 0.064],
              ],
              [0.003, 0.009, 0.002],
            ),
            ink,
          );
        },
        { tag },
      );
      b.part('jaw', 'head', [0.511, hy - 0.081, 0], (s) =>
        s.limb(
          [
            [0.475, hy - 0.091, 0.044, 0.083],
            [0.588, hy - 0.095, 0.029, 0.058],
            [nose - 0.011, hy - 0.077, 0.018, 0.029],
          ],
          shade('#86352E', chest, chest, 58),
        ),
      );
      b.pair(
        'ear',
        'head',
        [0.454, hy + 0.078, 0.073],
        (s) => {
          const top = hy + (fox ? (young ? 0.341 : 0.302) : 0.208);
          s.leaf(
            [0.443, hy + 0.058, 0.071],
            [fox ? 0.392 : 0.411, top, fox ? 0.238 : 0.143],
            fox ? 0.184 : 0.124,
            [0.882, 0.15, 0.585],
            fox ? coal : back,
            fox ? '#E3B984' : '#EDBB89',
            { foot: 0.65, broad: fox ? 0.57 : 0.52, cup: fox ? 0.053 : 0.037 },
          );
          if (fox)
            s.leaf([0.457, hy + 0.077, 0.093], [0.413, top - 0.057, 0.211], 0.108, [0.958, 0.13, 0.45], '#916B55', '#C5936C', {
              cup: 0.021,
              broad: 0.47,
            });
        },
        { chiral: true, tag },
      );
      b.part(
        'tail',
        'torso',
        [-0.339, h + 0.061, 0],
        (s) =>
          s.limb(
            [
              [-0.299, h + 0.076, 0.054],
              [-0.434, h + 0.064, 0.069],
              [-0.561, h - 0.014, 0.086],
              [-0.632, h - 0.089, 0.095],
            ],
            shade(back, flank, flank, 44),
            { seg: 8 },
          ),
        { tag },
      );
      b.part(
        'tail2',
        'tail',
        [-0.609, h - 0.066, 0],
        (s) => {
          s.limb(
            [
              [-0.574, h - 0.038, 0.088],
              [-0.684, h - 0.146, 0.109],
              [-0.778, h - 0.197, 0.087],
              [-0.857, h - 0.218, 0.064],
              [-0.908, h - 0.212, 0.017],
            ],
            bands(fox ? back : flank, coal, ink, coal),
            { seg: 9 },
          );
          for (const d of [-1, 1])
            for (let i = 0; i < 7; i++)
              s.lock(
                [-0.674 - i * 0.022, h - 0.141, 0.046 * d],
                [-0.782 - 0.021 * i, h - 0.225 + 0.039 * Math.cos(i * 5.34), 0.046 * d],
                0.069,
                [0, 0, d],
                coal,
                ink,
              );
        },
        { tag },
      );
      const z = fox ? 0.079 : 0.091,
        k = fox ? 0.88 : 1;
      pawLeg(b, 'front', {
        x: 0.253,
        y: h - 0.016,
        k: h * 0.542,
        z,
        top: 0.101 * k,
        arm: 0.047 * k,
        bone: 0.024 * k,
        paw: 0.043 * k,
        toe: 1.62,
        up: bands(flank, flank, legs, legs),
        low: bands(legs, legs, foot),
        toes: foot,
        tag,
      });
      pawLeg(b, 'hind', {
        x: -0.274,
        y: h + 0.002,
        k: h * 0.393,
        z,
        top: 0.137 * k,
        arm: 0.056 * k,
        bone: 0.027 * k,
        paw: 0.043 * k,
        toe: 1.63,
        up: bands(flank, flank, flank, legs),
        low: bands(legs, legs, foot),
        toes: foot,
        back: 0.11,
        foot: -0.038,
        tag,
      });
      b.muzzle = [nose, hy - 0.062];
    },
  };
}

export const SHORE_CARNIVORES = {
  dhole: canid(false),
  bat_eared_fox: canid(true),
  wolverine: forager('wolverine'),
  coati: forager('coati'),
  skunk: forager('skunk'),
};

type Forager = 'coati' | 'skunk' | 'wolverine';
function forager(kind: Forager): RigSpec {
  const coati = kind === 'coati',
    skunk = kind === 'skunk',
    stocky = kind === 'wolverine';
  const h = stocky ? 0.381 : coati ? 0.319 : 0.282,
    width = stocky ? 0.203 : skunk ? 0.184 : 0.15;
  const base = stocky ? '#43312A' : skunk ? '#211D26' : '#874221';
  const side = stocky ? '#603E2E' : skunk ? '#302A33' : '#A86835';
  const light = stocky ? '#D09758' : skunk ? '#F2EDE1' : '#DFB275';
  const foot = coati ? '#492D22' : ink;
  const skin = shade(base, side, foot, 55, 125);
  return {
    size: stocky ? 0.31 : coati ? 0.27 : 0.21,
    len: coati ? 1.822 : stocky ? 1.488 : 1.726,
    young: 0.41,
    female: stocky ? 0.81 : 0.87,
    plan: {
      walk: 'lateral',
      run: 'bound',
      sleep: skunk ? ['curl', 'sternal'] : ['curl', 'side'],
      sit: 'dog',
      eat: 'gnaw',
      tail: 'sway',
      voice: skunk ? 'stamp' : 'roar',
      tailRest: coati ? 0.075 : 0,
      tailRun: skunk ? 0.25 : 0.13,
      tailUp: 0.44,
      walkNeck: -0.274,
      runNeck: -0.148,
      headDown: -0.607,
      stoop: [0.51, 0.15],
      stride: 1.1,
      pose(j, c) {
        if (coati) {
          const n = j.at('snout');
          j.rz[n] = 0.12 * Math.sin(c.t * 6) * (1 - c.p.still);
          j.ry[n] = 0.14 * Math.cos(c.t * 5.48) * (1 - c.p.still);
        }
        if (skunk && c.act === 'roar') {
          j.rz[j.rig.tail[0]] -= 0.32 * c.p.jaw;
        }
      },
    },
    build(b) {
      const deep = stocky ? 0.22 : skunk ? 0.185 : 0.157,
        w = width;
      b.part('torso', null, [0, h, 0], (s) => {
        s.hull(
          [
            [-0.434, h + 0.08, h - 0.07, w * 0.56],
            [-0.354, h + deep * 0.91, h - deep * 0.81, w * 0.87],
            [-0.176, h + deep * 1.04, h - deep, w],
            [0.067, h + deep * 0.98, h - 0.98 * deep, w * 0.991],
            [0.235, h + 0.929 * deep, h - deep * 0.96, w * 0.9],
            [0.356, h + 0.65 * deep, h - deep * 0.57, w * 0.65],
          ],
          skin,
          { seg: 10 },
        );
        if (stocky) {
          s.stamp(
            stripe(
              [
                [-0.43, h + 0.03],
                [-0.316, h + 0.081],
                [-0.124, h + 0.055],
                [0.031, h + 0.053],
                [0.164, h + 0.079],
                [0.303, h + 0.161],
              ],
              [0.014, 0.047, 0.065, 0.048, 0.032, 0.009],
            ),
            light,
          );
          s.stamp(
            [
              [0.051, h - 0.092],
              [0.241, h + 0.012],
              [0.314, h - 0.073],
              [0.189, h - 0.116],
            ],
            base,
          );
        }
        if (skunk)
          for (const d of [-1, 1]) {
            s.stamp(
              stripe(
                [
                  [-0.444, 0.046 * d],
                  [-0.332, 0.096 * d],
                  [-0.163, 0.117 * d],
                  [0.024, 0.103 * d],
                  [0.223, 0.064 * d],
                  [0.35, 0.018 * d],
                ],
                [0.025, 0.057, 0.044, 0.036, 0.039, 0.052],
              ),
              cream,
              { from: 'top' },
            );
            s.stamp(
              stripe(
                [
                  [-0.419, h + 0.031],
                  [-0.296, h + 0.126],
                  [-0.14, h + 0.166],
                  [0.243, h + 0.164],
                ],
                [0.02, 0.033, 0.019, 0.014],
              ),
              cream,
              { side: d as 1 | -1 },
            );
          }
        for (let k = 0; k < 11; k++)
          for (const d of [-1, 1]) {
            const x = -0.317 + 0.057 * k,
              z = d * w * (0.944 + 0.032 * Math.sin(k * 7));
            s.lock([x, h, z * 0.91], [x - 0.062, h - deep * 0.678 + 0.029 * Math.cos(k * 6.94), z * 0.873], 0.083, [0.09, 0.1, d], side, side);
          }
      });
      const y = h + (stocky ? 0.038 : coati ? 0.1 : 0.067),
        x = stocky ? 0.356 : 0.343,
        nose = coati ? 0.696 : stocky ? 0.681 : 0.594;
      b.part('neck', 'torso', [0.208, h, 0], (s) =>
        s.limb(
          [
            [0.153, h, 0.16, 0.136],
            [0.27, h + 0.038, 0.151, 0.134],
            [0.388, y, 0.11, 0.106],
          ],
          skunk ? shade(cream, side, ink, 27) : skin,
          { seg: 8 },
        ),
      );
      const bh = stocky ? 0.155 : 0.119,
        bw = stocky ? 0.143 : 0.101;
      b.part('head', 'neck', [x, y, 0], (s) => {
        s.hull(
          [
            [x - 0.053, y + bh * 0.49, y - 0.71 * bh, bw * 0.66],
            [x + 0.009, y + bh * 0.996, y - 0.905 * bh, bw],
            [x + 0.107, y + bh * 0.837, y - bh * 0.84, bw * 0.93],
            [nose - (coati ? 0.16 : 0.065), y + bh * 0.156, y - 0.679 * bh, 0.063],
            [nose - (coati ? 0.114 : 0.014), y - 0.11 * bh, y - 0.677 * bh, 0.041],
          ],
          stocky ? shade('#935F3B', side, base) : skin,
          { seg: 9 },
        );
        const ex = x + (stocky ? 0.144 : 0.117),
          ey = y + 0.034;
        if (coati || stocky) {
          s.stamp(blot(ex - 0.043, ey + 0.006, 0.064, 9, 0.05, 1.81, 0.93), stocky ? '#A47D55' : '#512F25');
          s.stamp(
            stripe(
              [
                [x + 0.011, ey + 0.03],
                [ex - 0.021, ey + 0.058],
                [ex + 0.029, ey + 0.051],
                [ex + 0.076, ey + 0.002],
              ],
              [0.005, 0.021, 0.009, 0.003],
            ),
            coati ? cream : light,
          );
          s.stamp(
            stripe(
              [
                [x + 0.006, ey - 0.029],
                [ex - 0.027, ey - 0.051],
                [ex + 0.049, ey - 0.051],
              ],
              [0.004, 0.025, 0.006],
            ),
            coati ? cream : light,
          );
          s.stamp(blot(ex + 0.061, ey - 0.023, 0.019, 7, 0.097), cream);
        } else {
          s.stamp(
            stripe(
              [
                [x - 0.069, 0],
                [x + 0.018, 0],
                [x + 0.119, 0],
                [x + 0.206, 0],
              ],
              [0.055, 0.014, 0.012, 0.004],
            ),
            cream,
            { from: 'top' },
          );
        }
        s.gaze(ex, ey, stocky ? 0.023 : 0.021);
        if (!coati) {
          nosePad(s, nose - 0.006, y - 0.034, stocky ? 0.055 : 0.034);
          s.stamp(
            stripe(
              [
                [ex + 0.011, y - 0.071],
                [nose - 0.061, y - 0.083],
                [nose - 0.014, y - 0.076],
              ],
              [0.004, 0.009, 0.003],
            ),
            ink,
          );
        }
      });
      if (coati)
        b.part('snout', 'head', [0.543, y - 0.024, 0], (s) => {
          s.limb(
            [
              [0.515, y - 0.025, 0.056, 0.067],
              [0.585, y - 0.056, 0.041, 0.05],
              [0.651, y - 0.098, 0.035, 0.036],
              [0.686, y - 0.126, 0.023, 0.026],
            ],
            shade(side, coal, cream),
          );
          nosePad(s, 0.686, y - 0.125, 0.032);
        });
      b.pair(
        'ear',
        'head',
        [x + 0.024, y + bh * 0.584, bw * 0.72],
        (s) => {
          const r = stocky ? 0.055 : skunk ? 0.044 : 0.054;
          s.leaf(
            [x + 0.033, y + 0.051, bw * 0.59],
            [x - 0.04, y + bh + 0.048, bw * 1.22],
            r * 2.12,
            [0.72, 0.05, 0.69],
            skunk ? coal : light,
            stocky ? '#815242' : '#AE8273',
            { cup: 0.025, broad: 0.68, foot: 0.94 },
          );
        },
        { chiral: true },
      );
      if (coati) {
        b.part('tail', 'torso', [-0.338, h + 0.074, 0], (s) =>
          s.limb(
            [
              [-0.313, h + 0.031, 0.061],
              [-0.421, h + 0.114, 0.047],
              [-0.489, h + 0.215, 0.054],
              [-0.521, h + 0.312, 0.054],
              [-0.523, h + 0.411, 0.059],
              [-0.515, h + 0.516, 0.058],
            ],
            bands(side, coal, light, coal, light),
            { seg: 8 },
          ),
        );
        b.part('tail2', 'tail', [-0.521, h + 0.489, 0], (s) =>
          s.limb(
            [
              [-0.522, h + 0.461, 0.059],
              [-0.517, h + 0.527, 0.059],
              [-0.513, h + 0.62, 0.058],
              [-0.529, h + 0.711, 0.055],
              [-0.57, h + 0.791, 0.044],
              [-0.642, h + 0.837, 0.009],
            ],
            bands(light, coal, light, coal, light),
            { seg: 8 },
          ),
        );
      } else if (skunk) {
        b.part('tail', 'torso', [-0.349, h + 0.067, 0], (s) => {
          s.limb(
            [
              [-0.317, 0.355, 0.069],
              [-0.434, 0.419, 0.091],
              [-0.494, 0.557, 0.159],
              [-0.568, 0.728, 0.187],
              [-0.701, 0.844, 0.13],
              [-0.804, 0.834, 0.027],
            ],
            shade(cream, base, cream, 59, 121),
            { seg: 10 },
          );
          for (const d of [-1, 1])
            for (let k = 0; k < 17; k++) {
              const a = 0.14 + (1.68 * k) / 17,
                u = -0.774 + 0.277 * Math.cos(a),
                v = 0.474 + 0.33 * Math.sin(a);
              s.lock(
                [u, v, d * 0.063],
                [u + 0.126 * Math.cos(a + 0.582), v + 0.122 * Math.sin(a + 0.61), d * (0.118 + 0.021 * Math.cos(k * 3.67))],
                0.138,
                [0.04, 0.1, d],
                k % 5 > 1 ? cream : coal,
                k % 5 > 1 ? cream : side,
              );
            }
        });
      } else {
        b.part('tail', 'torso', [-0.344, 0.427, 0], (s) =>
          s.limb(
            [
              [-0.311, 0.46, 0.076],
              [-0.483, 0.398, 0.089],
              [-0.614, 0.275, 0.116],
              [-0.698, 0.188, 0.091],
              [-0.76, 0.156, 0.021],
            ],
            shade(side, base, ink),
            { seg: 8 },
          ),
        );
      }
      const r = stocky ? 1.29 : skunk ? 1 : 0.86,
        paw = stocky ? 0.061 : 0.046;
      const lower = bands(side, foot, foot, foot);
      pawLeg(b, 'front', {
        x: 0.22,
        y: h,
        k: h * 0.56,
        z: w * 0.63,
        top: 0.106 * r,
        arm: 0.055 * r,
        bone: 0.032 * r,
        paw,
        up: lower,
        low: foot,
        toes: coati ? coal : ink,
      });
      pawLeg(b, 'hind', {
        x: -0.253,
        y: h * 1.039,
        k: h * 0.5,
        z: w * 0.641,
        top: 0.128 * r,
        arm: 0.065 * r,
        bone: 0.038 * r,
        paw,
        flat: true,
        up: lower,
        low: foot,
        toes: coati ? coal : ink,
      });
      b.muzzle = [nose, coati ? y - 0.129 : y - 0.069];
    },
  };
}
