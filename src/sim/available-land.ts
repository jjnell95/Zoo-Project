import { PROPS } from '../content/index.ts';
import { DIRS, idx, inside, tileEdges } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { waterAt } from './world.ts';

/** Shared by the whole-park search and the footprint editor. Keep the
 * type of the neighbours, even when we have yet to choose a resident. */
export function availableLand(s:Sim,x:number,y:number,near?:number){
  const w=s.state.world,t=idx(w,x,y);
  if(!inside(w,x,y)||!w.owned[t]||s.d.exhibitAt[t]||w.path[t]||s.d.buildingAt[t]||waterAt(w,t))return;
  const props=s.d.propsAt.get(t);
  if(props?.some(o=>PROPS[o.def].relic))return;
  const edges=tileEdges(w,x,y);
  let contact=0,home=0,walk=0,walls=0;
  for(let k=0;k<4;k++){
    const a=x+DIRS[k][0],b=y+DIRS[k][1];
    if(!inside(w,a,b))continue;
    const q=idx(w,a,b),e=s.d.byId.exhibit(s.d.exhibitAt[q]);
    if(e){
      if(e.gateManual&&e.gate===edges[k])return;
      home|=e.tank?2:1;
      contact+=e.id===near?2:1;
      walls|=1<<k;
    }else if(w.path[q])walk|=1<<k;
  }
  return {edges,walk,contact,walls,home,plants:props?.length??0};
}
