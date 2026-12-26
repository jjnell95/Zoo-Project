// Fur and whiskers of the forest floor and canopy.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const ink='#221D20',soot='#312B2A',ivory='#FCEFD4';
const sides=[-1,1] as const;

function whiskers(s:Shape,x:number,y:number,z:number,l:number,hue:string){
  if(!s.fine)return;
  for(const side of sides){
    const n=s.detail>1?19:7;
    for(let i=0;i<n;i++){
      const a=i/n, len=l*(.64+.36*a), h=len*Math.sin(2.4*i+.98), d=len*(.11+.32*Math.cos(i*4.39));
      const p=(t:number):V3=>[x+d*t-.46*len*t*t,y-.075*a*l+h*.32*t+len*(.51*t-.74*t*t),side*(z+len*t)];
      const r=l*(s.detail>1?.0069:.0091);
      if(s.detail>1)s.jointed([p(0),p(.29),p(.65),p(1)],[r,.85*r,.55*r,.17*r],hue,3);
      else {
        const mid=p(.53),edge:V3=[mid[0],mid[1]+r,mid[2]];
        s.sheet([[p(0),[x,y-.075*a*l+2*r,z*side],edge,mid],[mid,edge,p(1)]],hue);
      }
    }
  }
}

export const binturong:RigSpec={
  size:.302,len:.889,young:.335,female:1.117,
  plan:{walk:'lateral',run:'trot',eat:'gnaw',headDown:-.429,walkNeck:-.164,runNeck:-.19,
    sleep:['huddle','sternal'],sit:'squat',grip:[.005,.005],erect:1.22,
    carry:{at:[-.047,.392,.023],how:'back',mine:[-.036,.118,0]},
    tail:'sway',tailRun:.282,tailRest:.027,tailUp:.367,heave:.049,stride:1.05,shy:.316,oneLeg:0,
    pose(j,c){
      j.rz[j.rig.tail[3]]-=.106*Math.sin(c.t*.85+c.seed);
    }},
  build(b){
    const cub=b.v.young,tag=cub?'cub':'adult',fur=cub?'#544843':'#352F30',
      black=cub?'#3D3533':'#252125',silver=cub?'#AE9782':'#9D9183',tips=cub?'#7C6958':'#5B5350';
    b.part('torso',null,[-.013,.275,0],s=>{
      s.hull([[-.381,.331,.217,.051],[-.319,.399,.151,.11],[-.216,.436,.129,.145],
        [-.072,.411,.121,.152],[.077,.396,.133,.135],[.203,.383,.149,.119],[.302,.324,.203,.072]],
        shade(tips,fur,black,33,131),{seg:9});
      pelt(s,{n:84,close:386,far:24,both:true,seed:27,wide:.031,long:(x,y)=>y>.26?.071:.06,
        hang:.198,lift:.179,flow:(x,y)=>[x<-.18?-.35:-.93,y>.365?-.46:-1,0],color:fur,tint:.831});
    },{tag});
    b.part('neck','torso',[.204,.295,0],s=>{
      s.limb([[.145,.253,.125,.109],[.239,.304,.119,.107],[.337,.329,.092,.085]],fur,{seg:8});
      pelt(s,{n:36,far:6,close:104,seed:186,both:true,long:.071,wide:.032,hang:.21,lift:.23,tint:.72,
        color:fur,flow:()=>[-.78,-1,0]});
    },{tag});
    b.part('head','neck',[.321,.338,0],s=>{
      s.grain=.000002;
      s.hull([[.249,.386,.284,.059],[.292,.429,.25,.099],[.359,.425,.24,.113],
        [.396,.408,.238,.102],[.442,.367,.239,.079],[.479,.346,.251,.053],[.5,.323,.269,.033]],
        (a,i)=>i>=4?silver:a>124?tips:fur,{seg:9});
      pelt(s,{n:49,close:151,far:11,both:true,seed:45,wide:.029,long:.048,hang:.135,lift:.187,
        flow:()=>[-1,-.74,0],color:fur,tint:.94,keep:(x,y)=>x<.391&&Math.hypot(x-.411,y-.356)>.054});
      s.stamp(stripe([[.452,.341],[.397,.313],[.346,.299],[.292,.328]],[.023,.028,.038,.001]),silver);
      s.stamp(stripe([[.442,.363],[.41,.388],[.361,.396],[.299,.39]],[.001,.011,.01,.001]),'#938777');
      s.stamp(blot(.413,.35,.029,8,.07,1.32,.946),black);
      s.orb(.413,.353,.078,.021,[.74,.15,.64],'#B37C4C',ink,.657,.51);
      nosePad(s,.491,.323,.036,.816);
      for(const z of sides){
        // A round pinna with a long tassel of black hair.
        s.leaf([.308,.378,.074*z],[.273,.44,.131*z],.078,[.69,.36,z],silver,ink,{broad:.625,cup:.033});
        for(let i=0;i<(s.detail>1?17:5);i++){
          const q=Math.sin(i*2.4);
          s.lock([.308+.014*q,.393+.013*q,.099*z],[.213+.029*Math.cos(i*3.6),.448+.027*q,(.17+.029*q)*z],
            s.detail>1?.013:.024,[.1,.47,z],fur,ink,true);
        }
      }
      whiskers(s,.46,.305,.054,.206,ivory);
    },{tag});
    b.part('jaw','head',[.397,.269,0],s=>{
      s.limb([[.384,.269,.041,.069],[.437,.256,.028,.053],[.481,.263,.017,.032]],shade(ink,silver,tips),{seg:6});
    },{tag});
    const tail: [number,number,number][]=[
      [-.299,.329,.068],[-.399,.305,.072],[-.491,.259,.068],[-.567,.205,.064],
      [-.649,.142,.06],[-.726,.107,.054],[-.812,.103,.049],[-.898,.124,.045],
      [-.954,.168,.041],[-.981,.223,.037],[-.973,.28,.033],[-.935,.318,.029],
      [-.886,.328,.025],[-.843,.308,.021],[-.826,.28,.012]];
    for(let i=0;i<4;i++){
      const start=i*3,part=i?'tail'+(i+1):'tail',parent=i===0?'torso':i===1?'tail':'tail'+i;
      b.part(part,parent,[tail[start][0],tail[start][1],0],s=>{
        const rings=tail.slice(start,i<3?start+4:undefined);
        if(i){
          const [x,y,r]=rings[0],[px,py]=tail[start-1];
          rings[0]=[x+(px-x)*.44,y+(py-y)*.44,r*.98];
        }
        s.limb(rings,(a,q)=>i===3&&q>2&&a>105?'#907461':black,
          {seg:7,caps:i===3?'both':'end'});
        if(i<3)pelt(s,{n:14,far:3,close:46,both:true,seed:244+i,long:.052,wide:.025,hang:.143,lift:.24,
          color:fur,tint:.88,flow:()=>[-1,i<2?-.63:.24,0]});
      },{tag});
    }
    const pad={up:fur,low:bands(black,black,ink),toes:ink,claw:'#A08B71',five:true,tag};
    pawLeg(b,'front',{x:.194,y:.264,k:.134,z:.078,top:.092,wide:.062,arm:.057,bone:.039,paw:.04,
      toe:1.51,...pad});
    pawLeg(b,'hind',{x:-.243,y:.296,k:.163,z:.089,top:.127,wide:.07,arm:.064,bone:.041,paw:.042,
      toe:1.63,flat:true,foot:-.02,...pad});
    b.muzzle=[.493,.264];
  }
};

// Dark bands run through the eyes from the sides of the muzzle to the
// ears. The crown is white all the way to the back of the neck.
export const european_badger:RigSpec={
  size:.254,len:.83,young:.359,female:.913,
  plan:{walk:'lateral',run:'bound',eat:'gnaw',sleep:['curl','side'],sit:'dog',voice:'stamp',
    stride:.824,tail:'sway',tailRun:.22,tailRest:.045,walkNeck:-.136,runNeck:-.058,headDown:-.274,
    stoop:[.36,.123],shy:.367,
    pose(j,c){
      if(!c.dig)return;
      j.rx[0]+=.056*Math.sin(c.t*11.1);
      j.rz[j.rig.head]+=.057*Math.sin(c.t*22.2-.41);
    }},
  build(b){
    const cub=b.v.young,tag=cub?'cub':'adult',back=cub?'#998979':'#827E76',
      mid=cub?'#796C61':'#655F5B',coal=cub?'#443835':'#272324',white=cub?'#F7E6C8':'#EFE9D8';
    b.part('torso',null,[-.061,.198,0],s=>{
      s.hull([[-.346,.259,.113,.057],[-.29,.345,.081,.116],[-.175,.376,.059,.143],
        [-.061,.365,.065,.147],[.105,.337,.078,.137],[.186,.313,.098,.11],[.243,.276,.134,.07]],
        a=>a>116?coal:a>67?mid:back,{seg:10});
      pelt(s,{n:111,far:17,close:528,both:true,seed:462,long:.043,wide:.02,hang:.123,lift:.14,
        tint:.43,color:back,keep:(_,y)=>y>.133,flow:(x,y)=>[-1,y>.284?-.34:x<-.21?-.86:-.69,0]});
    },{tag});
    b.part('neck','torso',[.148,.214,0],s=>{
      s.limb([[.112,.202,.118,.128],[.204,.224,.109,.101],[.281,.212,.081,.078]],
        (a,i)=>a<26&&i>0?white:a<69?mid:coal,{seg:8});
      pelt(s,{n:23,far:5,close:138,both:true,seed:32,long:.052,wide:.025,hang:.14,lift:.182,
        tint:.32,color:mid,flow:()=>[-1,-.39,0]});
    },{tag});
    b.part('head','neck',[.263,.219,0],s=>{
      s.grain=.000002;
      s.hull([[.198,.286,.157,.052],[.251,.313,.131,.085],[.303,.299,.117,.088],
        [.358,.253,.095,.068],[.429,.193,.087,.049],[.482,.161,.102,.035],[.491,.145,.117,.023]],
        a=>a>138?coal:white,{seg:9});
      s.stamp(stripe([[.194,.268],[.236,.266],[.292,.249],[.343,.217],[.391,.171],[.435,.149],[.485,.138]],
        [.014,.046,.061,.055,.039,.024,.008]),ink,{eps:.002});
      s.gaze(.351,.212,.013,undefined,{iris:'#9B6039',lid:'#151316',fold:soot,tilt:-.351});
      nosePad(s,.484,.14,.032,.77);
      for(const z of sides){
        s.leaf([.246,.248,.063*z],[.235,.303,.106*z],.058,[.53,.16,z],white,ink,{broad:.615,cup:.009,foot:.69});
      }
      whiskers(s,.43,.124,.039,.088,soot);
    },{tag});
    b.part('jaw','head',[.352,.123,0],s=>{
      s.limb([[.31,.144,.032,.061],[.395,.096,.024,.047],[.465,.104,.014,.023]],coal,{seg:6});
    },{tag});
    b.part('tail','torso',[-.303,.223,0],s=>{
      s.limb([[-.288,.241,.043],[-.36,.215,.048],[-.409,.183,.037],[-.453,.167,.009]],
        bands(mid,back,'#CFC7B6'),{seg:7});
      pelt(s,{n:27,far:4,close:119,both:true,seed:37,long:.039,wide:.02,lift:.172,
        tint:.26,color:back,flow:()=>[-1,-.38,0]});
    },{tag});
    const paws={up:coal,low:ink,claw:'#C6AA80',toes:soot,five:true,tag};
    pawLeg(b,'front',{x:.148,y:.211,k:.109,z:.089,top:.079,wide:.062,arm:.049,bone:.038,paw:.037,
      toe:1.914,...paws});
    pawLeg(b,'hind',{x:-.212,y:.21,k:.118,z:.09,top:.104,wide:.072,arm:.062,bone:.036,paw:.038,
      toe:1.56,flat:true,...paws});
    b.muzzle=[.492,.109];
  }
};

// Martes zibellina. Low flexible torso, dense brush, rounded ears
// and a warm bib interrupting the dark winter coat.
export const sable:RigSpec={
  size:.186,len:.574,young:.337,female:.889,
  plan:{walk:'lateral',run:'bound',eat:'gnaw',sleep:['curl','side'],sit:'dog',shy:.405,look:1.27,
    headDown:-.323,walkNeck:-.137,runNeck:-.316,stride:1.25,tail:'sway',tailRest:.095,tailRun:.447,
    pose(j,c){
      const u=(1-c.mv)*(c.peek??0)*(.5+.5*Math.cos(c.t*3.61+c.seed));
      j.rz[j.rig.neck[0]]+=u*.459;
      j.rz[j.rig.head]-=u*.283;
    }},
  build(b){
    const kit=b.v.young,tag=kit?'kit':'adult',fur=kit?'#865637':'#543527',dark=kit?'#553528':'#352421',
      gold=kit?'#DFAB6F':'#CD8B47',face=kit?'#B27D56':'#91664A',ear='#EAC79A',paw='#2A2020';
    b.part('torso',null,[-.026,.171,0],s=>{
      s.hull([[-.237,.196,.139,.021],[-.193,.247,.113,.065],[-.121,.257,.101,.078],
        [-.04,.241,.086,.081],[.054,.224,.078,.071],[.117,.221,.091,.067],[.169,.199,.124,.04]],
        shade('#81533B',fur,dark,28,129),{seg:9,soft:4});
      pelt(s,{n:74,close:403,far:12,both:true,seed:443,long:.037,wide:.019,hang:.12,lift:.22,
        tint:.38,color:fur,flow:()=>[-1,-.84,0]});
    },{tag});
    b.part('neck','torso',[.124,.177,0],s=>{
      s.limb([[.095,.161,.07,.063],[.157,.192,.067,.066],[.198,.227,.055,.049],
        [.231,.257,.048,.044]],a=>a>124?gold:a<39?face:fur,{seg:8});
      s.stamp(stripe([[.213,.242],[.203,.197],[.169,.157],[.135,.123]],
        [.011,.036,.033,.002]),gold);
      pelt(s,{n:23,far:5,close:159,seed:328,both:true,long:.036,wide:.015,hang:.13,lift:.18,
        tint:.3,color:gold,flow:()=>[-.77,-1,0]});
    },{tag});
    b.part('head','neck',[.225,.249,0],s=>{
      s.grain=.0000014;
      s.hull([[.18,.282,.224,.031],[.215,.307,.204,.053],[.254,.309,.204,.059],
        [.285,.282,.211,.048],[.316,.262,.216,.032],[.338,.251,.222,.019]],
        (a,i)=>a>136?ear:i>=3?'#B38764':a<42?face:fur,{seg:8});
      s.stamp(stripe([[.192,.265],[.243,.246],[.283,.26],[.307,.246]],[.001,.016,.013,.002]),fur);
      s.stamp(stripe([[.212,.258],[.261,.273],[.281,.279],[.304,.262]],[.001,.006,.007,.001]),'#B88A60');
      s.orb(.286,.259,.045,.0132,[.69,.115,.71],'#8E572C',ink,.626,.659);
      nosePad(s,.332,.249,.018,.778);
      for(const z of sides){
        s.leaf([.219,.278,.037*z],[.198,.331,.067*z],.061,[.762,.164,z],ear,dark,{broad:.61,cup:.014,foot:.672});
      }
      whiskers(s,.309,.239,.026,.078,ear);
    },{tag});
    b.part('jaw','head',[.274,.224,0],s=>{
      s.limb([[.247,.226,.024,.042],[.291,.213,.014,.031],[.326,.221,.009,.019]],shade(ink,ear,ear),{seg:6});
    });
    b.part('tail','torso',[-.202,.192,0],s=>{
      s.limb([[-.191,.197,.027],[-.25,.19,.033],[-.286,.158,.036],[-.312,.123,.039]],fur,
        {seg:7,caps:'end'});
      pelt(s,{n:33,far:5,close:153,both:true,seed:45,long:.041,wide:.016,lift:.225,
        tint:.349,color:fur,flow:()=>[-1,-.68,0]});
    },{tag});
    b.part('tail2','tail',[-.312,.123,0],s=>{
      s.limb([[-.301,.142,.036],[-.342,.095,.038],[-.394,.084,.041],[-.447,.104,.033],[-.49,.137,.011]],
        bands(fur,dark,dark,paw),{seg:7});
      pelt(s,{n:46,far:7,close:194,both:true,seed:72,long:.041,wide:.018,lift:.245,
        tint:.31,color:dark,flow:x=>[-1,x<-.394?.41:-.24,0]});
    },{tag});
    const feet={up:fur,low:bands(dark,dark,paw),toes:paw,five:true,claw:'#AD956F',tag};
    pawLeg(b,'front',{x:.11,y:.148,k:.075,z:.044,top:.052,wide:.039,arm:.029,bone:.019,paw:.021,
      toe:1.53,...feet});
    pawLeg(b,'hind',{x:-.146,y:.163,k:.081,z:.051,top:.073,wide:.044,arm:.032,bone:.019,paw:.022,
      toe:1.52,flat:true,back:.002,foot:-.013,...feet});
    b.muzzle=[.336,.217];
  }
};
