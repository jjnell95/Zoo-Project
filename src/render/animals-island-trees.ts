import { bands, shade, stripe, type Ring, type RigBuilder, type Shape } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import { fingers } from './animals-river-monkeys.ts';
import type { RigSpec } from './animals-motion.ts';

const charcoal='#322426',butter='#FFDD90',russet='#A33922',honey='#EAA23C',cream='#FFF2C6';

function foot(s:Shape,x:number,z:number,hind:boolean){
  // A tree-kangaroo has a broad, padded hind foot and long curved claws.
  const l=hind?.117:.075;
  s.hull([[x-.038,.035,.014,.018],[x,.052,.002,.044],[x+l*.79,.033,.001,.041],
    [x+l,.026,.004,.027]],shade(honey,butter,'#995631'),{seg:7,z});
  for(let i=-1;i<=1;i++){
    const w=z+.022*i;
    s.jointed([[x+l*.75,.019,w],[x+l+.009,.026,w+i*.003],[x+l+.024,.004,w+i*.005]],
      [.013,.009,.001],charcoal,4);
  }
}

/** Both climbers have articulated hands to grasp the rope. The kangaroo's
 * forearms are much shorter, its thighs deeper and its toes longer. */
function climber(b:RigBuilder,monkey:boolean,tag:string,fur:string){
  for(const side of ['front','hind'] as const){
    const arm=side==='front',hx=arm?.203:-.214,ex=arm?.123:-.097,ax=arm?.227:-.211,
      y=monkey?.431:arm?.386:.402,ey=monkey?.245:arm?.23:.193,z=arm?.124:.143,w=z*1.1;
    const skin=monkey?'#665456':honey;
    const hand=(s:Shape)=>monkey?fingers(s,ax,w,1.14,skin):foot(s,ax,w,!arm);
    b.leg(side,{hip:[hx,y,z],knee:[ex,ey,w],ankle:arm?[ax,.037,w]:undefined,pad:arm?undefined:.036,
      sole:[ax+(monkey?.025:.042),0,w],bend:arm?1:-1,chiral:true,tag,
      upper:s=>{
        s.limb([[hx-.009,y+.083,.072,.077],[hx,y-.011,!monkey&&!arm?.167:.103,.089],
          [ex,ey+.046,arm?.059:monkey?.079:.117,arm?.061:.083],[ex,ey-.028,.051,.041]],
          bands(fur,monkey?(arm?'#E5A86C':'#E6D7C2'):fur,monkey?'#DFD4C6':honey),
          {seg:7,z:[z*.47,z,w,w],maxBends:1});
        if(!monkey&&!arm)s.stamp(stripe([[-.338,.44],[-.283,.375],[-.177,.35],[-.074,.26]],[.001,.023,.023,.003]),honey);
      },
      lower:s=>{
        s.limb([[ex,ey+.038,.041],[ex,ey-.006,.059],[(ax+ex)*.5,.134,.046],
          [ax,.065,.036],[ax,.024,.033]],bands(monkey?'#EAE6DB':honey,monkey?'#DEDADB':honey,monkey?'#DBD1C9':butter,skin),
          {seg:6,z:w});
        if(!arm)hand(s);
      },foot:arm?hand:undefined});
  }
}

export const proboscis_monkey:RigSpec={
  size:.316,len:1.32,young:.383,female:.817,
  plan:{walk:'diagonal',run:'bound',stride:1.16,walkNeck:0,runNeck:-.128,eat:'hold',hand:[.362,.299,.033],
    palm:[.065,-.02,-.009],sit:'squat',rear:.766,tuck:.17,squat:['groom','enrich'],sleep:['huddle','side'],
    headDown:-.41,tail:'sway',tailRest:.065,tailRun:.155,tailUp:.51,heave:.021,look:1.13,shy:.4,
    voice:'howl',grip:[.032,.026],erect:1.11,neckMax:1.37,oneLeg:0,waterline:.86,
    carry:{at:[-.067,.597,.023],how:'back',mine:[0,.239,0]},
    pose(j,c){
      const sound=c.act==='roar'?c.p.jaw:0;
      j.rz[j.at('nose')]+=.037*Math.sin(c.t*7.7)+sound*(.41+.123*Math.sin(c.t*24));
      j.rz[j.rig.head]+=.26*sound;
    }},
  build(b){
    const baby=b.v.young,male=b.v.male&&!baby,tag=baby?'infant':male?'male':'female';
    const fur=baby?'#664239':'#BD683F',back=baby?'#43353A':'#893E27',neck=baby?'#AD765A':'#EDA45B',
      face=baby?'#8097AC':'#DD8767',cheek=baby?'#B2AFB8':'#F4BF92',chin='#E9DCC2';
    b.part('torso',null,[0,.429,0],s=>{
      s.hull([[-.339,.498,.37,.061],[-.26,.575,.289,.129],[-.12,.592,.225,.168],[.046,.603,.193,.191],
        [.165,.609,.231,.183],[.254,.566,.325,.143],[.312,.516,.399,.081]],shade(back,fur,chin,41,95),{seg:11});
      pelt(s,{n:25,far:6,seed:332,both:true,color:neck,tint:.21,wide:.054,long:.082,
        keep:(x,y)=>x>.1&&y>.433,flow:()=>[-.81,-.67,.18],hang:.18,lift:.22});
    },{tag});
    b.part('neck','torso',[.214,.478,0],s=>{
      s.limb([[.126,.434,.134],[.243,.514,.163,.159],[.328,.571,.143],[.39,.577,.098]],
        shade(back,neck,chin,49,131),{seg:9});
    },{tag});
    b.part('head','neck',[.336,.573,0],s=>{
      s.hull([[.248,.638,.515,.083],[.298,.72,.471,.143],[.369,.746,.423,.15],[.438,.721,.444,.121],
        [.472,.674,.495,.102]],shade(back,neck,chin,52,123),{seg:11});
      s.hull([[.386,.658,.461,.126],[.457,.677,.453,.109],[.491,.654,.462,.094],[.52,.625,.485,.074],
        [.542,.54,.489,.052]],shade(cheek,face,cheek,39,124),{seg:9});
      for(const d of [-1,1]){
        s.stud([.326,.598,.134*d],[-.21,.08,d],.042,.024,face,{sides:8});
        s.stud([.319,.595,.153*d],[-.26,.08,d],.026,.011,baby?'#675461':'#A14E41',{sides:6});
        s.jointed([[.506,.626,.026*d],[.489,.643,.063*d],[.434,.636,.103*d]],[.009,.016,.007],back,6);
        s.jointed([[.424,.615,.105*d],[.407,.544,.13*d],[.385,.441,.119*d],[.35,.39,.1*d]],
          [.029,.043,.037,.004],baby?neck:butter,6);
      }
      s.orb(.497,.601,.066,.021,[.81,.015,.57],'#AA683D',charcoal,.71,.43);
      pelt(s,{n:34,far:6,both:true,long:.055,wide:.026,color:back,seed:903,tint:.18,hang:.19,lift:.27,
        keep:(x,y)=>y>.701,flow:()=>[-.86,-.34,.21]});
    },{tag});
    b.part('jaw','head',[.432,.483,0],s=>{
      s.limb([[.391,.476,.039,.058],[.485,.46,.043,.078],[.538,.476,.019,.053]],shade('#853D3C',face,cheek),{seg:8});
    },{tag});
    b.part('nose','head',[.505,.582,0],s=>{
      const tip=male?.609:baby?.551:.571,low=male?.441:baby?.547:.537,w=male?.057:baby?.028:.032;
      s.limb([[.467,.587,.032,.027],[.524,.568,.041,.035],[tip-.017,male?.53:.565,w,w],
        [tip,low+.032,w,w*1.03],[tip-.006,low,w*.42,w*.73]],shade(cheek,face,baby?'#596A85':'#B04C45',48,116),{seg:10});
      for(const d of [-1,1])s.stud([tip+w*.18,low,w*d*.53],[1,-.67,.41*d],.009,.004,'#69302C',{sides:6});
    },{tag});
    const tail:Ring[]=[[-.266,.485,.052],[-.414,.476,.043],[-.569,.356,.038],[-.693,.216,.033],
      [-.822,.139,.03],[-.963,.138,.026],[-1.044,.176,.019],[-1.077,.216,.01]];
    b.part('tail','torso',[-.279,.48,0],s=>s.limb(tail,bands(fur,'#E3B992',chin),{seg:7,caps:'end'}),{tag});
    climber(b,true,tag,neck);
    b.muzzle=[.536,.481];
  }
};

export const tree_kangaroo:RigSpec={
  size:.286,len:1.275,young:.385,female:.934,
  plan:{walk:'lateral',run:'bound',stride:.97,walkNeck:-.08,runNeck:-.21,eat:'hold',hand:[.351,.265,.029],
    palm:[.069,-.023,0],sit:'squat',rear:.865,tuck:.14,squat:['groom','enrich'],sleep:['huddle','side'],
    headDown:-.56,tail:'counter',tailRest:.04,tailRun:.25,tailUp:.391,heave:.024,look:1.22,shy:.37,
    pose(j,c){
      // Fold the padded hind feet under the haunches while sitting.
      const seated=c.p.foldH*c.p.dh*(1-c.p.df);
      for(const n of j.rig.legs)if(!n.front)j.sy[n.lower]=1-.115*seated;
    },
    grip:[.035,.024],erect:1.07,neckMax:1.5,oneLeg:0,carry:{at:[.052,.245,0],how:'chest',mine:[.036,.459,0]}},
  build(b){
    const baby=b.v.young,tag=baby?'joey':'grown',fur=baby?'#CC7133':russet,deep='#772A21';
    b.part('torso',null,[0,.412,0],s=>{
      s.hull([[-.383,.496,.377,.048],[-.321,.569,.273,.147],[-.214,.615,.214,.186],
        [-.057,.584,.202,.171],[.122,.545,.219,.148],[.226,.536,.264,.124],[.295,.471,.334,.077]],
        shade(deep,fur,honey,36,109),{seg:10,soft:5,maxBends:1});
      for(const d of [-1,1])s.stamp(stripe([[-.381,.019*d],[-.294,.062*d],[-.121,.066*d],[.077,.04*d],[.201,.051*d]],
        [.003,.029,.021,.015,.001]),butter,{from:'top'});
      pelt(s,{n:42,far:8,both:true,seed:882,color:fur,tint:.165,wide:.042,long:.063,hang:.25,lift:.175,
        keep:(x,y,z)=>Math.abs(z)>.109&&y>.283,flow:()=>[-1,-.61,.223]});
    },{tag});
    b.part('neck','torso',[.152,.401,0],s=>{
      s.limb([[.112,.384,.113],[.225,.462,.145,.122],[.316,.554,.114,.11],[.362,.592,.086]],shade(deep,fur,butter),{seg:9});
    },{tag});
    b.part('head','neck',[.306,.56,0],s=>{
      s.hull([[.241,.604,.514,.074],[.313,.678,.462,.119],[.391,.686,.454,.117],[.457,.633,.468,.096],
        [.512,.595,.489,.077],[.547,.577,.504,.043]],shade('#D18138',honey,butter,59,113),{seg:10});
      s.stamp(stripe([[.279,.581],[.386,.601],[.466,.593],[.541,.551]],[.002,.042,.027,.003]),deep);
      s.stamp(stripe([[.365,.632],[.398,.641],[.447,.626],[.466,.612]],[.003,.021,.015,.002]),cream);
      s.gaze(.423,.598,baby?.03:.023,charcoal,{iris:'#854729',lid:deep});
      s.stud([.539,.563,0],[.89,.35,0],.029,.022,charcoal,{long:1.25,sides:10});
      for(const d of [-1,1]){
        s.leaf([.31,.629,d*.072],[.269,.75,d*.122],.104,[1,.071,.184*d],deep,'#D18758',{broad:.73,cup:.24});
        s.stud([.558,.561,.015*d],[1,.2,.41*d],.007,.003,'#140F15',{sides:6});
      }
    },{tag});
    b.part('jaw','head',[.413,.489,0],s=>{
      s.limb([[.363,.493,.032,.081],[.454,.477,.032,.067],[.533,.498,.016,.039]],shade(deep,butter,cream),{seg:7});
    });
    const tail:Ring[]=[[-.292,.472,.079],[-.417,.43,.075],[-.535,.306,.069],[-.63,.19,.064],[-.719,.12,.058],
      [-.821,.096,.055],[-.914,.115,.052],[-.987,.156,.047],[-1.033,.21,.044],[-1.062,.261,.039],[-1.072,.293,.014]];
    const rings=bands(fur,fur,honey,fur,honey,fur,honey,fur,honey,butter);
    b.part('tail','torso',[-.301,.466,0],s=>s.limb(tail,rings,{seg:7,span:[0,5],caps:'none'}),{tag});
    b.part('tail2','tail',[-.821,.096,0],s=>s.limb(tail,rings,{seg:7,span:[5,10],caps:'end'}),{tag});
    climber(b,false,tag,fur);
    b.muzzle=[.539,.514];
  }
};
