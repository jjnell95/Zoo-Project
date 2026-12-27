import type { Footing } from './animals-contact.ts';
import type { Joints, Rig } from './animals-motion.ts';

/** When rolling, a planted hoof is no longer the point of support.
 * Follow the back or flank and rotate each free chain out of the soil
 * about its actual attachment. The same solution fits a foal and an
 * adult with a mane or antlers, on either side of the body. */
type Chain={root:number;parts:number[]};
const arrangements=new WeakMap<Rig,Chain[]>();
function chains(r:Rig){
  const roots=new Set([0,r.neck[0]??r.head,r.tail[0],...r.legs.map(l=>l.upper)]);
  const byRoot=new Map<number,Chain>();
  for(let i=0;i<r.parts.length;i++){
    let root=i;
    while(!roots.has(root)&&r.parts[root].parent>=0)root=r.parts[root].parent;
    let chain=byRoot.get(root);
    if(!chain)byRoot.set(root,chain={root,parts:[]});
    chain.parts.push(i);
  }
  const result=[...byRoot.values()];
  arrangements.set(r,result);
  return result;
}

function support(j:Joints,parts:readonly number[],slope:number) {
  const m=j.m;
  let low=Infinity;
  for(const i of parts){
    const p=j.rig.geo[i].attributes.position,a=i*12;
    if(!p)continue;
    const ax=(m[a+4]+slope*m[a])*j.sx[i],ay=(m[a+5]+slope*m[a+1])*j.sy[i],
      az=(m[a+6]+slope*m[a+2])*j.sz[i],offset=m[a+7]+slope*m[a+3];
    for(let k=0;k<p.count;k++)low=Math.min(low,p.getX(k)*ax+p.getY(k)*ay+p.getZ(k)*az+offset);
  }
  return low;
}

function raise(j:Joints,amount:number) {
  j.oy[0]+=amount;
  for(let i=7;i<j.m.length;i+=12)j.m[i]+=amount;
}

/** Keep the correction in the plane through the spine even when two
 * sides of the jaw trade contact. Degenerate leverage near the pivot
 * tapers smoothly away so the mane never flips a neck backwards. */
function tilt(j:Joints,chain:Chain,sign:number,floor:number) {
  const m=j.m,o=chain.root*12,ax=m[o+3],ay=m[o+7];
  const slack=j.rig.spec.len*.099;
  let angle=0;
  for(const i of chain.parts){
    const p=j.rig.geo[i].attributes.position,a=i*12;
    if(!p)continue;
    for(let k=0;k<p.count;k++){
      const u=p.getX(k)*j.sx[i],v=p.getY(k)*j.sy[i],w=p.getZ(k)*j.sz[i];
      const y=m[a+4]*u+m[a+5]*v+m[a+6]*w+m[a+7];
      if(y>=floor)continue;
      const x=(m[a]*u+m[a+1]*v+m[a+2]*w+m[a+3]-ax)*sign;
      if(x>0)angle=Math.max(angle,(floor-y)*x/(x*x+slack*slack));
    }
  }
  if(angle<=0)return;
  const turn=sign*Math.min(.94,Math.atan(angle));
  const c=Math.cos(turn),s=Math.sin(turn);
  for(const part of chain.parts)for(let k=0;k<4;k++){
    const a=part*12+k;
    const x=m[a]-(k===3?ax:0),y=m[a+4]-(k===3?ay:0);
    m[a]+=(c-1)*x-s*y;
    m[a+4]+=s*x+(c-1)*y;
  }
}

export function groundRoll(j:Joints,amount:number){
  const r=j.rig,m=j.m,length=r.spec.len,floor=-.003*length;
  const groups=arrangements.get(r)??chains(r);
  const body=support(j,groups[0].parts,0);
  if(!Number.isFinite(body))return;
  // During a kneel the feet still carry some of the weight.
  if(body<floor||amount>0)raise(j,(floor-body)*(body<floor?1:amount));
  let front=Infinity,hind=Infinity;
  for(const group of groups){
    const head=group.root===(r.neck[0]??r.head);
    if(head||group.root===r.tail[0])tilt(j,group,head?1:-1,floor);
    const low=support(j,group.parts,0);
    if(m[group.root*12+3]>0||group.root===0)front=Math.min(front,low);
    if(m[group.root*12+3]<0||group.root===0)hind=Math.min(hind,low);
  }
  // Let the shoulder and the rump share the weight of a bulky mane
  // or heavy tail, and then set the lowest point of the pose down.
  const base=Math.min(front,hind);
  const slope=amount*Math.max(-.41,Math.min(.41,(hind-front)/(.427*length)));
  if(!slope){raise(j,Math.max(floor-base,(floor-base)*amount));return;}
  let lo=Infinity;
  for(const group of groups)lo=Math.min(lo,support(j,group.parts,slope));
  const c=1/Math.sqrt(1+slope*slope),s=c*slope;
  const lift=Math.max(floor-lo*c,(floor-lo*c)*amount);
  for(let a=0;a<m.length;a+=12)for(let k=a;k<a+4;k++){
    const x=m[k],y=m[k+4];
    m[k]=c*x-s*y;
    m[k+4]=s*x+c*y+(k===a+3?lift:0);
  }
}

const profile=new Float32Array(15);
/** A crest between the front and hind feet can rise above the plane
 * on which they stand. Sample it once and fit the lower silhouette to
 * that surface, without querying the terrain for every single vertex. */
export function restOnSlope(j:Joints,footing:Footing,amount:number) {
  const r=j.rig,len=r.spec.len,m=j.m,step=len*.262;
  let peak=-Infinity;
  for(let i=0;i<15;i++){
    profile[i]=Math.min(len*.163,footing.under((i%5-2)*step,((i/5|0)-1)*step));
    peak=Math.max(peak,profile[i]);
  }
  if(peak<len*.004)return;
  let lift=0;
  for(let i=0;i<r.parts.length;i++){
    const p=r.geo[i].attributes.position,a=i*12;
    if(!p)continue;
    for(let k=0;k<p.count;k++){
      const x=p.getX(k)*j.sx[i],y=p.getY(k)*j.sy[i],z=p.getZ(k)*j.sz[i];
      const mid=m[a+4]*x+m[a+5]*y+m[a+6]*z+m[a+7]+.004*len;
      if(mid+lift>=peak)continue;
      const u=Math.max(0,Math.min(4,(m[a]*x+m[a+1]*y+m[a+2]*z+m[a+3])/step+2));
      const v=Math.max(0,Math.min(2,(m[a+8]*x+m[a+9]*y+m[a+10]*z+m[a+11])/step+1));
      const col=Math.min(3,u|0),row=Math.min(1,v|0),at=col+row*5;
      const q=u-col,s=v-row;
      const low=profile[at]*(1-q)+profile[at+1]*q,high=profile[at+5]*(1-q)+profile[at+6]*q;
      lift=Math.max(lift,low*(1-s)+high*s-mid);
    }
  }
  if(lift>0)raise(j,lift*amount);
}
