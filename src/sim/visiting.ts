import { type Animal, type Exhibit, type GuestGroup, type Rot, type Sim, type World } from '../core/types.ts';
import { MISSED, type Missed } from '../core/visiting.ts';
import { tx, ty } from '../core/grid.ts';
import { people } from './admissions.ts';
import { connected, viewSpotInfo, worth } from './paths.ts';

/** Assign a side by the path's position relative to the whole enclosure.
 * Use the same rule as the viewing advice, including at a diagonal. */
export function viewingSide(w:World,e:Exhibit){
  let x=0,y=0;
  for(const t of e.tiles){x+=tx(w,t);y+=ty(w,t);}
  x/=e.tiles.length;y/=e.tiles.length;
  return (tile:number):Rot=>{
    const dx=tx(w,tile)-x,dy=ty(w,tile)-y;
    return Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?2:0;
  };
}

export function viewOutcome(e:Exhibit,g:GuestGroup,result:Missed|'saw'|'packed'){
  const data=e.watching??={saw:0,packed:0,empty:0,hiding:0,far:0,building:0,fence:0,plants:0};
  data[result]+=people(g);
}

export interface Viewing {
  e:Exhibit; herd:readonly Animal[]; onWay:number; watching:number; groups:number;
  seats: {tile:number;side:Rot;quality:number;groups:number;guests:number}[];
  missed:number;main?:Missed;stops:number;rate:number|null;
}

export function guestViews(s:Sim,e:Exhibit){
  const side=viewingSide(s.state.world,e);
  return viewSpotInfo(s,e.id).flatMap(p=>{
    const quality=worth(s,p);
    return quality>.03&&connected(s,p.tile)?[{tile:p.tile,side:side(p.tile),quality}]:[];
  }).sort((a,b)=>b.quality-a.quality);
}

/** Count a shared path once per exhibit, and count all the guests
 * reserving a tile even if they are looking over the opposite fence. */
export function viewingReport(s:Sim){
  const rows=new Map<number,Viewing>();
  for(const e of s.state.exhibits){
    let missed=0,most=0,main:Missed|undefined;
    for(const key of MISSED){
      const n=e.watching?.[key]??0;
      if(n>most){main=key;most=n;}
      missed+=n;
    }
    const good=e.watching?.saw??0,stops=missed+good;
    rows.set(e.id,{e,herd:s.d.animalsIn(e.id),onWay:0,watching:0,groups:0,seats:[],
      missed,main,stops,rate:stops?Math.round(100*good/stops):null});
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
