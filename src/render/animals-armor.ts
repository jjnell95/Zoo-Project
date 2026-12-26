import { bands, blot, nosePad, shade, type Shape, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { pawLeg } from './animals-limbs.ts';

/** Shingle rows on the face, back and tail of the Sunda pangolin. Each
 * scale is a shallow pointed dome, its free edge over the preceding row. */
function scales(s: Shape, x: number, y: number, deep: number, wide: number, len: number, odd: boolean, top = false, ground=false) {
  const count = top ? 3 : s.fine ? 9 : 5;
  for (let k = 0; k < count; k++) {
    const a = (k - (count - 1) * 0.5 + (odd ? 0.21 : -0.21)) * (top ? 0.58 : 3.29 / count),
      sn = Math.sin(a),
      cs = Math.cos(a);
    const w = wide * (top ? 0.417 : 2.06 / count);
    const point = (along: number, side: number, rise: number): V3 => [
      x + along * len,
      y + cs * (deep + rise * len) - sn * side * w,
      sn * (wide + rise * len) + cs * side * w,
    ];
    const rim = [
      point(0.46, 0, -0.21),
      point(0.28, 1, -0.04),
      point(-0.15, 0.86, 0.026),
      point(-0.64, 0, 0.124),
      point(-0.15, -0.86, 0.026),
      point(0.28, -1, -0.04),
    ];
    const tip = point(-0.16, 0, 0.126);
    const shift=(k+Number(odd))%3;
    const scale=ground?['#846248','#9D7D56','#897054']:['#84583D','#906242','#775338'];
    const edge=ground?'#BA9971':'#AB7E58';
    // A beveled, thinner edge catches light at wildlife distance.
    if(s.detail>1){
      const crest=point(.185,0,.056);
      for(const j of [0,5])s.sheet([[rim[j],rim[(j+1)%6],crest]],scale[shift]);
      s.sheet([[rim[1],tip,crest],[crest,tip,rim[5]]],scale[shift]);
    }
    for (let i = 0; i < 6; i++)if(s.detail<2||i>0&&i<5)
      s.sheet([[rim[i], rim[(i + 1) % 6], tip]], i===3?edge:i===2?scale[(shift+1)%3]:scale[shift]);
  }
}
function plates(s: Shape) {
  for (let k = -4; k <= 4; k++) {
    const x = k * 0.042,
      y = 0.304 - 0.065 * x * x;
    s.hull(
      [
        [x - 0.019, y + 0.161, y - 0.023, 0.167, 0.11],
        [x + 0.006, y + 0.178, y - 0.029, 0.172, 0.11],
        [x + 0.018, y + 0.165, y - 0.026, 0.167, 0.11],
      ],
      (a, i) => (i === 0 ? (a < 54 ? '#705E56' : '#907461') : '#BB9B7D'),
      { caps: 'none', seg: 9 },
    );
  }
  for (const d of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = d * (0.222 + k * 0.053),
        y = 0.452 - k * 0.016;
      s.stamp(blot(x, 0, 0.029, 6, 0.02, 1, 1.21), '#A5886E', { from: 'top' });
      s.stamp(blot(x, y - 0.084, 0.021, 6, 0.04), '#B39075');
      if (s.fine && k === 0) for (let m = -2; m <= 2; m += 2) s.stamp(blot(x, 0.048 * m, 0.016, 5, 0.1, 1, 1.23), '#987964', { from: 'top' });
    }
  }
}
function armor(pangolin: boolean,ground=false): RigSpec {
  const base = ground?'#514235':pangolin ? '#563926' : '#514440',
    leg = ground?'#58483F':pangolin ? '#6D4A30' : '#8D6353',
    face = pangolin ? '#996437' : '#9D725E',
    pale = pangolin ? '#EAC290' : '#E3BB9D';
  return {
    size: ground?.316:pangolin ? 0.278 : 0.195,
    len: ground?1.77:pangolin ? 1.944 : 1.684,
    young: 0.41,
    female: 0.958,
    plan: {
      walk: 'lateral',
      run: 'amble',
      sleep: ['sternal'],
      sit: 'sternal',
      tail: 'sway',
      tailRest: 0.08,
      tailRun: 0.12,
      headDown: -0.45,
      stoop: [0.24, 0.02],
      walkNeck: ground?.25:-0.08,
      look: 0.56,
      skin: 'hide',
      pose(j, c) {
        const k = Math.max(c.p.still, c.p.ears);
        j.ox[j.at('neck')] -= 0.106 * k;
        const n = j.at('tongue');
        if (n >= 0) j.sx[n] = 0.02 + 0.97 * c.p.jaw * Math.abs(Math.sin(c.t * 7.34));
      },
    },
    build(b) {
      b.part('torso', null, [0, 0.287, 0], (s) => {
        s.hull(
          [
            [-0.427, 0.332, 0.205, 0.081],
            [-0.343, 0.421, 0.138, 0.138],
            [-0.24, 0.465, 0.122, 0.166],
            [0, 0.472, 0.11, 0.167],
            [0.205, 0.46, 0.118, 0.159],
            [0.346, 0.404, 0.128, 0.136],
            [0.409, 0.357, 0.185, 0.096],
          ],
          shade(base, base, leg, 72, 103),
          { seg: 11 },
        );
        if (pangolin)
          for (let i = 0; i < 8; i++) {
            const x = -0.369 + i * 0.101,
              t = 1 - 1.59 * x * x;
            scales(s, x, 0.274, 0.199 * t, (ground?.19:.173)*t,ground?.162:.146,i%2>0,false,ground);
          }
        else plates(s);
      });
      b.part('neck', 'torso', [0.294, 0.274, 0], (s) => {
        s.limb(
          [
            [0.198, 0.298, 0.114, 0.126],
            [0.342, 0.277, 0.099, 0.104],
            [0.448, 0.239, 0.081, 0.071],
          ],
          shade(base, leg, face),
        );
        if (pangolin) scales(s, 0.386, 0.256, 0.111, 0.086, 0.086, true, true);
      });
      b.part('head', 'neck', [0.415, 0.256, 0], (s) => {
        s.hull(
          [
            [0.337, 0.334, 0.178, 0.063],
            [0.449, 0.361, 0.142, 0.095],
            [0.517, 0.308, 0.124, 0.077],
            [0.601, 0.211, 0.102, 0.047],
            [0.681, 0.159, 0.096, 0.027],
          ],
          shade(base, face, pale, 54, 117),
          { seg: 9 },
        );
        s.stamp(blot(0.503, 0.236, 0.029, 8, 0.21, 1.41, 0.79), base);
        s.gaze(0.508, 0.236, 0.018);
        nosePad(s, 0.679, 0.126, pangolin ? 0.022 : 0.032);
        if (pangolin) {
          scales(s, 0.439, 0.262, 0.089, 0.09, 0.052, false, true);
          scales(s, 0.487, 0.233, 0.091, 0.08, 0.05, true, true);
        } else {
          for (let i = 0; i < 5; i++) s.stamp(blot(0.395 + 0.031 * i, 0.019 * (i % 2), 0.018, 6, 0.12), '#B39175', { from: 'top' });
        }
      });
      if (pangolin) {
        b.part('tongue', 'head', [0.633, 0.103, 0], (s) =>
          s.tube(
            [
              [0.636, 0.103, 0],
              [0.75, 0.086, 0],
              [0.837, 0.071, 0.014],
            ],
            [0.013, 0.01, 0.006],
            '#DB7667',
            5,
          ),
        );
      } else {
        b.pair(
          'ear',
          'head',
          [0.402, 0.309, 0.049],
          (s) =>
            s.leaf([0.414, 0.302, 0.064], [0.339, 0.448, 0.128], 0.069, [0.861, 0.1, 0.552], base, '#B57464', { broad: 0.548, cup: 0.018 }),
          { chiral: true },
        );
      }
      for (let i = 0; i < 3; i++) {
        const at = (u: number) => -0.356 - (ground?.732:pangolin ? 0.901 : 0.653) * u,
          height = (u: number) => ground?.074+.21*(1-u)**1.24:0.042 + 0.229 * (1 - u) ** 1.55;
        const rad = (u: number) => 0.014 + (ground?.135:pangolin ? 0.11 : 0.057) * (1 - u) ** (ground?.62:.88);
        b.part('tail' + i, i ? 'tail' + (i - 1) : 'torso', [at(i / 3), height(i / 3), 0], (s) => {
          const start = i / 3;
          const pos = (k: number): [number, number, number, number] => {
            const u = Math.min(1, start + k / 12);
            return [at(u) + (k === 0 ? 0.034 : 0), height(u), rad(u) * (pangolin ? 0.706 : 1), rad(u)];
          };
          s.limb([pos(0), pos(1), pos(2), pos(3), pos(4)], pangolin ? base : bands(base, leg, base, leg), { seg: 7 });
          if (pangolin)
            for (let k = 1; k <= 3; k++) {
              const [x, y, h, w] = pos(k);
              scales(s, x, y, h * 0.972, w * 0.993, 0.131 - 0.024 * i, k%2>0,i>0,ground);
            }
        });
      }
      const p = shade(base, leg, leg);
      pawLeg(b, 'front', {
        x: 0.262,
        y: 0.26,
        z: 0.103,
        k: 0.147,
        top: 0.088,
        arm: 0.043,
        bone: 0.031,
        paw: 0.039,
        toe: 2.32, claw:pangolin?'#DCC099':undefined, five:pangolin,
        up: p,
        low: leg,
        toes: pale,
      });
      pawLeg(b, 'hind', {
        x: -0.251,
        y: 0.281,
        z: 0.116,
        k: 0.143,
        top: 0.104,
        arm: 0.062,
        bone: 0.041,
        paw: 0.051,
        flat: true,
        up: p,
        low: leg,
        toes: pale,
      });
      b.muzzle = [0.684, 0.111];
    },
  };
}
export const groundPangolin=armor(true,true);
export const ARMORED_MAMMALS = { armadillo: armor(false), pangolin: armor(true) };
