// African porcupines. The two Hystrix species share a skeleton and
// mobile quill tracts. Atherurus carries a rattle on a long narrow tail.
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v,b));
/** Even noise for scattering hair, the same on every machine. */
const jit = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const both = (f: (z: 1 | -1) => void): void => { f(1); f(-1); };

/* ---- crested porcupine: a brush of black and white that opens like an umbrella ---- */
const BARK = '#3A2C27', BARK_D = '#231B1A', BONE = '#F3EAD6', JET = '#241C1C';
/** One quill, banded all the way along. Three-sided and hollow, for there are a great many of them. */
export function quill(s: Shape, p: V3, d: V3, long: number, r: number, cuts: number[], ink: string[]): void {
  const l = Math.hypot(...d) || 1, D: V3 = [d[0] / l, d[1] / l, d[2] / l], u0: V3 = Math.abs(D[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
  const U = unit(cross(D, u0)), V = cross(D, U), sag = long * 0.09, n = s.fine ? 3 : 2;
  const at = (t: number, k: number): V3 => { const w = r * (t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 1.5), a = (k / n) * TAU + 0.5, c = Math.cos(a) * w, q = Math.sin(a) * w; return [p[0] + D[0] * long * t + U[0] * c + V[0] * q, p[1] + D[1] * long * t + U[1] * c + V[1] * q - sag * t * t, p[2] + D[2] * long * t + U[2] * c + V[2] * q]; };
  for (let i = 0; i < ink.length; i++) {
    const a = cuts[i], b = cuts[i + 1], f: V3[][] = [];
    for (let k = 0; k < n; k++) f.push(b > 0.999 ? [at(a, k), at(a, k + 1), at(1, 0)] : [at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]);
    s.face(f, ink[i]);
  }
}
/** A tuft of quills on the back between two stations, rooted in the skin and lying back over the rump. */
function brush(s: Shape, o: { x0: number; x1: number; y0: number; y1: number; w: number; n: number; long: number; r: number; lift: number; seed: number; dark?: number }): void {
  const n = s.detail>1 ? Math.round(o.n * 1.62) : Math.round(o.n * (s.fine ? .796 : .42));
  for (let i = 0; i < n; i++) {
    const u = jit(i, o.seed), a = ((i + .19+.62*jit(i,o.seed+9)) / n) * 2 - 1, side = a * 1.62, x = o.x0 + (o.x1 - o.x0) * u, y = o.y0 + (o.y1 - o.y0) * u;
    const root: V3 = [x, y - o.w * (1 - Math.cos(side)) * 0.95, Math.sin(side) * o.w * 0.8], long = o.long * (0.657 + 0.428 * jit(i, o.seed + 1)) * (1 - 0.2 * Math.abs(a) ** 3);
    const lift = o.lift * (0.75 + 0.5 * jit(i, o.seed + 2)) * (1 - 0.55 * Math.abs(a)), dir: V3 = [-1, lift, Math.sin(side) * (0.34 + 0.2 * jit(i, o.seed + 3))];
    const k = jit(i, o.seed + 4) * 0.08, r = o.r*(s.detail>1?.73:1);
    // Shoulder quills are mostly dark with a pale tip, the great ones of the rump are banded from root to point.
    if (o.dark && jit(i, o.seed + 5) < o.dark) quill(s, root, dir, long, r * (s.fine ? 0.8 : 2.4), [0, 0.7 + k, 1], [JET, BONE]);
    else quill(s, root, dir, long, r * (s.fine ? 1 : 2.8), s.fine ? [0, 0.34 + k, 0.55 + k, 0.8 + k * 0.6, 1] : [0, 0.42 + k, 0.78, 1], s.fine ? [JET, BONE, JET, BONE] : [BONE, JET, BONE]);
  }
}
function hystrix(cape:boolean): RigSpec {
 return {
  size: cape?.237:.19, len:.8, young:.4, female:.98,
  plan: { walk: 'lateral', run: 'trot', eat: 'gnaw', sleep: ['sternal'], sit: 'sternal', headDown: -0.5, walkNeck: -0.12, runNeck: -0.05, neckMax: 1.1, tail: 'still', tailRun: 0, tailUp: 0, heave: 0.075, stride: 1.25, shy: 0.25, look: 0.9, voice: 'stamp', chin: 0.9, pose: bristle },
  build(b) {
    const kid=b.v.young,k=kid?.52:1,tag=kid?'pup':'',coat=cape?'#514036':BARK;
    b.part('torso', null, [-0.02, 0.19, 0], s => {
      s.hull([[-0.27, 0.215, 0.13, 0.04], [-0.23, 0.262, 0.09, 0.095], [-0.12, 0.295, 0.066, 0.125], [0.02, 0.285, 0.062, 0.12], [0.14, 0.25, 0.074, 0.1], [0.21, 0.215, 0.1, 0.05]], (angle,i)=>cape&&i<2&&angle<112?(i===0?'#F5EAD4':'#DAC7AD'):angle>120?BARK_D:coat, { seg: 9 });
      pelt(s,{both:true,n:0,close:348,seed:4,long:.043,wide:.019,hang:.12,lift:.24,tint:.51,
        color:coat,flow:(_,y)=>[-1,y>.16?.18:-.4,0]});
      // Coarse, flat bristles on the shoulders and along the sides.
      s.thin = true; for (let i = 0; i < 14; i++) { const row = i % 3, x = 0.185 - (i / 14) * 0.36 + 0.02 * jit(i, 1), y = 0.215 - row * 0.043 + 0.012 * jit(i, 2), w = 0.098 + 0.022 * Math.cos((x + 0.05) * 7) - (row === 2 ? 0.012 : 0); both(z => s.lock([x, y, w * z], [x - 0.07 - 0.015 * jit(i, 3), y - 0.036, (w + 0.008) * z], 0.026, [0, 0.12, z], i % 4 ? BARK : '#4C3B33', i % 5 === 0 ? '#7A6353' : BARK_D)); }
    }, { tag });
    b.part('neck', 'torso', [0.15, 0.185, 0], s => {
      s.limb([[0.12, 0.18, 0.092, 0.09], [0.2, 0.19, 0.082, 0.078], [0.275, 0.187, 0.066, 0.062]], shade(BARK_D, BARK, BARK_D, 40, 130), { seg: 8 });
      // The white half collar under the throat.
      s.stamp(stripe([[0.235, 0.2], [0.226, 0.165], [0.236, 0.128], [0.252, 0.106]], [0.002, 0.015, 0.021, 0.016]), BONE, { eps: 0.004, min: 0.02 });
      s.thin = true; for (let i = 0; i < 8; i++) both(z => s.lock([0.238 - 0.002 * i, 0.197 - 0.0105 * i, (0.066 - 0.004 * Math.max(0, i - 4)) * z], [0.198 - 0.002 * i, 0.176 - 0.011 * i, (0.073 - 0.005 * Math.max(0, i - 4)) * z], 0.011, [0.1, -0.2, z], BONE, '#DCCFB6'));
    }, { tag });
    b.part('head', 'neck', [0.265, 0.19, 0], s => {
      s.grain = 1e-6;
      const short = (n: number, close: number, keep: (x: number, y: number) => boolean) => pelt(s, { n, close, both: true, long: 0.028, wide: 0.012, lift: .23, tint: .72, color: coat, last: true, keep, flow: () => [-1, -0.35, 0] });
      // Blunt and deep-nosed, like a big guinea pig.
      s.hull([[0.215, 0.228, 0.135, 0.045], [0.258, 0.248, 0.117, 0.067], [0.308, 0.246, 0.106, 0.064], [0.352, 0.227, 0.1, 0.053], [0.386, 0.208, 0.099, 0.046], [0.409, 0.194, 0.104, 0.0375], [0.422, 0.178, 0.116, 0.022]], (a, i) => (i > 3 ? '#574439' : i > 2 ? '#47362F' : a < 40 ? BARK_D : a > 130 ? '#4F3D35' : BARK), { seg: 8 }); short(0, 198, (x, y) => x < 0.374 && Math.hypot(x - 0.326, y - 0.205) > 0.018);
      s.gaze(.326,.205,.0102,'#120D0D',{iris:'#795340',lid:'#1C1412',fold:'#7D6251'});
      // The pad overhangs the incisors. A pale lip and separate naris
      // folds break up the profile in shade.
      s.limb([[.394,.165,.026,.031],[.416,.16,.025,.033],[.427,.156,.016,.029],
        [.43,.155,.01,.018]],shade('#4E3A36','#2C211F','#201A1A'),{seg:7});
      s.stamp(stripe([[.361,.108],[.393,.109],[.412,.119],[.415,.131]],[.002,.004,.005,.001]),
        '#241D1F',{eps:.0025});
      both(z => {
        s.leaf([.263,.204,.055*z],[.239,.246,.08*z],.041,[.57,.143,z],'#684E40','#A2816D',{broad:.59,foot:.69});       // small round ears, half lost in the bristles
        s.stamp(blot(.016*z,.16,.0073,9,.042,1.12,.82),'#0F0A0A',{from:'front',eps:.0017,last:true});
        if(s.detail>1){
          for(let j=0;j<19;j++){
            const x=.365+.033*jit(j,27), y=.157-.031*jit(j,58), w=.049-(x-.365)*.242;
            const l=.071+.077*jit(j,33);
            s.jointed([[x,y,w*z],[x+l*.032,y+.017-.018*jit(j,6),(w+l*.44)*z],
              [x-l*.25,y+.037-.094*jit(j,11),(w+l)*z]],[.0011,.00075,.00023],j%6?'#302321':'#C5AA93',3);
          }
        }
        if (s.detail===1) for (let i = 0; i < 6; i++) { const p: V3 = [0.392 - 0.006 * (i % 3), 0.15 - 0.007 * (i >> 1), 0.0425 * z], t: V3 = [0.365 - 0.03 * i, 0.155 - 0.03 * (i % 3), (0.132 - 0.01 * (i >> 1)) * z]; s.sheet([[p, [p[0] - 0.002, p[1] + 0.0014, p[2]], t]], '#171111'); }
      });
      s.limb([[0.338, 0.112, 0.018, 0.037], [0.382, 0.107, 0.013, 0.029], [0.4, 0.106, 0.007, 0.016]], '#574439', { seg: 7 });
      s.stamp(stripe([[0, 0.157], [0, 0.148], [0, 0.124]], [0.001, 0.0034, 0.001]), '#1B1212', { from: 'front', eps: 0.002, min: 0.02 });
      s.box(0.006, 0.013, 0.011, '#E9B45C', [0.4085, 0.1155, 0]);        // orange gnawing teeth
    }, { tag });
    // The crest runs from the brow to the shoulders: long, thin and pale, and it stands up first.
    b.part('crest','neck',[.235,.215,0],s=>{
      const n=s.detail>1?(kid?52:118):s.fine?(kid?24:43):16;
      for(let i=0;i<n;i++){
        const u=(i+jit(i,21))/n, z=jit(i,22)*2-1,x=.315-.2*u,y=.235+.014*Math.sin(u*3);
        quill(s,[x,y-.03*z*z,z*.04],[-1,(cape?.51:.78)+.34*jit(i,23)-.3*Math.abs(z),z*.5],
          (.12+.13*Math.sin(.35+u*2.4)*(.7+.5*jit(i,24)))*k*(cape?.7:1),s.detail>1?.00137:s.fine?.0023:.007,
          [0,.45,1],i%(cape?3:5)===0?[JET,'#8D7867']:['#7A6554',BONE]);
      }
    },{tag});
    b.part('quillA', 'torso', [0.045, 0.25, 0], s => brush(s, { x0: 0.13, x1: -0.03, y0: 0.262, y1: 0.292, w: 0.122, n: kid ? 24 : 36, long: 0.2 * k, r: 0.0036, lift: 0.5, seed: 31, dark: 0.3 }), { tag });
    b.part('quillB', 'torso', [-0.09, 0.262, 0], s => brush(s, { x0: -0.02, x1: -0.16, y0: 0.29, y1: 0.28, w: 0.13, n: kid ? 24 : 41, long: (cape?.241:.29) * k, r: 0.0045, lift: cape?.64:.46, seed: cape?23:41, dark: 0.08 }), { tag });
    b.part('quillC', 'torso', [-0.2, 0.225, 0], s => brush(s, { x0: -0.15, x1: -0.25, y0: 0.268, y1: 0.215, w: 0.108, n: kid ? 18 : 32, long: (cape?.215:.26) * k, r: 0.0046, lift: cape?.4:.24, seed: cape?111:51 }), { tag });
    // A short tail with a bunch of hollow, open-ended quills: the rattle.
    b.part('tail', 'torso', [-0.25, 0.165, 0], s => { s.limb([[-0.24, 0.17, 0.03], [-0.3, 0.158, 0.018]], BARK_D, { seg: 6 }); for (let i = 0; i < (s.fine ? 9 : 6); i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 9); quill(s, [-0.285, 0.16, 0], [-1, 0.42 * q * Math.sin(a) - 0.05, 0.42 * q * Math.cos(a)], 0.085 * k, s.fine ? 0.0042 : 0.009, [0, 0.35, 0.98], ['#C9B79C', BONE]); } }, { tag });
    pawLeg(b, 'front', { x: 0.14, y: 0.15, k: 0.085, z: 0.066, top: 0.058, wide: 0.04, arm: 0.032, bone: 0.023, paw: 0.025, toe: 1.5, up: BARK, low: bands(BARK_D, BARK_D, '#2A2020'), toes: '#3B2C28', claw: '#8E7A66' });
    pawLeg(b, 'hind', { x: -0.15, y: 0.16, k: 0.09, z: 0.074, top: 0.082, wide: 0.05, arm: 0.042, bone: 0.027, paw: 0.027, toe: 1.9, flat: true, back: -0.02, foot: -0.02, up: BARK, low: bands(BARK_D, BARK_D, '#2A2020'), toes: '#3B2C28', claw: '#8E7A66' });
    b.muzzle = [0.42, 0.11];
  },
 };
}
export const crested_porcupine=hystrix(false);
export const cape_porcupine=hystrix(true);
/** Fright, a warning or a chase brings the quills up. In a warning they shake, and the tail buzzes. */
function bristle(j: Joints, c: Cue): void {
  const p = c.p, warn = c.act === 'roar' ? 1 : 0, up = clamp(Math.max(p.ears * 1.15, warn * 0.75 + 0.25 * p.stamp, p.fan), 0, 1), lazy = 0.05 * Math.sin(c.t * 1.3 + c.seed * 9) * (1 - p.still) + 0.05 * c.mv * Math.sin(c.phase * TAU * 2), buzz = warn * up * Math.sin(c.t * 46);
  const set = (n: string, a: number, wide: number, shake: number, phase:number) => {
    const i = j.at(n);
    if (i < 0) return;
    j.rz[i] -= a * up + lazy * .6 + .03 * shake * buzz;
    j.rz[i] += .032*Math.sin(c.t*3.5-phase*.84+c.seed*11)*(1-p.still)+.06*warn*Math.sin(c.t*10.4-phase*.86);
    j.sz[i] = 1 + wide * up;
    j.ry[i] += .035 * shake * buzz;
  };
  // The head bristles in the first breath. Flexion travels back along
  // the coat before the hollow tail quills shake in warning.
  set('crest', .62, .55, .6, 0);
  set('quillA', .72, .42, .8, 1);
  set('quillB', .8, .4, 1, 2);
  set('quillC', .62, .55, 1.2, 3);
  const t=j.rig.tail[0];
  j.rz[t]+=-.35*up+.1*buzz;
  j.ry[t]+=.16*buzz;
  if(j.rig.tail.length>1){
    // The long shaft transmits the vibration to the terminal brush.
    const end=j.rig.tail[1];
    j.ry[end]+=.29*buzz;
    j.rz[end]+=.094*Math.sin(c.t*39)*warn;
  }
}


// Atherurus. Four toes on each forefoot and a much less arched back.
// Short brown spines lie nearly flat. A long, mostly naked tail bears
// a spray of flattened ivory bristles with an expanded tip.
export const brush_tailed_porcupine: RigSpec = {
  size:.174,len:.49,young:.373,female:.965,
  plan:{...crested_porcupine.plan,headDown:-.436,walkNeck:-.16,tail:'still',stride:1.34},
  build(b){
    const pup=b.v.young,tag=pup?'pup':'',fur=pup?'#7F6756':'#59473B',belly='#C7B6A0',nose='#3D302E',ear='#AA8467';
    b.part('torso',null,[-.013,.118,0],s=>{
      s.hull([[-.186,.139,.086,.023],[-.157,.171,.057,.057],[-.102,.188,.046,.078],
        [-.044,.185,.042,.079],[.042,.169,.048,.07],[.101,.148,.063,.051],[.133,.124,.081,.026]],
        a=>a<57?BARK_D:a>134?belly:fur,{seg:9});
      pelt(s,{n:94,far:14,close:489,wide:.011,long:.039,both:true,color:fur,seed:813,lift:.37,
        tint:.73,flow:(_,y)=>[-1,y<.095?-.53:.14,0]});
    },{tag});
    b.part('neck','torso',[.09,.116,0],s=>{
      s.limb([[.064,.113,.054,.058],[.108,.123,.054,.052],[.163,.129,.046,.044]],shade(BARK,fur,belly),{seg:8});
      pelt(s,{n:32,far:6,close:172,wide:.009,long:.032,both:true,color:fur,seed:143,
        lift:.29,tint:.75,flow:()=>[-1,-.12,0]});
    },{tag});
    b.part('head','neck',[.157,.127,0],s=>{
      s.grain=.00000035;
      s.hull([[.122,.154,.093,.024],[.156,.182,.083,.046],[.183,.179,.077,.045],
        [.213,.157,.075,.034],[.234,.135,.076,.025],[.251,.118,.087,.013]],
        (a,i)=>a>135?belly:i>=3?'#977961':fur,{seg:8});
      s.stamp(stripe([[.209,.154],[.19,.164],[.17,.163],[.153,.151]],[.001,.0035,.004,.001]),'#987660');
      s.gaze(.195,.141,.0089,undefined,{iris:'#63391E',lid:'#261B1A',fold:'#755445'});
      s.limb([[.236,.111,.012,.021],[.248,.108,.015,.02],[.254,.104,.009,.014]],nose,{seg:7});
      both(z=>{
        s.stamp(blot(z*.0089,.108,.00465,7,.03,1.04,.68),JET,{from:'front',last:true,eps:.001});
        s.leaf([.156,.139,.043*z],[.139,.168,.057*z],.033,[.62,.2,z],BARK,ear,{broad:.62,foot:.58});
        for(let i=0;i<(s.fine?12:2);i++){
          const y=.111-.02*jit(i,62),x=.209+.021*jit(i,52);
          const l=.061+.045*jit(i,53);
          s.sheet([[[x,y,z*.031],[x+.001,y+.001,z*.031],[x-l*.34,.136-.071*jit(i,8),z*l]]],i%4?BARK_D:'#D3BEA2');
        }
      });
      s.limb([[.199,.085,.009,.024],[.223,.081,.008,.02],[.238,.085,.004,.01]],belly,{seg:6});
      s.stamp(stripe([[.223,.083],[.24,.09],[.243,.099]],[.001,.002,.0004]),JET,{eps:.0016});
    },{tag});
    const k=pup?.58:1;
    b.part('quillA','torso',[.035,.15,0],s=>{
      brush(s,{x0:.09,x1:-.012,y0:.144,y1:.175,w:.061,n:27,long:.067*k,r:.00176,lift:.29,seed:171,dark:.83});
    },{tag});
    b.part('quillB','torso',[-.079,.17,0],s=>{
      brush(s,{x0:.015,x1:-.119,y0:.167,y1:.183,w:.074,n:58,long:.104*k,r:.00228,lift:.22,seed:78,dark:.78});
    },{tag});
    b.part('quillC','torso',[-.15,.143,0],s=>{
      brush(s,{x0:-.11,x1:-.183,y0:.175,y1:.139,w:.055,n:29,long:.098*k,r:.002,lift:.11,seed:161,dark:.72});
    },{tag});
    b.part('tail','torso',[-.177,.108,0],s=>{
      s.limb([[-.161,.112,.018],[-.192,.106,.015],[-.218,.094,.012],[-.245,.081,.011],[-.267,.076,.009]],
        bands(BARK,nose,'#85695B','#664B40'),{seg:6});
    },{tag});
    b.part('tail2','tail',[-.267,.076,0],s=>{
      s.limb([[-.261,.078,.009],[-.282,.073,.009],[-.305,.073,.008],[-.33,.079,.009],
        [-.349,.087,.011]],bands('#674F45','#8F7362','#664F44','#A5876C'),{seg:6});
      const n=s.detail>1?39:s.fine?21:9;
      for(let i=0;i<n;i++){
        const u=Math.sqrt((i+.33)/n),a=i*2.4,z=u*Math.sin(a),y=u*Math.cos(a);
        const w=s.fine?.0036:.007, len=(.058+jit(i,82)*.031)*k;
        const at=(t:number,h:number):V3=>[-.333-t*len,.083+t*(.024+.039*y)+Math.sin(a+.6)*h,
          .039*t*z+Math.cos(a+.6)*h];
        const band=(a:number,d:number,b:number,f:number,hue:string)=>
          s.sheet([[at(a,d*w),at(a,-d*w),at(b,-f*w),at(b,f*w)]],hue);
        band(0,.53,.24,.46,'#856C5F');
        band(.24,.46,.67,1.5,'#D5BFA1');
        band(.67,1.5,1,.56,BONE);
      }
    },{tag});
    pawLeg(b,'front',{x:.092,y:.108,k:.056,z:.041,top:.039,wide:.027,arm:.02,bone:.014,paw:.015,
      toe:1.56,up:fur,low:BARK,toes:nose,claw:belly,tag});
    pawLeg(b,'hind',{x:-.102,y:.107,k:.067,z:.042,top:.054,wide:.032,arm:.026,bone:.015,paw:.017,
      toe:1.69,back:.015,foot:-.014,flat:true,up:fur,low:BARK,toes:nose,claw:belly,tag});
    b.muzzle=[.25,.09];
  }
};
