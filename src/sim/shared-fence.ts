import { rimEdges } from './exhibits.ts';
import { roomTiles } from './blueprint.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BARRIERS, BARRIER_IDS } from '../content/index.ts';
import { edgeTiles, tileEdges } from '../core/grid.ts';
import type { BarrierId, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { plannedSpecies } from './adoption.ts';
import { homeSpecies } from './coastal.ts';

export interface Boundary {
  reuse:number[];
  change:number[];
  material:Map<number,BarrierId>;
  problem?:string;
  bad?:number[];
}
interface Residents { species:readonly SpeciesId[]; tank?:boolean; gate?:number; name?:string }
export type Population=readonly SpeciesId[]|Map<number,Residents>;

/** Flood each room once per print. Only its own species should influence
 * the cost of a panel, even where a long wall meets several new exhibits. */
export function printFloors(p:Blueprint){
  const rooms=p.rooms.map(r=>({tiles:roomTiles(p,r),tank:!!r.salinity,species:r.community??(r.species?[r.species]:[]),gate:r.gate,name:r.name}));
  return {
    tiles:rooms.flatMap(r=>r.tiles),
    at(tile:(t:number)=>number,edge:(e:number)=>number){
      const residents=new Map<number,Residents>();
      for(const r of rooms){
        const home:Residents={tank:r.tank,species:r.species,name:r.name,gate:r.gate===undefined?undefined:edge(r.gate)};
        for(const t of r.tiles)residents.set(tile(t),home);
      }
      return residents;
    }
  };
}

/** Include planned species when no animals have arrived and species
 * that can use either a tank or a shore in the appropriate form. */
export function safePanels(ids:Iterable<SpeciesId>,tank:boolean){
  const residents=[...ids].map(id=>homeSpecies(id,tank));
  return BARRIER_IDS.filter(key=>{
    const f=BARRIERS[key];
    return tank===!!f.tank&&residents.every(q=>q.force<=f.strength*.95&&q.jump<=f.height&&!(q.climbs&&f.climbable&&f.height<4));
  }).sort((a,b)=>BARRIERS[a].cost-BARRIERS[b].cost);
}

/** Only solid aquarium panels have an independent dry backing.
 * The wet face retains the water and the land face has no sight line
 * into the next enclosure. Both sides still need the full strength. */
export const retaining=(id:BarrierId)=>!!BARRIERS[id]?.tank&&BARRIERS[id].view===0;
export const bankWalls=(s:Sim,ids:Iterable<SpeciesId>=[])=>safePanels(ids,true).filter(id=>
  retaining(id)&&s.unlocked(BARRIERS[id])&&!s.scenario.noBarriers?.includes(id));

/** A shared panel must still be safe when the other exhibit moves away.
 * Keep suitable panels as found, including their paint and condition.
 * Only the explicit join tool may change a neighbour's fence. */
export function boundaries(s:Sim,panels:Map<number,BarrierId>,inside:ReadonlySet<number>,
  population:Population,upgrade:boolean,moving?:ReadonlySet<number>):Boundary{
  const w=s.state.world,neighbours=new Map<number,Exhibit>();
  const result:Boundary={reuse:[],change:[],material:new Map()};
  const single:Residents|undefined=population instanceof Map?undefined:{species:population};
  const exposed=new Set<Residents>(),joined=new Set<Residents>();
  let at=-1;
  const stop=(problem:string)=>({...result,problem,bad:at<0?[...inside]:edgeTiles(w,at).filter(t=>inside.has(t))});
  const other=(tile:number)=>tile<0||moving?.has(s.d.exhibitAt[tile])?0:s.d.exhibitAt[tile];
  const choices=new Map<Residents,Map<number,BarrierId[]>>();
  const banks=new Set<Exhibit>();
  for(const [edge,want] of panels){
    at=edge;
    const [a,b]=edgeTiles(w,edge);
    if(inside.has(a)===inside.has(b))continue;
    const [tile,out]=inside.has(a)?[a,b]:[b,a];
    const home=population instanceof Map?population.get(tile):single;
    if(!home)continue;
    const id=other(out);
    if(!id){if(out>=0)exposed.add(home);continue;}
    if(home.gate===edge)return stop('Keep the gate on '+(home.name||'the new exhibit')+' on an outside wall.');
    joined.add(home);
    const {species}=home;
    const e=s.d.byId.exhibit(id);
    if(!e||!w.barrier[edge])return stop('Repair the fence next door before joining these exhibits.');
    const old=BARRIER_IDS[w.barrier[edge]-1],tank=home.tank??!!BARRIERS[want].tank,mixed=tank!==e.tank;
    if(mixed){
      if(!retaining(old)&&!retaining(want))return stop('Choose a retaining wall or leave a path between a tank and a land exhibit.');
      if(!e.tank)banks.add(e);
    }
    if(e.gate===edge&&e.gateManual)return stop('Move the gate on '+e.name+' to an outside wall first.');
    neighbours.set(id,e);
    let near=choices.get(home);
    if(!near)choices.set(home,near=new Map());
    let allowed=near.get(id);
    if(!allowed){
      const ids=new Set([...species,...plannedSpecies(e),...s.d.animalsIn(id).map(a=>a.species)]);
      allowed=mixed?bankWalls(s,ids):safePanels(ids,e.tank);
      near.set(id,allowed);
    }
    if(!upgrade&&old!==want)return stop('Another kind of fence stands there. Turn on Join fences to fit the panels together.');
    const condition=w.barrierCond[edge];
    // Reuse worn panels if they would still hold the animals today.
    const holds=(q:SpeciesId)=>homeSpecies(q,e.tank).force<=BARRIERS[old].strength*condition/100;
    if(allowed.includes(old)&&(condition>=95||
        species.every(holds)&&plannedSpecies(e).every(holds)&&s.d.animalsIn(id).every(a=>holds(a.species)))){
      result.material.set(edge,old);result.reuse.push(edge);continue;
    }
    const can=(key:BarrierId)=>s.unlocked(BARRIERS[key])&&!s.scenario.noBarriers?.includes(key);
    const panel=allowed.includes(want)&&can(want)?want:allowed.find(can);
    if(!panel)return stop('There is no safe shared fence available for both groups.');
    if(!upgrade)return stop('Use Join fences or put up '+BARRIERS[panel].name.toLowerCase()+' along '+e.name+'.');
    result.change.push(edge);result.material.set(edge,panel);
  }
  if(!neighbours.size)return result;
  at=-1;
  for(const home of joined)if(!exposed.has(home))return stop('Keep an outside edge open for the gate on '+(home.name||'the new exhibit')+'.');
  for(const e of neighbours.values()){
    if(banks.has(e)&&rimEdges(w,e.tiles,t=>s.d.exhibitAt[t]===e.id)
        .every(edge=>BARRIERS[result.material.get(edge)??BARRIER_IDS[w.barrier[edge]-1]]?.tank))
      return stop('Keep a dry outside fence on '+e.name+' to prevent flooding.');
    if(!e.tiles.some(t=>tileEdges(w,t%w.w,Math.floor(t/w.w)).some(edge=>{
      const [a,b]=edgeTiles(w,edge),out=a===t?b:a;
      return out>=0&&!other(out)&&!inside.has(out);
    })))return stop('Keep an outside edge open for the gate on '+e.name+'.');
  }
  return result;
}

/** Shared is a placement detail. A saved blueprint keeps its own
 * materials and will be fitted afresh in the next location. */
export function joinLabel(m:Boundary){
  return [m.reuse.length?'Keep '+m.reuse.length+' panels':'',m.change.length?'Upgrade '+m.change.length+' panels':''].filter(Boolean).join(' · ');
}
