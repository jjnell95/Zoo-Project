import { galleryTiles, galleryFits, galleryEnds } from '../core/gallery.ts';
import { matchGrowth, pathShifts, type PathShift } from './exhibit-growth.ts';
import { growsOn } from '../core/roots.ts';
import { BARRIERS, BARRIER_IDS, PROPS } from '../content/index.ts';
import { edgeTiles, tileEdges } from '../core/grid.ts';
import type { BarrierId, Command, Exhibit, Sim, World } from '../core/types.ts';
import { plannedSpecies } from './adoption.ts';
import { bodyFor } from './animal-mind.ts';
import { tileOf } from './derive.ts';
import { MAX_TILES, MIN_TILES, rimEdges, scanRegions } from './exhibits.ts';
import { bankWalls, safePanels } from './shared-fence.ts';
import { corners, waterAt } from './world.ts';

export type ResizeOrder=Extract<Command,{type:'resizeExhibit'}>;
export interface Redraw{
  rooms:Exhibit[];
  remove:number[];
  build:Map<number,BarrierId>;
  change:number[];
  moved:Map<number,number>;
  shared:number;
  gates:Exhibit[];
  shift?:PathShift;
  soil?:ReturnType<typeof matchGrowth>;
}

const sides=(w:World,t:number)=>tileEdges(w,t%w.w,Math.floor(t/w.w));

/** The boundary tool never moves residents. Protect shoulders and tails,
 * too. A wall through a swimming animal's nose is still an obstruction. */
export function animalTiles(s:Sim,animals:readonly import('../core/types.ts').Animal[]=s.state.animals){
  const w=s.state.world,guard=new Map<number,string>();
  for(const a of animals){
    const body=bodyFor(s,a),c=Math.cos(a.heading),h=Math.sin(a.heading);
    const mark=(x:number,y:number)=>{
      const t=tileOf(w,{x:a.x+x*c-y*h,y:a.y+x*h+y*c});
      if(t>=0)guard.set(t,a.name);
    };
    mark(0,0);
    const n=Math.ceil((body.fore+body.aft)*3);
    for(let i=0;i<=n;i++){
      const x=i*(body.aft+body.fore)/Math.max(1,n)-body.aft;
      const r=body.half*(i===n?.5:i?1:.3);
      mark(x,r);mark(x,-r);mark(x,0);
    }
  }
  return guard;
}

/** The substrate changes if glass moves over dry land, or two
 * adjoining tanks hold different water. Never strand a planted reef. */
export function plantingLock(s:Sim,t:number,to?:Exhibit){
  const here=s.d.byId.exhibit(s.d.exhibitAt[t]);
  if(!here?.tank&&!to?.tank)return;
  if(to?.tank&&waterAt(s.state.world,t))return 'Replace the pond with dry ground before enlarging the tank.';
  const water=to?.tank?to.salinity:waterAt(s.state.world,t);
  const p=s.d.propsAt.get(t)?.find(p=>!growsOn(PROPS[p.def],water,!!to?.tank));
  if(p)return 'Move '+PROPS[p.def].name+' first. It cannot grow on the other side.';
}

export function boundaryLocks(s:Sim){
  const locks=new Map<number,string>();
  for(const [t,name] of animalTiles(s))locks.set(t,'Wait for '+name+' to move away from this tile.');
  for(const e of s.state.exhibits){
    for(const span of [e.gallery,e.aviary])if(span){
      const w=s.state.world;
      for(const t of galleryTiles(w.w,span))locks.set(t,'Move the passage in '+e.name+' first.');
      for(const t of galleryEnds(w.w,w.h,span))if(t>=0&&!s.d.exhibitAt[t])
        locks.set(t,'Keep the guest entrance to '+e.name+' clear.');
    }
    if(e.feedingSpot!==undefined)locks.set(e.feedingSpot,'Move the feeding spot in '+e.name+' first.');
    if(e.gateManual&&e.gate>=0)for(const t of edgeTiles(s.state.world,e.gate))
      locks.set(t,'Move the service gate on '+e.name+' first.');
  }
  return locks;
}

export function shiftChoices(s:Sim,e:Exhibit,locks=boundaryLocks(s)){
  return pathShifts(s,e,t=>locks.has(t)||!!s.d.buildingAt[t]);
}

/** A plan can take land from open ground or trade it with one neighbour.
 * A divider can be as irregular as a hand-drawn exhibit. Both sides must
 * remain independent rooms even if another fence is hidden in the brush. */
export function redraw(s:Sim,cmd:ResizeOrder):Redraw|string{
  const {take,give,next}=cmd,ex=s.d.byId.exhibit(cmd.exhibit),w=s.state.world;
  if(!ex)return 'Choose an enclosed exhibit first.';
  const at=s.d.exhibitAt;
  const other=next===undefined?undefined:s.d.byId.exhibit(at[next]);
  if(next!==undefined&&(!Number.isInteger(next)||!other||other===ex))return 'Select the neighbouring exhibit again.';
  if(!Array.isArray(take)||!Array.isArray(give)||take.length+give.length>MAX_TILES*2)
    return 'Choose the tiles to trade.';
  if(!take.length&&!give.length)return 'Move a fence or paint the tiles to change.';
  const neighbour=other?.id??0,rooms=other?[ex,other]:[ex];
  const perimeters=rooms.map(e=>rimEdges(w,e.tiles,t=>at[t]===e.id));
  if(other&&!perimeters[0].some(edge=>edgeTiles(w,edge).some(t=>at[t]===neighbour)))
    return 'These two exhibits no longer share a wall.';
  const changed=new Map<number,number>(),edges=new Set<number>(),locks=boundaryLocks(s);
  const shift=cmd.slide===true&&!other&&!give.length?shiftChoices(s,ex,locks)
    .find(q=>q.take.length===take.length&&q.take.every((t,i)=>t===take[i])):undefined;
  if(cmd.slide!==undefined&&cmd.slide!==false&&!shift)return 'Preview the path move again. Keep the whole strip together.';
  if(cmd.match&&other)return 'Match soil only when expanding onto open land.';
  for(const list of [take,give]){
    const from=list===take?neighbour:ex.id,to=list===take?ex.id:neighbour;
    const destination=to===ex.id?ex:other;
    const level=destination?.tank?w.heights[corners(w,destination.tiles[0])[0]]:undefined;
    for(const t of list){
      if(!Number.isInteger(t)||!w.owned[t])return 'Stay on your zoo land.';
      if(changed.has(t)||at[t]!==from)return 'Keep the change between the two selected sides.';
      if(w.path[t]&&!shift)return 'Leave the guest path outside the fence.';
      if(s.d.buildingAt[t])return 'Move the building or furnishing off this tile first.';
      const lock=locks.get(t)??plantingLock(s,t,destination);
      if(lock)return lock;
      if(level!==undefined&&corners(w,t).some(v=>w.heights[v]!==level))
        return 'Level the new tank floor to match the existing one first.';
      changed.set(t,to);
      for(const edge of sides(w,t))edges.add(edge);
    }
  }
  const owner=(t:number)=>changed.get(t)??at[t]??0;
  const result:Redraw={rooms:[],remove:[],build:new Map(),change:[],moved:new Map(),shared:0,gates:[]};
  const nearby=new Set(rooms),border=new Set(perimeters.flat());
  const old=new Map<number,BarrierId>(),lines=new Map<number,BarrierId[]>();
  const choices=new Map<string,BarrierId[]>();
  const fallen=new Set(s.state.fallen?.map(q=>q.edge));
  for(const edge of edges){
    const [a,b]=edgeTiles(w,edge);
    if(a<0||b<0)return 'Leave space for the fence inside the map.';
    const left=owner(a),right=owner(b);
    const was=BARRIER_IDS[w.barrier[edge]-1];
    if(fallen.has(edge))return 'Repair the fallen section before moving the fence.';
    if(left===right){
      if(was&&!border.has(edge))return 'A separate fence runs through the new area.';
      if(was){old.set(edge,was);result.remove.push(edge);}
      continue;
    }
    // Existing panels with the same two neighbours do not need buying again.
    if(was&&at[a]===right&&at[b]===left)continue;
    const ids=[left,right].filter(Boolean).sort((a,b)=>a-b),key=ids.join('/');
    let allowed=choices.get(key);
    if(!allowed){
      const affected=ids.map(id=>s.d.byId.exhibit(id)!);
      const mixed=affected.some(r=>r.tank!==affected[0].tank);
      for(const r of affected)nearby.add(r);
      const group=new Set(affected.flatMap(r=>[...plannedSpecies(r),...s.d.animalsIn(r.id).map(a=>a.species)]));
      allowed=mixed?bankWalls(s,group):safePanels(group,affected[0].tank).filter(id=>s.unlocked(BARRIERS[id])&&!s.scenario.noBarriers?.includes(id));
      if(!allowed.length)return 'There is no available fence safe for these residents.';
      choices.set(key,allowed);
    }
    if(was&&allowed.includes(was)&&w.barrierCond[edge]>=95)continue;
    if(was&&!border.has(edge)&&!(at[a]||at[b]))return 'Leave this separate fence in place or change its material first.';
    if(was)result.change.push(edge);
    lines.set(edge,allowed);
  }

  // Preserve the wall's appearance along a straight move. On a new
  // outside wall favour a matching panel from elsewhere on that side.
  const pool=[...old.keys()];
  const stock=new Map<BarrierId,number>();
  for(const edge of border){
    const id=BARRIER_IDS[w.barrier[edge]-1];
    if(id)stock.set(id,(stock.get(id)??0)+1);
  }
  const popular=[...stock.keys()].sort((a,b)=>stock.get(b)!-stock.get(a)!);
  for(const [edge,allowed] of lines){
    const k=pool.findIndex(f=>allowed.includes(old.get(f)!));
    const from=k>=0?pool.splice(k,1)[0]:undefined;
    const id=from!==undefined?old.get(from)!:popular.find(id=>allowed.includes(id))??allowed[0];
    result.build.set(edge,id);
    if(from!==undefined)result.moved.set(edge,from);
  }
  if(!result.remove.length&&!result.build.size)return 'Choose a different outline.';
  const barrier=w.barrier.slice();
  for(const edge of result.remove)barrier[edge]=0;
  for(const [edge,id] of result.build)barrier[edge]=BARRIER_IDS.indexOf(id)+1;
  const path=shift?w.path.slice():w.path;
  if(shift){
    for(const t of shift.take)path[t]=0;
    for(const t of shift.pave)path[t]=1;
    result.shift=shift;
  }
  const {regions,label}=scanRegions({...w,barrier,path});
  for(const e of rooms){
    const tiles=e.tiles.filter(t=>owner(t)===e.id);
    for(const [t,id] of changed)if(id===e.id)tiles.push(t);
    if(tiles.length<MIN_TILES||tiles.length>MAX_TILES)
      return e.name+' needs between '+MIN_TILES+' and '+MAX_TILES+' tiles.';
    const k=label[tiles[0]],room=regions[k];
    if(!room||room.tiles.length!==tiles.length||tiles.some(t=>label[t]!==k))
      return 'Keep '+e.name+' in one connected piece, closed on every side.';
    if(e.tank!==room.tank)return 'Keep the original kind of enclosure on each side.';
    const span=e.gallery??e.aviary;
    if(span&&!galleryFits(w.w,w.h,room.tiles,span))return 'Keep both ends of the passage on the outer wall of '+e.name+'.';
    result.rooms.push({...e,tiles:room.tiles});
  }
  if(regions.length!==s.state.exhibits.length||(!other&&give.some(t=>label[t]>=0)))
    return 'That would create another enclosure. Leave the released ground open.';
  // The normal reconcile pass matches rooms by greatest overlap. Reject
  // an ambiguous trade in either direction, including a later undo.
  if(other&&Math.max(give.length,take.length)>=Math.max(ex.tiles.length-give.length,other.tiles.length-take.length))
    return 'Keep a larger part of one original exhibit in place.';
  for(const e of nearby){
    const retained=e.tiles.find(t=>owner(t)===e.id);
    if(retained===undefined)return 'Keep part of '+e.name+' in its original place.';
    if(regions[label[retained]]?.tank!==e.tank)
      return 'Keep a dry outside fence on land and watertight walls around every tank.';
    const tiles=result.rooms.find(r=>r.id===e.id)?.tiles??e.tiles;
    let outside=false,keeper=false;
    for(const edge of rimEdges(w,tiles,t=>owner(t)===e.id)){
      const [a,b]=edgeTiles(w,edge),id=owner(a)===e.id?owner(b):owner(a);
      if(!id){outside=true;if(edge===e.gate)keeper=true;}
      if(e===ex&&id&&(other?other.id===id:true))result.shared++;
    }
    if(!outside)return 'Keep an outside wall for the service gate on '+e.name+'.';
    if(!keeper){
      if(e.gateManual)return 'Move the service gate on '+e.name+' first.';
      result.gates.push(e);
    }
  }
  if(cmd.match&&take.length)result.soil=matchGrowth(s,result.rooms[0],take);
  return result;
}
