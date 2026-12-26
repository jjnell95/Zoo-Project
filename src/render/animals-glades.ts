// The woodland buck, a desert grazer and a river browser.
// Measurements in metres with the nose along the positive x axis.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const ink='#271E1C', hoof='#3D302B', cream='#FFF3DA', sides=[-1,1] as const;

// Two rounded tines below a blade whose trailing edge is scalloped.
// The beam has to clear the ears when they swivel back.
function palm(s:Shape){
  for(const side of sides){
    const p=(x:number,y:number,z:number):V3=>[x,y,side*z];
    const burr='#80573E',beam='#9E734F',antler='#C0956B',tip='#DFBE90';
    s.tube([p(.694,1.399,.064),p(.657,1.505,.101),p(.566,1.596,.163),p(.428,1.72,.25)],
      [.037,.03,.028,.04],beam,6);
    s.tube([p(.673,1.467,.091),p(.727,1.51,.093),p(.814,1.617,.137)],[.024,.017,.002],antler,5);
    s.tube([p(.542,1.617,.177),p(.564,1.68,.189),p(.605,1.779,.195)],[.022,.015,.0019],antler,5);
    s.foil([
      [p(.522,1.655,.197),p(.461,1.622,.199),.023],
      [p(.481,1.749,.23),p(.359,1.664,.249),.025],
      [p(.461,1.812,.273),p(.262,1.719,.293),.02],
      [p(.41,1.888,.31),p(.204,1.798,.329),.016],
      [p(.393,1.966,.337),p(.234,1.878,.35),.011],
      [p(.347,2.022,.348),p(.251,1.945,.353),.006]
    ],[.08,.22,side],[beam,beam,antler,antler,tip],[burr,beam,beam,antler,antler]);
    const point=(a:V3,b:V3,c:V3,r:number)=>s.detail>1
      ?s.tube([a,b,c],[r,r*.62,.0017],tip,4)
      :s.jointed([a,b,c],[r,r*.62,.0017],tip);
    point(p(.417,1.682,.23),p(.322,1.637,.27),p(.255,1.653,.312),.021);
    point(p(.311,1.74,.277),p(.224,1.681,.322),p(.131,1.686,.366),.021);
    point(p(.263,1.794,.31),p(.181,1.771,.341),p(.093,1.817,.35),.022);
    point(p(.258,1.875,.345),p(.182,1.856,.366),p(.128,1.906,.389),.018);
    point(p(.288,1.935,.35),p(.243,1.985,.372),p(.188,2.017,.41),.017);
    point(p(.332,1.981,.339),p(.326,2.044,.354),p(.367,2.1,.381),.022);
  }
}

export const fallow_deer: RigSpec = {
  size:.446,len:1.826,young:.358,female:.847,
  plan:{sleep:['sternal'],eat:'graze',chin:.38,walkNeck:-.051,runNeck:-.31,headDown:-.44,shy:.44,
    stride:1.129,run:'bound',tail:'sway',tailRun:1.26},
  build(b){
    const fawn=b.v.young,buck=b.v.male&&!fawn,tag=fawn?'fawn':buck?'buck':'doe';
    const fur=fawn?'#CE8545':buck?'#A86539':'#BD7543',dark=buck?'#6C412A':'#885332',gold='#D99C62';
    b.part('torso',null,[-.028,.871,0],s=>{
      s.hull([[-.708,.944,.747,.062],[-.633,1.079,.626,.153],[-.416,1.155,.606,.214],
        [-.247,1.122,.557,.234],[-.031,1.083,.524,.231],[.292,1.114,.53,.198],
        [.48,1.051,.591,.152],[.586,.877,.657,.093]],
        (a,i)=>a<12?ink:a>137?cream:a>117?gold:i===0?cream:fur,{seg:10,soft:5});
      // White rump shield framed by two dark bars.
      s.stamp(blot(-.685,.816,.198,9,.03,.58,1.2),cream);
      s.stamp(stripe([[-.689,1.054],[-.614,1.028],[-.575,.936],[-.577,.814],[-.614,.684]],
        [.017,.026,.028,.018,.001]),dark);
    },{tag});
    b.part('neck','torso',[.364,.93,0],s=>{
      s.limb([[.305,.857,.245,.163],[.461,.982,buck?.224:.185,.136],
        [.555,1.176,buck?.159:.119,.109],[.678,1.35,.114,.083]],(a,i)=>a>142&&i>0?cream:a<42?dark:fur,{seg:8});
      if(buck)pelt(s,{both:true,seed:817,n:22,far:6,close:143,long:.083,wide:.037,hang:.28,lift:.22,
        keep:(x,y)=>y<1.187&&x>.525,flow:()=>[-.14,-1,0],tint:.12,color:dark});
    },{tag});
    b.part('head','neck',[.68,1.339,0],s=>{
      s.limb([[.593,1.374,.06,.069],[.713,1.346,.127,.102],[.833,1.268,.107,.08,.069],
        [.951,1.171,.081,.061],[1.027,1.131,.067,.059],[1.058,1.125,.043,.049]],
        (a,i)=>i===4?ink:a>123?cream:a<26?dark:fur,{seg:9});
      s.stamp(stripe([[.754,1.334],[.831,1.334],[.93,1.262]],[.012,.023,.001]),'#EEC18A');
      s.stamp(blot(.825,1.291,.042,7,.052,1.36,.938),'#70412B');
      s.stamp(blot(1.041,1.14,.016,7,.05,1.22,.81),'#140F10');
      s.gaze(.818,1.296,.026,undefined,{...DOE,tilt:-.306});
      if(buck)palm(s);
    },{tag});
    b.part('jaw','head',[.832,1.221,0],s=>{
      s.limb([[.771,1.233,.058,.081],[.904,1.129,.052,.057],[1.009,1.068,.029,.045]],
        shade(ink,cream,cream,26,123),{seg:6});
    });
    b.pair('ear','head',[.633,1.4,.069],s=>{
      s.leaf([.633,1.4,.069],[.468,1.497,.222],.115,[.718,.263,.43],dark,'#E3BD88',{broad:.48,cup:.036});
    },{chiral:true,tag});
    b.part('tail','torso',[-.656,.97,0],s=>{
      s.limb([[-.652,1.016,.031,.042],[-.724,.941,.042,.048],[-.762,.817,.036,.056],
        [-.773,.732,.025,.04],[-.776,.698,.01,.008]],a=>a<57?ink:cream,{seg:6});
    });
    const low=bands(gold,'#E4B07A','#E4C18B',hoof);
    hoofLeg(b,'front',{x:.347,y:.861,k:.414,z:.111,top:.138,wide:.093,arm:.077,bone:.033,hoof:.049,
      up:bands(fur,fur,gold),low,tag});
    hoofLeg(b,'hind',{x:-.439,y:.842,k:.468,z:.131,top:.194,wide:.114,arm:.089,bone:.034,hoof:.052,
      back:.131,foot:-.057,mark:s=>s.stamp(blot(-.651,.774,.168,8,.05,.597,1.146),cream),up:bands(fur,fur,fur,gold),low,tag});
    b.muzzle=[1.044,1.065];
  }
};

// In the addax both sexes carry a long screw-shaped horn. Start each
// helix on the outside so that the first turn clears the skull.
function screws(s:Shape,bull:boolean){
  const n=s.detail>1?39:s.fine?18:11;
  for(const side of sides){
    const pts:V3[]=[],radii:number[]=[];
    const stem=(t:number):V3=>{
      const r=.053*Math.sin(Math.PI*(.079+t*.881)),a=t*2*Math.PI*(bull?2.14:1.84);
      return [.799-t*(bull?.471:.349)+r*Math.sin(a),1.454+t*(bull?.826:.671)+r*.37*Math.sin(a),
        side*(.073+.272*t+r*Math.cos(a))];
    };
    for(let i=0;i<=n;i++){
      pts.push(stem(i/n));
      radii.push((bull?.038:.032)*(1-(i/n)**1.56)+.001);
    }
    // Forty stations already describe the spiral at wildlife distance.
    s.tube(pts,radii,shade('#665044','#433531','#281F1F'),5,2);
    if(s.detail>1)for(let i=1;i<17;i++){
      const t=.053+i*.028,r=(bull?.038:.032)*(1-t**1.56);
      s.jointed([stem(t),stem(t+.008),stem(t+.014)],[r,r+.004,r],'#6B5646',8);
    }
  }
}
export const addax:RigSpec={
  size:.525,len:1.98,young:.353,female:.923,
  plan:{sleep:['sternal'],eat:'graze',run:'gallop',stride:1.11,shy:.267,
    headDown:-.49,walkNeck:-.046,runNeck:-.221,chin:.345},
  build(b){
    const calf=b.v.young,bull=b.v.male&&!calf,tag=calf?'calf':bull?'bull':'cow',
      sand=calf?'#D0A36E':'#E1CFAB',neck=calf?'#BB8356':'#B2906C',face=calf?'#B17A53':'#815F48',
      pale='#F8EACE',beard='#674733';
    b.part('torso',null,[-.043,.885,0],s=>{
      s.hull([[-.787,1.014,.762,.076],[-.679,1.163,.637,.169],[-.478,1.228,.574,.249],
        [-.23,1.19,.505,.286],[.052,1.166,.493,.267],[.337,1.205,.516,.221],
        [.502,1.129,.614,.164],[.616,.941,.688,.073]],
        (a,i)=>i===0||a>114?pale:a<45?sand:calf?sand:'#EBDAB8',{seg:9,soft:6});
      s.stamp(stripe([[-.658,.767],[-.256,.633],[.184,.642],[.455,.751]],
        [.009,.031,.023,.002]),pale);
    },{tag});
    b.part('neck','torso',[.424,.944,0],s=>{
      s.limb([[.289,.883,.265,.176],[.498,1.065,.225,.167],[.64,1.234,.158,.117],[.78,1.391,.117,.093]],
        (a,i)=>a>136?beard:i===0?sand:neck,{seg:8});
      // A pendant fringe along the fore-neck.
      if(!calf)pelt(s,{n:52,far:9,close:221,seed:76,long:.127,wide:.052,hang:.41,lift:.37,tint:.223,
        flow:()=>[-.16,-1,0],color:beard,keep:(x,y)=>x>.529&&y<1.211&&x>.627*(y-1)+.662,both:true});
    },{tag});
    b.part('head','neck',[.786,1.397,0],s=>{
      s.limb([[.706,1.444,.079,.071],[.819,1.387,.145,.123],[.952,1.282,.118,.086,.084],
        [1.055,1.175,.082,.068],[1.139,1.122,.073,.068],[1.182,1.115,.045,.05]],
        (a,i)=>i===4&&a<108?hoof:a>119?pale:face,{seg:8});
      // The two arms of the white chevron meet across the nose.
      s.stamp(stripe([[.851,1.48],[.937,1.429],[.982,1.352],[1.022,1.29]],[.008,.041,.055,.046]),cream);
      s.stamp(stripe([[.918,-.103],[.998,-.049],[1.024,0],[.998,.049],[.918,.103]],
        [.012,.041,.048,.041,.012]),cream,{from:'top'});
      s.stamp(stripe([[.837,1.316],[.922,1.296],[1.047,1.257]],[.014,.039,.001]),pale);
      s.stamp(blot(1.147,1.149,.017,7,.06,1.27,.82),ink);
      s.gaze(.925,1.369,.025,undefined,{...DOE,tilt:-.379});
      if(calf)return;
      pelt(s,{n:41,far:9,close:148,both:true,seed:83,long:.074,wide:.038,hang:.172,lift:.66,
        color:'#382B29',own:true,flow:()=>[-1,.44,0],keep:(x,y)=>y>1.459&&x<.887});
      screws(s,bull);
    },{tag});
    b.part('jaw','head',[.938,1.204,0],s=>{
      s.limb([[.862,1.257,.067,.08],[1.011,1.114,.047,.051],[1.129,1.057,.028,.054]],
        shade(beard,pale,cream),{seg:6});
    });
    b.pair('ear','head',[.739,1.439,.077],s=>{
      s.leaf([.739,1.439,.077],[.579,1.533,.258],.094,[.65,.46,.6],neck,cream,{broad:.527});
    },{chiral:true,tag});
    b.part('tail','torso',[-.726,1.03,0],s=>{
      s.limb([[-.688,1.068,.047],[-.793,.929,.034],[-.822,.714,.021],[-.857,.647,.041],[-.866,.525,.008]],
        bands(sand,pale,beard,ink),{seg:6});
    },{tag});
    const low=bands(pale,pale,'#CAAF88',hoof);
    hoofLeg(b,'front',{x:.361,y:.871,k:.427,z:.129,top:.144,wide:.112,arm:.085,bone:.036,hoof:.068,
      up:bands(sand,sand,pale),low,tag});
    hoofLeg(b,'hind',{x:-.471,y:.889,k:.462,z:.137,top:.213,wide:.128,arm:.092,bone:.038,hoof:.068,
      back:.128,foot:-.058,up:bands(sand,sand,pale),low,tag});
    b.muzzle=[1.17,1.046];
  }
};

// Baird's tapir has a long, pale throat and a cream edge to the ears.
// Calves wear broken stripes that give way to spots at the shoulders.
export const bairds_tapir: RigSpec = {
  size:.615,len:2.208,young:.341,female:1.072,
  plan:{walk:'amble',run:'gallop',eat:'browse',sleep:['side','sternal'],wade:true,
    tail:'still',skin:'hide',headDown:-.547,waterline:.785,walkNeck:-.128,chin:.6},
  build(b){
    const calf=b.v.young,tag=calf?'calf':'adult',fur=calf?'#884F2B':'#514039',ridge=calf?'#6E4127':'#40312E',
      chin=calf?'#EDBD85':'#BEA389',dark='#382929',lip=calf?'#A2765B':'#916F64';
    b.part('torso',null,[-.038,.693,0],s=>{
      s.hull([[-.859,.854,.547,.119],[-.766,1.014,.408,.272],[-.558,1.121,.337,.366],
        [-.278,1.157,.285,.396],[-.045,1.121,.264,.403],[.209,1.066,.289,.347],
        [.443,1.042,.343,.306],[.636,.917,.426,.23],[.707,.782,.526,.125]],
        shade(ridge,fur,calf?'#A26C44':'#735A4D'),{seg:10,soft:7});
      if(calf){
        for(let j=0;j<4;j++){
          const y=.465+.162*j,m=-.44+.13*j;
          s.stamp(stripe([[-.735,y+.026],[-.57,y+.057],[m,y+.008]],[.012,.041,.024]),cream);
          s.stamp(stripe([[m+.067,y+.023],[m+.206,y-.006],[.388,y-.034]],[.009,.041,.018]),'#F3D5A0');
          for(let i=0;i<3;i++){
            s.stamp(blot(.273+i*.096,y-.112+.044*Math.sin(i*5+j),.026,5,.117,1.34,.81),cream);
          }
        }
      }else pelt(s,{n:0,close:349,seed:75,long:.04,wide:.033,hang:.13,lift:.146,flow:()=>[-1,-.7,0],
        color:fur,tint:.16,both:true});
    },{tag});
    b.part('neck','torso',[.437,.711,0],s=>{
      s.limb([[.347,.67,.318,.249],[.546,.771,.292,.252],[.746,.818,.251,.21],[.869,.811,.192,.183]],
        a=>a>121?chin:a<42?ridge:fur,{seg:9});
      s.stamp(stripe([[.801,.686],[.697,.605],[.593,.515],[.499,.474]],[.029,.094,.092,.012]),chin);
    },{tag});
    b.part('head','neck',[.738,.852,0],s=>{
      s.limb([[.626,.837,.213,.172],[.8,.836,.218,.202],[.934,.795,.177,.172],
        [1.043,.729,.141,.131],[1.147,.658,.098,.115]],(a,i)=>a>108?chin:i>=3?lip:fur,{seg:9});
      s.stamp(stripe([[.782,.776],[.89,.771],[.965,.726],[1.135,.643]],
        [.011,.043,.047,.007]),chin);
      s.stamp(blot(.934,.83,.058,8,.081,1.21,.85),dark);
      s.gaze(.924,.84,.027,undefined,{iris:'#8A5835',lid:ink,fold:'#806351',tilt:-.256});
    },{tag});
    b.part('jaw','head',[.908,.649,0],s=>{
      s.limb([[.832,.661,.068,.127],[1.018,.584,.07,.104],[1.159,.562,.036,.076]],
        shade(dark,chin,chin),{seg:6});
    },{tag});
    b.pair('ear','head',[.692,.977,.112],s=>{
      s.leaf([.691,.956,.101],[.652,1.209,.233],.175,[.83,.09,.57],cream,dark,{broad:.639,cup:.048});
      s.leaf([.692,.952,.111],[.657,1.184,.221],.166,[.83,.09,.57],ridge,dark,{broad:.636,cup:.066});
    },{chiral:true,tag});
    b.part('trunk','head',[1.072,.724,0],s=>{
      s.limb([[1.012,.743,.123,.137],[1.137,.708,.127,.124],[1.227,.663,.104,.111],
        [1.282,.576,.088,.092],[1.299,.499,.074,.084],[1.326,.463,.067,.081]],
        (a,i)=>i===4?dark:a>109?lip:fur,{seg:8});
      for(const z of sides){
        s.stud([1.337,.449,z*.035],[.646,-.754,z*.09],.025,.012,'#211819',{sides:10,long:1.2});
      }
    },{tag});
    b.part('tail','torso',[-.827,.762,0],s=>{
      s.limb([[-.805,.803,.039],[-.868,.755,.034],[-.906,.641,.015]],ridge,{seg:5});
    },{tag});
    for(const side of ['front','hind'] as const){
      const front=side==='front';
      hoofLeg(b,side,{x:front?.409:-.548,y:.713,k:.305,z:.188,top:front?.166:.207,wide:.138,arm:.106,
        bone:.071,hoof:.093,up:fur,low:bands(fur,ridge,'#5E4B44'),nails:'#A88B70',nailCount:front?4:3,tag});
    }
    b.muzzle=[1.303,.476];
  }
};
