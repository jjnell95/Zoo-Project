import { depthAt } from '../core/tank-depth.ts';
import { GALLERY_HEIGHT, galleryAt } from '../core/gallery.ts';
// Divers use the dry service gate, cross the coping and descend on the
// inside. A route is a return trip. Only the submerged leg is saved as
// floor tiles, so changing the camera never changes the work schedule.
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { TANK_DEPTH, type Exhibit, type Sim, type Staff } from '../core/types.ts';
import { tileOf } from './derive.ts';
import { gateTiles, groundRoute, standable } from './staff-nav.ts';

const ENTRY=23, PER_TILE=9;
export const MAX_DIVE_LEG=11;
export interface Dive {
  since:number; outside:number; tiles:number[]; level:number[];
  hold:number; served?:boolean;
}
declare module '../core/types.ts' {
  interface Staff { dive?:Dive; diveFor?:number }
}

export const divingAt=(p:Staff,id:number)=>p.role==='aquarist'&&
  (p.diveFor===id||p.task.id===id&&(!!p.dive||p.task.type==='dive'));

/** Whether a diver can work here. For large predators and the dark
 * deep-sea display the biologist works from the service side instead. */
export function diveIssue(s:Sim,e:Exhibit):string{
  if(!e.tank)return 'Choose an aquarium tank.';
  const gate=gateTiles(s,e);
  if(gate.in<0||gate.out<0||standable(s,gate.out,0)<0)return 'Move the service ladder beside clear ground.';
  const unsafe=s.d.animalsIn(e.id).find(a=>SPECIES[a.species].danger>=2||a.species==='anglerfish');
  if(unsafe)return 'Work from the rim for '+SPECIES[unsafe.species].plural.toLowerCase()+'.';
  return '';
}

export function diveRequest(s:Sim,e:Exhibit){
  const reason=diveIssue(s,e);
  if(reason)return reason;
  const all=s.state.staff.filter(p=>p.role==='aquarist');
  if(all.some(p=>divingAt(p,e.id)))return 'A marine biologist is already on this dive.';
  if(!all.length)return 'Hire a marine biologist first.';
  const eligible=all.filter(p=>!p.assigned.length||p.assigned.includes(e.id));
  if(!eligible.length)return 'Assign a marine biologist to this tank.';
  const gate=gateTiles(s,e),w=s.state.world;
  const cost=(p:Staff)=>Math.hypot(p.x-tx(w,gate.out),p.y-ty(w,gate.out))+
    (p.state==='idle'||p.task.type==='patrol'?0:48)+(p.assigned.length?0:7);
  const available=eligible.filter(p=>!p.diveFor&&!p.dive&&p.task.type!=='dive').sort((a,b)=>cost(a)-cost(b));
  if(!available.length)return 'The marine biologists are on other dives.';
  // Routine work can be done from another spot on the rim. A dive needs the ladder itself.
  const who=available.find(p=>groundRoute(s,tileOf(w,p),gate.out,true));
  if(!who)return 'Clear a route to the service ladder or move it to a reachable wall.';
  if(!diveRoute(s,e,0,false))return 'Clear a swimming lane beside the service ladder.';
  return who;
}

// A little space above a rocky outcrop for the fins and air cylinder.
function headroom(s:Sim,t:number){
  const b=s.d.byId.building(s.d.buildingAt[t]);
  if(b&&b.def==='float_toy')return -1;
  let level=b?BUILDINGS[b.def].height:galleryAt(s,t)?GALLERY_HEIGHT:0;
  for(const p of s.d.propsAt.get(t)??[]){
    const d=PROPS[p.def];
    if(!d.flexible)level=Math.max(level,d.height*p.scale);
  }
  return level>depthAt(s,t)-.81?-1:Math.max(.68,level+.43);
}

/** Four-connected lanes stay inside irregular footprints. Aim at the
 * feeding spot or visit a different part of the reef on each survey. */
export function diveRoute(s:Sim,e:Exhibit,hold:number,feeding:boolean):Dive|undefined{
  const w=s.state.world,gate=gateTiles(s,e),start=gate.in;
  if(!e.tank||gate.out<0||start<0||s.d.exhibitAt[start]!==e.id||headroom(s,start)<0)return;
  const queue=[start],prev=new Map([[start,-1]]),steps=new Map([[start,0]]);
  const target=feeding?e.foodAt:e.tiles[(e.id+Math.floor(s.state.tick/41))%e.tiles.length];
  const fx=tx(w,target),fy=ty(w,target);
  let goal=start,best=-Infinity;
  for(let i=0;i<queue.length;i++){
    const t=queue[i],n=steps.get(t)!,x=tx(w,t),y=ty(w,t);
    const d=Math.hypot(x-fx,y-fy);
    const score=feeding?-d:Math.min(n,6)-d*.68+(s.d.propsAt.has(t)?.36:0);
    if(score>best){best=score;goal=t;}
    if(t===target&&feeding)break;
    if(n>=MAX_DIVE_LEG)continue;
    for(const u of [t-1,t+1,t-w.w,t+w.w]){
      if(prev.has(u)||s.d.exhibitAt[u]!==e.id||Math.abs(tx(w,u)-x)>1||headroom(s,u)<0)continue;
      prev.set(u,t);steps.set(u,n+1);queue.push(u);
    }
  }
  if(queue.length<2||(feeding&&best<-1.2))return;
  const tiles:number[]=[];
  for(let i=goal;i!==-1;i=prev.get(i)!)tiles.push(i);
  tiles.reverse();
  const heights=tiles.map(t=>headroom(s,t));
  const level=heights.map((h,i)=>Math.max(h,heights[i-1]??0,heights[i+1]??0)+(i===0?.22:0));
  return {outside:gate.out,since:s.state.tick,tiles,level,hold};
}

const leg=(d:Dive)=>ENTRY+(d.tiles.length-1)*PER_TILE;
export const diveTime=(d:Dive)=>2*leg(d)+d.hold;
export const workAt=(d:Dive)=>d.since+leg(d)+Math.floor(d.hold*.5);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

export function divePose(w:{w:number;h:number},d:Dive,tick:number,water:number=TANK_DEPTH){
  const elapsed=clamp(tick-d.since,0,diveTime(d)),returning=elapsed>leg(d)+d.hold;
  const time=returning?diveTime(d)-elapsed:elapsed;
  const {tiles,level}=d;
  const k=clamp((time-ENTRY)/PER_TILE,0,tiles.length-1),i=Math.floor(k);
  const a=tiles[i],b=tiles[i+1]??a,x=tx(w,a)+.5,y=ty(w,a)+.5;
  const t=k-i;
  if(time<ENTRY){
    const cross=clamp((time-10)/9,0,1),rise=clamp(time/12,0,1);
    const outX=tx(w,d.outside)+.5,outY=ty(w,d.outside)+.5;
    const depth=mix(.42,water+.38,rise)-clamp((time-15)/8,0,1)*(water+.38-level[0]);
    return {x:mix(outX,x,cross),y:mix(outY,y,cross),depth,swim:clamp((time-13)/8,0,1),still:false,returning};
  }
  return {x:mix(x,tx(w,b)+.5,t),y:mix(y,ty(w,b)+.5,t),
    depth:mix(level[i],level[i+1]??level[i],t)+.035*Math.sin(elapsed*.17),
    swim:1,still:time>=leg(d),returning};
}

/** Check the remaining pool on each step. Edits, an escaped animal
 * or a removed fence can end a dive while it is in progress. */
export function diveIntact(s:Sim,p:Staff,d:Dive){
  const e=s.d.byId.exhibit(p.task.id);
  if(!e?.tank||diveIssue(s,e)||!d.tiles.length||d.tiles.length!==d.level.length)return false;
  const gate=gateTiles(s,e);
  return gate.out===d.outside&&gate.in===d.tiles[0]&&d.tiles.every((t,i)=>{
    if(s.d.exhibitAt[t]!==e.id)return false;
    const h=headroom(s,t);
    return h>=0&&h<=d.level[i]+.001;
  });
}
