import { REFUND } from './commands.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import type { Building, BuildingId, Exhibit, Rot, Sim } from '../core/types.ts';
import { DIRS, footprint, inside, tileEdges, tx, ty } from '../core/grid.ts';
import { current } from '../core/currents.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { floorLocks, openings, busy, type Furnish } from './furnish.ts';
import { newStructure } from './preview-care.ts';
import { waterAt } from './world.ts';

export function clearance(s:Sim,cmd:Furnish){
  const plants=buildingTiles(s.state.world,cmd).flatMap(t=>s.d.propsAt.get(t)??[]);
  const trees=plants.filter(p=>PROPS[p.def].kind==='tree').length;
  return {plants,trees};
}

export interface Position {
  cmd:Furnish;
  bearing:number;
  plants:number;
  trees:number;
  score:number;
}

/** Earthwork can add to the price, so an unaffordable flat site also
 * rules out every sloping one without quoting every tile in the park. */
export function overBudget(s:Sim,def:BuildingId,old?:Building){
  const amount=BUILDINGS[def].cost-(old?BUILDINGS[old.def].cost*(def===old.def?1:REFUND):0);
  return !s.state.freeBuild&&amount>0&&amount>s.state.money;
}

/** Face the open part of the exhibit. Leave the most visible ground
 * free of roofs and give lodges a short walk to the water. */
export function furnishingSites(s:Sim,e:Exhibit,def:BuildingId,old?:Building,clear=false){
  const w=s.state.world,d=s.d,b=BUILDINGS[def],out:Position[]=[];
  if(overBudget(s,def,old)||old&&busy(s,old))return out;
  const locks=floorLocks(s,e,old),origin=old?.id;
  const edge=(t:number)=>d.exhibitAt[t]!==e.id;
  const blocked=(t:number)=>edge(t)||d.buildingAt[t]!==0&&d.buildingAt[t]!==origin;
  const dry=(t:number)=>!waterAt(w,t);
  const shore=def==='beaver_lodge'||def==='otter_holt'||def==='reed_rookery';
  const turns=b.shelter||current(def)||old?.course||b.w!==b.d?4:1;
  const near=new Map<number,number>(),front=new Set<number>();
  for(const t of e.tiles){
    const edges=tileEdges(w,tx(w,t),ty(w,t));
    let count=0;
    for(let k=0;k<4;k++){
      const [dx,dy]=DIRS[k],next=t+dx+dy*w.w;
      if(w.barrier[edges[k]]||edge(next)){
        count++;
        if(w.path[next])front.add(t);
      }
    }
    near.set(t,count);
  }
  // Check the same outline against the planned replacement even where
  // its footprint overlaps the item being picked up.
  const lookup=old?d.buildingAt.slice():d.buildingAt;
  if(old)for(const t of buildingTiles(w,old))lookup[t]=0;
  const layout=old?Object.assign(Object.create(s),{d:{...d,buildingAt:lookup}}) as Sim:s;
  for(const t of e.tiles){
    if(locks.has(t)||blocked(t))continue;
    const x=tx(w,t),y=ty(w,t);
    for(let i=0;i<turns;i++){
      const rot=((i+(old?.rot??0))%4) as Rot;
      if(old&&old.def===def&&old.x===x&&old.y===y&&old.rot===rot)continue;
      const [width,depth]=footprint(b,rot);
      if(!inside(w,x+width-1,y+depth-1))continue;
      const cmd:Furnish={type:'furnish',def,x,y,rot,exhibit:e.id,from:origin,clear};
      const keys=buildingTiles(w,cmd);
      if(keys.some(j=>blocked(j)||locks.has(j)||!e.tank&&def!=='float_toy'&&!dry(j)))continue;
      const {plants,trees}=clearance(s,cmd);
      if(plants.length&&!clear)continue;
      let score=-plants.length*23-trees*40;
      for(const key of keys){
        score+=(near.get(key)??0)*(b.shelter?1.47:.25);
        if(front.has(key))score-=b.shelter?8:1;
      }
      let bearing=0;
      if(b.shelter||current(def)){
        const doors=openings(layout,e,newStructure(-1,cmd));
        if(!doors.length&&b.shelter)continue;
        const [dx,dy]=DIRS[(rot+2)%4];
        for(const door of doors){
          let ray=0;
          for(let n=0;n<5;n++){
            if(!inside(w,tx(w,door)+dx*n,ty(w,door)+dy*n))break;
            const tile=door+n*(dx+dy*w.w);
            if(blocked(tile))break;
            if(!e.tank&&!dry(tile)){if(shore)score+=5/Math.max(1,n);break;}
            ray++;
          }
          bearing=Math.max(ray,bearing);
        }
        score+=.59*bearing+.61*doors.length;
      }
      if(old)score-=.167*Math.hypot(old.x-x,old.y-y);
      out.push({cmd,bearing,plants:plants.length,trees,score});
    }
  }
  return out.sort((a,b)=>b.score-a.score);
}

/** Prefer distinct places to a list of rotations on the same tile.
 * Check the real order, including its cost, before offering a site. */
export function suggestFurnishings(s:Sim,e:Exhibit,def:BuildingId,old?:Building,clear=false,limit=6){
  const w=s.state.world,out:Position[]=[],seen=new Set<number>();
  for(const site of furnishingSites(s,e,def,old,clear)){
    const at=tileOf(w,site.cmd);
    if(seen.has(at))continue;
    if(!s.preview(site.cmd).ok)continue;
    seen.add(at);
    out.push(site);
    if(out.length>=limit)break;
  }
  return out;
}
