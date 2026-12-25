// Hoofed animals and the elephant. Drawn in metres from side elevations of adults.
import type { SpeciesId } from '../core/types.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, fringe, shade, stripe, type Ring, type Shape, type V2, type V3 } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';

/* ---- Equids share a gait and skeleton. ---- */
const K = '#2B2428';
function equid(species: 'plains' | 'grevy' | 'horse'): RigSpec {
  const horse = species === 'horse', grevy = species === 'grevy';
  const W = horse ? '#BE8751' : '#F4F0E6';
  return {
    size: horse ? .61 : grevy ? .69 : .6, len: 2.4, young: 0.5, plan: { sleep: ['stand', 'sternal'], chin: 0.35, headDown: -0.35, walkNeck: -0.12, shy: 0.25, bite: horse ? .3 : .244 },
    build(b) {
      b.part('torso', null, [-0.05, 1.0, 0], s => {
        s.hull([[-0.78, 1.14, 0.98, 0.06], [-0.7, 1.29, 0.84, 0.2], [-0.45, 1.36, 0.73, 0.285], [-0.1, 1.29, 0.65, 0.325], [0.25, 1.29, 0.65, 0.3], [0.46, 1.37, 0.7, 0.23], [0.66, 1.17, 0.78, 0.13], [0.72, 1.06, 0.88, 0.07]], horse ? shade('#885234',W,'#EBD2A1',40,116) : W);
        if (horse) s.stamp(stripe([[-.82,0],[-.32,0],[.4,0],[.67,0]],[.028,.044,.04,.021]),'#583423',{from:'top'});
      });
      b.part('neck', 'torso', [0.42, 1.08, 0], s => {
        s.limb([[0.36, 1.04, horse ? .267 : .24, horse ? .19 : .16], [0.62, 1.36, 0.2, 0.12], [0.88, 1.68, 0.135, 0.085]], horse ? shade('#75422B',W,'#E9C08A') : W, { seg: 8, caps: 'none', bends: 3 });
        // A stiff mane with body to it: a blade standing on the crest from the withers to between the ears, and a brush of hair along
        // its top. On a zebra the stripes of the neck run on through it, which the painted plate does for every part of the neck.
        const crest = (f: number): V2 => [.3+.535*f, 1.325+.505*f], tall = (f: number) => (grevy ? .155 : .13)*Math.min(1, .3+f*3.6, .6+(1-f)*1.6), hair = horse ? '#3B2A24' : K;
        s.limb([0,.12,.32,.56,.8,.93,1].map((f): Ring => { const [x,y] = crest(f), h = tall(f)*.5; return [x-.69*(h-.03), y+.727*(h-.03), h, .014+.02*Math.min(1,f*5,(1-f)*4+.4)]; }), hair, { seg: 4 });
        for (let i=0; i<(s.fine ? 22 : 0); i++) {
          const f = (i+.6)/22.4, [x,y] = crest(f), h = tall(f)-.03, lean = .012+.01*Math.sin(i*4.1), q = i%2 ? 1 : -1;
          s.lock([x-.69*h*.72+.01,y+.727*h*.72+.01,q*.012],[x-.69*(h+.034)-lean,y+.727*(h+.034)+.01*Math.cos(i*2.3),q*.004],.064,[0,.12,q],hair,horse ? '#57392C' : hair,true);
        }
      });
      // The head is drawn along the line from the poll to the lips: a deep round jowl, a straight nose and a muzzle
      // that widens again at the nostrils. From the corner of the mouth forward the lower jaw is a part of its own.
      const muzzle = horse ? '#4A3830' : '#393338', lip = horse ? '#F6DFBA' : muzzle, mouth = '#4A2E31';
      // Follow each cheek stripe from the poll, around the eye and down
      // onto the lower jaw. Paint both parts from the same curves.
      const jowl = (s: Shape) => {
        if (horse) return;
        const n = grevy ? 5 : 4, w = grevy ? .017 : .026;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          s.stamp(stripe([[.754+.184*t,1.831],[.829+.13*t,1.752],[.872+.098*t,1.68],
            [.848+.122*t,1.604+.022*t],[.88+.116*t,1.529+.038*t],[.979+.12*t,1.453+.032*t],
            [1.04+.144*t,1.358+.033*t]], [w*.55,w*1.1,w,w,w*.95,w*.8,0]), K);
        }
      };
      b.part('head', 'neck', [0.88, 1.68, 0], s => {
        const skull: Ring[] = horse ?
          [[.785,1.734,.095,.087],[.903,1.665,.15,.122,.158],[1.007,1.564,.137,.11,.166],[1.072,1.502,.122,.097,.1],[1.131,1.445,.108,.087,.04],[1.241,1.339,.092,.084,.026],[1.303,1.28,.084,.087,.032],[1.344,1.24,.052,.066,.036]] :
          // Broad at the jaw joint, narrow across the bridge, then round
          // out at the soft nose. The lips turn in under the nostrils.
          [[.775,1.735,.092,.084],[.867,1.692,.142,.113,.151],[.947,1.627,.151,.129,.183],
            [1.016,1.557,.138,.114,.161],[1.082,1.493,.124,.093,.086],[1.146,1.43,.103,.081,.05],
            [1.215,1.366,.094,.077,.032],[1.272,1.309,.103,.094,.033],[1.322,1.259,.085,.091,.038],
            [1.345,1.237,.049,.068,.029],[1.351,1.231,.018,.045,.016]];
        s.limb(skull, (a,i) => {
          if (horse) return i > 3 && a > 162 ? mouth : i > 4 ? (a < 112 ? muzzle : lip) : i > 3 ? lip : a > 127 ? '#E0B175' : W;
          if (i > 5) return a > 154 ? '#261E22' : a > 111 ? '#574950' : i > 7 ? '#30292D' : muzzle;
          if (i === 5) return grevy ? '#FFF9EB' : '#A09184';
          return grevy || a < 110 ? W : '#E2D7C7';
        }, { seg: 10, caps: 'end' });
        if (!horse) {
          // Grévy's fine lines stop short of the white muzzle ring.
          const lines = grevy ? 2 : 1;
          for (let k = -lines; k <= lines; k++) {
            const d = k * (grevy ? .028 : .045), w = grevy ? .015 : .023;
            s.stamp(stripe([[.9,d*.44],[1.018,d],[1.123,d*.97],[grevy ? 1.218 : 1.257,d*.84]], [w*.5,w,w*.9,0]), K, {from:'top'});
          }
          s.stamp(stripe([[.974,1.72],[1.001,1.665],[1.045,1.605],[1.145,1.517],[1.207,1.4]],
            grevy ? [.001,.028,.032,.019,0] : [.001,.049,.05,.038,0]), K);
          jowl(s);
        } else {
          s.stamp(stripe([[.94,1.775],[1.085,1.6],[1.186,1.466]],[.014,.035,.01]),'#96532E');
          s.stamp(stripe([[1.07,1.368],[1.214,1.342],[1.26,1.319]],[.006,.062,.027]),'#EAC99A');
        }
        // The nostril sits inside a rounded fold above the mobile lip.
        if (horse) {
          s.stamp(stripe([[1.283,1.322],[1.312,1.312],[1.338,1.284]],[.004,.03,.012]),'#0F0B0C');
          s.stamp(stripe([[1.27,1.335],[1.305,1.334],[1.34,1.303]],[.003,.012,.003]),'#8A6F5C',{lift:1.6});
          s.gaze(1.011,1.645,.029,'#120D0D',{...DOE,fold:'#9A6A42',tilt:-.62});
        } else {
          s.stamp(stripe([[1.279,1.336],[1.309,1.35],[1.337,1.329],[1.349,1.29],[1.325,1.264]], [0,.016,.021,.015,0]),'#72605C');
          s.stamp(stripe([[1.283,1.332],[1.307,1.332],[1.324,1.313],[1.328,1.284],[1.314,1.27]], [0,.024,.04,.028,0]),'#160F13',{lift:1.5});
          s.stamp(stripe([[1.187,1.352],[1.235,1.314],[1.286,1.259],[1.328,1.213]], [0,.009,.011,.003]),'#1C151A');
          s.stamp(stripe([[.962,1.637],[.992,1.618],[1.024,1.603],[1.065,1.613]], [0,.012,.01,0]),'#A6927B',{lift:1.6});
          // Short central incisors inside the overhanging lip.
          if (s.fine) for (const side of [-1, 1])
            s.limb([[1.299,1.293,.016,.02],[1.256,1.251,.011,.018]], '#D3B89D', { seg: 6, z: .0185*side, square: .55 });
          s.gaze(1.009,1.644,.022,'#110B0E',{...DOE,fold:'#B8A68F',tilt:-.4});
        }
        for (let j = 0; j < 5; j++) {
          const x = .79 + .022*j;
          s.lock([x,1.79,.01], [x-.037,1.899+.016*Math.sin(j*2),.004], .057,[0,.1,1],K,'#594b43');
        }
      });
      b.part('jaw', 'head', [.955,1.532,0], s => {
        s.limb([[.93,1.52,.05,.07,.064],[1.091,1.403,.05,.072,.058],[1.194,1.318,.04,.068,.036],
          [1.253,1.265,.03,horse ? .058 : .071,.028],horse ? [1.287,1.239,.012,.036,.016] : [1.302,1.225,.024,.052,.018]],
          (a,i) => a < 26 ? mouth : i > 1 ? (horse ? lip : a > 119 ? '#574950' : muzzle) : horse ? '#E0B175' : W, { seg: 7 });
        jowl(s);
        if (horse || !s.fine) return;
        // A soft cheek bridges the hinge. Only the lips part when braying.
        s.limb([[1.038,1.458,.065,.054],[1.139,1.423,.059,.053],[1.185,1.385,.046,.045],
          [1.211,1.346,.015,.038],[1.249,1.313,.013,.033],[1.264,1.295,.006,.017]], (a,i) => i < 2 ? '#41242A' : a < 64 ? '#8D4B50' : '#673C40', {seg:6});
      });
      b.pair('ear', 'head', [.866,1.77,.066], s => {
        if (grevy) {
          s.leaf([.866,1.767,.066],[.792,2.064,.223],.208,[.86,.15,.49],K,'#C3A994',{broad:.68,cup:.063});
          s.lock([.832,1.856,.113],[.799,2.021,.21],.121,[.95,.03,.39],W,'#BBB09D');
          return;
        }
        s.leaf([.866,1.767,.066], [.827,1.982,.161], .137, [.91,.05,.45], W, '#624F46', {broad:.58, cup:.046});
        s.lock([.835,1.927,.136],[.822,1.999,.166],.079,[.91,.05,.45], K);
      }, { chiral: true });
      b.part('tail', 'torso', [-0.75, 1.18, 0], s => {
        // The dock, and the hair that hangs from it: a full skirt on a horse, a tuft from halfway down on a zebra.
        s.limb(horse ? [[-0.72, 1.21, 0.04], [-0.84, 0.96, 0.03], [-0.88, 0.72, 0.05], [-0.88, 0.44, 0.015]] : [[-0.72, 1.21, 0.04], [-0.79, 1.07, 0.034], [-0.845, 0.91, 0.027], [-0.872, 0.76, 0.034], [-0.88, 0.58, 0.046], [-0.874, 0.42, 0.012]], horse ? bands(W, W, K) : bands(W, K, W, K, K), { seg: 5 });
        if (horse) for (let j=0;j<11;j++) {
          const z=.048*Math.sin(j*7.2);
          s.lock([-.811,.985,z*.56],[-.96+.092*Math.cos(j*4.3),.26+.112*Math.sin(j*5),z],.096,[.2,.05,1],j%4?'#432F25':'#63432F',K);
        }
        else if (s.fine) for (let j=0;j<10;j++) {
          const q = j*2.4, z = .03*Math.sin(q), x = .03*Math.cos(q);
          s.lock([-.862+x*.4,.8-.012*j,z*.5],[-.878+x*1.4,.4+.07*Math.sin(j*5)-.004*j,z*1.5],.062,j%2 ? [.25,.05,1] : [1,.05,.25],K,'#3D3336');
        }
      });
      const stocking = horse ? bands('#936343','#64412D','#442E27','#211B1D') : bands(K, W, K, K);
      hoofLeg(b, 'front', { x: 0.42, y: 0.94, k: 0.45, z: 0.15, top: 0.17, wide: 0.09, arm: 0.085, bone: 0.042, hoof: 0.06, cloven: false, up: W, low: stocking });
      hoofLeg(b, 'hind', { x: -0.44, y: 1.04, k: 0.52, z: 0.16, top: 0.25, wide: 0.125, arm: 0.1, bone: 0.045, hoof: 0.06, back: 0.17, foot: -0.12, cloven: false, up: W, low: stocking });
      b.muzzle = [1.35, 1.2];
    },
  };
}

/* ---- giraffe: legs a third of the height, neck another third, the back a steep roof ---- */
const CREAM = '#F0DFBE', TAWNY = '#B26C34';
function crest(s: Shape, from: V2, to: V2, n: number) {
  for(let j=0; j<n; j++) {
    const f=j/(n-1), x=from[0]+f*(to[0]-from[0]), y=from[1]+f*(to[1]-from[1]);
    const len=.142 + .016*Math.cos(21*f);
    s.lock([x,y,.015],[x-len,y+.08+.018*Math.sin(j),-.003],.141,[0,.15,1], '#573322',j%3?'#432419':'#864724');
  }
}
const giraffe: RigSpec = {
  size: 1, len: 4, young: 0.42, female: 0.88,
  plan: { walk: 'pacing', eat: 'browse', drink: 'splay', sleep: ['stand', 'sternal'], chin: 0.12, neckW: [0.62, 0.38], walkNeck: -0.12, runNeck: -0.3, browse: 0.16, neckMax: 2.4, headDown: -0.5, shy: 0.12, look: 0.7, heave: 0.03 },
  build(b) {
    b.part('torso', null, [0, 2.3, 0], s => {
      s.hull([[-1.02, 2.3, 2.08, 0.08], [-0.86, 2.56, 1.9, 0.27], [-0.3, 2.78, 1.73, 0.41], [0.48, 3.14, 1.68, 0.39], [0.74, 3.06, 1.8, 0.28], [0.93, 2.7, 2.04, 0.12]], (_, i) => (i > 3 ? '#D3A06A' : CREAM));
    });
    b.part('neck', 'torso', [0.56, 2.66, 0], s => {
      s.limb([[0.36, 2.44, 0.42, 0.24], [0.78, 3.12, 0.3, 0.17], [1.15, 3.8, 0.215, 0.135]], CREAM);
      crest(s,[.46,3.05],[1.006,3.868],16);
    });
    b.part('neck2', 'neck', [1.13, 3.78, 0], s => {
      s.limb([[1.09, 3.68, 0.21, 0.13], [1.34, 4.25, 0.165, 0.11], [1.52, 4.72, 0.135, 0.095]], CREAM);
      crest(s,[.967,3.791],[1.428,4.775],18);
    });
    b.part('head', 'neck2', [1.5, 4.72, 0], s => {
      // A rounded ramus behind the cheek, sloping bridge, and the broad
      // prehensile upper lip. The row at the chin is deliberately short.
      s.limb([[1.336,4.785,.103,.106],[1.454,4.741,.19,.167,.22],[1.602,4.714,.21,.18,.237],
        [1.758,4.648,.165,.134,.153],[1.934,4.535,.138,.118,.126],[2.022,4.474,.126,.125],
        [2.105,4.412,.109,.119,.117],[2.145,4.367,.063,.091]], (a,i) =>
        i>4 ? (a > 113 ? '#B89777' : '#80604B') : a>119 ? '#F8E2B6' : a<42 ? '#B57A44' : '#CDA377', {seg:10});
      s.stamp(blot(1.567,0,.048,8,.25,1.41,.89),'#B57640',{from:'top'});
      for (const [x,y,r] of [[1.406,4.77,.068],[1.522,4.663,.045],[1.454,4.578,.062],[1.61,4.563,.041],
        [1.729,4.616,.026],[1.811,4.56,.018],[1.835,4.696,.013],[1.552,4.857,.035]]) s.stamp(blot(x,y,r,6,.2),TAWNY);
      // Ossicones end in tufts of darker hair.
      for (const z of [-1,1]) {
        s.limb([[1.493,4.824,.074,.059],[1.46,4.976,.043,.034],[1.427,5.049,.052,.048],[1.425,5.089,.047,.043],[1.428,5.108,.029,.03]],
          bands('#9C663D','#83502C','#4B2E1E','#362118'),{seg:7,z:[.092*z,.105*z,.114*z,.114*z,.114*z]});
        for(let j=0;j<4;j++) s.lock([1.396+j*.019,5.074,.115*z],[1.374+j*.025,5.123+.009*Math.cos(j*8),.116*z],.03,[0,.2,z],'#382219');
      }
      s.stamp(stripe([[1.507,4.79],[1.61,4.83],[1.719,4.788]], [.012,.041,.004]),'#F9DFB2');
      s.stamp(stripe([[1.549,4.769],[1.626,4.797],[1.696,4.752]], [.017,.029,.008]),'#472B18');
      s.stamp(stripe([[1.978,4.409],[2.054,4.375],[2.145,4.329]], [.005,.016,.008]),'#372319');
      s.stamp(blot(2.09,4.459,.03,7,.06,1.16,.64),'#332117');
      s.gaze(1.627,4.757,.048,'#2C1C13');
    });
    b.pair('ear', 'head', [1.45,4.83,.114], s => {
      s.leaf([1.47,4.817,.118],[1.295,4.972,.449],.202,[.84,.35,.16], '#AB7442','#F3CF98',{broad:.61,cup:.061});
      s.lock([1.434,4.865,.164],[1.377,4.921,.344],.093,[.84,.35,.16],'#795139','#B77C48');
    }, {chiral:true});
    b.part('tail', 'torso', [-0.96, 2.4, 0], s => s.limb([[-0.92, 2.44, 0.05], [-1.09, 2.0, 0.028], [-1.12, 1.62, 0.03], [-1.12, 1.4, 0.065], [-1.12, 1.02, 0.015]], bands(CREAM, CREAM, '#2E211E'), { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.62, y: 2.15, k: 0.98, z: 0.19, top: 0.27, wide: 0.15, arm: 0.115, bone: 0.066, hoof: 0.115, up: CREAM, low: bands(CREAM, CREAM, CREAM, '#5B4636') });
    hoofLeg(b, 'hind', { x: -0.58, y: 2.14, k: 1.02, z: 0.2, top: 0.33, wide: 0.16, arm: 0.14, bone: 0.068, hoof: 0.11, back: 0.2, foot: -0.12, up: CREAM, low: bands(CREAM, CREAM, CREAM, '#5B4636') });
    b.muzzle = [2.18, 4.32];
  },
};

/* ---- okapi: a giraffe folded to fit under trees ---- */
const COCOA = '#50302A', PALE = '#EFE6DA';
const rump = (s: Shape) => { for (const [y, l] of [[1.24, 0.34], [1.1, 0.42], [0.96, 0.44], [0.83, 0.42], [0.71, 0.36]]) s.stamp(stripe([[-0.84, y + 0.06], [-0.84 + l, y - 0.05]], [0.06, 0.03]), PALE); };
const okapi: RigSpec = {
  size: 0.55, len: 2.25, plan: { walk: 'pacing', eat: 'browse', browse: 0.2, sleep: ['sternal'], chin: 0.35, headDown: -0.35, drink: 'splay', shy: 0.4 },
  build(b) {
    b.part('torso', null, [-0.05, 1.12, 0], s => {
      s.hull([[-0.78, 1.24, 1.06, 0.06], [-0.69, 1.4, 0.92, 0.2], [-0.42, 1.47, 0.8, 0.275], [0, 1.51, 0.72, 0.3], [0.33, 1.62, 0.75, 0.26], [0.54, 1.5, 0.84, 0.19], [0.67, 1.27, 1.0, 0.08]], shade('#5E3A30', COCOA, '#402520')); rump(s);
    });
    b.part('neck', 'torso', [0.42, 1.28, 0], s => s.limb([[0.32, 1.14, 0.26, 0.17], [0.64, 1.58, 0.2, 0.12], [0.88, 1.96, 0.13, 0.088]], COCOA));
    b.part('head', 'neck', [0.86, 1.96, 0], s => {
      s.limb([[0.77, 2.02, 0.08, 0.075], [0.91, 1.96, 0.13, 0.1], [1.1, 1.82, 0.09, 0.07], [1.28, 1.69, 0.06, 0.055], [1.35, 1.64, 0.038, 0.04]], (a, i) => (i > 2 ? '#2E2222' : a < 45 ? COCOA : '#CDBBAA'), { seg: 8 });
      if (b.v.male && !b.v.young) for (const z of [1, -1]) s.limb([[0.9, 2.07, 0.03], [0.84, 2.2, 0.015]], '#C9B79C', { seg: 4, z: 0.055 * z });
      s.gaze(0.97, 1.96, 0.026, undefined, { ...DOE, tilt: -0.35 });
    }, { tag: b.v.male && !b.v.young ? 'horns' : '' });
    b.pair('ear', 'head', [0.82, 2.05, 0.06], s => s.leaf([0.82, 2.04, 0.06], [0.7, 2.27, 0.26], 0.19, [0.8, 0, 0.5], COCOA, '#8A6555', { broad: 0.5 }), { chiral: true });
    b.part('tail', 'torso', [-0.75, 1.26, 0], s => s.limb([[-0.72, 1.28, 0.035], [-0.85, 1.0, 0.022], [-0.87, 0.82, 0.035], [-0.87, 0.66, 0.01]], bands(COCOA, COCOA, '#2A1B1A'), { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.42, y: 1.05, k: 0.54, z: 0.15, top: 0.18, wide: 0.1, arm: 0.085, bone: 0.045, hoof: 0.065, up: COCOA, low: bands(PALE, PALE, '#3A2622', '#3A2622'), mark: s => { for (const y of [0.86, 0.75, 0.64]) s.stamp(stripe([[0.25, y + 0.02], [0.6, y - 0.02]], [0.045, 0.045]), PALE); } });
    hoofLeg(b, 'hind', { x: -0.42, y: 1.14, k: 0.58, z: 0.15, top: 0.29, wide: 0.145, arm: 0.1, bone: 0.046, hoof: 0.062, back: 0.16, foot: -0.1, up: COCOA, low: bands(PALE, PALE, '#3A2622', '#3A2622'), mark: rump });
    b.muzzle = [1.38, 1.6];
  },
};

/* ---- Bactrian camel ---- */
const DUN = '#C09765', UMBER = '#7C573A';
const camel: RigSpec = {
  size: 0.78, len: 3.2, plan: { walk: 'pacing', run: 'pacing', neckW: [0.55, 0.45], neckMax: 3, sleep: ['sternal'], chin: 0.5, walkNeck: -0.05, runNeck: -0.12, headDown: -0.5, shy: 0.15, heave: 0.035 },
  build(b) {
    b.part('torso', null, [-0.1, 1.35, 0], s => {
      s.hull([[-1.04, 1.5, 1.28, 0.07], [-0.93, 1.68, 1.14, 0.24], [-0.6, 1.76, 1.06, 0.33], [-0.1, 1.79, 0.94, 0.41], [0.42, 1.8, 0.84, 0.4], [0.78, 1.68, 0.9, 0.29], [0.98, 1.4, 1.06, 0.12]], shade('#CDA675', DUN, '#A67F54'));
      for (const [x, lean] of [[-0.45, -0.04], [0.33, 0.05]]) s.limb([[x, 1.6, 0.38, 0.27], [x + lean * 0.4, 1.87, 0.31, 0.21], [x + lean, 2.08, 0.21, 0.15], [x + lean * 1.8, 2.2, 0.09, 0.07]], bands(DUN, '#9C7348', UMBER), { seg: 7, caps: 'end' });
    });
    b.part('neck', 'torso', [0.76, 1.34, 0], s => { s.limb([[0.66, 1.4, 0.23, 0.18], [1.05, 1.3, 0.2, 0.14], [1.36, 1.46, 0.165, 0.115]], DUN); s.sheet([[[0.8, 1.08, 0.05], [1.0, 0.86, 0], [1.24, 0.98, 0], [1.46, 1.34, 0.03], [1.14, 1.16, 0.08]], [[0.8, 1.08, -0.05], [1.0, 0.86, 0], [1.24, 0.98, 0], [1.46, 1.34, -0.03], [1.14, 1.16, -0.08]]], UMBER); });
    b.part('neck2', 'neck', [1.34, 1.46, 0], s => { s.limb([[1.29, 1.39, 0.165, 0.115], [1.48, 1.68, 0.14, 0.1], [1.55, 1.98, 0.115, 0.09]], DUN); s.sheet([[[1.42, 1.32, 0.02], [1.6, 1.42, 0], [1.72, 1.86, 0], [1.64, 1.94, 0.04], [1.58, 1.62, 0.06]], [[1.42, 1.32, -0.02], [1.6, 1.42, 0], [1.72, 1.86, 0], [1.64, 1.94, -0.04], [1.58, 1.62, -0.06]]], UMBER); });
    b.part('head', 'neck2', [1.54, 2.0, 0], s => {
      s.limb([[1.44, 2.03, 0.1, 0.085], [1.58, 2.06, 0.135, 0.105], [1.78, 2.0, 0.1, 0.08], [1.96, 1.91, 0.09, 0.072], [2.03, 1.87, 0.05, 0.055]], (a, i) => (i > 2 ? '#A88058' : a < 40 ? '#B0865A' : '#CDA675'), { seg: 8 });
      s.sheet([[[1.45, 2.12, 0.06], [1.52, 2.27, 0], [1.66, 2.17, 0.04]], [[1.45, 2.12, -0.06], [1.52, 2.27, 0], [1.66, 2.17, -0.04]]], UMBER); s.gaze(1.66, 2.08, 0.028, undefined, DOE);
    });
    b.pair('ear', 'head', [1.47, 2.12, 0.07], s => s.leaf([1.47, 2.11, 0.07], [1.42, 2.22, 0.12], 0.07, [0.6, 0, 0.8], DUN, UMBER), { chiral: true });
    b.part('tail', 'torso', [-1.0, 1.52, 0], s => s.limb([[-0.96, 1.56, 0.045], [-1.1, 1.2, 0.03], [-1.12, 0.98, 0.045], [-1.12, 0.82, 0.01]], bands(DUN, DUN, UMBER), { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.62, y: 1.26, k: 0.66, z: 0.18, top: 0.21, wide: 0.13, arm: 0.12, bone: 0.055, hoof: 0.11, up: bands(DUN, UMBER, UMBER), low: bands('#A67F54', DUN, DUN, '#8E6C4C') });
    hoofLeg(b, 'hind', { x: -0.62, y: 1.36, k: 0.74, z: 0.18, top: 0.28, wide: 0.15, arm: 0.11, bone: 0.055, hoof: 0.105, back: 0.18, foot: -0.12, up: DUN, low: bands('#A67F54', DUN, DUN, '#8E6C4C') });
    b.muzzle = [2.05, 1.84];
  },
};

/* ---- American bison: two thirds of the animal is shoulder ---- */
const HIDE = '#8A6242', CAPE = '#4C3428', WOOL = '#33241F';
const bison: RigSpec = {
  size: 0.8, len: 3, female: 0.86, plan: { sleep: ['sternal'], walkNeck: 0, runNeck: 0.05, headDown: -0.6, neckMax: 1, shy: 0.2, run: 'gallop', stride: 1.15 },
  build(b) {
    // Calves are born the colour of cinnamon and darken at the first molt.
    const calf = b.v.young, H = calf ? '#BC7A45' : HIDE, C = calf ? '#B26F3D' : CAPE, W = calf ? '#955A33' : WOOL, tag = calf ? 'calf' : '';
    b.part('torso', null, [-0.1, 1.1, 0], s => {
      s.hull([[-1.32, 1.12, 0.92, 0.06], [-1.2, 1.36, 0.76, 0.25], [-0.8, 1.46, 0.66, 0.34], [-0.25, 1.52, 0.6, 0.4], [0.15, 1.7, 0.58, 0.42]], shade(H, H, calf ? '#A5683A' : '#6E4C35'));
      s.hull([[-0.12, 1.58, 0.66, 0.36], [0.1, 1.74, 0.5, 0.46, 0.42], [0.52, 1.92, 0.42, 0.48, 0.4], [0.86, 1.76, 0.46, 0.4, 0.42], [1.12, 1.4, 0.66, 0.2, 0.5]], shade(calf ? '#C08250' : '#654733', C, W));
      // The cape ends in a ragged edge and hangs in tatters from the shoulder.
      if (!calf) {
        const edge = Array.from({ length: 9 }, (_, i): [number, number, number, number, number] => { const y = 1.58 - i * 0.1; return [0.02 + 0.05 * (i % 2), y, 0.46 * Math.sqrt(Math.max(0.12, 1 - ((y - 1.12) / 0.56) ** 2)) - 0.02, 0.24, 0.1]; }); fringe(s, edge, 0.17, [CAPE, '#54392B'], CAPE);
        fringe(s, Array.from({ length: 10 }, (_, i): [number, number, number, number, number] => [0.12 + i * 0.085, 0.72 - 0.05 * Math.sin(i * 0.35), 0.36 - 0.006 * i, 0.05, 0.26 + 0.05 * (i % 2)]), 0.15, [WOOL, '#3E2C25'], WOOL);
      }
    }, { tag });
    b.part('neck', 'torso', [0.9, 1.2, 0], s => s.limb([[0.78, 1.26, 0.36, 0.32], [1.18, 1.18, 0.33, 0.27]], C, { seg: 7 }), { tag });
    b.part('head', 'neck', [1.12, 1.24, 0], s => {
      s.limb([[1.03, 1.48, 0.17, 0.2], [1.2, 1.3, 0.27, 0.24], [1.42, 1.02, 0.18, 0.16], [1.56, 0.82, 0.12, 0.115], [1.61, 0.75, 0.075, 0.08]], (a, i) => (i > 2 ? (calf ? '#4A3026' : '#241A19') : i < 1 ? (calf ? '#A5683A' : '#5A3E2E') : a < 60 ? C : W), { seg: 8 });
      s.limb([[1.26, 1.0, 0.16, 0.12], [1.2, 0.72, 0.09, 0.07], [1.17, calf ? 0.66 : 0.5, 0.01, 0.01]], W, { seg: 5, caps: 'none' });     // beard
      if (!calf) for (const z of [0.05, -0.05, 0.11, -0.11]) s.lock([1.3, 0.92, z], [1.2, 0.46 + Math.abs(z), z * 1.1], 0.17, [0.3, 0, z * 14], WOOL);
      s.limb([[1.06, 1.56, 0.15, 0.17], [1.24, 1.56, 0.12, 0.13], [1.36, 1.42, 0.04, 0.05]], W, { seg: 6 });               // topknot
      const k = b.v.young ? 0.3 : b.v.male ? 1 : 0.8;
      for (const z of [1, -1]) s.tube([[1.1, 1.46, 0.17 * z], [1.1, 1.46 + 0.02 * k, (0.2 + 0.15 * k) * z], [1.12, 1.46 + 0.14 * k, (0.2 + 0.2 * k) * z], [1.15, 1.46 + 0.28 * k, (0.2 + 0.15 * k) * z]], [0.055, 0.048, 0.034, 0.006], '#1F1A1B', 5);
      s.gaze(1.33, 1.2, 0.03, undefined, { ...DOE, tilt: -0.5 });
    }, { tag: b.v.young ? 'calf' : b.v.male ? 'bull' : '' });
    b.pair('ear', 'head', [1.07, 1.36, 0.2], s => s.leaf([1.07, 1.36, 0.2], [0.98, 1.32, 0.36], 0.1, [0.6, 0, 0.6], C, W), { chiral: true, tag });
    b.part('tail', 'torso', [-1.28, 1.26, 0], s => s.limb([[-1.25, 1.28, 0.035], [-1.37, 0.98, 0.022], [-1.39, 0.76, 0.04], [-1.39, 0.56, 0.01]], bands(H, H, W), { seg: 5 }), { tag });
    hoofLeg(b, 'front', { x: 0.62, y: 0.92, k: 0.42, z: 0.2, top: 0.24, wide: 0.16, arm: 0.17, bone: 0.062, hoof: 0.09, up: calf ? bands(C, H, H) : bands(CAPE, WOOL, WOOL), low: calf ? bands('#B0723F', '#B0723F', '#7A4B2C', '#2E2322') : bands('#5A3E2E', '#5A3E2E', '#3B2A24', '#1F1A1B'), tag });
    hoofLeg(b, 'hind', { x: -0.82, y: 1.04, k: 0.5, z: 0.2, top: 0.33, wide: 0.17, arm: 0.125, bone: 0.058, hoof: 0.085, back: 0.17, foot: -0.08, up: H, low: calf ? bands('#B0723F', '#B0723F', '#7A4B2C', '#2E2322') : bands('#6E4C35', '#5A3E2E', '#3B2A24', '#1F1A1B'), tag });
    b.muzzle = [1.64, 0.7];
  },
};

/* ---- moose ---- */
const PEAT = '#4D372B', GAITER = '#B3A28E';
const moose: RigSpec = {
  size: 0.72, len: 2.9, female: 0.9, plan: { eat: 'browse', browse: 0.12, sleep: ['sternal'], walkNeck: -0.03, runNeck: 0.08, run: 'trot', headDown: -0.6, neckMax: 1.5, drink: 'splay', shy: 0.2, wade: true },
  build(b) {
    const bull = b.v.male && !b.v.young;
    b.part('torso', null, [-0.05, 1.42, 0], s => s.hull([[-1.12, 1.56, 1.34, 0.06], [-1.0, 1.73, 1.14, 0.25], [-0.6, 1.78, 1.02, 0.34], [-0.1, 1.84, 0.95, 0.37], [0.32, 2.04, 0.92, 0.34, 0.45], [0.62, 1.98, 0.98, 0.27], [0.88, 1.62, 1.14, 0.12]], shade('#6A4C39', PEAT, '#3C2B23')));
    b.part('neck', 'torso', [0.62, 1.6, 0], s => s.limb([[0.5, 1.52, 0.29, 0.19], [1.05, 1.76, 0.21, 0.14]], PEAT, { seg: 7 }));
    b.part('head', 'neck', [1.0, 1.8, 0], s => {
      s.limb([[0.9, 1.88, 0.1, 0.1], [1.05, 1.83, 0.165, 0.125], [1.27, 1.68, 0.13, 0.09], [1.43, 1.55, 0.155, 0.1, 0.13], [1.57, 1.41, 0.15, 0.105, 0.11], [1.63, 1.31, 0.07, 0.075]], (_, i) => (i > 2 ? '#7A6050' : PEAT), { seg: 8 });
      s.sheet([[[1.06, 1.7, 0.03], [1.08, 1.32, 0], [1.2, 1.58, 0.02]], [[1.06, 1.7, -0.03], [1.08, 1.32, 0], [1.2, 1.58, -0.02]]], '#3C2B23');  // bell
      if (bull) for (const z of [1, -1]) {
        s.tube([[1.0, 1.95, 0.09 * z], [1.0, 2.0, 0.34 * z]], [0.045, 0.04], '#C7AC82', 5);
        // The palm lies back and out like an open hand: u runs outward and up, v forward to back.
        s.plate([[0, 0.12], [0.16, 0.42], [0.18, 0.14], [0.38, 0.4], [0.36, 0.1], [0.62, 0.3], [0.54, 0.02], [0.8, 0.08], [0.6, -0.14], [0.78, -0.3], [0.46, -0.34], [0.2, -0.3], [0, -0.1]], [1.0, 1.99, 0.32 * z], [-0.15, 0.5, 0.85 * z], [0.81, -0.42, 0.39 * z], '#D8C096', { back: '#C2A578', thick: 0.055 });
      }
      s.gaze(1.14, 1.86, 0.026, undefined, { ...DOE, tilt: -0.4 });
    }, { tag: bull ? 'antlers' : '' });
    b.pair('ear', 'head', [0.93, 1.94, 0.08], s => s.leaf([0.93, 1.93, 0.08], [0.78, 2.08, 0.2], 0.13, [0.6, -0.2, 0.8], PEAT, '#8A7460'), { chiral: true });
    b.part('tail', 'torso', [-1.1, 1.52, 0], s => s.limb([[-1.06, 1.58, 0.05], [-1.17, 1.42, 0.02]], PEAT, { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.5, y: 1.35, k: 0.78, z: 0.17, top: 0.22, wide: 0.12, arm: 0.105, bone: 0.052, hoof: 0.085, up: bands(PEAT, PEAT, PEAT), low: bands(GAITER, GAITER, GAITER, '#2E2522') });
    hoofLeg(b, 'hind', { x: -0.68, y: 1.45, k: 0.8, z: 0.18, top: 0.32, wide: 0.17, arm: 0.13, bone: 0.054, hoof: 0.085, back: 0.2, foot: -0.1, up: bands(PEAT, PEAT, PEAT), low: bands(GAITER, GAITER, GAITER, '#2E2522') });
    b.muzzle = [1.62, 1.25];
  },
};

/* ---- pronghorn ---- */
const FAWN = '#C68F58', MILK = '#F6EFE2', SOOT = '#2C2424';
const pronghorn: RigSpec = {
  size: 0.34, len: 1.46, plan: { sleep: ['sternal'], chin: 0.35, walkNeck: -0.05, runNeck: -0.35, headDown: -0.35, tail: 'still', stride: 1.15, shy: 0.45 },
  build(b) {
    b.part('torso', null, [-0.05, 0.7, 0], s => {
      s.hull([[-0.5, 0.78, 0.67, 0.05], [-0.43, 0.88, 0.6, 0.14], [-0.22, 0.93, 0.545, 0.18], [0.04, 0.91, 0.49, 0.195], [0.26, 0.93, 0.47, 0.17], [0.41, 0.85, 0.53, 0.12], [0.48, 0.73, 0.61, 0.05]], (a, i) => (i < 1 || a > 140 || (a > 105 && i > 1 && i < 5) ? MILK : FAWN));
    });
    b.part('neck', 'torso', [0.33, 0.76, 0], s => { s.limb([[0.26, 0.69, 0.14, 0.1], [0.44, 0.95, 0.108, 0.072], [0.56, 1.15, 0.08, 0.058]], a => (a < 45 ? '#A8733F' : FAWN)); for (const [x, y] of [[0.47, 0.74], [0.56, 0.9]] as V2[]) s.stamp(stripe([[x - 0.14, y + 0.03], [x + 0.08, y + 0.02]], [0.035, 0.08]), MILK); });
    b.part('head', 'neck', [0.55, 1.15, 0], s => {
      s.limb([[0.5, 1.18, 0.05, 0.048], [0.58, 1.15, 0.082, 0.062], [0.7, 1.06, 0.058, 0.044], [0.81, 0.97, 0.038, 0.034], [0.85, 0.94, 0.024, 0.026]], (a, i) => (a < 50 || i > 2 ? SOOT : a > 110 ? MILK : FAWN), { seg: 8 });
      const k = b.v.young ? 0.12 : b.v.male ? 0.84 : 0.35;
      for (const z of [1, -1]) { s.tube([[0.57, 1.21, 0.036 * z], [0.6, 1.21 + 0.17 * k, 0.055 * z], [0.57, 1.21 + 0.3 * k, 0.062 * z], [0.52, 1.21 + 0.33 * k, 0.04 * z]], [0.03, 0.025, 0.013, 0.003], SOOT, 4); if (k > 0.4) s.tube([[0.59, 1.21 + 0.14 * k, 0.052 * z], [0.67, 1.21 + 0.2 * k, 0.06 * z]], [0.018, 0.003], SOOT, 4); }
      s.gaze(0.625, 1.155, 0.019, undefined, { ...DOE, tilt: -0.35 });
    }, { tag: b.v.young ? 'fawn' : b.v.male ? 'buck' : '' });
    b.pair('ear', 'head', [0.52, 1.21, 0.045], s => s.leaf([0.52, 1.21, 0.045], [0.46, 1.33, 0.1], 0.062, [0.7, 0, 0.7], FAWN, MILK), { chiral: true });
    b.part('tail', 'torso', [-0.48, 0.79, 0], s => s.limb([[-0.46, 0.81, 0.035], [-0.55, 0.69, 0.012]], MILK, { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.28, y: 0.67, k: 0.36, z: 0.095, top: 0.125, wide: 0.07, arm: 0.045, bone: 0.021, hoof: 0.035, up: FAWN, low: bands(FAWN, FAWN, FAWN, SOOT) });
    hoofLeg(b, 'hind', { x: -0.25, y: 0.74, k: 0.41, z: 0.095, top: 0.16, wide: 0.085, arm: 0.052, bone: 0.022, hoof: 0.034, back: 0.12, foot: -0.08, up: FAWN, low: bands(FAWN, FAWN, FAWN, SOOT) });
    b.muzzle = [0.87, 0.915];
  },
};

/* ---- warthog ---- */
const MUDDY = '#8C7466', BRISTLE = '#4A332A';
const warthog: RigSpec = {
  size: 0.33, len: 1.5, young: 0.4, female: 0.9, plan: { tail: 'still', tailRun: 2.6, tailRest: 0.2, sleep: ['side', 'sternal'], walkNeck: 0, runNeck: 0.1, headDown: 0.15, stoop: [0.55, 0], shy: 0.4 },
  build(b) {
    b.part('torso', null, [-0.05, 0.5, 0], s => {
      s.hull([[-0.6, 0.55, 0.42, 0.04], [-0.53, 0.66, 0.33, 0.145], [-0.3, 0.71, 0.26, 0.19], [0, 0.72, 0.24, 0.205], [0.22, 0.75, 0.25, 0.19], [0.38, 0.66, 0.31, 0.14], [0.47, 0.55, 0.4, 0.06]], shade('#9A8272', MUDDY, '#74604F'));
      // The mane: stiff at the root, then falling back and down in long loose strands.
      s.sheet([[[0.42, 0.7, 0], [0.4, 0.8, 0], [0.26, 0.84, 0], [0.28, 0.81, 0], [0.1, 0.83, 0], [0.13, 0.8, 0], [-0.08, 0.8, 0], [-0.04, 0.77, 0], [-0.26, 0.77, 0], [-0.2, 0.74, 0], [-0.44, 0.72, 0], [-0.3, 0.68, 0], [0, 0.7, 0]]], BRISTLE);
      for (let i = 0; i < 9; i++) { const x = 0.42 - i * 0.085, l = 0.16 + 0.05 * (i % 2) - i * 0.008; for (const z of [1, -1]) s.lock([x, 0.77 - Math.abs(i - 2) * 0.004, 0.015 * z], [x - 0.13, 0.77 - l, 0.2 * z], 0.115, [-0.15, 0.75, z], i % 2 ? BRISTLE : '#5E4336', '#7A5B49'); }
    });
    b.part('neck', 'torso', [0.34, 0.54, 0], s => { s.limb([[0.28, 0.53, 0.15, 0.13], [0.52, 0.57, 0.14, 0.12]], MUDDY); s.sheet([[[0.26, 0.76, 0], [0.4, 0.84, 0], [0.54, 0.74, 0.02], [0.44, 0.62, 0.13], [0.3, 0.66, 0.14]], [[0.26, 0.76, 0], [0.4, 0.84, 0], [0.54, 0.74, -0.02], [0.44, 0.62, -0.13], [0.3, 0.66, -0.14]]], BRISTLE); });
    b.part('head', 'neck', [0.48, 0.58, 0], s => {
      s.limb([[0.4, 0.67, 0.1, 0.1], [0.53, 0.61, 0.155, 0.15], [0.7, 0.46, 0.1, 0.095], [0.85, 0.34, 0.066, 0.068], [0.93, 0.28, 0.07, 0.084]], shade('#9A8272', '#836C5E', '#74604F'), { seg: 8 });
      for (const z of [1, -1]) {
        s.stud([0.6, 0.555, 0.135 * z], [0, 0.15, z], 0.042, 0.075, '#5E4A40').stud([0.75, 0.425, 0.075 * z], [0.1, 0.3, z], 0.03, 0.05, '#5E4A40');      // warts, and pale whiskers along the jaw
        s.sheet([[[0.48, 0.5, 0.125 * z], [0.5, 0.36, 0.17 * z], [0.56, 0.42, 0.165 * z], [0.6, 0.33, 0.15 * z], [0.66, 0.4, 0.115 * z]]], '#EADFC8');
        const k = b.v.young ? 0.25 : b.v.male ? 1 : 0.65;
        s.tube([[0.8, 0.35, 0.06 * z], [0.83, 0.35 + 0.02 * k, (0.08 + 0.08 * k) * z], [0.82, 0.35 + 0.11 * k, (0.08 + 0.11 * k) * z], [0.77, 0.35 + 0.18 * k, (0.08 + 0.07 * k) * z]], [0.036, 0.032, 0.023, 0.004], '#F1E7D2', 5);
      }
      s.gaze(0.58, 0.67, 0.018, undefined, DOE);
    }, { tag: b.v.young ? 'piglet' : b.v.male ? 'boar' : '' });
    b.pair('ear', 'head', [0.47, 0.69, 0.08], s => s.leaf([0.47, 0.68, 0.08], [0.42, 0.82, 0.14], 0.08, [0.7, 0, 0.7], MUDDY, BRISTLE), { chiral: true });
    b.part('tail', 'torso', [-0.57, 0.6, 0], s => s.limb([[-0.55, 0.61, 0.02], [-0.65, 0.45, 0.012], [-0.67, 0.32, 0.024], [-0.67, 0.24, 0.004]], bands(MUDDY, MUDDY, BRISTLE), { seg: 4 }));
    hoofLeg(b, 'front', { x: 0.26, y: 0.44, k: 0.21, z: 0.1, top: 0.11, wide: 0.07, arm: 0.052, bone: 0.028, hoof: 0.036, up: MUDDY, low: bands(MUDDY, MUDDY, '#5E4C41', '#33292A') });
    hoofLeg(b, 'hind', { x: -0.35, y: 0.51, k: 0.25, z: 0.1, top: 0.15, wide: 0.095, arm: 0.06, bone: 0.028, hoof: 0.036, back: 0.09, foot: -0.03, up: MUDDY, low: bands(MUDDY, MUDDY, '#5E4C41', '#33292A') });
    b.muzzle = [0.96, 0.24];
  },
};

/* ---- white rhinoceros ---- */
function rhinoceros(species: 'indian' | 'black' | 'white'): RigSpec {
  const indian = species === 'indian', black = species === 'black';
  const [SLATE, SLATE_D, SLATE_L] = indian ? ['#847573', '#564F51', '#A49187'] : black ? ['#756B64','#493F3C','#96867A'] : ['#96908A', '#7B7570', '#A9A39B'];
  return {
    size: indian ? 1.03 : black ? 1.04 : 0.95, len: 3.75, plan: { skin: 'hide', sleep: ['sternal', 'side'], walkNeck: black ? .17 : -0.05, eat: black ? 'browse' : 'graze', runNeck: 0.12, headDown: -0.05, stride: 1.2, shy: 0.15, run: 'gallop', tail: 'still', tailRun: 1.2 },
    build(b) {
      b.part('torso', null, [-0.15, 1.1, 0], s => {
        s.hull([[-1.55, 1.2, 0.92, 0.12], [-1.42, 1.52, 0.7, 0.38], [-1.0, 1.7, 0.54, 0.54], [-0.4, 1.6, 0.45, 0.62], [0.2, 1.62, 0.44, 0.6], [0.62, black ? 1.716 : 1.8, 0.48, 0.52], [0.98, black ? 1.59 : 1.7, 0.58, 0.4], [1.2, 1.38, 0.76, 0.2]], shade(SLATE_L, SLATE, SLATE_D, 40, 115));
        if (indian) {
          // Armoured folds around the shoulder and hip and the tall saddle.
          s.hull([[-0.798, 1.61, 0.749, 0.567], [-0.607, 1.68, 0.561, 0.65], [0.035, 1.699, 0.469, 0.645], [0.342, 1.728, 0.559, 0.615], [0.436, 1.765, 0.683, 0.573]], shade(SLATE_L, SLATE, SLATE_D));
          for (const z of [-1, 1]) {
            s.tube([[0.529, 1.78, 0.045 * z], [0.438, 1.579, 0.44 * z], [0.37, 1.19, 0.59 * z], [0.41, 0.867, 0.559 * z], [0.68, 0.57, 0.389 * z]], [0.047, 0.061, 0.052, 0.054, 0.024], SLATE_L, 6);
            s.tube([[-0.649, 1.672, 0.01 * z], [-0.724, 1.45, 0.444 * z], [-0.734, 1.14, 0.584 * z], [-0.651, 0.737, 0.505 * z]], [0.043, 0.044, 0.041, 0.034], SLATE_D, 6);
          }
          for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) s.stamp(blot(-1.31 + 0.103 * i, 1.335 - 0.176 * j + 0.052 * Math.cos(i), 0.035, 5, 0.12), SLATE_L);
        }
        if (indian) return;  // Already has raised shoulder and hip ridges.
        // Creases flatten out over the hip and curl as they meet the shoulder.
        for (let j=0; j<3; j++) {
          const d=j*.048, crease = j===0 ? (black ? '#605552' : '#7E7470') : SLATE;
          s.stamp(stripe([[-.788-d,1.377],[-.681-d,1.157],[-.752-d,.859],[-.686-d,.571]],[.001,.014,.026,.001]), crease);
          s.stamp(stripe([[.571+d,1.466],[.396+d,1.219],[.341+d,.955],[.412+d,.73],[.685+d,.475]],[.001,.012,.022,.019,.001]),crease);
          s.stamp(stripe([[.575+d,1.443],[.414+d,1.194],[.372+d,.95],[.435+d,.736]],[0,.012,.02,.001]), SLATE_L);
        }
      });
      b.part('neck', 'torso', [0.86, 1.18, 0], s => s.limb([[0.82, 1.2, 0.4, 0.36], [1.16, 1.28, 0.42, 0.3], [1.42, 1.18, 0.32, 0.24]], shade(SLATE_L, SLATE, SLATE_D), { seg: 7 }));
      b.part('head', 'neck', [1.32, 1.22, 0], s => {
        s.limb([[1.2, 1.36, 0.2, 0.19], [1.44, 1.18, 0.322, 0.244], [1.69, .969, .273,.196], [1.823, 0.88, 0.228, 0.18], [2.05, 0.68, 0.18, 0.17], [2.19, 0.55, black ? .126 : .15, black ? .11 : .17]], (a, i) => (i > 3 ? SLATE_D : a < 40 ? SLATE_L : SLATE), { seg: 10 });
        const k = (b.v.young ? 0.18 : b.v.male ? 1 : 0.92) * (indian ? 0.557 : 1);
        if (black) {
          // Pointed upper lip and elongated ears of a browsing rhino.
          s.limb([[2.081,.71,.085,.13],[2.23,.627,.077,.08],[2.294,.621,.042,.046],[2.332,.665,.019,.023]],SLATE_L,{seg:7});
          s.stamp(stripe([[1.887,.703],[2.042,.551],[2.194,.568]],[.004,.021,.013]),'#3C3130');
        }
        if (indian) s.limb([[2.131, 0.701, 0.085, 0.15], [2.294, 0.602, 0.084, 0.075], [2.334, 0.622, 0.022, 0.03]], SLATE_D, { seg: 6 });
        s.limb([[2.04, 0.8, 0.13, 0.1], [2.13 + 0.05 * k, 0.8 + 0.24 * k, 0.075, 0.06], [2.17 + 0.05 * k, 0.8 + 0.45 * k, 0.042, 0.036], [2.13 + 0.05 * k, 0.8 + (black ? .776 : .68) * k, 0.004, 0.004]], bands('#69594A','#846B4E','#534639'), { seg: 9, caps: 'none' });
        if (!indian) s.limb([[1.76, 1.02, 0.1, 0.08], [1.84, 1.02 + 0.2 * k, 0.045, 0.038], [1.86, 1.02 + (black ? .431 : .32) * k, 0.004, 0.004]], '#574F46', { seg: 8, caps: 'none' });
        s.stamp(blot(2.138,.679,.038,9,.02,1.16,.57),'#2E2523');
        s.stamp(stripe([[1.55,1.11],[1.672,1.076],[1.802,1.012]],[.003,.034,.004]),SLATE_D);
        for (let j=0; j<(indian ? 1 : 3); j++) {
          const x=1.31+.076*j;
          s.stamp(stripe([[x,1.32],[x-.032,1.227],[x+.012,1.043]],[.003,.013,.003]),SLATE_D);
        }
        s.gaze(1.705, 1.028, 0.034);
      }, { tag: b.v.young ? 'calf' : b.v.male ? 'bull' : '' });
      b.pair('ear', 'head', [1.26, 1.52, 0.13], s => s.leaf([1.26, 1.5, 0.13], [1.18, black ? 1.859 : 1.77, black ? .253 : .19], black ? .193 : .15, [0.8, 0, 0.5], SLATE, SLATE_D, { broad: 0.55, foot: 0.7 }), { chiral: true });
      b.part('tail', 'torso', [-1.5, 1.3, 0], s => s.limb([[-1.47, 1.34, 0.045], [-1.6, 1.0, 0.03], [-1.62, 0.8, 0.04], [-1.62, 0.66, 0.01]], bands(SLATE, SLATE, '#3F3A39'), { seg: 5 }));
      hoofLeg(b, 'front', { x: 0.7, y: 0.98, k: 0.46, z: 0.27, top: 0.32, wide: 0.2, arm: 0.2, bone: 0.125, hoof: 0.175, up: SLATE, low: bands(SLATE, SLATE_D, SLATE_D, '#5C5450'), nails: '#97887C', seg: 7 });
      hoofLeg(b, 'hind', { x: -0.98, y: 1.1, k: 0.52, z: 0.28, top: 0.44, wide: 0.27, arm: 0.21, bone: 0.125, hoof: 0.17, back: 0.14, foot: -0.05, up: SLATE, low: bands(SLATE, SLATE_D, SLATE_D, '#5C5450'), nails: '#97887C', seg: 7 });
      b.muzzle = [indian || black ? 2.32 : 2.2, 0.42];
    },
  };
}

/* ---- hippopotamus: a barrel that ends in a bigger barrel ---- */
const PLUMY = '#83696C', BLUSH = '#C49488';
const hippo: RigSpec = {
  size: 0.9, len: 3.55, plan: { skin: 'hide', gape: 0.95, sleep: ['sternal', 'side'], walkNeck: 0, runNeck: 0.05, headDown: -0.25, stride: 1.35, run: 'trot', waterline: 0.84, swimPitch: 0.03, shy: 0.3, tail: 'still' },
  build(b) {
    b.part('torso', null, [-0.15, 0.88, 0], s => {
      s.hull([[-1.46, 1.06, 0.78, 0.1], [-1.39, 1.24, 0.6, 0.32], [-1.2, 1.38, 0.45, 0.5], [-0.8, 1.46, 0.32, 0.63], [-0.2, 1.44, 0.26, 0.7], [0.4, 1.42, 0.28, 0.65], [0.78, 1.4, 0.38, 0.52], [1.02, 1.2, 0.56, 0.3]], shade('#75595E', PLUMY, BLUSH, 40, 120), { seg: 10 });
      s.stamp([[-1.5, 0.98], [-1.24, 0.92], [-1.06, 0.6], [-1.2, 0.4], [-1.5, 0.5]], '#9C7274', { min: 0.02 });        // bare pink where the hams meet
    });
    b.part('neck', 'torso', [0.7, 0.92, 0], s => s.limb([[0.62, 0.92, 0.38, 0.42], [1.18, 1.0, 0.36, 0.33]], shade('#75595E', PLUMY, BLUSH, 40, 120), { seg: 7 }));
    b.part('head', 'neck', [1.08, 1.04, 0], s => {
      // Skull slim behind the eyes, muzzle as wide as the chest.
      s.limb([[0.98, 1.16, 0.2, 0.26], [1.24, 1.13, 0.22, 0.27], [1.55, 1.02, 0.17, 0.19], [1.84, 0.94, 0.21, 0.3, 0.14], [2.06, 0.86, 0.19, 0.31, 0.12], [2.16, 0.82, 0.1, 0.22, 0.08]], (a, i) => (a > 110 ? BLUSH : i > 3 && a > 60 ? '#A98079' : PLUMY), { seg: 8 });
      for (const z of [1, -1]) { s.limb([[1.33, 1.3, 0.07, 0.05], [1.36, 1.4, 0.04, 0.03]], BLUSH, { seg: 5, z: 0.165 * z }); s.limb([[1.98, 1.04, 0.06, 0.05], [2.0, 1.11, 0.035, 0.03]], '#6A5155', { seg: 5, z: 0.15 * z }); }
      s.gaze(1.39, 1.35, 0.025);
    });
    b.part('jaw', 'head', [1.3, 0.9, 0], s => {
      s.limb([[1.2, 0.88, 0.1, 0.22, 0.14], [1.55, 0.8, 0.08, 0.17, 0.12], [1.86, 0.74, 0.08, 0.27, 0.12], [2.08, 0.7, 0.07, 0.26, 0.09]], (a, i) => (a > 60 ? BLUSH : i > 0 ? '#D98F8A' : PLUMY), { seg: 7 });
      for (const z of [1, -1]) s.limb([[2.0, 0.74, 0.035], [2.03, 0.88, 0.012]], '#F1E7D2', { seg: 4, z: 0.19 * z });
    });
    b.pair('ear', 'head', [1.06, 1.36, 0.17], s => s.leaf([1.06, 1.34, 0.17], [1.02, 1.48, 0.24], 0.1, [0.7, 0, 0.6], PLUMY, BLUSH, { broad: 0.6 }), { chiral: true });
    b.part('tail', 'torso', [-1.36, 1.1, 0], s => s.limb([[-1.38, 1.2, 0.075, 0.09], [-1.52, 1.02, 0.06, 0.08], [-1.56, 0.82, 0.03, 0.07]], '#5E484C', { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.6, y: 0.68, k: 0.32, z: 0.33, top: 0.26, wide: 0.19, arm: 0.17, bone: 0.12, hoof: 0.17, up: PLUMY, low: bands(PLUMY, PLUMY, BLUSH, '#5E484C'), seg: 7 });
    hoofLeg(b, 'hind', { x: -0.9, y: 0.8, k: 0.35, z: 0.38, top: 0.42, wide: 0.29, arm: 0.21, bone: 0.12, hoof: 0.165, back: 0.1, foot: -0.03, up: PLUMY, low: bands(PLUMY, PLUMY, BLUSH, '#5E484C'), seg: 7 });
    b.muzzle = [2.12, 0.6];
  },
};

/* ---- African savanna elephant ---- */
const EAR: V2[] = [[0.02, 0.42], [-0.4, 0.62], [-0.92, 0.5], [-1.26, 0.06], [-1.2, -0.52], [-0.86, -1.02], [-0.5, -1.28], [-0.24, -0.86], [0, -0.42]];
function elephantRig(asian: boolean): RigSpec {
  const [DUST, DUST_D, DUST_L] = asian ? ['#807877', '#675F60', '#938A82'] : ['#9B948D', '#7F7872', '#AFA89F'];
  const ear: V2[] = asian ? [[0.04, 0.266], [-0.252, 0.403], [-0.583, 0.33], [-0.795, 0.132], [-0.751, -0.384], [-0.437, -0.683], [-0.21, -0.642], [-0.064, -0.441]] : EAR;
  return {
    size: asian ? 1.38 : 1.45, len: asian ? 5.43 : 5.8, young: 0.34, female: 0.84,
    plan: { skin: 'hide', run: 'amble', eat: 'trunk', drink: 'trunk', sleep: ['stand'], sit: 'sternal', walkNeck: 0, runNeck: 0, look: 0.45, tail: 'swish', shy: 0.1, heave: 0.035, stride: 0.95, lift: 0.8,
      pose: (j, c) => { j.grow[j.rig.trunk[0]] = 0.68 + 0.32 * c.grown; for (const e of j.rig.ears) { const s = j.rig.parts[e].side, f = 0.5 + 0.5 * Math.sin(c.t * 1.5 + c.seed * 9); j.rz[e] = 0; j.rx[e] = 0; j.ry[e] = s * ((0.14 + 0.34 * f * (1 - c.p.still)) + (c.act === 'run' || c.act === 'court' || c.act === 'roar' ? 0.6 : 0)) * (1 - 0.8 * c.p.ears); } } },
    build(b) {
      const calf = b.v.young, tusk = calf ? 0 : asian ? (b.v.male ? 0.78 : 0) : b.v.male ? 1 : 0.62;
      b.part('torso', null, [-0.1, 2.1, 0], s => s.hull([[-1.85, 2.3, 1.75, 0.16], [-1.68, 2.74, 1.42, 0.62], [-1.15, 3.0, 1.18, 0.88], [-0.4, asian ? 3.246 : 2.92, 1.06, 1.0], [0.35, asian ? 3.282 : 2.98, 1.08, 0.96], [0.9, 3.22, 1.2, 0.8], [1.3, 3.1, 1.45, 0.55], [1.5, 2.9, 1.7, 0.36]], shade(DUST_L, DUST, DUST_D, 40, 115), { square: 0.92 }));
      b.part('head', 'torso', [1.15, 2.7, 0], s => {
        s.hull([[0.95, 3.05, 2.0, 0.42], [1.25, 3.36, 1.86, 0.56], [1.66, 3.38, 1.72, 0.54], [1.98, 3.06, 1.62, 0.42], [2.14, 2.66, 1.72, 0.31]], shade(DUST_L, DUST, DUST_D, 40, 130));
        if (asian) {
          for (const z of [1, -1]) s.limb([[1.12, 3.051, 0.134, 0.123], [1.401, 3.23, 0.319, 0.276], [1.663, 3.27, 0.315, 0.231], [1.94, 3.038, 0.183, 0.149]], DUST_L, { seg: 7, z: z * 0.249 });
          for (let i = 0; i < 13; i++) s.stamp(blot(1.73 + 0.309 * Math.sin(i * 7), 2.323 + 0.137 * Math.cos(i * 2), 0.046, 5, 0.25), '#CC9587');
        }
        s.limb([[1.5, 1.86, 0.26, 0.2], [1.86, 1.72, 0.14, 0.11], [2.02, 1.64, 0.06, 0.06]], DUST_D, { seg: 5 });    // lower lip
        if (tusk) for (const z of [1, -1]) s.tube([[1.86, 2.0, 0.24 * z], [2.05 + 0.15 * tusk, 1.95 - 0.28 * tusk, 0.3 * z], [2.12 + 0.42 * tusk, 1.95 - 0.36 * tusk, 0.3 * z], [2.14 + 0.72 * tusk, 1.95 - 0.2 * tusk, 0.22 * z]], [0.085, 0.075, 0.055, 0.008], '#F3EAD6', 6);
        // Creases around the orbit and the fleshy sheath of each tusk.
        if (s.fine) {
          s.stamp(stripe([[1.599,2.65],[1.757,2.774],[1.879,2.766],[1.977,2.667]], [.002,.051,.043,.006]),DUST_L);
          s.stamp(stripe([[1.66,2.609],[1.817,2.677],[1.909,2.668],[1.967,2.622]], [.002,.027,.019,.002]),'#615852');
          s.stamp(stripe([[1.718,2.598],[1.821,2.531],[1.965,2.514]], [.003,.016,.003]),DUST_D);
          for(let i=0;i<4;i++) {
            const y=2.857+i*.082, x=2.103-.06*i;
            s.stamp(stripe([[x-.216,y+.05],[x-.12,y],[x+.02,y-.034]], [.002,.014,.008]),DUST_D);
          }
          if(tusk) for (const side of [-1,1]) s.limb([[1.64,2.163,.202,.127],[1.883,2.037,.178,.145],[2.07,1.875,.126,.113]],
            shade(DUST_L,DUST,DUST_D,35,108),{seg:6,z:[.241*side,.29*side,.32*side]});
        }
        s.gaze(1.853,2.616,.051,'#443123').gaze(1.863,2.618,.033);
      }, { tag: calf ? 'calf' : b.v.male ? 'bull' : 'cow' });
      b.pair('ear', 'head', [1.3, 2.72, 0.5], s => {
        s.plate(ear, [1.3,2.72,.54], [.77,0,-.64], [0,1,.05], asian ? '#AD827A' : '#938782', { back: '#827A73', bow:.16, thick:.03, round:true });
        if(!s.fine) return;
        const m = Math.max(...ear.map(p => Math.hypot(...p)));
        // A rolled top edge and folds spreading from the root of the ear.
        const tip = (u: number,v: number,h: number): V3 => {
          const t = .16*(u*u+v*v)/m+h;
          return [1.3+.77*u+.64*t,2.72+v-.0385*t,.54-.64*u+.05*v+.77*t];
        };
        for (let i=1;i<ear.length-1;i++) {
          const [u,v] = ear[i];
          const point = (x:number,w:number) => tip(u*x+v*w,v*x-u*w,.029);
          s.sheet([[point(.11,0),point(.62,.009),point(.945,0),point(.58,-.007)]],asian?'#926B65':'#796E6A');
        }
        s.tube(ear.slice(0,4).map(([u,v])=>tip(u,v,.011)),[.022,.061,.047,.005],DUST_L,4);
      }, { chiral: true });
      b.part('trunk', 'head', [2.0, 2.3, 0], s => s.limb([[1.9, 2.55, 0.34, 0.28], [2.12, 2.1, 0.27, 0.23], [2.24, 1.66, 0.2, 0.17]], asian ? bands(DUST, '#B4887B') : DUST, { seg: 7 }));
      b.part('trunk2', 'trunk', [2.23, 1.7, 0], s => s.limb([[2.22, 1.76, 0.2, 0.17], [2.3, 1.36, 0.16, 0.14], [2.32, 1.02, 0.13, 0.115]], bands(DUST, DUST_D), { seg: 7 }));
      b.part('trunk3', 'trunk2', [2.32, 1.05, 0], s => s.limb([[2.32, 1.1, 0.13, 0.115], [2.35, 0.74, 0.1, 0.09], [2.48, 0.46, 0.09, 0.075], [2.573,.406,.084,.074],[2.624,.435,.064,.068]], bands(DUST, DUST_D, DUST, '#665A56'), { seg: 7 }));
      b.part('tail', 'torso', [-1.78, 2.42, 0], s => s.limb([[-1.74, 2.48, 0.07], [-1.94, 1.9, 0.04], [-1.98, 1.5, 0.05], [-1.98, 1.2, 0.01]], bands(DUST, DUST_D, '#3D3737'), { seg: 5 }));
      hoofLeg(b, 'front', { x: 0.88, y: 1.85, k: 0.92, z: 0.45, top: 0.44, wide: 0.3, arm: 0.29, bone: 0.2, hoof: 0.27, foot: 0, up: DUST, low: bands(DUST, DUST_D, DUST_D, DUST_D), nails:'#B9A996', seg: 7 });
      hoofLeg(b, 'hind', { x: -1.15, y: 1.9, k: 0.86, z: 0.46, top: 0.52, wide: 0.32, arm: 0.32, bone: 0.2, hoof: 0.27, back: -0.06, foot: -0.1, bend: -1, up: DUST, low: bands(DUST, DUST_D, DUST_D, DUST_D), nails:'#B9A996', seg: 7 });
      b.muzzle = [2.05, 1.5];
    },
  };
}

const buffalo: RigSpec = {
  size: 0.78, len: 2.853, young: 0.38, female: 0.88,
  plan: { sleep: ['sternal', 'side'], walkNeck: -0.115, runNeck: 0.06, headDown: -0.05, stride: 1.04, tail: 'swish', shy: 0.22 },
  build(b) {
    const black = '#2F2523', brown = '#473933', sand = '#AF9670';
    b.part('torso', null, [-0.11, 1.066, 0], s => {
      s.hull([[-1.115, 1.313, 0.918, 0.16], [-0.922, 1.494, 0.729, 0.35], [-0.475, 1.48, 0.629, 0.424], [0.098, 1.564, 0.56, 0.45], [0.481, 1.635, 0.567, 0.428], [0.799, 1.469, 0.674, 0.337], [0.977, 1.272, 0.765, 0.166]], shade('#5E4D44', brown, black, 29, 119));
    });
    b.part('neck', 'torso', [0.68, 1.219, 0], s => s.limb([[0.519, 1.11, 0.409, 0.382], [0.851, 1.163, 0.358, 0.313], [1.12, 1.161, 0.276, 0.218]], shade(brown, black, '#231D20'), { seg: 8 }));
    b.part('head', 'neck', [1.04, 1.185, 0], s => {
      s.limb([[0.947, 1.236, 0.161, 0.172], [1.15, 1.205, 0.27, 0.249], [1.356, 1.013, 0.204, 0.171], [1.496, 0.83, 0.156, 0.171], [1.575, 0.766, 0.141, 0.161]], bands(brown, black, brown, '#211E20'), { seg: 8 });
      s.gaze(1.341, 1.16, 0.038, undefined, { ...DOE, tilt: -0.4 });
      const k = b.v.young ? 0.23 : b.v.male ? 1 : 0.791;
      for (const z of [1, -1]) {
        // Heavy, fused boss in the bull, sweeping down over the ears and back up at the tips.
        if (b.v.male && !b.v.young) s.tube([[1.21, 1.398, 0], [1.196, 1.411, 0.148 * z], [1.139, 1.297, 0.301 * z]], [0.092, 0.139, 0.092], sand, 7);
        s.tube([[1.159, 1.362, 0.117 * z], [1.163, 1.335, (0.11 + 0.184 * k) * z], [1.163, 1.35 - 0.211 * k, (0.11 + 0.328 * k) * z], [1.139, 1.361 - 0.198 * k, (0.11 + 0.467 * k) * z], [1.196, 1.395, (0.109 + 0.572 * k) * z], [1.321, 1.395 + 0.162 * k, (0.109 + 0.561 * k) * z]], [0.073, 0.082, 0.081, 0.061, 0.041, 0.002], '#8B765D', 7);
      }
    }, { tag: b.v.young ? 'calf' : b.v.male ? 'bull' : 'cow' });
    b.pair('ear', 'head', [1.047, 1.129, 0.208], s => s.leaf([1.047, 1.129, 0.208], [0.969, 0.96, 0.47], 0.168, [1, 0.23, 0], black, '#9D7963', { broad: 0.71 }), { chiral: true });
    b.part('tail', 'torso', [-1.042, 1.276, 0], s => s.limb([[-1.036, 1.328, 0.043], [-1.194, 0.955, 0.031], [-1.223, 0.533, 0.054], [-1.259, 0.309, 0.013]], bands(brown, black, K), { seg: 5 }));
    hoofLeg(b, 'front', { x: 0.591, y: 0.997, z: 0.235, k: 0.492, top: 0.261, wide: 0.164, arm: 0.129, bone: 0.065, hoof: 0.105, up: brown, low: bands(black, black, black, K) });
    hoofLeg(b, 'hind', { x: -0.74, y: 1.077, z: 0.226, k: 0.525, top: 0.315, wide: 0.167, arm: 0.159, bone: 0.07, hoof: 0.1, back: 0.18, foot: -0.075, up: brown, low: bands(black, black, black, K) });
    b.muzzle = [1.578, 0.623];
  },
};

export const HOOFED: Partial<Record<SpeciesId, RigSpec>> = { zebra: equid('plains'), grevy: equid('grevy'), wild_horse: equid('horse'), giraffe, okapi, camel, bison, moose, pronghorn, warthog, hippo, buffalo,
  white_rhino: rhinoceros('white'), black_rhino: rhinoceros('black'), indian_rhino: rhinoceros('indian'), elephant: elephantRig(false), asian_elephant: elephantRig(true) };
