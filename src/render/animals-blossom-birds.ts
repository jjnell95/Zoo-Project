import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Ring, type V3 } from './animals-rig.ts';
import { BIRD, birdLeg, craneDance } from './animals-birds.ts';
import { pelt } from './animals-pelt.ts';

const ink='#1D1F29',snow='#FFFCF2',pearl='#DEE2E3';

// The black bustle belongs to the inner wing. It moves out with the
// elbow, leaving a short white tail exposed as the pair bow.
export const red_crowned_crane:RigSpec={
  size:.367,len:1.36,young:.303,female:.945,wingspan:2.29,joinedNeck:true,
  plan:{
    ...BIRD,display:'dance',wade:true,bob:.074,neckW:[.739,.261],neckMax:3.18,
    headDown:-.89,sleep:['stork','tuck'],oneLeg:.51,shy:.32,pose:craneDance,
  },
  build(b){
    const young=b.v.young,tag=young?'colt':'adult',white=young?'#ECB671':snow,
      light=young?'#FFDCA2':pearl,grey=young?'#BB7749':'#B6C0CE',black=young?'#C7854D':ink,
      slate=young?'#CE8F55':'#323346',leg=young?'#765142':'#32323B';
    b.part('torso',null,[-.032,.815,0],s=>{
      s.hull([[-.467,.856,.737,.045],[-.31,.966,.69,.124],[-.146,1.004,.608,.174],
        [.043,1.01,.601,.178],[.224,.948,.658,.142],[.333,.853,.739,.069]],
        shade(white,white,light,56,113),{seg:10});
      if(young)pelt(s,{n:56,long:.04,wide:.03,flow:()=>[-1,-.326,.107]});
    },{tag});
    b.part('tail','torso',[-.34,.83,0],s=>{
      for(let i=-4;i<=4;i++)s.lock([-.3,.849,.019*i],[-.576+.01*i*i,.726,.029*i],.092,[0,1,.12*i],white,light,true);
    },{tag});
    b.pair('wing','torso',[.194,.9,.131],s=>{
      s.hull([[-.337,.911,.729,.032],[-.25,.973,.7,.051],[-.087,1.003,.66,.077],
        [.122,.962,.69,.07],[.247,.888,.753,.042]],shade(white,white,light),{seg:8,z:[.128,.148,.15,.123,.091]});
      for(let i=0;i<7;i++){
        const x=-.228+.065*i,y=.886+.044*Math.sin(2.9*i/6),z=.204-.0031*(i-2)**2;
        s.lock([x,y,z],[x-.17+.017*i,.685+.037*Math.cos(.7*i),z+.012],.113,[.15,.13,1],
          i%3?white:light,i%3?light:grey,true);
      }
    },{tag,chiral:true});
    b.pair('hand','wing',[-.233,.862,.16],s=>{
      s.hull([[-.597,.739,.684,.035],[-.468,.871,.677,.073],[-.326,.948,.699,.068],[-.209,.913,.742,.053]],
        shade(white,black,slate,50,114),{seg:8,z:[.076,.106,.131,.151]});
      for(let i=0;i<9;i++){
        const f=i/8,x=-.442+.233*f,z=.109+.092*f;
        s.lock([x,.881+.021*f,z],[young?-.554+.3*f:-.643+.32*f,(young?.708:.632)+.079*f-.039*Math.sin(i*.8),z+.035],.13,[0,.14,1],i%3?black:slate,black,true);
      }
      for(let i=0;i<5;i++)
        s.lock([-.25-.03*i,.915,.166-.015*i],[-.488-.034*i,.861-.032*i,.157-.015*i],.088,[0,.82,.5],white,light,true);
    },{tag,chiral:true});
    b.part('neck','torso',[.253,.824,0],s=>{
      s.limb([[.176,.781,.128,.095],[.282,.879,.094,.082],[.348,1.037,.063,.058],
        [.348,1.173,.048,.048],[.313,1.295,.043,.04]],(a,i)=>i<2?white:a<75?light:black,{seg:10,caps:'none'});
      for(const z of [-.031,.031])s.lock([.392,1.026,z],[.364,.849,z*1.4],.063,[.84,.19,z*19],white,light,true);
    },{tag});
    b.part('neck2','neck',[.312,1.283,0],s=>{
      s.limb([[.321,1.26,.044,.039],[.29,1.382,.041,.038],[.289,1.483,.041,.036],
        [.321,1.561,.046,.043],[.37,1.582,.055,.047]],a=>a<83?white:black,{seg:10,caps:'none'});
      s.stamp(stripe([[.271,1.47],[.282,1.536],[.317,1.593],[.374,1.606]],[.003,.019,.02,.014]),white);
    },{tag});
    b.part('head','neck2',[.365,1.584,0],s=>{
      const cap=young?'#AD602F':'#D91D2A';
      s.hull([[.299,1.615,1.58,.021],[.346,1.661,1.543,.055],[.403,1.664,1.541,.058],
        [.457,1.633,1.565,.038]],(a,i)=>a<53&&i>0?cap:i===0&&a<104?white:black,{seg:12});
      s.stamp(stripe([[.304,1.602],[.349,1.61],[.392,1.62],[.435,1.626]],[.02,.019,.011,.002]),white);
      s.stamp(stripe([[.339,1.643],[.391,1.647],[.456,1.628]],[.001,.015,.008]),cap);
      s.gaze(.415,1.602,young?.019:.016,ink,{iris:'#CE782D',lid:slate});
      s.limb([[.436,1.591,.022,.028],[.49,1.595,.02,.024],[.609,1.575,.014,.015],
        [.746,1.548,.002,.003]],shade('#E1CA84','#C29F62','#89723E',59,126),{seg:7});
      s.stamp(blot(.511,1.597,.0065,8,.02,2.67,.49),slate);
    },{tag});
    b.part('jaw','head',[.449,1.578,0],s=>s.limb([[.429,1.578,.017,.025],[.511,1.566,.011,.02],
      [.627,1.551,.006,.011],[.737,1.542,.002,.002]],'#967F49'),{tag});
    birdLeg(b,{hip:[.016,.763,.079],ankle:[-.048,.38],sole:[.004,0],thigh:.079,shin:.025,feather:.393,
      bone:.014,toe:.157,claws:true,up:bands(light,leg),low:leg,tag});
    b.muzzle=[.742,1.545];
  }
};

// The banded cape opens around the neck on separate joints. The hen and
// chick raise the wing coverts instead. A long, barred train trails behind.
export const golden_pheasant:RigSpec={
  size:.229,len:1.147,young:.42,female:.881,
  plan:{
    ...BIRD,oneLeg:0,bob:.31,stride:.84,walkNeck:-.14,headDown:-.89,
    pose(j,c){
      const t=c.observing??0,fan=Math.sin(Math.PI*t)**2;
      j.rz[j.at('neck')]+=.31*fan;
      j.ry[j.at('neck')]+=.53*fan*Math.sin(t*8.4);
      j.rz[j.rig.head]-=.23*fan;
      j.rz[j.at('tail')]-=fan*(.26+.07*Math.sin(t*36));
      j.ry[j.at('tail')]-=.36*fan;
      for(const side of [-1,1]){
        const cape=j.at(side>0?'capeR':'capeL');
        if(cape>=0){
          j.ry[cape]+=side*fan*.74;
          j.rz[cape]+=fan*.65;
          j.rx[cape]-=side*fan*.32;
        }
        j.ry[j.at(side>0?'wingR':'wingL')]+=side*fan*(.45+.08*Math.cos(42*t));
      }
    },
  },
  build(b){
    const chick=b.v.young,male=b.v.male&&!chick,tag=male?'cock':chick?'chick':'hen';
    const gold='#FFCE2C',orange='#F79016',russet='#A85825',navy='#18305C',
      upper=male?'#128979':chick?'#B57542':'#87613F',breast=male?'#D72718':chick?'#FFDB8D':'#CA965E',
      belly=male?'#B71221':chick?'#FFF4C8':'#E0BE87',leg=chick?'#D28B48':'#EEAE42',
      back=male?gold:upper,cheek=male?'#F4AD35':belly,bar=male?ink:'#54402D';
    b.part('torso',null,[-.014,.261,0],s=>{
      s.hull([[-.239,.335,.277,.04],[-.161,.385,.213,.094],[-.048,.397,.15,.12],
        [.075,.366,.129,.13],[.169,.337,.156,.105],[.23,.304,.201,.078],[.248,.293,.246,.052]],
        (a,i)=>a<56&&i<4?i<2?back:upper:a<122?breast:belly,{seg:10});
      if(!male)s.stamp(stripe([[-.191,.307],[-.106,.354],[.018,.349],[.129,.327]],[.002,.018,.017,.003]),bar);
    },{tag});
    b.part('tail','torso',[-.202,.319,0],s=>{
      // Each feather has its own arc and offset at the tip.
      for(let i=-2;i<=2;i++){
        const x=chick?-.297:male?-.731+.046*i*i:-.496+.03*i*i;
        const y=chick?.36:male?.122+.013*i*i:.224+.018*i*i;
        const point=(f:number):V3=>[-.188+(x+.188)*f,.321+f*(y-.321)+.09*f*(1-f)-.002*i*i,.018*i+.008*i*f];
        if(chick){s.lock(point(0),point(1),.052,[0,1,.42*i],bar,upper,true);continue;}
        const sections:Ring[]=[],z:number[]=[],bars=(s.fine?13:9)-Math.abs(i)*2;
        for(let k=0;k<=bars;k++){
          const f=k/bars,[x,y,w]=point(f);
          sections.push([x,y,k===bars?.002:.012,k===bars?.008:.03+.006*Math.sin(f*3)]);
          z.push(w);
        }
        s.limb(sections,(_,k)=>k%2?male?'#CB8752':breast:bar,{z,seg:5,maxBends:1});
      }
      if(male)for(const z of [-1,1])s.lock([-.173,.325,z*.04],[-.533,.193,z*.11],.069,[0,.54,z],gold,'#D3321F',true);
    },{tag});
    b.pair('wing','torso',[.121,.329,.086],s=>{
      s.hull([[-.248,.315,.276,.014],[-.176,.35,.241,.033],[-.091,.362,.206,.048],
        [.013,.358,.185,.052],[.095,.341,.226,.043],[.146,.315,.258,.023]],
        (a,i)=>male?(i<2?navy:a<77?upper:'#733224'):a<72?upper:breast,{seg:7,z:[.064,.077,.092,.096,.099,.087]});
      for(let k=0;k<6;k++){
        const x=-.127+.042*k,z=.124+.017*Math.sin(k*.64);
        s.lock([x,.31+.024*Math.sin(k*.51),z],[x-.117,.245+.027*Math.cos(k*.68),z+.002],.063,[0,.3,1],
          male?k<3?'#255591':'#944234':back,male?k<3?navy:'#60222E':belly,true);
        if(!male)s.stamp(stripe([[x-.023,.317],[x-.004,.282],[x-.018,.245]],[.001,.012,.002]),bar);
      }
      if(male)for(let i=0;i<4;i++)
        s.lock([.086-.047*i,.331,.117],[.009-.058*i,.347,.117],.067,[0,.79,.65],upper,'#174B4D',true);
    },{tag,chiral:true});
    b.part('neck','torso',[.141,.301,0],s=>{
      s.limb([[.133,.26,.097,.091],[.183,.337,.095,.081],[.208,.411,.063,.065],
        [.224,.476,.048,.05]],shade(upper,breast,cheek,45,136),{seg:9});
    },{tag});
    if(male)b.pair('cape','neck',[.222,.458,.043],s=>{
      for(let k=0;k<9;k++){
        const f=k/8,x=.092+.161*f,z=.063+.022*Math.sin(Math.PI*f),y=.441-.076*Math.sin(f*1.9);
        const tip:V3=[x-.025,y-.022,z];
        s.lock([.187+.056*f,.499-.017*f,.05],tip,.066,[0,.05,1],ink,navy,true);
        s.lock([.194+.054*f,.503-.012*f,.059],[tip[0]+.01,tip[1]+.008,z+.008],.028,[0,.12,1],gold,orange,true);
      }
    },{tag,chiral:true});
    b.part('head','neck',[.229,.481,0],s=>{
      s.hull([[.163,.521,.455,.024],[.211,.55,.431,.056],[.255,.553,.42,.067],
        [.301,.534,.441,.053],[.318,.508,.469,.031]],shade(back,cheek,belly,53,128),{seg:10});
      if(male){
        for(let i=-3;i<=3;i++)s.lock([.284,.531,.013*i],[.104+.008*i*i,.493,.024*i],
          .073,[0,.93,.31*i],gold,'#EF950B',true);
        s.stamp(blot(.279,.493,.035,10,.035,1.2,.88),'#FA8224');
      }else{
        s.stamp(stripe([[.20,.481],[.222,.486],[.267,.497],[.29,.49]],[.002,.008,.006,.002]),bar);
        s.stamp(stripe([[.203,.506],[.238,.519],[.29,.509]],[.003,.009,.005]),belly);
      }
      s.gaze(.274,.495,chick?.0177:.015,ink,{iris:male?'#FFE365':'#86441C',lid:male?russet:bar});
      s.hull([[.294,.498,.468,.029],[.322,.49,.465,.022],[.351,.472,.459,.013],[.355,.461,.453,.005]],male?gold:'#B28350',{seg:7});
    },{tag});
    b.part('jaw','head',[.3,.47,0],s=>s.limb([[.292,.466,.009,.024],[.324,.461,.008,.017],[.346,.463,.003,.006]],leg),{tag});
    birdLeg(b,{hip:[.021,.218,.069],ankle:[-.037,.089],sole:[.004,0],thigh:.054,shin:.019,
      bone:.008,toe:.074,claws:true,feather:.48,up:bands(belly,leg),low:leg,tag});
    b.muzzle=[.354,.456];
  }
};
