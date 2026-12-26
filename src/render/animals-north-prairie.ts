// Two hunters from the open prairie. The coyote carries its tail low,
// the much broader badger has a short tail and a white stripe over its nose.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, nosePad, shade, stripe } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';

const black='#282124',buff='#F4E3BE';

export const coyote:RigSpec={
  size:.308,len:1.166,young:.335,female:.936,
  plan:{
    run:'gallop',walk:'lateral',eat:'gnaw',sleep:['curl','sternal'],sit:'dog',foldHock:true,voice:'howl',
    stride:1.069,headDown:-.362,walkNeck:-.168,runNeck:-.309,look:1.1,shy:.32,
    tail:'sway',tailRest:-.093,tailRun:.291,tailUp:.72,stoop:[.324,.117],
    pose(j,c){
      if(c.act==='roar'){
        const yip=Math.pow(.5+.5*Math.cos(14*c.t),3)*c.p.jaw;
        j.rz[j.at('jaw')]-=.157*yip;
        j.rz[j.at('neck')]+=.075*yip;
      }
    }
  },
  build(b){
    const pup=b.v.young,tag=pup?'pup':'';
    const gray=pup?'#7F6452':'#93816C',grizzle=pup?'#4C3F39':'#59483D',
      cinnamon=pup?'#925D39':'#B9763C',leg=pup?'#B1845C':'#CE9F65',bone=pup?'#DAC6A2':buff;
    b.part('torso',null,[-.026,.521,0],s=>{
      s.hull([[-.406,.612,.455,.033],[-.338,.682,.411,.089],[-.157,.679,.415,.105],[-.046,.664,.364,.117],
        [.102,.684,.301,.133],[.254,.7,.327,.125],[.361,.62,.392,.071],[.392,.574,.432,.043]],
        (a,i)=>a<36?grizzle:a<86?gray:a>126?bone:i>=4?cinnamon:leg,{seg:9,soft:7});
      s.stamp(stripe([[.271,.638],[.196,.574],[.174,.507]],[.015,.035,.003]),grizzle);
      pelt(s,{n:69,close:319,far:12,seed:16,long:pup?.054:.105,wide:.072,
        keep:(x,y,z,n)=>y>.436&&n[1]>-.34,flow:()=>[-1,-.34,.036],tint:.21,lift:.224,color:gray});
    },{tag});
    b.part('neck','torso',[.244,.541,0],s=>{
      s.limb([[.174,.523,.124,.11],[.321,.601,.141,.116],[.424,.69,.132,.119],[.501,.742,.087,.081]],
        (a,i)=>a<48?grizzle:a<97?i===2?cinnamon:gray:bone,{seg:8});
      pelt(s,{n:59,close:196,far:10,seed:22,long:pup?.065:.119,wide:.076,flow:()=>[-1,-.51,.029],lift:.307,tint:.38,color:gray});
    },{tag});
    b.part('head','neck',[.481,.736,0],s=>{
      s.limb([[.429,.744,.064,.072],[.515,.761,.097,.094],[.596,.741,.076,.067,.082],
        [.643,.717,.042,.045,.044],[.747,.699,.037,.034,.03],[.774,.7,.026,.028]],
        (a,i)=>a<32&&i<2?grizzle:a<69?cinnamon:a<108&&i<3?leg:bone,{seg:9,soft:6});
      s.stamp(stripe([[.508,.745],[.568,.748],[.63,.734],[.693,.701]],[.026,.037,.016,.006]),'#633D2C');
      s.stamp(stripe([[.464,.678],[.509,.691],[.579,.717],[.627,.709]],[.002,.024,.017,.001]),bone);
      s.stamp(stripe([[.542,.789],[.584,.784],[.618,.767]],[.004,.015,.004]),bone);
      s.stamp(stripe([[.582,.693],[.668,.677],[.758,.679]],[.006,.005,.002]),'#3F2922');
      pelt(s,{n:32,close:105,seed:14,both:true,long:pup?.042:.079,wide:.049,
        keep:(x,y,z)=>x<.55&&y<.785&&z>.061,flow:()=>[-1,-.616,.36],lift:.362,hang:.153});
      s.gaze(.593,.753,.0163,black,{iris:pup?'#675646':'#A8752B',lid:'#201A1C',tilt:.157});
      nosePad(s,.774,.712,.029,.78);
    },{tag});
    b.part('jaw','head',[.573,.683,0],s=>s.limb([[.554,.68,.028,.051],[.646,.658,.021,.041],
      [.716,.66,.015,.03],[.756,.666,.006,.017]],shade('#421E21',bone,bone,61),{seg:5}),{tag});
    b.pair('ear','head',[.491,.828,.055],s=>s.leaf([.492,.811,.056],[.459,pup?.944:.991,.099],.115,
      [.839,.017,.487],cinnamon,pup?'#5A4543':'#785653',{cup:.036,broad:.261,foot:.757}),{chiral:true,tag});
    b.part('tail','torso',[-.38,.595,0],s=>{
      s.limb([[-.346,.618,.035],[-.449,.559,.059],[-.538,.461,.068],[-.6,.374,.063]],
        (a,i)=>i===1&&a<42?black:a<64?grizzle:a<112?gray:leg,{seg:6});
      pelt(s,{n:41,close:137,long:.089,wide:.059,flow:()=>[-.81,-1,.04],lift:.27,tint:.14});
    },{tag});
    b.part('tail2','tail',[-.58,.398,0],s=>{
      s.limb([[-.571,.421,.064],[-.655,.328,.059],[-.716,.268,.046],[-.782,.236,.012]],
        (a,i)=>i>0?black:a<98?gray:leg,{seg:6});
      pelt(s,{n:32,close:106,long:.068,wide:.046,flow:()=>[-1,-.565,.03],lift:.215});
    },{tag});
    const upper=shade(cinnamon,leg,bone),low=bands(leg,leg,bone);
    pawLeg(b,'front',{x:.237,y:.506,k:.308,z:.078,top:.103,wide:.054,arm:.039,bone:.023,paw:.031,
      up:upper,low,toes:bone,claw:black,foot:.023,tag,
      markLow:s=>s.stamp(stripe([[.213,.283],[.246,.221],[.257,.148]],[.003,.013,.002]),grizzle)});
    pawLeg(b,'hind',{x:-.264,y:.531,k:.18,z:.073,top:.117,wide:.058,arm:.047,bone:.024,paw:.031,
      up:upper,low,toes:bone,claw:black,back:.102,foot:-.068,tag});
    b.muzzle=[.787,.666];
  }
};

export const american_badger:RigSpec={
  size:.197,len:.792,young:.386,female:.856,
  plan:{
    walk:'lateral',run:'bound',eat:'gnaw',sleep:['curl','side'],sit:'dog',voice:'stamp',shy:.315,
    headDown:-.309,walkNeck:-.154,runNeck:-.113,stride:.877,look:.764,tail:'sway',tailRun:.16,tailRest:.032,
    stoop:[.337,.096],
    pose(j,c){
      if(c.dig){
        j.rz[j.at('head')]+=.055*Math.sin(c.t*25.2-.3);
        j.rx[0]+=.053*Math.sin(c.t*12.6+.2);
      }
    }
  },
  build(b){
    const tag=b.v.young?'cub':'',grain=b.v.young?'#9A856E':'#91846E',dusk='#594E42',
      dark='#302825',honey='#C99E64',pale='#FBEACB';
    b.part('torso',null,[-.028,.166,0],s=>{
      s.hull([[-.345,.209,.139,.061],[-.292,.275,.093,.137],[-.163,.319,.075,.169],[.058,.31,.074,.171],
        [.181,.281,.085,.147],[.267,.235,.099,.083]],(a,i)=>a<13&&i>2?pale:a<46?dusk:a<100?grain:a<133?honey:dark,{seg:11});
      pelt(s,{n:126,close:510,far:20,color:grain,both:true,long:(x,y)=>y<.196?.071:.091,wide:.067,
        flow:()=>[-1,-.75,.087],keep:(x,y,z)=>y>.132&&(x<.04||Math.abs(z)>.048),hang:.217,lift:.148,seed:27,tint:.31});
    },{tag});
    b.part('neck','torso',[.168,.182,0],s=>{
      s.limb([[.124,.186,.113,.126],[.225,.201,.093,.135],[.303,.2,.082,.096]],
        shade(dusk,grain,honey,43,108),{seg:9,caps:'none'});
      s.stamp(stripe([[.101,0],[.233,0],[.345,0]],[.008,.022,.029]),pale,{from:'top'});
      pelt(s,{n:32,close:94,long:.062,wide:.054,flow:()=>[-1,-.5,.046],keep:(_x,y,z)=>y>.154&&Math.abs(z)>.047});
    },{tag});
    b.part('head','neck',[.266,.204,0],s=>{
      s.hull([[.216,.247,.148,.055],[.266,.296,.122,.108],[.337,.279,.124,.1],[.389,.236,.122,.069],
        [.447,.211,.147,.039],[.461,.19,.164,.022]],(a,i)=>a<54?dark:i>3?black:pale,{seg:11,soft:4});
      // In this species the white blaze runs right to the nose between two dark cheek bands.
      s.stamp(stripe([[.211,0],[.302,0],[.368,0],[.428,0],[.466,0]],[.019,.023,.021,.016,.011]),pale,{from:'top'});
      s.stamp(stripe([[.261,.284],[.291,.241],[.306,.194],[.354,.151]],[.003,.02,.021,.003]),dark);
      s.stamp(stripe([[.278,.278],[.342,.242],[.382,.212],[.437,.178]],[.012,.026,.025,.005]),black);
      s.stamp(stripe([[.372,.146],[.408,.159],[.444,.16]],[.001,.005,.001]),'#372A27');
      s.gaze(.366,.218,.0118,'#151114',{iris:'#71432A',lid:'#160F0E',tilt:.188});
      nosePad(s,.459,.191,.026,.707);
    },{tag});
    b.pair('ear','head',[.258,.24,.081],s=>s.leaf([.267,.23,.08],[.225,.29,.104],
      .062,[.71,.152,.561],dark,'#9F7858',{broad:.63,foot:.612}),{chiral:true});
    b.part('jaw','head',[.33,.157,0],s=>s.limb([[.327,.153,.024,.052],[.396,.144,.017,.04],[.437,.15,.011,.024]],
      shade(dark,pale,pale),{seg:6}));
    b.part('tail','torso',[-.312,.181,0],s=>{
      s.limb([[-.306,.196,.045],[-.37,.154,.053],[-.447,.134,.036],[-.501,.117,.006]],bands(grain,honey,pale),{seg:6});
      pelt(s,{n:26,close:103,long:.045,wide:.031,flow:()=>[-1,-.24,.037],lift:.214});
    },{tag});
    pawLeg(b,'front',{x:.163,y:.19,k:.089,z:.097,top:.073,wide:.056,arm:.049,bone:.034,paw:.037,
      up:dark,low:black,toes:black,markLow:s=>{
        for(let i=-2;i<=2;i++){
          const z=.097+i*.014,x=.217-Math.abs(i)*.005;
          s.jointed([[x,.027,z],[x+.025,.031,z],[x+.048,.021,z+i*.002],[x+.059,.005,z+i*.003]],
            [.008,.007,.0045,.0017],'#D8C1A2',5);
        }
      }});
    pawLeg(b,'hind',{x:-.196,y:.193,k:.078,z:.102,top:.081,wide:.052,arm:.054,bone:.029,paw:.034,
      up:dark,low:black,toes:black,claw:'#DCC6A6',back:.037,foot:-.028});
    b.muzzle=[.475,.162];
  }
};
