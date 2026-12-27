// One drawing unit between ribs. Positive stations lead up to the head.
// The joints overlap by a rounded shoulder so light never shows through a bend.
import type { World } from '../core/types.ts';
import { soilY, WATER_DROP, type Relief } from './view-relief.ts';
import { blot, stripe, type Shape, type Slice } from './animals-rig.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';

type Kind = 'emerald_boa' | 'gaboon_viper' | 'king_cobra' | 'anaconda' | 'reticulated_python' | 'rattlesnake';
type Skin = [back: string, flank: string, throat: string, border: string, spots: string];
const HIDE: Record<Kind, Skin> = {
  emerald_boa:['#198649','#3AAF42','#FDE884','#153828','#FDFBE0'],
  gaboon_viper:['#886858','#B69B82','#E2CA9D','#362233','#EEC687'],
  king_cobra: ['#393D29', '#726438', '#F2CA70', '#1D211B', '#DAC262'],
  anaconda: ['#667334', '#A49A46', '#F0D487', '#1F211A', '#DF922E'],
  reticulated_python: ['#826040', '#D7A243', '#F8DE9D', '#2B1B19', '#E4C474'],
  rattlesnake: ['#C09063', '#D6AD79', '#EBD09E', '#5D3B29', '#FFF0C1'],
};

/** Follow the cylinder of the branch. One link of the spine is one
 * unit long. Match the chord of each turn to that length so the
 * overlapping sections stay together across different branch sizes. */
export function drape(j:Joints,c:Cue){
  const u=c.branch!,b=c.branchRadius!,m=j.m;
  const radius=b+.481;
  const pitch=.339,across=Math.sqrt(1-pitch*pitch),step=2*Math.asin(across/(2*radius));
  const head=j.rig.head;
  for(let i=0;i<j.rig.parts.length;i++){
    const [s,h]=j.rig.parts[i].at,o=i*12;
    const mix=(k:number,v:number)=>{m[o+k]+=u*(v-m[o+k]);};
    if(i===head||s>6.5){
      // Rest the chin flat on the upper side of the branch.
      mix(0,1);mix(1,0);mix(2,0);mix(3,6.5*pitch+s-6.5);
      mix(4,0);mix(5,1);mix(6,0);mix(7,h+.016);
      mix(8,0);mix(9,0);mix(10,1);mix(11,0);
      continue;
    }
    const angle=step*(s-6.5),mid=angle+.5*Math.sign(s)*step;
    const sin=Math.sin(mid),cos=Math.cos(mid);
    // X follows the spine, Y points away from the bark.
    const centre=s===0?Math.cos(step*.5):1;
    mix(0,pitch);mix(1,0);mix(2,-across);mix(3,s*pitch);
    mix(4,-across*sin);mix(5,cos);mix(6,-pitch*sin);mix(7,radius*Math.cos(angle)*centre-b);
    mix(8,across*cos);mix(9,sin);mix(10,pitch*cos);mix(11,radius*Math.sin(angle)*centre);
  }
}

/** A snake spans several terrain triangles, sometimes with only its tail
 * still in the water. Sample the posed spine in world space. Adjacent
 * sections share a height at the pivot. A raised hood carries its own
 * weight, so the higher joints stop following the ground below them. */
export function traceSpine(j: Joints, w: World, root: Float32Array, base: number, relief?: Relief): void {
  const { m, rig } = j;
  const scale = root[5], waterline = WATER_DROP + rig.float * scale;
  function height(i: number, tip = 0): number {
    const k = 12 * i, u = m[k + 3] + tip * m[k], v = m[k + 11] + tip * m[k + 8];
    const x = root[3] + root[0] * u + root[2] * v;
    const z = root[11] + root[8] * u + root[10] * v;
    const floor = soilY(w, x, z, relief, waterline);
    return (floor - base) / scale;
  }

  const fore = height(rig.neck[0]), hind = height(rig.tail[0]);
  m[7] += (fore + hind) / 2;
  m[4] += fore - hind;
  // Along its local x axis each section is one drawing unit long.
  // The head runs a little farther, right up to the tongue.
  const tongue = j.at('tongue');
  function follow(chain: readonly number[], h: number, front: boolean) {
    for (let n = 0; n < chain.length + (front ? 1 : 0); n++) {
      const i = chain[n] ?? rig.head, k = 12 * i;
      const next = chain[n + 1] ?? (i === rig.head ? tongue : front ? rig.head : -1);
      const tip = next < 0 ? height(i, -1) : height(next);
      const span = next < 0 ? -1 : rig.parts[next].at[0] - rig.parts[i].at[0];
      const lift = next < 0 ? 0 : Math.max(0, m[next * 12 + 7] - rig.parts[next].at[1]);
      const end = Math.max(tip - lift, tip + Math.min(1, lift) * (h - tip));
      m[k + 7] += h;
      m[k + 4] += (end - h) / span;
      h = end;
    }
    return h;
  }
  const chin = follow(rig.neck, fore, true);
  m[tongue * 12 + 7] += chin;
  follow(rig.tail, hind, false);
}

/** Travel one wavelength with every stride. Each joint adds only the difference
 * between adjacent tangents. A sleeping snake winds in a progressively tighter
 * spiral and stops tasting the air. */
function slither(kind: Kind, j: Joints, c: Cue): void {
  const r = j.rig,
    p = c.p,
    cobra = kind === 'king_cobra',
    rattle = kind === 'rattlesnake';
  const side = c.seed < 0.5 ? -1 : 1,
    wave = Math.PI * 2 * (c.phase + c.seed) + 0.12 * Math.sin(c.t * 1.16) * (1 - p.still);
  const angle = (i: number) =>
    (0.74 + 0.17 * (1 - c.mv)) * Math.sin(wave + 0.71 * i) * (1 - p.coil) + side * p.coil * (0.46 * i - 0.018 * i * i);
  j.ry[0] = angle(0);
  let lastPitch = 0,
    lastYaw = j.ry[0];
  const raised = (cobra ? 1.33 : rattle ? 0.45 : 0.26) * p.fan;
  for (let i = 1; i <= 6; i++) {
    const n = r.neck[i - 1],
      lift = i <= 3 ? i / 3 : i === 6 ? 0.68 : 1;
    const pitch = raised * lift + p.head * 0.04;
    const yaw = angle(i) * (1 - p.fan * 0.87) * (1 - (0.39 * i) / 6) + (p.nyaw * i) / 7;
    j.ry[n] = yaw - lastYaw;
    j.rz[n] = pitch - lastPitch;
    lastPitch = pitch;
    lastYaw = yaw;
    if (cobra && i >= 3) j.sz[n] = 1 + [0.54, 1.48, 1.89, 1.39][i - 3] * p.fan;
  }
  j.rz[r.head] = -lastPitch + p.head * (0.023 + 0.045 * Math.sin(c.t * 2)) - 0.14 * p.fan;
  j.ry[r.head] = (0.14 * Math.sin(c.t * 1.1) - lastYaw * 0.48 + p.nyaw * 0.4) * (1 - p.coil);
  for (let i = 1; i <= 7; i++) {
    const n = r.tail[i - 1];
    j.ry[n] = angle(-i) - angle(1 - i);
    if (rattle && i > 4) {
      j.rz[n] = -(0.23 + 0.19 * p.fan) * (1 - p.coil);
      if (i === 7) j.ry[n] += p.fan * 0.23 * Math.sin(c.t * 89);
    }
  }
  const tongue = j.at('tongue');
  const lick = Math.max(0, Math.sin(c.t * 2.66 + c.seed * 17)) ** 5;
  j.sx[tongue] = 0.025 + lick * (1 - p.coil);
  j.rz[tongue] = 0.16 * Math.sin(c.t * 47) * lick;
}

function saddle(s: Shape, kind: Kind, x: number, radius: number, juvenile: boolean) {
  const [, , , line, spot] = HIDE[kind],
    top = { from: 'top' as const },
    w = radius;
  if(kind==='emerald_boa'){
    // Short white vertebral wedges edged in charcoal. Wider in the centre.
    const y=(x%2?1:-1)*.29*w;
    s.stamp([[x-.23,y],[x-.08,-w],[x+.25,-w*.43],[x+.029,w]],line,top);
    s.stamp([[x-.177,y],[x-.065,-w*.96],[x+.183,-w*.43],[x+.029,w*.88]],spot,{...top,lift:1.33});
    if(s.fine)s.stamp(blot(x-.115,w*.814,.067,7,.16),spot);
  }else if(kind==='gaboon_viper'){
    // A chain of pale rectangles, broken by deep brown hourglasses.
    s.stamp([[x-.445,0],[x-.145,-w],[x+.142,-w],[x+.457,0],[x+.142,w],[x-.145,w]],line,top);
    s.stamp([[x-.36,-.26*w],[x+.34,-.28*w],[x+.34,.26*w],[x-.36,.29*w]],spot,{...top,lift:1.28});
    s.stamp([[x-.45,1.49*w],[x,1.18*w],[x+.403,1.47*w],[x,.418*w]],line);
    if(s.detail>1)s.stamp([[x-.32,.36*w],[x-.012,.83*w],[x+.239,.39*w]],'#DBC193',{lift:1.23});
  }else if (kind === 'king_cobra') {
    if (juvenile || x % 2 === 0) {
      s.stamp(
        stripe(
          [
            [x - 0.17, -w],
            [x + 0.08, 0],
            [x - 0.17, w],
          ],
          [0.065, 0.061, 0.065],
        ),
        spot,
        top,
      );
      if (s.fine)
        s.stamp(
          stripe(
            [
              [x - 0.28, -w],
              [x - 0.03, 0],
              [x - 0.28, w],
            ],
            [0.028, 0.031, 0.028],
          ),
          line,
          top,
        );
    }
  } else if (kind === 'anaconda') {
    const offset = (x % 2 ? 1 : -1) * 0.32 * w;
    s.stamp(blot(x, offset, 0.358, 10, 0.061, 1, w * 1.45), line, top);
    s.stamp(blot(x - 0.17, w, 0.248, 8, 0.05, 1, 0.86), line);
    if (s.fine) s.stamp(blot(x - 0.17, w, 0.139, 7, 0.02, 1, 0.82), spot, { lift: 1.23 });
  } else {
    const python = kind === 'reticulated_python';
    s.stamp(
      [
        [x - 0.52, 0],
        [x - 0.08, -w * 1.04],
        [x + 0.52, 0],
        [x + 0.08, w * 1.04],
      ],
      python ? line : spot,
      top,
    );
    s.stamp(
      [
        [x - 0.38, 0],
        [x - 0.06, -w * 0.79],
        [x + 0.38, 0],
        [x + 0.06, w * 0.79],
      ],
      python ? spot : line,
      { ...top, lift: 1.23 },
    );
    if (s.fine) {
      s.stamp(blot(x - 0.32, w * 0.97, 0.18, 5, 0.1, 1.14, 0.9), line);
      if (python && x % 2 === 0) s.stamp(blot(x - 0.32, w * 0.98, 0.11, 5, 0.06), '#FFEBBB', { lift: 1.23 });
    }
  }
}

function snake(kind: Kind, size: number, radius: number, female: number): RigSpec {
  const cobra = kind === 'king_cobra',
    rattle = kind === 'rattlesnake',
    green = kind === 'anaconda',boa=kind==='emerald_boa',viper=kind==='gaboon_viper';
  return {
    size,
    len: 15.22,
    female,
    young: 0.41,
    plan: {
      serpentine: true,
      skin: 'hide',
      sleep: ['prone'],
      neckW: [1, 1, 1, 1, 1, 1],
      waterline: 0.39,
      pose: (j, c) => slither(kind, j, c),
    },
    sitter(c) {
      c.phase = 0.12;
      c.p.fan = cobra ? 0.98 : 0.18;
      c.p.head = 1;
      c.p.coil = cobra ? 0.48 : 0.18;
    },
    build(b) {
      const [back,flank,throat,line,spot]:Skin=boa&&b.v.young?
        ['#B7391E','#E56326','#FFD795','#642F1B','#FFE6C0']:HIDE[kind];
      const tag = b.v.young ? 'small' : '',
        height = (i: number) => radius * (i < -2 ? Math.max(0.1, 1 + (i + 2) * 0.151) : i > 1 ? 1 - (i - 1) * 0.062 : 1);
      const name = (i: number) => (i === 0 ? 'torso' : (i > 0 ? 'neck' : 'tail') + Math.abs(i));
      function section(i: number) {
        const root = i > 0 ? i - 0.5 : i < 0 ? i + 0.5 : 0,
          r = height(i);
        b.part(
          name(i),
          i === 0 ? null : name(i - Math.sign(i)),
          [root, height(root), 0],
          (s) => {
            if (rattle && i === -7) {
              for (let k = 0; k < 6; k++) {
                const x = -6.48 - k * 0.17,
                  h = 0.203 - 0.016 * k;
                s.hull(
                  [
                    [x - 0.17, r + h * 0.61, r - h * 0.61, h * 0.64],
                    [x - 0.08, r + h, r - h, h],
                    [x + 0.05, r + h * 0.76, r - h * 0.76, h * 0.69],
                  ],
                  k % 2 ? '#D4B16D' : '#AA8050',
                  { seg: 6 },
                );
              }
              return;
            }
            const slice = (z: number): Slice => {
              const x = i + z,
                h = height(x),
                tap = Math.abs(z) > 0.5 ? 0.905 : 1;
              return [x, h * (1 + tap), h * (1 - tap), h * 1.075 * tap, 0.46];
            };
            const bands = rattle && i <= -5;
            s.hull(
              [slice(-0.64), slice(-0.34), slice(0.34), slice(0.64)],
              (a, k) => (bands ? (k === 1 ? '#302626' : '#FBEACD') : a > 126 ? throat : a > 66 ? flank : b.v.young && cobra ? line : back),
              { seg: 8, soft: 4 },
            );
            if (!bands && i > -7) saddle(s, kind, i, r, b.v.young);
          },
          { tag },
        );
      }
      section(0);
      for (let i = 1; i <= 6; i++) section(i);
      for (let i = 1; i <= 7; i++) section(-i);
      const y = height(6.5),
        wide = viper?.87:boa?.589:rattle ? 0.629 : green ? 0.548 : cobra ? 0.462 : 0.493,
        iris = viper?'#DA9465':boa?'#F7DB61':green ? '#F4982C' : cobra ? '#AA7438' : '#E5B862';
      b.part('head', 'neck6', [6.5, y, 0], (s) => {
        s.hull(
          [
            [6.32, 1.81 * y, 0.12 * y, 0.86 * y],
            [6.6, 2.16 * y, 0.01, wide * 0.93],
            [6.9, 2.24 * y, 0.003, wide],
            [7.27, 1.98 * y, 0.033, wide * 0.74],
            [7.62, 1.58 * y, 0.076, wide * 0.52],
            [7.76, 1.28 * y, 0.126, wide * 0.32],
          ],
          (a) => (a < 68 ? back : a < 101 ? flank : throat),
          { seg: 10 },
        );
        s.stamp(
          [
            [6.44, 1.14 * y],
            [6.62, 1.61 * y],
            [7.26, 1.45 * y],
            [7.59, 1.13 * y],
            [7.12, 1.21 * y],
            [6.49, 0.73 * y],
          ],
          line,
        );
        s.stamp(
          stripe(
            [
              [6.61, y * 0.81],
              [7.01, y * 0.67],
              [7.64, 0.87 * y],
              [7.79, 0.89 * y],
            ],
            [0.022, 0.021, 0.018, 0.023],
          ),
          '#281916',
        );
        s.stamp(blot(7.17, 1.47 * y, 0.173, 11, 0.025, 1, 0.87), iris, { lift: 1.23 });
        s.gaze(7.18, y * 1.47, cobra ? 0.107 : 0.095);
        s.stamp(blot(7.58, 1.32 * y, 0.044, 7, 0.08, 1.26, 0.67), line);
        if (s.fine) {
          s.stamp(
            [
              [6.56, 0],
              [7.18, -0.236],
              [7.45, 0],
              [7.18, 0.236],
            ],
            cobra ? '#615934' : viper?'#3D2825':spot,
            { from: 'top' },
          );
          if (!cobra) for (let i = 0; i < 4; i++) s.stamp(blot(7.07 + i * 0.116, y * 0.95, boa?.047:0.033), line);
        }
        if(viper)for(const z of [-1,1])s.stud([7.519,y*1.57,z*.145],[.45,1,.21*z],.059,.119,spot,{sides:6});
      },{tag});
      b.part('tongue', 'head', [7.704, 0.91 * y, 0], (s) => {
        const color = cobra ? '#3D2130' : '#902E34';
        s.tube(
          [
            [7.69, 0.91 * y, 0],
            [8.14, 0.79 * y, 0],
            [8.27, 0.76 * y, 0],
          ],
          [0.037, 0.029, 0.021],
          color,
        );
        for (const sign of [-1, 1])
          s.tube(
            [
              [8.21, 0.77 * y, 0],
              [8.47, 0.85 * y, 0.133 * sign],
            ],
            [0.026, 0],
            color,
          );
      });
      b.muzzle = [7.76, 0.91 * y];
    },
  };
}

export const SNAKE_RIGS: Record<Kind, RigSpec> = {
  emerald_boa:snake('emerald_boa',.373,.442,1.11),
  gaboon_viper:snake('gaboon_viper',.394,.64,1.075),
  king_cobra: snake('king_cobra', 0.845, 0.363, 0.92),
  anaconda: snake('anaconda', 1.29, 0.566, 1.14),
  reticulated_python: snake('reticulated_python', 1.37, 0.448, 1.09),
  rattlesnake: snake('rattlesnake', 0.335, 0.452, 1.06),
};
