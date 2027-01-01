// The recently lost: five big beasts of the Ice Age and after, and one pigeon. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, scatter, shade, stripe, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { CAT, cat } from './animals-hunters.ts';

const INK = '#231E22';
/** Half width of a trunk at height y above the point x of its length. The section is an octagon. */
const girth = (sl: Slice[], x: number, y: number): number => {
  const i = Math.max(1, Math.min(sl.length - 1, sl.findIndex(q => q[0] >= x))), p = sl[i - 1], q = sl[i], t = (x - p[0]) / (q[0] - p[0]), at = (k: 1 | 2 | 3) => p[k] + (q[k] - p[k]) * t, top = at(1), low = at(2), r = Math.min(1, Math.abs((2 * y - top - low) / (top - low)));
  return at(3) * (r < 0.707 ? 1 - 0.414 * r : (1 - r) * 2.414);
};
/** A ragged curtain of long hair on both sides, hung on the trunk at height y from x0 to x1 and coming down to `hem` in the middle.
 *  It lifts and closes on the body toward either end, so it grows out of the coat instead of being pinned to it. */
const skirt = (s: Shape, sl: Slice[], x0: number, x1: number, n: number, y: number, hem: number, c: string, out: number) => {
  const p = Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2), x = x0 + (x1 - x0) * t, k = Math.abs(2 * t - 1) ** 3; return { x, h: hem + (y - hem) * 0.72 * k, z: girth(sl, x, y) - 0.012, o: out * (1 - k) }; });
  for (const q of [1, -1]) for (let i = 0; i < n; i++) {
    const a = p[i * 2], m = p[i * 2 + 1], b = p[i * 2 + 2];
    s.sheet([[[a.x, y, a.z * q], [a.x, a.h + 0.16 * (y - a.h), (a.z + a.o * 0.7) * q], [m.x, m.h - (i % 2 ? 0.09 : 0) * (y - hem), (m.z + m.o) * q], [b.x, b.h + 0.16 * (y - b.h), (b.z + b.o * 0.7) * q], [b.x, y, b.z * q]]], c);
  }
};

/* ---- woolly mammoth: dome, hump, and a back that slopes away ---- */
const SHAG = '#8A5435', SHAG_D = '#5E3823', SHAG_L = '#A96C44', IVORY = '#F1E6CC';
const mammoth: RigSpec = {
  size: 1.3, len: 5.1, young: 0.32, female: 0.84,
  plan: { run: 'amble', eat: 'trunk', drink: 'trunk', sleep: ['stand'], sit: 'sternal', walkNeck: 0, runNeck: 0, look: 0.45, tail: 'swish', shy: 0.1, heave: 0.04, stride: 0.95, lift: 0.75,
    pose: (j, c) => { j.grow[j.rig.trunk[0]] = 0.68 + 0.32 * c.grown; for (const e of j.rig.ears) { const s = j.rig.parts[e].side; j.rz[e] = 0; j.rx[e] = 0; j.ry[e] = s * 0.18 * (0.5 + 0.5 * Math.sin(c.t * 1.2 + c.seed * 9)) * (1 - c.p.still); } } },
  build(b) {
    const calf = b.v.young, tusk = calf ? 0.12 : b.v.male ? 1 : 0.7, coat = shade(SHAG_L, SHAG, SHAG_D, 40, 150);
    b.part('torso', null, [-0.1, 1.9, 0], s => {
      const trunk: Slice[] = [[-1.62, 2.02, 1.3, 0.2], [-1.46, 2.32, 1.02, 0.6], [-0.95, 2.62, 0.84, 0.85], [-0.2, 2.9, 0.78, 0.96], [0.42, 3.2, 0.82, 0.92], [0.85, 3.16, 0.95, 0.74], [1.2, 2.85, 1.25, 0.46]];
      s.hull(trunk, coat); skirt(s, trunk, -1.45, 1.05, 8, 1.62, 0.62, SHAG_D, 0.07); skirt(s, trunk, -1.38, 0.98, 7, 2.15, 1.12, SHAG, 0.1);
    });
    b.part('head', 'torso', [0.95, 2.6, 0], s => {
      s.hull([[0.82, 2.95, 1.95, 0.42], [1.05, 3.42, 1.82, 0.52], [1.36, 3.62, 1.7, 0.5], [1.66, 3.3, 1.6, 0.42], [1.88, 2.7, 1.62, 0.33]], (a, i) => (a > 130 ? SHAG_D : i > 1 && a < 50 ? '#8A5A3C' : i === 1 && a < 50 ? SHAG_D : a < 40 ? SHAG_L : SHAG));
      s.limb([[1.3, 1.78, 0.24, 0.24], [1.55, 1.52, 0.12, 0.12], [1.64, 1.3, 0.01, 0.01]], SHAG_D, { seg: 5, caps: 'none' });                 // beard
      const k = tusk; for (const z of [1, -1]) s.tube(k < 0.2 ? [[1.72, 1.8, 0.2 * z], [1.86, 1.66, 0.24 * z]] : [[1.68, 1.86, 0.2 * z], [1.68 + 0.34 * k, 1.86 - 0.58 * k, (0.2 + 0.32 * k) * z], [1.68 + 0.86 * k, 1.86 - 0.96 * k, (0.2 + 0.5 * k) * z], [1.68 + 1.36 * k, 1.86 - 0.86 * k, (0.2 + 0.42 * k) * z], [1.68 + 1.62 * k, 1.86 - 0.42 * k, (0.2 + 0.16 * k) * z], [1.68 + 1.55 * k, 1.86 - 0.02 * k, (0.2 - 0.06 * k) * z]], k < 0.2 ? [0.05, 0.01] : [0.11, 0.105, 0.095, 0.08, 0.055, 0.006], IVORY, 6);
      s.gaze(1.62, 2.5, 0.05);
    }, { tag: calf ? 'calf' : b.v.male ? 'bull' : 'cow' });
    b.pair('ear', 'head', [1.12, 2.68, 0.48], s => s.plate([[0.02, 0.2], [-0.2, 0.24], [-0.38, 0.08], [-0.36, -0.2], [-0.16, -0.42], [0, -0.22]], [1.12, 2.68, 0.5], [0.82, 0, -0.57], [0, 1, 0.05], '#9A6A4C', { back: SHAG_D, thick: 0.03, bow: 0.1, round: true }), { chiral: true });       // small, against the frost
    b.part('trunk', 'head', [1.76, 2.3, 0], s => s.limb([[1.68, 2.52, 0.33, 0.28], [1.88, 2.05, 0.25, 0.21], [1.97, 1.62, 0.18, 0.16]], bands('#8A5A3C', SHAG), { seg: 7 }));
    b.part('trunk2', 'trunk', [1.96, 1.66, 0], s => s.limb([[1.95, 1.72, 0.18, 0.16], [2.02, 1.32, 0.14, 0.125], [2.04, 0.98, 0.115, 0.1]], bands(SHAG, SHAG_D), { seg: 7 }));
    b.part('trunk3', 'trunk2', [2.04, 1.01, 0], s => s.limb([[2.04, 1.06, 0.115, 0.1], [2.06, 0.7, 0.09, 0.08], [2.18, 0.42, 0.08, 0.075]], bands(SHAG_D, '#6B4534'), { seg: 7 }));
    b.part('tail', 'torso', [-1.55, 2.0, 0], s => s.limb([[-1.5, 2.06, 0.09], [-1.66, 1.6, 0.07], [-1.68, 1.28, 0.08], [-1.68, 1.0, 0.01]], bands(SHAG, SHAG_D), { seg: 5 }));
    const low = bands(SHAG_D, SHAG_D, '#6B4534', '#8F7A66');
    hoofLeg(b, 'front', { x: 0.7, y: 1.7, k: 0.8, z: 0.44, top: 0.42, wide: 0.3, arm: 0.3, bone: 0.21, hoof: 0.26, foot: 0, up: bands(SHAG, SHAG, SHAG_D), low, seg: 7 });
    hoofLeg(b, 'hind', { x: -1.05, y: 1.55, k: 0.72, z: 0.44, top: 0.46, wide: 0.31, arm: 0.31, bone: 0.2, hoof: 0.25, back: -0.06, foot: -0.08, bend: -1, up: bands(SHAG, SHAG, SHAG_D), low, seg: 7 });
    b.muzzle = [1.78, 1.4];
  },
};

/* ---- woolly rhinoceros: a hump, a long coat and a horn like a sword ---- */
const UMB = '#8A5A3A', UMB_D = '#5B3925', UMB_L = '#AD7B50';
function steppeRhino(giant:boolean):RigSpec {
  const colors=giant?['#BB885C','#775038','#412C26']:[UMB_L,UMB,UMB_D];
  return {
  size: giant?1.12:0.92, len: 3.6, young: 0.36, female: 0.95,
  plan: { sleep: ['sternal', 'side'], walkNeck: -0.02, runNeck: 0.1, headDown: -0.05, stride: 1.15, shy: 0.15, run: 'gallop', tail: 'still', tailRun: 1.1, heave: 0.03,
    pose(j,c){
      if(!giant||c.observing===undefined)return;
      const t=c.observing, arc=Math.sin(Math.PI*t);
      j.ry[j.rig.head]+=.59*arc*Math.sin(Math.PI*2*t);
      j.rz[j.rig.head]+=.31*arc;
    },
  },
  build(b) {
    const [UMB_L,UMB,UMB_D]=colors;
    const calf = b.v.young, k = calf ? 0.15 : b.v.male ? 1 : 0.86, coat = shade(UMB_L, UMB, UMB_D, 34, 130), tag = calf ? 'calf' : '';
    b.part('torso', null, [-0.15, 1.1, 0], s => {
      const trunk: Slice[] = [[-1.5, 1.2, 0.86, 0.12], [-1.36, 1.48, 0.62, 0.4], [-0.95, 1.63, 0.48, 0.55], [-0.35, 1.6, 0.4, 0.62], [0.22, 1.74, 0.4, 0.61], [0.62, 1.98, 0.44, 0.55], [0.96, 1.86, 0.54, 0.43], [1.18, 1.5, 0.74, 0.22]];
      if(giant){trunk[4]=[.22,1.87,.38,.67];trunk[5]=[.62,2.122,.44,.61];}
      s.hull(trunk, coat, { seg: 9 });
      for (const [y, l, c, d, x1] of [[0.62, 0.36, UMB_D, '#4A2E1F', 1], [0.95, 0.4, UMB, UMB_D, 0.96], [1.28, 0.36, UMB_L, UMB, 0.86]] as [number, number, string, string, number][]) for (let i = 0; i < 9; i++) { const x = -1.3 + (i / 8) * (x1 + 1.3); for (const z of [1, -1]) s.lock([x, y, (girth(trunk, x, y) - 0.03) * z], [x - 0.12, y - l * (0.85 + 0.25 * (i % 2)), (girth(trunk, x, y) + 0.03) * z], 0.34, [0, 0.25, z], i % 3 ? c : d, d); }
      if (!calf) for (let i = 0; i < 5; i++) for (const z of [0.08, -0.08]) s.lock([0.92 - i * 0.2, 1.9 - Math.abs(i - 1.4) * 0.05, z], [0.62 - i * 0.2, 1.8 - Math.abs(i - 0.6) * 0.07, z * 3], 0.28, [0, 1, z * 4], i % 2 ? UMB_L : '#C08E60', UMB);
    }, { tag });
    b.part('neck', 'torso', [0.84, 1.24, 0], s => { s.limb([[0.8, 1.26, 0.48, 0.38], [1.12, 1.32, 0.44, 0.32], [1.36, 1.2, 0.33, 0.25]], coat, { seg: 8 }); for (const z of [1, -1]) for (const [x, y] of [[1.0, 1.35], [1.2, 1.2], [0.95, 1.05], [1.15, 0.98]]) s.lock([x, y, 0.3 * z], [x - 0.12, y - 0.34, 0.34 * z], 0.28, [0, 0.2, z], UMB, UMB_D); }, { tag });
    b.part('head', 'neck', [1.28, 1.24, 0], s => {
      s.limb([[1.16, 1.36, 0.21, 0.2], [1.4, 1.18, 0.28, 0.225], [1.72, 0.92, 0.19, 0.165], [1.98, 0.71, 0.165, 0.15], [2.1, 0.6, 0.12, 0.13]], (a, i) => (i > 2 ? '#6B4A38' : a < 40 ? UMB_L : a > 126 ? UMB_D : UMB), { seg: 8 });
      if(giant){
        // A broad forehead dome carries the single reconstructed horn.
        s.limb([[1.44,1.319,.178,.191],[1.648,1.263,.236,.223],[1.796,1.16,.118,.126]],coat,{seg:9});
        s.limb([[1.622,1.277,.233,.202],[1.622+.269*k,1.277+.276*k,.186,.153],
          [1.622+.524*k,1.277+.692*k,.129,.102],[1.622+.743*k,1.277+1.133*k,.066,.054],
          [1.622+.812*k,1.277+1.527*k,.006,.006]],
          (a,i)=>i===0?'#604A36':i===1?'#967750':a>119?'#FFE1A0':'#D4B882',{seg:9});
      }else{
      // Sideways flat, like a blade, and worn pale along the front where it met the snow.
      s.limb([[1.95, 0.84, 0.15, 0.075], [2.12 + 0.06 * k, 0.84 + 0.3 * k, 0.1, 0.045], [2.2 + 0.1 * k, 0.84 + 0.66 * k, 0.062, 0.03], [2.12 + 0.1 * k, 0.84 + 1.02 * k, 0.005, 0.005]], a => (a > 120 ? '#A08D74' : '#5A4C42'), { seg: 6, caps: 'none' });
      s.limb([[1.66, 1.06, 0.1, 0.07], [1.74, 1.06 + 0.2 * k, 0.05, 0.036], [1.75, 1.06 + 0.36 * k, 0.004, 0.004]], '#5A4C42', { seg: 6, caps: 'none' });
      }
      for (const z of [1, -1]) for (const [x, y] of [[1.42, 0.98], [1.58, 0.86]]) s.lock([x, y, 0.13 * z], [x - 0.04, y - 0.22, 0.12 * z], 0.17, [0, -0.1, z], UMB_D);
      s.gaze(1.66, 1.04, 0.031);
    }, { tag: calf ? 'calf' : b.v.male ? 'bull' : '' });
    b.pair('ear', 'head', [1.22, 1.52, 0.13], s => s.leaf([1.22, 1.5, 0.13], [1.12, 1.7, 0.21], 0.16, [0.8, 0, 0.5], UMB, UMB_D, { broad: 0.55, foot: 0.7 }), { chiral: true });
    b.part('tail', 'torso', [-1.46, 1.26, 0], s => s.limb([[-1.42, 1.3, 0.06], [-1.55, 1.0, 0.05], [-1.57, 0.78, 0.06], [-1.57, 0.58, 0.01]], bands(UMB, UMB_D, UMB_D), { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.7, y: 0.98, k: 0.44, z: 0.27, top: 0.34, wide: 0.21, arm: 0.22, bone: 0.135, hoof: 0.18, up: bands(UMB, UMB, UMB_D), low: bands(UMB_D, UMB_D, '#4A3326', '#3A302C'), seg: 7 });
    hoofLeg(b, 'hind', { x: -0.95, y: 1.06, k: 0.5, z: 0.28, top: 0.45, wide: 0.28, arm: 0.23, bone: 0.135, hoof: 0.175, back: 0.13, foot: -0.05, up: bands(UMB, UMB, UMB, UMB_D), low: bands(UMB_D, UMB_D, '#4A3326', '#3A302C'), seg: 7 });
    b.muzzle = [2.12, 0.48];
  },
};

}
const woolly_rhino=steppeRhino(false),elasmotherium=steppeRhino(true);

/* ---- Smilodon: a wrestler's shoulders, a bear's haunches, no tail to speak of ---- */
const FAWN = '#C08C54', FAWN_L = '#F1E1C2', COFFEE = '#6A4129';
const smilodon: RigSpec = {
  size: 0.5, len: 1.95, young: 0.34, female: 0.97,
  plan: { ...CAT, run: 'gallop', stride: 0.95, tail: 'still', tailRun: 0.2, heave: 0.05, walkNeck: -0.12, look: 0.9, chin: 0.6 },
  build(b) {
    const cub = b.v.young;
    cat(b, {
      L: 1.26, H: 1.02, D: 0.6, W: 0.28, tuck: 0.09, rump: 0.84, neck: [0.82, 1.0], nr: 0.245, S: 0.55, nose: 0.95, leg: 0.092, paw: 0.1, ears: 0.7, tag: cub ? 'cub' : '',
      coat: shade('#A47343', FAWN, FAWN_L, 40, 122), main: FAWN, pale: FAWN_L, dark: COFFEE, inner: '#7D4A40',
      // Dapples in broken rows, for lying up in broken shade.
      body: s => { const flank: V2[] = [], back: V2[] = []; for (let i = 0; i < 8; i++) { const x = -0.5 + i * 0.135; back.push([x, 0.07 + 0.05 * (i % 2)]); flank.push([x + 0.05, 0.7 + i * 0.018], [x, 0.56 + i * 0.012 + 0.03 * (i % 2)]); } scatter({ flank, back }, (x, y, how) => s.stamp(blot(x, y, 0.036, 5, 0.25, 1.5, 0.85), COFFEE, how)); },
      arm: s => { for (const [x, y] of [[0.34, 0.76], [0.48, 0.72], [0.38, 0.6], [0.47, 0.55]]) s.stamp(blot(x, y, 0.03, 5, 0.2, 1.3, 0.9), COFFEE); },
      thigh: s => { for (const [x, y] of [[-0.5, 0.66], [-0.36, 0.62], [-0.48, 0.5], [-0.34, 0.46]]) s.stamp(blot(x, y, 0.034, 5, 0.2, 1.3, 0.9), COFFEE); },
      nape: s => { for (const [x, y] of [[0.5, 1.02], [0.58, 0.88], [0.66, 1.06]]) s.stamp(blot(x, y, 0.034, 5, 0.2, 1.4, 0.9), COFFEE); },
      face: (s, x, y, S) => {
        const l = cub ? 0.16 : 0.56; for (const z of [1, -1]) s.tube([[x + 0.36 * S, y - 0.13 * S, 0.135 * S * z], [x + 0.37 * S, y - (0.13 + l * 0.55) * S, 0.14 * S * z], [x + 0.29 * S, y - (0.13 + l) * S, 0.125 * S * z]], [0.052 * S, 0.042 * S, 0.004 * S], '#F7F0DE', 5);       // sabres, a hand long
        s.stamp(stripe([[x + 0.08 * S, y + 0.04 * S], [x - 0.2 * S, y - 0.12 * S]], [0.06 * S, 0.025 * S]), COFFEE);
      },
      tail: [[-0.58, 0.8, 0.06], [-0.69, 0.7, 0.05], [-0.77, 0.58, 0.016]], tailPaint: FAWN, tail2Paint: COFFEE,
    });
    if (!cub) b.muzzle = [1.02, 0.63];           // the sabres touch down before the lips do
  },
};

/* ---- Megatherium: a sloth the size of a van ---- */
const TOBAC = '#8F6B47', TOBAC_D = '#6B4C34', TOBAC_L = '#A98259', UMBER = '#7D5C3D', FACE = '#D8C29B';
const megatherium: RigSpec = {
  size: 1.4, len: 5.7, young: 0.28, female: 0.94,
  plan: { walk: 'lateral', run: 'amble', eat: 'rear', rear: 0.85, sleep: ['side', 'sternal'], sit: 'upright', hand: [1.75, 1.75, 0.3], headDown: -0.35, neckMax: 1.5, stoop: [0.1, 0], walkNeck: -0.1, runNeck: 0, chin: 0.35, tail: 'still', tailRun: 0, heave: 0.07, stride: 0.85, lift: 0.7, shy: 0.25, look: 0.9 },
  build(b) {
    const coat = shade(TOBAC_L, TOBAC, TOBAC_D, 40, 150);
    b.part('torso', null, [-0.2, 1.5, 0], s => {
      const trunk: Slice[] = [[-1.62, 1.75, 1.05, 0.45], [-1.3, 2.25, 0.72, 0.88], [-0.6, 2.5, 0.56, 1.03], [0.1, 2.42, 0.6, 0.95], [0.75, 2.22, 0.76, 0.76], [1.2, 2.0, 0.96, 0.52], [1.42, 1.84, 1.14, 0.34]];
      s.hull(trunk, (a, i) => (a > 130 ? UMBER : a < 40 ? TOBAC_L : i % 2 ? TOBAC : '#957049'), { seg: 9 });
      // A coat like a doormat: long locks lying down and back over the flanks, no two rows the same tone.
      for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) { const x = 1.05 - i * 0.46 - (row % 2) * 0.2 + 0.05 * Math.sin(i * 7 + row * 3), y = 2.2 - row * 0.32 - Math.abs(x + 0.5) * 0.1; s.stamp(stripe([[x, y], [x - 0.1, y - 0.22], [x - 0.24, y - 0.46]], [0.13, 0.15, 0]), (i + row) % 3 ? (row === 2 ? TOBAC_D : UMBER) : row > 2 ? TOBAC : TOBAC_L); }
      skirt(s, trunk, -1.42, 1.15, 9, 1.1, 0.38, UMBER, 0.03);
    });
    b.part('neck', 'torso', [1.2, 1.5, 0], s => s.limb([[1.1, 1.5, 0.5, 0.42], [1.55, 1.66, 0.38, 0.33], [1.95, 1.8, 0.28, 0.25]], coat, { seg: 7, caps: 'none' }));
    b.part('head', 'neck', [1.9, 1.76, 0], s => {
      s.limb([[1.78, 1.79, 0.24, 0.23], [2.02, 1.86, 0.33, 0.29], [2.32, 1.77, 0.29, 0.25], [2.56, 1.65, 0.24, 0.22], [2.7, 1.57, 0.2, 0.2], [2.76, 1.52, 0.11, 0.13]], (a, i) => (i > 3 ? '#5A453B' : i > 0 && (a > 60 || i > 1) ? FACE : a < 60 ? TOBAC_L : TOBAC), { seg: 8 });
      s.stamp(stripe([[1.94, 1.7], [2.2, 1.79], [2.42, 1.74]], [0.06, 0.15, 0.03]), TOBAC_D).gaze(2.26, 1.79, 0.034, INK).stamp(stripe([[2.3, 1.54], [2.7, 1.38]], [0.016, 0.022]), TOBAC_D, { lift: 1.6 });
      for (const z of [1, -1]) s.limb([[1.98, 1.95, 0.06], [1.92, 2.0, 0.012]], TOBAC_D, { seg: 5, z: [0.22 * z, 0.3 * z] });
    });
    b.part('tail', 'torso', [-1.35, 1.4, 0], s => s.limb([[-1.25, 1.42, 0.48, 0.46], [-1.8, 1.02, 0.34, 0.33], [-2.35, 0.6, 0.2, 0.2], [-2.85, 0.3, 0.06, 0.06]], (a) => (a > 115 ? TOBAC_L : a < 60 ? TOBAC_D : TOBAC), { seg: 7 }));      // the third leg of a tripod
    const claws = (x: number, z: number, l: number) => (s: Shape) => { for (const k of [-0.6, 0, 0.6]) s.tube([[x + 0.02, 0.17, z + k * 0.17], [x + l * 0.6, 0.15, z + k * 0.2 - 0.03], [x + l, 0.03, z + k * 0.2 - 0.08]], [0.05, 0.036, 0.004], '#3A2E2A', 4); };
    pawLeg(b, 'front', { x: 0.95, y: 1.45, k: 0.78, z: 0.46, top: 0.42, wide: 0.27, arm: 0.26, bone: 0.17, paw: 0.17, toe: 1.35, back: 0.06, foot: 0.12, up: bands(TOBAC, TOBAC, UMBER), low: bands(UMBER, TOBAC_D, '#4A382F'), seg: 7, markLow: claws(1.22, 0.46, 0.4) });
    pawLeg(b, 'hind', { x: -0.85, y: 1.4, k: 0.74, z: 0.5, top: 0.6, wide: 0.36, arm: 0.33, bone: 0.24, paw: 0.2, toe: 2, flat: true, back: -0.14, foot: -0.12, up: bands(TOBAC, TOBAC, UMBER), low: bands(UMBER, TOBAC_D, '#4A382F'), seg: 7, markLow: claws(-0.62, 0.5, 0.22) });
    b.muzzle = [2.77, 1.36];
  },
};

/* ---- thylacine: a wolf's outline drawn by somebody who had only seen kangaroos ---- */
const HONEY = '#C39A62', HONEY_L = '#EEDDB8', CHOC = '#40291F';
const thylacine: RigSpec = {
  size: 0.42, len: 1.72, young: 0.3, female: 0.86,
  plan: { walk: 'lateral', run: 'gallop', eat: 'gnaw', sleep: ['curl', 'sternal'], sit: 'dog', headDown: -0.35, walkNeck: -0.2, runNeck: -0.2, neckMax: 1.5, tail: 'counter', tailRest: 0.05, tailRun: 0.15, tailUp: 0.35, stride: 0.95, shy: 0.6, look: 1.2, heave: 0.015, waterline: 0.8,
    // The famous yawn, a warning and nothing to do with sleep.
    pose: (j, c) => { const n = Math.floor(c.t / 9 + c.seed * 7), u = (c.t / 9 + c.seed * 7 - n) * 9; if ((c.act === 'idle' || c.act === 'sit' || c.act === 'hide') && u < 2.2) { const k = Math.sin((u / 2.2) * Math.PI) ** 0.7; j.rz[j.rig.jaw] -= 1.05 * k; j.rz[j.rig.head] += 0.35 * k; } } },
  build(b) {
    const coat = shade('#A98050', HONEY, HONEY_L, 40, 120);
    b.part('torso', null, [-0.02, 0.44, 0], s => {
      s.hull([[-0.46, 0.5, 0.36, 0.045], [-0.38, 0.565, 0.31, 0.09], [-0.14, 0.6, 0.3, 0.1], [0.1, 0.605, 0.265, 0.108], [0.27, 0.605, 0.25, 0.105], [0.37, 0.56, 0.29, 0.08], [0.44, 0.48, 0.37, 0.03]], coat);
      for (let i = 0; i < 9; i++) { const x = -0.42 + i * 0.066, d = 0.17 + 0.035 * Math.sin(i * 0.9) - Math.max(0, i - 4) * 0.028; s.stamp(stripe([[x, 0.64], [x + 0.008, 0.56 - d * 0.35], [x - 0.012, 0.6 - d]], [0.034, 0.03, 0]), CHOC); }
    });
    b.part('neck', 'torso', [0.25, 0.48, 0], s => s.limb([[0.18, 0.45, 0.085, 0.08], [0.34, 0.54, 0.093, 0.08], [0.47, 0.63, 0.07, 0.064]], coat, { seg: 7, caps: 'none' }));
    b.part('head', 'neck', [0.45, 0.645, 0], s => {
      s.limb([[0.39, 0.655, 0.058, 0.062], [0.48, 0.672, 0.078, 0.076], [0.57, 0.66, 0.062, 0.058, 0.04], [0.68, 0.635, 0.044, 0.041, 0.024], [0.78, 0.617, 0.034, 0.034, 0.018], [0.8, 0.61, 0.016, 0.02]], (a, i) => (i > 1 && a > 80 ? HONEY_L : a < 50 ? '#A98050' : HONEY), { seg: 8, caps: 'end' });
      s.box(0.024, 0.026, 0.034, INK, [0.798, 0.632, 0]).stamp(stripe([[0.54, 0.714], [0.6, 0.692]], [0.014, 0.01]), HONEY_L).stamp(blot(0.562, 0.682, 0.022, 5, 0.1, 1.3, 0.9), CHOC).gaze(0.564, 0.682, 0.013, '#120D10');
    });
    b.part('jaw', 'head', [0.5, 0.612, 0], s => s.hull([[0.46, 0.625, 0.572, 0.048], [0.58, 0.62, 0.568, 0.042], [0.7, 0.603, 0.558, 0.031], [0.78, 0.593, 0.563, 0.02]], a => (a < 25 ? '#C67A70' : HONEY_L), { seg: 6, flat: true }));
    b.pair('ear', 'head', [0.44, 0.735, 0.045], s => s.leaf([0.44, 0.725, 0.045], [0.415, 0.815, 0.07], 0.07, [0.9, 0, 0.4], HONEY, HONEY_L, { broad: 0.6, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.42, 0.47, 0], s => { s.limb([[-0.38, 0.485, 0.072, 0.062], [-0.52, 0.43, 0.045, 0.042], [-0.66, 0.385, 0.028, 0.027]], HONEY, { seg: 6, caps: 'none' }); for (const x of [-0.46, -0.53]) s.stamp(stripe([[x + 0.02, 0.55], [x - 0.015, 0.4]], [0.03, 0]), CHOC); });
    b.part('tail2', 'tail', [-0.65, 0.387, 0], s => s.limb([[-0.64, 0.39, 0.028, 0.027], [-0.8, 0.345, 0.018], [-0.91, 0.32, 0.006]], bands(HONEY, CHOC), { seg: 5 }));
    pawLeg(b, 'front', { x: 0.27, y: 0.42, k: 0.25, z: 0.062, top: 0.09, wide: 0.05, arm: 0.034, bone: 0.022, paw: 0.026, toe: 1.6, toes: HONEY_L, claw: '#4A3A2C', up: HONEY, low: bands(HONEY, HONEY_L) });
    pawLeg(b, 'hind', { x: -0.29, y: 0.44, k: 0.16, z: 0.065, top: 0.125, wide: 0.058, arm: 0.036, bone: 0.021, paw: 0.026, toe: 1.7, toes: HONEY_L, claw: '#4A3A2C', up: HONEY, low: bands(HONEY, HONEY_L), mark: s => { for (const [y, l] of [[0.46, 0.12], [0.38, 0.1]]) s.stamp(stripe([[-0.42, y + 0.02], [-0.42 + l, y - 0.03]], [0.026, 0]), CHOC); } });
    b.muzzle = [0.79, 0.56];
  },
};

/* ---- dodo: upright, sturdy, and not fat ---- */
const ASH = '#7F8489', ASH_D = '#5B6068', ASH_L = '#C9C6BD', BILL = '#D8C684';
const dodo: RigSpec = {
  size: 0.24, len: 0.82, young: 0.35, female: 0.9,
  plan: { ...BIRD, walk: 'waddle', run: 'biped', bob: 0.12, neckW: [1], neckMax: 2.4, headDown: -0.95, sleep: ['sternal', 'tuck'], sit: 'perch', stride: 1.3, shy: 0.4, look: 1.3, oneLeg: 0.1, tail: 'counter',
    pose: (j, c) => { for (const w of j.rig.wings) { const s = j.rig.parts[w].side; j.rx[w] = -s * (0.04 + 0.7 * c.p.wing * Math.abs(Math.sin(c.t * 8)) + 0.35 * c.run * c.mv * Math.abs(Math.sin(c.t * 9))); } } },
  build(b) {
    const chick = b.v.young, A = chick ? '#9B8F7E' : ASH, D = chick ? '#7D7263' : ASH_D, L = chick ? '#C4B8A2' : ASH_L, tag = chick ? 'down' : '';
    b.part('torso', null, [-0.02, 0.4, 0], s => s.limb([[-0.28, 0.335, 0.035, 0.04], [-0.21, 0.36, 0.12, 0.115], [-0.07, 0.38, 0.17, 0.16, 0.185], [0.06, 0.43, 0.165, 0.155, 0.185], [0.16, 0.51, 0.115, 0.11, 0.13]], shade(D, A, L, 40, 108), { seg: 9 }), { tag });
    b.pair('wing', 'torso', [0.06, 0.5, 0.12], s => { s.hull([[-0.13, 0.42, 0.365, 0.012], [-0.03, 0.49, 0.38, 0.026], [0.07, 0.525, 0.43, 0.024], [0.11, 0.51, 0.47, 0.008]], (a) => (a > 110 ? D : A), { seg: 6, z: [0.13, 0.138, 0.132, 0.118] }); if (!chick) s.sheet([[[-0.1, 0.43, 0.143], [-0.2, 0.385, 0.146], [-0.16, 0.365, 0.146], [-0.09, 0.385, 0.143]]], '#EDE7D8'); }, { chiral: true, tag });
    b.part('neck', 'torso', [0.1, 0.49, 0], s => s.limb([[0.06, 0.45, 0.085, 0.09], [0.155, 0.555, 0.085, 0.078], [0.195, 0.66, 0.06, 0.056], [0.215, 0.75, 0.053, 0.05]], shade(D, A, L, 40, 112), { seg: 7, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.215, 0.75, 0], s => {
      s.limb([[0.155, 0.765, 0.05, 0.05], [0.22, 0.79, 0.08, 0.07], [0.285, 0.772, 0.062, 0.055]], (_, i) => (i ? L : A), { seg: 8, caps: 'start' });
      // Bare face, and a bill that ends in a hook.
      s.limb([[0.265, 0.772, 0.062, 0.052], [0.335, 0.755, 0.044, 0.034], [0.4, 0.755, 0.046, 0.032], [0.455, 0.735, 0.048, 0.029, 0.036], [0.482, 0.68, 0.014, 0.012]], bands('#B9AE93', BILL, BILL, '#5C3F31'), { seg: 7 }).gaze(0.258, 0.803, 0.013, '#F0C04A').gaze(0.259, 0.803, 0.0065, INK).stamp(stripe([[0.3, 0.735], [0.44, 0.728]], [0.005, 0.007]), '#6B5434');
    }, { tag });
    b.part('tail', 'torso', [-0.24, 0.36, 0], s => { if (chick) { s.limb([[-0.22, 0.35, 0.03], [-0.29, 0.38, 0.005]], A, { seg: 4 }); return; } for (const [z, u, l] of [[0, 0.95, 0.17], [0.035, 0.7, 0.16], [-0.035, 0.7, 0.16], [0.06, 0.35, 0.13], [-0.06, 0.35, 0.13]]) { const c = Math.cos(u), q = Math.sin(u), at = (d: number, h: number, w: number): V3 => [-0.23 - c * d - q * h * 0.4, 0.34 + q * d - c * h, z * (1 + d * 5) + w]; s.sheet([[at(0, -0.02, 0), at(l * 0.55, -0.045, 0.012), at(l, 0.0, 0), at(l * 1.02, 0.05, 0), at(l * 0.6, 0.04, 0.012), at(0, 0.03, 0)]], '#F2ECDD'); } }, { tag });       // a powder puff of curled plumes
    birdLeg(b, { hip: [-0.02, 0.3, 0.075], ankle: [-0.04, 0.125], sole: [0.0, 0], thigh: 0.085, shin: 0.042, bone: 0.029, toe: 0.135, up: bands(L, BILL), low: BILL, feather: 0.55, tag });
    b.muzzle = [0.48, 0.67];
  },
};

export const ICE_AGE: Partial<Record<SpeciesId, RigSpec>> = { mammoth, woolly_rhino, elasmotherium, smilodon, megatherium, thylacine, dodo };
