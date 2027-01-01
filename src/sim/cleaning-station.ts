import { depthOf } from '../core/tank-depth.ts';
import { SPECIES } from '../content/index.ts';
import { type Animal, type Sim } from '../core/types.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { stationMotion, stationTicks, type StationMotion } from '../core/reef-life.ts';
import { advance, keepIn, nudge, straight, type Body, type Gait } from './animal-nav.ts';
import { bodyFor, HIDE_BELOW, hungry, served } from './animal-mind.ts';
import { leaveAlone } from './enrichment.ts';
import { tankBed } from './tank-bed.ts';

const cleaner=(a:Animal)=>a.species==='cleaner_wrasse';
const client=(a:Animal)=>SPECIES.cleaner_wrasse.mixes.includes(a.species)&&a.species!=='clownfish';
export function stationOffer(s:Sim,a:Animal){
  if(!cleaner(a)&&!client(a))return;
  if(s.d.animalsIn(a.exhibit).some(cleaner(a)?client:cleaner))
    return cleaner(a)?'Tend a reef fish':'Visit a cleaner wrasse';
}

function position(b:Animal,host:Body,fish:Body,side:number,pose?:StationMotion){
  const c=Math.cos(b.heading),h=Math.sin(b.heading);
  const {along,stroke,offer}=pose??{along:.39,stroke:0,offer:0};
  const f=along*host.fore;
  const d=(fish.fore*(1.027-.113*stroke)+host.half*.914)*side;
  const angle=b.heading-side*(Math.PI*.5-.267*offer);
  return {x:b.x+c*f-h*d,y:b.y+h*f+c*d,angle,z:b.z+offer*(f*.19+.027*stroke)};
}
function possible(s:Sim,a:Animal,b:Animal,side:number){
  const body=bodyFor(s,a),host=bodyFor(s,b);
  const p=position(b,host,body,side);
  const c=Math.cos(p.angle),h=Math.sin(p.angle);
  const z=clamp(b.z,.713,depthOf(s,a.exhibit)-.459);
  if(!straight(s,a.x,a.y,p.x,p.y,0,0))return;
  // Check the space for both ends of the sweep and the turning tail.
  for(const f of [0,-host.fore*.45,-host.fore*.81]){
    const x=p.x+f*Math.cos(b.heading),y=p.y+f*Math.sin(b.heading);
    if(!straight(s,b.x,b.y,x-c*(body.aft+.115),y-h*(body.aft+.115),0,0)||
      tankBed(s,{x,y,z,heading:p.angle,exhibit:a.exhibit,id:a.id},body,0).floor>z-.181)return;
  }
  if(tankBed(s,b,host,0).floor>z-.14)return;
  return {x:p.x,y:p.y,z};
}

export function cleaning(s:Sim,subject:Animal){
  const peers=s.d.animalsIn(subject.exhibit);
  let best=Infinity,begin:(()=>void)|undefined;
  for(const other of peers){
    if(other===subject||other.escaped||other.station||other.plan==='shoal'||
      other.plan==='forage'||other.energy<34||leaveAlone(s,other,true))continue;
    const [a,b]=cleaner(subject)?[subject,other]:[other,subject];
    if(!cleaner(a)||!client(b))continue;
    for(const side of [-1,1] as const){
      const p=possible(s,a,b,side);
      if(!p)continue;
      const d=Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z);
      if(d>=best)continue;
      best=d;
      begin=()=>{
        a.station={peer:b.id,side};b.station={peer:a.id,side};
        a.plan=b.plan='clean';
        a.tx=p.x;a.ty=p.y;a.tz=p.z;
        b.tx=b.x;b.ty=b.y;b.tz=p.z;
        a.act='swim';b.act='sit';
        a.actUntil=b.actUntil=s.state.tick+111+Math.ceil(d*28);
      };
    }
  }
  return begin;
}
const ready=(s:Sim,a:Animal)=>a.plan==='clean'&&a.actUntil>s.state.tick&&
  !a.escaped&&!a.sick&&a.health>=45&&a.sedated<=s.state.tick&&a.energy>=25&&
  a.composure>=HIDE_BELOW&&!(hungry(s,a)&&served(s,a));
const rise=(a:Animal,z:number)=>{
  a.pz=a.z;
  a.z+=clamp((z-a.z)*.46,-.047,.052);
};
export function attend(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const match=a.station,b=match&&s.d.byId.animal(match.peer);
  if(!b||b.station?.peer!==a.id||a.exhibit!==b.exhibit||!ready(s,a)||!ready(s,b))return false;
  if(!cleaner(a)){
    if(!client(a)||!cleaner(b))return false;
    rise(a,a.tz);
    return true;
  }
  const body=bodyFor(s,a),host=bodyFor(s,b),pose=stationMotion(a,s.state.tick);
  const dest=position(b,host,body,match.side,pose);
  const {x,y,angle}=dest;
  const d=Math.hypot(x-a.x,y-a.y);
  if(!straight(s,a.x,a.y,x,y,0,0)||!straight(s,x,y,b.x,b.y,0,0))return false;
  const g:Gait={mask:0,body,speed:.077,stop:.107,turn:.173,glide:.117,direct:true,clear:.08,girth:body.half};
  const bed=tankBed(s,a,body,d>.26?g.speed:0);
  rise(a,Math.min(depthOf(s,a.exhibit)-.19,Math.max(pose?dest.z:a.tz,bed.ahead+.092)));
  if(d>.271){
    if(pose)return false;
    return advance(s,a,x,y,g,was,peers,q=>bodyFor(s,q))!=='lost';
  }
  a.heading+=clamp(angDiff(a.heading,angle),-.174,.174);
  const step=Math.min(.038,Math.max(.007,d*.7));
  nudge(s,a,clamp(x-a.x,-step,step),clamp(y-a.y,-step,step),g,0);
  keepIn(s,a,g);
  if(!pose&&d<.048&&Math.abs(b.z-a.z)<.057&&Math.abs(angDiff(a.heading,angle))<.14){
    a.act=b.act='groom';a.actUntil=b.actUntil=s.state.tick+stationTicks;
  }
  return true;
}
