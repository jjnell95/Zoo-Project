import { BARRIER_IDS, PATH_IDS } from '../content/index.ts';
import { guestViews } from './visiting.ts';
import { edgeTiles, tileEdges, idx, inside, tx, ty, DIRS } from '../core/grid.ts';
import type { Exhibit, Sim } from '../core/types.ts';
import { MAX_TILES, MIN_TILES, rimEdges } from './exhibits.ts';
import { boundaryLocks, plantingLock, redraw, type Redraw, type ResizeOrder } from './resize-exhibit.ts';
import { exhibitRoom, groupForecast } from './suitability.ts';
import { terrainIndex, corners } from './world.ts';

export type Trade=Map<number,number>;

export function adjacentRooms(s:Sim,home:Exhibit){
  const w=s.state.world,at=s.d.exhibitAt,shared=new Map<number,number>();
  for(const edge of rimEdges(w,home.tiles,t=>at[t]===home.id)){
    const a=edgeTiles(w,edge).find(t=>at[t]!==home.id);
    const id=a===undefined?0:at[a];
    if(id)shared.set(id,(shared.get(id)??0)+1);
  }
  return [...shared].map(([id,length])=>({room:s.d.byId.exhibit(id)!,length}))
    .sort((a,b)=>b.length-a.length||a.room.id-b.room.id);
}

export function boundaryPlan(s:Sim,home:Exhibit,other?:Exhibit){
  const w=s.state.world,at=s.d.exhibitAt,locks=boundaryLocks(s),side=other?.id??0;
  const floor=(e?:Exhibit)=>e?.tank?w.heights[corners(w,e.tiles[0])[0]]:undefined;
  const levels=[floor(home),floor(other)];
  const step=(t:number,i:number)=>{
    const [dx,dy]=DIRS[i],x=tx(w,t)+dx,y=ty(w,t)+dy;
    return inside(w,x,y)?idx(w,x,y):-1;
  };
  const around=(t:number)=>[step(t,0),step(t,1),step(t,2),step(t,3)];
  function block(t:number){
    if(!w.owned[t])return 'Outside your zoo';
    if(w.path[t])return 'Guest path';
    if(s.d.buildingAt[t])return 'Building or furnishing';
    if(at[t]!==home.id&&at[t]!==side)return at[t]?'Choose this neighbour first.':'Choose open land first.';
    const level=levels[Number(at[t]===home.id)];
    if(level!==undefined&&corners(w,t).some(v=>w.heights[v]!==level))return 'Level this ground to match the tank.';
    return locks.get(t)??plantingLock(s,t,at[t]===home.id?other:home);
  }
  function paint(plan:Trade,tiles:Iterable<number>,to:number|null){
    const draft=new Map(plan);
    for(const t of tiles){
      if(to===null||to===at[t])draft.delete(t);
      else if(!block(t))draft.set(t,to);
    }
    return draft;
  }
  function order(trade:Trade,match=false):ResizeOrder{
    const take:number[]=[],give:number[]=[];
    for(const [t,to] of trade)(to===home.id?take:give).push(t);
    return {type:'resizeExhibit',exhibit:home.id,next:other?.tiles[0],take,give,
      ...(take.some(t=>w.path[t])?{slide:true}:{}),...(match&&!other?{match:true}:{})};
  }
  function area(e:Exhibit,q:Trade){
    let n=e.tiles.length;
    for(const [t,id] of q)n+=Number(id===e.id)-Number(at[t]===e.id);
    return n;
  }
  function tiles(e:Exhibit,q:Trade){
    const out=e.tiles.filter(t=>!q.has(t));
    for(const [t,id] of q)if(id===e.id)out.push(t);
    return out;
  }
  // Move just the exposed run in the chosen direction. Returning along
  // the same line restores the old tile instead of buying it twice.
  function strip(plan:Trade,direction:number,out:boolean){
    const line=new Set<number>();
    for(const t of tiles(home,plan)){
      const v=step(t,direction);
      if(v>=0&&(plan.get(v)??at[v])===side)line.add(out?v:t);
    }
    return paint(plan,line,out?home.id:side);
  }
  // Only fill short runs which end on a path, another enclosure or an
  // inward bend. Do not spill into the open park beyond that feature.
  function gaps(){
    const fill=new Set<number>();
    if(other)return fill;
    for(const t of home.tiles)for(let i=0;i<4;i++){
      const line:number[]=[];
      for(let v=step(t,i);v>=0&&line.length<=3;v=step(v,i)){
        if(w.path[v]||at[v]){
          for(const u of line)fill.add(u);
          break;
        }
        if(block(v))break;
        line.push(v);
      }
    }
    // Finish the corner of two meeting strips, but only when the
    // far side is also bounded by a path or an adjoining enclosure.
    for(const u of [...fill])for(const t of around(u)){
      if(t<0||at[t]||fill.has(t)||block(t))continue;
      const sides=around(t);
      if(sides.every(v=>w.path[v]||at[v]||fill.has(v))&&
        sides.filter(v=>fill.has(v)).length>=2)fill.add(t);
    }
    return fill;
  }

  /** Find a compact extension for the actual planned groups. For a pair,
   * share spare room equally once adults fit on both sides. Only move tiles
   * from a connected donor and never take its last required space. */
  function fit(mode:'enough'|'balance'='balance',extra?:number){
    let receiver=home,donor=other;
    const want=(e:Exhibit)=>Math.max(MIN_TILES,exhibitRoom(s,e).grown);
    let goal=other||extra===undefined?want(home):home.tiles.length+extra;
    if(other){
      const need=want(other),all=home.tiles.length+other.tiles.length;
      if(mode==='enough'){
        goal=Math.max(goal,home.tiles.length);
      }else if(goal+need<=all){
        goal+=Math.floor((all-goal-need)/2);
      }else if(home.tiles.length>=goal){
        // Even if both cannot fit, use as much of the spare land as possible.
        goal=Math.max(goal,all-need);
      }
      if(goal<home.tiles.length){
        receiver=other;donor=home;goal=all-goal;
      }
    }
    const reserve=donor?Math.max(want(donor),donor.tiles.length+receiver.tiles.length-MAX_TILES):0;
    const capacity=donor?Math.max(0,donor.tiles.length-reserve):MAX_TILES-receiver.tiles.length;
    const count=Math.min(capacity,goal-receiver.tiles.length);
    const plan:Trade=new Map();
    if(count<=0)return plan;
    // If the desired area falls between two positions of a long
    // divider, favour a straight move within half a row of the target.
    if(donor&&mode==='balance'){
      const joins=receiver.tiles.flatMap(t=>around(t).filter(v=>at[v]===donor.id).map(v=>v-t));
      const step=joins[0],length=joins.length;
      if(length>=2&&joins.every(q=>q===step)){
        const rows=Math.round(count/length);
        if(rows>0&&rows*length<=capacity&&receiver.tiles.length+rows*length>=want(receiver)){
          const strip:Trade=new Map();
          for(const t of receiver.tiles)if(at[t+step]===donor.id){
            for(let j=1;j<=rows;j++){
              const u=t+step*j;
              if(at[u]!==donor.id||block(u))break;
              strip.set(u,receiver.id);
            }
          }
          if(strip.size===rows*length&&typeof redraw(s,order(strip))!=='string')return strip;
        }
      }
    }
    const source=new Set(donor?.tiles),front=new Set<number>(),limits=gaps();
    const serves=(t:number)=>around(t).some(v=>w.path[v]);
    const tilesLeft=(t:number)=>{
      if(!donor)return true;
      const adjacent=around(t).filter(i=>source.has(i));
      if(adjacent.length<2)return true;
      // Removing a single tile can only split the donor at its neighbours.
      const queue=[adjacent[0]],seen=new Set([t,adjacent[0]]);
      for(let k=0;k<queue.length;k++){
        for(const next of around(queue[k]))if(source.has(next)&&!seen.has(next)){
          seen.add(next);queue.push(next);
        }
        if(adjacent.every(i=>seen.has(i)))return true;
      }
      return false;
    };
    // Don't catch an independent fence or cut through a fallen panel.
    const fallen=new Set(s.state.fallen?.map(q=>q.edge));
    const allowed=(v:number)=>{
      if(block(v))return false;
      if(donor)return true;
      const edges=tileEdges(w,tx(w,v),ty(w,v));
      return edges.every(edge=>!fallen.has(edge)&&(!w.barrier[edge]||edgeTiles(w,edge).some(i=>at[i])));
    };
    const add=(t:number)=>{
      for(const v of around(t))if(at[v]===(donor?.id??0)&&!plan.has(v)&&!front.has(v)&&allowed(v))front.add(v);
    };
    for(const t of receiver.tiles)add(t);
    let last=-1;
    while(plan.size<count&&front.size){
      let best=-1,quality=-Infinity;
      for(const t of front){
        const edges=around(t);
        const rim=edges.filter(v=>(plan.get(v)??at[v])===receiver.id).length;
        const score=rim*7+Number(limits.has(t))*5+Number(edges.includes(last))*3+
          Number(serves(t))*(donor?-4:3)-Number(!!donor&&t===donor.foodAt)*8;
        if(score>quality&&tilesLeft(t)){quality=score;best=t;}
      }
      if(best<0)break;
      front.delete(best);source.delete(best);
      plan.set(best,receiver.id);add(best);last=best;
    }
    return plan;
  }

  function grow(percent:number){
    if(other||!Number.isFinite(percent)||percent<=0)return new Map<number,number>();
    const growth=fit('enough',Math.ceil(home.tiles.length*percent/100));
    // A new perimeter can accidentally enclose an empty pocket. Back
    // off in connected prefixes until the same live order would work.
    if(growth.size&&typeof redraw(s,order(growth))==='string'){
      const tiles=[...growth];
      let lo=0,hi=tiles.length;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(typeof redraw(s,order(new Map(tiles.slice(0,mid))))==='string')hi=mid;else lo=mid;
      }
      return new Map(tiles.slice(0,lo));
    }
    return growth;
  }
  return {home,other,side,locks,block,paint,order,area,tiles,strip,gaps,fit,grow};
}
export type BoundaryPlan=ReturnType<typeof boundaryPlan>;

export function roomReview(s:Sim,e:Exhibit){
  const care=groupForecast(s,e),views=guestViews(s,e);
  const lowest=care.size?Math.round(Math.min(...[...care.values()].map(c=>c.score))):undefined;
  return {lowest,care,views};
}
export type RoomReview=ReturnType<typeof roomReview>;

/** Price, animal suitability and viewing access all use the actual
 * finished perimeter. Keep path and care caches separate from the zoo. */
export function afterTrade(s:Sim,cmd:ResizeOrder,plan:Redraw){
  const changed=new Map(plan.rooms.map(e=>[e.id,e]));
  const exhibits=s.state.exhibits.map(e=>changed.get(e.id)??e);
  const w=s.state.world,world={...w,barrier:w.barrier.slice(),barrierCond:w.barrierCond.slice()};
  for(const edge of plan.remove)world.barrier[edge]=world.barrierCond[edge]=0;
  for(const [edge,id] of plan.build){
    world.barrier[edge]=BARRIER_IDS.indexOf(id)+1;
    world.barrierCond[edge]=100;
  }
  if(plan.soil?.size){
    world.terrain=w.terrain.slice();
    for(const [t,id] of plan.soil)world.terrain[t]=terrainIndex(id);
  }
  if(plan.shift){
    world.path=w.path.slice();
    for(const t of plan.shift.take)world.path[t]=0;
    for(const t of plan.shift.pave)world.path[t]=PATH_IDS.indexOf(plan.shift.surface)+1;
  }
  const exhibitAt=s.d.exhibitAt.slice();
  for(const t of cmd.give)exhibitAt[t]=plan.rooms[1]?.id??0;
  for(const t of cmd.take)exhibitAt[t]=cmd.exhibit;
  const byId={...s.d.byId,exhibit:(id:number)=>changed.get(id)??s.d.byId.exhibit(id)};
  const preview:Sim=Object.assign(Object.create(s),{
    state:{...s.state,world,exhibits},d:{...s.d,exhibitAt,byId}
  });
  return new Map(plan.rooms.map(e=>[e.id,roomReview(preview,e)]));
}
