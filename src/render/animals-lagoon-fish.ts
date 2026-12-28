// A reef seen through glass. Body, peduncle and caudal fin share a
// continuous spine. The fins are cut from profiles, with separate leading
// and trailing edges so the outline reads even when the fish turns away.
import type { AQUARIUM_FISH } from '../content/ids.ts';
import { clamp } from '../core/grid.ts';
import { afloat, wing } from './animals-marine.ts';
import { profile } from './animals-paleo.ts';
import { blot, shade, stripe, type V2, type V3, type Shape, type Slice, type Blade } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

type Fish=Exclude<typeof AQUARIUM_FISH[number],'ribbon_eel'|'arapaima'|'arowana'|'barracuda'>;
type Outline='disc'|'spade'|'darter'|'bass'|'dart'|'perch'|'flat';
type Tail='round'|'notch'|'fork'|'crescent';
type Sail='veil'|'sail'|'comb'|'split'|'kite'|'flag'|'short'|'ribbon'|'trailing';
interface Form {
  id:Fish; size:number; body:Outline; tail:Tail; sail:Sail;
  // shoulder height above spine, breadth, caudal tip and resting angle
  h:number; w:number; fin:number; jaw:number;
  eye:[number,number,number,string];
  // back, flank, belly, fin, margin and tail
  colour:[string,string,string,string,string,string];
  marks:(s:Shape,young:boolean,male:boolean)=>void;
  fan?:number;
  filament?:number;
  fork?:number;
  variant?:'age'|'sex';
  youngColour?:Form['colour'];
  beat?:number;
}
const ink='#151521', white='#FFF6DA', turquoise='#43EBD5', blue='#197DB6';
const side:V3=[0,0,1], TAU=Math.PI*2;

function spot(s:Shape,x:number,y:number,r:number,c:string,k=1,sy=1,lift=1){
  s.stamp(blot(x,y,r,s.fine?10:6,.019,k,sy),c,{eps:.004*lift});
}
function line(s:Shape,points:V2[],widths:number[],colour:string,lift=1){
  s.stamp(stripe(points,widths),colour,{eps:.004*lift});
}
function bar(s:Shape,x:number,lean:number,h:number,w:number,colour:string,lift=1){
  line(s,[[x+lean,h],[x,.15*h],[x+lean*.42,-.48*h],[x-lean*.28,-h]],[w*.74,w,w*.85,w*.62],colour,lift);
}
function glints(s:Shape,x:number,y:number,n:number,c:string,span=.16,r=.013){
  if(!s.fine)return;
  for(let i=0;i<n;i++)spot(s,x+i*.079,y+span*Math.sin(i*7.686)*.69,r*(.97+.28*Math.cos(3*i)),c,1.25,.75,2.1);
}

function sections(p:Form):Slice[]{
  // Each station is the depth of the back, belly, and flank,
  // measured as a fraction of the maximum dimensions. The last two
  // rings form a distinct upper and lower lip.
  const h=p.h,w=p.w;
  const at=(x:number,top:number,bottom:number,wide:number):Slice=>[x,top*h,bottom*h,wide*w];
  const neck:Slice[]=[
    at(-.823,.212,-.225,.25),at(-.748,.21,-.183,.315),at(-.647,.294,-.254,.44),
  ];
  const disc=p.body==='disc'||p.body==='spade';
  const tall=p.body==='disc', blunt=p.body==='perch'||p.body==='bass';
  const flat=p.body==='flat', bent=p.body==='darter';
  const j=p.jaw;
  return [
    ...neck,at(-.5,tall?.641:disc?.58:.467,tall?-.622:disc?-.54:-.431,.579),
    at(-.28,tall?.86:.735,disc?-.818:-.686,.756),
    at(-.048,flat?.742:.924,tall?-.97:-.871,.898),
    at(.19,flat?.788:1,-.984,.976),at(.386,flat?.79:.98,flat?-1:-.941,1),
    at(.58,flat?.73:disc?.82:.89,blunt?-.86:-.759,.94),
    at(.727,bent?.945:flat?.665:blunt?.707:disc?.49:.649,blunt?-.669:-.544,.772),
    at(.841,bent?.785:flat?.569:blunt?.539:disc?.19:.365,blunt?-.471:-.362,.61),
    [.936,j+.093*h+(bent?.096:blunt?.041:.009),j-.075*h,w*(bent?.47:.381)],
    [1.016,j+(bent?.223:.069)*h,j-.009,w*(blunt||bent?.263:.185)],
  ];
}

function dorsal(s:Shape,p:Form,fin:string,edge:string){
  const {h,sail}=p;
  // Dorsal and anal fins stand in a thin midline. Their bases begin
  // below the surface of the skin, so they stay attached on a turn.
  function cloth(st:[number,number,number,number,number][],colours:string[],flip=1){
    const blades:Blade[]=st.map(([a,b,c,d,t])=>[[a,b*flip,0],[c,d*flip,0],t]);
    s.fin(blades,side,colours,st.length>4?13:7);
  }
  if(p.id==='parrotfish'){
    // One long, low dorsal joins a short rounded lobe at the back.
    // The matching anal fin begins well behind the paired fins.
    cloth([[.523,.226,-.597,.054,.018],[.451,.319,-.66,.102,.014],
      [.334,.374,-.675,.214,.013],[.194,.394,-.632,.265,.009],
      [.033,.38,-.541,.298,.003]],[fin,fin,fin,edge]);
    cloth([[.045,.236,-.597,.052,.017],[-.061,.287,-.622,.111,.012],
      [-.213,.303,-.661,.164,.009],[-.334,.279,-.587,.211,.004]],[fin,fin,edge],-1);
  }else if(sail==='short'||sail==='split'||sail==='ribbon'){
    const tall=sail==='ribbon'?.26:sail==='split'?.193:.135;
    cloth([[.058,h*.81,-.464,h*.39,.018],[-.064,h+tall*.81,-.531,h*.43,.013],[-.13,h+tall,-.428,h*.69,.004]],[fin,edge]);
    if(p.id==='firefish'){
      cloth([[.565,.128,.316,.145,.016],[.493,.343,.326,.315,.009],
        [.397,.611,.351,.591,.005],[.374,.708,.364,.689,.001]],[white,'#FFF0AB','#ED7440']);
    }
    if(sail==='split'){
      if(p.id==='banggai_cardinal'){
        cloth([[.044,h*.85,-.432,h*.39,.014],[-.203,h+.263,-.521,h+.111,.013],
          [-.687,h+.433,-.723,h+.396,.007],[-.913,h+.513,-.921,h+.502,.002]],[fin,fin,edge]);
      }
      cloth([[.511,h*.82,.11,h*.84,.021],[.328,h+.228,.067,h+.053,.013],[.213,h+.335,.108,h+.281,.003]],[fin,edge]);
    }
    cloth([[.038,h*.74,-.615,h*.22,.016],[-.159,h*.962,-.636,h*.31,.01],[-.447,h*.823,-.59,h*.627,.004]],[fin,edge],-1);
  }else{
    const peak=h+(sail==='sail'?.219:sail==='flag'?.182:sail==='comb'?.111:sail==='trailing'?.137:.153);
    const back=sail==='trailing'?-.892:sail==='veil'?-.728:-.61;
    const forward=sail==='flag'?.271:sail==='kite'?.063:.35;
    for(const sign of [1,-1]){
      const top=sign===1,high=top?peak:peak-(sail==='veil'?.018:.077);
      const start=top?.576:sail==='veil'?.314:.112;
      const tip=top?forward:forward-(sail==='veil'?.244:.378);
      const notch=sail==='kite'?.094:sail==='flag'?.132:0;
      const main=top?fin:sail==='flag'?ink:p.id==='powder_blue_tang'?white:fin;
      cloth([
        [start,h*(top?.68:.83),-.56,h*.239,.025],
        [start-.045,h*.877,back+.17,h*.486,.022],
        [start-.116,h*1.017,back+.041,h*.69,.017],
        [tip+.036,high-.076,back,h*.876,.012],
        [tip,high-.042,back+.016,high-.12-notch,.009],
        [tip-.091,high-.019,back+.107,high-.096-notch,.006],
        [tip*.71+back*.29,high,back*.695+tip*.305,high-.039-notch*.56,.003],
        [tip*.554+back*.446,high-.004,back*.557+tip*.443,high-.014-notch*.35,.0015],
      ],[main,main,main,main,main,edge,top&&sail==='flag'?white:edge],sign);
    }
    if(sail==='comb')for(let i=0;i<7;i++){
      const k=i/7;
      s.tube([[.41-.57*k,h*.875,0],[.326-.584*k,peak+.011-.048*k,0]],[.018,.003],edge,4);
    }
  }
  if(sail==='flag'){
    // The fourth spine runs out into a flexible pennant.
    s.foil([[[.393,h*.9,0],[.166,h*.9,0],.023],[[.221,h+.278,0],[.078,h+.257,0],.014],
      [[-.106,h+.519,0],[-.189,h+.47,0],.007],[[-.524,h+.645,0],[-.551,h+.59,0],.005],
      [[-.988,h+.652,0],[-.971,h+.641,0],.001]],side,[ink,white,white,white]);
  }
}

function fanTail(s:Shape,p:Form,c:string,rim:string){
  const {fin:h,tail}=p;
  const fork=p.fork??(tail==='round'?0:tail==='notch'?.09:tail==='fork'?.204:.28);
  const tip=tail==='round'?.296:tail==='crescent'?.371:.287;
  for(const sign of [1,-1]){
    const blade:Blade[]=[
      [[-.742,0,0],[-1.187+fork,0,0],.016],
      [[-.704,.075*sign,0],[-1.168+fork*.43,h*sign*.48,0],.019],
      [[-.774,sign*h*.472,0],[-1.16+fork*.086,sign*h*.837,0],.013],
      [[-.847,sign*h*.637,0],[-1.147+(tail==='round'?.113:0),sign*h*.961,0],.008],
      [[-.695-tip,sign*h*.862,0],[-1.126+(tail==='round'?.088:0),sign*h,0],.002],
    ];
    s.fin(blade,side,[c,c,c,rim],-8);
  }
}

function fish(p:Form):RigSpec {
  const disc=p.body==='disc'||p.body==='spade';
  const flutter=p.body==='darter';
  const trim=p.jaw<-.059?-.102:p.jaw>.055?.063:0;
  return {
    continuous:true,size:p.size,len:2.185,young:.38,
    sitter:c=>{c.p.roll=.337;c.phase=.3;c.mv=.76;},
    plan:afloat({stride:p.beat??(disc?1.29:1.04),amp:disc?.221:flutter?.179:.307,
      idle:flutter?.47:disc?.36:.27,limber:disc?.81:flutter?.88:1.054},{
      pose(j,c){
        const bank=clamp(c.turn*.334,-.35,.35);
        const t=c.phase*TAU*(flutter?2:1)+c.seed*1.37;
        const k=(flutter?.85:.54)+.43*(1-c.mv);
        const a=Math.cos(t),b=Math.cos(t+.39);
        wing(j,'fin',-.12+k*.46*a-bank,-.724+k*.48*Math.sin(t),trim-.307+.29*a,
          -.12+k*.46*b+bank,-.724+k*.48*Math.sin(t+.39));
        // Buccal pumping opens the mouth first. A moment later the
        // opercula open as the mouth closes, moving water out behind
        // the head. Individuals at rest retain their own rhythm.
        const cycle=c.t*(6.52+1.36*c.seed)+c.seed*7.4;
        const rest=c.act==='sleep'?.49:1;
        const intake=(.5+.5*Math.sin(cycle))**2;
        const outflow=(.5+.5*Math.sin(cycle-2.27))**2;
        const clean=c.station?.working?c.station.offer*c.station.stroke:0;
        const feed=c.hunt?.catching??0;
        j.rz[j.rig.jaw]=-Math.max(c.p.jaw,.049*intake*rest,.312*feed,.194*clean);
        const flare=rest*(.017+.103*outflow)+.053*c.mv;
        wing(j,'cover',0,flare,0);
        const spread=.096+.158*(1-c.mv)+.063*Math.sin(t-1);
        wing(j,'pelvic',-spread+bank*.6,-.163+.1*b,-.115,-spread-bank*.6,-.163+.1*a);
        if(flutter)j.rx[0]+=.062*Math.sin(c.t*2.8+c.seed*TAU);
      }
    }),
    build(b){
      const young=b.v.young,male=b.v.male;
      const tag=p.variant==='sex'?young||!male?'juvenile':'terminal':p.variant==='age'&&young?'young':'';
      const [back,flank,belly,fin,edge,tail]=(tag==='juvenile'||tag==='young')&&p.youngColour?p.youngColour:p.colour;
      const h=p.h,w=p.w,lip=p.jaw,hinge=lip*.61-.149*h;
      const slices=sections(p),body=profile(slices,shade(back,flank,belly,39,123),{seg:11,soft:12});
      b.part('torso',null,[0,0,0],s=>{
        body(s,3,slices.length-1);
        p.marks(s,young,male);
        // Operculum, lips and a tiny nostril sit on the actual curved hull.
        const [x,y,r,iris]=p.eye;
        if(s.fine){
          line(s,[[x-.226,y+.09],[x-.334,y-.065],[x-.302,-p.h*.537],[x-.2,-p.h*.687]],[0,.017,.013,0],back,1.79);
          spot(s,Math.min(x+.144,.87),p.jaw+.062,.0106,back,1.3,.9,1.9);
          spot(s,x-.08,y-.089,.009,white,1.6,.47,2.2);
        }
        line(s,[[.829,hinge],[.932,lip-.067*h],[1.019,lip-.008]],[.003,.015,.009],ink,1.8);
        s.gaze(x,y,r,ink,{iris,lid:back,tilt:.054});
        if(p.id==='parrotfish'){
          // Two fused dental plates scrape against the reef.
          s.hull([[.914,.013,-.061,.062],[.962,.004,-.051,.069],[1.006,-.011,-.043,.061],
            [1.026,-.026,-.04,.032]],shade('#D4C088','#FFEFBD','#827453'),{seg:6,maxBends:2});
        }
        dorsal(s,p,fin,edge);
      },{tag});
      b.part('jaw','torso',[.825,hinge,0],s=>{
        const beak=p.id==='parrotfish',tip=p.id==='piranha'?1.045:p.id==='archerfish'?1.026:1.008;
        s.hull([[.784,hinge-.028*h,Math.min(hinge-.089*h,-.382*h),.437*w],
          [.864,hinge,Math.min(hinge-.109*h,-.328*h),.493*w],
          [.936,lip-.062*h,lip-.221*h,.371*w],
          [tip-.024,lip-.034*h,lip-.156*h,.269*w],[tip,lip-.011,lip-.087*h,.183*w]],
          shade('#342434',beak?'#D4CE9B':flank,beak?'#FFEFBD':belly,62,117),{seg:6,maxBends:2});
      },{tag});
      const y0=-p.h*.76;
      b.pair('pelvic','torso',[.19,y0,.06],s=>{
        s.fin([[[.276,y0,.055],[.14,y0,.05],.014],[[.126,y0-.147,.13],[-.077,y0-.164,.119],.012],
          [[-.011,y0-.19,.146],[-.082,y0-.177,.133],.003]],[0,1,0],[fin,edge],5);
        if(p.filament)s.tube([[.162,y0-.047,.09],[.031,y0-.17,.13],[-.293,y0-.26,.168],
          [-.469,y0-p.filament,.135]],[.014,.01,.007,.002],edge,4);
      },{tag,chiral:true});
      // The trailing edge of the cover lifts at the root of the fin.
      const cheek=p.eye[0]-.304;
      b.pair('cover','torso',[cheek+.173,.017,w*.936],s=>{
        s.foil([[[cheek+.169,.27*h,w*.86],[cheek+.133,-.48*h,w*.804],.009],
          [[cheek+.053,.341*h,w*.932],[cheek+.018,-.518*h,w*.852],.013],
          [[cheek-.019,.147*h,w],[cheek+.034,-.468*h,w*.901],.009],
          [[cheek-.037,-.016*h,w*1.018],[cheek-.026,-.336*h,w*.966],.003]],side,
          p.id==='regal_angelfish'?[flank,'#AAEAF4','#132941']:[flank,flank,back],[flank,back,ink]);
      },{tag,chiral:true});
      b.part('tail','torso',[-.5,0,0],s=>{
        if(p.id==='royal_gramma')profile(slices,shade('#F3921A','#FEAC13','#FECE24'),{seg:11})(s,0,3);
        else if(p.id==='firefish')profile(slices,shade('#CA3730','#FF4929','#CE3E25'),{seg:11})(s,0,3);
        else if(p.id==='sixline_wrasse'){
          profile(slices,shade('#2E937E','#88BF6A','#F7AA52'),{seg:11})(s,0,3);
          spot(s,-.574,.041,.062,'#64F2EE');spot(s,-.574,.041,.042,ink,1,1,1.8);
        }
        else body(s,0,3);
        if(p.id==='powder_blue_tang'){
          line(s,[[-.839,.023],[-.656,.031],[-.494,.039]],[.173,.202,.243],'#FFCB24');
          spot(s,-.657,.001,.022,white,2.86,.79,2);
        }
        if(p.id==='yellow_tang')spot(s,-.654,0,.029,white,3.01,.83);
        if(p.id==='cardinal_tetra')line(s,[[-.821,-.018],[-.5,-.039]],[.066,.124],'#F8322D');
        if(p.id==='cleaner_wrasse')line(s,[[-.821,.01],[-.5,.014]],[.092,.139],ink);
      },{tag});
      b.part('tail2','tail',[-.752,0,0],s=>fanTail(s,p,tail,edge),{tag});
      const z=p.w*.9,x=flutter?.445:.357;
      const span=p.fan??.29;
      b.pair('fin','torso',[x,-.043,z],s=>{
        const st:Blade[]=[[[x+.046,.019,z*.95],[x-.052,-.082,z*.88],.023],
          [[x+.021,.063,z+span*.51],[x-.17,-.104,z+span*.61],.019],
          [[x-.034,.047,z+span*.932],[x-.257,-.076,z+span*.88],.011],
          [[x-.128,.018,z+span],[x-.182,-.038,z+span*1.03],.003]];
        s.fin(st,[0,1,0],[fin,fin,edge],9);
      },{chiral:true,tag});
      b.muzzle=[1.016,p.jaw];
    }
  };
}

// A forward lip and full sail ending in a white caudal spine.
const yellow_tang=fish({id:'yellow_tang',size:.17,body:'spade',tail:'notch',sail:'sail',
  h:.503,w:.142,fin:.318,jaw:-.089,eye:[.677,.131,.063,'#FCD351'],
  colour:['#DDA617','#FFDD16','#FFE959','#FFD32B','#FFE862','#FFD832'],
  marks(s){
    line(s,[[-.497,-.01],[-.188,.005],[.139,.043],[.503,.032]],[.021,.033,.025,.003],'#FFEC6C');
    if(s.fine)for(let i=0;i<6;i++){
      const x=i*.124-.308;
      line(s,[[x-.047,.251],[x,.039],[x-.033,-.27]],[0,.009,0],'#F7BE22');
    }
  }
});
const regal_angelfish=fish({id:'regal_angelfish',size:.205,body:'disc',tail:'round',sail:'trailing',
  h:.474,w:.154,fin:.282,jaw:-.037,eye:[.696,.123,.063,'#FFAA3C'],
  colour:['#166990','#F89F1A','#FFD051','#244783','#54D6F5','#FFB51A'],
  marks(s){
    // The pale bars are edged on both sides in deep indigo.
    for(const x of [-.392,-.143,.112,.369,.606]){
      const h=x>.54?.37:.512;
      bar(s,x,.079,h,.155,'#132941');
      bar(s,x,.079,h,.097,'#AAEAF4',1.87);
    }
    line(s,[[.27,-.253],[.359,-.347],[.548,-.323]],[.013,.029,.014],blue,2);
  }
});
const copperband=fish({id:'copperband',size:.18,body:'spade',tail:'round',sail:'kite',
  h:.511,w:.119,fin:.247,jaw:-.053,eye:[.64,.122,.066,'#E7A129'],
  colour:['#CBCCC6','#FEF4D9','#FFF9EB','#E3BB63','#FFF4CE','#EAE1B3'],filament:.288,
  marks(s){
    for(const [x,w] of [[-.35,.22],[.01,.118],[.318,.096],[.631,.063]]){
      const lean=x>.5?-.059:.058;
      bar(s,x,lean,.557,w+.052,'#6B472C');
      bar(s,x,lean,.57,w,'#F39024',2.3);
    }
    spot(s,-.312,.282,.135,white,1,1,3.45);
    spot(s,-.312,.282,.102,ink,1,1,4.5);
  }
});
const royal_gramma=fish({id:'royal_gramma',size:.15,body:'bass',tail:'round',sail:'comb',
  h:.292,w:.127,fin:.232,jaw:.018,eye:[.73,.096,.065,'#E5B449'],
  colour:['#512280','#943AC8','#C970EC','#7231A6','#FFCF3D','#FFBF16'],
  marks(s){
    s.stamp([[-.553,-.32],[-.55,.31],[-.098,.324],[.064,-.1],[.084,-.29]],'#FEAC13',{eps:.004});
    line(s,[[.951,.092],[.696,.092],[.491,.046],[.281,.003]],[.012,.053,.026,.004],ink);
    spot(s,.26,.239,.048,ink);
    glints(s,-.062,.006,3,'#FCB53B',.179,.019);
  }
});

// The broad paired paddles fan independently while the body hovers
// over the sand. Blue corridors wind between the orange islands.
const mandarinfish=fish({id:'mandarinfish',size:.15,body:'darter',tail:'round',sail:'split',fan:.433,
  h:.243,w:.199,fin:.256,jaw:-.077,eye:[.71,.138,.082,'#ED6C15'],beat:1.76,
  colour:['#154878','#127B88','#83D7AB','#145C69','#F17619','#EC6719'],
  marks(s){
    const curves:V2[][]=[
      [[-.52,.043],[-.205,.066],[-.058,.192],[.144,.219]],
      [[-.438,-.073],[-.077,-.091],[.11,.068],[.246,.065],[.333,.189]],
      [[.096,-.187],[.278,-.118],[.495,.066],[.449,.226]],
      [[.432,-.19],[.653,-.097],[.513,.049],[.58,.217]],
      [[.814,.147],[.851,.004],[.749,-.071],[.842,-.16]],
    ];
    for(const points of curves){
      line(s,points,points.map(()=>.113),'#61ECF2');
      line(s,points,points.map(()=>.082),'#112F44',1.9);
      line(s,points,points.map(()=>.046),'#FF7921',2.95);
    }
    spot(s,.278,.036,.037,ink,1,1,4);
    glints(s,.398,-.095,5,'#9BFFEE',.1,.01);
  }
});
const parrotfish=fish({id:'parrotfish',size:.238,body:'bass',tail:'crescent',sail:'veil',
  h:.313,w:.194,fin:.295,jaw:-.034,eye:[.692,.111,.055,'#F9BC29'],variant:'sex',
  colour:['#0A5275','#009E91','#4FD7B9','#0B9485','#FB745C','#13C7BD'],
  youngColour:['#653846','#994944','#F7815C','#B63E34','#F6AF72','#E8634D'],
  marks(s,young,male){
    if(!male||young){
      for(const x of [-.364,-.107,.154,.39,.606])bar(s,x,.036,.294,.051,'#F4E6C8');
      spot(s,.163,-.223,.068,'#FC7964',2.3,.61);
    }else{
      spot(s,.437,.144,.061,'#FFE05D',.79,1.03);
      line(s,[[.562,.224],[.65,.159],[.761,.175],[.814,.12]],[.024,.047,.057,.017],'#E87072');
      line(s,[[.595,.029],[.806,-.049],[.964,-.039]],[.012,.034,.025],'#FE7063');
    }
  }
});
const bannerfish=fish({id:'bannerfish',size:.18,body:'spade',tail:'notch',sail:'flag',
  h:.451,w:.133,fin:.222,jaw:-.137,eye:[.688,.041,.064,'#A3A99B'],
  colour:['#FBF8EF','#FFFDF4','#EEEFE8','#FFCB2A',white,'#FFCB2A'],fan:.352,
  marks(s){
    bar(s,.388,.038,.46,.214,'#171B24');
    line(s,[[-.091,.46],[-.156,.24],[-.189,.034],[-.216,-.206],[-.238,-.476]],[.19,.28,.31,.3,.228],ink);
    line(s,[[.824,-.175],[.719,.049],[.686,.259]],[.061,.083,.059],'#252835');
  }
});
const pajama_cardinal=fish({id:'pajama_cardinal',size:.15,body:'perch',tail:'fork',sail:'split',
  h:.338,w:.138,fin:.282,jaw:.047,eye:[.639,.112,.118,'#F14828'],beat:1.48,
  colour:['#7D9426','#D1D46B','#F8F2BA','#A8AAA2','#F3EDCF','#F4D7BC'],
  marks(s){
    s.stamp([[-.516,.234],[.223,.39],[.203,-.366],[-.575,-.203]],'#F3D9C3',{eps:.003});
    bar(s,.203,-.029,.36,.141,'#303031',2.2);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const x=-.419+i*.142,y=(j-1)*.112+.055*(i%2);
      spot(s,x,y,.035,'#A4334C',.96,1.05,2.34);
    }
  }
});
const garibaldi=fish({id:'garibaldi',size:.195,body:'perch',tail:'notch',sail:'comb',
  h:.412,w:.193,fin:.273,jaw:-.056,eye:[.709,.118,.069,'#C34D06'],variant:'age',
  colour:['#C34211','#F77212','#FFB340','#FF8424','#F7A627','#EF601B'],fan:.314,
  marks(s,young){
    if(young){
      for(let i=0;i<8;i++)spot(s,-.392+i*.129,.105+Math.sin(i*1.8)*.073,.033,blue);
      for(let i=0;i<5;i++)spot(s,-.171+i*.147,.243+.063*Math.sin(i*1.99),.026,'#4BCDFF');
    }
    glints(s,-.312,.026,10,young?'#4BCDFF':'#FFA934',.179,.014);
    glints(s,-.223,-.12,8,young?'#195DDE':'#EC5C13',.139,.015);
  }
});
const cleaner_wrasse=fish({id:'cleaner_wrasse',size:.15,body:'dart',tail:'notch',sail:'short',
  h:.171,w:.082,fin:.174,jaw:-.003,eye:[.764,.045,.044,'#D5DAA0'],fork:.052,beat:1.56,
  colour:['#699BDB','#79E8F8','#F5EEE4','#3887B4','#53C7EE','#182835'],
  marks(s){
    line(s,[[-.5,.014],[-.167,.016],[.223,.027],[.604,.043],[.799,.036],[1,.002]],[.139,.145,.103,.068,.052,.018],ink);
    line(s,[[-.066,.127],[.397,.111],[.782,.075]],[.046,.071,.033],'#F5F2C1',1.62);
  }
});

// River fish use the same articulated spine, with much higher dorsal
// profiles in the cichlids and a flattened back for surface hunting.
const discus=fish({id:'discus',size:.176,body:'disc',tail:'round',sail:'veil',filament:.376,
  h:.705,w:.166,fin:.245,jaw:.002,eye:[.673,.142,.088,'#FB5516'],beat:1.71,
  colour:['#195D75','#46BEBC','#F4BB71','#237EB0','#62D8C7','#66BBCF'],
  marks(s){
    // Striations continue across the shoulder, narrowing towards the eye.
    for(let i=0;i<7;i++){
      const y=(i-3)*.139;
      const points:V2[]=[];
      for(let j=0;j<7;j++){
        const x=-.475+j*.174;
        points.push([x,y*(1-.19*(j===0||j===6?1:0))+.062*Math.sin(i*.748+j*2.3)]);
      }
      line(s,points,[.018,.036,.045,.049,.035,.041,.011],'#B8573B');
    }
    bar(s,.676,-.057,.404,.085,'#152B43',2.3);
    glints(s,-.174,.477,6,'#A9F7DF',.134,.027);
  }
});
const cardinal_tetra=fish({id:'cardinal_tetra',size:.15,body:'dart',tail:'fork',sail:'short',
  h:.234,w:.091,fin:.218,jaw:.018,eye:[.721,.068,.087,'#1C9DC3'],beat:1.343,
  colour:['#2A4551','#A11E30','#FF5A3D','#8C99B8','#BADBE1','#AD564F'],
  marks(s){
    line(s,[[-.519,-.052],[-.279,-.101],[.347,-.106],[.733,-.047]],[.116,.146,.208,.063],'#F71A24');
    const rail:V2[]=[[-.512,.032],[-.224,.068],[.21,.101],[.714,.069],[.983,.044]];
    line(s,rail,[.078,.137,.136,.065,.007],'#0C4469',1.55);
    line(s,rail,[.044,.082,.095,.031,.002],'#26DDFA',2.75);
    if(s.fine)line(s,rail,[0,.023,.021,.017,0],'#C5FFED',3.64);
  }
});
const piranha=fish({id:'piranha',size:.2,body:'perch',tail:'fork',sail:'short',fork:.144,
  h:.394,w:.194,fin:.308,jaw:.015,eye:[.741,.137,.072,'#EC7825'],
  colour:['#28404D','#889597','#FF5728','#453F40','#949788','#2C3440'],
  marks(s){
    s.stamp([[-.28,-.194],[-.027,-.193],[.331,-.151],[.575,-.067],[.926,-.063],
      [.647,-.286],[.345,-.405],[-.153,-.428]],'#E64721');
    for(let i=0;i<7;i++)spot(s,-.354+i*.122,.113+.073*Math.sin(i*13.4),.017,'#284147');
    glints(s,-.36,.094,12,white,.185,.015);glints(s,-.299,-.073,10,'#D0DAD7',.114,.018);
    line(s,[[.737,-.111],[.856,-.048],[1.01,.006]],[.004,.038,.014],'#352322',2.1);
  }
});
const archerfish=fish({id:'archerfish',size:.18,body:'flat',tail:'notch',sail:'short',
  h:.354,w:.145,fin:.261,jaw:.122,eye:[.724,.099,.071,'#C4BE94'],fork:.103,
  colour:['#677B47','#CBD4AF','#FCF1D4','#998C57','#DBC575','#D2BC65'],beat:1.474,
  marks(s){
    for(let i=0;i<5;i++){
      const x=-.435+i*.245;
      const bottom=i%2?-.16:-.025;
      line(s,[[x+.013,.315],[x,.137],[x-.018,bottom+.061],[x+.014,bottom]],
        [.145,.129,.075,.005],'#20242C');
    }
    line(s,[[.861,.11],[.736,.102],[.518,-.047]],[.007,.091,.017],'#28332D');
    glints(s,-.17,-.164,8,'#FFFBE9',.079,.014);
  }
});
const blue_ram=fish({id:'blue_ram',size:.15,body:'perch',tail:'round',sail:'comb',
  h:.368,w:.146,fin:.276,jaw:-.082,eye:[.672,.109,.092,'#FC5D31'],filament:.239,
  colour:['#177A9E','#9BC34C','#FFAA4F','#ED914B','#E03A13','#2DABB8'],fan:.282,
  marks(s){
    bar(s,.654,.034,.341,.112,'#201E24');
    spot(s,.111,.044,.121,'#222436',1.08,1);
    for(const x of [-.4,-.21])bar(s,x,.025,.237,.054,'#1C5679');
    spot(s,.385,-.208,.078,'#FC6E6D',1.86,1.26);
    for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      spot(s,-.423+i*.169+.047*(j%2),.14-j*.144,.029,turquoise,1.27,.69,2.34);
    }
  }
});

// Young emperors wear rings. The adult gets a blue mask and narrow
// stripes that bend around the gill cover and meet at the tail.
const emperor_angelfish=fish({id:'emperor_angelfish',size:.228,body:'disc',tail:'round',sail:'trailing',
  h:.491,w:.166,fin:.296,jaw:-.042,eye:[.677,.135,.065,'#F9B730'],fan:.313,variant:'age',
  colour:['#14449D','#1665BF','#A0E4F5','#173C99','#69DDFF','#FFD820'],
  youngColour:['#111A52','#152479','#112560','#112466','#87F5FF','#1F419F'],
  marks(s,young){
    if(young){
      for(let i=0;i<5;i++){
        const r=.115+i*.167;
        const points:V2[]=Array.from({length:15},(_,j)=>{
          const a=(j/14-.5)*Math.PI*1.42;
          return [-.246+r*Math.cos(a), r*.928*Math.sin(a)];
        });
        line(s,points,points.map(()=>.036),i%2?'#56CDFF':white);
      }
      bar(s,.615,-.01,.39,.049,'#85E2FF');
    }else{
      for(let i=-3;i<=3;i++){
        const y=i*.119;
        line(s,[[-.511,y*.69],[-.13,y],[.128,y+.035],[.353,y+.081]],
          [.027,.044,.055,.026],'#FFE43C');
      }
      line(s,[[.277,.49],[.383,.309],[.217,-.088],[.289,-.44]],[.103,.119,.161,.091],'#101B41');
      line(s,[[.649,.316],[.58,.106],[.805,-.016],[.88,-.104]],[.121,.227,.122,.047],'#162553');
      line(s,[[.529,.312],[.445,.131],[.583,-.031],[.878,-.119]],[.017,.038,.036,.023],'#7EE8FF',2);
    }
  }
});

const powder_blue_tang=fish({id:'powder_blue_tang',size:.187,body:'spade',tail:'crescent',sail:'sail',
  h:.422,w:.136,fin:.323,jaw:-.087,eye:[.68,.118,.065,'#F5CD76'],beat:1.49,
  colour:['#357BCF','#65BFF4','#DEE9F3','#FFCC21','#192E47','#F1F5EF'],
  marks(s){
    bar(s,.511,.094,.433,.224,'#F4F6ED');
    s.stamp([[.414,.451],[.391,.127],[.534,-.111],[.872,-.236],[1.013,-.08],[.848,.356]],'#152235',{eps:.008});
    line(s,[[-.512,.214],[-.16,.388],[.205,.402],[.54,.332]],[.085,.059,.046,.031],'#FFD122');
    line(s,[[-.506,-.194],[-.219,-.313],[.043,-.402],[.232,-.427]],[.031,.053,.043,.012],white);
  }
});

const foxface=fish({id:'foxface',size:.174,body:'spade',tail:'notch',sail:'comb',
  h:.382,w:.139,fin:.264,jaw:-.134,eye:[.696,.059,.064,'#F79F34'],beat:1.21,
  colour:['#F09A12','#FFD61B','#FFE85D','#F3B526','#F7E869','#FFBC19'],
  marks(s){
    s.stamp([[.335,.421],[.237,-.082],[.262,-.41],[1.042,-.263],[1.039,.294]],white,{eps:.004});
    line(s,[[.526,.348],[.603,.157],[.713,.045],[.959,-.138]],[.099,.16,.129,.061],ink,2.2);
    s.stamp([[.201,.059],[.39,-.044],[.645,-.25],[.536,-.37],[.209,-.391]],'#262338',{eps:.008});
    line(s,[[.244,.186],[.19,.028],[.172,-.146],[.18,-.328]],[.004,.023,.018,.006],'#F49D1A',2);
  }
});

// The pale head faces into the current. The high, narrow first
// dorsal fin is independent of the low red fin behind it.
const firefish=fish({id:'firefish',size:.15,body:'dart',tail:'round',sail:'short',
  h:.179,w:.087,fin:.169,jaw:.023,eye:[.745,.069,.051,'#E4A822'],beat:1.69,
  colour:['#FDE17A','#FFF8E9','#F9E4E3','#FF8050','#8F2544','#EF422A'],
  marks(s){
    s.stamp([[-.543,.18],[.18,.206],[-.02,-.183],[-.567,-.143]],'#FF9457',{eps:.004});
    s.stamp([[-.536,.171],[-.103,.175],[-.26,-.202],[-.534,-.132]],'#F44E30',{eps:.008});
    line(s,[[.404,.129],[.607,.125],[.748,.089],[.907,.052]],[.014,.059,.043,.009],'#FBD234');
    line(s,[[.615,.028],[.722,-.018],[.883,-.013]],[.012,.022,.006],'#AC5991');
  }
});

const sixline_wrasse=fish({id:'sixline_wrasse',size:.153,body:'dart',tail:'round',sail:'veil',
  h:.213,w:.104,fin:.187,jaw:-.016,eye:[.693,.059,.056,'#FD5838'],beat:1.84,
  colour:['#58377C','#4844A6','#E87768','#9F56B2','#FF8C44','#78CA56'],
  marks(s){
    for(let i=0;i<6;i++){
      const y=.174-i*.063;
      line(s,[[-.509,.61*y],[-.21,.88*y],[.154,y],[.45,.89*y],[.578,.78*y]],
        [.019,.024,.031,.028,.009],'#FF8927');
    }
    s.stamp([[.508,.238],[.452,-.165],[.583,-.208],[1.039,-.109],[.982,.181]],'#ED7457',{eps:.007});
    for(const dy of [0,.064])line(s,[[.551,.023+dy],[.7,.018+dy],[.92,-.021+dy]],
      [.013,.012,.006],white,2.5);
  }
});

const banggai_cardinal=fish({id:'banggai_cardinal',size:.15,body:'perch',tail:'fork',sail:'split',
  h:.334,w:.132,fin:.411,fork:.255,jaw:.032,eye:[.648,.117,.107,'#B79872'],filament:.387,beat:1.34,
  colour:['#8E988E','#DCE3D8','#FCFFEC','#1C2636','#CBCFBD','#232233'],
  marks(s){
    for(const x of [-.277,.189,.656])bar(s,x,-.075,.37,.138,ink);
    for(let i=0;i<4;i++){
      const x=[-.413,-.048,.344,.486][i];
      for(let j=-1;j<=1;j++)spot(s,x,j*.124-.038*(i%2),.028,white,1,1,1.56);
    }
    if(s.fine)for(let i=0;i<4;i++)spot(s,-.299+i*.055,.145-.11*i,.013,white,1,1,1.82);
  }
});

export const LAGOON_FISH_RIGS:Record<Fish,RigSpec>={
  emperor_angelfish,powder_blue_tang,foxface,firefish,sixline_wrasse,banggai_cardinal,
  yellow_tang,regal_angelfish,copperband,royal_gramma,mandarinfish,parrotfish,bannerfish,
  pajama_cardinal,garibaldi,cleaner_wrasse,discus,cardinal_tetra,piranha,archerfish,blue_ram,
};
