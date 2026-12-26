import { BUILDINGS, TERRAIN } from '../content/index.ts';
import type { BuildingId, PropId, Sim } from '../core/types.ts';
import { inside, idx, tx, ty } from '../core/grid.ts';
import { isPost } from '../core/treetops.ts';
import { soundPrint, standTiles } from './blueprint.ts';
import { habitatPrint, type Enclosure } from './habitat-print.ts';
import type { Arrangement } from './habitats.ts';

export type Layout=NonNullable<ReturnType<typeof habitatPrint>>;
export type Fixture={id:BuildingId;index:number;at:number;tiles:number[]};
export type ArrangeTool={move:Fixture}|{plant:PropId|null;rot?:number};

export function movable(layout:Layout){
  const {print:p}=layout;
  const out:Fixture[]=[];
  for(const item of p.stands){
    const d=BUILDINGS[item.def];
    if(isPost(item.def)||(!d.shelter&&!d.enrich))continue;
    out.push({id:item.def,index:out.filter(q=>q.id===item.def).length,
      at:idx(p,item.x,item.y),tiles:standTiles(p,item)});
  }
  return out;
}

/** In the editor the hovered square is the middle of a building, or
 * the first of its two middle squares when a dimension is even. */
export function footprint(layout:Layout,tool:ArrangeTool,tile:number){
  const {print:p}=layout;
  const {w,d}='move' in tool?BUILDINGS[tool.move.id]:{w:1,d:1};
  const x=tx(p,tile)-Math.floor((w-1)/2),y=ty(p,tile)-Math.floor((d-1)/2);
  const tiles:number[]=[];
  for(let i=0;i<w;i++)for(let j=0;j<d;j++)if(inside(p,x+i,y+j))tiles.push(idx(p,x+i,y+j));
  const others=new Set(p.stands.flatMap(b=>standTiles(p,b)));
  if('move' in tool)for(const k of tool.move.tiles)others.delete(k);
  const reason=tiles.length<w*d||tiles.some(t=>!p.soil[t])?'Choose a spot inside the fence.':
    tiles.some(t=>TERRAIN[p.soil[t]!].water)?'Choose dry ground away from the pond.':
    tiles.some(t=>others.has(t))?'There is already a structure here.':'';
  return {tiles,reason,x,y,w,d};
}

/** Forward the requested placement through the regular layout rules.
 * Do not accept an automatic fallback when a player asked for an exact tile. */
export function arrange(s:Sim,p:Enclosure,layout:Layout,tool:ArrangeTool,tile:number):string|{arrangement:Arrangement;layout:Layout}{
  const dest=footprint(layout,tool,tile);
  if(dest.reason)return dest.reason;
  const {frame}=layout,{print}=layout;
  const point={x:(dest.x-frame.x+dest.w/2)/frame.w,y:(dest.y-frame.y+dest.d/2)/frame.h};
  const arrangement=structuredClone(p.arrangement??{furnishings:[],plants:[]});
  arrangement.plants=arrangement.plants.filter(m=>!dest.tiles.includes(
    idx(print,frame.x+Math.floor(m.x*frame.w),frame.y+Math.floor(m.y*frame.h))));
  if('move' in tool){
    const {id,index}=tool.move;
    arrangement.furnishings=arrangement.furnishings.filter(m=>m.id!==id||m.index!==index);
    arrangement.furnishings.push({...point,id,index});
  }else arrangement.plants.push({...point,id:tool.plant,...(tool.plant&&tool.rot!==undefined?{rot:tool.rot}:{})});
  const next=habitatPrint(s,{...p,arrangement});
  if(!next||!soundPrint(next.print))return 'Try another spot with more room.';
  const wanted=idx(print,dest.x,dest.y);
  if('move' in tool){
    const at=movable(next).find(b=>b.id===tool.move.id&&b.index===tool.move.index)?.at;
    if(at!==wanted)return 'Leave a clear approach to the shelter and room for animals to pass.';
  }else{
    const plant=next.print.plants.find(b=>idx(print,Math.floor(b.x),Math.floor(b.y))===wanted);
    if((plant?.def??null)!==tool.plant)return 'Try another tile clear of doors, ropes and flight paths.';
  }
  return {arrangement,layout:next};
}
