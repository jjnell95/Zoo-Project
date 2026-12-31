import { bands, blot, shade, type Shape, type V3 } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import type { Joints, Cue, RigSpec } from './animals-motion.ts';
import { groomingScale } from '../core/grooming.ts';

const black='#231E21', walnut='#493027', warm='#A35F35';
function call(j:Joints,c:Cue){
  // Open the jaw, lifting the muzzle between phrases. It is the hyoid
  // region that vibrates, rather than a gibbon's inflatable sac.
  const throat=j.at('beard');
  const sound=c.act==='roar'?Math.min(1,c.p.jaw*2.25):0;
  if(throat<0)return;
  j.sy[throat]=1+sound*(.13+.034*Math.sin(c.t*28));
  j.sx[throat]=1+.09*sound;
  if(sound){
    j.rz[j.at('head')]+=.16*sound;
    j.rz[j.at('jaw')]=-.12-(.42+.093*Math.cos(c.t*19))*sound;
  }
}

function inspect(j:Joints,c:Cue){
  const i=j.at('kernel');
  if(i<0)return;
  const active=c.act==='enrich'&&c.puzzle!==undefined;
  const u=c.puzzle??0;
  const show=active?Math.max(.001,Math.min(1,u*24,(.96-u)*17)):.001;
  j.sx[i]=j.sy[i]=j.sz[i]=show;
  if(active){
    const twist=Math.sin(u*25);
    j.ry[i]=u*15;
    j.rz[i]=.54*twist;
    j.ry[j.at('frontFootR')]+=.32*twist;
    j.rz[j.at('head')]+=.12*twist;
  }
}

export function fingers(s:Shape,x:number,z:number,f:number,color:string){
  s.limb([[x-.018,.026*f,.022*f,.019*f],[x+.014*f,.018*f,.017*f,.026*f],
    [x+.051*f,.012*f,.01*f,.024*f]],color,{seg:6,z});
  for(let i=0,n=s.fine?4:2;i<n;i++){
    const w=(i/(n-1)-.5)*.039*f,r=s.fine?.0064:.012;
    s.jointed([[x+.031*f,.015*f,z+w],[x+.059*f,.011*f,z+w*1.17],[x+.075*f,.006*f,z+w*1.13]],
      [r*f,r*f,.005*f],color,4);
  }
  s.jointed([[x+.005,.023*f,z-.008*f],[x+.023*f,.012*f,z-.034*f],[x+.036*f,.01*f,z-.034*f]],
    [.011*f,.008*f,.006*f],color,4);
}

// Two distinct sets of proportions. The long fingers and opposed toe
// follow the four-foot climbing contacts and the existing grooming solver.
function riverMonkey(howler:boolean):RigSpec{
  const f=howler?1:.81,sex=groomingScale(howler?'black_howler':'tufted_capuchin');
  return {
    size:howler?.232:.16,len:howler?1.06:.806,young:sex.baby,female:sex.female,
    plan:{walk:howler?'lateral':'diagonal',run:howler?'amble':'bound',stride:howler?.9:1.15,
      eat:'hold',hand:[.34*f,.259*f,.033*f],palm:howler?[.062,-.022,-.008]:[.056,.011,-.01],sit:'squat',rear:howler?.686:.78,tuck:.19,
      squat:['groom','enrich'],sleep:['huddle','side'],headDown:-.41,walkNeck:0,runNeck:-.135,
      tail:'sway',tailRest:.04,tailRun:.17,tailUp:.52,heave:.016,look:howler?.86:1.42,shy:.44,
      voice:howler?'howl':'roar',grip:[.029*f,.023*f],erect:1.13,neckMax:1.42,oneLeg:0,
      carry:{at:[-.051*f,.53*f,.025*f],how:'back',mine:[0,.278*f,0]},pose:howler?call:inspect,dress:howler?call:inspect},
    build(b){
      const baby=b.v.young, male=howler&&b.v.male&&!baby,tag=baby?'young':male?'black':'gold',
        fur=howler?(male?'#333035':baby?'#E9B66A':'#C48A4D'):baby?'#CF965C':'#A97042',
        dark=howler?(male?'#211F25':'#8A562F'):'#47312B',
        light=howler?(male?'#544944':'#F3D28B'):'#ECC485',
        face=howler?(baby?'#8E6650':'#402F2C'):(baby?'#FAD09B':'#E4AA7B'),
        hand=howler?black:walnut,body=shade(dark,fur,light,32,123),
        chest=howler?.15:.116, forward=howler?.385:.302, y=howler?.52:.401;
      b.part('torso',null,[0,.407*f,0],s=>{
        s.hull([[-.304*f,.44*f,.335*f,.049*f],[-.244*f,.536*f,.299*f,.113*f],[-.154*f,.561*f,.258*f,chest*.95],
          [.011*f,.552*f,(howler?.24:.278)*f,chest],[.139*f,.557*f,.279*f,chest*.93],
          [.229*f,.52*f,.337*f,.091*f],[.284*f,.451*f,.358*f,.048*f]],body,{seg:10,soft:4});
        pelt(s,{n:28,close:108,seed:howler?17:40,both:true,color:fur,tint:.14,
          wide:.029*f,long:howler?.064:.038,hang:.23,lift:.089,flow:(x,py)=>[-.75,py>.46*f?-.31:-1,0]});
      },{tag});
      b.part('neck','torso',[.179*f,.42*f,0],s=>{
        s.limb([[.121*f,.404*f,.114*f,.098*f],[.227*f,.452*f,.132*f,.119*f],
          [.315*f,.493*f,.116*f,.106*f],[.362*f,y,.082*f]],body,{seg:8});
      },{tag});
      b.part('head','neck',[.302*f,y,0],s=>{
        const h=howler?.131:.109, z=howler?.123:.102;
        s.limb([[forward-h*1.19,y-.006,.058*f,.061*f],[forward-.097*f,y,h,z*.88],
          [forward-.027*f,y,h*1.107,z],[forward+.065*f,y-.009*f,h*.888,z*.859],
          [forward+.1*f,y-.034*f,h*.6,z*.69]],howler?shade(dark,fur,dark):shade(black,light,fur,71,134),{seg:11});
        // Broad dark muzzle on the howler, a flat peach-colored mask
        // between dark whiskers on the capuchin.
        const reach=howler?(baby?.118:.16):.129;
        s.hull([[forward+.01*f,y+.081*f,y-.092*f,.097*f],[forward+.072*f,y+.083*f,y-.105*f,.093*f],
          [forward+.103*f,y+.056*f,y-.102*f,.08*f],[forward+reach*f,y-.025*f,y-.081*f,.061*f]],
          shade(howler?dark:light,face,howler?black:face,28,133),{seg:11});
        for(const side of [-1,1]){
          s.stud([forward+(reach-.005)*f,y-.039*f,.024*side*f],[1,.26,side*.31],.012*f,.006*f,black,{long:1.4,sides:7});
          if(!howler){
            const top=(baby?.139:.174)*f;
            s.jointed([[forward-.014*f,y+.082*f,.068*side*f],[forward-.041*f,y+.128*f,.08*side*f],
              [forward-.085*f,y+top*.86,.093*side*f],[forward-.096*f,y+top,.088*side*f]],
              [.052*f,.044*f,.026*f,.014*f],black,6);
            s.jointed([[forward+.016*f,y+.053*f,.09*side*f],[forward+.005*f,y-.029*f,.102*side*f],
              [forward+.043*f,y-.131*f,.084*side*f]],[.031*f,.039*f,.003],black,6);
          }
        }
        s.stamp(blot(forward+.085*f,y+.016*f,.032*f,8,.09,1.25,1),howler?black:warm);
        s.orb(forward+.093*f,y+.022*f,.064*f,.023*f,[.862,.015,.5],howler?'#B27838':'#834825',black,.62,.48);
        for(const side of [-1,1]){
          s.stud([forward-.066*f,y-.003*f,.095*side*f],[-.3,.06,side],.044*f,.026*f,howler?dark:face,{sides:9});
          s.stud([forward-.061*f,y-.006*f,.115*side*f],[-.26,.06,side],.028*f,.013*f,howler?black:warm,{sides:6});
        }
      },{tag});
      b.part('jaw','head',[forward+.047*f,y-.076*f,0],s=>{
        const end=forward+(howler?(baby?.116:.16):.128)*f;
        s.limb([[forward-.019*f,y-.073*f,.059*f,.067*f],[forward+.059*f,y-.096*f,.04*f,.073*f],
          [end,y-.094*f,.018*f,.057*f]],shade('#782F32',face,howler?dark:light),{seg:7});
      },{tag});
      if(howler)b.part('beard','head',[.354,.451,0],s=>{
        s.limb([[.251,.422,.076,.106],[.339,.383,.099,.118],[.415,.378,.078,.104],[.471,.398,.04,.07]],
          shade(dark,fur,light,55,141),{seg:9});
        pelt(s,{n:17,close:82,both:true,seed:42,color:fur,tint:.12,long:.036,wide:.034,lift:.07,hang:.2,
          keep:(x,py)=>py<.422,flow:()=>[.12,-1,0]});
      },{tag});
      // A muscular, weight-bearing sweep versus the capuchin's tighter coil.
      const curve:V3[]=howler?[[-.239,.43,.046],[-.435,.443,.039],[-.58,.28,.034],[-.64,.121,.031],[-.54,.084,.026],[-.48,.15,.019]]:
        [[-.19,.343,.036],[-.32,.31,.031],[-.44,.351,.029],[-.471,.48,.024],[-.39,.511,.022],[-.374,.452,.018]];
      b.part('tail','torso',[curve[0][0],curve[0][1],0],s=>{
        s.tube(curve.map(([x,y])=>[x,y,0]),curve.map(([, ,r])=>r),
          howler?shade(fur,dark,face):bands(walnut,black),7,3);
      },{tag});
      for(const side of ['front','hind'] as const){
        const arm=side==='front',hx=(arm?.175:-.199)*f,ex=(arm?.099:-.081)*f,ax=(arm?.185:-.206)*f,z=(arm?.097:.102)*f;
        b.leg(side,{hip:[hx,.397*f,z],knee:[ex,.235*f,z*1.17],ankle:arm?[ax,.034*f,z*1.13]:undefined,pad:arm?undefined:.034*f,
          sole:[ax+.021*f,0,z*1.13],bend:arm?1:-1,chiral:true,tag,
          upper:s=>s.limb([[hx,.445*f,.06*f],[hx,.379*f,(arm?.074:.09)*f],[ex,.252*f,.05*f],[ex,.205*f,.031*f]],
            bands(fur,fur,howler?fur:dark),{z:[.062*f,z,z*1.17,z*1.17],seg:8}),
          lower:s=>{
            s.limb([[ex,.26*f,.033*f],[ex,.222*f,.049*f],[(ax+ex)*.5,.13*f,.038*f],[ax,.025*f,.025*f]],
              bands(howler?fur:dark,howler?fur:dark,hand),{z:[z*1.17,z*1.17,z*1.16,z*1.13],seg:6});
            if(!arm)fingers(s,ax,z*1.13,f,hand);
          },
          foot:arm?s=>fingers(s,ax,z*1.13,f,hand):undefined});
      }
      if(!howler)b.part('kernel','frontFootR',[.206,.039,.079],s=>{
        s.limb([[.173,.043,.01],[.189,.04,.033],[.211,.039,.039],[.234,.04,.027],[.244,.041,.008]],
          shade('#FFE5A2','#FFA034','#BB511D'),{z:.079,seg:8});
        s.stud([.211,.066,.09],[.4,.85,.3],.013,.021,'#638343',{sides:6});
      });
      b.muzzle=[forward+(howler?.154:.122)*f,y-.064*f];
    }
  };
}
export const tufted_capuchin=riverMonkey(false);
export const black_howler=riverMonkey(true);
