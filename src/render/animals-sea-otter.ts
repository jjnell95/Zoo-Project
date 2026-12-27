import { OTTER_SIZE, PAW_REACH } from '../core/otter.ts';
import { pelt } from './animals-pelt.ts';
import { clamp } from '../core/grid.ts';
import type { Joints, RigSpec } from './animals-motion.ts';
import { bands, nosePad, shade, type Shape, type Slice, type V3 } from './animals-rig.ts';

const dark='#372523',under='#49302b',brown='#624233',bark='#745541',sand='#b89a78';
const flax='#d6be99',light='#eddbc1',milk='#faefda',pad='#2a2021';
const coat=(a:number)=>a<47?bark:a>121?under:brown;
const ease=(u:number)=>{const t=clamp(u,0,1);return t*t*(3-2*t);};
const TAU=2*Math.PI;

function face(s:Shape){
  if(s.detail<=1){
    s.hull([[.252,.093,-.101,.096],[.336,.114,-.098,.108],[.401,.14,-.096,.126],
      [.456,.142,-.093,.131],[.511,.112,-.075,.101],[.561,.051,-.054,.066]],
      (a,i)=>i<1?bark:a>121?light:a>61?sand:flax,{seg:9,maxBends:1,soft:24});
    for(const z of [1,-1]){
      s.limb([[.344,.066,.016,.009],[.365,.079,.027,.018],[.389,.071,.012,.012]],brown,{seg:5,z:.104*z,maxBends:1});
      s.limb([[.489,-.014,.044,.051],[.538,-.015,.051,.055],[.568,-.005,.038,.041],[.583,.002,.013,.018]],
        milk,{seg:6,z:.038*z,maxBends:1});
    }
    s.orb(.511,.052,.093,.0204,[.83,.05,.58],'#69462c','#402b26',.74,.29);
    s.stud([.574,.03,0],[1,.24,0],.046,.029,'#2c2629',{sides:7,long:.69});
    return;
  }
  // A broad, almost round head with the cheek full below the eyes.
  s.hull([
    [.252,.093,-.101,.096],[.313,.102,-.096,.103],[.352,.12,-.094,.113],
    [.402,.143,-.095,.127],[.454,.145,-.091,.131],[.502,.122,-.077,.111],
    [.538,.081,-.066,.079],[.556,.057,-.051,.059],[.562,.036,-.037,.038],
  ],(a,i)=>i<1?(a>113?sand:bark):i<2?(a>112?flax:sand):a>119?light:a>61?sand:flax,{seg:12,soft:29});
  pelt(s,{n:0,close:153,long:.024,wide:.014,flow:()=>[-1,-.39,.09],keep:x=>x<.497,lift:.14,tint:.32});
  for(const z of [1,-1]){
    // Rounded ear with the small dark interior cupped toward the face.
    s.limb([[.34,.063,.011,.009],[.356,.076,.026,.018],[.376,.079,.029,.018],[.388,.072,.013,.013]],
      bands(brown,bark,sand),{seg:7,z:[.093*z,.1*z,.103*z,.102*z]});
    if(s.fine)s.limb([[.353,.071,.008],[.367,.078,.017,.008],[.38,.077,.01,.005]],under,{seg:6,z:.118*z});
    s.limb([[.484,.062,.016],[.503,.054,.035,.018],[.519,.045,.026,.012],[.536,.041,.012,.007]],
      shade(sand,'#91705b','#ab886d',60,132),{seg:7,soft:26,z:[.086*z,.088*z,.084*z,.07*z]});
    // Cream whisker pads meet at the philtrum and cover the lip.
    s.limb([[.477,.001,.048,.044],[.516,-.009,.052,.051],[.551,-.01,.047,.048],
      [.573,-.005,.031,.037],[.584,.002,.01,.014]],shade(light,milk,flax,51,132),
      {seg:9,z:[.048*z,.045*z,.039*z,.035*z,.032*z],soft:27});
  }
  s.orb(.511,.052,.093,.0204,[.83,.05,.58],'#69462c','#402b26',.74,.29);
  nosePad(s,.565,.032,.0455,.664);
  if(!s.fine)return;
  s.tube([[.589,.02,0],[.584,.005,0],[.58,-.019,0],[.568,-.031,0]],[.0034,.003,.0026,.0015],under,4);
  for(const z of [1,-1]){
    s.tube([[.568,-.032,.002*z],[.561,-.044,.022*z],[.546,-.054,.039*z],[.526,-.056,.046*z]],
      [.002,.004,.003,.0016],dark,5);
    for(let i=0;i<10;i++){
      const band=i%3,step=i/9;
      const from:V3=[.562-.008*band,.014-.048*step,(.068+.007*band-.011*step)*z];
      const x=.655-.153*step+.043*Math.sin(i*3.9);
      const y=.075-.171*step+.024*Math.sin(i*2.34);
      const side=(.212+.051*Math.cos(i*5.27))*z;
      s.jointed([from,[from[0]+.021,.017+from[1]*.82,.116*z],[(x+from[0])*.5+.023,.018+.56*y,.54*(side+.094*z)],
        [x,y,side]],[.002,.00162,.00115,.00032],i%4?milk:flax,4);
    }
  }
}

function hindFoot(s:Shape){
  // The long outer toe gives the webbed foot its asymmetric fan.
  s.limb([[-.317,-.024,.055,.047],[-.374,-.039,.069,.054],[-.426,-.041,.051,.049],
    [-.474,-.041,.031,.046],[-.518,-.035,.025,.06],[-.56,-.034,.017,.068],
    [-.599,-.036,.011,.063],[-.629,-.041,.005,.031]],bands(brown,brown,under,dark,dark,pad,pad),
    {seg:8,maxBends:1,z:[.081,.094,.108,.126,.149,.165,.18,.202]});
  if(s.detail>1)for(let i=0;i<5;i++){
    const z=.092+.028*i,x=-.592-i*.016;
    s.limb([[-.519,-.027,.015,.014],[-.56,-.027,.018,.016],[x+.01,-.028,.014,.014],[x,-.032,.008,.012],[x-.003,-.033,.002,.006]],
      bands(under,dark,dark,'#66493b'),{seg:6,z:[z+.003,z+.01,z+.019,z+.019,z+.019]});
  }
}

const X=.192,Y=-.048,A=.145,B=.142,E=Y-A,W=E-B;
const MX=.169,MY=-.251;
function paw(s:Shape){
  s.limb([[X-.048,W+.008,.024,.021],[X-.022,W,.037,.027],
    [X+.01,W-.005,.038,.028],[X+.035,W-.003,.025,.024],[X+.042,W+.001,.013,.012]],
    shade(under,dark,pad),{seg:7,z:[.066,.068,.064,.058,.053]});
  if(s.detail>1)for(let i=0;i<5;i++){
    const dx=X-.023+i*.014,y=W-.023+.004*Math.cos(1.7*i);
    s.tube([[dx,W-.012,.066],[dx+.005,y,.056],[dx+.006,y-.004,.036],
      [dx+.002,y+.001,.023]],[.011,.0103,.0088,.0056],i%2?dark:under,5,2);
  }
}

function anvil(s:Shape){
  s.hull([[.033,-.161,-.177,.027],[.061,-.153,-.194,.065],
    [.116,-.144,-.207,.077],[.171,-.132,-.205,.071],[.209,-.128,-.196,.059],
    [.226,-.144,-.182,.036],[.23,-.155,-.172,.017]],
    (a,i)=>a<64?'#6b6454':a>130?'#8c8c78':i%3?'#5a594f':'#666254',{seg:7,maxBends:1});
}

function shell(s:Shape){
  s.hull([[MX-.063,MY+.006,MY-.01,.01],[MX-.04,MY+.025,MY-.024,.032],
    [MX-.005,MY+.035,MY-.032,.042],[MX+.025,MY+.027,MY-.021,.038],
    [MX+.059,MY+.008,MY-.01,.012]],a=>a>122?'#343647':a>61?'#253047':'#5b6a78',{seg:7,maxBends:1});
  if(s.detail<=1)return;
  for(const z of [1,-1]){
    s.tube([[MX-.056,MY,.009*z],[MX-.032,MY+.001,.036*z],[MX-.004,MY,.042*z],
      [MX+.029,MY,.037*z],[MX+.057,MY,.013*z]],[.001,.003,.003,.002,.0006],'#9da69a',4,2);
  }
}

function urchin(s:Shape){
  s.hull([[MX-.044,MY+.009,MY-.009,.013],[MX-.023,MY+.032,MY-.034,.037],
    [MX+.003,MY+.037,MY-.036,.045],[MX+.028,MY+.028,MY-.031,.034],
    [MX+.043,MY+.012,MY-.01,.012]],'#39213d',{seg:7,maxBends:1});
  if(s.detail>1)for(let i=0;i<35;i++){
    const y=2*(i+.5)/35-1,r=Math.sqrt(1-y*y),a=i*2.39996;
    const tip=(k:number):V3=>[MX+k*r*Math.cos(a),MY+k*y*.81,k*r*Math.sin(a)];
    s.jointed([tip(.035),tip(.064+(i%3)*.004)],[.005,.0005],i%5?'#492645':'#885779',4);
  }
}

function hold(j:Joints,x:number,y:number,pitch:number,open:number){
  const dx=x-X,dy=y-Y,r=clamp(Math.hypot(dx,dy),.036,A+B-.00001);
  const angle=Math.atan2(dy,dx),cos=(q:number)=>Math.acos(clamp(q,-1,1));
  // Bend the elbow toward the tail. Both forearms meet their own
  // side of one object, including at the highest point of each tap.
  const up=angle-cos((r*r+A*A-B*B)/(2*r*A));
  const low=angle+cos((r*r+B*B-A*A)/(2*r*B));
  for(const side of ['R','L']){
    const humerus=j.at('arm'+side),radius=j.at('wrist'+side),palm=j.at('paw'+side);
    j.rz[humerus]=up+Math.PI/2;
    j.rz[radius]=low-up;
    j.rz[palm]=pitch-low-Math.PI/2;
    j.oz[palm]=open*(side==='L'?-1:1);
  }
}

/** Reach out across the water. Lay the forearm in a plane through the
 * two shoulder sockets, keeping both bones at their rest lengths. */
function clasp(j:Joints,side:number,u:number){
  const tag=side>0?'R':'L';
  const arm=j.at('arm'+tag),elbow=j.at('wrist'+tag),paw=j.at('paw'+tag);
  const up=.163+Y,out=PAW_REACH-.019-.094;
  const a=Math.hypot(A,.019),b=Math.hypot(B,.048);
  const r=Math.hypot(up,out),bearing=Math.atan2(out,up);
  const upper=side*(Math.atan2(.019,A)-bearing-Math.acos((r*r+a*a-b*b)/(2*r*a)));
  const lower=side*(Math.atan2(-.048,B)-bearing+Math.acos((r*r+b*b-a*a)/(2*r*b)));
  j.rx[arm]=u*upper;
  j.rx[elbow]=u*(lower-upper);
  j.rx[paw]=u*(-side*1.94-lower);
  j.oz[paw]*=1-u;
  for(const i of [arm,elbow,paw])j.rz[i]*=1-u;
}

export const seaOtter:RigSpec={
  joinedNeck:true,size:.32,...OTTER_SIZE,
  plan:{skin:'wet',tail:'still',heave:0,tilt:0,look:1.04,
    swimmer:{axis:'up',amp:.325,stride:.85,idle:.32,limber:1.12,ride:-.033,leap:.043,back:true},
    pose(j,c){
      const q=c.shell,pair=c.raft,phase=TAU*c.phase,beat=c.t*1.7+c.seed*11;
      const back=pair?.roll??q?.turn??ease(c.p.roll/Math.PI);
      const dig=q?.dig??0,carry=q?.shell??0,taste=q?.taste??0,tap=q?.tap??0,hit=q?.impact??0;
      const stroke=(.24+.76*c.mv)*(1-back)*(1-.82*dig);
      if(q){
        j.rx[0]=Math.PI*back;
        j.rz[0]=-.245*dig+.84*q.lift-.088*back;
        j.oy[0]=.015*Math.sin(beat)*back-.008*hit;
      }
      if(pair){
        j.rx[0]=Math.PI*back;
        j.rz[0]=(.031+.02*Math.sin(beat*.724))*back;
        j.oy[0]=pair.bob;
      }
      const head=j.at('head'),neck=j.at('neck'),jaw=j.at('jaw');
      j.ry[head]*=1-.84*Math.max(carry,dig);j.ry[neck]*=1-.89*Math.max(carry,dig);
      j.rz[neck]=-.33*back-.159*dig-.136*taste+.036*Math.sin(beat);
      j.rz[head]=-.395*back-.113*dig-.17*taste+.048*Math.sin(beat+.95)+.06*tap-.045*hit;
      j.rz[jaw]=-(q?.chew??c.p.jaw)*.33;
      if(pair){
        const {role,side,tend,close}=pair;
        j.ry[head]=side*(role==='companion'?-.254:role==='pup'?.317:-.169)*(close+.24*tend);
        j.ry[neck]=j.ry[head]*.36;
        if(role==='mother'){
          j.rz[head]-=.33*tend+.271*close;
          j.rz[neck]-=.24*tend+.128*close;
        }
        if(role==='companion'){
          j.rz[neck]-=.163*close+.093*tend;
          j.rz[head]-=.217*close+.084*tend;
        }
        if(role==='pup'){
          j.rz[head]-=.11*close+.12*Math.sin(beat)*tend;
          j.rz[jaw]=-.061*tend;
        }
      }
      const toe=(s:number)=>.038*Math.sin(beat+.85*s)+.53*Math.sin(phase-1.32+.46*s)*stroke;
      for(const suffix of ['L','R']){
        const n=j.at('foot'+suffix),sign=suffix==='L'?-1:1;
        // Webbed hind feet make independent balancing strokes while the
        // forepaws are occupied. Let one fan turn under the surface.
        const paddle=beat*.84+1.26*sign;
        j.rz[n]=toe(sign)+(.116+.287*Math.sin(paddle))*back;
        j.rx[n]=sign*(.19+(.198+.232*Math.sin(paddle+.917))*back-.16*Math.cos(phase-.63*sign)*stroke);
        j.ry[n]=sign*(.13+(-.04+.096*Math.cos(paddle))*back+.135*Math.cos(phase)*stroke);
      }
      j.rz[j.at('tail')]*=1-.71*back;
      const stone=j.at('stone');
      const x=MX+.185*dig+.258*taste+.018*tap;
      const y=MY+.022*dig-.078*tap+.011*hit-.027*taste;
      for(const piece of ['shell','urchin']){
        const i=j.at(piece);
        const value=(piece==='urchin')===!!c.urchin?carry:0;
        j.sx[i]=j.sy[i]=j.sz[i]=Math.max(.001,value);
        j.ox[i]=x-MX;j.oy[i]=y-MY;
        j.rz[i]=-.25*tap+.38*taste+.72*(q?.open??0);
      }
      j.sx[stone]=j.sy[stone]=j.sz[stone]=Math.max(.001,q?.stone??0);
      j.oy[stone]=.006*hit;
      const holdShell=Math.max(carry,dig);
      const belly=.055+.136*back+.016*Math.sin(phase)*stroke;
      const tucked=-.121-.063*back-.015*Math.cos(phase)*stroke;
      hold(j,belly+holdShell*(x-belly),tucked+holdShell*(y-tucked+.007),
        .024+.16*taste-.18*tap,(1-holdShell)*(.018-.012*back));
      if(pair?.role==='mother'){
        const u=pair.close;
        hold(j,belly-(.158+.025*pair.tend)*u,tucked-.093*u,.024+.21*u,.006+.015*u);
        // Curl over the little one's side. The closest paw rides over
        // the pup as it comes aboard and opens first on release.
        for(const sign of [-1,1]){
          const tag=sign<0?'L':'R';
          const palm=j.at('paw'+tag), wrist=j.at('wrist'+tag);
          j.rx[palm]=sign*u*(.61+.36*pair.tend);
          j.rx[wrist]=sign*u*(.086+.12*pair.tend);
          j.oy[palm]-=.037*Math.sin(Math.PI*u);
        }
      }else if(pair?.role==='companion')clasp(j,pair.side,pair.close);
    }},
  sitter:c=>{c.p.roll=Math.PI;c.p.still=.2;c.p.hyaw=-.32;c.air=1;c.act='sit';c.t=1.2;},

  build(b){
    // A single loft gives both halves the same collar and tangent.
    const spine:Slice[]=[
      [-.447,.047,-.056,.063],[-.398,.104,-.099,.116],[-.325,.14,-.116,.14],
      [-.22,.154,-.119,.143],[-.129,.142,-.131,.146],[-.008,.143,-.147,.159],
      [.089,.144,-.159,.161],[.167,.149,-.141,.151],[.21,.14,-.122,.133],
      [.258,.128,-.114,.121],[.298,.117,-.099,.111],[.344,.115,-.098,.115],[.378,.104,-.081,.098]];
    const skin=(a:number,i:number)=>i<9?coat(a):a>123?sand:a>62?brown:bark;
    b.part('torso',null,[0,0,0],s=>{
      s.hull(spine,skin,{span:[0,8],caps:'start',seg:10,soft:35,maxBends:1});
      pelt(s,{n:0,close:b.v.young?226:141,long:b.v.young?.058:.032,wide:b.v.young?.034:.021,flow:()=>[-1,-.19,.05],lift:.07,tint:.19});
    });
    b.part('neck','torso',[.21,.009,0],s=>s.hull(spine,skin,{span:[8,12],caps:'end',seg:10,soft:35,maxBends:1,bends:3}));
    b.part('head','neck',[.327,.012,0],face);
    b.part('jaw','head',[.453,-.031,0],s=>s.limb([
      [.44,-.039,.034,.062],[.486,-.052,.035,.069],[.523,-.059,.029,.056],[.551,-.055,.021,.043],
      [.566,-.048,.009,.021]],shade(dark,flax,light,61,105),{seg:8}));
    b.part('tail','torso',[-.385,.002,0],s=>s.limb([
      [-.326,.001,.085,.088],[-.406,-.006,.074,.077],[-.47,-.015,.055,.067],[-.542,-.011,.037,.055],[-.619,-.017,.027,.047],[-.674,-.024,.016,.033],[-.7,-.029,.006,.011]],bands(brown,brown,under,dark,dark),{seg:7,maxBends:1}));
    b.pair('foot','torso',[-.346,-.036,.089],hindFoot,{chiral:true});
    b.pair('arm','torso',[X,Y,.094],s=>s.limb([
      [X,Y+.038,.044],[X,Y,.058],[X,Y-.063,.051],[X,E+.024,.042],[X,E,.038],[X,E-.023,.028]],
      bands(bark,brown,brown,under,under),{seg:7,z:[.073,.094,.109,.115,.113,.113]}),{chiral:true});
    b.pair('wrist','arm',[X,E,.113],s=>s.limb([
      [X,E+.025,.031],[X,E,.038],[X,E-.046,.04],[X,W+.035,.03],[X,W,.029],[X,W-.022,.019]],
      bands(under,brown,under,dark,dark),{seg:7,z:[.115,.113,.103,.077,.065,.062]}),{chiral:true});
    b.pair('paw','wrist',[X,W,.065],paw,{chiral:true});
    b.part('stone','torso',[.134,-.169,0],anvil);
    b.part('shell','torso',[MX,MY,0],shell);
    b.part('urchin','torso',[MX,MY,0],urchin);
    b.muzzle=[.59,-.016];
  }
};
