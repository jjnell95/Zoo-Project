// The same obstruction rays, animal choices and clarity threshold as the
// viewing path. A restaurant never registers as a second, free lookout.
import type {Building,GuestGroup,Sim} from '../core/types.ts';
import {overRail,tableAt,TABLE_X} from '../core/terrace.ts';
import {frontAccess,judge,NOTICE} from './paths.ts';
import {sightings} from './exposure.ts';
import {weather} from './weather.ts';

export function seatedAt(b:Building,g:GuestGroup){
  if(g.state!=='use'||g.goal.type!=='building'||g.goal.id!==b.id||
     !g.visit||g.visit.line||TABLE_X[g.visit.slot]===undefined)return false;
  const q=tableAt(b,g.visit.slot);
  return Math.hypot(g.x-q.x,g.y-q.y)<=.035;
}
export function fromTable(s:Sim,b:Building,slot:number){
  const {x,y}=tableAt(b,slot);
  return sightings(s,x,y,true).filter(({animal:a,clarity})=>clarity>=NOTICE&&
    a.exhibit&&!a.escaped&&overRail(b,a.x,a.y)&&s.d.byId.exhibit(a.exhibit)?.viewPlan?.pace!=='pause');
}
// Only the selected terrace needs a full survey. Check the viewing rail,
// including the current fences, buildings and plants, from each real table.
export function dinnerViews(s:Sim,b:Building){
  const door=frontAccess(s,b);
  const w=s.state.world.w;
  const places=TABLE_X.map((_,slot)=>tableAt(b,slot));
  const outlook=s.state.exhibits.flatMap(e=>{
    if(e.viewPlan?.pace==='pause'||!s.d.animalsIn(e.id).length)return [];
    const tiles=e.tiles.filter(t=>overRail(b,t%w+.5,Math.floor(t/w)+.5));
    if(!tiles.length)return [];
    const scores=places.map(p=>judge(s,p.x,p.y,tiles,true).q);
    const best=Math.max(...scores);
    return best>=NOTICE?[{exhibit:e.id,name:e.name,best,count:scores.filter(v=>v>=NOTICE).length}]:[];
  }).sort((a,b)=>b.best-a.best);
  const seen=new Set<number>(),visible=new Set<number>();
  for(const i of TABLE_X.keys())for(const {animal} of fromTable(s,b,i)){
    seen.add(animal.id);visible.add(i);
  }
  const seated=s.state.guests.filter(g=>seatedAt(b,g));
  return {door,outlook,seated,seatedWithSight:seated.filter(g=>g.visit?.seen.length),
    present:seen.size,tables:visible.size,weather:weather(s.state)};
}
