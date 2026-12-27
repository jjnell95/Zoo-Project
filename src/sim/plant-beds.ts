// A planting pattern orders *usable* sites. Structures, chase lanes,
// painted clearings, feeding spots and the hand-planted layer win first.
import { clamp } from '../core/grid.ts';
import type { PropDef, PropId, SpeciesDef } from '../core/types.ts';
import { idealLeaf, leafOf, plenty } from './suitability.ts';

export const PATTERNS=['drifts','backdrop','islands','low','classic'] as const;
export type Pattern=typeof PATTERNS[number];
export interface BedStyle {
  garden?:Pattern;
  margins?:'auto'|'all'|'bare';
  clearing?:number; // 0.14 .. 0.42, the fraction set aside as open water or meadow
}
export const OPENINGS=[.14,.26,.42] as const;
export function plantTarget(sp:SpeciesDef) {
  // Cover measures the space an animal can hide in. Slender blades
  // can fill the picture without crowding a pelagic animal.
  const goal=idealLeaf(sp);
  return Math.min(plenty(sp)-.006,goal*1.69+.034);
}
type Site={key:number;i:number;j:number};
type Random=(i:number)=>number;
export function plantingBeds<T extends Site>(tiles:T[],width:number,depth:number,style:BedStyle,rnd:Random,tank:boolean){
  const gap=clamp(style.clearing??.26,0,.8);
  const off=rnd(53001)*2-1;
  const islands=[
    [.204+.061*off,.28+.088*off],
    [.53-.09*off,.696-.04*off],
    [.813-.046*off,.34-.09*off],
  ];
  function site(t:T) {
    const u=(t.i+.5)/width,v=(t.j+.5)/depth;
    const [a,b]=width>=depth?[u,v]:[v,u];
    const middle=.51+.11*Math.sin(a*6.28+off);
    const side=Math.abs(b-middle);
    const noise=(rnd(53020+t.key)-.5)*.091;
    const island=Math.min(...islands.map(([x,y])=>Math.hypot((a-x)*1.06,b-y)));
    const glass=Math.min(u,1-u,v,1-v);
    const focus=(island*.63+Math.abs(side-.244)*.37);
    const rank=style.garden==='islands'?island+noise:
      style.garden==='backdrop'?v*.6+focus*.22+noise:
      tank?focus+noise:focus+noise*.85;
    // Use a central swim lane in long tanks, a broad crescent of open
    // ground facing the viewing path in an ordinary land enclosure.
    const open=style.garden==='backdrop'?v>1-gap+noise:
      style.garden==='islands'?island>.415-.417*gap+noise:
      tank?side<gap*.5:Math.hypot((u-.578)*.95,(v-.65)*1.21)<Math.sqrt(gap)*.456+noise*.6;
    const rear=style.garden==='backdrop'?v<.35:v<.55;
    const feature=glass>.084 && (rear||island<.136);
    return {tile:t,open,rank,rear,feature,block:Math.floor(a*4)+(b<middle?0:4)};
  }
  const groups=tiles.map(site);
  const byKey=new Map(groups.map(g=>[g.tile.key,g]));
  const keep=groups.filter(g=>!g.open).sort((a,b)=>a.rank-b.rank);
  // A small hand-drawn habitat may be only one tile across. Keep at
  // least one planting site when one exists.
  if(!keep.length && groups.length)keep.push(groups[0]);
  const allowed=new Set(keep.map(g=>g.tile.key));
  function aquatic(t:T,options:PropDef[],i:number,budget:number){
    const g=byKey.get(t.key)!;
    const high=style.garden!=='low' && g.feature && (i===0 || i%4===(g.block%2) || g.rear&&i%6===2);
    const root=options.filter(p=>p.height>=.685||p.size===2);
    const mid=options.filter(p=>p.size===1&&p.height>.307&&p.height<.805);
    const low=options.filter(p=>p.size===1&&p.height<=.43&&leafOf(p)<=.19);
    const want=high?root:style.garden==='low'||!g.rear&&i%3||i%4===3?low:mid;
    const choices=want.length?want:options;
    const light=choices.filter(p=>leafOf(p)<=budget+.038);
    const list=light.length?light:choices;
    // Repeat one species through each drift. Only a minority of sites
    // get a different specimen, so a reef reads as colonies at a distance.
    const pick=rnd(56120+t.key)>.73?rnd(57200+t.key):rnd(56200+g.block);
    return list[Math.floor(pick*list.length)];
  }
  const low=(options:PropDef[])=>{
    if(style.garden!=='low')return options;
    const shorter=options.filter(p=>p.kind!=='tree'&&p.height<.73);
    return shorter.length?shorter:options;
  };
  return {allowed,ordered:keep.map(g=>g.tile),aquatic,low};
}

/** Small companions soften the hard edge of a plant or tree without
 * allocating more tiles. A single plant selection remains exclusive. */
export function underplant(p:PropDef,choices:PropDef[],t:number,rnd:Random,budget:number):PropDef|undefined{
  if(p.size>1||p.kind==='rock'||budget<=0)return;
  const plants=choices.filter(q=>q.kind!=='tree'&&q.kind!=='rock'&&q.size===1&&q.height<.56&&leafOf(q)<=Math.min(.24,budget+.005));
  if(!plants.length)return;
  if(rnd(t+51120)<.34&&plants.includes(p))return p;
  return plants[Math.floor(rnd(59081+t)*plants.length)];
}

export const fringe = new Set<PropId>(['shoal_grass','oarweed','soft_rush','sedge','cattail','papyrus','water_clover',
  'duckweed','buckbean','spatterdock','water_lily','reeds','marsh_marigold','umbrella_palm','water_hyacinth','water_poppy']);
