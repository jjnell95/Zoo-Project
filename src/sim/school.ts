// Schooling is local steering. Fish keep their own turns, momentum,
// feeding decisions and clearance from the glass and planted tank floor.
import { SPECIES } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Animal, Sim, SpeciesId } from '../core/types.ts';
import { depthAt, straight, tileAt, type Gait } from './animal-nav.ts';
import { HIDE_BELOW, hungry, served } from './animal-mind.ts';
import { leaveAlone } from './enrichment.ts';

export const schools=new Set<SpeciesId>([
  'koi','cardinal_tetra','discus','archerfish','piranha','yellow_tang','bannerfish',
  'banggai_cardinal','powder_blue_tang','pajama_cardinal','blue_tang','moorish_idol','bluefin','mahi',
]);

const invited=(a:Animal)=>a.plan==='shoal';
const cruising=(a:Animal)=>a.act==='swim'&&(invited(a)||a.plan==='swim');
const willing=(s:Sim,a:Animal)=>a.actUntil>s.state.tick&&a.composure>HIDE_BELOW&&!a.sick&&
  a.sedated<=s.state.tick&&a.energy>29&&!(hungry(s,a)&&served(s,a));

interface Fish {
  id:number;x:number;y:number;z:number;dx:number;dy:number;
}
interface School {
  members:Fish[];
  lead:Animal;
  x:number;y:number;z:number;
}
export type Schools=Map<Animal,School>;

/** A common snapshot prevents a turn propagating through the entire
 * group in one tick simply because one fish was simulated first. */
export function formSchools(s:Sim,homes:Map<number,Animal[]>){
  let result:Schools|undefined;
  for(const peers of homes.values()){
    if(peers.length<3||!s.d.byId.exhibit(peers[0].exhibit)?.tank)continue;
    let byKind:Map<SpeciesId,Animal[]>|undefined;
    for(const a of peers){
      if(!schools.has(a.species)||!cruising(a)||!willing(s,a))continue;
      const pack=byKind?.get(a.species);
      if(pack)pack.push(a);
      else (byKind??=new Map()).set(a.species,[a]);
    }
    if(!byKind)continue;
    for(const pack of byKind.values()){
      if(pack.length<3)continue;
      const lead=pack.find(invited)??pack[0];
      const group:School={members:[],lead,x:lead.tx,y:lead.ty,z:lead.tz};
      for(const a of pack){
        const {x,y,z,id,heading}=a;
        group.members.push({id,x,y,z,dx:Math.cos(heading),dy:Math.sin(heading)});
        (result??=new Map()).set(a,group);
      }
    }
  }
  return result;
}

/** Point ahead into a clear part of the tank. Prefer an arc to an
 * abrupt about-face and turn before the front of the school hits glass. */
function course(s:Sim,lead:Animal){
  const tiles=s.d.byId.exhibit(lead.exhibit)!.tiles,w=s.state.world.w;
  const dx=Math.cos(lead.heading),dy=Math.sin(lead.heading);
  let top=-Infinity,end=-1;
  const step=Math.max(1,Math.ceil(tiles.length/320));
  for(let i=0;i<tiles.length;i+=step){
    const t=tiles[i];
    const x=t%w+.5,y=Math.floor(t/w)+.5;
    const d=Math.hypot(x-lead.x,y-lead.y);
    if(d<1.63)continue;
    const forward=(dx*(x-lead.x)+dy*(y-lead.y))/d;
    const score=forward*2+Math.min(3,depthAt(s,t))*.43+Math.min(5.8,d)*.84+
      hash2(t,lead.id,s.state.tick)*.71;
    if(score<=top||!straight(s,lead.x,lead.y,x,y,0,0))continue;
    top=score;end=t;
  }
  return end>=0?{x:end%w+.5,y:Math.floor(end/w)+.5}:null;
}

export function inviteSchool(s:Sim,a:Animal){
  const reason=leaveAlone(s,a,true);
  if(reason)return reason;
  const school=s.d.animalsIn(a.exhibit).filter(p=>p.species===a.species&&!leaveAlone(s,p,true));
  if(school.length<3)return 'Wait until at least three fish are free to swim together.';
  const target=course(s,school[0]);
  if(!target)return 'Give the school a clear stretch of open water.';
  return ()=>{
    for(const b of school){
      b.act='swim';b.plan='shoal';b.actUntil=s.state.tick+267;
      b.tx=target.x;b.ty=target.y;b.tz=1.19;
    }
  };
}

export function turnSchool(s:Sim,a:Animal){
  const next=course(s,a);
  if(!next)return false;
  a.tx=next.x;a.ty=next.y;
  a.tz=.694+.823*hash2(a.id,s.state.tick);
  return true;
}

/** Match nearby headings and keep a staggered place behind the front
 * fish. A fish on the inside of a turn can slow while the outside
 * catches up. Return a short-lived swimming target, never a teleport. */
export function inStep(s:Sim,a:Animal,g:Gait,school:School|undefined){
  if(!school||!cruising(a)||!willing(s,a))return;
  const at=school.members,first=at.find(b=>b.id===school.lead.id)!;
  const h=hash2(a.id,36)*Math.PI*2,time=s.state.tick;
  const size=g.body.fore+g.body.aft;
  const pace=SPECIES[a.species].speed*.095;
  g.direct=true;
  g.speed=pace*(.91+.074*Math.sin(.061*time+h));
  const d=Math.hypot(school.x-a.x,school.y-a.y);
  if(a===school.lead){
    g.stop=Math.max(1.084,Math.min(1.791,pace*16));
    if(invited(a)&&d<=g.stop)turnSchool(s,a);
    return;
  }

  const spread=.81+Math.min(.98,size*.94);
  let dx=0,dy=0,weight=0,x=0,y=0,z=0,partX=0,partY=0,partZ=0,rank=0;
  const gap=clamp(.32+size*.326,.451,1.549);
  for(const b of at){
    if(b.id===a.id)continue;
    if(b.id<a.id)rank++;
    const u=b.x-a.x,v=b.y-a.y,w=b.z-a.z;
    const m=u*u+v*v+w*w;
    if(m>6.25*spread*spread)continue;
    if(m<gap*gap&&m>.00001){
      const d=Math.sqrt(m),part=(gap-d)/(gap*d);
      partX-=part*u;partY-=part*v;partZ-=part*w;
    }
    const q=1/(.63+m);
    dx+=q*b.dx;dy+=q*b.dy;
    x+=q*u;y+=q*v;z+=q*w;weight+=q;
  }
  if(weight>0){
    dx/=weight;dy/=weight;x/=weight;y/=weight;z/=weight;
  }
  const distance=Math.hypot(first.x-a.x,first.y-a.y);
  // Each successor joins a different side of the school. The arc
  // winds instead of putting the fish into fixed ranks or columns.
  const arc=2.39996323*(rank+1);
  const radius=Math.sqrt(rank+1)*gap;
  const slide=.94*radius*Math.sin(arc)+.18*Math.cos(.047*time+h);
  const tail=spread*(.478+.192*hash2(a.id,23))+.386*radius*(1+Math.cos(arc))-.36;
  const offsetX=first.x-a.x-first.dy*slide-first.dx*tail;
  const offsetY=first.y-a.y+first.dx*slide-first.dy*tail;
  const ahead=offsetX*first.dx+offsetY*first.dy;
  const pull=clamp(.26+.16*distance,.26,.88);
  dx=.658*dx+.391*first.dx+.117*x+offsetX*pull+partX*.88;
  dy=.658*dy+.391*first.dy+.117*y+offsetY*pull+partY*.88;
  const near=Math.max(.05,Math.hypot(dx,dy));
  const space=partX*first.dx+partY*first.dy;
  g.speed*=clamp(1+ahead*.358+.411*space+.132*Math.max(0,distance-1.32),.49,1.58);
  g.stop=.194;g.turn*=1.12;
  const level=clamp(first.z+.269*Math.cos(arc)+.082*Math.sin(h+time*.041)+.229*partZ,.339,1.912);
  a.tz=level*.814+.186*(z+a.z);

  // Cut across only if this heading is clear. If the school has gone
  // around an island the ordinary pathfinder can still catch up.
  const step=clamp(size+g.speed*8,.818,1.683)/near;
  const tx=a.x+step*dx,ty=a.y+step*dy;
  if(s.d.exhibitAt[tileAt(s,tx,ty)]===a.exhibit&&straight(s,a.x,a.y,tx,ty,0,0))return {x:tx,y:ty};
  return {x:school.x,y:school.y};
}
