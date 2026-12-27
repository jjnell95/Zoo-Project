import { homeSpecies } from './coastal.ts';
import { starterArea } from './community.ts';
import { BARRIERS, SPECIES } from '../content/index.ts';
import { edgeTiles, idx, tileEdges, tx, ty } from '../core/grid.ts';
import type { BarrierId, Command, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { adultGroup, plannedSpecies } from './adoption.ts';
import { MIN_TILES, barrierAt, rimEdges } from './exhibits.ts';
import { reserveCourse } from './lure-lane.ts';
import { boundaryLocks } from './resize-exhibit.ts';
import { safePanels } from './shared-fence.ts';
import { exhibitRoom } from './suitability.ts';

export interface Partition {
  keep:number[];
  spare:number[];
  fence:number[];
}
export type DivideOrder=Extract<Command,{type:'divideExhibit'}>;

/** Both the editor and the live command validate the line against the
 * current terrain, occupied tiles and the existing group. */
export function division(s:Sim,home:Exhibit){
  const w=s.state.world,at=s.d.exhibitAt;
  const inside=new Set(home.tiles),locks=boundaryLocks(s);
  const residents=s.d.animalsIn(home.id),group=new Set([...plannedSpecies(home),...residents.map(a=>a.species)]);
  const need=Math.max(MIN_TILES,exhibitRoom(s,home).grown);
  const options=safePanels(group,home.tank).filter(id=>s.unlocked(BARRIERS[id])&&!s.scenario.noBarriers?.includes(id));
  const doors=new Set<number>();
  const links=new Map<number,{t:number;edge:number}[]>();
  for(const t of home.tiles){
    const out:{t:number;edge:number}[]=[];
    for(const edge of tileEdges(w,tx(w,t),ty(w,t))){
      const pair=edgeTiles(w,edge),q=pair[0]===t?pair[1]:pair[0];
      if(!inside.has(q)){
        if(q>=0&&!at[q])doors.add(t);
      }else if(!w.barrier[edge])out.push({t:q,edge});
    }
    links.set(t,out);
  }
  for(const b of s.state.buildings){
    if(!b.course||!inside.has(idx(w,b.x,b.y)))continue;
    const tiles=new Set<number>([idx(w,b.x,b.y)]);
    reserveCourse(s,b,tiles);
    for(const t of tiles)locks.set(t,'Keep the custom chase course together.');
  }
  function joined(t:number,spare:Set<number>,newSide:boolean,count:number){
    const reached=new Set([t]);
    for(const i of reached)for(const n of links.get(i)!)if(spare.has(n.t)===newSide)reached.add(n.t);
    return reached.size===count;
  }
  function shape(spare:Set<number>):Partition|string{
    if(spare.size<MIN_TILES)return 'Mark at least '+MIN_TILES+' tiles for the new exhibit.';
    if(inside.size-spare.size<MIN_TILES)return 'Keep at least '+MIN_TILES+' tiles in '+home.name+'.';
    const fence:number[]=[];
    for(const t of spare){
      if(!inside.has(t))return 'Draw within '+home.name+'.';
      const reason=locks.get(t);
      if(reason)return reason;
      for(const n of links.get(t)!)if(!spare.has(n.t)){
        const building=s.d.buildingAt[t];
        if(building&&s.d.buildingAt[n.t]===building)return 'Keep each furnishing on one side of the fence.';
        fence.push(n.edge);
      }
    }
    const keep=home.tiles.filter(t=>!spare.has(t)),part=home.tiles.filter(t=>spare.has(t));
    if(!fence.length||!joined(part[0],spare,true,part.length)||!joined(keep[0],spare,false,keep.length))
      return 'Keep the tiles of each exhibit joined along their edges.';
    if(!keep.some(t=>doors.has(t))||!part.some(t=>doors.has(t)))return 'Leave an outside edge for each service gate.';
    return {keep,spare:part,fence};
  }

  return {inside,home,locks,options,need,shape};
}

/** New neighbours must match the kind of enclosure, including the
 * salinity of a tank. All panels already bounding the new room must
 * hold the chosen species, as well as any shared divider. */
export function inheritedPanels(s:Sim,ground:Set<number>){
  const w=s.state.world,materials=new Map<BarrierId,number>();
  for(const edge of rimEdges(w,[...ground],t=>ground.has(t))){
    const b=barrierAt(w,edge);
    if(b)materials.set(b.id,Math.min(materials.get(b.id)??100,w.barrierCond[edge]));
  }
  return materials;
}

export function neighbourPanels(home:Exhibit,id:SpeciesId,outer:Map<BarrierId,number>,available:BarrierId[]){
  const sp=homeSpecies(id,home.tank);
  if((sp.water==='aquatic')!==home.tank||home.tank&&(sp.salinity??'salt')!==home.salinity)return [];
  const safe=safePanels([id],home.tank);
  for(const [key,condition] of outer)if(!safe.includes(key)||BARRIERS[key].strength*condition/100<sp.force)return [];
  return available.filter(k=>safe.includes(k));
}

/** Recheck at commit and redo, even if the original preview was legal.
 * Never submit only the unobstructed panels of a split. */
export function validateDivision(s:Sim,cmd:DivideOrder){
  const home=s.d.byId.exhibit(cmd.exhibit);
  if(!home)return 'Choose an enclosed exhibit first.';
  if(!Array.isArray(cmd.spare)||cmd.spare.length>home.tiles.length||
    new Set(cmd.spare).size!==cmd.spare.length)return 'Select the ground for the new exhibit.';
  const plan=division(s,home);
  if(!plan.options.includes(cmd.barrier))return 'Choose a fence suitable for the current residents.';
  const spare=new Set(cmd.spare),split=plan.shape(spare);
  if(typeof split==='string')return split;
  const {species:id,adults:n}=cmd;
  if(id!==undefined||n!==undefined){
    if(!id||!Object.hasOwn(SPECIES,id)||!s.canBuy(id).ok)return 'Choose an available animal.';
    if(!n||!Number.isInteger(n)||n<SPECIES[id].groupMin||n>SPECIES[id].groupMax)
      return 'Choose a suitable group size.';
    if(starterArea([id],adultGroup(id,n))>spare.size)return 'Give the planned adults more room on the new side.';
    if(!neighbourPanels(home,id,inheritedPanels(s,spare),plan.options).includes(cmd.barrier))
      return 'Check the walls and water for '+SPECIES[id].name+'.';
  }
  return split;
}
