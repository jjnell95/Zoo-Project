// Ocean additions. The rear body bends in sections so a turn starts behind the
// gills and reaches the tip of the tail a little later. Mammals beat their flukes
// vertically, fish sweep their tail sideways, and rays fly with their pectorals.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Blade, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';
import { profile, orbit } from './animals-paleo.ts';
import { afloat, glide, wing, shark, level } from './animals-marine.ts';

const up: V3 = [0, 1, 0], side: V3 = [0, 0, 1], white = '#F7F3E9', ink = '#192334', blue = '#416887', tau = Math.PI * 2;
const arc: RigSpec['sitter'] = c => { c.p.roll = 0.36; c.phase = 0.19; c.mv = 1; };

/** Draw the rear half of a fish on a four-metre working scale. */
function scull(b: RigBuilder, back: string, flank: string, belly: string, kind: 'speed' | 'ray' | 'reptile', finlets?: string) {
  const comb = (s: Shape, start: number) => {
    if (!finlets) return;
    for (let i = start; i < start + 4; i++) for (const d of [-1, 1]) {
      const x = -0.509 - i * 0.123, y = (0.161 - i * 0.016 - (d < 0 ? 0.012 : 0)) * d;
      s.foil([[[x + 0.052, y, 0], [x - 0.048, y * 0.9, 0], 0.013], [[x - 0.031, y + 0.081 * d, 0], [x - 0.053, y + 0.075 * d, 0], 0.005]], side, finlets);
    }
  };
  const skin = shade(back, flank, belly, 36, 103), thick = kind === 'speed' ? 0.87 : 1, saw = kind === 'ray';
  b.part('tail', 'torso', [-0.42, 0, 0], s => {
    s.hull([[-1.03, 0.13 * thick, -0.113 * thick, 0.112 * thick], [-0.763, 0.182 * thick, -0.162 * thick, 0.17 * thick], [-0.5, 0.22 * thick, -0.207 * thick, 0.192 * thick], [-0.34, 0.194 * thick, -0.184 * thick, 0.171 * thick]], skin);
    level(s, [[[-0.536, -0.132, 0.089], [-0.776, -0.123, 0.089], 0.017], [[-0.772, -0.186, 0.274], [-0.902, -0.151, 0.245], 0.005]], flank, belly);
    comb(s, 0);
  });
  b.part('tail2', 'tail', [-0.978, 0, 0], s => {
    s.hull([[-1.519, 0.066, -0.047, 0.054], [-1.299, 0.086 * thick, -0.079 * thick, 0.077], [-1.02, 0.131 * thick, -0.114 * thick, 0.112 * thick], [-0.94, 0.114 * thick, -0.09 * thick, 0.09]], skin);
    comb(s, 4);
    if (!finlets && kind !== 'reptile') s.foil([[[-0.997, 0.1, 0], [-1.238, 0.08, 0], 0.023], [[-1.158, saw ? 0.349 : 0.218, 0], [-1.244, saw ? 0.298 : 0.203, 0], 0.009]], side, back);
  });
  b.part('tail3', 'tail2', [-1.463, 0, 0], s => {
    const hi = saw ? 0.29 : 0.533, lo = kind === 'speed' || kind === 'reptile' ? -0.504 : saw ? -0.18 : -0.364;
    s.foil([[[-1.406, 0.013, 0], [-1.648, 0, 0], 0.068], [[-1.647, 0.6 * hi, 0], [-1.811, 0.39 * hi, 0], 0.033], [[-1.95, hi, 0], [-2.024, hi - 0.017, 0], 0.009]], side, back);
    s.foil([[[-1.425, -0.003, 0], [-1.648, 0.011, 0], 0.056], [[-1.64, lo * 0.64, 0], [-1.8, lo * 0.4, 0], 0.031], [[-1.945, lo, 0], [-1.981, lo + 0.014, 0], 0.006]], side, flank);
  });
}
// A whale shark has a broad terminal mouth and an irregular chequer of
// creamy spots between pale transverse bands. Paint in the rest pose so
// both the portrait and all the swimming sections carry the same map.
function constellation(s: Shape, from: number, to: number, n: number) {
  const milk = '#E9E9CB', pearl = '#C7D6C3', bar = '#86AAA8';
  for (let i = 0; i < n; i++) {
    const x = from + (to - from)*i/(n-1);
    const w = x < .88 ? .394 - (.88-x)*(.072 + Math.max(0,-x)*.052) : .396 - (x-.88)**3*.048;
    const h = x < .45 ? .39 - (.45-x)*(.064 + Math.max(0,-x)*.07) : .39 - (x-.45)**2*.099;
    const nose = x > 1.37, scale = (.65 + .91*h) * (nose ? .82 : 1);
    const wave = Math.sin(x*37.7);
    const r = (.023 + wave*.004)*scale;
    // Offset the columns on opposite slopes. The flank spots get smaller
    // towards the peduncle and split either side of the five gill slits.
    if (i%3===1 && x < 1.27) {
      const m = x - .052;
      if (s.fine) s.stamp(stripe([[m-.017,-w*.84],[m+.025,0],[m-.02,w*.84]], [.006,.008,.005]), bar, { from:'top',eps:.003 });
      if (x<.89) s.stamp(stripe([[m-.016,h*.72],[m-.057,h*.27],[m-.068,-h*.21]], [.006,.009,.003]), bar, { eps:.004 });
    }
    for (const d of [-1,1]) {
      const offset = .014*Math.cos(x*65+d*2);
      const z = w*(.59 + .13*Math.sin(i*8+d));
      s.stamp(blot(x+offset, d*z, r, 5, .11), milk, {from:'top', min:.35, eps:.004});
      if (s.fine) s.stamp(blot(x+.032*d, d*w*(.21+.073*wave), r*.92, 5, .14), pearl, {from:'top',eps:.004});
    }
    if (!s.fine && i%2) s.stamp(blot(x, 0, r, 5, .12), milk, {from:'top'});
    if (x<.92 || x>1.26 && x<1.69) {
      s.stamp(blot(x-.014, h*(.35+.088*wave), r, 5, .12), milk, {eps:.005});
      if (s.fine || i%2) s.stamp(blot(x+.021, h*(.021+.093*Math.cos(i*6.9)),r*.8,5,.08),pearl,{eps:.004});
    }
  }
}

const whale_shark: RigSpec = {
  continuous: true,
  size: 2.65, len: 4, young: .25, female: 1.11,
  plan: afloat({ stride: .75, amp: .203, idle: .26, limber: .8 }, { pose: glide(-.07), eat: 'filter' }),
  sitter: arc,
  build(b) {
    const back = '#2B485B', flank = '#457480', belly = '#E3DCC1', rim = '#1E3444';
    const body = profile([
      [-1.55,.077,-.053,.061],[-1.273,.122,-.099,.103],[-.978,.185,-.162,.157],
      [-.717,.247,-.228,.2],[-.42,.31,-.284,.261],[-.008,.378,-.335,.323],
      [.455,.396,-.355,.366],[.92,.376,-.356,.391],[1.316,.313,-.303,.415],
      [1.688,.22,-.207,.393],[1.904,.145,-.059,.341],[1.981,.077,-.028,.285],
    ],shade(back,flank,belly,55,114),{seg:11, square:.87,soft:13});
    b.part('torso',null,[0,0,0],s => {
      body(s,4,11);
      constellation(s,-.354,1.829,21);
      // The lip is curved around the broad front of the head.
      s.stamp(blot(0,-.022,.07,14,.015,4.48,.96), rim, {from:'front',min:.25,eps:.005});
      s.stamp(blot(0,-.023,.056,12,.02,4.9,.88), '#131E2A',{from:'front',min:.29,eps:.009});
      s.stamp(stripe([[1.998,-.018],[1.937,-.04],[1.849,-.062],[1.803,-.039]],[.046,.043,.028,.005]),rim);
      const arc: V3[] = Array.from({ length:7 },(_,i)=>{
        const u=(i-3)/3;
        return [1.989-.079*u*u,-.086+.035*u*u,.335*u];
      });
      s.tube(arc.map(([x,y,z])=>[x,y+.085,z]),[.008,.017,.019,.02,.019,.017,.008],'#ABBAA4',4);
      for (let n=0;n<5;n++) {
        const x=.919+n*.077;
        s.stamp(stripe([[x,.164-n*.007],[x-.042,.033],[x-.029,-.176+n*.004]], [.002,.019,.008]), '#1C3545');
      }
      orbit(s,1.721,.026,.036,'#A87536',rim);
      s.foil([[[.237,.338,0],[-.366,.288,0],.064], [[.051,.591,0],[-.304,.519,0],.046],
        [[-.137,.768,0],[-.301,.686,0],.028],[[-.277,.817,0],[-.344,.781,0],.009]], side, back);
    });
    // A broad horizontal opening for ram feeding, with a pale rolled lip.
    b.part('throat','torso',[1.945,-.008,0],s=>s.hull([
      [1.646,-.008,-.027,.257],[1.831,-.011,-.048,.324],[1.961,-.012,-.041,.29],[1.987,-.019,-.036,.213]
    ],shade('#182532','#372937','#2B2230'),{seg:6,square:.74}));
    b.part('jaw','torso',[1.423,-.061,0],s=>{
      s.hull([[1.292,-.062,-.282,.324],[1.537,-.037,-.267,.381],[1.78,-.031,-.186,.369],
        [1.938,-.022,-.111,.318],[1.991,-.027,-.067,.201]],shade('#65535B',flank,belly,47,91),{seg:7,square:.82});
      const line:V3[]=Array.from({length:9},(_,i)=>{
        const u=(i-4)/4;
        return [1.984-.106*u*u,-.041-.024*u*u,.325*u];
      });
      s.tube(line,[.004,.013,.017,.02,.02,.02,.017,.013,.004],belly,4);
    });
    b.pair('fin','torso',[.56,-.19,.254],s => {
      s.foil([[[.88,-.139,.195],[.289,-.146,.204],.082],[[.716,-.21,.448],[.25,-.221,.449],.065],
        [[.381,-.27,.769],[.191,-.272,.755],.033],[[.157,-.273,.966],[.065,-.256,.926],.011]],up,[flank,back],belly);
      for (let j=0;j<7;j++) {
        const z=.37+j*.078;
        s.stamp(blot(.87-.72*z+.072*Math.sin(j*5),z,.018,5,.1), '#CAD7C6', {from:'top',eps:.004});
      }
    },{chiral:true});
    b.part('tail','torso',[-.42,0,0],s=>{
      body(s,2,4);
      constellation(s,-.922,-.49,5);
      level(s,[[[-.49,-.137,.107],[-.75,-.102,.105],.024],[[-.779,-.182,.288],[-.919,-.152,.245],.008]], flank,belly);
    });
    b.part('tail2','tail',[-.978,0,0],s=>{
      body(s,0,2);
      constellation(s,-1.37,-1.035,4);
      s.foil([[[-1,.125,0],[-1.27,.095,0],.023],[[-1.161,.251,0],[-1.243,.22,0],.007]],side,back);
      s.foil([[[-1.094,-.117,0],[-1.278,-.083,0],.018],[[-1.206,-.207,0],[-1.275,-.187,0],.008]],side,flank);
    });
    b.part('tail3','tail2',[-1.463,0,0],s=>{
      // The upper lobe is longer and has a shallow trailing notch.
      s.foil([[[-1.405,.013,0],[-1.669,0,0],.061],[[-1.575,.273,0],[-1.773,.163,0],.045],
        [[-1.799,.487,0],[-1.911,.389,0],.022],[[-1.932,.551,0],[-2.026,.504,0],.009]], side,back);
      s.foil([[[-1.406,-.009,0],[-1.662,.011,0],.056],[[-1.638,-.265,0],[-1.817,-.124,0],.038],
        [[-1.899,-.42,0],[-1.982,-.38,0],.009]],side,flank);
    });
    b.muzzle=[1.968,-.034];
  },
};

const megalodon: RigSpec = {
  size: 3.4, len: 6, young: 0.26, female: 1.1, sitter: arc,
  plan: afloat({ stride: 0.94, amp: 0.24, idle: 0.26, limber: 0.64 }, { pose: glide(-0.25) }),
  build(b) {
    shark(b, { k: 6, girth: 1.67, back: '#252338', side: '#454F68', belly: '#D8D4C8', tip: ['#38334C', '#242239'], fin: 1.48, hammer: false, jaws: true, lunate: true, soft: 2,
      mark(s) {
        for (let i = 0; i < 6; i++) {
          const x = 0.122 + i * 0.257;
          s.stamp([[x - 0.141, 0.70], [x, 0.12 + (i % 2) * 0.162], [x + 0.142, 0.609]], '#2C2B41');
        }
        for (let i = 0; i < 3; i++) s.stamp(stripe([[1.574 - i * 0.142, 0.464], [1.217 - i * 0.142, -0.048]], [0.022, 0.013]), '#9898A6');
      },
    });
  },
};

const sand = '#978365', olive = '#73614E', apricot = '#E3C991';
const sawfish: RigSpec = {
  size: 1.45, len: 4.56, young: 0.32, plan: afloat({ amp: 0.24, stride: 0.82, idle: 0.24 }, { pose: glide(0.09) }),
  sitter: c => { c.p.roll = 0.53; c.mv = 1; c.phase = 0.33; },
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.479, 0.212, -0.171, 0.195], [-0.121, 0.244, -0.183, 0.224], [0.387, 0.241, -0.17, 0.324], [0.88, 0.189, -0.138, 0.404], [1.142, 0.14, -0.119, 0.311], [1.37, 0.078, -0.093, 0.127]], shade(olive, sand, white, 35, 105), { flat: true });
      s.hull([[1.172, 0.08, -0.091, 0.188], [1.48, 0.031, -0.049, 0.115], [2.466, 0.018, -0.023, 0.081], [2.544, 0.014, -0.02, 0.036]], shade(sand, apricot, white), { square: 0.7, seg: 6 });
      for (let i = 0; i < 16; i++) for (const z of [-1, 1]) {
        const x = 1.472 + 0.066 * i, w = 0.107 - 0.002 * i;
        s.sheet([[[x - 0.024, -0.009, z * w], [x - 0.017, -0.016, z * (w + 0.093)], [x + 0.017, -0.011, z * w]]], '#FFF3BE');
      }
      s.foil([[[0.092, 0.202, 0], [-0.323, 0.189, 0], 0.042], [[-0.116, 0.498, 0], [-0.304, 0.382, 0], 0.019], [[-0.225, 0.57, 0], [-0.27, 0.526, 0], 0.006]], side, olive);
      for (const z of [-1, 1]) s.stud([1.09, 0.12, 0.213 * z], [0.1, 0.76, z * 0.63], 0.042, 0.026, ink);
    });
    b.pair('fin', 'torso', [0.516, -0.072, 0.21], s => s.foil([[[1.001, 0, 0.261], [-0.037, -0.07, 0.157], 0.087], [[0.718, -0.096, 0.568], [-0.044, -0.079, 0.572], 0.052], [[0.246, -0.195, 0.895], [-0.047, -0.18, 0.861], 0.02], [[0.09, -0.206, 0.944], [0.007, -0.207, 0.921], 0.01]], up, sand, white), { chiral: true });
    scull(b, olive, sand, white, 'ray');
    b.muzzle = [1.117, -0.114];
  },
};

const navy = '#182E60', cobalt = '#096BBC', light = '#48E3EF';
const marlin: RigSpec = {
  size: 1.14, len: 4.39, young: 0.3, female: 1.15, sitter: arc,
  plan: afloat({ amp: 0.37, stride: 1.45, idle: 0.4 }, { pose: glide(-0.11) }),
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.47, 0.191, -0.171, 0.166], [0, 0.279, -0.24, 0.199], [0.488, 0.324, -0.273, 0.211], [0.871, 0.308, -0.237, 0.184], [1.186, 0.237, -0.173, 0.138], [1.477, 0.097, -0.046, 0.059]], shade(navy, cobalt, '#C8E2EB', 49, 95), { seg: 10 });
      for (let i = 0; i < 12; i++) {
        const x = -0.39 + i * 0.123;
        s.stamp(stripe([[x - 0.03, i < 3 ? 0.151 : 0.216], [x, 0.097], [x - 0.014, -0.062]], [0.018, 0.04, 0.011]), light);
      }
      s.gaze(1.22, 0.068, 0.06, '#F4B539').gaze(1.226, 0.068, 0.043);
      s.limb([[1.237, 0.055, 0.074], [1.534, 0.046, 0.046], [2.464, 0.083, 0.004]], shade(navy, blue, white));
      s.limb([[1.133, -0.093, 0.094, 0.137], [1.452, -0.049, 0.034, 0.069], [1.731, 0.004, 0.001]], shade(ink, '#CAD2D5', white));
      s.foil([[[0.931, 0.268, 0], [0.372, 0.274, 0], 0.036], [[0.789, 0.548, 0], [0.455, 0.382, 0], 0.021], [[0.613, 0.731, 0], [0.567, 0.679, 0], 0.008]], side, [navy, cobalt]);
      for (let i = 0; i < 7; i++) {
        const x = 0.48 - i * 0.143, y = 0.319 - i * 0.019;
        s.sheet([[[x, y - 0.019, 0], [x - 0.151, y + 0.137 - i * 0.011, 0], [x - 0.21, y - 0.063, 0]]], navy);
      }
    });
    b.pair('fin', 'torso', [0.878, -0.086, 0.136], s => s.foil([[[0.973, -0.066, 0.135], [0.735, -0.085, 0.132], 0.037], [[0.702, -0.166, 0.387], [0.589, -0.158, 0.36], 0.012], [[0.457, -0.202, 0.539], [0.426, -0.197, 0.529], 0.004]], up, [navy, cobalt], blue), { chiral: true });
    scull(b, navy, cobalt, white, 'speed');
    b.muzzle = [1.531, 0];
  },
};

const pewter = '#8596A6', ice = '#D4D7D6';
function whale(narwhal: boolean): RigSpec {
  const back = narwhal ? '#596886' : '#263853', flank = narwhal ? pewter : '#364E66', belly = narwhal ? ice : '#DDDCD7';
  const skin = shade(back, flank, belly, 54, 113);
  return {
    size: narwhal ? 1.58 : 3.35, len: narwhal ? 5.03 : 4.04, young: 0.37, female: narwhal ? 0.92 : 1.05,
    plan: afloat({ axis: 'up', amp: narwhal ? 0.27 : 0.212, stride: 0.82, idle: 0.23, limber: 0.75, ride: -0.137, leap: narwhal ? 0.05 : 0.08 }, {
      pose(j, c) {
        const phase = c.phase * tau, swing = 0.16 * Math.sin(phase + 0.7), tilt = c.turn * 0.27;
        wing(j, 'fin', -0.073 + swing - tilt, -0.064 - 0.21 * c.mv, swing * 0.75, -0.073 + swing + tilt);
      },
    }),
    sitter: c => { c.p.roll = 0.26; c.phase = 0.61; c.mv = 1; c.climb = 0.08; },
    build(b) {
      const tusk = narwhal && b.v.male && !b.v.young;
      b.part('torso', null, [0, 0, 0], s => {
        s.hull([[-0.864, 0.236, -0.204, 0.185], [-0.466, 0.335, -0.288, 0.288], [0.027, 0.408, -0.382, 0.365], [0.549, 0.42, -0.379, 0.366], [0.924, 0.346, -0.352, 0.309], [1.102, 0.332, -0.29, 0.283]], skin, { seg: 10 });
        if (narwhal) {
          for (let i = 0; i < 12; i++) {
            const x = 0.961 - i * 0.142;
            s.stamp(blot(x, 0.095 + Math.sin(i * 1.91) * 0.124, 0.066, 6, 0.5), '#435870');
            s.stamp(blot(x, 0.18 * Math.sin(i * 4.25), 0.069, 5, 0.5), '#3D5066', { from: 'top' });
          }
          s.foil([[[0.137, 0.374, 0], [-0.641, 0.25, 0], 0.041], [[-0.21, 0.424, 0], [-0.532, 0.359, 0], 0.012]], side, back);
        } else {
          s.foil([[[-0.413, 0.294, 0], [-0.853, 0.181, 0], 0.073], [[-0.649, 0.439, 0], [-0.821, 0.289, 0], 0.034], [[-0.838, 0.474, 0], [-0.807, 0.407, 0], 0.006]], side, back);
          s.stamp(blot(0.661, -0.236, 0.106, 7, 0.4, 1.52, 0.61), white);
        }
      });
      b.part('head', 'torso', [1.028, 0.021, 0], s => {
        if (narwhal) {
          s.hull([[0.953, 0.314, -0.293, 0.254], [1.213, 0.346, -0.262, 0.28], [1.474, 0.329, -0.195, 0.249], [1.674, 0.191, -0.145, 0.16], [1.747, 0.039, -0.106, 0.104]], skin, { seg: 9 });
          s.stamp(stripe([[1.395, -0.097], [1.6, -0.091], [1.746, -0.037]], [0.01, 0.021, 0.016]), ink).gaze(1.253, 0.04, 0.041);
          if (tusk) {
            s.limb([[1.602, 0.019, 0.061], [1.908, 0.037, 0.052], [2.443, 0.065, 0.031], [3.061, 0.109, 0.002]], '#FFE7BD', { z: -0.028, seg: 7 });
            // A continuous helical ridge follows the taper of the left tooth.
            const spiral: V3[] = [], radii: number[] = [];
            for (let i = 0; i < 40; i++) {
              const x = i / 40, a = x * tau * 8, r = 0.055 * (1 - x * 0.9);
              spiral.push([1.698 + 1.263 * x, 0.023 + 0.074 * x + r * Math.sin(a), r * Math.cos(a) - 0.028]); radii.push(0.009 * (1 - 0.6 * x));
            }
            s.tube(spiral, radii, '#B79B75', 4);
          }
        } else {
          s.hull([[0.94, 0.324, -.331,.291],[1.165,.359,-.197,.306],
            [1.42,.296,-.055,.301],[1.718,.194,-.034,.242],[1.966,.092,-.028,.13],
            [2.03,.05,-.018,.061]],shade(back,flank,belly,39,121),{seg:12});
          s.gaze(1.124,-.018,.033,ink,{iris:'#6B5245',lid:'#3D4859'});
          for (const z of [-1, 1]) for (let i = 0; i < 6; i++) s.stud([1.37 + 0.108 * i, 0.208 - 0.038 * i, z * (0.214 - 0.016 * i)], [0.22, 0.61, z * 0.72], 0.036, 0.04, '#526578');
        }
      }, { tag: tusk ? 'tusk' : '' });
      if(!narwhal){
        b.part('throat','head',[1.126,-.026,0],s=>{
          s.hull([[1.073,-.025,-.048,.217],[1.414,-.02,-.068,.273],[1.687,-.019,-.089,.208],
            [1.902,-.019,-.084,.133],[1.997,-.021,-.064,.074]],shade('#352330','#4C323B','#855151'),{seg:9});
          // Fine, overlapping laminae extend partway from the upper
          // jaw. The curtain shortens towards the hinge of the mouth.
          for(const d of [-1,1])for(let i=0;i<34;i++){
            const u=i/33,x=1.256+.701*u,z=d*(.26-.166*u*u),height=.01+.03*u;
            s.tube([[x,-.021,z],[x-.025,-.024-height,z*.919]],[.013,.009],i%3===0?'#56443E':'#443538',4);
          }
        });
        b.part('jaw','head',[1.071,-.088,0],s=>{
          s.hull([[.95,-.13,-.319,.229],[1.165,-.077,-.333,.293],[1.42,-.047,-.277,.307],
            [1.718,-.032,-.203,.245],[1.966,-.017,-.112,.138],[2.024,-.018,-.061,.071]],
            shade('#402833','#556471',belly,54,91),{seg:11});
          for(let i=0;i<4;i++)s.stamp(stripe([[1.081,-.133-.042*i],[1.38,-.102-.038*i],
            [1.91-.062*i,-.05-.031*i]],[.009,.013,.005]),'#818994');
        });
      }
      b.part('tail', 'torso', [-0.823, 0, 0], s => s.hull([[-1.292, 0.133, -0.129, 0.109], [-1.072, 0.192, -0.17, 0.14], [-0.854, 0.236, -0.201, 0.185], [-0.77, 0.227, -0.182, 0.162]], skin));
      b.part('tail2', 'tail', [-1.237, 0, 0], s => s.hull([[-1.673, 0.057, -0.054, 0.069], [-1.489, 0.101, -0.094, 0.076], [-1.29, 0.133, -0.129, 0.109], [-1.185, 0.124, -0.104, 0.094]], skin));
      b.part('tail3', 'tail2', [-1.606, 0, 0], s => {
        const w = narwhal ? 0.46 : 0.646;
        level(s, [[[-1.51, 0, 0], [-1.883, 0, 0], 0.061], [[-1.644, 0, w * 0.46], [-2.04, 0.037, w * 0.38], 0.046], [[-1.764, 0.048, w * 0.83], [-1.962, 0.061, w * 0.8], 0.019], [[-1.932, 0.103, w], [-1.974, 0.103, w], 0.005]], back, belly);
      });
      b.pair('fin', 'torso', [0.613, -0.162, 0.292], s => {
        const fin: Blade[] = narwhal
          ? [[[0.781, -0.143, 0.244], [0.436, -0.132, 0.256], 0.044], [[0.703, -0.281, 0.472], [0.398, -0.224, 0.474], 0.037], [[0.563, -0.282, 0.605], [0.46, -0.271, 0.601], 0.008]]
          : [[[0.794, -0.128, 0.272], [0.406, -0.183, 0.267], 0.066], [[0.495, -0.226, 0.647], [0.124, -0.227, 0.618], 0.044], [[0.151, -0.299, 0.936], [-0.096, -0.261, 0.904], 0.035], [[-0.31, -0.222, 1.323], [-0.378, -0.22, 1.246], 0.006]];
        s.foil(fin, up, narwhal ? back : [flank, '#C9D8DC', white], belly);
      }, { chiral: true });
      b.muzzle = narwhal ? [1.737, -0.049] : [2.01, -0.041];
    },
  };
}


const manatee: RigSpec = {
  continuous:true, size: 1.04, len: 3.41, young: 0.39, female: 1.08, sitter: arc,
  plan: afloat({ axis: 'up', stride: 0.57, idle: 0.13, amp: 0.246, limber: 0.76, ride: -0.112, leap: 0.019 }, {
    pose: (j, c) => { const m = Math.sin(c.phase * tau); wing(j, 'fin', -0.26, 0.4 * m, 0.128, -0.19, -0.4 * m); },
  }),
  build(b) {
    const gray='#889294',skin=shade('#696F70',gray,'#BFBDB1');
    // The paddle rises from the same skin as the back. Each ring
    // on the spine is shared by the sections to either side of it.
    const body=profile([
      [-1.99,.014,-.013,.116],[-1.911,.035,-.034,.279],[-1.804,.044,-.047,.374],
      [-1.692,.052,-.052,.398],[-1.476,.062,-.062,.344],[-1.31,.072,-.075,.213],
      [-1.204,.095,-.102,.166],[-1.063,.145,-.139,.162],[-.914,.209,-.186,.201],
      [-.785,.263,-.239,.245],[-.66,.334,-.323,.326],[-.442,.408,-.398,.38],
      [-.063,.461,-.472,.424],[.316,.441,-.477,.419],[.609,.374,-.376,.33],
      [.776,.307,-.307,.287],[.82,.293,-.292,.284],[.933,.303,-.295,.297],
      [1.047,.299,-.29,.302],[1.173,.259,-.277,.279],[1.315,.157,-.21,.205],
      [1.383,.081,-.102,.124]],skin,{seg:14,soft:1});
    b.part('torso',null,[0,0,0],s=>{
      body(s,9,16);
      // Faint ripples in the thick, folded skin behind the flippers.
      for(let i=0;i<3;i++){
        const x=.39+i*.058;
        s.stamp(stripe([[x,.023],[x-.054,-.091],[x-.103,-.172],[x-.066,-.298]],
          [.001,.006,.008,.001]),'#798586',{eps:.003});
      }
    });
    b.part('head','torso',[.82,0,0],s=>{
      body(s,16,21);
      s.gaze(1.114,.043,.034,'#211D22',{lid:'#757977',iris:'#775340',tilt:.03});
      for(const d of [-1,1]){
        s.stud([1.34,.128,d*.083],[.62,.761,d*.176],.022,.012,'#535457',{long:1.53,sides:9});
      }
    });
    // A manatee gathers blades with independently mobile halves of
    // its upper lip. The bristles travel inwards with each grasp.
    b.pair('lip','head',[1.188,-.029,.102],s=>{
      s.limb([[1.122,-.039,.14,.15],[1.294,-.066,.173,.157],[1.418,-.133,.131,.136],
        [1.461,-.199,.081,.108],[1.433,-.254,.047,.086]],
        shade('#95948F','#AEA99F','#7E7970'),{z:.108,seg:10});
      for(let i=0;i<13;i++){
        const y=-.078-.013*i,x=1.391+.056*Math.sin(i*.16),z=.209-.049*Math.sin(i*1.89);
        s.tube([[x-.036,y,z*.78],[x+.024,y-.018,z],[x+.052,y-.025-.029*Math.sin(i*.23),z+.049]],
          [.005,.0035,.0007],i%3? '#D9D1BC':'#777068',3);
      }
    },{chiral:true});
    b.part('jaw','head',[1.074,-.191,0],s=>{
      s.hull([[1.001,-.127,-.231,.099],[1.138,-.172,-.328,.195],
        [1.308,-.212,-.373,.186],[1.403,-.261,-.333,.137],[1.419,-.282,-.316,.078]],
        shade('#675B54','#ACAB9F','#D9D3BF',63,121),{seg:9});
    });
    b.pair('fin', 'torso', [0.551, -0.171, 0.283], s => s.foil([[[0.721, -0.088, 0.28], [0.436, -0.18, 0.215], 0.065], [[0.707, -0.341, 0.458], [0.374, -0.387, 0.417], 0.052], [[0.63, -0.505, 0.638], [0.338, -0.535, 0.554], 0.041], [[0.518, -0.553, 0.649], [0.41, -0.571, 0.622], 0.026]], [0, 0.55, 0.83], '#75808A', '#ADB1AF'), { chiral: true });
    b.part('tail','torso',[-.785,0,0],s=>body(s,6,9));
    b.part('tail2','tail',[-1.204,0,0],s=>body(s,0,6));
    b.muzzle = [1.397, -0.267];
  },
};

function seal(harbor: boolean): RigSpec {
  return {
    size: harbor ? 0.43 : 0.55, len: 2.03, young: harbor ? 0.5 : 0.45,
    plan: afloat({ haul:'seal', amp: 0.27, idle: 0.33, stride: 0.86, limber: 1.2, ride: -0.036, leap: 0.071 }, {
      pose: (j, c) => { const u = Math.sin(c.phase * tau); wing(j, 'fin', -0.27 - 0.151 * u, -0.23 + 0.41 * u, 0.23 * u); wing(j, 'foot', 0, 0.18 * Math.sin(c.phase * tau + 1.4), 0.068); },
    }),
    sitter: c => { c.mv = 1; c.p.roll = 0.57; c.phase = 0.33; },
    build(b) {
      const fur = harbor ? (b.v.young ? '#CFCABE' : '#988D84') : b.v.young ? '#ECE6D6' : b.v.male ? '#232237' : '#745F58', ring = b.v.young ? '#CDC1AF' : white, tag = fur;
      b.part('torso', null, [0, 0, 0], s => {
        s.hull([[-0.62, 0.116, -0.092, 0.109], [-0.413, 0.211, -0.192, 0.184], [-0.243, 0.226, -0.22, 0.202], [-0.125, harbor ? 0.276 : 0.229, harbor ? -0.251 : -0.225, harbor ? 0.241 : 0.206], [0.097, 0.232, -0.217, 0.198], [0.332, 0.213, -0.179, 0.178], [0.488, 0.154, -0.148, 0.132]], harbor ? shade('#726D6A', fur, '#DFD7C5', 47, 117) : bands(fur, fur, ring, fur), { seg: 10, soft: 1 });
        if (harbor) {
          for (let i = 0; i < 12; i++) {
            const x = i * 0.079 - 0.485;
            for (let j = 0; j < 3; j++) s.stamp(blot(x + 0.023 * Math.cos(i + 3 * j), -0.076 + 0.101 * j + 0.023 * Math.sin(i * 4), 0.019 + 0.013 * Math.cos(j + i) ** 2, 5, 0.25), '#4E4C4E');
            s.stamp(blot(x, Math.sin(i * 4) * 0.065, 0.026, 6, 0.22), '#484646', { from: 'top' });
          }
        } else for (let i = 0; i < 10; i++) {
          const a = i * tau / 10, x = 0.191 + 0.155 * Math.cos(a), y = -0.032 + 0.166 * Math.sin(a);
          const next = a + tau / 10;
          s.stamp(stripe([[x, y], [0.191 + 0.155 * Math.cos(next), -0.032 + 0.166 * Math.sin(next)]], [0.062, 0.062]), ring);
        }
      }, { tag });
      b.part('neck', 'torso', [0.441, 0, 0], s => s.limb([[0.371, 0.01, 0.152], [0.519, 0.018, 0.148], [0.644, 0.064, 0.133], [0.713, 0.082, 0.109]], harbor ? shade(fur, fur, ice) : bands(fur, ring, fur), { seg: 8 }), { tag });
      b.part('head', 'neck', [0.662, 0.069, 0], s => {
        s.hull([[0.597, 0.139, -0.028, 0.092], [0.742, harbor ? 0.282 : 0.257, -0.061, 0.152], [0.848, harbor ? 0.259 : 0.216, -0.04, 0.134], [0.965, 0.106, -0.014, 0.062]], shade(fur, fur, pewter));
        s.gaze(0.842, 0.132, 0.04, '#A28265').gaze(0.846, 0.131, 0.03, '#100C14').gaze(0.85, 0.144, 0.008, white);
        if (harbor) for (const z of [-1, 1]) s.limb([[0.834, 0.061, 0.037], [0.914, 0.041, 0.068], [0.976, 0.041, 0.035]], '#DDCFB6', { z: z * 0.058 });
        s.stud([0.952, 0.096, 0], [1, 0.46, 0], 0.032, 0.023, ink);
        for (const z of [-1, 1]) for (let k = 0; k < 4; k++) s.tube([[0.91, 0.053, 0.077 * z], [0.975 - k * 0.022, 0.096 - 0.032 * k, 0.182 * z]], [0.005, 0.001], white, 3);
      }, { tag });
      b.pair('fin', 'torso', [0.244, -0.074, 0.163], s => s.foil([[[0.332, -0.057, 0.124], [0.199, -0.091, 0.119], 0.044], [[0.262, -0.149, 0.306], [0.103, -0.124, 0.289], 0.025], [[0.124, -0.192, 0.404], [0.053, -0.179, 0.391], 0.01]], up, fur, pewter), { chiral: true, tag });
      b.part('tail', 'torso', [-0.552, 0, 0], s => s.limb([[-0.504, 0, 0.117], [-0.605, 0, 0.106], [-0.788, 0.013, 0.061]], fur), { tag });
      b.pair('foot', 'tail', [-0.75, 0, 0.049], s => s.foil([[[-0.697, 0.04, 0.05], [-0.713, -0.058, 0.049], 0.036], [[-0.94, 0.137, 0.104], [-0.948, -0.101, 0.118], 0.026], [[-1.1, 0.16, 0.149], [-1.05, -0.102, 0.16], 0.007]], side, fur), { chiral: true, tag });
      b.muzzle = [0.96, 0.006];
    },
  };
}

const rayBlue = '#29425D';
const eagle_ray: RigSpec = {
  size: 1, len: 2.42, young: 0.46, female: 1.08,
  plan: afloat({ axis: 'none', stride: 0.95, amp: 0, idle: 0.31 }, {
    pose(j, c) {
      const a = c.phase * tau, k = (0.45 + 0.55 * c.mv) * (1 - 0.9 * c.dry), bank = c.turn * 0.34;
      const sweep = 0.48 * Math.sin(a) * k;
      wing(j, 'fin', 0.05 + sweep - bank, 0, 0.144 * Math.cos(a) * k, 0.05 + sweep + bank);
      wing(j, 'tip', 0.51 * Math.sin(a - 0.821) * k, 0, 0.117 * Math.cos(a - 0.82) * k);
      j.oy[0] -= 0.072 * Math.sin(a) * k; j.ry[j.at('tail')] = c.turn * 0.39; j.rz[j.at('tail2')] = 0.124 * Math.cos(a - 1.2);
    },
  }),
  sitter: c => { c.p.roll = 0.689; c.phase = 0.159; c.mv = 1; },
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.59, 0.033, -0.024, 0.069], [-0.275, 0.099, -0.08, 0.172], [0, 0.154, -0.109, 0.252], [0.325, 0.136, -0.104, 0.219], [0.544, 0.138, -0.073, 0.138], [0.662, 0.026, -0.066, 0.112], [0.754, -0.005, -0.038, 0.085]], shade(rayBlue, rayBlue, white, 43, 88));
      for (let i = 0; i < 7; i++) for (let k = -1; k <= 1; k++) s.stamp(blot(-0.286 + i * 0.119, k * 0.104 + (i % 2) * 0.052, 0.021), white, { from: 'top', min: 0.22 });
      s.foil([[[-0.236, 0.081, 0], [-0.473, 0.049, 0], 0.029], [[-0.389, 0.229, 0], [-0.44, 0.179, 0], 0.007]], side, rayBlue).gaze(0.528, 0.061, 0.031);
    });
    b.pair('fin', 'torso', [0, 0, 0.2], s => {
      s.foil([[[0.371, 0.008, 0.159], [-0.471, 0.002, 0.116], 0.086], [[0.252, 0, 0.451], [-0.441, 0, 0.446], 0.064], [[0.051, 0.001, 0.776], [-0.432, 0, 0.773], 0.033]], up, rayBlue, white);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 5 - Math.floor(i / 2); k++) s.stamp(blot(-0.364 + k * 0.132 + (i % 2) * 0.058, 0.245 + i * 0.112, 0.026, 5, 0.11), white, { from: 'top' });
    }, { chiral: true });
    b.pair('tip', 'fin', [-0.1, 0, 0.742], s => {
      s.foil([[[0.065, 0, 0.745], [-0.438, 0, 0.745], 0.035], [[-0.175, 0, 1.033], [-0.438, 0, 1.024], 0.018], [[-0.46, 0.014, 1.275], [-0.525, 0.019, 1.288], 0.006]], up, [rayBlue, ink], white);
      for (let i = 0; i < 3; i++) s.stamp(blot(-0.333 + i * 0.107, 0.839, 0.024), white, { from: 'top' });
    }, { chiral: true });
    b.part('tail', 'torso', [-0.509, 0, 0], s => s.limb([[-0.423, 0.014, 0.043], [-0.78, 0.006, 0.022], [-1.111, -0.023, 0.014]], rayBlue));
    b.part('tail2', 'tail', [-1.086, -0.02, 0], s => s.limb([[-1.08, -0.02, 0.015], [-1.467, -0.039, 0.011], [-1.887, -0.007, 0.005]], ink));
    b.muzzle = [0.706, -0.057];
  },
};

const moss = '#305955', reed = '#649184';
const mosasaurus: RigSpec = {
  size: 3, len: 4.05, young: 0.34, sitter: arc,
  plan: afloat({ stride: 1, idle: 0.24, limber: 1.1, amp: 0.41, ride: -0.059, leap: 0.066 }, {
    pose(j, c) { const a = Math.sin(c.phase * tau); wing(j, 'fin', -0.143 + a * 0.17, -0.25 + a * 0.3, 0.16 * a); wing(j, 'hindFin', 0.12 - 0.24 * a, -0.46 - 0.26 * a, 0.121); },
  }),
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.472, 0.225, -0.21, 0.189], [-0.138, 0.292, -0.253, 0.226], [0.33, 0.31, -0.284, 0.259], [0.671, 0.261, -0.228, 0.229], [0.89, 0.172, -0.185, 0.174], [1.087, 0.147, -0.145, 0.16]], shade(moss, reed, '#DAD3AE', 62, 129), { seg: 9 });
      for (let i = 0; i < 7; i++) {
        const x = 0.901 - i * 0.199;
        s.stamp([[x - 0.092, 0.31], [x - 0.067, 0.01 - (i % 3) * 0.064], [x + 0.05, 0.336]], '#243B40');
        s.stamp([[x - 0.066, -0.222], [x + 0.061, -0.198], [x + 0.038, 0.225], [x - 0.056, 0.201]], '#243B40', { from: 'top', min: 0.35 });
      }
    });
    b.part('head', 'torso', [0.971, 0, 0], s => {
      s.hull([[0.89, 0.132, -0.097, 0.128], [1.112, 0.193, -0.143, 0.21], [1.382, 0.192, -0.062, 0.214], [1.521, 0.148, -0.038, 0.169], [1.893, 0.11, -0.039, 0.099], [2.044, 0.053, -0.048, 0.063]], shade(moss, reed, '#632D3C', 53, 126), { seg: 9, square: 0.77 });
      s.gaze(1.394, 0.082, 0.041, '#FEC551').gaze(1.402, 0.083, 0.024);
      for (const z of [-1, 1]) for (let i = 0; i < 11; i++) {
        const x = 1.476 + i * 0.05, w = (0.149 - i * 0.009) * z;
        s.sheet([[[x, -0.012, w], [x + 0.018, -0.103 + (i % 3) * 0.013, w], [x + 0.04, -0.01, w]]], white);
      }
    });
    b.part('jaw', 'head', [1.182, -0.107, 0], s => s.limb([[1.095, -0.096, 0.057, 0.112], [1.355, -0.125, 0.084, 0.196], [1.643, -0.153, 0.048, 0.127], [1.979, -0.137, 0.033, 0.057]], shade('#8A4148', reed, '#EAD9AB', 52, 102), { seg: 7 }));
    for (const [name, x] of [['fin', 0.764], ['hindFin', -0.14]] as const) b.pair(name, 'torso', [x, -0.136, 0.14], s => s.foil([[[x + 0.092, -0.09, 0.15], [x - 0.082, -0.105, 0.15], 0.058], [[x + 0.154, -0.203, 0.455], [x - 0.198, -0.222, 0.444], 0.04], [[x - 0.04, -0.261, 0.663], [x - 0.264, -0.259, 0.614], 0.019], [[x - 0.19, -0.29, 0.717], [x - 0.26, -0.272, 0.687], 0.007]], up, [reed, moss, '#243B40'], '#DAD3AE'), { chiral: true });
    scull(b, moss, reed, '#DAD3AE', 'reptile');
    b.muzzle = [2.03, -0.079];
  },
};

const bluespot: RigSpec = {
  size: 0.32, len: 1.61, young: 0.367, female: 1.06,
  plan: afloat({ axis: 'none', stride: 0.72, amp: 0, idle: 0.16 }, {
    pose(j, c) {
      const t = c.phase * tau, sweep = (0.16 + 0.84 * c.mv) * (1 - c.dry), roll = 0.215 * c.turn;
      wing(j, 'fin', 0.24 * sweep * Math.sin(t) - roll, 0, 0.073 * Math.cos(t), 0.24 * sweep * Math.sin(t) + roll);
      wing(j, 'tip', 0.45 * sweep * Math.sin(t - 1.2), 0, 0.106 * Math.cos(t));
      j.ry[j.at('tail')] = c.turn * 0.39; j.ry[j.at('tail2')] = 0.195 * Math.cos(t - 1.23);
    },
  }),
  sitter: c => { c.mv = 1; c.p.roll = 0.83; c.phase = 0.4; },
  build(b) {
    const tan = '#BC9451', bright = '#35E0FF', sky = '#127ED1';
    const dot = (s: Shape, x: number, z: number, r: number) => {
      s.stamp(blot(x, z, r, 7, 0.06), sky, { from: 'top', eps: 0.003 }).stamp(blot(x, z, r * 0.683, 7, 0.08), bright, { from: 'top', eps: 0.006 });
    };
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.349, 0.031, -0.03, 0.056], [-0.228, 0.062, -0.044, 0.15], [-0.011, 0.106, -0.06, 0.216], [0.176, 0.091, -0.054, 0.202], [0.361, 0.063, -0.038, 0.132], [0.451, 0.003, -0.024, 0.04]], shade(tan, tan, white, 40, 97));
      for (let i = 0; i < 6; i++) for (const z of [-1, 1]) dot(s, -0.207 + i * 0.113, (0.054 + (i % 2) * 0.05) * z, 0.031);
      for (const z of [-1, 1]) {
        s.limb([[0.167, 0.073, 0.031], [0.244, 0.095, 0.051], [0.291, 0.065, 0.022]], tan, { z: z * 0.104 });
        s.stud([0.255, 0.118, 0.124 * z], [0.59, 0.495, 0.61 * z], 0.029, 0.024, ink);
      }
    });
    b.pair('fin', 'torso', [0.006, 0.012, 0.149], s => {
      s.foil([[[0.369, 0.009, 0.086], [-0.321, 0.003, 0.072], 0.073], [[0.314, 0.009, 0.214], [-0.257, 0.002, 0.205], 0.052], [[0.229, 0.004, 0.301], [-0.189, 0.002, 0.299], 0.035]], up, tan, white);
      for (let i = 0; i < 5; i++) dot(s, -0.192 + i * 0.11, 0.229 + 0.022 * Math.sin(i * 11), 0.034);
    }, { chiral: true });
    b.pair('tip', 'fin', [0, 0, 0.291], s => {
      s.foil([[[0.24, 0.006, 0.29], [-0.195, 0, 0.29], 0.035], [[0.131, 0.005, 0.367], [-0.113, 0, 0.373], 0.022], [[0.028, -0.002, 0.398], [-0.012, -0.002, 0.401], 0.006]], up, tan, white);
      dot(s, -0.054, 0.345, 0.027); dot(s, 0.093, 0.336, 0.025);
    }, { chiral: true });
    b.part('tail', 'torso', [-0.273, 0, 0], s => s.limb([[-0.225, 0, 0.041], [-0.497, -0.001, 0.029], [-0.746, 0.002, 0.025]], shade(tan, bright, white)));
    b.part('tail2', 'tail', [-0.725, 0.002, 0], s => s.limb([[-0.713, 0.002, 0.026], [-0.941, -0.011, 0.027, 0.02], [-1.171, -0.043, 0.008]], shade(tan, sky, white)));
    b.muzzle = [0.421, -0.028];
  },
};

const zebra_shark: RigSpec = {
  size: 0.69, len: 2.76, young: 0.32, female: 1.07, sitter: arc,
  plan: afloat({ amp: 0.301, stride: 0.764, idle: 0.093, limber: 1.134 }, { pose: glide(-0.013) }),
  build(b) {
    // Hatchlings have light bands on a dark ground. These break into
    // spots as they grow, leaving long pale ridges on the adult's back.
    const young = b.v.young, tag = young ? 'pup' : '', skin = young ? '#46322B' : '#C4A170', spot = '#594031', pale = '#F3DAC0';
    const dapple = (s: Shape, start: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const x = start + 0.091 * i;
        if (young) {
          if (i % 2) continue;
          s.stamp(stripe([[x - 0.051, 0.316], [x, 0.07], [x - 0.028, -0.189]], [0.053, 0.071, 0.049]), pale);
          s.stamp(stripe([[x, -0.167], [x, 0.17]], [0.062, 0.062]), pale, { from: 'top' });
        } else {
          s.stamp(blot(x, 0.018 + 0.038 * Math.sin(i * 9), 0.016, 5, 0.194), spot);
          for (const z of [1, -1]) s.stamp(blot(x, z * (0.033 + 0.052 * (i % 2)), 0.018, 5, 0.193), spot, { from: 'top' });
        }
      }
    };
    b.part('torso', null, [0.34, 0, 0], s => {
      s.hull([[-0.279, 0.116, -0.073, 0.097], [0.083, 0.184, -0.113, 0.17], [0.427, 0.202, -0.147, 0.208], [0.783, 0.159, -0.135, 0.211], [1.054, 0.083, -0.113, 0.157], [1.146, 0.012, -0.082, 0.077]], shade(skin, skin, pale, 40, 107));
      dapple(s, -0.194, 15);
      if (!young) for (const z of [-1, 0, 1]) s.tube([[-0.209, z ? 0.089 : 0.127, z * 0.069], [0.156, z ? 0.143 : 0.191, z * 0.116], [0.394, z ? 0.15 : 0.201, z * 0.149], [0.742, z ? 0.136 : 0.164, z * 0.127]], [0.003, 0.013, 0.014, 0.002], pale, 5);
      s.foil([[[0.262, 0.154, 0], [-0.088, 0.119, 0], 0.044], [[0.041, 0.376, 0], [-0.131, 0.309, 0], 0.02], [[-0.091, 0.426, 0], [-0.151, 0.376, 0], 0.006]], side, skin).gaze(0.996, 0.026, 0.026);
      for (const z of [-1, 1]) s.tube([[1.115, -0.062, z * 0.058], [1.139, -0.127, z * 0.074]], [0.013, 0.003], pale, 4);
    }, { tag });
    b.pair('fin', 'torso', [0.469, -0.075, 0.157], s => {
      s.foil([[[0.704, -0.082, 0.14], [0.285, -0.081, 0.134], 0.044], [[0.615, -0.127, 0.377], [0.286, -0.144, 0.386], 0.034], [[0.425, -0.12, 0.518], [0.264, -0.138, 0.507], 0.01]], up, skin, pale);
      for (let i = 0; i < 6; i++) s.stamp(blot(0.327 + 0.039 * i, 0.267 + 0.136 * Math.sin(i * 7), 0.02, 5, 0.11), young ? pale : spot, { from: 'top' });
    }, { chiral: true, tag });
    b.part('tail', 'torso', [-0.221, 0, 0], s => {
      s.hull([[-0.66, 0.074, -0.053, 0.052], [-0.424, 0.097, -0.067, 0.071], [-0.275, 0.115, -0.073, 0.095], [-0.195, 0.104, -0.07, 0.093]], shade(skin, skin, pale));
      dapple(s, -0.601, 4);
      s.foil([[[-0.31, 0.09, 0], [-0.562, 0.074, 0], 0.015], [[-0.496, 0.211, 0], [-0.589, 0.196, 0], 0.009]], side, skin);
      level(s, [[[-0.204, -0.065, 0.05], [-0.368, -0.06, 0.027], 0.027], [[-0.37, -0.082, 0.221], [-0.477, -0.08, 0.18], 0.005]], skin, pale);
    }, { tag });
    b.part('tail2', 'tail', [-0.606, 0, 0], s => {
      s.hull([[-1.074, 0.091, -0.073, 0.021], [-0.845, 0.058, -0.112, 0.035], [-0.654, 0.073, -0.052, 0.052], [-0.573, 0.069, -0.046, 0.051]], shade(skin, skin, pale));
      dapple(s, -1.026, 5);
    }, { tag });
    b.part('tail3', 'tail2', [-1.039, 0, 0], s => {
      s.foil([[[-1.04, 0.084, 0], [-1.007, -0.069, 0], 0.029], [[-1.337, 0.129, 0], [-1.381, 0.009, 0], 0.021], [[-1.596, 0.19, 0], [-1.624, 0.145, 0], 0.004]], side, skin);
      dapple(s, -1.454, 4);
    }, { tag });
    b.muzzle = [1.116, -0.078];
  },
};

const bluefin: RigSpec = {
  size: 0.74, len: 3.67, young: 0.248, sitter: arc,
  plan: afloat({ amp: 0.279, stride: 1.41, idle: 0.583, limber: 0.522 }, { pose: glide(-0.164) }),
  build(b) {
    const silver = '#B6CDCF', yellow = '#F7C241';
    b.part('torso', null, [0.182, 0, 0], s => {
      s.hull([[-0.483, 0.209, -0.176, 0.168], [-0.207, 0.303, -0.258, 0.232], [0.217, 0.383, -0.357, 0.298], [0.638, 0.392, -0.366, 0.321], [1.014, 0.311, -0.314, 0.269], [1.331, 0.199, -0.208, 0.19], [1.597, 0.063, -0.079, 0.057], [1.636, 0.033, -0.036, 0.019]], a => a < 53 ? navy : a < 78 ? '#3D7098' : a < 123 ? silver : '#E6E3D6', { seg: 10 });
      s.stamp(stripe([[1.092, 0.261], [0.943, 0.16], [0.914, -0.115], [1.124, -0.279]], [0.01, 0.036, 0.033, 0.008]), '#294666');
      s.stamp(stripe([[1.651, 0.02], [1.493, -0.045], [1.292, -0.098]], [0.014, 0.018, 0]), ink);
      s.gaze(1.276, 0.057, 0.068, '#F3E9BC').gaze(1.28, 0.057, 0.045, ink);
      s.foil([[[0.673, 0.362, 0], [0.051, 0.349, 0], 0.034], [[0.389, 0.578, 0], [0.071, 0.384, 0], 0.013], [[0.337, 0.601, 0], [0.222, 0.492, 0], 0.004]], side, navy);
      s.foil([[[0.024, 0.298, 0], [-0.299, 0.245, 0], 0.032], [[-0.372, 0.529, 0], [-0.42, 0.531, 0], 0.006]], side, yellow);
      s.foil([[[-0.023, -0.272, 0], [-0.323, -0.211, 0], 0.026], [[-0.341, -0.425, 0], [-0.409, -0.421, 0], 0.007]], side, yellow);
      for (let i = 0; i < 9; i++) s.stamp(stripe([[-0.276 + i * 0.135, 0], [-0.227 + i * 0.135, -0.175]], [0.005, 0.018]), '#8EA8B6');
    });
    b.pair('fin', 'torso', [0.768, -0.066, 0.228], s => s.foil([[[0.955, 0.02, 0.222], [0.711, -0.079, 0.225], 0.037], [[0.707, -0.063, 0.417], [0.537, -0.117, 0.4], 0.021], [[0.345, -0.167, 0.596], [0.303, -0.177, 0.566], 0.005]], up, navy, blue), { chiral: true });
    scull(b, navy, '#6994AC', silver, 'speed', yellow);
    b.muzzle = [1.631, 0.003];
  },
};

const ichthyosaurus: RigSpec = {
  size: 0.68, len: 4.11, young: 0.31, sitter: arc,
  plan: afloat({ amp: 0.288, stride: 1.17, idle: 0.492, limber: 0.87, ride: -0.032, leap: 0.096 }, {
    pose(j, c) {
      const bank = c.turn * 0.31, beat = 0.117 * Math.sin(tau * c.phase);
      wing(j, 'fin', -0.126 + beat - bank, 0.039, 0.19 * c.climb, -0.126 + beat + bank);
      wing(j, 'foot', -0.047 - bank, 0.08 * Math.cos(tau * c.phase), 0);
    },
  }),
  build(b) {
    const sea = '#276264', slate = '#18373D', ivory = '#F1E2BC';
    b.part('torso', null, [0.102, 0, 0], s => {
      s.hull([[-0.491, 0.215, -0.196, 0.184], [-0.087, 0.306, -0.279, 0.248], [0.38, 0.365, -0.321, 0.32], [0.688, 0.352, -0.32, 0.291], [0.94, 0.246, -0.25, 0.237]], shade(slate, sea, ivory, 53, 113));
      s.foil([[[0.389, 0.314, 0], [-0.165, 0.272, 0], 0.048], [[0.147, 0.57, 0], [-0.091, 0.511, 0], 0.03], [[-0.074, 0.758, 0], [-0.12, 0.709, 0], 0.005]], side, slate);
      for (let i = 0; i < 9; i++) s.stamp(stripe([[i * 0.125 - 0.41, 0.291], [i * 0.125 - 0.316, 0.134], [i * 0.125 - 0.395, -0.021]], [0.054, 0.068, 0]), '#2D4B52');
    });
    b.part('head', 'torso', [0.803, 0.038, 0], s => {
      s.hull([[0.717, 0.263, -0.234, 0.222], [0.952, 0.312, -0.246, 0.275], [1.184, 0.26, -0.16, 0.211], [1.356, 0.129, -0.07, 0.14], [1.909, 0.048, -0.06, 0.064], [2.105, -0.003, -0.046, 0.015]], shade(slate, sea, ivory, 44, 122));
      s.gaze(1.115, 0.078, 0.136, '#C48745').gaze(1.122, 0.081, 0.103, '#0E161D').gaze(1.141, 0.12, 0.023, white);
      for (let i = 0; i < 12; i++) for (const z of [-1, 1]) {
        const x = 1.373 + i * 0.055, w = (0.088 - 0.0048 * i) * z;
        s.tube([[x, -0.044, w], [x + 0.009, -0.101, w]], [0.012, 0.001], white, 3);
      }
    });
    b.part('jaw', 'head', [1.007, -0.124, 0], s => s.hull([[0.927, -0.084, -0.248, 0.177], [1.226, -0.074, -0.204, 0.149], [1.473, -0.083, -0.152, 0.102], [2.083, -0.06, -0.097, 0.023]], a => a < 47 ? '#AB5656' : ivory));
    b.pair('fin', 'torso', [0.629, -0.16, 0.214], s => s.foil([[[0.851, -0.181, 0.16], [0.554, -0.18, 0.161], 0.069], [[0.628, -0.259, 0.509], [0.307, -0.261, 0.457], 0.053], [[0.36, -0.295, 0.821], [0.195, -0.316, 0.732], 0.016]], up, sea, ivory), { chiral: true });
    scull(b, slate, sea, ivory, 'reptile');
    b.pair('foot', 'tail', [-0.538, -0.093, 0.135], s => s.foil([[[-0.403, -0.123, 0.061], [-0.589, -0.131, 0.086], 0.034], [[-0.655, -0.18, 0.397], [-0.798, -0.167, 0.369], 0.029], [[-0.852, -0.168, 0.503], [-0.917, -0.16, 0.451], 0.007]], up, sea, ivory), { chiral: true });
    b.muzzle = [2.087, -0.061];
  },
};

export const OCEANS = { whale_shark, sawfish, marlin, megalodon, narwhal: whale(true), humpback: whale(false), manatee, ribbon_seal: seal(false), harbor_seal: seal(true), eagle_ray, mosasaurus, bluespot, zebra_shark, bluefin, ichthyosaurus };
