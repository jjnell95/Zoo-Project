// Ostrich, flamingo, two penguins and peafowl. Drawn in metres. The joint halfway down a bird's leg is its ankle, so it points back.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec, Cue, Joints } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Paint, type RigBuilder, type Ring, type Shape, type V2, type V3 } from './animals-rig.ts';

const INK = '#2A2226';
export interface BirdLeg { hip: V3; ankle: V2; sole: V2; thigh: number; shin: number; bone: number; toe: number; claws?: boolean; pairedToes?: boolean; up: Paint; low: string; feather?: number; tag?: string }
/** Thigh hidden in plumage, bare shin, ankle, long foot bone and splayed toes. */
export function birdLeg(b: RigBuilder, o: BirdLeg): void {
  const [hx, hy, z] = o.hip, [ax, ay] = o.ankle, [sx] = o.sole, f = o.feather ?? 0.5, t = o.toe, r = o.bone;
  b.leg('hind', {
    hip: o.hip, knee: [ax, ay, z], sole: [sx, 0, z], bend: 1, tag: o.tag,
    upper: s => s.limb([[hx, hy, o.thigh, o.thigh * 0.7], [hx + (ax - hx) * f, hy + (ay - hy) * f, o.shin, o.shin * 0.85], [ax, ay, r * 1.5, r * 1.4]], o.up, { z, seg: 5, caps: 'none' }),
    lower: s => { s.limb([[ax, ay + r, r * 1.5, r * 1.4], [ax + (sx - ax) * 0.25, ay * 0.75, r, r * 0.9], [sx, t * 0.12, r * 1.1, r]], o.low, { z, seg: 4 });
      if(o.pairedToes){
        // A zygodactyl foot. The outer and inner toes point back, leaving
        // an X-shaped track with two long toes ahead of the ankle.
        for(const x of [-.72,.88])for(const side of [-1,1]){
          const w=side*.53,tip:V3=[sx+t*x,.035*t,z+t*w];
          s.jointed([[sx,.136*t,z],[sx+x*t*.54,.067*t,z+.536*t*w],tip],[t*.081,t*.051,t*.031],o.low,5);
          if(s.fine)s.stud(tip,[x,-.202,w],t*.031,t*.096,INK,{sides:4});
        }
        return;
      }
      if (s.fine && o.claws) {
        for (const dir of [-1,0,1,2]) {
          const x=dir===2?-.43:dir===0?.96:.78, w=dir===2?0:dir*.48;
          s.tube([[sx,.116*t,z],[sx+x*t*.523,.057*t,z+.55*t*w],[sx+t*x,.033*t,z+t*w]],
            [t*.081,t*.044,t*.022],o.low,4);
          s.stud([sx+t*x,.032*t,z+t*w],[x,-.259,w],t*.028,t*.093,INK,{sides:4});
        }
        return;
      }
      s.sheet([[[sx - t * 0.18, 0.004, z], [sx + t * 0.72, 0.004, z - t * 0.42], [sx + t * 0.42, 0.006, z - t * 0.12], [sx + t, 0.004, z], [sx + t * 0.42, 0.006, z + t * 0.12], [sx + t * 0.72, 0.004, z + t * 0.42]]], o.low).sheet([[[sx - r, t * 0.2, z], [sx + t * 0.7, 0.008, z], [sx - r, 0.004, z]]], o.low); },
  });
}
export const BIRD: Partial<Plan> = { walk: 'biped', run: 'sprint', eat: 'peck', drink: 'peck', sleep: ['tuck'], sit: 'perch', tail: 'still', tailRun: 0.1, bob: 0.22, heave: 0.02, oneLeg: 0.1, headDown: -0.7, neckMax: 2.6, walkNeck: 0, runNeck: -0.12, shy: 0.55, look: 1.3 };

/** One bird follows the other half a beat behind. The inner and outer
 * feathers open from the shoulders outward on the way up from the bow. */
export const craneDance:NonNullable<Plan['pose']>=(j,c)=>{
  const dance=c.p.fan,beat=c.displayTime===undefined?c.t*3.94+c.seed*4:(c.displayTime-(c.male?1.785:2.395))*Math.PI,
    down=.5-.5*Math.cos(beat),showing=dance*(.407+.56*(1-down))+(1-dance)*.839*c.p.wing;
  const lift=dance*Math.cos(beat-.355)*.45+(1-dance)*.083*Math.sin(c.t*7);
  for(const w of j.rig.wings){
    const side=j.rig.parts[w].side,tip=j.at(side>0?'handR':'handL');
    j.ry[w]=side*1.147*showing;j.rx[w]=-side*(.408+lift)*showing;
    j.rz[w]=-.185*showing;
    if(tip<0)continue;
    j.ry[tip]=side*.314*showing;j.rz[tip]=-.304*showing;
    j.rx[tip]=side*(.217-lift*.33)*showing;
  }
  if(dance>.001){
    const bow=dance*down*down;
    j.rz[j.at('neck')]-=1.23*bow;
    j.rz[j.at('neck2')]+=.24*bow;
    j.rz[j.at('head')]+=.232*bow;
    j.rz[0]+=.081*dance-.194*bow;
    const jaw=j.at('jaw');
    if(jaw>=0)j.rz[jaw]-=.112*dance*(1-down);
  }
};

/* ---- ostrich ---- */
const SKIN = '#D9B3A0', DOWN = '#6E625C';
const ostrich: RigSpec = {
  size: 0.45, len: 1.75, young: 0.3, female: 0.93, plan: { ...BIRD, bob: 0.12, neckW: [0.88, 0.12], neckMax: 3.1, stride: 1.1, headDown: -1.0, shy: 0.75, oneLeg: 0 },
  build(b) {
    const cock = b.v.male && !b.v.young, C = cock ? '#2B272B' : '#8A7A6C', D = cock ? '#1D1A1E' : DOWN, PL = cock ? '#F6F2EA' : '#B9A998', tag = cock ? 'cock' : '';
    b.part('torso', null, [0, 1.2, 0], s => s.hull([[-0.52, 1.3, 1.12, 0.1], [-0.42, 1.46, 0.95, 0.26], [-0.12, 1.52, 0.86, 0.33], [0.18, 1.46, 0.9, 0.29], [0.36, 1.34, 1.0, 0.19], [0.46, 1.24, 1.1, 0.08]], shade(C, C, D), { seg: 8 }), { tag });
    b.pair('wing', 'torso', [0.22, 1.36, 0.25], s => {
      s.hull([[-0.46, 1.26, 1.14, 0.03], [-0.28, 1.44, 1.02, 0.09], [-0.02, 1.48, 0.96, 0.12], [0.2, 1.42, 1.06, 0.09], [0.32, 1.32, 1.18, 0.02]], shade(C, C, D), { seg: 7, z: [0.2, 0.23, 0.26, 0.23, 0.2] });
      s.sheet([[[0.14, 1.12, 0.33], [0.1, 0.88, 0.34], [0, 0.98, 0.36], [-0.07, 0.82, 0.36], [-0.17, 0.95, 0.35], [-0.3, 0.86, 0.33], [-0.32, 1.06, 0.29], [-0.1, 1.12, 0.36]]], PL);
    }, { chiral: true, tag });
    b.part('tail', 'torso', [-0.46, 1.3, 0], s => { for (const [y, z, l] of [[1.36, 0, 0.36], [1.28, 0.09, 0.32], [1.28, -0.09, 0.32], [1.16, 0.06, 0.34], [1.16, -0.06, 0.34]]) s.sheet([[[-0.44, y + 0.07, z], [-0.46 - l * 0.6, y + 0.1, z * 1.6], [-0.46 - l, y - 0.06, z * 1.8], [-0.46 - l * 0.7, y - 0.14, z * 1.5], [-0.44, y - 0.09, z]]], PL); }, { tag });
    b.part('neck', 'torso', [0.38, 1.24, 0], s => { s.limb([[0.32, 1.24, 0.13, 0.12], [0.5, 1.38, 0.065, 0.058], [0.56, 1.62, 0.046, 0.042], [0.57, 1.8, 0.04, 0.036]], cock ? bands('#F6F2EA', SKIN) : bands(C, '#C9AD9A'), { caps: 'none' }); }, { tag });
    b.part('neck2', 'neck', [0.57, 1.8, 0], s => s.limb([[0.57, 1.78, 0.04, 0.036], [0.55, 2.0, 0.036, 0.032], [0.56, 2.16, 0.036, 0.033]], cock ? SKIN : '#C9AD9A', { caps: 'none' }), { tag });
    b.part('head', 'neck2', [0.56, 2.16, 0], s => s.limb([[0.52, 2.18, 0.035, 0.04], [0.58, 2.19, 0.056, 0.055], [0.66, 2.17, 0.036, 0.042], [0.76, 2.145, 0.018, 0.034], [0.79, 2.14, 0.008, 0.018]], (_, i) => (i > 1 ? '#C98F7B' : DOWN), { seg: 7 }).gaze(0.61, 2.195, 0.02));
    birdLeg(b, { hip: [0.02, 1.1, 0.16], ankle: [-0.1, 0.56], sole: [0.03, 0], thigh: 0.2, shin: 0.075, bone: 0.032, toe: 0.2, up: bands(cock ? SKIN : '#C9AD9A', cock ? SKIN : '#C9AD9A'), low: '#B98A76', feather: 0.55, tag });
    b.muzzle = [0.8, 2.12];
  },
};

/* ---- American flamingo ---- */
const CORAL = '#F58E86', CORAL_D = '#EE6A66', SALMON = '#F9AEA2';
const flamingo: RigSpec = {
  size: 0.3, len: 1.1, young: 0.35, female: 0.92,
  plan: { ...BIRD, eat: 'filter', peck:[.04,0,2.483,-1.18], bob: 0.1, neckW: [0.9, 0.1], headDown: -2.1, neckMax: 3.2, sleep: ['stork'], oneLeg: 0.5, shy: 0.2, wade: true, heave: 0.015 },
  build(b) {
    const chick = b.v.young, A = chick ? '#B9B0A6' : CORAL, B = chick ? '#A39A91' : CORAL_D, L = chick ? '#CFC7BC' : SALMON, tag = chick ? 'gray' : '';
    b.part('torso', null, [0, 0.86, 0], s => s.hull([[-0.34, 0.86, 0.81, 0.03], [-0.24, 0.95, 0.77, 0.09], [-0.04, 1.0, 0.72, 0.125], [0.12, 0.98, 0.74, 0.105], [0.22, 0.91, 0.79, 0.05]], shade(L, A, B, 40, 120), { seg: 7 }), { tag });
    b.pair('wing', 'torso', [0.1, 0.94, 0.09], s => s.hull([[-0.42, 0.855, 0.825, 0.008], [-0.26, 0.94, 0.8, 0.035], [-0.04, 0.98, 0.785, 0.048], [0.14, 0.93, 0.83, 0.02]], (a, i) => (i === 0 && !chick ? INK : a < 70 ? L : B), { seg: 6, z: [0.035, 0.075, 0.095, 0.085] }), { chiral: true, tag });
    b.part('neck', 'torso', [0.18, 0.86, 0], s => s.limb([[0.14, 0.86, 0.075, 0.065], [0.26, 0.88, 0.046, 0.04], [0.36, 0.97, 0.034, 0.03], [0.375, 1.1, 0.03, 0.027], [0.33, 1.24, 0.028, 0.025]], A, { seg: 5, caps: 'none' }), { tag });
    b.part('neck2', 'neck', [0.33, 1.24, 0], s => s.limb([[0.33, 1.23, 0.028, 0.025], [0.285, 1.36, 0.026, 0.024], [0.285, 1.5, 0.026, 0.024], [0.34, 1.58, 0.027, 0.025]], A, { seg: 5, caps: 'none' }), { tag });
    b.part('head', 'neck2', [0.34, 1.58, 0], s => {
      s.limb([[0.31, 1.57, 0.032, 0.03], [0.365, 1.595, 0.046, 0.04], [0.415, 1.575, 0.034, 0.031]], A, { seg: 6 });
      s.limb([[0.405, 1.58, 0.032, 0.027], [0.465, 1.553, 0.029, 0.023], [0.497, 1.505, 0.028, 0.021], [0.488, 1.447, 0.006, 0.006]], bands('#F3E3D0', '#F1A89A', INK), { seg: 5 }).gaze(0.385, 1.6, 0.01, '#E9D9A0');
    }, { tag });
    birdLeg(b, { hip: [-0.02, 0.8, 0.045], ankle: [-0.05, 0.4], sole: [0.0, 0], thigh: 0.05, shin: 0.017, bone: 0.0125, toe: 0.11, up: bands(A, chick ? '#8C847C' : '#EA7C7E'), low: chick ? '#8C847C' : '#EA7C7E', feather: 0.25, tag });
    b.muzzle = [0.465, 1.495];
  },
};

/* ---- African penguin ---- */
const TUX = '#2B2A31', SHIRT = '#F7F3EA';
/** A penguin's wing is a stiff paddle: thick at the leading edge, dark outside and pale within, its root sunk in the shoulder. `l` is its length, `c` its widest chord and `out` how far the tip stands off the body. */
export function flipper(s: Shape, [x, y, z]: V3, l: number, c: number, out: number, top: string, under: string): void {
  s.foil([[[x + c * 0.34, y + l * 0.05, z - c * 0.4], [x - c * 0.22, y + l * 0.03, z - c * 0.4], c * 0.1], [[x + c * 0.58, y - l * 0.14, z + out * 0.3], [x - c * 0.36, y - l * 0.17, z + out * 0.32], c * 0.15], [[x + c * 0.5, y - l * 0.5, z + out * 0.68], [x - c * 0.5, y - l * 0.54, z + out * 0.7], c * 0.13], [[x + c * 0.16, y - l * 0.82, z + out * 0.92], [x - c * 0.56, y - l * 0.84, z + out * 0.93], c * 0.085], [[x - c * 0.3, y - l, z + out], [x - c * 0.5, y - l * 0.99, z + out], c * 0.02]], [0, 0.1, 1], top, under);
}
/** A webbed foot flat on the ground: a pad that fans out forward, three toes lying on it and a blunt nail on each. `l` is its length ahead of the ankle. */
export function webFoot(s: Shape, x: number, z: number, l: number, color: string, nail: string): void {
  s.limb([[x - l * 0.42, l * 0.2, l * 0.2, l * 0.2], [x + l * 0.1, l * 0.15, l * 0.14, l * 0.36], [x + l * 0.62, l * 0.085, l * 0.08, l * 0.56], [x + l * 0.86, l * 0.05, l * 0.045, l * 0.5]], color, { z, seg: 6 });
  if (s.fine) for (const d of [-1, 0, 1]) { const w = d * l * 0.46, e = d ? 0.9 : 1.04; s.tube([[x - l * 0.05, l * 0.3, z + w * 0.15], [x + l * 0.5 * e, l * 0.2, z + w * 0.62], [x + l * e, l * 0.1, z + w]], [l * 0.13, l * 0.1, l * 0.065], color, 4).stud([x + l * e, l * 0.1, z + w], [1, -0.35, d * 0.4], l * 0.06, l * 0.2, nail, { sides: 4 }); }
}
/** Slow balancing sweeps on land. Under water each flipper beats from
 * the shoulder and changes its angle of attack on the return stroke. */
export function flippers(j:Joints,c:Cue){
  const big=j.rig.spec.len>1,swim=c.act==='swim',d=c.porpoise;
  const beat=c.t*(big?6.7:8.34)+c.seed*8.52+(d?.t??0)*.14;
  const glide=d?.glide??0,drive=.34+.49*c.mv+.32*(d?.push??0);
  const wave=Math.sin(beat);
  for(const i of j.rig.wings){
    const side=j.rig.parts[i].side;
    if(!swim){
      j.rx[i]=-side*((big?.05:.12)+(big?.18:.3)*c.mv+c.p.wing*.76+.036*Math.sin(c.t*1.3+c.seed*20));
      continue;
    }
    const stroke=drive*(1-glide);
    j.rx[i]=-side*(.79+.368*c.mv+.264*stroke*wave-.882*glide);
    j.ry[i]=side*(.486*stroke*Math.cos(beat)+.106*glide);
    j.rz[i]=.17*stroke*Math.sin(beat+.48)-.07;
  }
}
const penguin: RigSpec = {
  joinedNeck: true,
  size: 0.16, len: 0.64, young: 0.4, female: 0.95,
  plan: { ...BIRD, walk: 'waddle', run: 'waddle', bob: 0, sleep: ['stand', 'prone'], sit: 'haunch', oneLeg: 0, swimPitch: -1.45, waterline: 0.62, peck:[-1.13,.19,.98,-1.72], headDown: -0.2, neckMax: 1.4, shy: 0.15, tail: 'still', heave: 0,
    pose:flippers },
  build(b) {
    const chick = b.v.young, K = chick ? '#7B706B' : TUX, W = chick ? '#B8ACA2' : SHIRT, HORN = chick ? '#4A4446' : '#26232A', tag = chick ? 'down' : '';
    // Draw the body and neck from a single outline before splitting them
    // at the shoulder. The high collar must move with the skull in a call.
    const T: Ring[] = [[.018,.489,.076,.082,.071], [0.0165, 0.468, 0.085, 0.093, 0.079], [0.016, 0.458, 0.089, 0.097, 0.082], [0.0155, 0.446, 0.093, 0.101, 0.084], [0.015, 0.433, 0.097, 0.105, 0.087], [0.0145, 0.418, 0.102, 0.109, 0.089], [0.014, 0.4, 0.108, 0.114, 0.092], [0.0143, 0.385, 0.112, 0.117, 0.093], [0.016, 0.31, 0.128, 0.13, 0.1], [0.012, 0.19, 0.126, 0.132, 0.102], [-0.008, 0.095, 0.092, 0.106, 0.088], [-0.02, 0.052, 0.045, 0.062, 0.055]];
    const neck: Ring[] = [[.026,.59,.03,.031],[.025,.571,.049,.049],[.024,.553,.053,.055],
      [.022,.53,.058,.064],[.021,.508,.068,.072]];
    const form = [...neck, ...T], shoulder = neck.length + 1;
    const coat = (s: Shape, head: boolean) => s.limb(form, (a, j) => {
      // Black throat and nape with a white band that runs to the eye.
      if (j < 3) return a < 60 || a > 114 ? K : W;
      const i = j - neck.length;
      const horseshoe = !chick && i > 5 && i < 10 && a > (s.fine ? 47 : 35) && a < 65;
      return a > 88 || horseshoe ? K : W;
    }, { seg: 12, soft: 2, span: head ? [0, shoulder] : [shoulder, form.length-1], caps: head ? 'none' : 'end' });
    b.part('torso', null, [-0.02, 0.3, 0], s => {
      coat(s, false);
      const lo = s.fine ? 47 : 35, hi = 65;
      if (chick) return;
      // Over the top of the breast it is an arch, which no ring of colour can be. It is cut to lie on the rings the breast is drawn with, a hair clear of them.
      const ring = (i: number, a: number): V3 => { const p = T[i - 1], q = T[i + 1], u = Math.atan2(q[1] - p[1], q[0] - p[0]), [x, y, r, w = r] = T[i], d = Math.cos(a) * (r + 0.0024); return [x - Math.sin(u) * d, y + Math.cos(u) * d, Math.sin(a) * (w + 0.0024)]; };
      const on = (y: number, deg: number, z: number): V3 => { let i = 1; while (i < 6 && T[i + 1][1] > y) i++; const f = (T[i][1] - y) / (T[i][1] - T[i + 1][1]), a = (deg * Math.PI) / 180, A = ring(i, a), B = ring(i + 1, a); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, (A[2] + (B[2] - A[2]) * f) * z]; };
      const arch = (deg: number, top: number, wide: number) => (deg >= wide ? 0.385 : 0.385 + (top - 0.385) * (1 - (deg / wide) ** 1.7) ** (1 / 1.7)), band: V3[][] = [], cut = s.fine ? [0, 6, 12, 18, 24, 30, 36, 41, 45, 47, 53, 59, 65] : [0, 12, 24, 36, 47, 56, 65], m = s.fine ? 3 : 1;
      for (let j = 0; j + 1 < cut.length; j++) for (let k = 0; k < m; k++) for (const z of [1, -1]) {
        const at = (deg: number, f: number) => { const y0 = arch(deg, 0.444, lo), y1 = arch(deg, 0.468, hi); return on(y0 + (y1 - y0) * f, deg, z); }, A = at(cut[j], (k + 1) / m), B = at(cut[j + 1], (k + 1) / m), C = at(cut[j + 1], k / m), D = at(cut[j], k / m);
        band.push(z > 0 ? [A, B, C] : [A, C, B], z > 0 ? [A, C, D] : [A, D, C]);
      }
      s.face(band, K);
      // Then the few spots no two birds share.
      for (const [z, y, r] of [[0.03, 0.335, 0.008], [-0.036, 0.29, 0.0065], [0.018, 0.235, 0.007], [-0.012, 0.38, 0.0055], [0.05, 0.26, 0.005], [-0.05, 0.2, 0.006]]) s.stamp(blot(z, y, r, 5, 0.3), K, { from: 'front', eps: 0.0025 });
    }, { tag });
    b.part('neck', 'torso', [.02,.51,0], s => coat(s, true), { tag });
    b.part('head', 'neck', [0.025, 0.56, 0], s => {
      s.limb([[-0.034, 0.588, 0.03, 0.032], [-0.006, 0.597, 0.05, 0.05], [0.03, 0.598, 0.054, 0.051], [0.062, 0.59, 0.042, 0.04], [0.084, 0.58, 0.026, 0.024]], K, { seg: 10 });
      // The bill is deep and blunt, hooked at the tip, with a pale bar across it.
      s.limb([[0.07, 0.574, 0.027, 0.022, 0.005], [0.102, 0.57, 0.025, 0.017, 0.004], [0.122, 0.566, 0.022, 0.014, 0.004], [0.134, 0.562, 0.019, 0.012, 0.004], [0.147, 0.555, 0.011, 0.007, 0.004], [0.151, 0.546, 0.002, 0.002]], bands(HORN, HORN, chick ? HORN : '#B5B1AE', HORN), { seg: 8 });
      if (!chick) {
        s.stamp(stripe([[0.076, 0.609], [0.05, 0.63], [0.014, 0.634], [-0.01, 0.614], [-0.012, 0.585], [0.002, 0.558], [0.02, 0.543]], [0.004, 0.01, 0.015, 0.02, 0.024, 0.028, 0.03]), W, { eps: 0.002 });
        s.stamp(stripe([[0.082, 0.597], [0.062, 0.612], [0.04, 0.617]], [0.008, 0.012, 0.004]), '#E79A93', { eps: 0.002 });
      }
      s.gaze(0.05, 0.598, 0.0105, INK, chick ? undefined : { iris: '#7A5234', lid: '#E79A93', tilt: -0.2 });
    }, { tag });
    b.part('jaw', 'head', [0.066, 0.571, 0], s => s.limb([[0.064, 0.571, 0.004, 0.02, 0.017], [0.1, 0.567, 0.003, 0.015, 0.014], [0.122, 0.563, 0.003, 0.012, 0.012], [0.134, 0.559, 0.003, 0.009, 0.009], [0.145, 0.553, 0.002, 0.004, 0.004]], bands(HORN, HORN, chick ? HORN : '#B5B1AE', HORN), { seg: 6 }), { tag });
    b.pair('wing', 'torso', [0.01, 0.43, 0.105], s => flipper(s, [0.012, 0.435, 0.105], 0.25, 0.066, 0.05, K, W), { chiral: true, tag });
    b.part('tail', 'torso', [-0.06, 0.09, 0], s => s.limb([[-0.05, 0.1, 0.03, 0.036], [-0.09, 0.06, 0.016, 0.03], [-0.12, 0.03, 0.006, 0.018]], K, { seg: 5 }), { tag });
    b.leg('hind', { hip: [-0.01, 0.12, 0.05], knee: [0.004, 0.06, 0.05], sole: [-0.005, 0, 0.05], bend: -1, upper: s => s.limb([[-0.01, 0.13, 0.03], [0.004, 0.055, 0.02]], W, { z: 0.05, seg: 5 }), lower: s => { s.limb([[0.004, 0.065, 0.02], [-0.005, 0.014, 0.018]], TUX, { z: 0.05, seg: 5 }); webFoot(s, -0.005, 0.05, 0.052, TUX, INK); }, tag });
    b.muzzle = [0.15, 0.545];
  },
};

/* ---- emperor penguin: twice the height, a gray-blue back, and gold at the ear ---- */
const DUSK = '#4E5966', DUSK_D = '#23242C', GOLD = '#F2B63C', GOLD_L = '#F9E3A0';
const emperor_penguin: RigSpec = {
  joinedNeck: true,
  size: 0.28, len: 1.14, young: 0.36, female: 0.96,
  plan: { ...BIRD, walk: 'waddle', run: 'waddle', bob: 0, sleep: ['stand', 'prone'], sit: 'haunch', oneLeg: 0, swimPitch: -1.45, waterline: 0.62, peck:[-1.24,.19,.98,-1.83], headDown: -0.2, neckMax: 1.6, shy: 0.1, tail: 'still', heave: 0,
    pose:flippers },
  build(b) {
    const chick = b.v.young, K = chick ? '#A9AEB2' : DUSK, E = chick ? '#989DA2' : DUSK_D, W = chick ? '#C7CACB' : SHIRT, tag = chick ? 'down' : '';
    const form: Ring[] = [[.045,1.085,.05,.054],[.045,1.065,.065,.071],[.045,1.049,.079,.08],
      [.044,1.018,.086,.089],[.043,.983,.097,.104],[.04,.948,.11,.122], [0.035, 0.9, 0.13, 0.145, 0.12], [0.03, 0.8, 0.165, 0.18, 0.145], [0.035, 0.6, 0.212, 0.215, 0.165], [0.03, 0.36, 0.215, 0.222, 0.175], [-0.01, 0.17, 0.155, 0.18, 0.15], [-0.03, 0.09, 0.08, 0.11, 0.1]];
    const shoulder = 6;
    const coat = (s: Shape, head: boolean) => s.limb(form, (a, i) => {
      if (a > 92) return i < 4 ? E : K;
      if (!chick && a > 78 && i < 10) return E;
      return !chick && i < shoulder ? GOLD_L : W;
    }, { seg: 10, soft: 4, span: head ? [0, shoulder] : [shoulder, form.length-1], caps: head ? 'none' : 'end' });
    b.part('torso', null, [-.03,.56,0], s => coat(s, false), { tag });
    b.part('neck', 'torso', [.04,.95,0], s => coat(s, true), { tag });
    b.part('head', 'neck', [0.045, 1.05, 0], s => {
      s.limb([[-0.035, 1.085, 0.055, 0.058], [0.035, 1.095, 0.085, 0.082], [0.105, 1.085, 0.06, 0.056], [0.14, 1.075, 0.034, 0.03], [0.205, 1.045, 0.017, 0.016], [0.232, 1.026, 0.006, 0.006]], (a, i) => (chick ? (i > 2 ? '#2F3036' : i > 0 && a > 40 ? '#F4F2EC' : E) : i > 2 && a > 100 ? '#E8806A' : E), { seg: 8, soft: 4 });
      if (!chick) for (const z of [1, -1]) s.stamp([[0.045, 1.115], [0.075, 1.085], [0.06, 1.035], [0.02, 1.01], [-0.03, 1.015], [-0.035, 1.06], [0, 1.1]], GOLD, { eps: 0.004, side: z as 1 | -1 });
      s.gaze(.098, 1.1, .012, '#100D12', { iris: chick ? '#483831' : '#735037', lid: '#15151D', fold: chick ? '#B2AFAD' : '#414046', tilt: -.16 });
    }, { tag });
    b.pair('wing', 'torso', [0.02, 0.84, 0.17], s => flipper(s, [0.02, 0.845, 0.172], 0.43, 0.115, 0.07, K, chick ? K : W), { chiral: true, tag });
    b.part('tail', 'torso', [-0.1, 0.16, 0], s => s.limb([[-0.09, 0.18, 0.05, 0.05], [-0.2, 0.05, 0.016, 0.035]], K, { seg: 5 }), { tag });
    b.leg('hind', { hip: [-0.015, 0.2, 0.085], knee: [0.005, 0.1, 0.085], sole: [-0.01, 0, 0.085], bend: -1, upper: s => s.limb([[-0.015, 0.22, 0.055], [0.005, 0.09, 0.036]], W, { z: 0.085, seg: 6 }), lower: s => { s.limb([[0.005, 0.11, 0.036], [-0.01, 0.022, 0.032]], E, { z: 0.085, seg: 5 }); webFoot(s, -0.01, 0.085, 0.088, '#2B2A30', INK); }, tag });
    b.muzzle = [0.235, 1.02];
  },
};

/* ---- Indian peafowl ---- */
const ROYAL = '#1F5FA8', TEAL = '#1D7F6F', BRONZE = '#6B6236', LEAF = '#4C7A3F';
const FEATHERS: [number, number][] = [];                       // length and angle of each eyed feather in the open fan
for (const [n, r, a] of [[11, 1.27, 1.48], [10, 1.0, 1.38], [7, 0.74, 1.2]]) for (let i = 0; i < n; i++) FEATHERS.push([r * (1 - 0.07 * Math.abs((i / (n - 1)) * 2 - 1)), ((i / (n - 1)) * 2 - 1) * a]);
const peafowl: RigSpec = {
  size: 0.28, len: 1.1, young: 0.35, female: 0.82,
  plan: { ...BIRD, bob: 0.3, neckW: [1], headDown: -0.9, shy: 0.7,
    // The train is drawn open and flat. Closed it is squeezed to a narrow bundle and trails, in display it opens and stands up behind him.
    pose: (j, c) => { const t = j.at('train'); if (t < 0) return; const f = c.p.fan, e = f * f * (3 - 2 * f), k = c.t * 26; j.sz[t] = 0.085 + 0.915 * e; j.sy[t] = 1.0; j.sx[t] = 1 - 0.12 * e; j.oy[t] = -0.08 * e + 0.005 * (1 - e); j.ox[t] = 0.07 - 0.12 * e; for (const w of j.rig.wings) j.rx[w] *= 0.35; j.rz[t] = 0.19 - 1.77 * e - 0.15 * c.p.df + 0.012 * Math.sin(k) * e; j.ry[t] = 0.05 * Math.sin(c.t * 1.2) * (1 - e) - c.turn * 0.12 * (1 - e); } },
  build(b) {
    const cock = b.v.male && !b.v.young, M = cock ? ROYAL : '#8B7355', N = cock ? ROYAL : '#4E7F6A', tag = cock ? 'cock' : '';
    b.part('torso', null, [0, 0.38, 0], s => {
      s.hull([[-0.24, 0.42, 0.34, 0.03], [-0.16, 0.48, 0.29, 0.085], [0, 0.5, 0.25, 0.11], [0.12, 0.48, 0.28, 0.09], [0.19, 0.42, 0.33, 0.04]], (a, i) => (cock ? (i > 1 ? ROYAL : a < 70 ? TEAL : '#2C3A4A') : a > 110 ? '#E3D6C0' : M), { seg: 8 });
    }, { tag });
    b.pair('wing', 'torso', [0.08, 0.44, 0.085], s => s.hull([[-0.25, 0.4, 0.36, 0.008], [-0.14, 0.45, 0.33, 0.028], [0.02, 0.475, 0.325, 0.04], [0.13, 0.44, 0.37, 0.012]], (_, i) => (i === 0 ? (cock ? '#C4702F' : '#6B5540') : cock ? '#B89A6C' : '#7A6449'), { seg: 6, z: [0.045, 0.07, 0.08, 0.07] }), { chiral: true, tag });
    b.part('neck', 'torso', [0.14, 0.42, 0], s => s.limb([[0.1, 0.4, 0.085, 0.075], [0.19, 0.51, 0.05, 0.045], [0.215, 0.64, 0.034, 0.03], [0.225, 0.72, 0.03, 0.028]], N, { seg: 6, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.225, 0.72, 0], s => {
      s.limb([[0.2, 0.735, 0.026, 0.026], [0.24, 0.74, 0.037, 0.033], [0.275, 0.732, 0.022, 0.02], [0.315, 0.718, 0.004, 0.005]], (_, i) => (i > 1 ? '#8C8276' : M), { seg: 6 });
      s.stamp([[0.235, 0.765], [0.275, 0.742], [0.262, 0.735], [0.232, 0.748]], '#F4F0E6').stamp([[0.225, 0.735], [0.262, 0.727], [0.24, 0.714]], '#F4F0E6').gaze(0.253, 0.743, 0.007);
      for (const a of [-0.5, -0.2, 0.1, 0.4]) s.sheet([[[0.232, 0.77, 0], [0.225 + Math.sin(a) * 0.085 - 0.012, 0.77 + Math.cos(a) * 0.085, 0], [0.225 + Math.sin(a) * 0.105, 0.77 + Math.cos(a) * 0.105, 0], [0.225 + Math.sin(a) * 0.085 + 0.012, 0.77 + Math.cos(a) * 0.085, 0]]], cock ? '#2A6FB8' : '#5C7A5A');
    }, { tag });
    if (cock) b.part('train', 'torso', [-0.2, 0.45, 0], s => {
      // Arched like a roof: closed it has a ridge and hanging sides, open it cups toward the hen.
      const at = (r: number, a: number, y: number): V3 => [-0.2 - Math.cos(a) * r, 0.43 + y + 0.13 * Math.min(1, r * 1.6) * (Math.cos(a) - 0.45) - 0.05 * r, Math.sin(a) * r];
      fan(s, at, 1.42, 1.55, 24, LEAF, BRONZE, 0); fan(s, at, 0.44, 1.5, 8, '#A9863A', BRONZE, 0.008);
      for (const [r, a] of FEATHERS) for (const [k, c, h] of [[0.088, '#B08B34', 0.005], [0.062, '#27A08B', 0.009], [0.034, '#1D2F6F', 0.013]] as [number, string, number][]) s.face([[at(r + k, a, h), at(r, a + (k * 0.9) / r, h), at(r - k, a, h), at(r, a - (k * 0.9) / r, h)]], c);
    });
    b.part('tail', 'torso', [-0.2, 0.42, 0], s => s.hull([[-0.52, 0.37, 0.35, 0.05], [-0.4, 0.42, 0.365, 0.07], [-0.16, 0.46, 0.37, 0.05]], '#6B5540', { seg: 6 }), { tag });
    birdLeg(b, { hip: [0.01, 0.34, 0.05], ankle: [-0.03, 0.17], sole: [0.02, 0], thigh: 0.06, shin: 0.022, bone: 0.01, toe: 0.085, up: bands(cock ? '#2C3A4A' : '#CDBFA6', '#9A8D7C'), low: '#9A8D7C', feather: 0.55, tag });
    b.muzzle = [0.32, 0.705];
  },
};
/** A half disc of feathers with a scalloped rim. */
function fan(s: Shape, at: (r: number, a: number, y: number) => V3, R: number, half: number, n: number, top: string, under: string, y: number): void {
  const rim: V3[] = [], f: V3[][] = [], u: V3[][] = [];
  for (let i = 0; i <= n; i++) rim.push(at(R * (i % 2 ? 1 : 0.94) * (1 - 0.06 * Math.abs((i / n) * 2 - 1)), ((i / n) * 2 - 1) * half, y));
  const o = at(0, 0, y);
  for (let i = 0; i < n; i++) { f.push([o, rim[i], rim[i + 1]]); u.push([[o[0], o[1] - 0.004, o[2]], [rim[i][0], rim[i][1] - 0.004, rim[i][2]], [rim[i + 1][0], rim[i + 1][1] - 0.004, rim[i + 1][2]]]); }
  s.sheet(f, top); s.sheet(u, under);
}

export const BIRDS: Partial<Record<SpeciesId, RigSpec>> = { ostrich, flamingo, penguin, emperor_penguin, peafowl };
