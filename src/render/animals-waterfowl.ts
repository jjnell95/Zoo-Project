// Bank birds share a webbed hind limb. The length and set of each neck,
// bill and tail give them a different outline even before the plumage.
import { WATERFOWL_IDS, type WaterfowlId } from '../content/ids.ts';
import { divingDuck, isDuck, isGoose, isSwan } from '../core/waterfowl.ts';
import { SPECIES } from '../content/species.ts';
import { BIRD } from './animals-birds.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type RigBuilder, type Ring, type Shape, type V2 } from './animals-rig.ts';
import { buff, chalk, ebony, ink, plumage, snow, type Plumage } from './animals-plumage.ts';
import { pelt } from './animals-pelt.ts';

type Bird=WaterfowlId;
const height:Record<Bird,number>={
  mallard:.91,shoveler:.882,wood_duck:.903,mandarin_duck:.94,hooded_merganser:.924,pintail:1.02,ruddy_duck:.824,
  canada_goose:1.263,bar_headed_goose:1.183,nene:1.143,black_swan:1.503,black_necked_swan:1.413
};
const dark='#302529';

function head(b:RigBuilder,id:Bird,p:Plumage,x:number,y:number,tag:string){
  const {young,male}=b.v,hood=id==='hooded_merganser',spoon=id==='shoveler',ruddy=id==='ruddy_duck';
  const wood=id==='wood_duck',mandarin=id==='mandarin_duck',pintail=id==='pintail',swan=isSwan(id);
  const duck=isDuck(id),goose=isGoose(id),drake=male&&!young;
  const H=young?1.07:swan?.68:goose?.8:1;
  const X=(a:number)=>x+H*a,Y=(a:number)=>y+H*a;
  const tip=young?.341:spoon?.532:swan?.511:hood?.465:mandarin||wood?.34:goose?.379:.418;
  const W=young?.072:spoon?.12:hood?.02:swan?.055:goose?.046:ruddy?.096:.078;
  const reedy=hood||goose;
  b.part('head','neck2',[x,y,0],s=>{
    s.hull([[X(-.128),Y(.053),Y(-.032),H*.046],[X(-.091),Y(.119),Y(-.082),H*.105],
      [X(-.03),Y(.156),Y(-.132),H*.136],[X(.054),Y(.153),Y(-.123),H*.135],
      [X(.133),Y(.112),Y(-.086),H*.098],[X(.18),Y(.04),Y(-.053),H*.057]],
      shade(p.crown,p.head,p.throat,young?62:42,duck?131:119),{seg:11});
    const line=(points:V2[],w:number[],color:string,lift=1)=>s.stamp(stripe(points.map(([a,b])=>[X(a),Y(b)]),w.map(q=>q*H)),color,{lift,eps:.004});
    const eye=(r:number,c:string)=>s.stamp(blot(X(.068),Y(.047),r*H,12,.025),c,{eps:.004});
    if(young||duck&&!male){
      if((mandarin||wood)&&!young){
        line([[-.129,.002],[-.066,.038],[.027,.045],[.059,.047]],[.003,.009,.014,.022],chalk);
        eye(wood?.059:.047,chalk);
      }else{
        line([[-.115,.029],[-.014,.051],[.068,.047],[.151,.047]],[.009,.022,.019,.006],dark);
        line([[-.097,.058],[.044,.096],[.136,.062]],[.001,.015,.008],buff);
        if(young&&duck)s.stamp(blot(X(-.038),Y(-.025),.018,7,.1,1.45,.86),p.crown,{eps:.004});
        if(ruddy)line([[-.088,-.049],[.017,-.016],[.142,.001]],[.011,.023,.018],dark);
      }
      if(young&&s.fine)pelt(s,{n:33,long:.026,wide:.024,tint:.16,flow:()=>[-1,.18,.03]});
    }else if(wood||mandarin){
      // Broad swept crest, cheek crescents, and the stripe that runs
      // from the bridge of the bill back over the eye.
      line([[-.142,.023],[-.027,.05],[.087,.09],[.161,.047]],[.03,.038,.021,.013],chalk);
      if(wood){
        line([[-.127,.021],[-.074,-.083],[.052,-.109],[.134,-.055]],[.001,.018,.019,.023],snow);
        line([[-.115,.076],[-.026,.109],[.106,.135]],[.012,.009,.005],chalk);
        eye(.043,'#BB361F');
      }else{
        eye(.045,chalk);
        line([[-.121,.019],[-.043,.085],[.052,.102],[.123,.109]],[.051,.043,.02,.011],chalk,1.1);
      }
      const mantle=mandarin?'#83433A':'#276F62';
      s.hull([[X(-.346),Y(-.041),Y(-.072),.026],[X(-.254),Y(.046),Y(-.086),.089],
        [X(-.149),Y(.118),Y(-.031),.121],[X(-.055),Y(.15),Y(.071),.103],
        [X(.028),Y(.15),Y(.118),.076]],shade(mantle,p.crown,'#3F344D'),{seg:8});
      line([[-.329,-.05],[-.22,.002],[-.121,.045],[-.053,.066]],[.001,.013,.013,.019],chalk,1.4);
      if(mandarin)for(const z of [1,-1]){
        for(let i=0;i<(s.fine?7:5);i++){
          const a=i/(s.fine?6:4);
          s.lock([X(.112-.16*a),Y(-.02+.019*a),(.102+.026*Math.sin(Math.PI*a))*z],
            [X(-.029-.25*a),Y(-.194-.034*Math.sin(i*4)+.089*a),(.129+.039*a)*z],.066,[.02,-.23,z],
            i%2?'#ED8D2E':'#DB6A20','#F7BD61',true);
        }
      }
    }else if(id==='canada_goose'){
      line([[-.012,-.138],[-.049,-.067],[-.021,-.02],[.1,-.024]],[.068,.048,.043,.024],chalk);
    }else if(id==='nene'){
      line([[.01,-.115],[.068,.042],[.139,.052],[.165,.001]],[.019,.061,.063,.048],ebony);
    }else if(id==='bar_headed_goose'){
      for(const d of [-.064,.014])line([[d-.023,-.015],[d,.078],[d+.016,.139],[d+.038,.164]],[.001,.017,.019,.012],ink);
    }else if(id==='black_necked_swan'){
      line([[-.119,.056],[.006,.061],[.098,.042]],[.001,.012,.016],chalk);
    }else if(ruddy){
      line([[-.075,-.064],[.011,-.034],[.092,-.015],[.166,-.013]],[.053,.071,.042,.023],snow);
    }else if(pintail){
      line([[-.076,-.138],[-.104,-.066],[-.099,.01]],[.037,.019,.002],snow);
    }
    if(hood&&!young){
      // The inflated crest is round in profile and narrow from in front.
      const c=male?ink:'#91512F',d=male?1:.68;
      s.hull([[x-.275*d,y+.061,y+.035,.023],[x-.249*d,y+.16*d,y-.063*d,.062],
        [x-.184*d,y+.239*d,y-.111*d,.088],[x-.084*d,y+.265*d,y-.095*d,.093],
        [x+.034*d,y+.206*d,y+.051*d,.068],[x+.118*d,y+.114*d,y+.085*d,.038]],c,{seg:9});
      if(male)s.stamp([[x+.013,y+.038],[x-.032,y+.105],[x-.102,y+.199],[x-.172,y+.179],
        [x-.217,y+.111],[x-.193,y+.006],[x-.131,y-.046],[x-.036,y-.001]],snow,{eps:.005});
    }
    s.gaze(X(.068),Y(.047),H*(young?.033:.026),ink,{iris:p.eye,lid:wood&&drake?'#D9532D':ink,tilt:.12});
    const thin=hood?.67:1;
    const depth=goose?.041:swan?.024:.018*thin;
    s.limb([[X(.113),Y(.007),H*.046,H*.07],[X(.192),Y(-.004),H*.043*thin,Math.min(.069,W)],
      [X(.221),Y(-.019),.031*thin,W*(spoon?.57:.95)],[X(tip*.79),Y(-.049),depth,W],
      [X(tip*.96),Y(-.058),depth*.86,W*(reedy?.54:.87)],[X(tip),Y(-.061),depth*.65,W*.33]],
      (a,i)=>i===4&&a<83&&(duck&&!ruddy)||wood&&drake&&i===0?ink:wood&&drake&&a<40?'#F8C956':p.bill,{seg:8});
    if(id==='black_swan'&&!young)s.stamp(stripe([[X(.425),Y(.004)],[X(.431),Y(-.102)]],[.014,.014]),chalk,{last:true,eps:.004});
    if(id==='black_necked_swan'&&!young){
      s.limb([[X(.128),Y(.021),.014,.029],[X(.178),Y(.051),.043,.048],
        [X(.209),Y(.013),.034,.038],[X(.249),Y(.001),.01,.01]],'#CF4233',{seg:8});
    }
    if(s.fine){
      s.stamp(blot(X(.209),Y(.002),.007*H,7,.03,1.35,.67),ink,{eps:.003});
      if(spoon)for(let i=1;i<=13;i++)s.stamp(stripe([[X(.254+i*.017),Y(-.052-i*.001)],
        [X(.248+i*.017),Y(-.068-i*.001)]],[.0025,.002]),'#C2A79D',{eps:.003});
    }
  },{tag});
  b.part('jaw','head',[X(.139),Y(-.039),0],s=>s.limb([
    [X(.135),Y(-.035),.013,W*.71],[X(.214),Y(-.052),.014,W*(spoon?.55:.92)],
    [X(tip*.86),Y(-.079),.009,W*(reedy?.6:.9)],[X(tip*.976),Y(-.084),.006,W*.39]],
    shade(ink,p.bill,p.bill,84),{seg:5}),{tag});
  b.muzzle=[X(tip),Y(-.077)];
}

function contour(s:Shape,p:Plumage,id:Bird,mottled:boolean){
  const broad=id==='wood_duck'||id==='mandarin_duck'||id==='hooded_merganser';
  s.hull([[-.603,.599,.531,.043],[-.492,.662,.409,.136],[-.283,.707,.284,.206],
    [-.09,.726,.237,.246],[.128,.707,.252,.231],[.318,.678,.301,.186],
    [.429,.602,.394,.125],[.473,.532,.45,.063]],
    (a,i)=>i>4?p.breast:i===4&&a<139?p.breast:a<44?p.back:a>123?p.belly:p.side,{seg:12});
  if(!s.fine)return;
  if(mottled){
    for(let k=0;k<2;k++)for(let i=0;i<10;i++){
      const x=-.363+.072*i+.023*k,y=.43-k*.066+.25*x*x+.014*Math.sin(i*4+k);
      s.stamp(blot(x,y,.023,6,.17,1.46,.61),k?'#956137':'#734E30',{eps:.004});
    }
  }else if(broad){
    if(id==='hooded_merganser'||id==='mandarin_duck'){
      for(const i of [0,1]){
        const x=.272+.054*i;
        s.stamp(stripe([[x,.635],[x-.048,.492],[x-.137,.375],[x-.26,.271]],[.023,.028,.019,.006]),
          id==='hooded_merganser'?ink:snow,{eps:.004});
      }
    }else for(let i=0;i<15;i++){
      const x=.226+.119*(1+Math.sin(i*17.3))*.55,y=.418+.148*(i/15);
      s.stamp(blot(x,y,.009,6,.16,1.31,.89),buff,{eps:.004});
    }
  }
}

function wing(s:Shape,p:Plumage,id:Bird,bold:boolean,chick:boolean){
  const flank=bold&&['shoveler','wood_duck','hooded_merganser','mandarin_duck'].includes(id);
  s.hull([[-.565,.584,.541,.023],[-.438,.664,.489,.058],[-.24,.712,.431,.086],
    [-.04,.714,.421,.094],[.163,.68,.448,.069],[.282,.598,.498,.035]],
    shade(p.back,p.wing,p.side,43,flank?94:122),{z:[.079,.147,.19,.186,.159,.108],seg:9});
  if(chick){
    s.stamp(blot(-.246,.594,.046,8,.13,1.63,.83),p.flash,{eps:.004});
    if(s.fine)pelt(s,{n:25,long:.044,wide:.052,tint:.14,flow:()=>[-1,.035,.03]});
    return;
  }
  const goose=isGoose(id),swan=isSwan(id);
  if(!swan){
    const nx=id==='pintail'?-.527:-.468;
    const panel:V2[]=[[nx,.586],[-.289,.579],[-.168,.547],[-.087,.481],[-.225,.464],[-.378,.498]];
    s.stamp(panel,goose?p.shaft:p.flash,{eps:.004});
    if(!goose){
      s.stamp(stripe(panel.slice(0,4),[.005,.009,.011,.004]),id==='pintail'?buff:chalk,{eps:.006});
      s.stamp(stripe(panel.slice(3),[.003,.01,.006]),id==='ruddy_duck'?p.side:chalk,{eps:.006});
    }
  }
  if(s.fine){
    const n=bold&&id==='mandarin_duck'?4:7;
    for(let i=0;i<n;i++){
      const d=i/(n-1);
      s.lock([-.09+.156*d,.63+.041*d,.227-.048*d],
        [-.567+.096*d,.551+.095*d,.153-.031*d],.049,[.03,.35,1],p.wing,p.shaft,true);
    }
    const tip=goose?(id==='nene'?'#D2B184':'#BCA68D'):swan?p.side:p.wing;
    const count=bold&&id==='mandarin_duck'?6:11;
    for(let k=0;k<count;k++){
      const i=k*10/(count-1);
      const x=.213-.041*i,y=.542+.16*Math.sin(i*.232+.232),z=.257-.0029*(i-6)**2;
      s.lock([x,y-.018,z-.023],[x-.137,y-.014,z+.001],.074,[.03,.45,.84],p.wing,tip,true);
    }
    if(goose)for(let i=0;i<8;i++){
      const u=.18-.074*i;
      s.stamp(stripe([[u,.605],[u-.04,.54],[u-.097,.511]],[.001,.006,.003]),tip,{eps:.005});
    }
    if(bold&&id==='hooded_merganser')for(let i=0;i<3;i++){
      const u=.5+i*.044;
      s.lock([.036,u,.255],[-.491,u+.026,.16],.018,[0,.3,1],chalk,snow,true);
    }
  }
  if(bold&&id==='mandarin_duck'){
    // Raised orange tertial, with a dark edge visible between the two sails.
    const z=.18;
    s.foil([[[-.048,.586,z],[-.347,.566,z],.007],[[-.198,.777,z+.052],[-.44,.676,z+.043],.013],
        [[-.37,.89,z+.045],[-.491,.743,z+.025],.009],
        [[-.449,.919,z+.023],[-.49,.812,z+.016],.005]],
      [0,0,1],'#F58227','#9C4220');
    s.jointed([[-.048,.599,.188],[-.215,.778,.243],[-.401,.886,.234],[-.452,.916,.206]],
      [.005,.011,.008,.002],'#FFB747',5);
    if(s.fine)for(let i=0;i<4;i++){
      const t=i/4;
      s.jointed([[-.122-.183*t,.616,.216],[-.226-.157*t,.724-.032*t,.248],[-.409-.049*t,.867-.132*t,.233-.011*t]],
        [.001,.004,.001],'#FC9B30',3);
    }
  }
  if(id==='black_swan'){
    for(let i=0;i<7;i++){
      const k=i/6,z=.102+.082*k;
      s.foil([[[-.13,.66,z],[-.417,.593,z],.023],[[-.37,.73,z+.028],[-.548,.648,z+.031],.025],
        [[-.523,.791-.095*k,z+.011],[-.558,.717-.08*k,z+.017],.007]],
        [0,1,.32],i%2?p.wing:p.back,ebony);
    }
  }
}

function tail(s:Shape,p:Plumage,id:Bird,adult:boolean){
  const pin=id==='pintail'&&adult,ruddy=id==='ruddy_duck',curl=id==='mallard'&&adult;
  s.limb([[-.428,.54,.09,.131],[-.547,.569,.069,.14],[-.677,.612,.012,.073]],
    shade(p.back,p.tail,p.belly),{seg:7});
  for(let i=-3;i<=3;i++){
    const tip=pin&&Math.abs(i)<2?-.966+.038*Math.abs(i):-.742+.01*i*i;
    s.lock([-.444,.579,.031*i],[tip,.648,.026*i],.065,[0,1,.117*i],
      p.tail,Math.abs(i)>1&&curl?chalk:p.tail,true);
  }
  if(ruddy)for(let i=-3;i<=3;i++){
    s.jointed([[-.507,.596,i*.017],[-.674,.621,i*.023],[-.826+.006*i*i,.681,i*.031]],[.013,.019,.008],p.tail,5);
  }
  if(curl)for(const z of [-.022,.022]){
    s.tube([[-.45,.65,z],[-.553,.642,z],[-.611,.663,z],[-.591,.711,z],[-.541,.699,z]],
      [.008,.014,.014,.013,.002],ink,6);
  }
}

function paddles(b:RigBuilder,id:Bird,p:Plumage,tag:string){
  const rear=divingDuck(id)?.075:0;
  const leg=isGoose(id)?.09:0,F=p.feet;
  const z=.109,ankle=-.16-rear,heel=-.059-rear;
  b.leg('hind',{hip:[-.056-rear,.426+leg,z],knee:[ankle,.183+leg*.53,z],sole:[heel,0,z],bend:1,tag,
    upper:s=>s.limb([[-.056-rear,.444+leg,.099],[-.123-rear,.321+leg,.078],[ankle,.185+leg*.54,.029,.025]],
      bands(p.side,F),{z,seg:7,caps:'none'}),
    lower:s=>{
      s.limb([[ankle-.005,.205+leg*.54,.03,.026],[ankle+.029,.128+leg*.38,.023,.022],[heel,.028,.023,.019]],
        F,{z,seg:6});
      const u=id==='nene'?.055:0;
      s.foil([[[heel+.176-u,.008,.02],[heel-.019,.019,.091],.005],
        [[heel+.218-u,.007,.108],[heel-.022,.024,.111],.008],
        [[heel+.18-u,.007,.198],[heel-.019,.017,.133],.004]],[0,1,0],F);
      for(const d of [-1,0,1])s.jointed([[heel-.016,.029,z],[heel+.091,.014,z+.053*d],
        [heel+.232-.04*Math.abs(d),.009,z+.094*d]],[.013,.009,.005],F,5);
    }});
}

function neck(b:RigBuilder,id:Bird,p:Plumage,tag:string,x:number,y:number){
  const {young,male}=b.v;
  const tall=y-.502,swan=isSwan(id),goose=isGoose(id);
  const reach=(k:number)=>.502+k*tall;
  const thin=young&&swan?.091:swan?.059:goose?.073:.097;
  const bend=swan?-.11:goose?-.056:-.035,m=x+bend;
  b.part('neck','torso',[.322,.511,0],s=>{
    const base:Ring[]=[[.29,.456,.129,.134],[.382,reach(.129),.14,.136],
      [m+.009,reach(.322),thin*1.24,thin*1.15],[m,reach(.507),thin*1.07,thin],
      [m-.016,reach(.624),thin,thin]];
    if(id==='mallard'&&male&&!young){
      base[2]=[m+.006,reach(.329),thin*1.211,thin*1.141];
      base.splice(3,0,[m+.001,reach(.397),thin*1.161,thin*1.11]);
    }
    s.limb(base,(a,i)=>{
      if(young)return a<44?p.back:p.neck;
      if(id==='nene')return a<39?ink:a<73?'#705039':p.neck;
      if(id==='bar_headed_goose'||id==='pintail'&&male)return a<73?p.neck:chalk;
      if(id==='mallard'&&male)return i===2?chalk:i<2?p.breast:p.neck;
      if(id==='shoveler'&&male)return i<2?chalk:p.neck;
      if(id==='black_necked_swan'||id==='canada_goose')return i===0?p.breast:p.neck;
      return i===0?p.breast:p.neck;
    },{seg:9,caps:'none'});
    if(id==='nene'&&!young&&s.fine)for(let k=0;k<5;k++){
      const xx=m-.064+k*.032;
      s.stamp(stripe([[xx-.014,reach(.22)],[xx,reach(.41)],[xx-.016,reach(.59)]],[.003,.008,.002]),dark,{eps:.004});
    }
  },{tag});
  b.part('neck2','neck',[m-.015,reach(.596),0],s=>{
    s.limb([[m-.015,reach(.561),thin*1.034,thin],[m-.022,reach(.744),thin*.93,thin*.93],
      [m+.009,reach(.89),thin,thin],[x,reach(.987),thin*1.14,thin]],
      (a,i)=>{
        if(id==='nene'&&!young&&i>1)return ink;
        if((id==='bar_headed_goose'||id==='pintail'&&male)&&!young)return a<68?p.neck:chalk;
        return a>(id==='canada_goose'?180:142)?p.throat:p.neck;
      },{seg:9,caps:'none'});
  },{tag});
}

function motion(id:Bird):NonNullable<Plan['pose']>{
  const swan=isSwan(id),duck=isDuck(id);
  return (j,c)=>{
    const neck=j.at('neck'),nape=j.at('neck2'),head=j.at('head');
    const t=c.t+c.seed*11,wet=1-c.dry,glide=wet*Math.sin((swan?2.5:3.5)*t);
    j.oy[0]+=.012*glide;j.rx[0]+=.029*glide;
    j.rz[neck]+=.065*glide;j.rz[nape]-=.042*glide;
    j.ry[head]+=.055*wet*Math.sin(2.58*t)*Math.sin(.91*t);
    const tail=j.at('tail');
    j.rz[tail]-=id==='ruddy_duck'?.78+.258*Math.sin(t*2):.042*Math.sin(t*8)*wet;
    if(duck){
      const wag=Math.max(0,Math.sin(t*1.22)-.85)*6.5;
      j.ry[tail]+=.23*wag*Math.sin(t*28);
    }
    const bow=swan?c.p.fan:0;
    if(bow>.001){
      const beat=2.48*(c.displayTime??c.t)-(c.male?0:.67);
      const dip=bow*(.5-.5*Math.cos(beat));
      j.rz[neck]-=.887*dip;j.rz[nape]+=.601*dip;j.rz[head]-=.432*dip;
      j.rz[0]-=.109*dip;j.ry[neck]=.11*Math.sin(beat)*bow;
    }
    if(c.act==='sleep'){
      j.ry[neck]=duck?1.81:1.22;j.ry[nape]=duck?.976:.652;
      j.rz[neck]=duck?.688:.564;j.rz[nape]=duck?-.65:-1.376;j.rz[head]=-.667;
    }
    if(c.act==='roar')j.rz[j.at('jaw')]-=.29*c.p.jaw;
    for(const i of j.rig.wings){
      const side=j.rig.parts[i].side,k=c.p.wing*(c.act==='rear'?1.09:.635)*(1-bow)+bow*.219;
      j.ry[i]=side*1.211*k;j.rx[i]=-side*(.413+.402*Math.sin(c.t*(duck?10:7)))*k;
      j.rz[i]=-.351*k;
    }
  };
}

function draw(id:Bird):RigSpec{
  const duck=isDuck(id),swan=isSwan(id),pin=id==='pintail',ruddy=id==='ruddy_duck';
  const len=pin?1.89:id==='shoveler'?1.778:ruddy?1.59:swan?1.612:1.65;
  return {
    size:SPECIES[id].size,len,wingspan:swan?2.52:2.21,young:duck?.383:.335,female:duck?.91:.944,joinedNeck:true,
    plan:{...BIRD,...(swan?{display:'bow' as const}:{}),walk:'waddle',run:'waddle',stride:duck?.902:1.06,
      bob:duck?.112:.071,neckW:duck?[.7,.3]:[.606,.394],neckMax:duck?2.89:3.21,headDown:duck?-.817:-1.071,
      oneLeg:.064,shy:.26,look:1.08,waterline:ruddy?.484:duck?.38:.365,swimPitch:.012,airing:true,
      pose:motion(id)},
    build(b){
      const {young,male}=b.v,tag=young?'chick':duck&&!male?'hen':'';
      const p=plumage(id,b.v);
      b.part('torso',null,[-.032,.482,0],s=>{
        contour(s,p,id,duck&&!male&&!young);
        if(young)pelt(s,{n:45,long:.056,wide:.056,flow:()=>[-1,-.26,.061],tint:.16});
      },{tag});
      b.part('tail','torso',[-.474,.546,0],s=>tail(s,p,id,male&&!young),{tag});
      b.pair('wing','torso',[.224,.585,.13],s=>wing(s,p,id,male&&!young,young),{chiral:true,tag});
      const x=swan?.465:pin?.541:ruddy?.427:isGoose(id)?.526:.504;
      const y=young&&swan?.958:young&&isGoose(id)?.971:height[id];
      neck(b,id,p,tag,x,y);
      head(b,id,p,x,y,tag);
      paddles(b,id,p,tag);
    }
  };
}

export const WATERFOWL_RIGS=Object.fromEntries(WATERFOWL_IDS.map(id=>[id,draw(id)])) as Record<Bird,RigSpec>;
