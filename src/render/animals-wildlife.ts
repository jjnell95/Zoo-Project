import { pelt } from './animals-pelt.ts';
// The little carnivores, forest browsers and highland birds. All coordinates are in
// the standing animal's space. Dark stockings and a mask are painted onto the skin.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad as nose, shade, stripe, type V3 } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { BIRD, birdLeg, craneDance } from './animals-birds.ts';

const black = '#241F26', cream = '#FFF2D8', blush = '#CF8270';
const nut = '#83422F', rust = '#DA682A';
function fox(species: 'red'|'fennec'|'arctic'|'culpeo'): RigSpec {
  const white=species==='arctic', desert=species==='fennec', andean=species==='culpeo';
  const coat = andean ? '#CA7138' : white ? '#FFF8E8' : desert ? '#F1C37A' : rust, back = andean ? '#625D58' : white ? '#DFDED8' : desert ? '#CA914C' : '#B94B22', foot = andean ? '#954622' : white ? '#D5D0C8' : desert ? cream : '#352329';
  const h = desert ? 0.96 : 1, ear = andean ? .169 : white ? .126 : desert ? 0.38 : 0.204;
  return {
    size: andean ? .32 : white ? .23 : desert ? 0.17 : 0.27, len: 1.56, young: 0.37, female: 0.94,
    plan: { voice: 'howl', walk: 'diagonal', run: 'bound', sleep: ['curl'], eat: 'gnaw', sit: 'dog', look: 1.3, tail: 'sway', tailRun: 0.24, tailUp: 0.6, headDown: -0.36, lift: 1.15 },
    build(b) {
      b.part('torso', null, [0, 0.48, 0], s => {
        s.hull([[-0.4, 0.52, 0.42, 0.05], [-0.32, 0.64, 0.33, 0.12], [-0.13, 0.65, white ? .259 : .345, white ? .172 : .133], [0.1, 0.64, white ? .213 : .29, white ? .182 : .135], [0.26, 0.67, 0.286, 0.135], [0.37, 0.61, 0.38, 0.085]], shade(back, andean ? '#999082' : coat, cream, 48, 122));
        if(andean) {
          s.stamp([[-.41,.46],[-.23,.404],[.186,.39],[.326,.47],[.34,.29],[-.37,.257]],coat);
          if(s.fine)for(let i=0;i<24;i++){
            const x=-.306+i*.024,y=.54+.055*Math.sin(i*4.56);
            s.stamp(stripe([[x,y],[x-.061,y-.024]],[.01,.002]),i%2?'#AFAAA0':back);
          }
        }
      });
      b.part('neck', 'torso', [0.23, 0.54, 0], s => {
        s.limb([[0.2, 0.5, 0.14, 0.13], [0.32, 0.575, 0.16, 0.14], [0.402, 0.69, 0.13, 0.113], [0.49, 0.756, 0.1]], shade(back, coat, cream, 33, 97), { seg: 8 });
        if(white) for (const z of [-1,1]) for(let j=0;j<12;j++) {
          const x=.251+.018*j, y=.53+j*.019;
          s.lock([x,y,.098*z],[x-.077,.299+.02*j+.061*Math.cos(j*6.95),.158*z],.112,[.14,-.09,z],coat,'#DFDEDB');
        }
        for (const z of [-1, 1]) {
          s.lock([0.39, 0.6, z * 0.082], [0.315, 0.388, z * 0.09], 0.115, [1, 0, z * 0.42], cream);
          if (s.fine) for (let j = 0; j < 7; j++) {
            const f = j / 6, w = .034 + .099*f;
            s.lock([.421-.071*f,.568+.132*f,z*w], [.36-.157*f,.357+.16*f+.017*Math.sin(5*j),z*(w+.02)],
              .076,[1-f,-.24,z*(.29+f)],j<4 ? cream:coat, j<4 ? '#EBD8B6':back);
          }
        }
      });
      const end = white || desert ? 0.72 : 0.788;
      b.part('head', 'neck', [0.436, 0.757, 0], s => {
        s.hull([[0.363, 0.827, 0.68, 0.08], [0.45, 0.9, 0.627, 0.15], [0.532, 0.897, 0.62, 0.154], [0.61, 0.835, 0.65, 0.112], [end - 0.047, 0.77, 0.675, 0.048], [end, 0.755, 0.696, 0.033]], shade(coat, coat, cream, 42, 99));
        s.stamp([[0.42, 0.74], [0.55, 0.702], [end - 0.03, 0.72], [0.65, 0.64], [0.4, 0.596]], cream);
        const eye = desert ? .025 : .019;
        s.stamp(blot(.567,.819,.023,8,.14,1.43,.56),white?'#CDC8BD':desert?'#FCDE9A':'#F0A14F');
        s.stamp(stripe([[.533,.792],[.592,.78],[.637,.743]],[0,.016,.001]),white?'#725653':nut);
        s.gaze(.596,.781,eye*1.19,desert?'#7F512D':'#CC842E').gaze(.6,.782,eye*.82);
        for (const z of [-1, 1]) {
          s.lock([0.515, 0.728, z * 0.12], [0.354, 0.652, z * 0.174], 0.095, [0, 0, z], cream);
          if(s.fine) for(let j=0;j<5;j++){
            const u = (end-.61)*.51, x = .61+u*(1+.13*Math.cos(3*j)), y = .716-.004*j;
            s.sheet([[[x,y,z*.062],[x,y+.0023,z*.063],[x+.057-.021*j,y+.032-.018*j,z*(.205+.024*Math.sin(5*j))]]], '#FDEDD8');
            const b = .391-.015*j, h = .748-.024*j;
            s.lock([.524,h+.022,z*(.141-.004*j)],[b,h-.048,z*(.173-.002*j)],.044,[0,-.16,z],j?cream:coat,j?'#EFDAB8':coat);
          }
        }
        nose(s, end, .736, .035);
      });
      b.part('jaw','head',[.574,.676,0],s=>{
        s.hull([[.517,.698,.623,.076],[.614,.672,.62,.072],
          [end-.064,.681,.639,.048],[end-.016,.701,.668,.03]],shade('#B96868',black,cream,46,83),{seg:6});
        if(s.fine) s.limb([[.619,.673,.008,.045],[end-.056,.68,.012,.038],[end-.025,.687,.009,.017]],'#DF8987',{seg:5});
      });
      b.pair('ear', 'head', [0.461, 0.832, 0.091], s => {
        s.leaf([0.469, 0.817, 0.089], [0.434, 0.831 + ear, desert ? 0.255 : 0.151], desert ? 0.203 : 0.131,
          [0.95, 0, 0.31], desert ? back : foot, white ? '#7A6361' : desert ? blush : '#ECB691', { broad: white ? .58 : desert ? 0.45 : 0.29, foot: 0.9, cup: desert ? .061 : .035 });
      }, { chiral: true });
      // Locks grow across the moving joint to keep the two sections of
      // the brush continuous as it sweeps from one side to the other.
      const brush = andean ? .14 : white ? .17 : .118, fur = andean ? '#857E74' : coat;
      b.part('tail', 'torso', [-.35, .51, 0], s => {
        s.limb([[-.31, .51, .056], [-.46, .436, .083], [-.57, .323, white ? .149 : .108], [-.695, .244, brush],
          [-.695-.64*brush,.244-.12*brush,.77*brush],[-.695-.91*brush,.244-.14*brush,.23*brush]],
          shade(andean ? '#393234' : white || desert ? cream : '#E9924E',fur,back,48,128), {seg:8,caps:'end'});
        if (s.fine) for(let i=0; i<19; i++) {
          const a=i*2*Math.PI/19, u=Math.cos(a), v=Math.sin(a);
          s.lock([-.565-.031*u,.327+.84*brush*u,.76*brush*v],[-.763+.033*Math.sin(i*5),.227+brush*1.07*u,.95*brush*v],
            .51*brush,[-.17,u,v],u>.65?back:fur,fur);
        }
      });
      b.part('tail2', 'tail', [-.695, .244, 0], s => {
        s.limb([[-.664, .256, brush*.89],[-.743,.229,brush],[-.79,.222, white?.162:.117],
          [-.916,.235,white?.146:.09],[-1.02,.273,.057],[-1.102,.345,.008]],
          (a,j)=>j>=3?(andean?black:desert?(j===3?nut:black):cream):a>135?back:fur, {seg:8,caps:'end'});
        if(s.fine) for(let i=0;i<17;i++){
          const a=i*2*Math.PI/17,u=Math.cos(a),v=Math.sin(a);
          s.lock([-.848,.217+.86*brush*u,.75*brush*v],[-.977+.037*Math.sin(i*3.1),.246+brush*.82*u,.67*brush*v],
            .44*brush,[0,u,v],fur,andean?black:desert?nut:cream);
        }
      });
      pawLeg(b, 'front', { x: 0.235, y: 0.486 * h, k: 0.305, z: 0.08, top: 0.092, wide: 0.051, arm: 0.043, bone: 0.024, paw: white ? .046 : .035, up: bands(coat, coat, foot), low: foot, toes: foot });
      pawLeg(b, 'hind', { x: -0.248, y: 0.518 * h, k: 0.19, z: 0.081, top: 0.124, wide: 0.059, arm: 0.044, bone: 0.026, paw: white ? .046 : .035, up: bands(back, coat, coat, foot), low: foot, toes: foot });
      b.muzzle = [white || desert ? 0.719 : 0.784, 0.69];
    },
  };
}

const gold = '#DCA34E', dapple = '#38282B';
const painted_dog: RigSpec = {
  size: 0.43, len: 1.57, young: 0.36, female: 0.95,
  plan: { walk: 'lateral', run: 'gallop', tail: 'sway', tailRun: 0.67, eat: 'gnaw', sleep: ['side', 'curl'], sit: 'dog', look: 1.13, voice: 'howl', headDown: -0.5 },
  build(b) {
    b.part('torso', null, [0, 0.64, 0], s => {
      s.hull([[-0.5, 0.74, 0.6, 0.071], [-0.4, 0.835, 0.49, 0.145], [-0.23, 0.827, 0.506, 0.139], [0, 0.86, 0.437, 0.15], [0.26, 0.9, 0.387, 0.171], [0.419, 0.843, 0.44, 0.143], [0.5, 0.775, 0.555, 0.085]], shade(dapple, gold, cream, 37, 126));
      for (const [x, y, r] of [[-0.43, 0.6, 0.117], [-0.216, 0.786, 0.1], [-0.05, 0.592, 0.116], [0.145, 0.7, 0.15], [0.33, 0.49, 0.112]]) s.stamp(blot(x, y, r, 8, 0.5), dapple);
      s.stamp(blot(-0.275, 0.665, 0.078, 7, 0.43), cream).stamp(blot(0.191, 0.618, 0.071), cream);
      s.stamp(blot(0.04, 0, 0.14, 7, 0.4), gold, { from: 'top' });
    });
    b.part('neck', 'torso', [0.33, 0.71, 0], s => s.limb([[0.27, 0.68, 0.153], [0.46, 0.755, 0.164, 0.139], [0.576, 0.887, 0.124], [0.644, 0.962, 0.112]], shade(dapple, gold, cream, 33, 124), { seg: 8 }));
    b.part('head', 'neck', [0.608, 0.944, 0], s => {
      s.hull([[0.522, 1, 0.883, 0.075], [0.633, 1.103, 0.807, 0.14], [0.748, 1.08, 0.801, 0.137], [0.813, 0.983, 0.824, 0.087], [0.965, 0.934, 0.839, 0.062]], (a, n) => n < 2 && a < 69 ? gold : dapple, { seg: 9 });
      nose(s, 0.961, 0.905, 0.043);
      s.stamp(blot(0.754, 1.018, 0.032), '#EFBB72').gaze(0.765, 0.967, 0.025, '#DA8F39').gaze(0.77, 0.968, 0.015);
    });
    b.pair('ear', 'head', [0.64, 1.03, 0.089], s => {
      s.leaf([0.63, 1.021, 0.09], [0.563, 1.267, 0.214], 0.21, [0.86, 0, 0.47], black, '#AC725F', { broad: 0.56, foot: 0.56, cup: .064 });
    }, { chiral: true });
    b.part('jaw', 'head', [0.75, 0.848, 0], s => s.limb([[0.717, 0.854, 0.057, 0.09], [0.82, 0.812, 0.028, 0.062], [0.939, 0.811, 0.021, 0.041]], shade('#B9606C', dapple, cream)));
    b.part('tail', 'torso', [-0.433, 0.741, 0], s => s.limb([[-0.422, 0.74, 0.046], [-0.579, 0.61, 0.063], [-0.647, 0.423, 0.089], [-0.692, 0.278, 0.081], [-0.728, 0.16, 0.012]], bands(gold, dapple, cream, cream), { seg: 7 }));
    pawLeg(b, 'front', { x: 0.321, y: 0.655, k: 0.4, z: 0.108, top: 0.106, arm: 0.051, bone: 0.033, paw: 0.043, up: bands(dapple, gold, dapple), low: bands(cream, dapple, cream), toes: cream });
    pawLeg(b, 'hind', { x: -0.325, y: 0.653, k: 0.232, z: 0.107, top: 0.145, arm: 0.056, bone: 0.031, paw: 0.042, up: bands(gold, gold, dapple, cream), low: bands(gold, cream, cream), toes: cream });
    b.muzzle = [0.96, 0.835];
  },
};

function masked(crab:boolean):RigSpec{
  const silver=crab?'#998474':'#ABA59C',smoke=crab?'#6E5244':'#625D5A';
  const dark=crab?'#392829':'#302B29',pale=crab?'#D9C3A7':'#E6DDC9';
  return {
    size:crab?.243:.23,len:1.29,young:.35,
    plan:{run:'bound',eat:'hold',sleep:['curl'],sit:'haunch',tail:'sway',tailUp:.67,tailRun:.37,look:1.24,waterline:.71,sentry:.3},
    build(b){
      const w=crab?.874:1,low=crab?.194:.122;
      b.part('torso',null,[0,.364,0],s=>{
        s.hull([[-.42,.489,.29,.1],[-.337,.593,low+.055,.176*w],[-.238,.654,low,.224*w],
          [-.075,.65,low,.238*w],[.121,.588,low+.02,.213*w],[.245,.541,low+.058,.177*w],
          [.319,.486,.207,.135*w],[.38,.413,.273,.09]],shade(smoke,silver,crab?'#BDA18C':'#C4BBA9',58,126));
        pelt(s,{n:crab?27:49,close:crab?79:184,far:9,seed:84,both:true,color:silver,tint:.21,
          long:crab?.051:.089,wide:.062,flow:()=>[-1,-.594,.153],lift:.298,hang:.204});
      });
      b.part('neck','torso',[.238,.404,0],s=>s.limb([[.19,.362,.166*w],[.336,.427,.174*w],[.433,.484,.139*w]],shade(smoke,silver,pale)));
      b.part('head','neck',[.398,.485,0],s=>{
        s.hull([[.29,.545,.392,.134],[.394,.65,.328,.187],[.47,.668,.303,.201],[.536,.626,.316,.176],
          [.591,.569,.342,.131],[.642,.503,.341,.091],[.694,.47,.36,.076],[.723,.445,.39,.055]],
          shade(smoke,pale,cream,53,118),{seg:9,maxBends:1});
        // Brows taper to a white notch above a dark stripe down the nose.
        s.stamp([[.326,.493],[.389,.498],[.482,.543],[.565,.547],[.611,.511],[.633,.455],[.573,.434],[.47,.404],[.386,.414]],dark);
        s.stamp(stripe([[.368,.524],[.461,.571],[.531,.566],[.59,.534],[.641,.49]],[.004,.046,.041,.026,.003]),cream);
        s.stamp(stripe([[.459,0],[.549,0],[.613,0],[.719,0]],[.053,.05,.066,.02]),smoke,{from:'top'});
        s.stamp(stripe([[.591,.398],[.625,.381],[.667,.39],[.703,.396]],[.003,.011,.01,.002]),dark);
        s.gaze(.571,.493,b.v.young?.031:.026,black,{iris:'#8C5C35',lid:'#39231F'});
        nose(s,.714,.436,.043);
        pelt(s,{n:24,close:68,far:6,color:pale,seed:55,both:true,long:crab?.056:.083,wide:.055,
          keep:(x,y,z)=>x<.542&&y<.466&&z>.08,flow:()=>[-1,-.542,.56],lift:.301});
        if(s.detail>1)for(const z of [-1,1])for(let j=0;j<5;j++){
          const y=.407+.009*j;
          s.jointed([[.663,y,z*.073],[.655,y+.025,z*.132],[.607+.014*j,y+.021-.005*j,z*(.211-.009*j)]],
            [.0026,.0017,.0003],cream,3);
        }
      },{tag:b.v.young?'kit':''});
      b.pair('ear','head',[.395,.6,.105],s=>s.leaf([.39,.578,.114],[.339,crab?.772:.738,.153],
        crab?.128:.147,[.83,0,.52],pale,dark,{broad:.56,cup:.042}),{chiral:true});
      const w0=crab?.734:1;
      const tail=[[-.344,.424,.076*w0],[-.461,.325,.091*w0],[-.54,.242,.1*w0],[-.61,.196,.101*w0],
        [-.7,.161,.103*w0],[-.79,.145,.104*w0],[-.88,.15,.096*w0],[-.972,.181,.069*w0],[-1.03,.224,.021*w0]] as [number,number,number][];
      for(const end of [false,true])b.part(end?'tail2':'tail',end?'tail':'torso',end?[-.7,.161,0]:[-.364,.407,0],s=>{
        s.limb(tail,bands(dark,silver,dark,pale,dark,silver,dark,dark),{span:end?[4,8]:[0,4],caps:end?'end':'none',seg:7,bends:2});
        pelt(s,{n:17,close:73,far:3,seed:end?266:265,both:true,color:smoke,long:.057,wide:.042,
          flow:(x,y)=>[-1,x<-.86?.396:-.424,.104],lift:.258});
      });
      pawLeg(b,'front',{x:.227,y:.35,k:.199,z:.117,top:.104,arm:.054,bone:.032,paw:.041,
        up:bands(smoke,crab?dark:silver,dark),low:dark,toes:dark,toe:crab?2.26:1.98,five:true,claw:'#BEA987'});
      pawLeg(b,'hind',{x:-.236,y:.361,k:.138,z:.125,top:.14,arm:.07,bone:.04,paw:.041,flat:true,
        up:bands(smoke,silver,smoke,dark),low:dark,toes:dark,five:true});
      b.muzzle=[.72,.398];
    }
  };
}
const raccoon=masked(false);
export const crabRaccoon=masked(true);

const tapir: RigSpec = {
  size: 0.66, len: 2.32, young: 0.34, female: 1.04,
  plan: { walk: 'amble', run: 'gallop', eat: 'browse', sleep: ['side'], tail: 'still', skin: 'hide', headDown: -0.6, waterline: 0.78 },
  build(b) {
    const calf = b.v.young, tag = calf ? 'calf' : '', c = calf ? '#75412F' : black;
    b.part('torso', null, [0, 0.722, 0], s => {
      s.hull([[-0.861, 0.945, 0.646, 0.158], [-0.7, 1.08, 0.437, 0.324], [-0.484, 1.165, 0.339, 0.401], [-0.218, 1.184, 0.281, 0.422], [0.052, 1.136, 0.268, 0.408], [0.237, 1.077, 0.31, 0.383], [0.489, 1.024, 0.344, 0.318], [0.68, 0.876, 0.43, 0.23]], (a, i) => !calf && i >= 1 && i < 5 && (i > 1 || a < 87) ? '#EEEDE4' : c, { seg: 10 });
      if (calf) for (let i = 0; i < 4; i++) {
        const y = 0.51 + i * 0.158;
        s.stamp(stripe([[-0.698, y + 0.008], [-0.331, y + 0.031], [0.04, y], [0.373, y - 0.033]], [0.02, 0.056, 0.048, 0.015]), '#F3CE91');
        s.stamp(blot(0.445, y - 0.06, 0.029), cream);
      }
    }, { tag });
    b.part('neck', 'torso', [0.431, 0.751, 0], s => s.limb([[0.311, 0.72, 0.3, 0.284], [0.54, 0.81, 0.317, 0.271], [0.792, 0.84, 0.26, 0.21]], c, { seg: 8 }), { tag });
    b.part('head', 'neck', [0.73, 0.865, 0], s => {
      s.limb([[0.62, 0.862, 0.227, 0.19], [0.851, 0.823, 0.237, 0.213], [1.044, 0.763, 0.155, 0.16], [1.176, 0.69, 0.095, 0.115]], shade(c, c, '#785B56'), { seg: 9 });
      s.gaze(0.922, 0.871, 0.037, '#AB7E4C').gaze(0.931, 0.872, 0.027);
    }, { tag });
    b.pair('ear', 'head', [0.721, 1.015, 0.112], s => s.leaf([0.703, 0.996, 0.109], [0.638, 1.24, 0.194], 0.169, [0.8, 0, 0.6], cream, c, { broad: 0.52 }), { chiral: true, tag });
    b.part('trunk', 'head', [1.087, 0.747, 0], s => {
      s.limb([[1.022, 0.771, 0.121], [1.174, 0.745, 0.114], [1.289, 0.63, 0.087], [1.321, 0.492, 0.076]], shade(c, c, '#563D3B'), { seg: 7 });
      for (const z of [-0.026, 0.026]) s.stud([1.334, 0.481, z], [0.43, -0.88, 0], 0.02, 0.007, '#170F13');
    }, { tag });
    for (const which of ['front', 'hind'] as const) hoofLeg(b, which, { x: which === 'front' ? 0.427 : -0.567, y: 0.707, k: 0.294, z: 0.204, top: 0.194, wide: 0.13, arm: 0.12, bone: 0.074, hoof: 0.1, up: c, low: bands(c, c, '#746A62'), tag });
    b.muzzle = [1.312, 0.495];
  },
};

const fleece = '#F3E7C8', oat = '#D1AE7F', coffee = '#774635';
const alpaca: RigSpec = {
  size: 0.4, len: 1.52, young: 0.44,
  plan: { walk: 'pacing', run: 'bound', sleep: ['sternal'], eat: 'graze', tail: 'still', neckW: [0.91, 0.09], neckMax: 2.7, headDown: -0.84, look: 1.24, shy: 0.32 },
  build(b) {
    b.part('torso', null, [0, 0.713, 0], s => {
      s.hull([[-0.644, 0.799, 0.572, 0.12], [-0.5, 0.971, 0.461, 0.241], [-0.239, 1.005, 0.392, 0.247], [0.162, 1.03, 0.395, 0.263], [0.426, 1.048, 0.424, 0.238], [0.578, 0.912, 0.541, 0.127]], shade(fleece, fleece, oat, 37, 132), { square: 0.73 });
      for (const z of [-1, 1]) for (let i = 0; i < 6; i++) s.lock([i * 0.162 - 0.383, 0.658, z * 0.205], [i * 0.162 - 0.409, i % 2 ? 0.364 : 0.416, z * 0.185], 0.21, [0, 0, z], fleece, '#E2C395');
    });
    b.part('neck', 'torso', [0.364, 0.873, 0], s => s.limb([[0.374, 0.75, 0.226, 0.18], [0.501, 1.04, 0.178], [0.548, 1.348, 0.15], [0.585, 1.581, 0.127]], shade(oat, fleece, fleece, 27, 130), { seg: 8 }));
    b.part('neck2', 'neck', [0.579, 1.527, 0], s => s.limb([[0.569, 1.446, 0.133], [0.59, 1.598, 0.132], [0.672, 1.664, 0.117]], fleece));
    b.part('head', 'neck2', [0.593, 1.638, 0], s => {
      s.hull([[0.433, 1.756, 1.604, 0.1], [0.55, 1.853, 1.511, 0.16], [0.704, 1.828, 1.527, 0.152], [0.8, 1.718, 1.56, 0.097], [0.922, 1.688, 1.577, 0.071]], (a, i) => i === 3 ? oat : a < 62 || i < 1 ? fleece : '#C8814F');
      s.gaze(0.723, 1.691, 0.03).gaze(0.733, 1.699, 0.007, '#FFFFFF');
      s.stud([0.915, 1.666, 0], [1, 0.12, 0], 0.036, 0.02, coffee, { long: 1.42 });
      for (let i = -1; i <= 1; i++) s.lock([0.634, 1.82, 0.082 * i], [0.799, 1.742, 0.103 * i], 0.103, [0, 1, i * 0.56], fleece);
    });
    b.pair('ear', 'head', [0.56, 1.781, 0.089], s => s.leaf([0.562, 1.755, 0.085], [0.497, 2.006, 0.16], 0.115, [1, 0, 0.24], oat, blush), { chiral: true });
    b.part('tail', 'torso', [-0.551, 0.867, 0], s => s.limb([[-0.55, 0.881, 0.07], [-0.694, 0.758, 0.089], [-0.72, 0.579, 0.025]], fleece));
    for (const which of ['front', 'hind'] as const) hoofLeg(b, which, { x: which === 'front' ? 0.39 : -0.434, y: 0.684, k: 0.308, z: 0.127, top: 0.115, arm: 0.077, bone: 0.035, hoof: 0.051, up: bands(fleece, fleece, oat), low: bands(oat, oat, coffee) });
    b.muzzle = [0.91, 1.57];
  },
};

const loam = '#99705A', dusty = '#C79277', pale = '#E6B294';
const aardvark: RigSpec = {
  size: 0.45, len: 1.82, young: 0.35,
  plan: { walk: 'lateral', run: 'gallop', sleep: ['side'], tail: 'sway', headDown: -0.24, look: 0.71, skin: 'hide', tailRun: 0.21 },
  build(b) {
    b.part('torso', null, [0, 0.427, 0], s => s.hull([[-0.535, 0.554, 0.313, 0.114], [-0.341, 0.724, 0.209, 0.235], [-0.152, 0.743, 0.165, 0.248], [0.115, 0.698, 0.172, 0.23], [0.323, 0.61, 0.185, 0.18], [0.442, 0.48, 0.258, 0.097]], shade(loam, dusty, pale)));
    b.part('neck', 'torso', [0.288, 0.432, 0], s => s.limb([[0.19, 0.423, 0.164], [0.38, 0.447, 0.174], [0.517, 0.423, 0.147]], shade(loam, dusty, pale)));
    b.part('head', 'neck', [0.482, 0.437, 0], s => {
      s.limb([[0.401, 0.45, 0.127], [0.55, 0.483, 0.157], [0.659, 0.447, 0.118], [0.792, 0.362, 0.077, 0.063], [0.946, 0.278, 0.051], [1.022, 0.254, 0.063, 0.065]], shade(loam, dusty, pale), { seg: 8 });
      s.gaze(0.62, 0.509, 0.023).gaze(0.626, 0.516, 0.006, cream);
      for (const z of [-0.029, 0.029]) s.stud([1.018, 0.265, z], [1, -0.28, 0], 0.018, 0.011, black);
    });
    b.pair('ear', 'head', [0.479, 0.561, 0.08], s => s.leaf([0.483, 0.552, 0.08], [0.293, 0.993, 0.183], 0.133, [0.91, 0.4, 0.38], loam, '#E49A94', { cup: .046, broad: 0.51 }), { chiral: true });
    b.part('tail', 'torso', [-0.447, 0.445, 0], s => s.limb([[-0.386, 0.457, 0.144], [-0.583, 0.317, 0.097], [-0.682, 0.19, 0.067], [-0.791, 0.107, 0.047]], shade(loam, dusty, pale)));
    b.part('tail2', 'tail', [-0.786, 0.109, 0], s => s.limb([[-0.78, 0.109, 0.051], [-0.971, 0.061, 0.034], [-1.131, 0.041, 0.003]], dusty));
    for (const which of ['front', 'hind'] as const) pawLeg(b, which, { x: which === 'front' ? 0.263 : -0.318, y: 0.387, k: 0.161, z: 0.131, top: 0.153, arm: 0.07, bone: 0.044, paw: 0.045, toe: 2.3, up: shade(loam, dusty, dusty), low: bands(loam, loam, '#583A2D') });
    b.muzzle = [1.026, 0.236];
  },
};

const slate = '#52576C', wingWhite = '#F6F0DE', red = '#CB2636';
const crowned_crane: RigSpec = {
  size: 0.31, len: 1.32, young: 0.28, plan: { ...BIRD, display:'dance',pose:craneDance,wade: true, neckW: [0.8, 0.2], neckMax: 3.1, sleep: ['stork'], oneLeg: 0.42 },
  build(b) {
    b.part('torso', null, [0, 0.783, 0], s => s.hull([[-0.437, 0.824, 0.736, 0.05], [-0.236, 0.959, 0.611, 0.153], [0.029, 0.981, 0.593, 0.177], [0.248, 0.948, 0.646, 0.144], [0.32, 0.838, 0.709, 0.063]], shade('#404359', slate, '#9C9FB0')));
    b.pair('wing', 'torso', [0.19, 0.874, 0.117], s => {
      s.hull([[-0.52, 0.739, 0.69, 0.028], [-0.315, 0.899, 0.613, 0.061], [-0.08, 0.966, 0.635, 0.075], [0.161, 0.929, 0.686, 0.06], [0.243, 0.874, 0.769, 0.027]], (a, i) => i === 0 ? black : i === 1 && a > 87 ? '#B26B3A' : wingWhite, { z: [0.07, 0.112, 0.132, 0.111, 0.084], seg: 7 });
      for (let i = 0; i < 4; i++) s.lock([-0.143 + i * 0.057, 0.8, 0.185], [-0.417 + i * 0.074, 0.558, 0.139], 0.095, [0, 0, 1], i < 2 ? '#D78D40' : wingWhite);
    }, { chiral: true });
    b.part('neck', 'torso', [0.219, 0.838, 0], s => s.limb([[0.219, 0.792, 0.124], [0.351, 0.943, 0.073], [0.342, 1.119, 0.062], [0.311, 1.274, 0.047]], shade(slate, '#787F93', '#A8AFBC')));
    b.part('neck2', 'neck', [0.312, 1.266, 0], s => {
      s.limb([[0.31, 1.254, 0.048], [0.303, 1.391, 0.049], [0.385, 1.488, 0.059]], slate);
      s.limb([[0.401, 1.455, 0.034], [0.415, 1.36, 0.042], [0.42, 1.302, 0.008]], red);
    });
    b.part('head', 'neck2', [0.344, 1.48, 0], s => {
      s.hull([[0.266, 1.552, 1.419, 0.055], [0.353, 1.608, 1.401, 0.091], [0.471, 1.573, 1.463, 0.073], [0.513, 1.54, 1.475, 0.039]], (a, i) => a < 67 || i === 2 ? black : i === 0 && a < 97 ? red : cream);
      s.gaze(0.437, 1.532, 0.019, '#D99651').gaze(0.44, 1.533, 0.012);
      s.limb([[0.476, 1.508, 0.034], [0.565, 1.497, 0.022], [0.722, 1.456, 0.003]], black);
      for (let i = 0; i < 23; i++) {
        const a = i * 2.4, r = Math.sqrt((i + 1) / 24);
        const tip: V3 = [0.25 + Math.cos(a) * r * 0.188, 1.82 - 0.125 * r * r + Math.cos(a) * 0.05, Math.sin(a) * 0.175 * r];
        s.lock([0.313, 1.55, 0], tip, 0.032, [0.52, 0, Math.sin(a)], i % 3 ? '#FFBF32' : '#DA8023', '#FFF0A7');
      }
    });
    birdLeg(b, { hip: [0.005, 0.731, 0.083], ankle: [-0.077, 0.35], sole: [0, 0], thigh: 0.11, shin: 0.047, bone: 0.021, toe: 0.17, up: bands(slate, black), low: black });
    b.muzzle = [0.72, 1.45];
  },
};

const blue = '#1563B1', cyan = '#46BDDE', casque = '#85502E';
const cassowary: RigSpec = {
  size: 0.44, len: 1.47, young: 0.32, female: 1.09, plan: { ...BIRD, sleep: ['sternal'], oneLeg: 0, bob: 0.13, neckW: [0.8, 0.2] },
  build(b) {
    const chick = b.v.young, tag = chick ? 'chick' : '', feather = chick ? '#B9763E' : '#23202A';
    b.part('torso', null, [0, 0.816, 0], s => {
      s.hull([[-0.607, 0.728, 0.548, 0.087], [-0.408, 1.036, 0.467, 0.238], [-0.115, 1.23, 0.402, 0.318], [0.152, 1.268, 0.456, 0.305], [0.387, 1.184, 0.569, 0.24], [0.534, 1.025, 0.752, 0.138]], shade(chick ? nut : '#3B3644', feather, chick ? '#D6A261' : '#19171D'));
      for (const z of [-1, 1]) for (let i = 0; i < 7; i++) {
        const x = -0.4 + i * 0.104;
        s.lock([x, 0.91, z * (0.28 - x * x * 0.45)], [x - 0.2, 0.419 - x * 0.11, z * (0.216 - x * x * 0.41)], 0.188, [0, 0, z], feather);
      }
      if (chick) for (let i = 0; i < 3; i++) s.stamp(stripe([[-0.497, 0.61 + i * 0.115], [-0.08, 0.841 + i * 0.14], [0.433, 0.848 + i * 0.117]], [0.036, 0.077, 0.04]), '#F7D395');
    }, { tag });
    b.part('neck', 'torso', [0.327, 1.055, 0], s => s.limb([[0.35, 0.973, 0.182], [0.437, 1.214, 0.117], [0.465, 1.44, 0.085]], chick ? gold : (a, i) => i === 0 ? black : a < 68 ? red : blue, { seg: 8 }), { tag });
    b.part('neck2', 'neck', [0.464, 1.432, 0], s => {
      s.limb([[0.46, 1.425, 0.088], [0.47, 1.566, 0.082], [0.546, 1.654, 0.091]], chick ? gold : shade(black, blue, cyan));
      if (!chick) for (const z of [-0.042, 0.042]) s.limb([[0.54, 1.458, 0.029], [0.556, 1.353, 0.034], [0.572, 1.24, 0.013]], red, { z });
    }, { tag });
    b.part('head', 'neck2', [0.496, 1.65, 0], s => {
      s.hull([[0.422, 1.711, 1.595, 0.059], [0.521, 1.774, 1.544, 0.112], [0.658, 1.741, 1.554, 0.09], [0.775, 1.666, 1.557, 0.059], [0.871, 1.559, 1.532, 0.013]], (_, i) => i >= 2 ? black : chick ? gold : cyan);
      s.gaze(0.613, 1.655, 0.033, '#F5A137').gaze(0.619, 1.655, 0.023);
      if (!chick) s.hull([[0.36, 1.983, 1.814, 0.023], [0.451, 2.019, 1.699, 0.065], [0.566, 1.944, 1.693, 0.06], [0.697, 1.718, 1.65, 0.029]], shade('#C59455', casque, '#5F3723'), { seg: 7 });
    }, { tag });
    birdLeg(b, { hip: [0, 0.763, 0.148], ankle: [-0.129, 0.311], sole: [0.047, 0], thigh: 0.176, shin: 0.077, bone: 0.041, toe: 0.204, up: bands(feather, '#5B5048'), low: '#61534C', tag });
    b.muzzle = [0.864, 1.533];
  },
};

const emu: RigSpec = {
  size: 0.42, len: 1.695, young: 0.284, female: 1.05,
  plan: { ...BIRD, sleep: ['sternal'], oneLeg: 0, bob: 0.18, stride: 1.18, neckW: [0.66, 0.34] },
  build(b) {
    const chick = b.v.young, tag = chick ? 'chick' : '', feather = chick ? '#E6B568' : '#806049', dark = '#4D3A2E', skin = '#658E98';
    b.part('torso', null, [0, 0.886, 0], s => {
      s.hull([[-0.648, 0.894, 0.708, 0.068], [-0.421, 1.112, 0.576, 0.244], [-0.172, 1.202, 0.517, 0.294], [0.136, 1.244, 0.569, 0.261], [0.387, 1.163, 0.751, 0.198], [0.505, 1.062, 0.859, 0.111]], shade('#AF936E', feather, dark));
      for (const z of [-1, 1]) for (let i = 0; i < 10; i++) {
        const x = -0.48 + i * 0.094;
        s.lock([x, 1.1 + x * 0.128, z * (0.257 - x * x * 0.5)], [x - 0.28, 0.481 - x * 0.146 + 0.053 * Math.sin(i), z * (0.31 - x * x * 0.465)], 0.163, [0, 0, z], chick ? feather : ['#946B4C', '#6A5141', '#B08F71'][i % 3], dark);
      }
      if (chick) for (let i = 0; i < 3; i++) s.stamp(stripe([[-0.645, 0.66 + i * 0.096], [-0.124, 0.767 + i * 0.144], [0.437, 0.942 + i * 0.105]], [0.03, 0.081, 0.033]), dark, { min: 0.3 });
    }, { tag });
    b.part('neck', 'torso', [0.323, 1.085, 0], s => s.limb([[0.331, 0.951, 0.199], [0.442, 1.206, 0.144], [0.464, 1.417, 0.085]], chick ? feather : bands(dark, black), { seg: 8 }), { tag });
    b.part('neck2', 'neck', [0.463, 1.425, 0], s => s.limb([[0.455, 1.39, 0.092], [0.487, 1.577, 0.066], [0.561, 1.714, 0.075]], chick ? feather : shade(black, skin, black, 48, 138), { seg: 8 }), { tag });
    b.part('head', 'neck2', [0.533, 1.722, 0], s => {
      s.hull([[0.456, 1.766, 1.697, 0.05], [0.578, 1.845, 1.644, 0.101], [0.689, 1.808, 1.67, 0.085], [0.763, 1.748, 1.671, 0.057], [0.855, 1.68, 1.655, 0.012]], (a, i) => i >= 2 ? '#393139' : a > 98 && !chick ? skin : chick ? feather : black, { seg: 8 });
      s.gaze(0.659, 1.766, 0.029, '#DA7635').gaze(0.664, 1.766, 0.019);
      for (let i = 0; i < 4; i++) s.lock([0.567 + i * 0.02, 1.804, 0], [0.417 + i * 0.051, 1.859, 0], 0.08, [0, 1, 0], black);
    }, { tag });
    birdLeg(b, { hip: [0, 0.801, 0.141], ankle: [-0.142, 0.353], sole: [0.03, 0], thigh: 0.155, shin: 0.068, bone: 0.037, toe: 0.202, up: bands(feather, dark), low: '#675B56', tag });
    b.muzzle = [0.85, 1.655];
  },
};

const koala: RigSpec = {
  size: 0.19, len: 0.803, young: 0.38, female: 0.84,
  plan: { run: 'bound', eat: 'hold', sit: 'haunch', sleep: ['curl', 'sternal'], stride: 0.808, tail: 'still', headDown: -0.49, look: 1.08, rear: 1.07, heave: 0.024 },
  build(b) {
    const fur = '#878891', cloud = '#C2C0BD';
    b.part('torso', null, [0, 0.287, 0], s => {
      s.hull([[-0.364, 0.296, 0.193, 0.074], [-0.286, 0.426, 0.113, 0.158], [-0.135, 0.485, 0.081, 0.194], [0.059, 0.471, 0.104, 0.171], [0.226, 0.442, 0.16, 0.126], [0.291, 0.368, 0.231, 0.075]], shade('#77757A', fur, cream, 34, 103));
      s.stamp(stripe([[-0.345, 0.26], [-0.237, 0.295], [-0.15, 0.257]], [0.034, 0.042, 0.01]), cloud);
    });
    b.part('neck', 'torso', [0.164, 0.34, 0], s => s.limb([[0.137, 0.31, 0.144], [0.244, 0.418, 0.13]], shade(fur, cloud, cream, 25, 89)));
    b.part('head', 'neck', [0.225, 0.445, 0], s => {
      s.hull([[0.136, 0.531, 0.369, 0.096], [0.232, 0.606, 0.3, 0.171], [0.347, 0.584, 0.29, 0.159], [0.43, 0.481, 0.326, 0.084]], shade('#95939B', fur, cream, 39, 92));
      s.limb([[0.394, 0.429, 0.057, 0.041], [0.431, 0.425, 0.081, 0.054], [0.464, 0.41, 0.063, 0.042], [0.48, 0.403, 0.032, 0.019]], black, { seg: 8 });
      s.orb(0.385, 0.475, 0.112, 0.0185, [0.68, 0.14, 0.72], '#6E4526', '#3A3437', 0.6);
    });
    b.pair('ear', 'head', [0.214, 0.537, 0.13], s => {
      s.leaf([0.218, 0.462, 0.117], [0.186, 0.672, 0.272], 0.222, [0.945, 0.118, 0.317], fur, cream, { foot: 0.681, broad: 0.736 });
      for (let i = 0; i < 10; i++) {
        const t = i * 0.44 - 0.95;
        s.lock([0.222, 0.565 + Math.cos(t) * 0.036, 0.198 + Math.sin(t) * 0.045], [0.194, 0.578 + Math.cos(t) * 0.115, 0.21 + Math.sin(t) * 0.12], 0.078, [1, 0.1, 0.1], cream, i % 2 ? cloud : '#E9E4D9');
      }
    }, { chiral: true });
    pawLeg(b, 'front', { x: 0.155, y: 0.288, k: 0.154, z: 0.103, top: 0.082, arm: 0.051, bone: 0.04, paw: 0.041, toes: black, claw: '#5C5558', up: fur, low: bands(fur, fur, black), toe: 1.53 });
    pawLeg(b, 'hind', { x: -0.189, y: 0.277, k: 0.155, z: 0.107, top: 0.116, arm: 0.067, bone: 0.041, paw: 0.043, toes: black, claw: '#5C5558', up: fur, low: bands(fur, fur, black), toe: 1.51, flat: true });
    b.muzzle = [0.438, 0.336];
  },
};

const tasmanian_devil: RigSpec = {
  size: 0.22, len: 0.965, young: 0.37, female: 0.85,
  plan: { run: 'bound', eat: 'gnaw', sleep: ['curl', 'side'], sit: 'dog', tail: 'sway', tailRest: 0.34, tailRun: 0.67, headDown: -0.36, stride: 0.91 },
  build(b) {
    const fur = '#30292C', rose = '#C85757';
    b.part('torso', null, [0, 0.217, 0], s => {
      s.hull([[-0.286, 0.274, 0.161, 0.061], [-0.231, 0.336, 0.111, 0.106], [-0.095, 0.342, 0.07, 0.131], [0.102, 0.368, 0.066, 0.12], [0.25, 0.301, 0.156, 0.07]], shade('#413638', fur, black));
      s.stamp(stripe([[-0.281, 0.332], [-0.231, 0.291], [-0.203, 0.249]], [0.014, 0.04, 0.008]), cream);
    });
    b.part('neck', 'torso', [0.143, 0.269, 0], s => s.limb([[0.112, 0.22, 0.136, 0.12], [0.195, 0.254, 0.138, 0.123], [0.246, 0.268, 0.113, 0.114], [0.31, 0.269, 0.094, 0.099]], (a, i) => i === 1 && a > 57 ? cream : fur));
    b.part('head', 'neck', [0.235, 0.285, 0], s => {
      s.hull([[0.195, 0.35, 0.216, 0.075], [0.274, 0.403, 0.155, 0.129], [0.363, 0.36, 0.166, 0.103], [0.455, 0.272, 0.162, 0.059], [0.496, 0.236, 0.169, 0.038]], shade(fur, black, '#633D3E'));
      s.gaze(0.383, 0.291, 0.017);
      nose(s, 0.495, 0.219, 0.03);
      for (const z of [-1, 1]) s.tube([[0.437, 0.184, z * 0.041], [0.444, 0.136, z * 0.036]], [0.013, 0.002], cream, 4);
    });
    b.part('jaw', 'head', [0.28, 0.179, 0], s => s.limb([[0.266, 0.183, 0.046, 0.081], [0.387, 0.149, 0.025, 0.06], [0.481, 0.154, 0.016, 0.029]], a => a < 61 ? rose : fur, { seg: 7 }));
    b.pair('ear', 'head', [0.251, 0.359, 0.086], s => s.leaf([0.265, 0.344, 0.08], [0.212, 0.452, 0.139], 0.11, [0.79, 0.236, 0.59], '#AD5350', rose, { foot: 0.696, broad: 0.668 }), { chiral: true });
    b.part('tail', 'torso', [-0.246, 0.232, 0], s => s.limb([[-0.232, 0.249, 0.054], [-0.381, 0.139, 0.04], [-0.494, 0.072, 0.026], [-0.603, 0.069, 0.009]], black, { seg: 6 }));
    pawLeg(b, 'front', { x: 0.136, y: 0.232, k: 0.116, z: 0.081, top: 0.082, arm: 0.041, bone: 0.028, paw: 0.034, toes: black, claw: '#6A5C58', up: fur, low: black });
    pawLeg(b, 'hind', { x: -0.154, y: 0.224, k: 0.118, z: 0.078, top: 0.09, arm: 0.046, bone: 0.03, paw: 0.032, toes: black, claw: '#6A5C58', up: fur, low: black, flat: true });
    b.muzzle = [0.49, 0.153];
  },
};

const prairie_dog: RigSpec = {
  size: 0.15, len: 0.462, young: 0.37, female: 0.95,
  sitter(c) { c.mv = 0; Object.assign(c.p, { rear: 1.16, hx: 0.12, dh: 0.04, reach: 0.57, n0: -0.5, head: -0.556, tail: -0.47, nyaw: 0.33 }); },
  plan: { run: 'bound', eat: 'hold', sit: 'upright', sleep: ['curl', 'side'], tail: 'swish', sentry: 0.62, look: 1.24, rear: 1.18, heave: 0.033, stride: 0.94, hand: [0.168, 0.101, 0.029] },
  build(b) {
    const coat = '#C48D53', tan = '#9D673E', wheat = '#F3D7A0';
    b.part('torso', null, [0, 0.116, 0], s => s.hull([[-0.177, 0.152, 0.092, 0.027], [-0.129, 0.191, 0.044, 0.067], [-0.051, 0.212, 0.028, 0.089], [0.054, 0.19, 0.042, 0.078], [0.121, 0.149, 0.078, 0.041]], shade(tan, coat, wheat, 37, 97)));
    b.part('neck', 'torso', [0.082, 0.135, 0], s => s.limb([[0.054, 0.132, 0.066], [0.129, 0.169, 0.055]], shade(tan, coat, wheat, 39, 91)));
    b.part('head', 'neck', [0.107, 0.168, 0], s => {
      s.hull([[0.085, 0.196, 0.128, 0.033], [0.126, 0.227, 0.097, 0.067], [0.181, 0.211, 0.1, 0.065], [0.22, 0.174, 0.117, 0.037], [0.239, 0.162, 0.132, 0.023]], shade(tan, coat, wheat, 22, 90));
      s.stamp(blot(0.179, 0.187, 0.024, 7, 0.038), cream, { eps: 0.002 }).gaze(0.181, 0.187, 0.014, black);
      nose(s, 0.24, 0.155, 0.012);
    });
    b.pair('ear', 'head', [0.112, 0.192, 0.049], s => s.leaf([0.118, 0.178, 0.052], [0.097, 0.213, 0.071], 0.037, [0.692, 0.247, 0.633], tan, wheat, { broad: 0.58 }), { chiral: true });
    b.part('tail', 'torso', [-0.151, 0.138, 0], s => s.limb([[-0.15, 0.135, 0.021], [-0.203, 0.095, 0.018], [-0.224, 0.085, 0.017], [-0.254, 0.091, 0.01]], bands(coat, cream, black), { seg: 5 }));
    pawLeg(b, 'front', { x: 0.069, y: 0.117, k: 0.062, z: 0.046, top: 0.036, arm: 0.019, bone: 0.014, paw: 0.015, toes: '#945E48', claw: '#3A2A24', up: coat, low: bands(coat, wheat, '#945E48') });
    pawLeg(b, 'hind', { x: -0.097, y: 0.121, k: 0.064, z: 0.048, top: 0.056, arm: 0.03, bone: 0.016, paw: 0.019, toes: '#945E48', claw: '#3A2A24', up: coat, low: bands(coat, wheat, '#945E48'), flat: true });
    b.muzzle = [0.232, 0.129];
  },
};

export const culpeo: RigSpec = fox('culpeo');
culpeo.plan = {
  ...culpeo.plan, stride:1.08, tailRun:.29,
  pose(j,c) {
    if (c.observing === undefined) return;
    const t = c.observing, low = Math.min(1,2.1*Math.sin(t*Math.PI));
    const nose = Math.cos(t*19)*low;
    j.rz[j.at('neck')] -= 1.19*low;
    j.rz[j.rig.head] += (.37+.073*Math.cos(t*46))*low;
    j.ry[j.at('neck')] += .41*nose;
    j.ry[j.rig.head] += .32*nose;
  }
};
export const WILDLIFE = { red_fox: fox('red'), fennec: fox('fennec'), arctic_fox: fox('arctic'), painted_dog, raccoon, tapir, alpaca, aardvark, crowned_crane, cassowary, emu, koala, tasmanian_devil, prairie_dog };
