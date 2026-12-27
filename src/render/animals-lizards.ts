import { gripBranch } from './animals-climbing.ts';
// Squamates. Coordinates are measured from the middle of
// the trunk. The tail accounts for more than half the length on an iguana.
import { bands, blot, shade, stripe, type RigBuilder, type Shape, type Slice, type V3 } from './animals-rig.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';

type Kind = 'jacksons_chameleon' | 'gila_monster' | 'frilled_lizard' | 'panther_chameleon' | 'green_iguana' | 'leopard_gecko' | 'blue_tongue';
type Palette = [back: string, side: string, belly: string, mark: string, light: string];
const SKIN: Record<Kind, Palette> = {
  jacksons_chameleon:['#426431','#80AA54','#D6D775','#246449','#FCDB72'],
  gila_monster: ['#292120', '#342525', '#E58C57', '#F38350', '#FFB667'],
  frilled_lizard: ['#755239', '#B37F51', '#EAC585', '#523326', '#F1C572'],
  panther_chameleon: ['#3AB785', '#20A89B', '#C9D651', '#176293', '#FED63B'],
  green_iguana: ['#507738', '#8FAF4A', '#B8C85D', '#2B5340', '#E7CA69'],
  leopard_gecko: ['#E99933', '#F7C353', '#FFEBCA', '#573534', '#FFEC99'],
  blue_tongue: ['#C8965D', '#D3AB79', '#E9CC90', '#463433', '#FFE2A1'],
};
const ink = '#211D23';

/** Each toe is individually pointed. The two opposed bundles on a
 * chameleon's foot close over the support like a pair of tongs. */
export function reptileLeg(
  b: RigBuilder,
  fore: boolean,
  hip: V3,
  knee: V3,
  sole: V3,
  r: number,
  length: number,
  base: string,
  tip: string,
  toes: 'fan' | 'grip' | 'claw' = 'fan',
  tag = '',
) {
  const [x, y, z] = hip,
    [u, v, w] = knee,
    [a, , c] = sole;
  b.leg(fore ? 'front' : 'hind', {
    hip,
    knee,
    sole,
    bend: fore ? 1 : -1,
    sprawl: true,
    chiral: true,
    tag,
    upper: (s) =>
      s.tube(
        [
          [x, y, z * 0.71],
          [(x + u) * 0.5, (y + v) * 0.5 + r * 0.32, (z + w) * 0.5],
          [u, v, w],
        ],
        [r * 1.21, r * 1.12, r * 0.72],
        base,
        6,
      ),
    lower: (s) => {
      s.tube(
        [
          [u, v + r * 0.2, w],
          [(u + a) * 0.5, v * 0.6, (w + c) * 0.5],
          [a, 0.47 * r, c],
        ],
        [r * 0.84, r * 0.71, r * 0.49],
        base,
        6,
      );
      const count = toes === 'grip' ? 2 : s.fine ? 5 : 3;
      for (let k = 0; k < count; k++) {
        const i = (k / (count - 1)) * 2 - 1,
          f = length * (1 - 0.36 * i * i) * (toes === 'grip' ? 1.4 : 1);
        const dx = f * (toes === 'grip' ? i : 0.74 - i * 0.23),
          dz = (i + 0.28) * f * (toes === 'grip' ? 0.28 : 0.76),
          d = toes === 'grip' ? r * 0.33 : toes === 'claw' ? r * 0.21 : r * 0.135;
        const at: V3 = [a + dx * 0.75, 0.72 * d, c + dz * 0.75];
        s.tube([[a, 0.39 * r, c], at], [d * 1.32, d * 0.73], base, 4).tube([at, [a + dx, 0, c + dz]], [d * 0.83, 0], tip, 4);
      }
    },
  });
}

function display(j: Joints, c: Cue, kind: Kind) {
  const p = c.p,
    t = c.t;
  const show = Math.max(p.fan, p.jaw, Math.max(0, Math.cos(t * 1.69 + c.seed * 13)) ** 5 * (1 - p.still) * (1 - c.mv));
  if (kind === 'frilled_lizard') {
    const n = j.at('ruff');
    j.sz[n] = j.sy[n] = 0.32 + 0.68 * show;
    j.sx[n] = 1.72 - 0.72 * show;
    j.rz[j.rig.jaw] = -0.57 * show;
  } else if (kind === 'blue_tongue' || kind === 'panther_chameleon' || kind==='jacksons_chameleon') {
    const n = j.at('tongue'),
      blue = kind === 'blue_tongue';
    // The two eyes acquire the same target just before a quick strike.
    const at=c.observing;
    const stage=at===undefined?0:Math.sin(at*Math.PI);
    const lock=Math.min(1,stage*3);
    const shot=at===undefined?0:Math.max(0,1-Math.abs(at-.51)*18)**1.6;
    const flick = blue ? show : at!==undefined?shot:Math.max(p.jaw, 0.45 * show) ** 3;
    j.sx[n] = 0.01 + flick * 0.99;
    j.rz[n] = -0.045 - flick * 0.064;
    j.rz[j.rig.jaw] = at!==undefined?-.39*shot:-0.42 * show;
    if (!blue) {
      for (const side of ['L', 'R']) {
        const eye = j.at('turret' + side),
          f = side === 'L' ? 1 : -1;
        j.ry[eye] = 0.54 * Math.sin(t * (1.44 + f * 0.48) + f * 2.1) * (1 - p.still)*(1-lock)-f*.914*lock;
        j.rx[eye] = 0.46 * Math.cos(t * 1.32 + f * 2.92) * (1 - p.still)*(1-lock)+f*.117*lock;
      }
      const bug=j.at('beetle');
      const time=at??0;
      // Follow a short arc in front of the muzzle. The tongue returns
      // with the beetle before both disappear behind the jaws.
      const caught=time>.51,dist=caught?shot:1;
      const showBug=Math.max(.0001,Math.min(1,time*8,(.566-time)*45));
      j.sx[bug]=j.sy[bug]=j.sz[bug]=showBug;
      j.ox[bug]=.474*dist;
      j.oy[bug]=caught?-.05*shot:.126*(1-shot)*Math.sin((.51-time)*9)-.05;
      j.oz[bug]=caught?0:.157*(1-shot)*Math.sin((.51-time)*12);
      j.ry[bug]=Math.sin(time*25)*.64;
    }
  } else if (kind === 'green_iguana') {
    const n = j.at('dewlap');
    j.sy[n] = 0.5 + 0.5 * show;
    j.rz[n] = 0.18 * (1 - show);
  }
}

/** Ribs and two faces of a pleated membrane. When folded the neck carries
 * the frill backwards over the shoulders. */
function frill(s: Shape, y: number) {
  for (const side of [-1, 1]) {
    const ray = (i: number, d: number): V3 => {
      const a = 0.085 + (i * Math.PI * 0.927) / 12,
        r = (0.398 + 0.078 * Math.sin(a) * Math.sin(a) + (i % 2 ? 0.024 : 0)) * d;
      return [0.49 - 0.173 * d + Math.cos(a) * 0.052 * d + (i % 2 ? 0.026 : 0), y + r * Math.cos(a) * 0.79, side * r * Math.sin(a)];
    };
    for (let i = 0; i < 12; i++) {
      s.sheet([[ray(i, 0.18), ray(i + 1, 0.18), ray(i + 1, 0.68), ray(i, 0.68)]], i % 2 ? '#B74723' : '#E87624');
      s.sheet([[ray(i, 0.68), ray(i + 1, 0.68), ray(i + 1, 0.94), ray(i, 1)]], i % 3 === 1 ? '#7C3726' : '#AC502C');
      if (s.fine && i % 2 === 0) s.tube([ray(i, 0.29), ray(i, 0.99)], [0.008, 0.004], '#F3AD49', 3);
    }
  }
}
function crest(s: Shape, x: number, y: number, len: number, n: number, dy: number, h: number, color: string) {
  for (let i = 0; i < n; i++) {
    const u = i / n,
      a = x + len * u,
      b = y + dy * u;
    s.lock([a, b - 0.013, 0], [a - 0.041, b + h * (0.67 + 0.46 * u + 0.14 * Math.cos(i * 3.4)), 0], (len / n) * 0.95, [0, 0, 1], color);
  }
}

function markings(s: Shape, kind: Kind, pal: Palette, y: number, h: number, w: number, young: boolean) {
  const [back, , belly, mark, light] = pal,
    top = { from: 'top' as const };
  if(kind==='jacksons_chameleon'){
    s.stamp(stripe([[-.402,y-.054],[-.148,y-.045],[.135,y+.008],[.352,y+.026]],
      [.004,.019,.017,.004]),'#D1D786',{eps:.002});
    for(let i=0;i<5;i++){
      const x=-.287+i*.139;
      s.stamp(blot(x,y+.071+.038*Math.sin(i*4),.048,9,.22,.744,1.06),mark);
      if(s.detail>1)s.stamp(blot(x+.032,y+.037,.017,7,.16,.91,.94),light,{lift:1.4});
    }
    return;
  }
  if (kind === 'gila_monster' || (kind === 'leopard_gecko' && !young)) {
    const gila = kind === 'gila_monster';
    // Gila patches interlock, while the gecko's rosettes are isolated.
    for (let i = 0; i < (gila ? 5 : 7); i++) {
      const x = -0.345 + i * (gila ? 0.17 : 0.115);
      const z = w * Math.sin(i * 4.95) * 0.56,
        r = gila ? 0.102 : 0.041;
      s.stamp(blot(x, z, r, 7, 0.32, 1.04, gila ? 1.46 : 0.98), mark, top);
      s.stamp(blot(x + 0.033, y + h * 0.28 * Math.sin(i * 4.21), r * 0.88, 6, 0.34, 0.99, 1.28), mark);
      if (s.fine) {
        s.stamp(blot(x - 0.026, -z * 0.69 - 0.021, r * 0.52, 6, 0.21), gila ? light : mark, { ...top, lift: 1.23 });
        s.stamp(blot(x - 0.012, y + h * 0.63, r * 0.52, 5, 0.21), gila ? light : mark, { lift: 1.23 });
      }
    }
    return;
  }
  const ch = kind === 'panther_chameleon',
    iguana = kind === 'green_iguana',
    frilled = kind === 'frilled_lizard',
    skink = kind === 'blue_tongue';
  for (let i = 0; i < (young && kind === 'leopard_gecko' ? 3 : 5); i++) {
    const x = -0.319 + i * (young && kind === 'leopard_gecko' ? 0.32 : 0.155),
      q = frilled ? 0.023 : iguana ? 0.028 : ch ? 0.042 : skink ? 0.046 : 0.074;
    const dx = (skink ? 0.02 : 0.046) * Math.sin(i * 4.7);
    s.stamp(
      stripe(
        [
          [x, -w],
          [x + dx, 0],
          [x, w],
        ],
        [q * 0.73, q, q * 0.73],
      ),
      mark,
      top,
    );
    s.stamp(
      stripe(
        [
          [x + dx, y + h * 0.83],
          [x, y + h * 0.37],
          [x - 0.026, y - h * 0.4],
        ],
        [q * 0.87, q, q * 0.35],
      ),
      mark,
    );
    if (s.fine) s.stamp(blot(x + 0.061, y + h * 0.43, 0.021, 6, 0.19), light);
  }
  if (ch || frilled || iguana) {
    s.stamp(
      stripe(
        [
          [-0.41, y + 0.004],
          [-0.1, y + h * 0.11],
          [0.14, y + 0.024],
          [0.35, y + 0.018],
        ],
        [0.005, 0.015, 0.019, 0.008],
      ),
      ch ? belly : light,
      { lift: 1.23 },
    );
    if (s.fine) for (let i = 0; i < 6; i++) s.stamp(blot(-0.29 + i * 0.112, y - 0.031, 0.014), i % 2 ? back : light);
  }
}
function lizard(kind: Kind, size: number, tail: number, y: number, h: number, w: number, nose: number, headY: number): RigSpec {
  const ch = kind === 'panther_chameleon' || kind==='jacksons_chameleon',
    iguana = kind === 'green_iguana',
    frilled = kind === 'frilled_lizard';
  const skink = kind === 'blue_tongue',
    gecko = kind === 'leopard_gecko',
    gila = kind === 'gila_monster';
  const len = tail + 0.4 + nose;
  return {
    size,
    len,
    female: ch ? 0.77 : iguana ? 0.82 : gecko ? 0.95 : 0.96,
    young: 0.44,
    plan: {
      skin: 'hide',
      walk: 'sprawl',
      run: 'sprawl',
      sleep: ['prone'],
      sit: 'sternal',
      eat: 'graze',
      headDown: -0.16,
      walkNeck: 0.084,
      tail: 'still',
      tailRun: 0,
      tailUp: 0.16,
      heave: 0.013,
      look: 0.65,
      waterline: 0.72,
      swimPitch: 0.095,
      stride: ch ? 0.77 : 1.23,
      pose: (j, c) => display(j, c, kind),
      stroke(j,c){if(c.branch)gripBranch(j,c);},
    },
    sitter(c) {
      c.p.fan = frilled || skink || iguana ? 1 : 0;
      c.p.n0 = 0.11;
    },
    build(b) {
      const young = b.v.young,
        male = b.v.male && !young,
        tag = young ? 'young' : male ? 'male' : 'female';
      const pal: Palette =
        kind==='jacksons_chameleon'&&!male?['#60723A','#9F9D4E','#E2D990','#4A5B2E','#F5C671']:
        ch && !male
          ? young
            ? ['#809855', '#BCD36B', '#C9D580', '#537C49', '#F4E29C']
            : ['#E78352', '#ECA965', '#FFC973', '#A85D5C', '#FFE3A1']
          : iguana && young
            ? ['#658922', '#83BD41', '#BCDA69', '#305324', '#FFF1AC']
            : SKIN[kind];
      const [back, side, belly, mark, light] = pal,
        skin = shade(back, side, belly, 53, 121);
      const tall = ch || frilled;
      b.part(
        'torso',
        null,
        [0, y, 0],
        (s) => {
          const slice = (x: number, r: number, d: number): Slice => [x, y + r * h, y - r * h * (ch ? 0.72 : 0.87), d * w, ch ? 0.38 : 0.52];
          s.hull(
            [
              slice(-0.441, 0.56, 0.62),
              slice(-0.328, 0.78, 0.83),
              slice(-0.112, 1.01, 1.04),
              slice(0.145, 1, 0.98),
              slice(0.302, 0.84, 0.86),
              slice(0.398, 0.64, 0.66),
            ],
            skin,
            { seg: 10 },
          );
          markings(s, kind, pal, y, h, w, young);
          // A tightly wound, vertical spiral at rest. Draw with the body
          // to leave a joint for an independently moving target.
          if(ch){
            const rings: V3[] = [
              [-0.319, y, 0],
              [-0.505, y - 0.009, 0],
            ];
            const radii = [0.096, 0.081];
            for (let k = 0; k <= 22; k++) {
              const a = 1.21 - k * 0.344,
                d = 0.224 - 0.0076 * k;
              rings.push([-0.615 - d * Math.cos(a), 0.257 + d * Math.sin(a), 0]);
              radii.push(0.061 - 0.00227 * k);
            }
            s.jointed(rings, radii, side, 6);
            for (let k = 3; k <= 21; k += 3) s.tube([rings[k], rings[k + 1]], [radii[k] * 1.08, radii[k + 1] * 1.08], mark, 7);
          }
          if (ch || iguana) crest(s, -0.35, y + h * 0.88, 0.72, 13, 0.002, ch ? 0.023 : male ? 0.113 : 0.052, iguana ? light : belly);
        },
        { tag },
      );
      const base = 0.326,
        hy = headY,
        hh = ch ? 0.139 : gecko ? 0.088 : skink ? 0.091 : frilled ? 0.125 : 0.123,
        hw = ch ? 0.104 : frilled ? 0.095 : gecko ? 0.135 : 0.152;
      b.part(
        'neck',
        'torso',
        [base, y, 0],
        (s) => {
          s.limb(
            [
              [0.261, y, 0.68 * h, 0.7 * w],
              [0.389, y + (hy - y) * 0.42, 0.64 * h, 0.66 * w],
              [0.517, hy, 0.76 * hh, hw * 0.67],
            ],
            skin,
            { seg: 8 },
          );
          if (iguana) crest(s, 0.345, y + 0.108, 0.155, 5, (hy - y) * 0.96, male ? 0.142 : 0.077, light);
        },
        { tag },
      );
      if (frilled) b.part('ruff', 'neck', [0.485, hy, 0], (s) => frill(s, hy));
      if (iguana)
        b.part(
          'dewlap',
          'neck',
          [0.47, hy - 0.02, 0],
          (s) => {
            const ext = male ? 0.246 : 0.164;
            s.plate(
              [
                [0.31, y - 0.074],
                [0.426, hy - 0.046],
                [0.65, hy - 0.06],
                [0.483, hy - ext * 0.79],
                [0.356, hy - ext],
                [0.358, y - 0.11],
              ],
              [0, 0, 0],
              [1, 0, 0],
              [0, 1, 0],
              male ? '#D88639' : light,
              { thick: 0.019, bow: 0.014 },
            );
          },
          { tag },
        );
      const x = 0.49,
        mid = (nose + x) * 0.5,
        eye = x + (nose - x) * (frilled ? 0.41 : ch ? 0.48 : 0.447),
        er = gecko ? 0.041 : frilled ? 0.034 : 0.027;
      b.part(
        'head',
        'neck',
        [x, hy, 0],
        (s) => {
          s.hull(
            [
              [x - 0.064, hy + hh * 0.51, hy - hh * 0.73, hw * 0.61],
              [x + 0.011, hy + hh * (ch ? 1.32 : 0.94), hy - hh * 0.8, hw * 0.92],
              [mid - 0.019, hy + hh, hy - 0.31 * hh, hw],
              [nose - 0.036, hy + hh * 0.53, hy - 0.29 * hh, hw * 0.631],
              [nose, hy + 0.11 * hh, hy - 0.22 * hh, hw * 0.44],
            ],
            (a) => (a < 71 ? back : a < 124 ? side : belly),
            { seg: 9 },
          );
          s.stamp(
            stripe(
              [
                [x - 0.02, hy],
                [eye, hy + hh * 0.303],
                [nose - 0.03, hy + 0.08 * hh],
              ],
              [0.033, 0.034, 0.006],
            ),
            mark,
          );
          s.stamp(
            stripe(
              [
                [x - 0.034, hy - 0.043],
                [mid, hy - hh * 0.244],
                [nose, hy - hh * 0.2],
              ],
              [0.007, 0.005, 0.003],
            ),
            ink,
            { lift: 1.23 },
          );
          if (gila || gecko) {
            for (let i = 0; i < 6; i++)
              s.stamp(blot(x + 0.014 + i * 0.042, 0.059 * Math.cos(i * 4.471), gila ? 0.029 : 0.015, 6, 0.21), mark, { from: 'top' });
            if (s.fine) for (let i = 0; i < 3; i++) s.stamp(blot(0.508 + i * 0.017, hy + hh * (0.51 + (i % 2) * 0.23), 0.011), mark);
          }
          if (iguana) {
            s.stamp(blot(0.504, hy - 0.016, 0.051, 10, 0.04), mark);
            s.stamp(blot(0.504, hy - 0.016, 0.041, 10, 0.02), '#C0CF9F', { lift: 1.23 });
            crest(s, 0.463, hy + 0.083, 0.085, 3, 0.06, 0.063, light);
          }
          if (male&&kind==='jacksons_chameleon'){
            // One rostral horn and two above the eyes. Rounded ochre
            // bases turn to ivory along the taper.
            for(const side of [-1,0,1]){
              const x0=side?.618:.679,y0=hy+(side?.105:.045);
              s.limb([[x0,y0,.036,.035],[x0+.047,y0+.028,.034,.031],
                [x0+.144,y0+.083,.021,.018],[x0+.24,y0+.112,.003,.002]],
                bands('#938047','#D0AF5F','#E3CC86','#F9E1AD'),
                {seg:6,z:[side*.046,side*.055,side*.078,side*.093],maxBends:1});
            }
          }
          if (!ch) s.gaze(eye, hy + hh * 0.36, er * 1.23, light).gaze(eye + 0.002, hy + hh * 0.36, er * 0.79, ink);
          s.stamp(blot(nose - 0.034, hy + hh * 0.244, 0.009, 5, 0.05, 1.32, 0.81), ink);
        },
        { tag },
      );
      b.part(
        'jaw',
        'head',
        [x, hy - 0.032, 0],
        (s) => {
          s.hull(
            [
              [x - 0.031, hy - 0.014, hy - 0.8 * hh, 0.7 * hw],
              [mid - 0.024, hy - 0.019, hy - 0.89 * hh, 0.898 * hw],
              [nose - 0.045, hy - 0.024, hy - 0.61 * hh, 0.66 * hw],
              [nose - 0.002, hy - 0.019, hy - 0.37 * hh, 0.43 * hw],
            ],
            shade('#B33D30', belly, belly, 54),
            { seg: 6 },
          );
        },
        { tag },
      );
      if (skink || ch)
        b.part('tongue', 'head', [nose - 0.046, hy - 0.028, 0], (s) => {
          const l = ch ? 0.46 : 0.163;
          s.hull(
            [
              [nose - 0.053, hy - 0.023, hy - 0.034, 0.018],
              [nose + 0.067, hy - 0.016, hy - 0.045, 0.023],
              [nose + l * 0.84, hy - 0.012, hy - 0.05, ch ? 0.032 : 0.047],
              [nose + l, hy - 0.023, hy - 0.038, 0.033],
            ],
            skink ? '#2751E2' : '#D65D55',
            { seg: 6 },
          );
        });
      if(ch)b.part('beetle','head',[nose-.046,hy-.031,0],s=>{
        const x=nose-.046,y=hy-.031;
        s.limb([[x-.034,y,.008],[x-.011,y,.025,.022],[x+.013,y,.021,.017],[x+.025,y,.011]],
          bands('#2D1D1A','#573A33','#231C18','#251D18'),{seg:6,maxBends:1});
        for(const side of [-1,1])s.lock([x,y+.014,side*.009],[x-.064,y+.044,side*.041],.022,
          [0,.89,side*.4],'#EDE3B8','#DBCC94',true);
      });
      if (ch)
        b.pair(
          'turret',
          'head',
          [eye, hy + 0.054, hw * 0.92],
          (s) => {
            const mid = hy + 0.054,
              z = hw * 0.947;
            // The eyelids form a rounded turret. Let the whole globe rotate
            // and keep its coloured rings on the surface at every angle.
            const ring = (a: number): Slice => [
              eye + Math.sin(a) * 0.077,
              mid + Math.cos(a) * 0.074,
              mid - Math.cos(a) * 0.074,
              Math.cos(a) * 0.073,
            ];
            s.hull([ring(-1.49), ring(-0.77), ring(0), ring(0.77), ring(1.49)], shade(side, back, mark, 42, 127), { z, seg: 8 });
            const layer = (r: number, paint: string, lift: number) =>
              s.stamp(blot(eye, mid, r, 10, 0.016), paint, { side: 1, eps: 0.002, lift });
            layer(0.056, light, 1);
            layer(0.048, male ? '#D08A27' : '#9E5526', 1.79);
            layer(0.035, light, 2.58);
            layer(0.027, ink, 3.38);
            s.stamp(blot(eye + 0.008, mid + 0.014, 0.007, 7, 0.016), '#FFF9DE', { side: 1, eps: 0.0086 });
          },
          { chiral: true, tag },
        );
      b.muzzle = [nose, hy - 0.03];
      const leg = skink ? 0.039 : frilled ? 0.047 : ch ? 0.041 : gecko ? 0.037 : gila ? 0.064 : 0.055,
        z = 0.79 * w,
        foot = ch ? 0.081 : gecko ? 0.138 : skink ? 0.076 : 0.155;
      for (const f of [true, false]) {
        const x = f ? 0.288 : -0.314,
          k = f ? -1 : 1,
          thick = f ? leg : leg * 1.18;
        reptileLeg(
          b,
          f,
          [x, y, z],
          [x + k * (skink ? 0.071 : 0.108), y * (tall ? 0.81 : 0.99), w + (tall ? 0.112 : 0.146)],
          [x - k * (frilled ? 0.031 : 0.013), 0, w + (tall ? 0.116 : 0.18)],
          thick,
          foot,
          side,
          gila ? mark : light,
          ch ? 'grip' : 'fan',
          tag,
        );
      }
      if (!ch) {
        const total = gecko || gila || skink ? 2 : 3;
        for (let i = 0; i < total; i++) {
          const at = (t: number) => -0.376 - tail * t;
          const level = (t: number) => y - (y - 0.043) * (1 - (1 - t) ** 2);
          const thick = (t: number) =>
            0.007 +
            (gila || gecko ? 0.111 : skink ? 0.107 : 0.084) *
              (1 - t) ** (gecko ? 0.7 : 1.08) *
              (1 + (gecko ? 0.44 : gila ? 0.29 : 0) * Math.sin(t * 5));
          b.part(
            'tail' + i,
            i ? 'tail' + (i - 1) : 'torso',
            [at(i / total), level(i / total), 0],
            (s) => {
              const rings: Slice[] = [];
              for (let j = 0; j <= 5; j++) {
                const t = (i + j / 5) / total,
                  root = level(t),
                  d = thick(t);
                rings.push([at(t) + (j === 0 ? 0.032 : j === 5 ? -0.017 : 0), root + d, Math.max(0.016, root - d), d * 1.084]);
              }
              const alt = gecko ? '#EEDFB8' : frilled ? light : side;
              s.hull(rings.reverse(), bands(mark, alt, alt, mark, alt), { seg: 7 });
              if (iguana && i === 0) crest(s, -0.792, 0.165, 0.412, 7, 0.147, 0.058, light);
            },
            { tag },
          );
        }
      }
    },
  };
}
export const LIZARDS: Record<Kind, RigSpec> = {
  jacksons_chameleon:lizard('jacksons_chameleon',.161,.465,.346,.225,.154,.749,.432),
  gila_monster: lizard('gila_monster', 0.16, 0.587, 0.174, 0.172, 0.177, 0.786, 0.194),
  frilled_lizard: lizard('frilled_lizard', 0.206, 1.371, 0.312, 0.165, 0.128, 0.773, 0.443),
  panther_chameleon: lizard('panther_chameleon', 0.15, 0.465, 0.353, 0.251, 0.153, 0.745, 0.45),
  green_iguana: lizard('green_iguana', 0.407, 1.573, 0.248, 0.184, 0.163, 0.815, 0.317),
  leopard_gecko: lizard('leopard_gecko', 0.15, 0.713, 0.158, 0.119, 0.135, 0.771, 0.193),
  blue_tongue: lizard('blue_tongue', 0.15, 0.561, 0.133, 0.127, 0.166, 0.806, 0.157),
};
