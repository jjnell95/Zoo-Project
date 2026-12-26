// Follow the route a guest would actually take. Walking into another
// platform is a transfer on foot, even on a very long line.
import type { Sim, TransitLine } from '../core/types.ts';
import { timetable } from '../core/transport.ts';
import { field, FAR, route, stepOpen, transfer, walkable } from './paths.ts';

interface Leg { tiles:number[]; ticks:number; }
export type TripLeg = Leg & ({kind:'walk'}|{kind:'ride';line:TransitLine;stops:number[]});
export interface Trip {
  from:number; to:number; legs:TripLeg[];
  walking:number; rides:number; ticks:number;
}

/** A stop list for a single boarding. A loop may wrap through stop one
 * in either direction. Break equal-time ties by taking the forward car. */
function intermediate(line:TransitLine,i:number,j:number,via:number){
  const n=line.stops.length,stops=[i];
  const forward=line.loop ? via<0 || via===(i+1)%n : i<j;
  const d=forward?1:-1;
  while(i!==j && stops.length<=n){
    i=(i+d+n)%n;stops.push(i);
  }
  return stops;
}

/** Origins and destinations can each have multiple viewing spots. Compare
 * their travel costs, including expected waits, before picking a route. */
export function guestTrip(s:Sim,origins:number[],destinations:number[]):Trip|null {
  const starts=origins.filter(t=>walkable(s,t));
  if(!starts.length)return null;
  let best=FAR,from=-1,to=-1;
  for(const end of destinations){
    if(!walkable(s,end))continue;
    const costs=field(s,end);
    for(const start of starts)if(costs[start]<best){
      best=costs[start];from=start;to=end;
    }
  }
  if(from<0)return null;
  const path=route(s,from,to);
  if(!path)return null;
  const legs:TripLeg[]=[];
  let walk:TripLeg|undefined,walked=0,rides=0,at=from;
  for(const dest of path){
    if(stepOpen(s,at,dest)){
      if(!walk){walk={kind:'walk',tiles:[at],ticks:0};legs.push(walk);}
      walk.tiles.push(dest);walk.ticks+=4;walked++;
    }else{
      const link=transfer(s,at,dest);
      if(!link)return null;
      walk=undefined;
      const {line,i,j,cost}=link,table=timetable(s.state.world,line);
      const stops=intermediate(line,i,j,table.trips[i][j].via);
      legs.push({kind:'ride',line,stops,tiles:stops.map(k=>line.stops[k].tile),ticks:cost*4});rides++;
    }
    at=dest;
  }
  return {from,to,legs,walking:walked,rides,ticks:best*4};
}
