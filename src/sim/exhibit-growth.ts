import { BUILDINGS, PATHS, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';
import { DIRS, edgeBetween, edgeTiles, tileEdges, flat, tx, ty } from '../core/grid.ts';
import type { Exhibit, PathId, Sim, TerrainId } from '../core/types.ts';
import { exhibitSpecies } from './adoption.ts';
import type { BoundaryPlan, Trade } from './boundary-plan.ts';
import { homeSpecies } from './coastal.ts';
import { sharedTerrain } from './community.ts';
import { tileOf } from './derive.ts';
import { MAX_TILES } from './exhibits.ts';
import { mixGoals } from './ground-plan.ts';
import { doorTile, entranceTile } from './paths.ts';
import { waterAt } from './world.ts';

/** Keep the existing landscape and all water. Only new dry ground with
 * surplus soil can be rebalanced, using the same goals as the paint tool. */
export function matchGrowth(s:Sim,room:Exhibit,added:number[]){
  const result=new Map<number,TerrainId>(),w=s.state.world;
  const ids=exhibitSpecies(room,s.d.animalsIn(room.id));
  if(!ids.length)return result;
  const ideal=sharedTerrain(ids.map(id=>homeSpecies(id,room.tank)),room.tiles.length);
  const goals=mixGoals(w,room,ideal,ids);
  const extra=new Map(goals.map(g=>[g.id,g.have-g.want]));
  const candidates=added.filter(t=>!waterAt(w,t)).sort((a,b)=>a-b);
  // Fill coherent patches row by row rather than scattering single tiles.
  for(const {id,want,have} of goals){
    if(TERRAIN[id].water||want<=have)continue;
    let left=want-have;
    for(const t of candidates){
      if(result.has(t))continue;
      const old=soilType(TERRAIN_IDS[w.terrain[t]]),spare=extra.get(old)??0;
      if(spare<=0)continue;
      result.set(t,id);extra.set(old,spare-1);
      if(!--left)break;
    }
  }
  return result;
}

export interface PathShift {side:number;take:number[];lane:number[];pave:number[];surface:PathId}

/** Move one straight stretch of path a tile away from the fence. Keep
 * both ends, every branch and all access points in place. A second lane
 * can already exist, in which case no replacement paving is needed. */
export function pathShifts(s:Sim,e:Exhibit,blocked:(t:number)=>boolean){
  const w=s.state.world,available=MAX_TILES-e.tiles.length,shifts:PathShift[]=[];
  if(available<=0)return shifts;
  const surface=s.unlocked(PATHS.boardwalk)?'boardwalk':'concrete';
  const busy=new Set([entranceTile(s)]);
  for(const line of s.state.transport??[])for(const stop of line.stops)busy.add(stop.tile);
  for(const b of s.state.buildings)if(BUILDINGS[b.def].needsPath)busy.add(doorTile(s,b));
  for(const g of s.state.guests){
    busy.add(tileOf(w,g));busy.add(g.goal.tile);
    if(g.path.length)busy.add(g.path[0]);
  }
  for(const worker of s.state.staff){
    busy.add(tileOf(w,worker));busy.add(worker.task.tile);
    if(worker.path.length)busy.add(worker.path[0]);
    for(const t of worker.patrol?.stops??[])busy.add(t);
  }
  const level=(t:number)=>!!w.owned[t]&&flat(w,tx(w,t),ty(w,t));
  const sameLane=(a:number,b:number)=>edgeBetween(w,a,b)>=0&&!w.barrier[edgeBetween(w,a,b)];
  for(const [side,[dx,dy]] of DIRS.entries()){
    const out=dx+dy*w.w,along=dx?w.w:1;
    // At every tile, the parallel lane has to join both neighbours.
    // This lets a run end early at a tree, bench, visitor or junction.
    function free(t:number){
      if(!w.path[t]||busy.has(t)||blocked(t)||waterAt(w,t))return false;
      for(const j of [t-along,t,t+along]){
        const v=j+out;
        if(!w.path[j]||!level(j)||!level(v)||!sameLane(j,v)||s.d.exhibitAt[v])return false;
        if(!w.path[v]&&(s.d.propsAt.get(v)?.length||s.d.buildingAt[v]||
          surface!=='boardwalk'&&waterAt(w,v)))return false;
        if(j!==t&&(!sameLane(j,t)||!sameLane(v,t+out)))return false;
      }
      return true;
    }
    const tiles=e.tiles.map(t=>t+out).filter(free).sort((a,b)=>a-b);
    const starts=new Set(tiles);
    for(const start of tiles){
      if(starts.has(start-along))continue;
      const take:number[]=[];
      for(let t=start;starts.has(t)&&take.length<available;t+=along)take.push(t);
      const lane=[start-along,...take,take[take.length-1]+along].map(t=>t+out);
      const pave=lane.filter(t=>!w.path[t]);
      shifts.push({side,take,lane,pave,surface});
    }
  }
  return shifts.sort((a,b)=>b.take.length-a.take.length||a.pave.length-b.pave.length);
}

/** Carry just the selected face outwards in layers. Finish a long run
 * before starting a short one. A one-tile gap can be filled, but it
 * shouldn't turn into a long narrow finger past a path or shelter. */
export function growToward(s:Sim,land:BoundaryPlan,side:number,percent:number):Trade{
  const w=s.state.world,{home}=land;
  const count=Math.min(MAX_TILES-home.tiles.length,Math.ceil(home.tiles.length*percent/100));
  const draft:Trade=new Map();
  if(land.other||!DIRS[side]||!Number.isFinite(percent)||count<=0)return draft;
  const along=side%2?w.w:1,fallen=new Set(s.state.fallen?.map(f=>f.edge));
  for(let depth=0;draft.size<count;depth++){
    const next=land.strip(draft,side,true);
    const front=new Set([...next.keys()].filter(t=>!draft.has(t)&&
      tileEdges(w,tx(w,t),ty(w,t)).every(edge=>!fallen.has(edge)&&
        (!w.barrier[edge]||edgeTiles(w,edge).some(i=>s.d.exhibitAt[i])))));
    const runs:number[][]=[];
    for(const start of front){
      if(front.has(start-along))continue;
      const run=[];
      for(let t=start;front.has(t);t+=along)run.push(t);
      if(!depth||run.length>1)runs.push(run);
    }
    if(!runs.length)break;
    runs.sort((a,b)=>b.length-a.length||a[0]-b[0]);
    for(const run of runs){
      for(const t of run.slice(0,count-draft.size))draft.set(t,home.id);
      if(draft.size===count)break;
    }
  }
  // Check the complete fence, including gates and any newly shared wall.
  if(!draft.size||s.preview(land.order(draft)).ok)return draft;
  const entries=[...draft];
  let lo=0,hi=entries.length;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(s.preview(land.order(new Map(entries.slice(0,mid)))).ok)lo=mid;else hi=mid;
  }
  return new Map(entries.slice(0,lo));
}

/** Prefer undisturbed paths. If there isn't room, try the smallest
 * safe lane that fits the adults, then the largest useful partial gain. */
export function fitGrowth(s:Sim,land:BoundaryPlan,routes:readonly PathShift[],need:number,match:boolean){
  if(land.other||need<=0)return new Map<number,number>();
  const soil=land.fit('enough');
  const open=soil.size&&s.preview(land.order(soil,match)).ok?soil:new Map<number,number>();
  if(open.size>=need)return open;
  const ranked=routes.filter(r=>r.take.length>open.size).sort((a,b)=>{
    const left=a.take.length-need,right=b.take.length-need;
    return Number(left<0)-Number(right<0)||Math.abs(left)-Math.abs(right)||a.pave.length-b.pave.length;
  });
  for(const route of ranked){
    const option=new Map(route.take.map(t=>[t,land.home.id]));
    if(s.preview(land.order(option,match)).ok)return option;
  }
  return open;
}
