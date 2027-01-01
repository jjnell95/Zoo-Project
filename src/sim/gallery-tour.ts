import { galleryStride, galleryTiles } from '../core/gallery.ts';
import type { Command, Exhibit, Sim } from '../core/types.ts';
import { groundY, tx, ty, clamp } from '../core/grid.ts';
import { doorways } from './gallery.ts';
import { buildingTrial } from './sim.ts';
import { moveAnimals } from './animals.ts';
import { tickStaff } from './staff.ts';

type Choice=Extract<Command,{type:'gallery'|'aviary'}>;
export interface Crossing {e:Exhibit;start:number;end:number}

/** Follow matching doors in both directions. A perpendicular span is
 * a different walk even where the two tanks share a wall. */
export function routeThrough(s:Sim,id:number){
  const home=s.d.byId.exhibit(id),w=s.state.world;
  if(home?.aviary){
    const r=home.aviary,across=galleryStride(w.w,r)===1;
    const length=galleryTiles(w.w,r).length,stops=[{e:home,start:0,end:length}];
    const point=(d:number)=>{
      const at=clamp(d,.174,length-.174);
      const x=tx(w,r.from)+(across?at:.5),y=ty(w,r.from)+(across?.5:at);
      return {x,y,base:groundY(w,x,y),room:stops[0]};
    };
    return {stops,across,length,point,first:1.07,reverse:false};
  }
  if(!home?.gallery)return;
  const rooms=[home],across=galleryStride(w.w,home.gallery)===1;
  const ends=[];
  for(const i of [0,1]){
    let room=home;
    for(;;){
      const door=doorways(s,room.gallery!)[i];
      const next=door.tank&&s.d.byId.exhibit(door.next);
      if(!next||!next.gallery||rooms.includes(next)){ends.push(door);break;}
      if(i)rooms.push(next);else rooms.unshift(next);
      room=next;
    }
  }
  const first=rooms[0].gallery!.from;
  const x=tx(w,first)+(across?0:.5),y=ty(w,first)+(across?.5:0);
  let length=0;
  const stops:Crossing[]=rooms.map(e=>{
    const start=length;
    length+=galleryTiles(w.w,e.gallery!).length;
    return {e,start,end:length};
  });
  const point=(d:number)=>{
    const at=clamp(d,.174,length-.174);
    const u=x+(across?at:0),v=y+(across?0:at);
    return {x:u,y:v,base:groundY(w,u,v),room:stops.find(q=>at<q.end)!};
  };
  const here=stops.find(q=>q.e.id===id)!;
  const reverse=rooms.length>1?id===rooms.at(-1)!.id:!ends[0].open&&ends[1].open;
  return {stops,across,length,point,first:reverse?here.end-.35:here.start+.35,reverse};
}

/** An unhurried walkthrough of the actual residents in a private
 * preview. As in Test habitat, no births, aging, purchases or new
 * guests. Only the participating animals and divers need to advance. */
export function tourPassage(park:Sim,id:number,order?:Choice){
  const sim=buildingTrial(park);
  if(order){
    if(order.exhibit!==id||!(order.type==='gallery'?order.gallery:order.route))return;
    const result=sim.apply(order);
    if(!result.ok)return;
  }
  const route=routeThrough(sim,id);
  if(!route)return;
  const rooms=new Set(route.stops.map(q=>q.e.id));
  const st=sim.state;
  st.animals=st.animals.filter(a=>rooms.has(a.exhibit));
  st.guests=[];
  delete st.emergency;          // whoever is loose in the park is not in this copy of it
  st.staff=st.staff.filter(p=>p.dive&&rooms.has(p.task.id));
  const step=()=>{
    st.tick++;
    moveAnimals(sim);
    if(st.staff.length)tickStaff(sim);
  };
  return {sim,route,step};
}
export type PassageTour=NonNullable<ReturnType<typeof tourPassage>>;
