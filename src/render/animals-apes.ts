// Gorilla, chimpanzee, orangutan, mandrill and lemur. Drawn in metres.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, type Shape, type V2 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import { hand } from './animals-primate.ts';

/** A slim bar in the side view from one point to another: the line of a mouth. */
const stripeOf = (x0: number, y0: number, x1: number, y1: number, w: number): V2[] => [[x0, y0 + w * 0.2], [x1, y1 + w / 2], [x1, y1 - w / 2], [x0, y0 - w * 0.2]];

const INK = '#231F24';

/* ---- western gorilla: high shoulders, long arms, weight on the knuckles ---- */
const JET = '#38353A', JET_D = '#211F25', SILVER = '#7B7774', GRIZZLE = '#595557', FACE = '#4C484C';
const gorilla: RigSpec = {
  size: 0.4, len: 1.6, young: 0.3, female: 0.76,
  plan: { voice: 'drum', walk: 'lateral', run: 'gallop', eat: 'hold', hand: [0.62, 0.86, 0.06], chest: [.377,.685,.125], sit: 'upright', rear: 0.42, sleep: ['side'], headDown: -0.45, stoop: [0.35, 0.4], walkNeck: 0, runNeck: 0.05, neckMax: 1.5, tail: 'still', heave: 0.05, stride: 0.95, shy: 0.4, look: 1.1 },
  build(b) {
    const silver = b.v.male && !b.v.young, tag = silver ? 'silver' : '';
    const fur = shade('#575154', JET, JET_D, 41, 119);
    // The silver saddle lies over the loins and haunches to one line along the flank, so its edge is a curve and
    // not a stair, greying out through grizzled hair below it. It stops short of the shoulders, which stay as dark as the arms.
    b.part('torso', null, [-.2,.8,0], s => {
      s.hull([[-.56,.66,.46,.1],[-.48,.8,.36,.21],[-.26,.98,.36,.265],[0,1.18,.46,.32],
        [.2,1.33,.6,.35],[.36,1.3,.72,.285],[.46,1.14,.84,.13]], (a,i) => {
        if (silver && i<3) { if (a<76) return SILVER; if (a<98) return GRIZZLE; }
        return a<54 ? '#514A4B' : a>120 ? JET_D : JET;
      }, {seg:10,soft:17});
    }, {tag});
    b.part('neck', 'torso', [.3,1.14,0], s =>
      s.limb([[.22,1.12,.207,.212],[.435,1.265,.19,.183]], fur));
    b.part('head', 'neck', [.42,1.26,0], s => {
      const crest = silver ? .068 : 0;
      s.hull([[.295,1.403+crest,1.136,.108],[.41,1.49+crest,1.08,.17],[.496,1.49+crest*.62,1.054,.166],
        [.568,1.402,1.09,.137]], a => a<41 ? (silver?'#6E4B3A':'#59463E') : a<67 ? '#473B39' : JET, {seg:9,soft:18});
      s.hull([[.482,1.403,1.068,.146],[.563,1.386,1.086,.154],[.615,1.347,1.095,.128,.61],
        [.649,1.288,1.106,.114],[.706,1.19,1.112,.087]], shade('#61585A',FACE,'#333039'), {seg:10});
      // Recessed, forward-facing eyes. Stamp both on this curved facial
      // plane before drawing the projecting brow and the bridge of the nose.
      for (const side of [-1,1]) {
        const z = .057*side;
        s.stamp(blot(z,1.31,.028,10,.045,1.37,.81),'#251F22',{from:'front',last:true,eps:.002});
        s.frontEye(z,1.309,.0164,'#88522D',.0118);
      }
      for (const q of [-1,1]) {
        s.tube([[.591,1.33,-.01*q],[.609,1.337,.019*q],[.592,1.349,.069*q],
          [.565,1.343,.116*q],[.513,1.324,.151*q]],[.032,.033,.038,.032,.012],'#403A3A',5);
        s.limb([[.445,1.344,.023,.014],[.456,1.311,.036,.021],[.463,1.276,.021,.012]],FACE,{seg:6,z:.166*q});
        if (s.fine) {
          s.stud([.454,1.311,.182*q],[.12,0,q],.018,.004,'#302B31',{sides:6,long:1.3});
          for (let k=0;k<3;k++)
            s.lock([.507+.024*k,1.32-.044*k,.145*q],[.434+.043*k,1.177-.056*k,.16*q],.069,
              [.32,.1,q],k===0?'#4B4444':'#3E3839',JET);
        }
      }
      // A broad, flattened nose with two swept nostrils and a central septum.
      s.hull([[.606,1.311,1.169,.053],[.668,1.282,1.17,.098],[.708,1.253,1.185,.083],
        [.717,1.24,1.207,.052]], shade('#524D50','#38353B','#211F25'), {seg:8,square:.74});
      for (const q of [-1,1]) {
        s.stamp([[.012*q,1.20],[.017*q,1.226],[.042*q,1.242],[.068*q,1.235],[.065*q,1.213],[.048*q,1.20]],
          '#100F14',{from:'front',last:true,eps:.004});
      }
      s.hull([[.601,1.164,1.108,.105],[.673,1.159,1.102,.105],[.708,1.144,1.106,.068]],
        shade('#5D5051','#41393D','#231F25'),{seg:7});
    }, {tag});
    b.part('jaw','head',[.544,1.142,0],s => {
      s.hull([[.495,1.178,1.058,.113],[.608,1.112,1.012,.121],[.676,1.104,1.028,.096],[.704,1.095,1.068,.064]],
        shade('#1A1319','#504448','#302D34',50,114), {seg:8});
      if (s.fine) s.hull([[.59,1.12,1.09,.075],[.668,1.109,1.1,.066]],'#673839',{seg:6});
    });
    // During a chest beat the elbows fold sharply. Round overlapping ends
    // at the elbow and knee keep all four joints closed through that turn.
    b.leg('front', {
      hip:[.26,1.06,.29], knee:[.196,.6,.29], sole:[.34,0,.29], bend:1, chiral:true,
      upper:s => {
        s.limb([[.196,1.246,.126,.109],[.256,1.088,.201,.152],[.229,.859,.163,.136],
          [.196,.628,.126,.108],[.198,.529,.074,.08]],fur,{seg:7,z:[.125,.246,.29,.29,.29]});
      },
      lower:s => {
        s.limb([[.185,.678,.073,.082],[.199,.581,.129,.111],[.252,.39,.12,.105],
          [.307,.191,.085,.075],[.337,.102,.075,.083],[.353,.048,.068,.082],[.344,0,.055,.072]],
          (a,i) => i<4 ? (a<53 ? '#454146' : JET) : '#2E2B31', {seg:7,z:.29,sole:true});
        // Knuckles take the weight, with the thumb curling inwards.
        hand(s, { x:.338, z:.29, palm:.08, reach:.12, skin:'#474146', nail:'#2B272B', fist:true });
      },
    });
    b.leg('hind', {
      hip:[-.36,.6,.17], knee:[-.29,.33,.17], sole:[-.384,0,.17], bend:-1, chiral:true, tag,
      upper:s => s.limb([[-.375,.741,.107,.092],[-.36,.596,.196,.144],[-.313,.427,.15,.126],
        [-.291,.327,.113,.103],[-.301,.271,.076,.075]], silver ? (a,i) => i<1 ? (a>64 ? SILVER : GRIZZLE) : i<2 && a>76 ? GRIZZLE : JET : fur,
        {seg:7,z:[.098,.155,.17,.17,.17]}),
      lower:s => {
        s.limb([[-.291,.403,.075,.084],[-.298,.316,.106,.094],[-.364,.159,.09,.082],[-.389,.079,.074,.074],
          [-.362,0,.098,.08,.091]],bands(JET,JET,JET,'#322E34'),{seg:6,z:.17,sole:true});
        hand(s, { x:-.345, z:.17, palm:.076, reach:.15, skin:'#474146', nail:'#2B272B', thumb:.35 });
      },
    });
    b.muzzle = [.706,1.105];
  },
};

/* ---- Bornean orangutan: a long red coat hung on long arms ---- */
const RED = '#B5552B', RED_D = '#86391F', RED_L = '#CC7440', HAND = '#4B3734';
const orangutan: RigSpec = {
  size: 0.32, len: 1.28, young: 0.32, female: 0.8,
  plan: { walk: 'lateral', run: 'lateral', eat: 'hold', hand: [0.5, 0.74, 0.05], sit: 'upright', rear: 0.38, sleep: ['side'], headDown: -0.4, stoop: [0.35, 0.4], walkNeck: 0, runNeck: 0, neckMax: 1.5, tail: 'still', heave: 0.09, stride: 0.95, shy: 0.4, look: 1.1 },
  build(b) {
    const lord = b.v.male && !b.v.young;
    b.part('torso', null, [-0.12, 0.6, 0], s => {
      s.hull([[-0.42, 0.52, 0.32, 0.09], [-0.35, 0.66, 0.24, 0.19], [-0.15, 0.82, 0.25, 0.24], [0.05, 0.96, 0.36, 0.255], [0.2, 1.0, 0.48, 0.22], [0.3, 0.88, 0.6, 0.11]], shade(RED_L, RED, RED_D, 40, 110));
      // The coat hangs in long locks, three rows deep, darker underneath.
      for (const z of [1, -1]) for (const [row, y, l, w, c] of [[0, 0.52, 0.32, 0.225, [RED_D, '#9A4623']], [1, 0.68, 0.3, 0.24, [RED, '#A24A25']], [2, 0.82, 0.26, 0.2, [RED_L, RED]]] as [number, number, number, number, string[]][]) for (let i = 0; i < 9 - row; i++) { const x = -0.375 + row * 0.085 + i * 0.07, hang = l * (0.82 + 0.24 * ((i * 0.62 + row * 0.35) % 1)); s.lock([x, y + 0.012 * (i % 2), (w - 0.02 * Math.abs(i - 4)) * z], [x - 0.05 - 0.02 * (i % 3), y - hang, (w + 0.03) * z], 0.092, [0, 0.25, z], c[i % 2]); }
    });
    b.part('neck', 'torso', [0.16, 0.84, 0], s => { s.limb([[0.12, 0.84, 0.17, 0.16], [0.28, 0.95, 0.13, 0.13]], RED); for (const z of [1, -1]) for (const [x, y] of [[0.24, 0.98], [0.16, 0.9], [0.27, 0.86]]) s.lock([x, y, 0.13 * z], [x - 0.1, y - 0.22, 0.2 * z], 0.12, [0, 0.2, z], RED_L, RED); });
    b.part('head', 'neck', [0.27, 0.95, 0], s => {
      const skin = lord ? '#6A524C' : b.v.young ? '#B08A74' : '#7D625A', dark = lord ? '#4B3936' : '#5D4643', pale = b.v.young ? '#D9B49A' : '#94776A';
      s.hull([[0.18, 1.08, 0.88, 0.1], [0.27, 1.155, 0.84, 0.125], [0.36, 1.12, 0.84, 0.108], [0.4, 1.06, 0.86, 0.075]], shade(RED_L, RED, RED_D), { seg: 8 });
      // Cheek pads: a broad disc of skin behind the face, thick at the rim, on a grown male only.
      if (lord) s.hull([[0.335, 1.09, 0.85, 0.12], [0.362, 1.115, 0.82, 0.172], [0.392, 1.1, 0.83, 0.176], [0.412, 1.06, 0.86, 0.13], [0.418, 1.0, 0.92, 0.06]], shade(dark, dark, '#3C2D2B'), { seg: 11, flat: true });
      // The face is dished: a high brow, eyes set close, and a broad muzzle standing out below them.
      s.hull([[0.36, 1.075, 0.85, 0.08], [0.405, 1.062, 0.835, 0.082], [0.43, 1.03, 0.82, 0.078], [0.452, 0.972, 0.812, 0.078], [0.487, 0.932, 0.806, 0.075], [0.518, 0.898, 0.812, 0.058], [0.53, 0.872, 0.83, 0.034]], (a, i) => (i > 2 ? (a < 60 ? skin : pale) : skin), { seg: 9, soft: 16 });
      for (const z of [1, -1]) {
        s.limb([[0.412, 1.028, 0.006, 0.01], [0.43, 1.03, 0.0105, 0.016], [0.424, 1.02, 0.005, 0.008]], skin, { seg: 6, z: [0.012 * z, 0.034 * z, 0.062 * z] });
        s.stamp(blot(z * 0.0095, 0.934, 0.0062, 8, 0.05, 1, 1.25), '#241816', { from: 'front', eps: 0.002, min: 0.05 });
        s.lock([0.3, 1.13, 0.03 * z], [0.18, 1.07, 0.14 * z], 0.11, [-0.2, 0.8, z * 0.6], RED_L, RED);
      }
      s.stamp([[-0.05, 0.853], [0, 0.858], [0.05, 0.853], [0.05, 0.849], [0, 0.853], [-0.05, 0.849]], '#3A2623', { from: 'front', eps: 0.002, min: 0.05 }).stamp(stripeOf(0.44, 0.842, 0.525, 0.853, 0.005), '#3A2623', { eps: 0.002 });
      s.orb(0.42, 1.004, 0.031, 0.0125, [0.95, 0.12, 0.3], '#8A5428', dark, 0.55);
      for (const [x, z] of [[0.475, 0], [0.44, 0.05], [0.44, -0.05], [0.4, 0.085], [0.4, -0.085]]) s.lock([x, 0.835, z], [x - 0.05, 0.685 + Math.abs(z), z * 0.8], 0.07, [0.7, 0, z * 12], RED_L, RED);
    }, { tag: lord ? 'lord' : b.v.young ? 'kid' : '' });
    const fringe = (l: [number, number][], z: number, c: string, d: number) => (s: Shape) => { for (const [x, y] of l) { s.lock([x + 0.02, y, z + 0.05], [x - 0.04, y - d * 0.9, z + 0.075], 0.075, [0, 0, 1], c, RED_D); s.lock([x - 0.035, y + 0.02, z + 0.035], [x - 0.11, y - d, z + 0.055], 0.075, [-0.5, 0, 1], RED_D, c); s.lock([x - 0.05, y, z], [x - 0.15, y - d, z + 0.01], 0.08, [-1, 0, 0.4], RED_D); } };
    pawLeg(b, 'front', { x: 0.14, y: 0.8, k: 0.44, z: 0.21, top: 0.12, wide: 0.09, arm: 0.075, bone: 0.055, paw: 0.05, toe: 1.8, foot: 0.12, back: 0.02, up: RED, low: bands(RED, HAND, HAND), hand: { skin: HAND, nail: '#2C1F1D', reach: 0.125, slim: 0.95 }, mark: fringe([[0.12, 0.76], [0.16, 0.62], [0.12, 0.52]], 0.2, RED, 0.2), markLow: fringe([[0.14, 0.42], [0.18, 0.32]], 0.2, RED, 0.17) });
    pawLeg(b, 'hind', { x: -0.27, y: 0.46, k: 0.25, z: 0.15, top: 0.13, wide: 0.09, arm: 0.075, bone: 0.054, paw: 0.05, toe: 2, flat: true, back: -0.06, up: RED, low: bands(RED, HAND, HAND), hand: { skin: HAND, nail: '#2C1F1D', reach: 0.13, thumb: 0.9, slim: 0.95 } });
    b.muzzle = [0.5, 0.82];
  },
};

/* ---- chimpanzee: a pale face between two big round ears ---- */
const PITCH = '#2B2628', PITCH_D = '#1F1B1D', PINK = '#C79A7C', PINK_D = '#8E6A56';
const chimpanzee: RigSpec = {
  size: 0.26, len: 1.05, young: 0.32, female: 0.88,
  plan: { voice: 'drum', walk: 'lateral', run: 'gallop', eat: 'hold', hand: [0.4, 0.58, 0.04], sit: 'upright', rear: 0.55, sleep: ['side'], headDown: -0.45, stoop: [0.35, 0.4], walkNeck: 0, runNeck: 0.05, neckMax: 1.5, tail: 'still', heave: 0.05, stride: 1, shy: 0.4, look: 1.2 },
  build(b) {
    const kid = b.v.young, F = kid ? '#E3BC9E' : PINK, skin = shade('#3A3436', PITCH, PITCH_D, 34, 128);
    b.part('torso', null, [-0.12, 0.5, 0], s => {
      s.hull([[-0.36, 0.42, 0.3, 0.06], [-0.3, 0.52, 0.225, 0.135], [-0.14, 0.62, 0.225, 0.165], [0.03, 0.74, 0.3, 0.185], [0.15, 0.81, 0.4, 0.18], [0.24, 0.79, 0.49, 0.135], [0.3, 0.7, 0.56, 0.06]], skin);
      for (const z of [1, -1]) for (const [x, y] of [[-0.24, 0.44], [-0.12, 0.5], [0, 0.56], [-0.18, 0.36], [-0.05, 0.42]]) s.lock([x, y, 0.15 * z], [x - 0.07, y - 0.12, 0.17 * z], 0.09, [0, 0.2, z], PITCH, '#3A3436');
    });
    b.part('neck', 'torso', [0.17, 0.7, 0], s => s.limb([[0.13, 0.68, 0.115, 0.115], [0.27, 0.79, 0.1, 0.095]], PITCH));
    b.part('head', 'neck', [0.26, 0.79, 0], s => {
      s.hull([[0.18, 0.88, 0.74, 0.07], [0.26, 0.945, 0.71, 0.1], [0.345, 0.915, 0.71, 0.098]], skin);
      const brow = kid ? '#C79A7C' : '#7A5B4B', lip = kid ? '#C08F78' : '#8A6654', dusk = kid ? '#D3A88B' : '#A67B63';
      s.hull([[0.325, 0.88, 0.72, 0.08], [0.365, 0.868, 0.7, 0.083], [0.392, 0.84, 0.69, 0.077], [0.41, 0.798, 0.684, 0.071], [0.437, 0.772, 0.682, 0.067], [0.462, 0.752, 0.69, 0.052], [0.473, 0.735, 0.702, 0.03]], (a, i) => (i < 3 ? (a < 70 ? dusk : F) : a < 50 ? dusk : F), { seg: 9, soft: 16 });
      // One heavy bar of bone over both eyes, a short flat nose, and long lips.
      s.limb([[0.36, 0.86, 0.012, 0.02], [0.392, 0.857, 0.0155, 0.026], [0.398, 0.853, 0.012, 0.02], [0.392, 0.857, 0.0155, 0.026], [0.36, 0.86, 0.012, 0.02]], brow, { seg: 8, z: [0.076, 0.04, 0, -0.04, -0.076] });
      s.hull([[0.4, 0.813, 0.778, 0.016], [0.421, 0.802, 0.77, 0.024], [0.432, 0.787, 0.768, 0.018]], dusk, { seg: 7 });
      for (const z of [1, -1]) s.stamp(blot(z * 0.009, 0.776, 0.0052, 8, 0.05, 1.2, 0.9), '#20140F', { from: 'front', eps: 0.002, min: 0.05 });
      s.hull([[0.37, 0.722, 0.672, 0.06], [0.43, 0.716, 0.668, 0.058], [0.458, 0.709, 0.674, 0.045], [0.468, 0.702, 0.686, 0.026]], lip, { seg: 8 });
      s.stamp(stripeOf(0.385, 0.716, 0.472, 0.713, 0.0045), '#3B2420', { eps: 0.002 }).stamp([[-0.034, 0.7145], [0, 0.7165], [0.034, 0.7145], [0.034, 0.7105], [0, 0.7125], [-0.034, 0.7105]], '#3B2420', { from: 'front', eps: 0.002, min: 0.05 });
      s.orb(0.392, 0.829, 0.031, 0.0118, [0.95, 0.02, 0.3], '#7A4522', kid ? '#8E6A56' : '#4A342B', 0.55);
    }, { tag: kid ? 'kid' : '' });
    b.pair('ear', 'head', [0.265, 0.83, 0.088], s => s.plate([[0.012, -0.045], [0.022, 0.02], [0, 0.062], [-0.04, 0.06], [-0.062, 0.015], [-0.045, -0.035]], [0.275, 0.825, 0.092], [0.75, 0, -0.66], [0, 1, 0.1], F, { back: PINK_D, thick: 0.012, round: true, bow: 0.18 }), { chiral: true, tag: kid ? 'kid' : '' });
    pawLeg(b, 'front', { x: 0.15, y: 0.66, k: 0.37, z: 0.165, top: 0.1, wide: 0.07, arm: 0.058, bone: 0.043, paw: 0.045, toe: 1.3, foot: 0.07, up: PITCH, low: bands(PITCH, PITCH_D, '#4A3A36'), hand: { skin: '#54423C', nail: '#2B211E', fist: true } });
    pawLeg(b, 'hind', { x: -0.23, y: 0.38, k: 0.21, z: 0.11, top: 0.115, wide: 0.075, arm: 0.06, bone: 0.044, paw: 0.043, toe: 2, flat: true, back: -0.05, up: PITCH, low: bands(PITCH, PITCH_D, '#4A3A36'), hand: { skin: '#54423C', nail: '#2B211E', reach: 0.095, thumb: 0.75 } });
    b.muzzle = [0.465, 0.7];
  },
};

/* ---- mandrill: the loudest face in the forest ---- */
const OLIVE = '#7E6F4C', OLIVE_D = '#5A4E38', OLIVE_L = '#B3A27A', SCARLET = '#DB3426', SKY = '#5E97DC', SKY_L = '#93BFEE', SAFFRON = '#E5A93B';
const mandrill: RigSpec = {
  size: 0.2, len: 0.92, young: 0.34, female: 0.68,
  plan: { walk: 'lateral', run: 'gallop', eat: 'hold', hand: [0.42, 0.4, 0.03], sit: 'upright', rear: 0.62, sleep: ['side', 'sternal'], headDown: -0.4, walkNeck: 0, runNeck: 0, neckMax: 1.5, tail: 'still', tailRun: 0.1, heave: 0.03, shy: 0.4, look: 1.1 },
  build(b) {
    const lord = b.v.male && !b.v.young, R = lord ? SCARLET : b.v.young ? '#6B4A44' : '#A85A50', B = lord ? SKY : b.v.young ? '#5C5560' : '#6F7F9E', BL = lord ? SKY_L : '#8391AB', tag = lord ? 'lord' : b.v.young ? 'kid' : 'dame', skin = shade(OLIVE_D, OLIVE, OLIVE_L, 30, 126);
    b.part('torso', null, [-0.02, 0.42, 0], s => {
      s.hull([[-0.33, 0.47, 0.33, 0.055], [-0.27, 0.54, 0.27, 0.125], [-0.1, 0.57, 0.265, 0.145], [0.09, 0.62, 0.28, 0.165], [0.22, 0.63, 0.34, 0.145], [0.3, 0.56, 0.41, 0.06]], skin);
      s.stamp([[-0.36, 0.5], [-0.28, 0.5], [-0.245, 0.42], [-0.27, 0.33], [-0.36, 0.32]], lord ? '#9B82D8' : '#9A8791', { min: 0.02 }).stamp([[-0.36, 0.47], [-0.315, 0.46], [-0.3, 0.41], [-0.32, 0.36], [-0.36, 0.36]], lord ? '#E0566A' : '#A9808A', { min: 0.02, lift: 1.6 });
      if (lord) for (const z of [1, -1]) for (let i = 0; i < 12; i++) { const x = 0.24 - (i % 4) * 0.085 - Math.floor(i / 4) * 0.02, y = 0.585 - Math.floor(i / 4) * 0.08; s.lock([x, y, (0.148 - 0.012 * (i % 4)) * z], [x - 0.12, y - 0.075, (0.16 - 0.012 * (i % 4)) * z], 0.066, [0, 0.35, z], i % 2 ? OLIVE : '#6F6143', OLIVE_L); }
    }, { tag });
    b.part('neck', 'torso', [0.2, 0.52, 0], s => { s.limb([[0.17, 0.51, 0.14, 0.125], [0.31, 0.62, 0.12, 0.115]], OLIVE); if (lord) for (const z of [1, -1]) for (const [x, y, dy] of [[0.27, 0.69, -0.05], [0.2, 0.64, -0.05], [0.26, 0.6, -0.07], [0.18, 0.56, -0.08]]) s.lock([x, y, 0.09 * z], [x - 0.15, y + dy, 0.15 * z], 0.11, [-0.1, 0.5, z], OLIVE_D, OLIVE); }, { tag });
    b.part('head', 'neck', [0.3, 0.63, 0], s => {
      s.hull([[0.23, 0.72, 0.55, 0.08], [0.31, 0.77, 0.53, 0.105], [0.395, 0.745, 0.53, 0.092]], skin);
      s.limb([[0.36, 0.665, 0.085, 0.076], [0.44, 0.632, 0.078, 0.07], [0.53, 0.585, 0.066, 0.06], [0.585, 0.565, 0.05, 0.05], [0.6, 0.558, 0.03, 0.036]], (a, i) => (i > 2 ? R : a < 27 ? R : a < 112 ? B : lord ? '#D9C9B0' : '#8D7E6B'), { seg: 9, soft: 4, caps: 'end' });
      if (lord) for (const z of [1, -1]) for (const k of [0, 1, 2]) s.stamp(stripeOn(0.4 + k * 0.012, 0.67 - k * 0.026, 0.135 - k * 0.02), BL, { eps: 0.003, side: z as 1 | -1 });        // the ridges down each cheek
      s.limb([[0.375, 0.735, 0.026, 0.07], [0.41, 0.722, 0.02, 0.055]], OLIVE_D, { seg: 6 }).orb(0.419, 0.69, 0.052, 0.0125, [0.72, 0.1, 0.7], '#C98A3A', '#3A2F30');
      for (const z of [1, -1]) s.box(0.012, 0.012, 0.014, '#7A1E1A', [0.602, 0.58, 0.016 * z]);
      const c = lord ? SAFFRON : '#B8A070'; for (const z of [1, -1]) for (const [x, y, dx, dy, w] of [[0.41, 0.56, -0.05, -0.12, 0.05], [0.36, 0.57, -0.1, -0.1, 0.075], [0.33, 0.62, -0.12, -0.05, 0.09]]) s.lock([x, y, w * z], [x + dx, y + dy, (w + 0.03) * z], 0.075, [0.2, -0.1, z], c, lord ? '#F0C869' : OLIVE_L);        // a beard the colour of marigolds
      if (lord) for (const z of [0.02, -0.02]) s.lock([0.36, 0.755, z], [0.23, 0.79, z * 1.5], 0.09, [0, 0.4, z * 40], OLIVE_D, OLIVE);
    }, { tag });
    b.pair('ear', 'head', [0.295, 0.68, 0.1], s => s.leaf([0.3, 0.665, 0.098], [0.275, 0.72, 0.125], 0.05, [0.7, 0, 0.7], '#C49A8A', '#A87C70', { broad: 0.6, foot: 0.9 }), { chiral: true });
    b.part('tail', 'torso', [-0.31, 0.48, 0], s => s.limb([[-0.3, 0.485, 0.03], [-0.36, 0.55, 0.026], [-0.375, 0.6, 0.008]], OLIVE, { seg: 5 }));
    pawLeg(b, 'front', { x: 0.19, y: 0.48, k: 0.28, z: 0.115, top: 0.095, wide: 0.06, arm: 0.048, bone: 0.034, paw: 0.036, toe: 1.6, up: OLIVE, low: bands(OLIVE, OLIVE_D, '#4A3C36'), hand: { skin: '#4A3C36', nail: '#2A211E', reach: 0.066, thumb: 0.5, slim: 0.95 } });
    pawLeg(b, 'hind', { x: -0.2, y: 0.44, k: 0.25, z: 0.11, top: 0.125, wide: 0.07, arm: 0.054, bone: 0.034, paw: 0.034, toe: 2.1, flat: true, back: -0.05, foot: -0.03, up: OLIVE, low: bands(OLIVE, OLIVE_D, '#4A3C36'), hand: { skin: '#4A3C36', nail: '#2A211E', reach: 0.078, thumb: 0.7, slim: 0.95 } });
    b.muzzle = [0.61, 0.515];
  },
};
/** A slim bar down the muzzle, from (x, y) forward for a length l. */
const stripeOn = (x: number, y: number, l: number): [number, number][] => [[x, y + 0.006], [x + l, y - l * 0.42 + 0.004], [x + l, y - l * 0.42 - 0.005], [x, y - 0.007]];

/* ---- ring-tailed lemur: the tail goes up like a flag ---- */
const DOVE = '#A39C96', DOVE_D = '#7C7571', CHALKY = '#F1ECE2';
const lemur: RigSpec = {
  size: 0.24, len: 0.96, young: 0.35,
  plan: { walk: 'lateral', run: 'bound', eat: 'hold', hand: [0.27, 0.33, 0.02], sit: 'upright', rear: 0.65, sleep: ['curl'], headDown: -0.3, walkNeck: 0, runNeck: -0.1, neckMax: 1.2, tail: 'sway', tailRest: 0.3, tailRun: 0.2, heave: 0.02, shy: 0.45, look: 1.3 },
  build(b) {
    b.part('torso', null, [0, 0.29, 0], s => s.hull([[-0.2, 0.35, 0.25, 0.03], [-0.165, 0.395, 0.215, 0.068], [-0.05, 0.38, 0.21, 0.072], [0.07, 0.355, 0.2, 0.066], [0.14, 0.33, 0.21, 0.048], [0.175, 0.29, 0.24, 0.022]], shade(DOVE_D, DOVE, CHALKY, 40, 110)));
    b.part('neck', 'torso', [0.13, 0.3, 0], s => s.limb([[0.1, 0.29, 0.06, 0.05], [0.19, 0.36, 0.045, 0.043]], shade(DOVE_D, DOVE, CHALKY, 60, 100)));
    b.part('head', 'neck', [0.18, 0.365, 0], s => {
      s.limb([[0.15, 0.378, 0.04, 0.045], [0.195, 0.38, 0.056, 0.058], [0.235, 0.368, 0.044, 0.042], [0.26, 0.358, 0.024, 0.022], [0.305, 0.345, 0.014, 0.014]], (a, i) => (i > 2 ? INK : a < 40 ? DOVE_D : CHALKY), { seg: 8 });
      s.stamp(blot(0.226, 0.38, 0.0235, 9, 0.06, 1.1, 1), INK, { eps: 0.0022 }).stamp(blot(0.036, 0.386, 0.02, 9, 0.06, 0.8, 1), INK, { from: 'front', eps: 0.0022 }).stamp(blot(-0.036, 0.386, 0.02, 9, 0.06, 0.8, 1), INK, { from: 'front', eps: 0.0022 });
      s.orb(0.231, 0.381, 0.0335, 0.0165, [0.6, 0.1, 0.8], '#EE922A', INK, 0.4);
    });
    b.pair('ear', 'head', [0.18, 0.425, 0.035], s => s.leaf([0.18, 0.42, 0.035], [0.168, 0.478, 0.058], 0.045, [0.9, 0, 0.35], CHALKY, DOVE_D, { broad: 0.4, foot: 1 }), { chiral: true });
    b.part('tail', 'torso', [-0.18, 0.35, 0], s => s.limb([[-0.17, 0.35, 0.022], [-0.24, 0.39, 0.026], [-0.29, 0.44, 0.029], [-0.325, 0.5, 0.031], [-0.34, 0.565, 0.032]], bands(CHALKY, INK, CHALKY, INK), { seg: 5, caps: 'none' }));
    b.part('tail2', 'tail', [-0.34, 0.565, 0], s => s.limb([[-0.34, 0.565, 0.032], [-0.335, 0.63, 0.033], [-0.315, 0.695, 0.033], [-0.28, 0.75, 0.032], [-0.235, 0.795, 0.03], [-0.18, 0.82, 0.024], [-0.13, 0.82, 0.008]], (_, i) => (i > 4 || i % 2 ? INK : CHALKY), { seg: 5 }));
    pawLeg(b, 'front', { x: 0.1, y: 0.26, k: 0.155, z: 0.04, top: 0.042, wide: 0.026, arm: 0.022, bone: 0.016, paw: 0.017, toe: 1.7, up: DOVE, low: bands(DOVE, DOVE, INK), hand: { skin: INK, nail: '#5A5256', reach: 0.036, thumb: 0.7 } });
    pawLeg(b, 'hind', { x: -0.11, y: 0.3, k: 0.17, z: 0.046, top: 0.07, wide: 0.034, arm: 0.03, bone: 0.018, paw: 0.017, toe: 2.4, flat: true, back: -0.05, foot: -0.03, up: DOVE, low: bands(DOVE, DOVE, INK), hand: { skin: INK, nail: '#5A5256', reach: 0.042, thumb: 0.9 } });
    b.muzzle = [0.31, 0.33];
  },
};

function runner(lemur:boolean):RigSpec {
  const rust=lemur?'#BE421B':'#B95729', shoulder=lemur?'#922C14':'#CE7140', pale=lemur?INK:'#EBE0C9';
  return {
    size:lemur?.25:.31,len:lemur?1:1.27,young:.33,female:lemur?.99:.76,
    plan:{walk:'lateral',run:lemur?'bound':'gallop',eat:'hold',hand:[.348,.395,.037],sit:'upright',rear:.74,
      sleep:['curl','side'],headDown:-.421,walkNeck:.03,runNeck:-.12,neckMax:1.38,tail:'sway',
      tailRest:lemur?.28:.04,tailRun:.12,heave:.022,shy:.38,look:1.4,stride:lemur?1.04:1.33},
    build(b) {
      const h=lemur?.299:.418, y=h+.107;
      b.part('torso',null,[0,h,0],s=>{
        s.hull([[-.282,h+.077,h-.012,.044],[-.22,h+.123,h-.079,.094],[-.108,h+.131,h-.092,.107],
          [.062,h+.101,h-.103,.092],[.204,h+.073,h-.088,.078],[.25,h+.038,h-.028,.034]],shade(shoulder,rust,pale,36,109));
        if(lemur) for(const side of [-1,1]) for(let j=0;j<15;j++){
          const x=-.206+j*.03;
          s.lock([x,h+.043,.064*side],[x-.062,h-.085+.026*Math.sin(j*5),.118*side],.061,[0,0,side],rust,shoulder);
        }
      });
      b.part('neck','torso',[.159,h+.019,0],s=>{
        s.limb([[.107,h,.099,.087],[.212,h+.065,.085,.076],[.264,y,.061,.062]],
          shade(lemur?CHALKY:shoulder,rust,pale));
        if(lemur)s.stamp(blot(.184,0,.052,9,.17,.86,1.22),CHALKY,{from:'top'});
      });
      b.part('head','neck',[.244,y,0],s=>{
        s.limb([[.177,y+.025,.043,.047],[.251,y+.019,.092,.086],[.31,y+.001,.078,.076],
          [.351,y-.021,.041,.045],[lemur?.417:.383,y-.039,.021,.023]],(_,i)=>i>0?INK:rust,{seg:11});
        for(const side of [-1,1]) for(let j=0;j<10;j++) {
          const x=.278-.038*Math.sin(j*.33), v=y+.055-j*.011;
          s.lock([x,v,.056*side],[x-.083,v-.035+.024*Math.cos(j*4.9),side*(.118+.012*Math.cos(j*5))],
            .053,[.14,0,side],lemur?rust:CHALKY,lemur?shoulder:'#D7C1A3');
        }
        if(!lemur) {
          s.stamp([[.239,y+.107],[.336,y+.083],[.361,y+.055],[.241,y+.064]],rust);
          s.stamp([[.247,y-.025],[.37,y-.031],[.372,y-.049],[.264,y-.065]],CHALKY);
        }
        s.stud([lemur?.412:.378,y-.029,0],[1,.25,0],.018,.011,INK,{long:1.32});
        s.orb(lemur?.33:.332,y+.03,lemur?.05:.036,.0165,lemur?[.74,.1,.67]:[.9,.08,.44],lemur?'#E69E20':'#A8662F',lemur?'#5A4A48':'#6B5348',.45);
      });
      b.pair('ear','head',[.238,y+.043,.067],s=>s.leaf([.238,y+.033,.066],[.213,y+.091,.093],.056,[.91,.28,.52],INK,rust,{cup:.013,broad:.67}),{chiral:true});
      b.part('tail','torso',[-.235,h+.055,0],s=>{
        if(lemur) s.limb([[-.213,.357,.042],[-.347,.383,.046],[-.462,.453,.044],[-.54,.57,.038]],INK);
        else s.limb([[-.211,.471,.035],[-.357,.416,.033],[-.466,.305,.026],[-.572,.209,.024]],shade(rust,shoulder,pale));
      });
      b.part('tail2','tail',lemur?[-.54,.57,0]:[-.572,.209,0],s=>{
        if(lemur)s.limb([[-.536,.553,.039],[-.561,.675,.046],[-.535,.798,.038],[-.459,.869,.019]],INK);
        else s.limb([[-.567,.209,.024],[-.67,.168,.022],[-.814,.178,.017],[-.919,.19,.007]],bands(rust,shoulder,pale));
      });
      const low=bands(pale,pale,INK);
      pawLeg(b,'front',{x:.158,y:h*.882,k:h*.522,z:.053,top:.064,arm:.036,bone:.022,paw:.024,toe:1.96,up:bands(rust,pale,pale),low,hand:{skin:INK,nail:'#5A5256',thumb:.6}});
      pawLeg(b,'hind',{x:-.157,y:h+.011,k:h*.56,z:.063,top:.089,arm:.042,bone:.025,paw:.026,toe:2.32,flat:true,back:-.054,foot:-.041,up:bands(rust,rust,pale),low,hand:{skin:INK,nail:'#5A5256',thumb:.8}});
      b.muzzle=[lemur?.419:.384,y-.049];
    }
  };
}

export const APES: Partial<Record<SpeciesId, RigSpec>> = { gorilla, chimpanzee, orangutan, mandrill, lemur, red_ruffed:runner(true), patas:runner(false) };
