// A seal's hind flippers stay behind it. A sea lion can turn them
// forwards to carry its hips. A walrus braces wide on both foreflippers
// and heaves the hindquarters up after them.
import { clamp } from '../core/grid.ts';
import type { Cue, Joints } from './animals-motion.ts';

export type Hauler='walrus'|'lion'|'fur'|'seal'|'leopard'|'elephant';
const tau=2*Math.PI;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const trueSeal=(h:Hauler)=>h==='seal'||h==='leopard'||h==='elephant';
// An elephant seal covers more ground with each heave, and heaves less often.
export const beachStride=(h:Hauler)=>h==='walrus'?.224:h==='elephant'?.307:trueSeal(h)?.255:h==='lion'?.338:.386;
const duty=(h:Hauler)=>h==='walrus'||h==='elephant'?.724:trueSeal(h)?.636:.586;
function cycle(phase:number,h:Hauler,i:number) {
  const delay=trueSeal(h)?(i>=2?.27:0):h==='walrus'?(i>=2?.45:0)+i%2*.096:
    i%2*.5+(i>=2?.417:0);
  return (phase+2-delay)%1;
}
function swing(phase:number,h:Hauler) {
  return Math.sin(Math.PI*Math.max(0,(phase-duty(h))/(1-duty(h))))**2;
}
function contact(c:Cue,rear:boolean){
  if(!c.shore)return c.dry;
  return 1-(rear?c.shore.hind:c.shore.fore);
}

/** The leading pair may already be supporting the chest when the
 * trailing pair makes its last swimming stroke, or vice versa. */
export function haulPose(j:Joints,c:Cue,h:Hauler) {
  const a=tau*c.phase,d=c.dry,seal=trueSeal(h),bull=h==='walrus',lion=h==='lion';
  const nap=smooth((c.p.limp-.6)/.4),sit=smooth(c.p.limp/.6);
  const stride=c.mv*(1-c.p.still),haul=stride*Math.sin(a),rise=stride*(1-Math.cos(a))*.5;
  const stride2=stride*(1-Math.cos(2*a))*.5,breathe=Math.sin(c.t*1.86+c.seed*11);
  const neck=j.at('neck'),head=j.at('head'),tail=j.at('tail');
  const slope=clamp(c.incline??0,-.38,.38);
  let pitch:number,hip:number,arch:number,nod:number,lift:number;
  if(h==='elephant'){
    // The whole front of the bull comes down before the hips follow, and the shudder runs back along the belly.
    // To bellow he folds the back until the chest stands upright over the hips. A cow only lifts her head.
    const up=c.p.rear*(1-nap),shudder=c.p.jaw*up*Math.sin(c.t*23);
    const upper=j.at('neck2');
    pitch=.035+.112*haul+.31*up-.031*nap;
    hip=.095-.17*haul+.176*rise-.283*up-.06*sit;
    arch=.075+.049*sit-.055*nap+.115*rise-.121*haul+.62*up+.012*shudder;
    nod=-.063-.088*sit+.32*nap-.094*rise+.133*haul-.76*up+.16*c.p.jaw+.022*shudder;
    lift=0;
    j.ox[0]=mix(j.ox[0],-.047*haul+.021*rise-.09*up,d);
    j.ry[tail]=mix(j.ry[tail],-.051*haul+.094*nap,d);
    j.rz[upper]=mix(j.rz[upper],.081+.054*sit-.44*nap+.062*rise+.29*up+.069*c.p.head,d);
  }else if(seal){
    // The chest lifts first. The rump tucks towards it and the body's
    // weight rolls across the belly before the next push.
    pitch=.043+.139*haul-.069*nap;
    hip=.243-.24*haul+.154*rise-.148*sit+.115*nap;
    arch=.131+.267*sit-.724*nap+.169*rise-.175*haul;
    nod=-.095-.162*sit+.247*nap-.141*rise+.186*haul;
    lift=0;
    j.ox[0]=mix(j.ox[0],-.044*haul+.026*rise,d);

    j.ry[tail]=mix(j.ry[tail],-.093*haul+.176*nap,d);
  }else if(bull){
    pitch=.201+.062*rise-.061*nap;
    hip=.103-.052*rise+.035*nap;
    arch=.349-.171*nap+.087*haul;
    nod=-.443+.039*nap-.045*haul;
    lift=.004+.024*rise;
    j.ox[0]=mix(j.ox[0],-.039*haul,d);
    j.ry[tail]=mix(j.ry[tail],-.072*haul,d);
  }else{
    pitch=(lion?.264:.216)+.051*stride2+(lion?.094:.061)*sit-(lion?.339:.261)*nap;
    hip=(lion?-.117:-.085)-.084*stride2+.199*nap;
    arch=(lion?.478:.476)+.1*sit-(lion?.897:.971)*nap+.074*haul;
    nod=(lion?-.575:-.587)-.11*sit+.792*nap+.113*c.p.jaw-.064*haul;
    lift=(lion?.039:.014)+.026*stride2;
    j.ry[tail]=mix(j.ry[tail],.197*haul+.14*nap,d);
  }
  // Breathe through the spine. Stretching the torso alone would
  // open a line of daylight between matching rings on a curved back.
  j.rz[0]=mix(j.rz[0],pitch+.006*breathe,d);
  j.oy[0]=mix(j.oy[0],lift*(1-nap)+(lion?.104:.021)*Math.sin(pitch)*2,d);
  j.rx[0]=mix(j.rx[0],(seal?.034:bull?.026:.071)*haul+.049*nap,d);
  j.ry[0]*=1-d;
  j.rz[tail]=mix(j.rz[tail],hip,d);
  j.rz[neck]=mix(j.rz[neck],arch+.019*breathe-.34*slope+.069*c.p.head,d);
  j.rz[head]=mix(j.rz[head],nod-.011*breathe-.32*slope,d);
  for(let i=0;i<4;i++){
    const rear=i>=2,weight=contact(c,rear);
    if(weight<.0001)continue;
    const side=i%2?-1:1;
    const part=j.rig.duos.get(rear?'foot':'fin')![i%2];
    const t=cycle(c.phase,h,i),k=duty(h),air=swing(t,h)*stride;
    const reach=stride*(t<k?1-2*t/k:2*smooth((t-k)/(1-k))-1);
    let roll:number,yaw:number,twist:number;
    if(!rear){
      roll=seal?.18:bull?.344:lion?.797:.288;
      yaw=(seal?.171:bull?.097:.393)+(seal?.598:bull?.443:.459)*reach-.55*nap;
      twist=(lion?-.32:-.061)-.14*air+(lion?.321:.088)*nap;
    }else if(seal){
      // Fan the toes in a gentle V behind the tail. They can flex
      // sideways for propulsion but cannot turn under the hips.
      roll=.922-.213*rise+.164*nap;
      yaw=.224+.044*haul+.111*nap;
      twist=-.124*rise-.182*sit+.103*nap;
    }else{
      roll=.068+.059*haul;
      yaw=(bull?.924:1.831)+(bull?.438:.462)*reach-(bull?.611:1.523)*nap;
      twist=(bull?.031:lion?.321:.451)*(1-.66*nap)-.079*air;
    }
    j.rx[part]=mix(j.rx[part],side*roll,weight);
    j.ry[part]=mix(j.ry[part],side*yaw,weight);
    j.rz[part]=mix(j.rz[part],twist,weight);
    if(lion&&!rear){
      const palm=j.rig.duos.get('palm')![i%2];
      j.rx[palm]=mix(j.rx[palm],-side*(.918+.136*air-.71*nap),weight);
      j.ry[palm]=mix(j.ry[palm],side*.087*reach,weight);
      j.rz[palm]=mix(j.rz[palm],.174-.077*air,weight);
    }
  }
}

type Update=(j:Joints,from:number,to?:number)=>void;

/** Roll the whisker pads across the sediment. A vertical muzzle
 * places the tips of the curved tusks behind the mouth. Keep that
 * mouth over the shell even on the deep side of a sloping inlet. */
export function probeClam(j:Joints,c:Cue,p:NonNullable<Cue['clams']>,update:Update){
  const head=j.at('head'),neck=j.at('neck'),tail=j.at('tail'),u=p.down;
  const scull=Math.sin(.239*p.t);
  j.rz[0]=mix(j.rz[0],-.148+.029*scull,u);
  j.ry[0]*=1-u;j.rx[0]*=1-u;
  j.rz[neck]=mix(j.rz[neck],-.357-.042*p.sift,u);
  j.ry[neck]=mix(j.ry[neck],p.sweep,u);
  j.rz[head]=mix(j.rz[head],-1.067+.042*p.sift-.029*scull+.082*p.take,u);
  j.ry[head]=mix(j.ry[head],p.sweep*.28,u);
  j.rx[head]=mix(j.rx[head],-.46*p.sweep,u);
  j.ry[tail]=mix(j.ry[tail],.137*scull,u);
  j.rz[tail]=mix(j.rz[tail],.078+.043*scull,u);
  for(const [i,f] of j.rig.duos.get('fin')!.entries()){
    const side=i?-1:1;
    j.rx[f]=mix(j.rx[f],side*(.108+.104*scull),u);
    j.ry[f]=mix(j.ry[f],side*(-.223+.076*scull),u);
  }
  update(j,0);update(j,1);
  const m=j.m,o=head*12,at=j.rig.parts[head].at;
  const x=(.998-at[0])*j.sx[head],y=(-.042-at[1])*j.sy[head];
  const lip=(i:number)=>m[i]*x+m[i+1]*y+m[i+3];
  j.ox[0]+=u*clamp(p.forward-lip(o),-.45,.45);
  const bristle=j.rig.variant.young?.06:.05;
  j.oy[0]+=u*clamp(p.bed+Math.max(bristle,p.tip)-lip(o+4),-2.97,1.03);
  j.oz[0]+=u*clamp(p.side-.474*p.sweep-lip(o+8),-.34,.34);
  update(j,0);update(j,1);
  // The arc traced by the tusks is deeper than either endpoint.
  // Rise over it on the way down and again while lifting the muzzle.
  let low=gap(j,c,head,p.bed);
  if(c.footing)low=Math.min(low,gap(j,c,0),gap(j,c,tail));
  if(low<-.004){
    j.oy[0]-=low+.004;
    update(j,0);update(j,1);
  }
  if(c.footing&&u<.99){
    for(const f of j.rig.duos.get('fin')!)if(gap(j,c,f)<.001)aim(j,c,f,update,.007,.44);
  }
}
// Extremes of the base mesh in a fan of downward directions. These are
// shared by the whole group, including the detailed and distant skins.
// No close geometry needs constructing when a flipper touches a beach.
const contactHull=new WeakMap<object,Float32Array>();
function supports(j:Joints,i:number){
  const g=j.rig.geo[i],stored=contactHull.get(g);
  if(stored)return stored;
  const p=g.attributes.position,hull=new Set<number>();
  const slopes=[-2,-1,-.6,-.31,-.12,0,.12,.31,.6,1,2];
  if(i===j.rig.head&&j.rig.plan.swimmer?.haul==='walrus')slopes.push(-4,-11,-120);
  for(const fore of slopes){
    for(const roll of [-2,-.94,-.5,-.16,0,.16,.5,.94,2]){
      let low=Infinity,at=0;
      for(let n=0;n<p.count;n++){
        const dot=p.getX(n)*fore+p.getY(n)+p.getZ(n)*roll;
        if(dot<low){low=dot;at=n;}
      }
      hull.add(at);
    }
  }
  // Between two high points a convex bank can also meet a flatter
  // part of the underside. Keep the lowest point in each patch.
  const bounds=g.boundingBox!;
  const dx=9.99/Math.max(.01,bounds.max.x-bounds.min.x);
  const dz=3.99/Math.max(.01,bounds.max.z-bounds.min.z);
  const bottom=new Map<number,number>();
  for(let n=0;n<p.count;n++){
    const key=Math.floor((p.getX(n)-bounds.min.x)*dx)*4+Math.floor((p.getZ(n)-bounds.min.z)*dz);
    const prev=bottom.get(key);
    if(prev===undefined||p.getY(n)<p.getY(prev))bottom.set(key,n);
  }
  for(const n of bottom.values())hull.add(n);
  if(i===j.rig.head&&j.rig.plan.swimmer?.haul==='walrus'){
    // During a dive the front of the pads and the curved tusks
    // become the underside and can meet different parts of the bed.
    const dy=11.99/(bounds.max.y-bounds.min.y);
    bottom.clear();
    for(let n=0;n<p.count;n++){
      const key=Math.floor((p.getY(n)-bounds.min.y)*dy)*4+Math.floor((p.getZ(n)-bounds.min.z)*dz);
      const prev=bottom.get(key);
      if(prev===undefined||p.getX(n)>p.getX(prev))bottom.set(key,n);
    }
    for(const n of bottom.values())hull.add(n);
  }
  const points=new Float32Array(hull.size*3);
  let q=0;
  for(const n of hull){
    points[q++]=p.getX(n);points[q++]=p.getY(n);points[q++]=p.getZ(n);
  }
  contactHull.set(g,points);
  return points;
}

let soleX=0,soleY=0,soleZ=0;
function gap(j:Joints,c:Cue,i:number,floor=j.rig.belly) {
  const p=supports(j,i),m=j.m,o=12*i;
  let low=Infinity;
  for(let q=0;q<p.length;q+=3){
    const a=p[q]*j.sx[i],b=p[q+1]*j.sy[i],d=p[q+2]*j.sz[i];
    const y=a*m[o+4]+b*m[o+5]+d*m[o+6]+m[o+7];
    if(!c.footing && y-floor>=low)continue;
    const x=a*m[o]+b*m[o+1]+d*m[o+2]+m[o+3];
    const z=a*m[o+8]+b*m[o+9]+d*m[o+10]+m[o+11];
    const dist=c.footing?c.footing.gap(x,y,z):y-floor;
    if(dist<low){low=dist;soleX=x;soleY=y;soleZ=z;}
  }
  return low;
}

/** Rotate the wrist or ankle about the shoulder or hip. The lowest toe
 * can change on a cross slope. Re-evaluate it after the first turn. */
function aim(j:Joints,c:Cue,i:number,update:Update,want:number,limit:number) {
  let remaining=limit,error=want-gap(j,c,i);
  for(let n=0;n<4;n++){
    if(Math.abs(error)<.002)break;
    const o=i*12,dx=soleX-j.m[o+3],dz=soleZ-j.m[o+11];
    const len2=dx*dx+dz*dz;
    if(len2<.001)break;
    // The axis perpendicular to the supporting edge produces the
    // greatest lift with the least change to the original foot pose.
    const p=j.rig.parts[i].parent*12,m=j.m;
    const x=-dz*m[p]+dx*m[p+8],z=-dz*m[p+2]+dx*m[p+10],y=-dz*m[p+1]+dx*m[p+9];
    // The ankle has already turned out to the side. Its local axes
    // rotate too, especially under a walking sea lion.
    const yaw=j.ry[i],roll=j.rx[i],sy=Math.sin(yaw),cy=Math.cos(yaw);
    const rx=x*cy-z*sy,rz=(x*sy+z*cy)*Math.cos(roll)-y*Math.sin(roll);
    const arm=Math.sqrt(rx*rx+rz*rz);
    if(arm<.023)break;
    const turn=Math.min(.333,remaining);
    let t=clamp(error/arm,-turn,turn);
    // On a steep lip a toe can swing over a higher triangle. If the
    // first estimate crossed the surface, shorten the arc to contact.
    const startX=j.rx[i],startZ=j.rz[i];
    for(let step=0;step<4;step++){
      j.rx[i]=startX+rx*t/arm;
      j.rz[i]=startZ+rz*t/arm;
      update(j,i,i+1);
      const next=want-gap(j,c,i);
      if(Math.abs(next)<.002||Math.abs(next)<Math.abs(error)&&next*error>0){
        error=next;
        break;
      }
      if(step===3){
        if(Math.abs(next)<Math.abs(error))return;
        j.rx[i]=startX;j.rz[i]=startZ;
        update(j,i,i+1);
        return;
      }
      t*=next*error>0?.5:clamp(error/(error-next),.15,.91);
    }
    remaining-=Math.abs(t);
    if(remaining<.001)break;
  }
}

export function onBeach(j:Joints,c:Cue,h:Hauler,update:Update){
  const d=c.dry,seal=trueSeal(h),bull=h==='walrus',lion=h==='lion';
  const stride=c.mv*(1-c.p.still),nap=smooth((c.p.limp-.6)/.4);
  const a=tau*c.phase,heave=seal?0:bull?.023:.031;
  const rise=heave*stride*(1-Math.cos(bull?a:2*a))*.5;
  const up=rise+(lion?.033:bull?.005:!seal?.012:.001)*(1-nap);
  // Settle the underside, then the pelvis. Blend out before reaching
  // deep water so the ground cannot pull a swimmer to the bottom.
  // An elephant seal is so long in the chest that it can meet the lip of the bank before the belly does.
  const chest=()=>h==='elephant'?Math.min(gap(j,c,j.at('neck')),gap(j,c,j.at('neck2'))):Infinity;
  const under=Math.min(gap(j,c,0),chest());
  const dy=clamp(up*d-under,-.091*d,.282);
  j.oy[0]+=dy;
  update(j,0);
  update(j,1);
  const tail=j.at('tail'),head=j.at('head');
  const hind=contact(c,true),front=contact(c,false);
  if(hind>.01||c.footing){
    const target=seal?.077+.037*stride*Math.sin(a):bull?.023:.025;
    const low=gap(j,c,tail);
    const angle=clamp((low-target*hind)*3,-.46,.28*hind);
    j.rz[tail]+=angle;
  }
  // A long tusk can meet the sand well before the muzzle. Lift the
  // neck as a whole, keeping the gaze level.
  if(front>.01||c.footing){
    const depth=.011-gap(j,c,head);
    if(depth>0)j.rz[j.at('neck')]+=clamp(depth*(h==='leopard'?1.87:seal?2.31:1.78),0,.56);
  }
  update(j,1);
  if(c.footing && c.shore){
    const nose=.009-gap(j,c,head);
    if(nose>0){
      const neck=j.at('neck');
      j.rz[neck]+=clamp(nose*(seal?2.1:1.82),0,.31);
      update(j,neck,neck+1);
      update(j,head,head+1);
    }
    const tailLow=gap(j,c,tail);
    if(tailLow<0){
      j.rz[tail]-=Math.min(.264,-tailLow*2.58);
      update(j,tail,tail+1);
    }
    // On the crest where a steep bed meets a flat beach, changing
    // the height of the belly also moves it uphill. Sample once more.
    const height=Math.min(gap(j,c,0),gap(j,c,tail),gap(j,c,head),chest());
    if(height<0){
      j.oy[0]+=Math.min(.131,-height*1.16);
      update(j,0);
    }
    update(j,1);
  }
  for(let i=0;i<4;i++){
    const rear=i>=2,k=rear?hind:front;
    const part=j.rig.duos.get(rear?'foot':'fin')![i%2],phase=cycle(c.phase,h,i);
    const tip=h==='lion'&&!rear?j.rig.duos.get('palm')![i%2]:part;
    const landing=stride*k*(rear&&seal?0:1);
    if(c.footing){
      gap(j,c,tip);
      c.footing.place(i,phase,duty(h),soleX,soleZ,.31,landing);
      const dx=c.footing.x-soleX,dz=c.footing.z-soleZ;
      if(dx||dz){
        const p=j.rig.parts[part].parent*12,m=j.m;
        j.ox[part]+=m[p]*dx+m[p+8]*dz;
        j.oz[part]+=m[p+2]*dx+m[p+10]*dz;
        update(j,part,part+1);
      }
    }
    if(k<.005 && (!c.footing||gap(j,c,part)>.001 && gap(j,c,tip)>.001))continue;
    const air=stride*swing(phase,h);
    const lift=rear&&seal?.007+.049*(1-nap)*(1+stride*Math.sin(a-.3)):
      .003+air*(rear?.028:bull?.076:.104);
    // While swimming, a stroke can hit the lip before the chest or
    // hips reach it. Only correct penetration on the floating side.
    const low=gap(j,c,part);
    const want=mix(Math.max(.002,low),lift,k);
    aim(j,c,part,update,want,rear?.76:.77);
    const shift=clamp(want-gap(j,c,part),-.04,.053);
    j.oy[part]+=shift;
    update(j,part,part+1);
    if(tip!==part){
      update(j,tip,tip+1);
      const target=mix(Math.max(.003,gap(j,c,tip)),lift,k);
      aim(j,c,tip,update,target,.89);
    }
    if(c.footing&&k>.22){
      const dist=gap(j,c,tip),m=j.m,o=tip*12;
      if(dist>.044||k<.38)c.footing.landed[i]=0;
      c.footing.recordFlipper(i,soleX,soleY,soleZ,m[o+3],m[o+7],m[o+11]);
    }
  }
}
