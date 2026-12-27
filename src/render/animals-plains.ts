// Steppe, tundra and forest. The rare browsers share a base skeleton,
// with individual face profiles, pelage and horn growth.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, stripe, shade, type Shape, type V3 } from './animals-rig.ts';
import { stockyLeg } from './animals-heavy.ts';
import { hoofLeg } from './animals-limbs.ts';

const dark='#2B2223', milk='#FAEDDA';

const pygmy_hippo: RigSpec = {
  size: .54, len: 1.86, young:.38, female:.93,
  plan: { bottomWalker:[1.003,.618,.074], skin:'hide', gape:.78, run:'trot', sleep:['sternal','side'], waterline:.724, swimPitch:.04,
    walkNeck:.02, headDown:-.2, tail:'still', shy:.6 },
  build(b) {
    const skin = shade('#453C41','#624D4E','#C48976',41,129), lips='#945F56';
    // High arched back with a narrow shoulder and more leg below the belly.
    b.part('torso',null,[-.06,.526,0],s => {
      s.hull([[-.757,.631,.481,.043],[-.691,.78,.37,.154],[-.488,.887,.279,.254],[-.242,.912,.212,.292],
        [.078,.898,.21,.294],[.34,.805,.281,.237],[.558,.641,.321,.165],[.65,.552,.41,.084]],skin,{seg:12});
      for (const x of [-.407,.298]) for (let i=0;i<3;i++) {
        const a=x+.03*i;
        s.stamp(stripe([[a+.009,.62],[a-.014,.484],[a,.422],[a+.045,.348]], [.001,.007,.006,.001]),'#564244');
      }
    });
    b.part('neck','torso',[.398,.54,0],s => s.limb([[.302,.57,.211,.199],[.573,.596,.164,.156],[.68,.601,.127,.124]],skin));
    b.part('head','neck',[.591,.606,0],s => {
      s.limb([[.492,.645,.076,.093],[.628,.653,.131,.132],[.743,.619,.118,.147],[.85,.558,.076,.106],
        [.96,.529,.084,.136],[1.026,.506,.063,.116],[1.055,.474,.032,.08]], (a,i) => i>3 && a>92 ? lips : a<41 ? '#453C41' : a>129 ? '#C48976' : '#624D4E',{seg:11});
      for (const z of [-1,1]) {
        s.limb([[.958,.576,.03,.031],[.994,.602,.026,.026],[1.008,.601,.013,.014]],'#543F43',{seg:7,z:z*.069});
        s.stud([1.003,.618,z*.074],[.68,.8,z*.14],.012,.004,dark);
      }
      s.stamp(blot(.723,.681,.045,10,.05,1.23,.87),'#362B2B');
      s.stamp(stripe([[.632,.694],[.714,.732],[.769,.715]],[.001,.013,.002]),'#917071');
      s.stamp(stripe([[.802,.476],[.948,.459],[1.061,.449]],[.001,.016,.009]),'#34242B');
      if(s.fine){
        const whiskers=s.roots(s.detail>1?47:18,29,({at:[x,y]})=>x>.895&&y>.474&&y<.536);
        for(const {at,out,odd} of whiskers){
          const [x,y,z]=at;
          s.stud(at,out,.0023+.0021*odd,.0019,odd>.38?'#9D7562':'#422A30',{sides:5});
          if(s.detail>1&&odd>.44)s.jointed([at,[x+out[0]*.016+.009,y-.013,z+.011*out[2]],
            [x+out[0]*.025+.013,y-.019-.008*odd,z+.019*out[2]]],[.0014,.0008,.00029],'#BA9A88',3);
        }
      }
      s.gaze(.726,.68,.025,undefined,DOE);
    });
    b.part('jaw','head',[.683,.531,0],s => {
      s.limb([[.642,.51,.068,.092],[.788,.468,.049,.097],[.928,.424,.037,.119],[1.038,.422,.031,.098]],bands('#614447',lips,'#A57060'));
      for (const z of [-1,1]) s.limb([[.985,.44,.012],[1,.497,.005]],milk,{z:z*.09,seg:5});
    });
    b.pair('ear','head',[.6,.737,.087],s => s.leaf([.611,.735,.084],[.58,.818,.16],.079,[.8,.18,.26],'#473740',lips,{cup:.019,broad:.65}),{chiral:true});
    b.part('tail','torso',[-.713,.63,0],s => s.limb([[-.68,.656,.037,.036],[-.788,.519,.024,.028],[-.803,.368,.014,.037]],'#4A3436'));
    const legs={back:'#483C43',hide:'#5B4648',shade:'#6A4E4E',fold:'#554046',sole:'#392F34',toes:'#94756B'};
    stockyLeg(b,'front',legs,[.383,.422,.16,.354,.212,.402,.087],'hippo');
    stockyLeg(b,'hind',legs,[-.462,.468,.165,-.536,.238,-.483,.091],'hippo');
    b.muzzle=[1.052,.433];
  },
};


// A dense winter coat hangs in layers, with openings around the shins.
function ox(yak:boolean):RigSpec {
  const coat=yak ? '#3C302C':'#5D4032', darkFur=yak?'#231B19':'#362524', fore=yak?'#543F34':'#9B7650';
  const winter=yak?'#A07954':'#D6BC94';
  return {
    size:yak?.82:.65, len:2.46, young:.43, female:yak?.77:.83,
    plan:{sleep:['sternal'],chin:.36,walkNeck:yak?-.12:-.22,runNeck:.07,headDown:-.28,tail:yak?'swish':'still',heave:.03,stride:1.15},
    build(b) {
      const k=b.v.young?.21:b.v.male?1:.73;
      const tag=b.v.young?'calf':b.v.male?'bull':'cow';
      b.part('torso',null,[-.09,.79,0],s=>{
        s.hull([[-1.034,.928,.663,.11],[-.914,1.167,.384,.256],[-.581,1.325,.253,.386],[-.279,1.33,.265,.442],
          [.129,1.4,.23,.436],[.384,yak?1.56:1.398,.259,.395],[.631,1.331,.36,.314],[.768,1.09,.49,.218]],
          (a,i)=> a<39 ? (!yak && i>=1 && i<=3 ? '#98714D':fore):a<95?coat:darkFur,{seg:10,square:.8});
        const count = s.fine ? 49 : 17;
        for (const side of [-1,1]) for(let i=0;i<count;i++) {
          const f=i/(count-1), x=-.929+f*1.581;
          const r=Math.max(.12,1-3.09*(f-.539)**2);
          const a=Math.sin(i*71.7), z=(.181+.284*r)*side;
          const h=(yak?.198:.287)+.097*(1-r)+.044*a+.044*Math.cos(i*9.41);
          s.lock([x,.865+.19*Math.sin(i*31.2),z*.805],[x-.073+.054*a,h,z*(.93+.107*Math.cos(i*5.32))],s.fine?.178:.263,
            [0,-.15,side],i%5===0?fore:coat,i%5===0?coat:darkFur);
        }
      });
      b.part('neck','torso',[.459,1.045,0],s=>{
        s.limb([[.274,1.081,.381,.298],[.562,1.137,.362,.291],[.788,1.02,.291,.263],[.897,.982,.224,.212]],shade(coat,darkFur,coat));
        for(const side of [-1,1]) for(let i=0;i<12;i++) {
          const f=i/11;
          s.lock([.46+.298*f,.988,.19*side],[.438+.279*f,.26+f*.162+.052*Math.cos(i*17),(.35-.135*f)*side],.148,[.1,0,side],coat,darkFur);
        }
      });
      b.part('head','neck',[.825,1.01,0],s=>{
        s.limb([[.723,1.057,.186,.19],[.904,1.01,.269,.229],[1.081,.898,.244,.203],[1.241,.71,.16,.137],
          [1.306,.627,.131,.135],[1.367,.561,.073,.119]],(a,i)=>i>3?'#655754':a<44?fore:darkFur,{seg:11});
        s.stamp(blot(1.356,.64,.027,8,.07,1.48,.81),'#201B1A');
        s.stamp(stripe([[1.217,.528],[1.309,.494],[1.40,.527]],[0,.017,.01]),'#1D1416');
        s.stamp(blot(1.084,.983,.058,9,.1,1.34,.72),fore);
        s.gaze(1.084,.979,.032,undefined,{iris:DOE.iris});
        for(const side of [-1,1]) {
          const horn:V3[]=yak ? [[.896,1.163,.149],[.83,1.24,.349],[.701,1.34,.535],[.682,1.54,.61],[.768,1.707,.593],[.883,1.819,.511]]
            :[[.931,1.241,.047],[.925,1.242,.214],[.934,1.109,.335],[.944,.921,.419],[1.037,.838,.489],[1.172,.891,.52],[1.245,1.026,.476]];
          s.tube(horn.map(([x,y,z])=>[.911+(x-.911)*k,1.161+(y-1.161)*k,side*(.149+(z-.149)*k)]),
            (yak?[.097,.081,.067,.049,.027,.004]:[.114,.131,.089,.059,.04,.019,.002]).map(x=>x*Math.sqrt(k)),yak?'#ABA08B':'#DDC49C',8);
          for(let i=0;i<(s.fine?11:5);i++) {
            const x=.702+i*.026,y=.681+.111*Math.cos(i*7.31);
            s.lock([x,.93,.168*side],[x-.078,y-.214,.17*side],.136,[.42,.02,side],coat,darkFur);
          }
        }
        for(let j=-5;j<=5;j++) s.lock([.92,1.249,.022*j],[1.134,1.067+.046*Math.cos(j*2),.032*j],.112,[1,.3,0],fore,coat);
      },{tag});
      b.pair('ear','head',[.837,1.124,.214],s=>s.leaf([.854,1.12,.218],[.686,1.173,.37],.145,[.64,.15,.66],darkFur,fore,{cup:.047}),{chiral:true});
      b.part('tail','torso',[-.937,.969,0],s=>{
        s.limb([[-.918,1.018,.064],[-1.043,.824,.047],[-1.065,yak?.444:.683,.065]],darkFur);
        if(yak) for(let j=-5;j<=5;j++) s.lock([-1.042,.71,j*.009],[-1.22+.114*Math.cos(j*7.6),.193+.044*Math.sin(j*3),j*.016],.149,[.4,.06,1],coat,darkFur);
      });
      const low=bands(yak?darkFur:winter,yak?coat:winter,fore,dark);
      hoofLeg(b,'front',{x:.445,y:.73,k:.331,z:.231,top:.24,arm:.119,bone:.061,hoof:.09,up:coat,low,plain:true});
      hoofLeg(b,'hind',{x:-.616,y:.826,k:.391,z:.221,top:.289,arm:.146,bone:.063,hoof:.094,up:coat,low,plain:true,back:.142,foot:-.04});
      b.muzzle=[1.391,.52];
    }
  };
}

type Steppe = 'caribou'|'markhor'|'saiga'|'impala';
/** The beam starts just above the eye on all four species. */
function crown(s:Shape,kind:Steppe,male:boolean) {
  if(!male && (kind==='impala'||kind==='saiga')) return;
  const base:V3 = [.577,1.133,.05], scale=male?1:kind==='caribou'?.61:.344;
  const horn=(p:V3[],r:number[],col:string,n=5) => {
    for(const side of [-1,1]) s.tube(p.map(([x,y,z])=>[base[0]+(x-base[0])*scale,base[1]+(y-base[1])*scale,side*(base[2]+(z-base[2])*scale)]),
      r.map(q=>q*Math.sqrt(scale)),col,n);
  };
  if(kind==='caribou') {
    const ivory='#D6AE83';
    horn([base,[.556,1.248,.091],[.421,1.377,.176],[.242,1.473,.261],[.2,1.61,.304],[.29,1.757,.343],[.489,1.858,.365]],
      [.037,.034,.029,.028,.028,.025,.006],'#976D4D');
    for(const [x,y,z,w,h] of [[.552,1.245,.085,.237,-.027],[.493,1.317,.125,.22,.08],[.223,1.532,.275,.152,.126],[.209,1.633,.318,-.055,.171],
      [.266,1.733,.34,.012,.192],[.338,1.79,.35,.061,.164],[.401,1.826,.36,.107,.083]]) {
      horn([[x,y,z],[x+w*.6,y+h*.53,z+.022],[x+w,y+h,z+.03]],[.024,.019,.003],ivory);
    }
    for(let j=0;j<3;j++) horn([[.727+j*.025,1.222,.106],[.769+j*.022,1.274+.019*j,.101]],[.018,.003],ivory);
  } else if(kind==='markhor') {
    const line:V3[]=[], radii:number[]=[];
    for(let i=0;i<=19;i++){
      const f=i/19, r=.051*Math.sin(f*2.92+.14), a=f*13.61;
      line.push([.577+Math.sin(a)*r-.25*f,1.133+.823*f,.051+.265*f-Math.cos(a)*r]);
      radii.push(.003+.063*(1-f**1.5));
    }
    horn(line,radii,'#79614B',6);
  } else if(kind==='impala') {
    horn([base,[.533,1.271,.092],[.434,1.432,.186],[.44,1.53,.24],[.497,1.605,.242],[.567,1.69,.175]],
      [.031,.029,.027,.018,.012,.003],dark,7);
    if(s.fine) for(let j=1;j<9;j++){
      const t=j/10, x=.567-.127*t, y=1.148+.263*t,z=.051+.117*t;
      horn([[x,y,z],[x-.004,y+.006,z+.004]],[.032,.033],'#594940',5);
    }
  } else {
    horn([base,[.55,1.218,.069],[.505,1.319,.101],[.523,1.419,.149],[.603,1.502,.168]],
      [.039,.038,.033,.024,.004],'#DAC093',7);
  }
}

function steppe(kind:Steppe):RigSpec {
  const deer=kind==='caribou', goat=kind==='markhor', impala=kind==='impala', saiga=kind==='saiga';
  const coat=deer?'#725142':goat?'#8C7461':impala?'#C37131':'#CA965D';
  const top=deer?'#49312A':goat?'#59483D':impala?'#9A4821':'#BA864F';
  const neck=deer?'#DCC8A5':goat?'#A88E71':coat, belly=goat?'#C2AD8E':milk;
  const lean=impala?.86:deer?1.17:goat?1.08:1;
  const socks=deer||goat?bands(top,dark,coat,dark):bands(coat,'#E1B278',milk,dark);
  return {
    size:{caribou:.57,markhor:.41,saiga:.34,impala:.35}[kind],len:1.48,young:.41,female:goat?.77:deer?.82:.91,
    plan:{sleep:['sternal'],chin:.31,walkNeck:saiga?-.17:-.08,runNeck:-.17,headDown:-.43,shy:saiga?.6:.42,stride:impala?1.29:1.09},
    build(b) {
      const beard=goat&&b.v.male&&!b.v.young, tag=b.v.young?'calf':b.v.male?'male':'female';
      b.part('torso',null,[-.034,.688,0],s=>{
        const low=impala?.481:saiga?.4:.413;
        s.hull([[-.548,.772,.592,.041],[-.479,.876,.537,.123*lean],[-.323,.902,low+.048,.171*lean],
          [-.049,.873,low,.191*lean],[.183,.91,low-.021,.183*lean],[.328,.908,.46,.13*lean],[.432,.778,.551,.071]],
          (a,i)=>i===0&&!goat?milk:a<26?top:a>115?belly:coat,{seg:10});
        if (impala) {
          s.stamp(stripe([[-.502,.862],[-.443,.798],[-.433,.671],[-.465,.528]],[.006,.035,.028,.008]),dark);
          s.stamp(stripe([[-.29,.598],[-.015,.566],[.256,.581]],[.009,.068,.016]),'#DFA658');
        }
        if(deer) s.stamp(stripe([[-.477,.523],[-.253,.509],[.008,.469],[.258,.516]],[.05,.088,.047,.007]),milk);
      });
      b.part('neck','torso',[.272,.736,0],s=>{
        const thick=deer||goat;
        s.limb([[.17,.676,thick?.221:.166,.138*lean],[.365,.884,thick?.163:.132,.103*lean],[.55,1.075,.093,.073]],
          shade(top,neck,deer?milk:belly,29,132),{seg:8});
        if(thick) for (let j=0;j<9;j++) {
          const x=.357+j*.032,y=.791+j*.037;
          for (const z of [-1,1]) s.lock([x,y,.065*z],[x-.072,y-.2-.034*Math.sin(j*6.7),z*.082],.117,[1,.21,.62*z],neck,deer?milk:top);
          if(goat) s.lock([x-.12,y+.16,.017],[x-.249,y+.265,.02],.117,[0,.5,1],top,coat);
        }
      });
      b.part('head','neck',[.541,1.061,0],s=>{
        const chin=saiga?.897:.881;
        s.limb([[.478,1.094,.043,.05],[.555,1.075,.108,.088],[.651,1.006,.093,.079],[.733,.942,.065,.051],[.801,chin,.057,.052],[.829,chin-.021,.032,.044]],
          (a,i)=>i>3&&!saiga?dark:a<33?top:a>124?belly:coat,{seg:9});
        s.stamp(stripe([[.529,1.09],[.637,1.083],[.706,1.04]],[.005,.024,.003]),belly);
        s.stamp(stripe([[.641,1.035],[.7,.972],[.761,.915]],[.028,.016,.003]),goat?dark:top);
        if (saiga) {
          // Long, inflated nasal passage, with downward-pointing nostrils.
          s.limb([[.66,1.025,.069,.058],[.751,1.002,.088,.068],[.837,.955,.083,.075],[.871,.887,.059,.059],[.863,.837,.031,.04]],
            shade('#D5A77B','#D0A079','#A96545'),{seg:9});
          for(const side of [-1,1]) s.stud([.879,.857,.033*side],[.64,-.55,.429*side],.019,.007,'#3A2522',{long:1.49,sides:9});
        } else {
          s.stamp(blot(.82,.89,.011,7,.1,1.27,.76),'#120F0E');
          s.stamp(stripe([[.693,.884],[.764,.866],[.808,.851]],[.002,.008,.005]),dark);
        }
        s.gaze(.636,1.038,.021,undefined,{...DOE,tilt:-.35});
        if(beard) for(let j=0;j<10;j++) {
          const x=.657+j*.013;
          for(const z of [-1,1]) s.lock([x,.929,.034*z],[x-.109,.559+.063*Math.sin(j*8),.052*z],.072,[.39,0,z],top,dark);
        }
        if(!b.v.young)crown(s,kind,b.v.male);
      },{tag});
      b.pair('ear','head',[.5,1.086,.069],s=>s.leaf([.516,1.09,.065],[.417,impala?1.223:1.158,impala?.254:.184],
        goat?.089:.114,[.83,.08,.53],top,belly,{cup:.031,broad:.49}),{chiral:true});
      b.part('tail','torso',[-.505,.766,0],s=>{
        if(impala) s.limb([[-.49,.816,.041],[-.565,.734,.036],[-.603,.613,.031],[-.584,.487,.014]],shade(dark,milk,milk));
        else s.limb([[-.487,.791,.043],[-.567,.722,.053],[-.588,.652,.025]],bands(coat,belly));
      });
      hoofLeg(b,'front',{x:.291,y:.638,k:.327,z:.097*lean,top:.111*lean,arm:.055*lean,bone:.023*lean,hoof:.039*lean,up:coat,low:socks,plain:deer||goat});
      hoofLeg(b,'hind',{x:-.32,y:.704,k:.352,z:.1*lean,top:.153*lean,arm:.076*lean,bone:.025*lean,hoof:.042*lean,up:coat,low:socks,plain:deer||goat,back:.11,foot:-.067});
      b.muzzle=[saiga?.871:.829,.846];
    }
  };
}

export const PLAINS = { pygmy_hippo, yak:ox(true), musk_ox:ox(false),
  caribou:steppe('caribou'), markhor:steppe('markhor'), saiga:steppe('saiga'), impala:steppe('impala') };
