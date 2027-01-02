import { galleryAt, onGallery } from '../core/gallery.ts';
import { TICKS_PER_MONTH, type Animal, type Exhibit, type GuestGroup, type Rot, type Sim, type World } from '../core/types.ts';
import { COMPASS, emptyGallery, emptySide, emptyVisits, MISSED, type Missed, type ViewingRecord } from '../core/visiting.ts';
import { tx, ty } from '../core/grid.ts';
import { people } from './admissions.ts';
import { connected, viewSpotInfo, worth } from './paths.ts';

const compass=new WeakMap<number[],{width:number;to:(tile:number)=>Rot}>();

/** Assign a side by the path's position relative to the whole enclosure.
 * Use the same rule as the viewing advice, including at a diagonal. */
export function viewingSide(w:World,e:Exhibit){
  // A redraw always replaces the footprint. Reuse the center while
  // hundreds of visitors are choosing or reaching the same rail.
  const hit=compass.get(e.tiles);
  if(hit?.width===w.w)return hit.to;
  let x=0,y=0;
  for(const t of e.tiles){x+=tx(w,t);y+=ty(w,t);}
  x/=e.tiles.length;y/=e.tiles.length;
  const to=(tile:number):Rot=>{
    const dx=tx(w,tile)-x,dy=ty(w,tile)-y;
    return Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?2:0;
  };
  compass.set(e.tiles,{width:w.w,to});
  return to;
}

function atRail(w:World,e:Exhibit,g:GuestGroup,data:ViewingRecord){
  const r=e.gallery??e.aviary;
  if(r&&onGallery(w.w,r,g.goal.tile))return data.gallery??=emptyGallery();
  const where=viewingSide(w,e)(g.goal.tile);
  return (data.sides??={})[where]??=emptySide();
}

/** Count congestion when a party arrives. Sightings belong to the
 * month in which it finishes watching, even across a month boundary. */
export function viewArrival(w:World,e:Exhibit,g:GuestGroup,packed:boolean){
  const data=e.watching??=emptyVisits(),n=people(g);
  const side=atRail(w,e,g,data);
  side.arrived+=n;
  e.viewers+=n;
  if(packed){side.packed+=n;data.packed+=n;}
}

export function viewOutcome(e:Exhibit,g:GuestGroup,result:Missed|'saw'|'packed',w?:World){
  const data=e.watching??=emptyVisits(),n=people(g);
  data[result]+=n;
  if(w&&result!=='packed'){
    const side=atRail(w,e,g,data);
    side.reports++;
    side[result]+=n;
  }
}

/** A shared entry ledger for controlled bird walks and glass tubes.
 * Only a complete end-to-end walk earns a crossing. */
export function enterSpan(s:Sim,e:Exhibit,g:GuestGroup,reverse:boolean){
  const v=g.visit!,record:ViewingRecord=e.watching??=emptyVisits();
  (record.gallery??=emptyGallery()).entered+=people(g);
  v.passage=reverse?-e.id:e.id;
  v.passageAt=s.state.tick;
  v.plain=0;
}
export function leaveSpan(s:Sim,g:GuestGroup,crossed:boolean){
  const v=g.visit!;
  const e=v.passage&&s.d.byId.exhibit(Math.abs(v.passage));
  if(e&&crossed){
    const current=e.watching?.gallery,last=e.watchingLast?.gallery;
    const age=Math.floor(s.state.tick/TICKS_PER_MONTH)-Math.floor((v.passageAt??s.state.tick)/TICKS_PER_MONTH);
    const record=v.passageAt===undefined?current??last:age===0?current:age===1?last:undefined;
    const n=people(g);
    if(record)record.crossed+=n;
    // Lifetime goals credit each completed trip at the far door. A
    // ground-level aviary also has a visit ledger, but is neither type.
    const totals=s.state.counters;
    if(e.gallery)totals.glassCrossings=(totals.glassCrossings??0)+n;
    else if(e.aviary?.raised)totals.raisedCrossings=(totals.raisedCrossings??0)+n;
  }
  v.passage=undefined;
  v.passageAt=undefined;
}

/** A crossing needs two different doorways, even if the party
 * stops inside, turns back, or restarts its walk at the same tile. */
export function throughGlass(s:Sim,g:GuestGroup,t:number){
  const v=g.visit;
  if(!v||v.at===t||v.off)return;
  const gallery=galleryAt(s,t),prior=v.passage;
  const to=gallery?s.d.exhibitAt[t]:0;
  if(prior&&Math.abs(prior)!==to){
    const old=s.d.byId.exhibit(Math.abs(prior));
    leaveSpan(s,g,!!old?.gallery&&v.at===(prior>0?old.gallery.to:old.gallery.from));
  }
  if(gallery&&!v.passage&&(t===gallery.from||t===gallery.to)){
    enterSpan(s,s.d.byId.exhibit(to)!,g,t!==gallery.from);
  }
}

export function sightingStats(record?:ViewingRecord){
  let missed=0,most=0,main:Missed|undefined;
  for(const key of MISSED){
    const n=record?.[key]??0;
    if(n>most){main=key;most=n;}
    missed+=n;
  }
  const saw=record?.saw??0,stops=missed+saw;
  return {saw,missed,main,stops,packed:record?.packed??0,rate:stops?Math.round(100*saw/stops):null};
}

export interface Viewing {
  e:Exhibit; herd:readonly Animal[]; onWay:number; watching:number; groups:number;
  seats: {tile:number;side:Rot;inside?:boolean;quality:number;groups:number;guests:number}[];
  missed:number;main?:Missed;stops:number;rate:number|null;
}

export function guestViews(s:Sim,e:Exhibit){
  const side=viewingSide(s.state.world,e);
  return viewSpotInfo(s,e.id).flatMap(p=>{
    const quality=worth(s,p);
    return quality>.03&&connected(s,p.tile)?[{tile:p.tile,side:side(p.tile),quality,...(e.gallery&&onGallery(s.state.world.w,e.gallery,p.tile)?{inside:true}:{})}]:[];
  }).sort((a,b)=>b.quality-a.quality);
}

/** Count a shared path once per exhibit, and count all the guests
 * reserving a tile even if they are looking over the opposite fence. */
export function viewingReport(s:Sim){
  const rows=new Map<number,Viewing>();
  for(const e of s.state.exhibits){
    const {missed,main,stops,rate}=sightingStats(e.watching);
    rows.set(e.id,{e,herd:s.d.animalsIn(e.id),onWay:0,watching:0,groups:0,seats:[],
      missed,main,stops,rate});
  }
  const places=new Map<number,{groups:number;guests:number}>();
  for(const g of s.state.guests){
    if(g.goal.type!=='exhibit')continue;
    const row=rows.get(g.goal.id);
    if(!row)continue;
    const n=people(g),t=g.goal.tile;
    if(g.state==='view')row.watching+=n;else row.onWay+=n;
    row.groups++;
    const here=places.get(t)??{groups:0,guests:0};
    here.groups++;here.guests+=n;
    places.set(t,here);
  }
  for(const row of rows.values()){
    for(const p of guestViews(s,row.e)){
      const at=places.get(p.tile);
      row.seats.push({...p,groups:at?.groups??0,guests:at?.guests??0});
    }
  }
  return [...rows.values()];
}

/** Compare actual sightings. A party can stand for many guests, so a
 * single good visit is insufficient evidence to endorse a side. Never
 * direct new parties toward a fully booked or disconnected rail. */
export function compareSides(row:Viewing,previous=false){
  const record=previous?row.e.watchingLast:row.e.watching;
  const views=COMPASS.map(side=>{
    const visits=record?.sides?.[side],stats=sightingStats(visits);
    const spots=row.seats.filter(p=>!p.inside&&p.side===side);
    const reports=visits?.reports??0,arrived=visits?.arrived??0;
    return {side,...stats,arrived,reports,spots:spots.length,
      people:spots.reduce((sum,p)=>sum+p.guests,0),free:spots.filter(p=>p.groups<4).length,
      crowd:arrived?stats.packed/arrived:0};
  });
  const observed=views.filter(p=>p.free&&p.reports>=3&&p.stops>0);
  observed.sort((a,b)=>b.saw/b.stops-a.saw/a.stops||a.crowd-b.crowd||b.reports-a.reports);
  const [best,next]=observed;
  // A few percentage points can be a single visitor. Leave a tie
  // alone unless one of the rails is distinctly less crowded.
  const comparable=observed.length>1;
  const clearer=comparable&&best.saw/best.stops-next.saw/next.stops>=.05-1e-9;
  // Two good sides can tie while a third shows nothing. Do not call that similar.
  const trailing=comparable?observed.filter(p=>best.saw/best.stops-p.saw/p.stops>=.05-1e-9):[];
  const quieter=comparable&&!clearer&&best.arrived&&next.arrived&&next.crowd-best.crowd>=.1;
  const total=sightingStats(record);
  const known=views.reduce((sum,p)=>sum+p.stops,sightingStats(record?.gallery).stops);
  return {views,total,unassigned:total.stops-known,comparable,quieter,trailing,
    best:row.herd.length&&best?.saw&&(clearer||quieter)?best:undefined};
}
