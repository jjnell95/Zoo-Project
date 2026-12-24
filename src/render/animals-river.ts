// Animals of open grassland and rivers. Dimensions follow the skeleton
// in a neutral standing pose. The flat tail and paws also move in water.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad, shade, stripe, type Shape } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';

const ink='#261D20',cream='#FFF3D9';
const maned_wolf: RigSpec = {
  size:.44, len:1.64, young:.37, female:.94,
  plan:{walk:'pacing',run:'gallop',headDown:-.49,neckMax:2.1,walkNeck:-.09,tail:'sway',tailRun:.64,
    look:1.24,voice:'howl',eat:'gnaw',sit:'dog',sleep:['curl','side'],stride:1.22,shy:.52},
  build(b){
    const young=b.v.young, tag=young?'pup':'';
    const rust=young?'#372729':'#BD5324',tawny=young?'#443234':'#D36B2C',chest=young?'#926F5C':'#FFF2D9';
    b.part('torso',null,[0,.708,0],s=>{
      s.hull([[-.509,.814,.646,.043],[-.42,.898,.605,.117],[-.281,.929,.59,.162],[-.068,.892,.583,.167],
        [.168,.951,.497,.165],[.324,1.013,.528,.136],[.491,.838,.608,.084]],shade(rust,tawny,young?'#735245':'#E18D46',51,123));
      s.stamp(stripe([[-.164,0],[.176,0],[.39,0]],[0,.066,.077]),ink,{from:'top'});
    },{tag});
    b.part('neck','torso',[.317,.841,0],s=>{
      s.limb([[.214,.779,.176,.119],[.412,.933,.169,.142],[.546,1.042,.108,.101],[.64,1.131,.092,.081]],shade(ink,rust,chest,23,132));
      for(let j=0;j<16;j++) {
        const x=.182+.025*j,y=.92+.0166*j;
        if (!young) s.lock([x,y,.004],[x-.091,y+.089+.024*Math.sin(j*5),.015],.102,[0,.16,1],ink,j%4?'#2E2120':'#583020');
      }
    },{tag});
    b.part('head','neck',[.607,1.11,0],s=>{
      s.limb([[.517,1.134,.069,.076],[.619,1.13,.141,.122],[.717,1.117,.129,.113],[.798,1.07,.083,.077],
        [.886,1.033,.052,.052],[.975,1.024,.035,.042]],(a,i)=>i>2?ink:a>113?chest:tawny,{seg:10});
      s.stamp(stripe([[.741,1.137],[.794,1.108],[.874,1.046]],[.021,.071,.026]),ink);
      s.stamp(blot(.738,1.155,.042,7,.14,1.34,.72),'#F0A353');
      s.gaze(.743,1.127,.024);
      s.stud([.961,1.042,0],[.92,.461,0],.035,.032,'#1C1414',{sides:9,long:1.29});
      for(const z of [-1,1])for(let j=0;j<5;j++)s.lock([.698-j*.021,1.061,.107*z],[.598-j*.021,.993+.014*j,.129*z],.078,[.15,.02,z],tawny,chest);
    },{tag});
    b.part('jaw','head',[.731,1.023,0],s=>{
      s.limb([[.725,1.013,.039,.043],[.842,.985,.023,.051],[.944,.986,.015,.033]],ink);
      s.limb([[.786,1.01,.015,.034],[.874,1.008,.01,.036],[.948,1.006,.008,.021]],'#BD776B',{seg:6});
      for (const z of [-1,1]) s.limb([[.909,1.002,.006],[.921,1.035,.001]],cream,{z:.032*z,seg:5});
    });
    b.pair('ear','head',[.611,1.218,.076],s=>{
      s.leaf([.611,1.202,.077],[.55,young?1.371:1.473,young?.166:.209],.169,[.81,.26,.3],rust,cream,{broad:.51,cup:.05});
      s.lock([.632,1.237,.1],[.592,young?1.297:1.384,.156],.082,[1,.27,.23],'#593A31','#B78E65');
    },{chiral:true,tag});
    b.part('tail','torso',[-.462,.821,0],s=>s.limb([[-.441,.844,.055],[-.562,.692,.064],[-.626,.495,.068]],rust),{tag});
    b.part('tail2','tail',[-.626,.495,0],s=>s.limb([[-.616,.52,.069],[-.672,.355,.065],[-.78,.254,.007]],bands(tawny,cream)),{tag});
    pawLeg(b,'front',{x:.317,y:.736,k:.438,z:.093,top:.121,arm:.053,bone:.031,paw:.052,toe:1.42,up:bands(rust,rust,ink,ink),low:ink,toes:ink,tag});
    pawLeg(b,'hind',{x:-.315,y:.761,k:.279,z:.094,top:.162,arm:.071,bone:.035,paw:.052,toe:1.42,up:bands(rust,tawny,rust,ink),low:ink,toes:ink,tag});
    b.muzzle=[.974,.995];
  }
};

// The beaver's paddle and the otter's long tail move independently of the body.
function riverside(kind:'beaver'|'river_otter'|'wombat'):RigSpec {
  const otter=kind==='river_otter', beaver=kind==='beaver';
  const brown=otter?'#65412C':beaver?'#966137':'#978575', chest=otter?'#EECC91':beaver?'#B08459':'#BCAA8E';
  const black=otter?'#381E18':beaver?'#4A2B1C':'#5B4943', leg=otter?'#4B3023':beaver?'#66422E':'#725C50';
  return {
    size:otter?.43:beaver?.3:.28,len:otter?1.66:beaver?1.21:.951, young:otter?.33:.38, female:otter?.881:.95,
    plan:{sleep:otter?['side','curl']:['sternal','side'],sit:beaver?'upright':otter?'dog':'sternal',eat:beaver?'hold':otter?'gnaw':'graze',
      hand:[.422,.307,.064], run:otter?'bound':'trot', walkNeck:otter?.106:0, headDown:-.44,
      tail:otter?'sway':'still',waterline:otter?.76:.84,swimPitch:otter?.19:.13,voice:otter?'howl':'roar',
      stride:otter?1.16:.91, shy:otter?.25:.39},
    build(b) {
      b.part('torso',null,[-.064,.263,0],s=>{
        if(otter) s.hull([[-.437,.25,.167,.046],[-.31,.367,.127,.107],[-.11,.384,.128,.116],[.123,.359,.115,.114],
          [.289,.362,.144,.117],[.423,.321,.192,.057]],shade(black,brown,'#8D6646',41,132),{seg:10});
        else s.hull([[-.448,.34,.151,.057],[-.39,.452,.115,.176],[-.232,.522,.092,.218],[-.017,.488,.074,.223],
          [.162,.483,.101,.205],[.277,.423,.148,.128],[.324,.372,.193,.089]],shade(leg,brown,chest,31,116),{seg:11});
      });
      b.part('neck','torso',[.231,.294,0],s=>{
        if(otter){
          s.limb([[.183,.292,.11,.104],[.349,.299,.114,.102],[.443,.338,.086,.084],[.501,.382,.084,.071]],shade(black,brown,chest));
          s.stamp([[.331,.219],[.409,.312],[.437,.316],[.469,.367],[.51,.309],[.436,.212]],chest);
        }else s.limb([[.116,.314,.142,.169],[.265,.326,.163,.158],[.352,.343,.101,.131]],shade(leg,brown,chest));
      });
      const x=otter?.493:.331,y=otter?.389:.356,r=otter?.091:beaver?.13:.143;
      b.part('head','neck',[x,y,0],s=>{
        s.limb([[x-.71*r,y+.18*r,.52*r,.63*r],[x+.09*r,y+.12*r,1.05*r,1.11*r],[x+.779*r,y,.927*r,.994*r],
          [x+1.23*r,y-.156*r,.61*r,.643*r],[x+1.55*r,y-.184*r,.461*r,.494*r]],(a,i)=>i>2&&a>87?chest:a<27?leg:brown,{seg:10});
        for (const z of [-1,1]){
          s.limb([[x+.843*r,y-.22*r,.323*r],[x+1.29*r,y-.293*r,.476*r],[x+1.648*r,y-.348*r,.313*r]],
            otter?chest:brown,{z:.361*r*z,seg:7});
          if(otter||beaver) whiskers(s,x,y,z,r);
          if(beaver) s.limb([[x+1.591*r,y-.43*r,.132*r],[x+1.596*r,y-.78*r,.097*r]],'#E79845',{z:.115*z*r,seg:6});
        }
        nosePad(s, x+1.56*r, y+.068*r, r*(otter?.37:beaver?.284:.45), otter?.72:beaver?.91:1.23);
        if (s.fine) {
          s.stamp(stripe([[x+.95*r,y-.49*r],[x+1.3*r,y-.564*r],[x+1.6*r,y-.514*r]],[.002,.025*r,.014*r]),ink);
          s.stamp(blot(x+.74*r,y+.44*r,.155*r,8,.058,1.61,.35),beaver?'#AB7448':otter?'#BA8B5F':'#A58B6F');
        }
        s.stamp(blot(x+.852*r,y+.261*r,.231*r,9,.11,1.22,.74),black);
        s.gaze(x+.827*r,y+.207*r,.158*r,'#9F623A').gaze(x+.845*r,y+.22*r,.114*r);
      });
      b.pair('ear','head',[x-.28*r,y+.59*r,.76*r],s=>{
        s.leaf([x-.33*r,y+.523*r,.721*r],[x-.586*r,y+(otter?.888:beaver?1.166:1.387)*r,1.083*r],
          r*(otter?.49:.689),[.79,.139,.521],leg,otter?black:'#79524C',{broad:.647,cup:r*.162});
      },{chiral:true});
      if(beaver) {
        b.part('tail','torso',[-.38,.23,0],s=>{
          s.hull([[-.858,.043,.018,.026],[-.809,.068,.012,.119],[-.69,.103,.028,.146],[-.547,.151,.077,.104],[-.391,.279,.133,.064],[-.317,.312,.162,.081]],
            (a,i)=>i<4?black:leg,{seg:9});
          for(let j=0;j<9;j++){
            const a=-.82+j*.029;
            for(const sign of [-1,1]) s.stamp(stripe([[a,-.099*sign],[a+.045,.07*sign],[a+.061,.111*sign]],[.003,.004,.001]),'#704B37',{from:'top'});
          }
        });
      } else if (otter) {
        b.part('tail','torso',[-.352,.227,0],s=>s.limb([[-.305,.25,.088,.098],[-.504,.215,.078,.089],[-.704,.15,.058,.066]],shade(black,brown,leg)));
        b.part('tail2','tail',[-.704,.15,0],s=>s.limb([[-.68,.157,.06,.066],[-.858,.081,.037,.044],[-1.026,.1,.009,.027]],black));
      }
      const t=otter?.78:1;
      pawLeg(b,'front',{x:.217,y:.301*t,k:.153*t,z:.113*t,top:.106*t,arm:.053*t,bone:.037*t,paw:.051*t,up:brown,low:leg,toes:black});
      pawLeg(b,'hind',{x:-.264,y:.345*t,k:.176*t,z:.127*t,top:.146*t,arm:.066*t,bone:.044*t,paw:.057*t,flat:true,up:brown,low:leg,toes:black});
      b.muzzle=[x+1.67*r,y-.511*r];
    }
  };
}
function whiskers(s:Shape,x:number,y:number,z:number,r:number) {
  if(!s.fine)return;
  for(let j=0;j<7;j++){
    const a=x+r*(1.25+.114*Math.sin(j*7)), b=y-r*(.11+.054*j);
    s.sheet([[[a,b,z*r*.72],[a-r*.014,b+r*.035,z*r*.733],[a+r*(.82-.19*j),b+r*(.24-.11*j),z*r*(1.86+.36*Math.cos(j*3))]]],cream);
  }
}
export const RIVER = { maned_wolf, beaver:riverside('beaver'), river_otter:riverside('river_otter'), wombat:riverside('wombat') };
