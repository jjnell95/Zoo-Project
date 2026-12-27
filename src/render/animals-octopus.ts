import { clamp } from '../core/grid.ts';
import type { Cue, Joints } from './animals-motion.ts';
import { blot, shade, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';

const TAU=Math.PI*2;
const hinge=.408, span=.62;

// With a sucker planted the arm folds as the head travels over it. Move
// the contact backwards in the animal's frame by the distance travelled
// on the bed, then lift and reach in a shorter arc. Stagger adjacent arms
// so the animal can always pull from several directions at once.
export function octopusPose(j:Joints,c:Cue){
  const p=c.p,fly=p.fan,bed=1-fly,t=c.t+c.seed*7,a=c.phase*TAU;
  const beat=c.jet??a;
  const pump=.5+.5*Math.sin(beat+.87),moving=c.mv*bed,awake=(1-p.limp*.76)*bed;
  const breath=Math.sin(2.7*t)*.039;
  j.rz[0]=(-2.067-.089*pump+clamp(c.climb,-.53,.59))*fly;
  const meal=c.ambush;
  j.ry[0]=meal?-.063*meal.sideways:-p.hyaw*.24*bed;
  j.rx[0]=clamp(c.turn*.23,-.34,.34)*fly;
  j.oy[0]=.17*fly+(meal?.spread??0)*.028;
  j.sx[0]=j.sz[0]=1+breath-.137*pump*fly;
  j.sy[0]=1+.144*pump*fly-.134*p.limp-.263*p.hx-.054*p.curl*p.jaw;
  for(let i=0;i<8;i++){
    const id=j.at('arm'+i),tip=j.rig.byName.get('tip'+i);
    const az=TAU*(i+.5)/8,side=Math.sin(az),front=Math.cos(az);
    const u=(c.phase+.375*i)%1,reach=clamp((u-span)/(1-span),0,1);
    const lift=Math.sin(Math.PI*reach)**2*moving;
    const hold=.5-Math.min(1,u/span)+reach*reach*(3-2*reach);
    const motion=hold*span*j.rig.spec.len*j.rig.plan.swimmer!.stride*moving;
    const drift=Math.sin(t*(.77+.09*(i%3))+i*1.97);
    const handle=meal?0:p.curl*(i===0||i===7?1:.05)*(.5+.5*Math.sin(2.7*t+i));
    const x=.617*front+motion,z=.617*side;
    // Shortening brings the attached tip along. Under jet propulsion
    // all eight axes turn down and back in the wake of the mantle.
    let stretch=1+bed*(Math.hypot(x,z)/.617-1-.132*p.hx-.075*p.limp-.165*handle);
    const grip=meal&&(i===0||i===7)?meal:undefined;
    if(grip)stretch*=1+.079*grip.spread-.317*grip.close*grip.take;
    j.sx[id]=stretch;
    j.ry[id]=-az+Math.atan2(side*motion,.617+front*motion)+
      drift*.133*awake*(1-c.mv*.88)+.087*Math.sin(beat-.47+i)*fly;
    if(grip)j.ry[id]=-Math.sign(side)*(.392+.388*grip.spread-.148*grip.close)+.156*grip.sideways;
    const raised=.242*lift+.573*handle*bed;
    j.rz[id]=raised-fly*(1.199+.153*pump+.051*front+.077*Math.cos(beat+.64*i));
    if(grip)j.rz[id]+=.186*grip.spread+.062*grip.take*grip.close;
    // A wrist rests on the first shelf. Let the tip follow the next
    // shelf or hang down over an edge, keeping the other arms planted.
    let follow=0;
    if(c.reef&&bed>.04){
      const heading=-j.ry[id]-j.ry[0],f=Math.cos(heading),d=Math.sin(heading);
      const lateral=i%2?.032:-.032;
      const r=hinge*stretch,reach=.649*stretch;
      const wrist=c.reef.height(f*r-d*lateral,d*r+f*lateral);
      const end=c.reef.height(f*reach-d*lateral,d*reach+f*lateral);
      const rise=clamp(Math.atan2(wrist,r),-.637,.744);
      j.rz[id]+=rise*bed;
      // Set an absolute limit on the last joint. A tip meeting
      // a high vertical face curls back along it.
      const slope=clamp(Math.atan2(end-r*Math.sin(rise),reach-r),-.973,.769);
      follow=bed*clamp(slope-rise,-1.13,.873);
    }
    if(tip===undefined)continue;
    j.ox[tip]=hinge*(stretch-1);
    j.sx[tip]=stretch;
    const lag=Math.sin(t*1.91+i*1.431);
    const curl=(i%2?1:-1)*(.14+.45*p.hx+.31*p.limp);
    j.ry[tip]=bed*(curl+.316*drift+.204*lag*awake+.52*lift*side)+.158*fly*Math.sin(beat-1.04+i);
    if(grip)j.ry[tip]=Math.sign(side)*(.347+.218*grip.spread+(.21+1.643*grip.take)*grip.close);
    j.rz[tip]=follow-.57*raised+.22*handle*bed+awake*(.041+.041*lag)+fly*(.254*Math.cos(beat-1.42+front)-.174);
  }
}

// Project the chromatophore border, blue annulus and dark centre onto
// the same triangles, including the curves across the top of each arm.
function ring(s:Shape,x:number,y:number,r:number,top=false){
  // The two extra bands are narrower than a pixel on the smallest
  // arm markings. Keep their outline clear at wildlife distance.
  const detail=s.detail>1&&r>.034;
  const from=top?'top':'side',n=detail?10:s.detail>1?7:6;
  const sy=.92+.12*Math.sin(x*32);
  const spot=(size:number,paint:string,rise:number)=>{
    s.stamp(blot(x,y,r*size,n,.085,1,sy),paint,{from,eps:rise*r,min:.128,crumb:2e-7,last:true});
  };
  spot(1,'#21172D',.019);
  if(detail)spot(.843,'#164BB6',.032);
  spot(.747,'#48C9FF',.049);
  spot(.428,'#161538',.074);
  if(detail)spot(.278,'#825238',.089);
}

function head(s:Shape,blue:boolean){
  const detailed=s.detail>1;
  const dark=blue?'#A05725':'#7B291E',rich=blue?'#CE8531':'#AF3B24';
  const pale=blue?'#F1BB62':'#DE7951',edge=blue?'#E9A548':'#BD5030';
  // A shallow web, then the head between the eyes. The mantle
  // overlaps the neck and ends in a smooth, blunt dome.
  s.limb([[0,.03,.238,.238],[.008,.093,.244,.242],[.031,.158,.184,.192],
    [.044,.237,.143,.144],[.043,.316,.119,.127],[.021,.36,.062,.085]],
    (a,k)=>k===0?pale:k===1?edge:a<68?dark:rich,{seg:10});
  if(blue){
    ring(s,-.064,.193,.044);ring(s,.079,.132,.051);
  }
  s.limb([[.017,.283,.083,.1],[-.083,.347,.148,.149],[-.233,.391,.186,.19],
    [-.329,.438,.173,.175],[-.412,.468,.13,.137],[-.472,.501,.077,.084],
    [-.49,.516,.024,.029]],shade(pale,rich,dark,45,123),{seg:10});
  if(blue){
    for(const [x,y,r] of [[-.388,.491,.055],[-.238,.405,.054],[-.204,.533,.047],
      [-.087,.406,.059],[-.31,.309,.041],[-.108,.285,.034]])ring(s,x,y,r);
    if(detailed)for(const [x,z,r] of [[-.362,0,.046],[-.264,.102,.032],[-.278,-.089,.032],[-.119,0,.038]])ring(s,x,z,r,true);
  }else{
    for(const [x,y,r] of [[-.367,.493,.026],[-.232,.368,.024],[-.167,.525,.018],
      [-.142,.426,.033],[-.306,.319,.019],[-.307,.417,.016]])
      s.stamp(blot(x,y,r,6,.17,1.4,.7),'#EEAB83',{eps:.002,min:.53,last:true});
  }
  if(detailed){
    // Small, irregular chromatophores soften the silhouette and break
    // up the sunlight on the mantle, staying below the blue markings.
    for(const {at,out,odd} of s.roots(774,56,r=>r.out[1]>-.46&&r.at[1]>.061)){
      const size=blue?.0047:.009;
      s.stud(at,out,size*(.684+odd),blue?.00087:.0036,odd<.44?dark:odd<.83?edge:blue?'#FFE0A3':'#F99C75',{sides:5,long:1.23});
    }
  }
  for(const side of [-1,1] as const){
    s.limb([[.091,.187,.072],[.106,.254,.083],[.095,.322,.073],[.067,.367,.034]],
      shade(dark,edge,pale),{z:[.083*side,.112*side,.124*side,.109*side],seg:7});
    if(s.fine){
      const lens=(r:number,press:number,paint:string,h:number)=>{
        s.stamp(blot(.113,.302,r,11,.012,1.117,press),paint,{side,eps:h,min:.099,last:true,crumb:3e-7});
      };
      lens(.046,.818,'#422118',.002);
      lens(.038,.783,blue?'#ECBE61':'#F3CB9D',.0035);
      lens(.038,.351,'#17121D',.005);
      s.stamp(blot(.128,.313,.0065,8,.012),'#FEFDE7',{side,eps:.0065,last:true,crumb:1e-7});
    }else s.stud([.119,.303,.179*side],[.35,.19,side],.033,.024,'#1D1724',{long:1.3,sides:7});
  }
  // The siphon is a tube, opening toward the back of the head.
  s.limb([[-.031,.173,.045],[-.099,.172,.038],[-.139,.156,.025]],
    pale,{z:[.111,.154,.181],seg:6});
  if(s.fine)s.stud([-.142,.154,.185],[-.74,-.22,.61],.016,.006,dark,{sides:8});
}

// Paired rows of suckers follow the underside. Each rim turns toward
// its own side of the arm so it shows as the arm rolls.
function cups(s:Shape,from:number,n:number,bend:number,blue:boolean){
  if(s.detail<=1)return;
  for(let i=0;i<n;i++){
    const x=from+i*(from<.4?.041:.029);
    const y=.133-.197*x+(x>.446?.107*(x-.446):0);
    const width=(.137-.208*Math.min(.405,x))*(x>.405?Math.max(.35,1-(x-.405)*2.02):1);
    const z=bend*Math.min(1,x/hinge);
    for(const d of [-1,1]){
      const ny=-.792,nz=.54*d,r=.201*width;
      const at:V3=[x-.007*d,y+width*ny*.94,z+width*nz*.908];
      s.stud(at,[0,ny,nz],r,.68*r,blue?'#F9D8A0':'#FCD5BC',{sides:7});
      s.stud([at[0],at[1]+ny*.405*r,at[2]+nz*.405*r],[0,ny,nz],r*.49,r*.44,
        blue?'#C28348':'#A94C34',{sides:6});
    }
  }
}

export function octopusBody(b:RigBuilder,blue:boolean){
  const skin=blue?shade('#DF9C39','#CE792D','#F6CB8B',56,121):
    shade('#922F21','#C8593D','#ECA98D',56,121);
  b.part('torso',null,[0,.113,0],s=>head(s,blue));
  for(let i=0;i<8;i++){
    const trailing=blue&&(i===3||i===4);
    const hand=i%2?1:-1,bend=.032*hand;
    b.part('arm'+i,'torso',[0,.11,0],s=>{
      const z=[0,.014*hand,bend,bend];
      if(trailing){
        s.limb([[.044,.105,.104,.124],[.195,.086,.086,.096],[.336,.064,.057,.062],
          [.496,.043,.039],[.62,.026,.022],[.684,.049,.013],[.704,.086,.003]],skin,
          {seg:6,z:[...z,.01*hand,-.043*hand,-.065*hand]});
      }else{
        s.limb([[.038,.115,.108,.118],[.182,.095,.088,.097],[.32,.068,.065,.073],
          [.429,.054,.049,.053]],skin,{seg:6,z,caps:'end'});
      }
      if(blue){
        if(s.fine){
          ring(s,.244,.025*hand,.046,true);
          if(s.detail>1)ring(s,.363,bend,.032,true);
        }
      }else if(s.detail>1){
        for(const [x,r] of [[.222,.022],[.297,.013],[.33,.018],[.38,.012]])
          s.stamp(blot(x,bend,r,6,.27,1,1.5),'#E78360',{from:'top',eps:.001,crumb:1e-6});
      }
      cups(s,.179,6,bend,blue);
    },{same:'arm'+(trailing?i:i%2)});
    if(!trailing)b.part('tip'+i,'arm'+i,[hinge,.054,bend],s=>{
      const end=blue?.76:.856;
      s.limb([[.388,.057,.054,.057],[.497,.043,.041,.043],[.607,.029,.028,.032],
        [end-.052,.024,.018,.021],[end,.05,.012,.013],[end-.012,.096,.005]],
        skin,{seg:5,caps:'none',z:[bend,bend,.026*hand,-.033*hand,-.094*hand,-.126*hand]});
      if(s.detail>1&&blue){
        ring(s,.468,bend,.029,true);
        ring(s,.576,.03*hand,.024,true);
        ring(s,.66,.009*hand,.015,true);
      }
      cups(s,.442,6,bend,blue);
    },{same:'tip'+i%2});
  }
  b.muzzle=[.178,.091];
}
