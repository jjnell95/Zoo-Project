// Adult side elevations in metres. Horns, feather tufts, jaws, ears and
// tails are attached to the moving skeleton. Juveniles use their own meshes.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, nosePad, shade, stripe, type Ring, type Shape, type V3 } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { pelt } from './animals-pelt.ts';

const ivory='#FFF1D6',dark='#2B2022',hoof='#403335';
const sides=[1,-1] as const;

export { amur_tiger } from './animals-big-cats.ts';

/** The lyre of the waterbuck has transverse ridges and bends forward at
 * the tips. An eland carries a pair of straighter, tightly twisted horns. */
function antelopeHorns(s:Shape,eland:boolean,bull:boolean){
  for(const side of sides) {
    const len=eland?(bull?.598:.676):.76,rad=eland?(bull?.059:.043):.047;
    const path=(t:number):V3=>eland?[.811-t*.315,1.602+t*len,side*(.066+t*.118)]:[
      .811-.416*t+.43*t*t*t,1.608+t*len-.08*Math.sin(Math.PI*t),side*(.066+.193*Math.sin(t*1.99))];
    const count=s.detail>1?27:s.fine?14:9,pts:V3[]=[],widths:number[]=[];
    for(let i=0;i<=count;i++){
      const t=i/count;
      pts.push(path(t));widths.push(rad*(1-t)**.758+.002);
    }
    s.jointed(pts,widths,'#453937',s.detail>1?10:7);
    if(eland){
      for(const offset of [0,Math.PI]){
        const helix:V3[]=[],r:number[]=[];
        for(let i=0;i<=count;i++){
          const t=i/count*.77,[x,y,z]=path(t),a=t*13+offset,d=rad*(1.01-t)**.77;
          helix.push([x+d*.86*Math.cos(a),y+d*.45*Math.cos(a),z+side*d*Math.sin(a)]);
          r.push(.003+d*.19);
        }
        s.jointed(helix,r,'#9D825B',3);
      }
    }else if(s.fine){
      const hoops=s.detail>1?14:7;
      for(let i=0;i<hoops;i++){
        const t=.05+i*.658/hoops,[x,y,z]=path(t),d=rad*(1-t)**.76;
        const hoop:V3[]=[];
        for(let j=0;j<=8;j++){
          const a=j*Math.PI*.25;
          hoop.push([x+d*Math.cos(a),y+d*(.58-1.4*t*t)*Math.cos(a)-side*d*.39*Math.sin(a),z+d*Math.sin(a)]);
        }
        s.jointed(hoop,hoop.map(()=>d*.178),'#80705A',3);
      }
    }
  }
}
function plainsAntelope(eland:boolean):RigSpec{
  return {
    size:eland?.73:.52,len:eland?2.18:2.12,young:eland?.375:.417,female:eland?.817:.873,
    plan:{sleep:['sternal'],chin:.32,walkNeck:-.11,runNeck:-.28,headDown:-.41,shy:eland?.21:.36,
      stride:eland?1.02:1.19,tail:'swish',waterline:.68},
    build(b){
      const bull=b.v.male&&!b.v.young,calf=b.v.young,large=eland&&bull,tag=calf?'calf':bull?'bull':'cow';
      const back=eland?large?'#755743':'#955731':'#4E362D',fur=eland?large?'#BC9567':calf?'#CE9356':'#CF995C':calf?'#B07F55':'#875F46';
      const pale=eland?'#F2D2A5':'#D5B596',mane=eland?'#56392B':'#483531';
      b.part('torso',null,[-.027,.958,0],s=>{
        if(eland){
          s.hull([[-.841,1.152,.828,.116],[-.733,1.295,.714,.253],[-.516,1.354,.628,.313],
            [-.203,1.34,.537,.341],[.119,1.373,.511,.353],[.365,large?1.502:1.415,.522,.304],
            [.552,1.373,.589,.254],[.718,1.162,.733,.14]],shade(back,fur,pale,25,128),{seg:10});
          for(let i=0;i<7;i++){
            const x=-.655+.156*i,y=.72+.142*Math.cos(i*1.45);
            s.stamp(stripe([[x-.06,1.424],[x-.035,1.28],[x+.019,1.01],[x+.073,y]],[.005,.02,.012,.001]),'#F5D7AC');
          }
          s.stamp(stripe([[.25,1.305],[.391,1.097],[.43,.953]],[.01,.045,.01]),mane);
        }else{
          s.hull([[-.791,1.129,.764,.111],[-.728,1.233,.766,.203],[-.535,1.293,.712,.257],
            [-.242,1.255,.667,.248],[.089,1.25,.614,.277],[.373,1.306,.583,.237],
            [.541,1.249,.682,.208],[.676,1.083,.815,.113]],shade(back,fur,pale,28,135),{seg:10});
          s.stamp(stripe([[-.748,1.086],[-.584,1.207],[-.496,1.164],[-.508,.965],[-.6,.825],[-.741,.842],[-.831,.922]],
            [.055,.051,.047,.057,.07,.056,.052]),ivory);
          if(s.fine)pelt(s,{n:58,close:640,long:.063,wide:.034,hang:.63,lift:.2,flow:()=>[-.5,-1,0]});
        }
      },{tag});
      b.part('neck','torso',[.408,1.062,0],s=>{
        const neck=large?'#896A4D':fur;
        s.limb([[.332,.978,large?.343:.246,large?.249:.181],[.597,1.219,large?.269:.209,large?.203:.147],[.819,1.518,.156,.115]],
          shade(back,neck,pale,28,139),{seg:9,caps:'none',bends:3});
        if(eland){
          // The dewlap hangs down the front of the bull's neck.
          const low=large?.5:calf?.86:.683;
          s.hull([[.541,.967,low+.174,.03],[.704,1.158,low,.062],[.823,1.339,low+.168,.055],[.914,1.408,1.176,.031]],
            shade(neck,large?'#B98454':'#D3A266',pale,40,112),{seg:7});
          for(let j=0;j<(s.fine?18:7);j++){
            const t=j/(s.fine?17:6),x=.335+.392*t,y=1.381+.22*t;
            s.lock([x,y-.06,0],[x-.062,y+.04+.035*Math.sin(t*4),0],.081,[0,.1,1],mane);
          }
        }else{
          s.stamp(stripe([[.654,1.136],[.802,1.229],[.918,1.249]],[.016,.086,.092]),ivory);
          pelt(s,{n:64,close:421,long:.094,wide:.041,hang:.61,lift:.27,flow:()=>[-.45,-.85,0]});
        }
      },{tag});
      b.part('head','neck',[.816,1.511,0],s=>{
        s.limb([[.729,1.569,.099,.095],[.851,1.526,.151,.125],[.982,1.429,.127,.111],
          [1.113,1.32,.082,.082],[1.217,1.266,.083,.086],[1.26,1.232,.053,.061]],
          (a,i)=>i>=4?'#302424':a>132?pale:a<38?back:fur,{seg:10});
        s.stamp(blot(.973,1.506,.048,8,.1,1.72,.82),eland?pale:ivory);
        s.stamp(stripe([[1.151,1.24],[1.184,1.307],[1.184,1.363]],[.01,.036,.022]),ivory);
        s.stamp(stripe([[1.186,1.318],[1.222,1.299],[1.234,1.271]],[0,.021,.002]),'#151219');
        if(eland){
          s.stamp(stripe([[.873,1.652],[.993,1.534],[1.131,1.32]],[.008,.035,.012]),large?'#402B2B':back);
          if(large)for(let i=0;i<11;i++)s.lock([.844,1.638,(i-5)*.013],[.945+.03*Math.sin(i),1.682,(i-5)*.016],.055,[1,.2,0],mane,'#866D53');
        }
        s.gaze(.953,1.477,.026,undefined,{...DOE,tilt:-.37});
        if(!calf&&(bull||eland))antelopeHorns(s,eland,bull);
      },{tag});
      b.part('jaw','head',[.861,1.443,0],s=>s.limb([[.837,1.436,.064,.084],[.997,1.329,.079,.084],[1.136,1.226,.048,.066],[1.217,1.204,.033,.052]],bands(fur,pale,ivory),{seg:7}),{tag});
      b.muzzle=[1.241,1.196];
      b.pair('ear','head',[.767,1.531,.092],s=>{
        s.leaf([.77,1.53,.09],[.65,1.676,.349],.154,[.95,.22,.31],back,ivory,{cup:.051,broad:.57});
        s.lock([.722,1.584,.202],[.673,1.653,.298],.063,[1,.13,.33],pale);
      },{chiral:true,tag});
      b.part('tail','torso',[-.739,1.159,0],s=>{
        if(eland)s.limb([[-.688,1.213,.043],[-.833,.969,.041],[-.872,.727,.032],[-.899,.559,.069],[-.884,.331,.016]],bands(fur,fur,mane,dark),{seg:6});
        else s.limb([[-.732,1.163,.036],[-.834,1.089,.055],[-.89,.943,.053],[-.933,.85,.026]],shade(back,fur,ivory,32,103),{seg:6});
      },{tag});
      const foot=bands(eland?mane:back,eland?'#F1C78D':'#67442F',ivory,hoof);
      hoofLeg(b,'front',{x:.396,y:.988,z:eland?.176:.129,k:.478,top:eland?.184:.147,arm:eland?.102:.086,bone:eland?.046:.038,
        hoof:eland?.065:.054,up:fur,low:foot,tag});
      hoofLeg(b,'hind',{x:-.457,y:1.057,z:eland?.184:.154,k:.518,top:eland?.258:.207,arm:eland?.116:.094,bone:eland?.043:.041,
        hoof:eland?.067:.054,up:fur,low:foot,tag});
    }
  };
}

export const eland=plainsAntelope(true);
export const waterbuck=plainsAntelope(false);


/** A pear-shaped body, a bare blue neck with red wattles and a horn
 * casque. Young keets wear longitudinal buff stripes instead of spots. */
export const guineafowl:RigSpec={
  size:.16,len:.61,young:.364,female:.944,plan:{...BIRD,bob:.31,stride:.72,oneLeg:0,runNeck:-.38,walkNeck:-.14},
  build(b){
    const keet=b.v.young,tag=keet?'keet':b.v.male?'cock':'hen';
    const chest=keet?'#D5A461':'#322F38',slate=keet?'#9A633B':'#49464C',skin=keet?'#F1CA7D':'#64A2B8';
    const beak=keet?'#EB9954':'#E1B279',deep=keet?'#68442B':'#223649';
    b.part('torso',null,[-.018,.285,0],s=>{
      s.hull(keet?[[-.19,.32,.253,.046],[-.156,.369,.202,.096],[-.115,.4,.171,.115],[-.029,.415,.146,.131],
        [.061,.397,.149,.129],[.148,.377,.194,.097],[.191,.334,.257,.06]]:[[-.258,.29,.236,.035],[-.212,.345,.205,.074],[-.128,.387,.157,.109],[-.036,.401,.135,.131],
        [.065,.382,.142,.12],[.147,.346,.185,.086],[.191,.304,.258,.049]],shade(slate,chest,keet?'#F0DA9A':'#76706D'),{seg:10});
      if(keet){
        for(let i=0;i<3;i++){
          const y=.395-.035*i;
          s.stamp(stripe([[-.191,y-.055],[-.119,y-.013],[.012,y],[.124,y-.02],[.187,y-.063]],[.007,.021,.023,.013,.001]),i===1?'#553329':'#FFECB5');
        }
        pelt(s,{n:72,close:380,long:.02,wide:.012,flow:()=>[-1,-.33,0],lift:.36});
      }
    },{tag});
    b.pair('wing','torso',[.094,.324,.088],s=>{
      if(keet){
        s.limb([[-.142,.284,.02,.012],[-.079,.302,.05,.028],[.012,.297,.054,.022],[.085,.29,.039,.019],[.118,.302,.017,.014]],
          shade('#825333','#D7AA6B','#F6D395'),{seg:8,z:[.095,.116,.128,.105,.093]});
        s.stamp(stripe([[-.146,.291],[-.053,.314],[.041,.315],[.109,.303]],[.003,.022,.014,.003]),'#FFE8A6',{eps:.0012});
        return;
      }
      // Feather tips step over each other towards the short, drooping tail.
      for(let i=0;i<6;i++){
        const y=.206+i*.022,x=-.238+.005*i;
        s.limb([[x,y-.018,.006,.006],[x+.078,y+.02,.026,.009],[-.05,y+.032,.026,.012],[.097,y+.016,.009,.009]],
          i%2?slate:chest,{seg:5,z:[.064,.107,.124,.094]});
      }
    },{tag,chiral:true});
    b.part('tail','torso',[-.187,.298,0],s=>s.limb(keet?[[-.136,.299,.042,.066],[-.181,.301,.031,.041],[-.207,.293,.009,.015]]:[[-.162,.29,.046,.077],[-.222,.263,.061,.069],[-.268,.212,.038,.044],[-.271,.172,.011,.025]],slate,{seg:7}),{tag});
    b.part('neck','torso',[.12,.297,0],s=>{
      s.limb(keet?[[.108,.28,.098,.081],[.148,.368,.078,.069],[.17,.427,.058,.053],[.185,.473,.04,.036]]:[[.108,.27,.096,.082],[.155,.331,.068,.056],[.177,.38,.045,.037],
        [.173,.43,.032,.029],[.185,.477,.027,.025]],bands(chest,chest,deep,skin),{seg:8});
      if(!keet)s.stamp(stripe([[.184,.367],[.183,.396],[.198,.427],[.18,.456]],[.02,.032,.02,.014]),'#4189AF');
    },{tag});
    b.part('head','neck',[.186,.475,0],s=>{
      s.hull(keet?[[.115,.493,.446,.028],[.149,.524,.426,.051],[.18,.537,.423,.06],[.218,.522,.435,.051],[.238,.493,.454,.029]]:
        [[.143,.487,.452,.024],[.168,.513,.444,.037],[.199,.519,.443,.041],[.225,.501,.45,.032],[.238,.487,.463,.019]],
        shade(keet?'#87472A':'#244C62',skin,keet?'#F0DA9A':'#6CB8D4'),{seg:10});
      if(keet){
        s.stamp(stripe([[.11,.483],[.155,.491],[.204,.485],[.233,.48]],[.011,.015,.014,.002]),dark,{eps:.001});
        s.stamp(stripe([[.105,.514],[.151,.516],[.199,.519],[.231,.494]],[.01,.014,.013,.007]),'#FFE8AC',{eps:.001});
        s.stamp(stripe([[.111,.521],[.158,.533],[.199,.529],[.215,.531]],[.02,.015,.017,.006]),'#5B351D',{eps:.001});
      }
      else{
        s.limb([[.193,.498,.021,.013],[.189,.518,.022,.017],[.166,b.v.male?.564:.548,.008,.006]],bands('#774020','#AA6937'),{seg:8});
        for(const z of sides){
          s.stud([.212,.459,z*.027],[.24,.44,z],.014,.011,'#C62917');
          s.limb([[.214,.464,.012,.01],[.224,.438,.014,.008],[.238,.428,.01,.005]],bands('#E14A20','#AF2018'),{z:[z*.024,z*.035,z*.039],seg:6});
        }
      }
      s.gaze(.202,.487,keet?.0125:.0094,dark,{iris:'#6C3823',lid:keet?dark:'#E57B4F'});
      s.hull([[.218,.488,.467,.02],[.246,.486,.465,.016],[.273,.47,.458,.005]],shade(beak,'#D7944C','#613A22'),{seg:6});
    },{tag});
    b.part('jaw','head',[.208,.467,0],s=>s.limb([[.213,.462,.008,.017],[.234,.456,.007,.014],[.265,.46,.004,.005]],beak,{seg:5}),{tag});
    b.muzzle=[.272,.457];
    birdLeg(b,{hip:[.029,.212,.066],ankle:[-.038,.091],sole:[.006,0],thigh:.047,shin:.019,bone:.0063,
      toe:.063,claws:true,up:bands(chest,'#716355'),low:keet?'#D49052':'#614F44',tag});
  }
};


/** Aardwolf. The mane and licking tongue have their own joints.
 * Short jaws and a sloping back distinguish this termite eater. */
export const aardwolf:RigSpec={
  size:.24,len:.887,young:.374,female:.97,
  plan:{
    run:'bound',sleep:['curl','sternal'],sit:'dog',eat:'gnaw',headDown:-.441,walkNeck:-.147,runNeck:-.27,
    tail:'sway',tailRest:.07,tailRun:.35,shy:.41,look:1.06,stride:1.1,stoop:[.36,.13],
    pose(j,c){
      const ready=(c.act==='eat'||c.act==='enrich'||c.act==='drink')?1:0;
      const lick=ready*(.5+.5*Math.sin(c.t*19));
      const tongue=j.at('tongue');
      j.sx[tongue]=.035+.965*lick;
      j.sy[tongue]=.04+.96*lick;
      j.rz[tongue]=-.13*lick;
      j.rz[j.at('jaw')]-=.153*lick;
      const alarm=Math.max(c.p.ears,c.act==='roar'?c.p.jaw:0,.51*c.run);
      j.rz[j.at('pinnae')]=.96*c.p.ears+.27*Math.pow(Math.max(0,Math.sin(c.t*3+c.seed*12)),16);
      j.sy[j.at('crest')]=.66+.55*alarm+.035*Math.sin(c.t*3+c.seed*7);
    }
  },
  build(b){
    const coat=b.v.young?'#DAB77F':'#D8A265',band='#362929',boot='#302827',ear='#38272B';
    const tag=b.v.young?'pup':'adult';
    b.part('torso',null,[-.02,.379,0],s=>{
      s.hull([[-.337,.391,.277,.054],[-.273,.475,.257,.088],[-.162,.492,.277,.1],
        [-.027,.505,.299,.089],[.145,.55,.273,.116],[.253,.555,.288,.105],[.33,.468,.344,.068]],shade('#845538',coat,'#F5D9A5'),{seg:9});
      if(s.fine)pelt(s,{n:98,close:244,long:.05,wide:.013,hang:.48,lift:.17,flow:()=>[-1,-.38,0]});
    },{tag});
    b.part('crest','torso',[.145,.535,0],s=>{
      const n=s.fine?61:17;
      for(let i=0;i<n;i++){
        const t=i/n,x=-.249+.543*t,y=.456+.108*t;
        const h=.016+.14*Math.sin(.14+t*2.53)+.027*Math.sin(19*i);
        s.lock([x,y-.084,.008*Math.sin(i*2)],[x-.083-.038*t,y+h,.014*Math.cos(i*4)],s.fine?.043:.09,[0,.02,1],
          i%3?'#885335':'#C88F54',i%7?dark:coat,true);
      }
    },{tag});
    b.part('neck','torso',[.203,.43,0],s=>s.limb([[.144,.407,.151,.105],[.282,.483,.114,.081],[.382,.531,.091,.067]],shade(band,coat,ivory),{caps:'none',seg:9}),{tag});
    b.part('head','neck',[.372,.503,0],s=>{
      s.hull([[.315,.532,.451,.052],[.357,.587,.433,.081],[.42,.578,.426,.076],[.461,.524,.432,.064],
        [.506,.49,.427,.047],[.569,.461,.423,.034],[.591,.449,.431,.023]],
        (a,i)=>i>=4?boot:a<35?'#A36331':a<123?coat:ivory,{seg:9});
      s.stamp(stripe([[.352,.488],[.413,.467],[.469,.448],[.529,.451]],[0,.035,.052,.009]),'#3B2A27');
      s.stamp(stripe([[.386,.518],[.437,.533],[.483,.508]],[.002,.021,.008]),ivory);
      s.gaze(.438,.504,.014,dark,{...DOE,iris:'#AE662D'});
      nosePad(s,.578,.454,.024);
    },{tag});
    b.part('pinnae','head',[.361,.546,0],s=>{
      for(const z of sides){
        s.leaf([.357,.542,z*.045],[.313,.693,z*.122],.112,[.8,.12,z*.58],ear,'#A5755E',{broad:.46,cup:.032});
        s.lock([.366,.557,z*.066],[.319,.669,z*.115],.063,[.93,.09,z*.5],'#D8B483','#59403A');
      }
    });
    b.part('jaw','head',[.407,.449,0],s=>s.limb([[.39,.456,.032,.062],[.471,.417,.025,.042],[.57,.418,.012,.029]],bands(coat,boot),{seg:6}),{tag});
    b.part('tongue','head',[.512,.422,0],s=>s.limb([[.512,.422,.007,.015],[.571,.417,.006,.013],[.606,.405,.005,.012],[.62,.393,.005,.009]],'#BD6D65',{seg:5}));
    b.muzzle=[.577,.412];
    b.part('tail','torso',[-.297,.398,0],s=>s.limb([[-.278,.41,.032],[-.374,.356,.046],[-.447,.29,.064],[-.52,.225,.071],[-.611,.186,.051],[-.674,.163,.011]],bands(coat,band,boot,dark,dark),{seg:7}),{tag});
    pawLeg(b,'front',{x:.219,y:.423,z:.069,k:.224,top:.073,arm:.036,bone:.021,paw:.028,up:coat,low:boot,toes:boot,claw:dark,tag});
    pawLeg(b,'hind',{x:-.206,y:.371,z:.07,k:.139,top:.092,arm:.047,bone:.019,paw:.027,up:coat,low:boot,toes:boot,claw:dark,tag});
  }
};


/** Low-slung mustelid with a silver mantle continuing from brow to
 * tail and heavy digging claws. The paws alternate at the burrow. */
export const honey_badger:RigSpec={
  size:.25,len:.994,young:.398,female:.821,
  plan:{
    walk:'lateral',run:'bound',sleep:['curl','side'],sit:'dog',eat:'gnaw',
    tail:'sway',voice:'stamp',tailRest:.01,tailRun:.12,tailUp:.61,headDown:-.35,
    walkNeck:-.19,runNeck:-.146,stride:.96,stoop:[.46,.087],look:.84,
    pose(j,c){
      if(c.act==='enrich'){
        const wave=Math.sin(c.t*12),lift=.5+.5*Math.sin(c.t*3);
        for(const [i,side] of ['R','L'].entries()){
          const t=(i?1:-1)*wave*lift;
          j.rz[j.at('frontUpper'+side)]+=.62*t;
          j.rz[j.at('frontLower'+side)]-=.54*Math.max(0,t)+.14*lift;
        }
        j.rz[j.at('neck')]+=.104*wave*lift;
      }
    }
  },
  build(b){
    const coat='#272328',paws='#171519',silver=b.v.young?'#998A7C':'#B3ACA2',white='#EFE1CA';
    const mantle=(a:number)=>a<61?silver:a<76?white:coat;
    const tag=b.v.young?'cub':'adult';
    b.part('torso',null,[0,.223,0],s=>{
      s.hull([[-.396,.284,.17,.041],[-.336,.338,.128,.108],[-.218,.363,.108,.136],
        [-.044,.331,.113,.142],[.124,.357,.111,.146],[.269,.355,.114,.121],[.327,.301,.172,.087]],mantle,{seg:13,soft:5});
      pelt(s,{n:89,close:757,long:.036,wide:.011,hang:.53,lift:.22,flow:()=>[-1,-.27,0]});
    },{tag});
    b.part('neck','torso',[.196,.248,0],s=>{
      s.limb([[.182,.241,.113,.135],[.272,.263,.107,.124],[.369,.291,.089,.095]],mantle,{seg:12,caps:'none',soft:5});
      if(s.fine)pelt(s,{n:36,close:260,long:.033,wide:.01,hang:.39,flow:()=>[-1,-.33,0]});
    },{tag});
    b.part('head','neck',[.344,.274,0],s=>{
      s.hull([[.291,.337,.2,.052],[.361,.401,.191,.098],[.442,.385,.183,.102],[.488,.348,.201,.081],
        [.544,.304,.215,.065],[.583,.285,.231,.043]],(a,i)=>i<2?mantle(a):i===2?(a<34?white:coat):a<32?'#423839':coat,{seg:12,soft:3});
      s.stamp(stripe([[.319,.326],[.378,.351],[.439,.356],[.48,.334]],[.009,.016,.02,.003]),white);
      s.stamp(stripe([[.453,.276],[.511,.247],[.577,.234]],[.002,.008,.002]),'#120F13');
      s.gaze(.47,.296,.016,'#130F11',{iris:'#834628',lid:'#09080B',tilt:-.27});
      nosePad(s,.58,.276,.034,.74);
      if(s.fine)for(const z of sides)for(let j=0;j<6;j++){
        const x=.536+.01*Math.sin(j*2.4),y=.261-j*.004;
        s.jointed([[x,y,z*.059],[x-.022,y-.004,z*.091],[x-.043,y-.018,z*(.115-.005*j)]],[.0012,.0008,.0003],'#C4B8AC',3);
      }
    },{tag});
    b.pair('ear','head',[.374,.275,.085],s=>{
      s.stud([.377,.282,.088],[.6,.21,.8],.024,.012,'#3E3332');
      s.stud([.386,.287,.094],[.61,.21,.75],.014,.006,paws);
    },{chiral:true});
    b.part('jaw','head',[.433,.237,0],s=>s.limb([[.426,.235,.043,.073],[.515,.211,.025,.057],[.569,.218,.018,.036]],bands(coat,'#382C2A'),{seg:8}));
    b.muzzle=[.573,.211];
    b.part('tail','torso',[-.339,.288,0],s=>{
      s.limb([[-.3,.281,.066],[-.409,.269,.057],[-.481,.308,.052],[-.544,.358,.05],[-.616,.401,.021]],(a,i)=>i>1?coat:mantle(a),{seg:9});
      if(s.fine)pelt(s,{n:30,close:188,long:.038,wide:.015,flow:()=>[-1,.19,0],lift:.25});
    },{tag});
    pawLeg(b,'front',{x:.225,y:.266,z:.083,k:.127,top:.085,wide:.062,arm:.057,bone:.042,paw:.041,toes:coat,up:coat,low:paws,
      markLow:s=>{
        for(let i=-2;i<=2;i++){
          const z=.083+i*.015,x=.29-Math.abs(i)*.006;
          s.jointed([[x,.029,z],[x+.025,.033,z],[x+.043,.024,z+i*.002],[x+.05,.008,z+i*.003]],[.01,.0085,.0055,.0016],'#CBB69A',5);
        }
      }});
    pawLeg(b,'hind',{x:-.247,y:.257,z:.08,k:.111,top:.104,wide:.069,arm:.071,bone:.036,paw:.043,toes:coat,claw:'#917F70',up:coat,low:paws});
  }
};

// Greater roadrunner. The long graduated tail levels with the back at
// speed. At rest the bird raises both tail and ragged crown to look about.
export const roadrunner:RigSpec={
  size:.186,len:.635,young:.438,female:.969,
  plan:{...BIRD,headDown:-.87,runNeck:-.69,walkNeck:-.26,stride:1.138,bob:.18,oneLeg:0,tailRun:0,
    pose(j,c){
      const alert=1-c.mv,beat=Math.sin(c.t*4.1+c.seed);
      j.rz[j.rig.tail[0]]-=.47*alert+.054*alert*beat;
      j.rz[j.at('crest')]-=.361*alert+.06*beat;
      j.rz[j.rig.head]+=.328*c.run;
    }},
  build(b){
    const chick=b.v.young,tag=chick?'chick':'adult',coal=chick?'#7A5337':'#423530',
      mantle=chick?'#B9874F':'#6A5441',buff=chick?'#F9D59A':'#E5BE83',bill=chick?'#9C734E':'#554130';
    b.part('torso',null,[-.015,.177,0],s=>{
      s.hull([[-.134,.185,.142,.021],[-.094,.207,.113,.047],[-.03,.233,.096,.062],
        [.038,.241,.108,.062],[.088,.224,.126,.042],[.117,.206,.155,.022]],
        shade(mantle,buff,ivory,72,112),{seg:9});
      if(chick)pelt(s,{n:48,close:210,long:.019,wide:.012,lift:.28,tint:.4,flow:()=>[-1,-.61,0]});
    },{tag});
    b.part('tail','torso',[-.106,.168,0],s=>{
      for(let i=-4;i<=4;i++){
        const t=i/4,d=Math.abs(t),z=.013*t,len=(.25-.079*d*d)*(chick?.53:1);
        const at=(u:number,v:number):V3=>[-.086-len*u,.174-.018*u-.011*d+.004*Math.sin(u*3),
          z+u*.021*t+v*.009];
        const blade=(a:number,c:number,from:number,to:number,color:string)=>{
          s.sheet([[at(a,-from),at(c,-to),at(c,to),at(a,from)]],color);
        };
        blade(0,.39,.75,1.08,mantle);
        blade(.39,.83,1.08,.89,i%2?'#4D574E':coal);
        blade(.83,.968,.89,.69,d>.36?ivory:coal);
        blade(.968,1,.69,.06,d>.36?ivory:coal);
      }
    },{tag});
    b.pair('wing','torso',[.054,.2,.043],s=>{
      s.limb([[-.147,.157,.005,.004],[-.077,.168,.033,.011],[-.016,.181,.043,.019],
        [.036,.187,.036,.012],[.076,.189,.018,.008]],shade(mantle,coal,dark),{seg:7,z:[.027,.045,.058,.053,.04]});
      for(let i=0;i<5;i++){
        const x=-.122+i*.011,y=.148+i*.014;
        s.stamp(stripe([[x,y],[x+.061,y+.013],[x+.106,y+.014]],[.001,.004,.001]),i%2?buff:ivory,{eps:.001});
      }
      s.stamp(blot(.025,.184,.019,7,.057,1.38,.82),ivory,{eps:.0017});
    },{tag,chiral:true});
    b.part('neck','torso',[.066,.187,0],s=>{
      s.limb([[.039,.182,.063,.055],[.087,.208,.056,.044],[.12,.263,.038,.033],[.145,.316,.031,.029]],
        shade(mantle,buff,ivory,52,112),{seg:8});
      for(let i=0;i<4;i++){
        const q=.018*i;
        s.stamp(stripe([[.097+q,.291],[.072+q,.245],[.035+q,.202]],[.003,.009,.002]),coal,{eps:.0015});
      }
    },{tag});
    b.part('head','neck',[.14,.31,0],s=>{
      s.grain=.0000006;
      s.hull([[.102,.338,.304,.02],[.132,.361,.285,.036],[.163,.357,.282,.041],
        [.187,.339,.291,.029],[.2,.323,.302,.018]],shade(coal,mantle,ivory,53,118),{seg:9});
      s.stamp(stripe([[.111,.314],[.142,.319],[.163,.317],[.193,.321]],[.005,.021,.016,.007]),dark,{eps:.0011});
      s.stamp(stripe([[.115,.316],[.134,.319],[.149,.318]],[.002,.01,.009]),chick?buff:'#DF612F',{eps:.0015});
      s.stamp(stripe([[.135,.316],[.147,.318],[.159,.321]],[.008,.012,.006]),chick?ivory:'#67BECB',{eps:.0018});
      s.stamp(stripe([[.11,.337],[.151,.339],[.185,.327]],[.001,.007,.001]),ivory,{eps:.0018});
      s.gaze(.166,.321,.0085,undefined,{iris:'#D8B34B',lid:dark,fold:coal});
      s.limb([[.182,.319,.013,.02],[.212,.32,.012,.013],[.26,.314,.006,.006],
        [.282,.305,.001,.001]],shade(bill,coal,dark),{seg:6});
    },{tag});
    b.part('crest','head',[.149,.347,0],s=>{
      for(let i=-5;i<=5;i++){
        const q=i/5,z=q*.024,h=.01*Math.cos(i*3.6);
        s.lock([.158,.347,z],[.064+h+.029*q*q,.365+h*.768,z*1.19],.021,
          [.2,1,.14],i%2?coal:mantle,i%3?coal:buff,true);
      }
    },{tag});
    b.part('jaw','head',[.184,.311,0],s=>{
      s.limb([[.177,.307,.01,.016],[.216,.303,.007,.011],[.268,.304,.002,.003]],bill,{seg:5});
    },{tag});
    birdLeg(b,{hip:[.013,.152,.036],ankle:[-.036,.076],sole:[.009,0],thigh:.022,shin:.012,bone:.0053,
      toe:.047,pairedToes:true,up:bands(buff,'#938064'),low:'#71644F',tag});
    b.muzzle=[.277,.302];
  }
};
