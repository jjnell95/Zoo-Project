// River banks and tropical forest clearings.
import { elephantRig } from './animals-elephants.ts';
import { bands, blot, DOE, shade, stripe, type Shape } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { hoofLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

export const forest_elephant=elephantRig(false,true);
const hoof='#272324',ivory='#FFF1CA',mud='#664941';

// A flat, wide crescent in front view. The pale tips sweep back and
// then in, leaving a gap above the skull even on a mature bull.
function buffaloHorns(s:Shape,width:number){
  const r=.098*width;
  for(const z of [-1,1]){
    const w=z*width;
    s.tube([[.858,1.268,.128*z],[.803,1.286,.143*z+.176*w],
      [.676,1.283,.143*z+.435*w],[.552,1.327,.143*z+.648*w],
      [.451,1.438,.143*z+.799*w],[.399,1.581,.143*z+.817*w],
      [.409,1.717,.143*z+.76*w],[.438,1.812,.143*z+.666*w]],
      [r,r*1.14,r*.914,r*.737,r*.559,r*.368,r*.173,.002],
      bands('#757166','#766756','#4C423C','#383138','#45383B','#826554','#BEAA85'),7,2);
    if(s.fine)for(let i=0;i<6;i++){
      const p=i/6;
      s.stud([.787-p*.176,1.294+.02*p,.143*z+(.153+.357*p)*w],
        [-.42,.02,.906*z],r*(1.16-.277*p),.016,'#867464',{sides:8});
    }
  }
}

export const wild_water_buffalo:RigSpec={
  size:.88,len:2.93,young:.397,female:.867,
  plan:{skin:'hide',sleep:['sternal'],eat:'graze',headDown:-.76,chin:.39,walkNeck:-.1,
    runNeck:-.288,run:'gallop',stride:.944,tail:'swish',shy:.126,
    pose(j,c){
      const t=c.observing??0,load=Math.sin(t*Math.PI),arc=load*Math.sin(3*t*Math.PI-.9);
      j.ry[j.at('neck')]+=.475*arc;
      j.ry[j.rig.head]+=.366*arc;
      j.rx[j.rig.head]+=.487*Math.cos(3*t*Math.PI-.9)*load;
      j.rz[j.at('neck')]+=.24*load-.147*arc;
    }},
  build(b){
    const calf=b.v.young,bull=b.v.male&&!calf,tag=calf?'calf':bull?'bull':'cow',
      dark=calf?'#704329':'#28232D',hide=calf?'#B86B3A':bull?'#3D3A42':'#5B4C48',
      light=calf?'#D58F51':bull?'#64616A':'#7C6961',nose='#393338',sock='#DAC6A5';
    b.part('torso',null,[-.074,.965,0],s=>{
      s.hull([[-1.098,1.269,.898,.206],[-.948,1.434,.751,.341],[-.719,1.492,.644,.393],
        [-.427,1.453,.556,.424],[-.026,1.458,.512,.452],[.344,bull?1.545:1.484,.531,.415],
        [.522,1.487,.592,.368],[.749,1.239,.74,.208]],shade(light,hide,dark,36,137),{seg:11});
      s.stamp(stripe([[-.827,.862],[-.264,.672],[.094,.642],[.483,.807]],[.006,.017,.026,.003]),dark);
    },{tag});
    b.part('neck','torso',[.419,1.079,0],s=>{
      s.limb([[.218,1.061,.384,.32],[.518,1.064,.414,.342],[.702,1.087,.315,.27],
        [.866,1.144,.215,.192]],(a,i)=>a<31?light:a>118&&i===2?sock:a>117?dark:hide,{seg:9});
      s.hull([[.479,.709,.576,.077],[.698,.955,.601,.104],[.776,1.083,.768,.084],
        [.867,1.024,.854,.038]],(a,i)=>i===1?sock:dark,{seg:6});
    },{tag});
    b.part('head','neck',[.835,1.167,0],s=>{
      s.limb([[.76,1.19,.136,.137],[.924,1.129,.23,.206],[1.067,1.016,.17,.153],
        [1.18,.889,.137,.134],[1.251,.806,.143,.151],[1.297,.762,.105,.136]],
        (a,i)=>i===4?nose:i===3&&a>73?sock:a>125?dark:hide,{seg:10,square:.84});
      s.stamp(stripe([[.818,1.238],[.963,1.244],[1.078,1.172]],[.005,.044,.028]),light);
      s.stamp(blot(1.276,.846,.034,8,.03,1.27,.8),'#171522');
      s.gaze(1.011,1.147,.039,hoof,{...DOE,tilt:-.096});
      if(!calf)buffaloHorns(s,bull?1:.791);
      else for(const z of [-1,1])s.stud([.859,1.291,.108*z],[.045,.703,.7*z],.05,.077,'#C7A37A');
    },{tag});
    b.part('jaw','head',[.951,.991,0],s=>s.limb([[.89,1,.097,.107],[1.041,.878,.068,.122],
      [1.211,.732,.062,.118],[1.274,.698,.037,.099]],(a,i)=>i===2?nose:a>121?sock:dark,{seg:6}),{tag});
    b.pair('ear','head',[.862,1.183,.13],s=>{
      s.leaf([.881,1.171,.137],[.72,1.02,.478],.172,[.853,-.1,.421],hide,'#9C7062',{cup:.048});
    },{chiral:true,tag});
    b.part('tail','torso',[-1.007,1.287,0],s=>{
      s.tube([[-1.002,1.314,0],[-1.164,1.139,0],[-1.206,.879,0],[-1.224,.55,0],[-1.25,.451,0],
        [-1.271,.301,0]],[.04,.032,.024,.023,.052,.006],bands(hide,hide,hide,dark,dark),5,2);
    },{tag});
    const up=bands(light,hide,hide,dark),low=bands(dark,sock,sock,hoof);
    hoofLeg(b,'front',{x:.405,y:.996,k:.509,z:.224,top:.241,wide:.172,arm:.127,bone:.059,hoof:.1,plain:true,up,low,tag});
    hoofLeg(b,'hind',{x:-.739,y:1.056,k:.524,z:.225,top:.306,wide:.195,arm:.169,bone:.06,hoof:.103,back:.189,foot:-.068,plain:true,up,low,tag});
    b.muzzle=[1.335,.744];
  }
};

// Short powerful legs, an arch of long guard hairs, swollen cheek
// shields and a broad movable snout. Piglets have a cinnamon coat.
export const giant_forest_hog:RigSpec={
  size:.575,len:1.962,young:.332,female:.809,
  plan:{sleep:['side','sternal'],eat:'graze',stoop:[.21,.04],headDown:-.4,
    run:'gallop',stride:.926,walkNeck:-.078,shy:.241,tail:'sway',tailRun:1.47,
    pose(j,c){
      const t=c.observing??0,root=Math.min(1,Math.sin(t*Math.PI)*2.1),toss=Math.sin(34*t);
      j.rz[j.at('neck')]-=root*(.33+.127*toss);
      j.rz[j.rig.head]-=root*(.236+.124*Math.sin(34*t-.73));
      j.ry[j.rig.head]+=root*(.292*Math.sin(14*t));
      j.rz[j.at('tail')]-=.67*root;
    }},
  build(b){
    const young=b.v.young,boar=!young&&b.v.male,tag=young?'piglet':boar?'boar':'sow',
      black=young?'#804226':'#24202A',coat=young?'#D88541':'#413439',tips=young?'#FFBE68':'#705044',
      nose=young?'#E19A72':'#876055',beard=young?'#F4B36A':'#886655';
    b.part('torso',null,[-.081,.664,0],s=>{
      s.hull([[-.822,.799,.519,.13],[-.632,.953,.424,.227],[-.391,1.022,.328,.296],
        [-.108,1.061,.298,.314],[.143,1.117,.333,.321],[.348,1.087,.403,.27],
        [.567,.93,.508,.19]],shade(black,coat,black,57,134),{seg:10});
      if(young)for(let i=0;i<3;i++)s.stamp(stripe([[-.694,.777-i*.072],[-.352,.892-i*.084],
        [.069,.927-i*.087],[.307,.941-i*.067]],[.003,.027,.018,.002]),tips);
      else {
        pelt(s,{n:92,close:175,both:true,seed:168,long:.122,wide:.091,flow:()=>[-.67,-1,.18],lift:.26,hang:.23});
        for(let i=0;i<18;i++)for(const z of [-1,1]){
          const f=i/17,x=-.517+.99*f,y=1.065+.045*Math.sin(f*3)-.107*(1-f)**2;
          s.lock([x,y-.045,z*.067],[x-.151-.034*Math.cos(5*i),y+.121+.055*Math.sin(3*f),z*(.047+.033*Math.sin(i))],
            .129,[0,.25,z],black,i%3?coat:tips);
        }
      }
    },{tag});
    b.part('neck','torso',[.347,.714,0],s=>{
      s.limb([[.238,.75,.299,.256],[.438,.756,.304,.261],[.61,.698,.237,.204]],
        shade(black,coat,mud),{seg:8});
    },{tag});
    b.part('head','neck',[.578,.715,0],s=>{
      s.hull([[.445,.879,.513,.19],[.609,.944,.461,.232],[.787,.815,.424,.18],
        [.931,.692,.43,.125],[1.037,.661,.438,.128],[1.089,.67,.458,.147],
        [1.117,.648,.47,.125]],(a,i)=>i>3?nose:a<63?black:a>125?beard:coat,{seg:10,square:.863});
      s.stamp(stripe([[.545,.783],[.691,.799],[.813,.721]],[.002,.024,.002]),tips);
      s.gaze(.716,.736,.033,hoof,{iris:'#C0833C',lid:black});
      for(const z of [-1,1]){
        s.stud([1.121,.588,.061*z],[1,.079,.107*z],.034,.008,hoof,{sides:8,long:1.302});
        if(!young){
          s.stud([.68,.594,.173*z],[.216,.1,z],boar?.142:.098,boar?.119:.078,'#574445',{sides:9,long:.877});
          s.stud([.823,.619,.148*z],[.272,.04,z],.061,.061,'#71514D',{sides:7});
          const k=boar?1:.58;
          s.tube([[.872,.491,.106*z],[.9,.501,(.116+.083*k)*z],[.911,.497+.086*k,(.114+.145*k)*z],
            [.87,.527+.192*k,(.123+.143*k)*z]],[.038*k,.044*k,.024*k,.001],bands('#AC7B49','#E5BF83',ivory),6,2);
          for(let i=0;i<8;i++){
            const f=i/7;
            s.lock([.745+.135*f,.561-.073*f,(.251-.093*f)*z],[.611+.162*f,.336+.026*Math.sin(3*i),(.263-.073*f)*z],
              .051,[.32,.03,z],beard,i%3?tips:ivory);
          }
        }
      }
    },{tag});
    b.part('jaw','head',[.666,.51,0],s=>s.limb([[.596,.508,.076,.129],[.809,.431,.078,.115],
      [.984,.418,.04,.109],[1.068,.454,.024,.081]],shade(black,beard,coat),{seg:6}),{tag});
    b.pair('ear','head',[.561,.837,.132],s=>{
      s.leaf([.562,.829,.11],[.478,1.022,.321],.175,[.95,.25,.27],black,'#B37C6A',{cup:.055,broad:.55});
    },{chiral:true,tag});
    b.part('tail','torso',[-.761,.787,0],s=>{
      s.tube([[-.72,.782,0],[-.867,.707,0],[-.91,.532,0],[-.925,.417,0],[-.961,.282,0]],
        [.029,.021,.017,.036,.006],bands(coat,coat,black,black),5,2);
    },{tag});
    const low=bands(black,coat,black,hoof),up=bands(black,coat,coat,black);
    hoofLeg(b,'front',{x:.32,y:.66,k:.302,z:.167,top:.171,wide:.113,arm:.08,bone:.036,hoof:.061,plain:true,up,low,tag});
    hoofLeg(b,'hind',{x:-.53,y:.665,k:.337,z:.152,top:.194,wide:.128,arm:.094,bone:.036,hoof:.059,back:.091,foot:-.03,plain:true,up,low,tag});
    b.muzzle=[1.108,.46];
  }
};
