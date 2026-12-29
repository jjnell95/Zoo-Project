import { TICKS_PER_MONTH } from '../core/types.ts';
import type { Command, GameState } from '../core/types.ts';
import { MAX_TRAILS, MAX_TRAIL_STOPS, sameOrder, validPlan, type Trail } from '../core/trails.ts';
import { no, type Plan } from './commands.ts';
import type { SimCore } from './sim-core.ts';

/** Keep the same ledger for a change of name, ink or circulation. A
 * different journey is a new edition, even if the old one is still out. */
export function editTrail(c:SimCore,cmd:Extract<Command,{type:'trail'}>):Plan{
  const s=c.state, old=s.trails, list=old?.slice()??[], index=list.findIndex(t=>t.id===cmd.id), was=list[index];
  if(cmd.id!==undefined&&!was)return no('Choose a trail in this zoo.');
  const plan=cmd.plan;
  let next:Trail|undefined;
  if(plan===null){
    if(!was)return no('Choose the trail to retire.');
    list.splice(index,1);
  }else{
    if(!validPlan(plan))return no(`Give your trail a name and choose 2 to ${MAX_TRAIL_STOPS} different exhibits.`);
    if(!was&&list.length>=MAX_TRAILS)return no(`This zoo has all ${MAX_TRAILS} trails. Edit or retire one first.`);
    if(list.some(t=>t!==was&&t.name.toLowerCase()===plan.name.toLowerCase()))return no('Pick a different name. There is already a trail with this name.');
    if(plan.stops.some(id=>!c.d.byId.exhibit(id)&&!was?.stops.includes(id)))return no('One of these exhibits is missing. Replace it or remove the stop.');
    const same=was&&sameOrder(was.stops,plan.stops);
    if(same&&was.name===plan.name&&was.offer===plan.offer&&was.color===plan.color&&(was.markers??'stops')===(plan.markers??'stops'))return no('This trail is up to date.');
    next={...(same?was:{id:s.nextId}),...plan,stops:[...plan.stops]};
    if(plan.markers===undefined)delete next.markers;
    if(next.offer==='pause'&&was){
      const offer=was.offer==='pause'?was.resume:was.offer;
      if(offer)next.resume=offer;
    }else delete next.resume;
    list[was?index:list.length]=next;
  }
  return {ok:true,cost:0,build(ed){
    if(was)ed.trailName=was.name;
    ed.log.push(()=>{
      // Undo restores the printed plan. Keep any live counts for this
      // edition, even when a month ended before the player undid it.
      if(was&&next?.id===was.id){
        for(const k of ['current','previous'] as const){
          if(next[k])was[k]=next[k];else delete was[k];
        }
      }else if(was){
        const elapsed=Math.floor(s.tick/TICKS_PER_MONTH)-Math.floor(ed.tick/TICKS_PER_MONTH);
        if(elapsed){
          if(elapsed===1&&was.current)was.previous=was.current;else delete was.previous;
          delete was.current;
        }
      }
      if(old)s.trails=old;else delete s.trails;
    });
    if(list.length)s.trails=list;else delete s.trails;
    if(next){
      if(next.id===s.nextId)s.nextId++;
      return [next.id];
    }
  }};
}

/** Relocating an empty habitat can change its id. Move marker references
 * and a stadium's chosen tank, and those in the issued cards too, including a party in the middle of a visit. */
export function moveStops(s:GameState,moved:Map<number,number>){
  if(!moved.size)return;
  const update=(entry:{stops:number[]})=>{
    const ids=entry.stops.map(id=>moved.get(id)||id);
    if(new Set(ids).size===ids.length)entry.stops=ids;
  };
  s.trails?.forEach(update);
  for(const g of s.guests)if(g.trail)update(g.trail);
  // A new program object, because undo may still hold the old one.
  for(const b of s.buildings){
    const tank=b.program?.tank&&moved.get(b.program.tank);
    if(tank)b.program={...b.program!,tank};
  }
}
