import { fleetSize, lineUpkeep, planOfLine } from '../core/transport.ts';
import type { GameState, LinePlan } from '../core/types.ts';
import { people } from './admissions.ts';
import { angry } from './guest-feedback.ts';

/** A platform queue may belong to a group whose final destination
 * is a shop or the exit. Count the place they are actually waiting. */
export function platforms(st:GameState){
  const w=st.world;
  const lines=(st.transport??[]).map(line=>{
    const stops=line.stops.map(stop=>({stop,guests:0,groups:0,angry:0,wait:0}));
    const extra:LinePlan={...planOfLine(line),frequency:'frequent'};
    const cars=fleetSize(w,line).cars,next=fleetSize(w,extra).cars;
    return {line,stops,cars,next,extra,cost:lineUpkeep(w,extra)-lineUpkeep(w,line),
      waiting:0,aboard:0,wait:0,angry:0,groups:0};
  });
  let waiting=0,aboard=0;
  if(lines.length){
    const ids=new Map(lines.map(q=>[q.line.id,q]));
    for(const g of st.guests){
      const j=g.journey;
      if(!j)continue;
      const q=ids.get(j.line);
      if(!q)continue;
      const size=people(g);
      if(j.car>=0){q.aboard+=size;aboard+=size;continue;}
      const spot=q.stops.find(p=>p.stop.tile===j.from);
      if(!spot)continue;
      const elapsed=Math.max(0,st.tick-j.since);
      q.wait=Math.max(q.wait,elapsed);
      spot.wait=Math.max(spot.wait,elapsed);
      waiting+=size;q.waiting+=size;spot.guests+=size;
      q.groups++;spot.groups++;
      if(angry(g)){q.angry+=size;spot.angry+=size;}
    }
    for(const q of lines)q.stops.sort((a,b)=>b.guests-a.guests||b.wait-a.wait);
    lines.sort((a,b)=>b.waiting-a.waiting||b.wait-a.wait);
  }
  return {lines,waiting,aboard};
}
