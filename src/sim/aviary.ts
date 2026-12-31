import { SPECIES } from '../content/index.ts';
import { WALK_BIRDS, WALK_LONG, WALK_SHORT, walkCapacity, walkCost, walkSize, walkSpan, type Aviary } from '../core/aviary.ts';
import { edgeBetween, flat, tx, ty } from '../core/grid.ts';
import { galleryFits, atPortal, galleryStride, galleryEnds, onGallery, sameGallery, type Gallery } from '../core/gallery.ts';
import type { Command, Exhibit, GuestGroup, Sim } from '../core/types.ts';
import { region, wetAt } from './animal-nav.ts';
import { holds } from './animal-escape.ts';
import { people } from './admissions.ts';
import { doorways, passageLines } from './gallery.ts';
import { no, REFUND, type Plan } from './commands.ts';
import { entranceTile } from './paths.ts';
import { gateTiles, groundRoute } from './staff-nav.ts';
import { carersOf } from './readiness.ts';
import type { SimCore } from './sim-core.ts';

export function birdNumbers(s:Sim,e:Exhibit){
  let here=0,groups=0;
  for(const g of s.state.guests)if(g.visit?.aviary&&g.goal.id===e.id){
    here+=people(g);groups++;
  }
  return {here,groups,capacity:e.aviary?walkCapacity(s.state.world.w,e.aviary):0};
}

// Decisions about the physical span are separate from admission. It is
// fine to build the boardwalk before the first bird arrives.
export function walkBlock(s:Sim,e:Exhibit,r:Gallery,knownSpan=false){
  const w=s.state.world;
  if(e.tank||!knownSpan&&!galleryFits(w.w,w.h,e.tiles,r))return 'Choose a straight route between two walls of the same land exhibit.';
  const n=walkSize(w.w,r);
  if(n<WALK_SHORT||n>WALK_LONG)return 'Choose a crossing 5 to 22 tiles long for two vestibules and a viewing stop.';
  if(e.gateManual&&atPortal(s,e.gate,r))return 'Move the service gate clear of both guest entrances.';
  if(e.feedingSpot!==undefined&&onGallery(w.w,r,e.feedingSpot))return 'Move the feeding spot off the boardwalk.';
  const line=walkSpan(w.w,r);
  for(const [i,t] of line.entries()){
    if(s.d.buildingAt[t])return 'Move the building on this route.';
    if(s.d.propsAt.get(t)?.length)return 'Move plants and rocks off the route.';
    if(w.path[t]||wetAt(s,t)||!flat(w,tx(w,t),ty(w,t)))return 'Keep a level, dry strip between the doors.';
    if(i&&w.barrier[edgeBetween(w,line[i-1],t)])return 'A fence cuts the boardwalk.';
  }
  return '';
}

function away(s:Sim,r:Gallery){
  const w=s.state.world,across=galleryStride(w.w,r)===1;
  return (x:number,y:number)=>Math.abs(across?y-ty(w,r.from)-.5:x-tx(w,r.from)-.5);
}

export function walkLines(s:Sim,e:Exhibit){
  const w=s.state.world;
  let cx=0,cy=0;
  for(const t of e.tiles){cx+=tx(w,t)+.5;cy+=ty(w,t)+.5;}
  cx/=e.tiles.length;cy/=e.tiles.length;
  const lines=Array.from(passageLines(w.w,e.tiles,e.aviary?.style??'brass')).map(r=>{
    const doors=doorways(s,r),len=walkSize(w.w,r),block=walkBlock(s,e,r,true);
    const gap=away(s,r);
    const room=(region(s,e.id)?.boughs??[]).filter(p=>gap(p.x,p.y)>=2).length;
    const linked=doors.filter(d=>d.linked&&!d.tank&&!d.next).length;
    return {r,len,doors,linked,room,block,offset:gap(cx,cy)};
  });
  return lines.sort((a,b)=>+!!a.block-+!!b.block||b.linked-a.linked||b.room-a.room||
    a.offset-b.offset||Math.abs(a.len-10)-Math.abs(b.len-10)||a.r.from-b.r.from);
}

type Geometry={key:string;issue:string;doors:boolean[]};
// Ground routing and perches only change after an edit. Do not flood
// fill the zoo for every guest, every frame, or every status label.
const checked=new WeakMap<Exhibit,Geometry>();
function routeStatus(s:Sim,e:Exhibit,r:Aviary){
  const w=s.state.world,v=s.d.versions;
  const key=[r.from,r.to,e.gate,e.gateManual,e.foodAt,e.feedingSpot,v.terrain,v.paths,v.barriers,v.buildings,v.props,v.exhibits].join('/');
  const was=checked.get(e);
  if(was?.key===key)return was;
  const doors=doorways(s,r).map(d=>d.linked&&!d.tank&&!!w.path[d.tile]&&!s.d.exhibitAt[d.tile]);
  const result={key,doors,issue:walkBlock(s,e,r)};
  checked.set(e,result);
  if(result.issue)return result;
  const gap=away(s,r),room=region(s,e.id);
  const stops=room?.boughs.filter(p=>gap(p.x,p.y)>=2)??[];
  const quiet=room?.cover.some(t=>gap(tx(w,t)+.5,ty(w,t)+.5)>=2);
  const gate=gateTiles(s,e);
  if(!doors.every(Boolean))result.issue='Connect both vestibules to the zoo entrance by path.';
  else if(gate.out<0||gate.in<0||atPortal(s,e.gate,r)||!groundRoute(s,entranceTile(s),gate.in,true))
    result.issue='Make a separate service gate reachable from the entrance.';
  else if(onGallery(w.w,r,e.foodAt))result.issue='Choose a feeding spot away from the guest path.';
  else if(stops.length<2||!quiet)result.issue='Plant two perch trees and a patch of cover at least two tiles from the route.';
  return result;
}

export function birdStatus(s:Sim,e:Exhibit){
  const r=e.aviary;
  if(!r)return 'Build a boardwalk with two vestibules.';
  if(r.closed)return 'Closed by the director. Groups inside will walk out.';
  const herd=s.d.animalsIn(e.id),other=herd.find(a=>!WALK_BIRDS.includes(a.species));
  if(other)return SPECIES[other.species].name+' is ineligible for a walk-through. Move it before admitting guests.';
  const issue=routeStatus(s,e,r).issue;
  if(issue)return issue;
  if(!herd.length)return 'Adopt Bali mynas, Victoria crowned pigeons, rainbow lorikeets, toco toucans or laughing kookaburras.';
  if(!carersOf(s,e.id).mine.length)return 'Hire a zookeeper or include this exhibit in a zookeeper’s rounds.';
  for(const id of new Set(herd.map(a=>a.species))){
    const hold=holds(s,e.id,id);
    if(!hold.ok)return hold.reason;
  }
  if(herd.some(a=>a.escaped||a.sick||a.sedated>s.state.tick))return 'Birds need care. Admission resumes when the flock has recovered.';
  if(herd.some(a=>a.composure<30))return 'The flock needs quiet. Guests will wait outside.';
  return '';
}

export function admitBirds(s:Sim,e:Exhibit,g:GuestGroup){
  if(!e.aviary||birdStatus(s,e))return false;
  const {here,groups,capacity}=birdNumbers(s,e);
  return groups<3&&here+people(g)<=capacity;
}
export function aviaryReport(s:Sim,e:Exhibit){
  const {here,groups,capacity}=birdNumbers(s,e);
  const reason=birdStatus(s,e);
  return {here,groups,capacity,reason,summary:reason||(here>=capacity||groups>=3?'At capacity. Waiting for a group to leave.':'Open for bird walks.')};
}

export function planAviary(c:SimCore,cmd:Extract<Command,{type:'aviary'}>):Plan{
  const e=c.d.byId.exhibit(cmd.exhibit),w=c.state.world,r=cmd.route;
  if(!e||e.tank)return no('Choose a land exhibit for the bird walk.');
  const old=e.aviary;
  if(!r&&!old)return no('There is no boardwalk to remove.');
  if(r&&typeof r.closed!=='boolean')return no('Set the vestibules to open or closed.');
  const keep=!!r&&sameGallery(r,old);
  if(keep&&old?.style===r.style&&old.closed===r.closed)return no('The bird walk is already set up this way.');
  if(r&&!keep){
    const block=walkBlock(c,e,r);
    if(block)return no(block);
  }
  const cost=keep?0:(r?walkCost(w.w,r):0)-(old?walkCost(w.w,old)*REFUND:0);
  const anchor=r??old!;
  const at={x:(tx(w,anchor.from)+tx(w,anchor.to)+1)/2,y:(ty(w,anchor.from)+ty(w,anchor.to)+1)/2};
  return {ok:true,cost,at,build:ed=>{
    ed.log.push(()=>{
      const room=c.d.byId.exhibit(e.id);
      if(room)room.aviary=old;
    });
    e.aviary=r?{from:r.from,to:r.to,style:r.style,closed:r.closed}:undefined;
    ed.touched.gates.add(e.id);
    if(!keep)for(const route of [old,r])if(route)for(const t of walkSpan(w.w,route))ed.touched.paths.add(t);
  }};
}

export function birdDoors(s:Sim,e:Exhibit){
  const w=s.state.world;
  return e.aviary?galleryEnds(w.w,w.h,e.aviary):[-1,-1];
}
export function openVestibules(s:Sim,e:Exhibit){
  return e.aviary?routeStatus(s,e,e.aviary).doors:[false,false];
}


/** Validate an actual visit, including where the group is between steps.
 * A single closed end is recoverable on foot. If the whole structure or
 * both exits have gone, use the same rescue as a lost aquarium passage.
 * A saved route is never trusted to give blanket access to an exhibit. */
export function validCrossing(s:Sim,g:GuestGroup,totals:Map<number,{n:number;groups:number}>){
  const v=g.visit,e=s.d.byId.exhibit(g.goal.id),r=e?.aviary;
  if(!e||!r||!v?.aviary||!v.passage||Math.abs(v.passage)!==e.id||v.passageAt===undefined||
    v.passageAt>s.state.tick||!v.off||g.goal.type!=='exhibit'||g.journey||v.aisle||v.yard||
    v.sx!==-1||v.sy!==-1||v.line||v.via||walkBlock(s,e,r)||!openVestibules(s,e).some(Boolean)||
    s.d.animalsIn(e.id).some(a=>!WALK_BIRDS.includes(a.species)))return false;
  const w=s.state.world,reverse=v.passage<0,doors=birdDoors(s,e);
  const line=[doors[reverse?1:0],...walkSpan(w.w,r,reverse),doors[reverse?0:1]];
  const i=line.indexOf(v.at),end=line.indexOf(g.goal.tile);
  if(i<0||end<2||end>line.length-3||i===line.length-1)return false;
  const watch=v.aviary==='watch',back=v.aviary==='return';
  if(g.state!==(watch?'view':'walk'))return false;
  if(watch&&(i!==end||g.path.length))return false;
  if(!watch){
    const goal=v.aviary==='enter'?end:back?0:line.length-1;
    const route=back?line.slice(0,i).reverse():line.slice(i+1,goal+1);
    // Going back may begin with the last tile reached.
    if(v.aviary!=='enter'&&g.path[0]===v.at)route.unshift(v.at);
    if(!g.path.length||g.path.length!==route.length||g.path.some((t,k)=>t!==route[k]))return false;
  }
  const x=g.x-tx(w,v.at)-.5,y=g.y-ty(w,v.at)-.5,across=galleryStride(w.w,r)===1;
  if(Math.abs(across?x:y)>1.02||Math.abs(across?y:x)>.51)return false;
  const count=totals.get(e.id)??{n:0,groups:0};
  if(count.n+people(g)>walkCapacity(w.w,r)||count.groups>=3)return false;
  count.n+=people(g);count.groups++;
  totals.set(e.id,count);
  return true;
}
