import type { GuestGroup, Sim } from '../core/types.ts';
import { validCrossing } from './aviary.ts';
import { galleryAt } from '../core/gallery.ts';
import { tx, ty } from '../core/grid.ts';
import { entranceTile, FAR, field, walkable } from './paths.ts';
import type { Edit } from './sim-core.ts';
import { tileOf } from './derive.ts';

/** Moving a span, taking up the last access path or undoing work can
 * leave a party mid-stride over water. Put them on connected paving
 * immediately, including while paused. A disconnected branch of a
 * series of tubes needs the same treatment as the edited tank. */
export function vacateGlass(s:Sim,ed?:Edit|null){
  const w=s.state.world;
  const counts=new Map<number,{n:number;groups:number}>();
  let safe:number[]|undefined,steps:Uint16Array|undefined;
  for(const g of s.state.guests){
    const v=g.visit;
    if(!v)continue;
    const gate=entranceTile(s);
    if(v.aviary){
      if(validCrossing(s,g,counts))continue;
    }else{
      if(g.journey||v.yard||v.aisle||v.off)continue;
      const here=tileOf(w,g),at=v.at;
      const wet=(t:number)=>s.d.exhibitAt[t]&&s.d.byId.exhibit(s.d.exhibitAt[t])?.tank;
      if(!v.passage&&!wet(at)&&!(g.path[0]===here&&wet(here)))continue;
      steps??=field(s,gate);
      const same=!v.passage||s.d.exhibitAt[at]===Math.abs(v.passage);
      if(same&&steps[at]!==FAR&&walkable(s,at)&&(!wet(here)||galleryAt(s,here)))continue;
    }
    steps??=field(s,gate);
    if(!safe){
      safe=[];
      for(let t=0;t<w.path.length;t++)if(w.path[t]&&steps[t]!==FAR)safe.push(t);
    }
    let best=gate,distance=Infinity;
    for(const t of safe){
      const d=(tx(w,t)+.5-g.x)**2+(ty(w,t)+.5-g.y)**2;
      if(d<distance){distance=d;best=t;}
    }
    // No decisions or simulation time are spent by a building edit.
    // Replace the visit record rather than mutating the one saved for undo.
    if(ed)(ed.displaced??=new Map<GuestGroup,GuestGroup>()).set(g,{...g});
    g.x=g.px=tx(w,best)+.5;
    g.y=g.py=ty(w,best)+.5;
    g.visit={...v,at:best,sx:-1,sy:-1,via:0,line:0,off:false,pause:0};
    if(v.aviary){
      g.visit.aviary=undefined;g.visit.yard=undefined;g.visit.aisle=undefined;g.journey=undefined;
      g.thought='The bird walk closed. Staff helped us back to the public path.';g.thoughtTone=0;
    }
    g.visit.passage = undefined;
    g.visit.passageAt = undefined;
    g.visit.appointment = undefined;
    g.path=[];g.goal={type:'none',id:0,tile:best};
    if(g.state!=='leave')g.state='wander';
    g.until=s.state.tick;
  }
}
