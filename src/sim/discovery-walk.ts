import { MAX_TRAIL_STOPS } from '../core/trails.ts';
import type { Sim } from '../core/types.ts';
import { walkLayout } from './guest-walk.ts';
import { entranceTile, field, FAR } from './paths.ts';
import { trailStop } from './trail-planner.ts';

/** Grow a personal walk from its last exit. Only count footpaths here:
 * unlike a simulated party, the camera can't change to a monorail. */
export function discoverStops(s:Sim,existing:readonly number[],seen:(id:number)=>boolean){
  const slots=Math.min(3,MAX_TRAIL_STOPS-existing.length);
  if(slots<=0)return [];
  const rows=existing.map(id=>trailStop(s,id));
  let from=entranceTile(s);
  if(rows.length){
    const layout=walkLayout(s,rows);
    if(!layout)return [];
    from=layout.path.at(-1)!;
  }
  const pool=s.state.exhibits.filter(e=>!existing.includes(e.id)&&!seen(e.id))
    .map(e=>trailStop(s,e.id)).filter(r=>!r.issue);
  const add:number[]=[];
  while(pool.length&&add.length<slots){
    const steps=field(s,from,true);
    const best=pool.reduce((a,b)=>steps[a.tile]<=steps[b.tile]?a:b);
    if(steps[best.tile]===FAR)break;
    pool.splice(pool.indexOf(best),1);
    const layout=walkLayout(s,[...rows,best]);
    if(!layout)continue;
    from=layout.path.at(-1)!;
    rows.push(best);add.push(best.id);
  }
  return add;
}
