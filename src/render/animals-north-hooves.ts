// Rocky Mountain bighorns and two North American deer, measured in metres.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import { hoofLeg } from './animals-limbs.ts';

const hoof='#2E2321', chalk='#FBF1DE';

/** A horn grows outwards while it circles the ear. This keeps the last
 * turn clear of the animal's face. The ridges lie across the horn. */
function curl(s:Shape,side:number) {
  const arc=(t:number):V3=>{
    const r=.207-.052*t,a=.807+5.149*t;
    return [.501+Math.cos(a)*r,1.11+Math.sin(a)*r,(.078+.196*Math.pow(t,.79))*side];
  };
  const rad=(t:number)=>.087*(1-Math.pow(t,2.53))+.008;
  const n=s.fine?13:9;
  const T=Array.from({length:n+1},(_,i)=>i/n);
  s.tube([[.587,1.147,.056*side],[.636,1.196,.069*side],...T.map(arc)],[.063,.088,...T.map(rad)],'#B48B5E',s.detail>1?7:5);
  if(!s.fine)return;
  const count=s.detail>1?23:8;
  for(let i=1;i<count;i++){
    const t=.014+.859*i/count,tick=(s.detail>1?.0031:.0066);
    s.tube([arc(t-tick),arc(t+tick)],[rad(t)+.0046,rad(t)+.006],
      (i%4?'#9A744F':'#8B6442'),s.detail>1?9:5);
  }
}

export const bighorn:RigSpec={
  size:.429,len:1.64,young:.382,female:.81,
  plan:{sleep:['sternal'],chin:.31,walkNeck:-.024,runNeck:-.21,headDown:-.41,stride:1,shy:.32,run:'bound',oneLeg:.15},
  build(b){
    const lamb=b.v.young,ram=b.v.male&&!lamb,tag=lamb?'lamb':ram?'ram':'ewe';
    const tan=lamb?'#BC8E62':ram?'#876450':'#A08062',back=lamb?'#A76C44':ram?'#674934':'#805D42',
      brown=lamb?'#814E38':ram?'#51352B':'#664331';
    b.part('torso',null,[-.047,.682,0],s=>{
      s.hull([[-.663,.794,.617,.047],[-.554,.925,.507,.158],[-.336,.993,.474,.235],[-.05,.974,.415,.254],
        [.194,1.029,.378,.249],[.409,1,.45,.203],[.547,.783,.58,.064]],
        (a,i)=>i===0||a>132?chalk:a<29?back:tan,{seg:9,soft:6});
      s.stamp(blot(-.596,.718,.18,s.detail>1?13:8,.027,.853,1.076),chalk);
      pelt(s,{n:24,close:102,both:true,keep:(x,y)=>y>.897||y<.528,flow:()=>[-1,-.53,.03],long:.095,wide:.091,tint:.18,lift:.13,seed:8});
    },{tag});
    b.part('neck','torso',[.296,.799,0],s=>{
      s.limb([[.216,.75,.21,.169],[.399,.923,ram?.214:.173,ram?.157:.122],[.576,1.092,.133,.109]],
        shade(back,tan,brown,27,138),{seg:8});
      if(ram)pelt(s,{n:20,close:96,both:true,flow:()=>[.08,-1,.01],long:.12,wide:.087,hang:.163,tint:.19});
    },{tag});
    b.part('head','neck',[.57,1.1,0],s=>{
      s.limb([[.5,1.149,.08,.075],[.613,1.107,.145,.119],[.727,1.016,.103,.079,.091],
        [.834,.934,.079,.067],[.906,.888,.054,.056],[.925,.86,.032,.037]],
        (a,i)=>i>2?chalk:a<42?brown:a>136?'#D0B089':tan,{seg:8});
      s.stamp(stripe([[.706,1.075],[.819,.967],[.882,.948]],[.003,.019,.01]),back);
      s.stamp(stripe([[.808,.865],[.881,.842],[.932,.843]],[0,.007,.004]),brown);
      s.stamp(blot(.918,.892,.027,8,.063,1.41,.76),hoof);
      s.stamp(blot(.703,1.076,.04,8,.07,1.32,.812),'#C1A48A');
      s.gaze(.705,1.078,.024,undefined,{...DOE,tilt:-.26,iris:'#93612F'});
      for(const z of [-1,1]){
        if(ram)curl(s,z);
        else {
          const t=lamb?.243:1;
          s.tube([[.621,1.19,.063*z],[.628-.073*t,1.22+.122*t,(.062+.043*t)*z],
            [.589-.212*t,1.215+.144*t,(.068+.098*t)*z]],[.041,.029*t,.004],'#82634D',5);
        }
      }
    },{tag});
    b.pair('ear','head',[.539,1.15,.084],s=>{
      s.leaf([.539,1.146,.083],[.408,1.164,ram?.224:.2],.093,[.58,.17,.613],tan,'#D5AF87',{broad:.61});
    },{chiral:true,tag});
    b.part('tail','torso',[-.612,.847,0],s=>s.limb([[-.612,.852,.038],[-.682,.801,.043],[-.708,.707,.013]],back,{seg:5}),{tag});
    const low=bands(brown,'#CFAE8A',chalk,hoof);
    hoofLeg(b,'front',{x:.322,y:.724,k:.358,z:.127,top:.171,wide:.094,arm:.075,bone:.036,hoof:.053,up:bands(tan,tan,brown),low,tag});
    hoofLeg(b,'hind',{x:-.38,y:.755,k:.394,z:.126,top:.19,wide:.105,arm:.083,bone:.037,hoof:.052,back:.137,foot:-.064,mark:s=>s.stamp(blot(-.588,.714,.188,s.detail>1?13:8,.032,.835,1.083),chalk),up:bands(tan,tan,tan,brown),low,tag});
    b.muzzle=[.941,.832];
  }
};

/** The beam on a bull elk sweeps behind the ears. A whitetail's beam
 * curls forward, with tines standing above it like the teeth of a comb. */
function rack(s:Shape,elk:boolean) {
  for(const z of [-1,1]){
    const p=(x:number,y:number,w:number):V3=>[x,y,z*w];
    const prong=(a:V3,b:V3,c:V3,r:number)=>{
      const shaft=s.detail>1||Math.abs(b[0]-(a[0]+c[0])*.5)>.045;
      if(shaft)s.tube([a,b,c],[r,r*.59,.004],'#D0AE80',4);
      else s.tube([a,c],[r,.004],'#D0AE80',4);
    };
    if(elk){
      s.tube([p(.963,1.974,.064),p(.964,2.081,.149),p(.861,2.206,.22),p(.681,2.342,.302),
        p(.436,2.443,.393),p(.168,2.559,.436),p(-.102,2.713,.441),p(-.224,2.834,.41)],
        [.039,.047,.044,.04,.036,.028,.018,.003],'#997049',5);
      prong(p(.969,2.066,.13),p(1.179,2.133,.168),p(1.316,2.312,.167),.034);
      prong(p(.871,2.189,.213),p(.986,2.359,.247),p(1.109,2.526,.248),.037);
      prong(p(.675,2.332,.294),p(.721,2.496,.339),p(.855,2.681,.349),.032);
      prong(p(.431,2.434,.388),p(.413,2.682,.448),p(.54,2.954,.454),.033);
      prong(p(.146,2.556,.426),p(.129,2.789,.47),p(.183,2.928,.441),.031);
      prong(p(-.075,2.69,.434),p(-.08,2.823,.473),p(-.041,2.96,.473),.019);
    }else{
      s.tube([p(.956,1.954,.071),p(.895,2.103,.161),p(.831,2.213,.297),p(.867,2.261,.438),
        p(1.019,2.276,.512),p(1.242,2.291,.457),p(1.47,2.352,.313)],
        [.031,.04,.041,.035,.032,.022,.004],'#AA8058',5);
      prong(p(.908,2.089,.149),p(.966,2.203,.144),p(1.037,2.311,.13),.027);
      prong(p(.885,2.258,.448),p(.835,2.452,.537),p(.91,2.645,.516),.031);
      prong(p(1.036,2.27,.487),p(1.066,2.471,.554),p(1.135,2.689,.514),.03);
      prong(p(1.231,2.289,.46),p(1.274,2.388,.496),p(1.364,2.556,.47),.024);
    }
  }
}

/** Broad, flattened palms sweep out to either side of the head. */
function giantRack(s:Shape){
  for(const z of [-1,1]){
    const p=(x:number,y:number,w:number):V3=>[x,y,z*w];
    s.tube([p(.957,1.938,.068),p(.988,2.084,.148),p(.946,2.198,.364),p(.807,2.275,.653)],
      [.059,.055,.049,.063],'#91623F',6);
    s.tube([p(.975,2.116,.215),p(1.162,2.215,.302),p(1.25,2.374,.321)],[.038,.026,.003],'#E4C195',5);
    s.foil([[p(1.013,2.206,.391),p(.848,2.174,.399),.044],
      [p(1.029,2.296,.628),p(.553,2.346,.605),.05],
      [p(1.012,2.414,.885),p(.329,2.539,.843),.042],
      [p(.921,2.577,1.096),p(.305,2.72,1.076),.029],
      [p(.701,2.735,1.27),p(.47,2.767,1.244),.014]],[0,1,-z*.41],
      ['#9C7147','#BD925F','#D7B37E','#EACD98']);
    const tine=(a:V3,b:V3,c:V3,r=.039)=>s.jointed([a,b,c],[r,r*.58,.003],'#F3DBAA',5);
    tine(p(.969,2.316,.746),p(1.145,2.467,.828),p(1.185,2.656,.815));
    tine(p(.917,2.505,1.031),p(1.108,2.692,1.123),p(1.12,2.863,1.119));
    tine(p(.735,2.644,1.185),p(.873,2.831,1.319),p(.846,3.012,1.375));
    tine(p(.531,2.718,1.219),p(.471,2.932,1.383),p(.437,3.101,1.395));
    tine(p(.357,2.652,1.034),p(.147,2.845,1.14),p(.097,3.002,1.172));
    tine(p(.387,2.516,.864),p(.153,2.623,.884),p(.045,2.776,.855));
    tine(p(.612,2.33,.657),p(.392,2.35,.633),p(.241,2.441,.579));
  }
}
function deer(elk:boolean,giant=false):RigSpec{
  return {
    size:giant?.764:elk?.633:.408,len:2.46,young:elk?.385:.36,female:elk?.785:.854,
    plan:{sleep:['sternal'],eat:elk?'graze':'browse',browse:.33,chin:.34,walkNeck:-.061,runNeck:-.244,headDown:-.42,
      stride:elk?1.152:1.06,shy:elk?.32:.45,run:elk?'gallop':'bound',tail:'sway',tailRun:elk?.29:1.968,
      pose(j,c){
        if(giant&&c.observing!==undefined){
          const t=c.observing, rise=Math.sin(Math.PI*t);
          j.rz[j.rig.head]+=.127*rise;
          j.ry[j.rig.head]+=.43*rise*Math.sin(2*Math.PI*t);
        }
        if(!elk)j.rz[j.at('tail')]-=.386*Math.max(0,c.p.ears-.32);
        if(elk&&c.act==='roar')j.rz[j.at('jaw')]-=.14*c.p.jaw;
      }
    },
    build(b){
      const calf=b.v.young,stag=b.v.male&&!calf,tag=calf?'spotted':stag?'stag':'doe';
      const sienna=calf?'#C57A3E':giant?'#C68042':elk?'#B68C5F':'#B67542', umber=calf?'#995330':giant?'#58372A':elk?'#614331':'#85452C',
        ruff=giant&&!calf?'#362622':elk&&!calf?'#4B3229':umber,face=elk&&!calf?'#724E39':sienna,
        rump=elk?'#F3D7A0':chalk, leg=elk&&!calf?'#805438':sienna;
      b.part('torso',null,[-.05,1.122,0],s=>{
        s.hull([[-.92,1.239,1.034,.065],[-.799,1.402,.886,.208],[-.544,1.498,.81,.293],[-.219,1.478,.765,.317],
          [.122,1.476,.705,.329],[.409,elk?1.558:1.496,.695,.273],[.668,1.457,.789,.201],[.793,1.225,.914,.088]],
          (a,i)=>i===0?rump:a<17?umber:a>138?(elk?'#CCA779':chalk):sienna,{seg:8,soft:5});
        if(elk){
          s.stamp(blot(-.846,1.158,.307,12,.028,1.173,1.077),rump);
          if(!calf)s.stamp([[.69,.698],[.722,1.688],[.472,1.606],[.392,1.39],[.473,1.16],[.491,.94]],'#603D2C');
        }
        if(calf){
          for(let i=0;i<(s.fine?14:7);i++){
            const x=-.676+(s.fine?.092:.184)*i;
            for(let j=0;j<(s.fine?3:1);j++){
              const y=1.395-.141*j+.031*Math.sin(i*1.442+j*.67);
              if(elk&&x<-.576)continue;
              s.stamp(blot(x+.036*(j%2),y,.024+.008*Math.cos(i*4.22+j*5),5,.162),chalk);
            }
          }
        }
      },{tag:calf?'spotted':''});
      b.part('neck','torso',[.48,1.222,0],s=>{
        const strong=stag&&elk;
        s.limb([[.383,1.125,strong?.362:.293,.224],[.563,1.322,strong?.345:.249,elk?.251:.203],
          [.758,1.58,strong?.254:.172,strong?.183:.131],[.949,1.821,.141,.109]],
          (a,i)=>a<37?ruff:elk?i===2?face:ruff:a>138&&i>0?chalk:sienna,{seg:8,soft:6});
        if(elk&&!calf)pelt(s,{n:giant?36:strong?72:44,close:giant?90:strong?252:141,both:true,seed:39,tint:.33,
          keep:(x,y)=>x>.536&&y>1.118,long:strong?.168:.105,wide:.112,
          flow:()=>[-.15,-1,.03],hang:.13,lift:.267});
      },{tag});
      b.part('head','neck',[.957,1.813,0],s=>{
        s.limb([[.845,1.882,.085,.083],[.993,1.827,.179,.145],[1.145,1.716,.131,.112,.105],
          [1.284,1.616,.103,.076,.079],[1.422,1.508,.089,.071,.067],[1.49,1.47,.041,.058]],
          (a,i)=>i===4?hoof:i===3&&a>87?(elk?'#B69370':chalk):a>141?(elk?umber:chalk):a<31?ruff:face,{seg:8});
        if(!elk){
          s.stamp(stripe([[1.224,1.633],[1.319,1.592],[1.403,1.518]],[.001,.015,.042]),'#51332A');
          s.stamp(blot(1.117,1.827,.068,8,.078,1.193,.571),chalk);
        }
        s.stamp(stripe([[1.065,1.821],[1.132,1.789],[1.237,1.71]],[.028,.052,.002]),elk?'#493027':'#583824');
        s.stamp(blot(1.444,1.513,.024,7,.09,1.38,.75),'#171419');
        s.gaze(1.116,1.803,.037,undefined,{...DOE,tilt:-.298});
        if(stag){if(giant)giantRack(s);else rack(s,elk);}
      },{tag});
      b.part('jaw','head',[1.127,1.668,0],s=>{
        s.limb([[1.077,1.708,.072,.096],[1.235,1.555,.069,.074],[1.393,1.437,.039,.056]],
          shade('#362123',elk?face:chalk,elk?face:chalk,37,104),{seg:5});
      },{tag:calf?'calf':''});
      b.pair('ear','head',[.905,1.907,.095],s=>{
        s.leaf([.905,1.901,.087],[elk?.725:.695,elk?2.071:2.112,elk?.254:.302],elk?.146:.177,
          [.76,.225,.55],ruff,elk?'#C0A288':'#EAD1AB',{broad:.497});
      },{chiral:true,tag:calf?'calf':''});
      b.part('tail','torso',[-.861,1.322,0],s=>{
        if(elk)s.limb([[-.845,1.345,.055],[-.964,1.257,.049],[-.981,1.132,.014]],bands(sienna,rump),{seg:5});
        else {
          s.limb([[-.836,1.335,.046,.068],[-.961,1.23,.08,.086],[-.993,1.093,.078,.102],[-1.04,.974,.009,.014]],
            (a,i)=>a<56&&i<2?umber:chalk,{seg:6});
          pelt(s,{n:26,both:true,long:.084,wide:.077,flow:()=>[-.174,-1,.076],hang:.217,lift:.212});
        }
      },{tag:calf?'calf':''});
      const low=bands(leg,leg,umber,hoof);
      hoofLeg(b,'front',{x:.491,y:1.068,k:.557,z:.168,top:.215,wide:.117,arm:.109,bone:.046,hoof:.071,
        up:bands(sienna,leg,leg),low,tag:calf?'calf':''});
      hoofLeg(b,'hind',{x:-.543,y:1.139,k:.597,z:.176,top:.269,wide:.16,arm:.126,bone:.046,hoof:.071,back:.166,foot:-.081,
        mark:elk?s=>s.stamp(blot(-.846,1.158,.311,11,.028,1.179,1.083),rump):undefined,
        up:bands(sienna,sienna,leg,leg),low,tag:calf?'calf':''});
      b.muzzle=[1.485,1.399];
    }
  };
}
export const irish_elk=deer(true,true),elk=deer(true),whitetail=deer(false);
