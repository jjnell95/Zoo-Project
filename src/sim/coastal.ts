// Pinnipeds can live behind aquarium glass or on a beach with a tidal pool.
// The fence is authoritative after construction, including in old saves.
// Keep one animal ID, pedigree, cost and research path across both homes.
import type { Exhibit, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/species.ts';
import { waterAt } from './world.ts';
import { HARD, ROCK, DEN, standable } from './animal-nav.ts';
import { DIRS, tileEdges } from '../core/grid.ts';

export const PINNIPEDS:readonly SpeciesId[]=['walrus','south_american_sea_lion','sea_lion','fur_seal','harbor_seal','ribbon_seal','leopard_seal','elephant_seal'];
export const pinniped=(id:SpeciesId)=>PINNIPEDS.includes(id);
const profiles=new Map<SpeciesId,SpeciesDef>();

/** Dry ground counts as resting space here, never as tank substrate. */
export function homeSpecies(id:SpeciesId,tank:boolean):SpeciesDef{
  const sp=SPECIES[id];
  if(tank||!pinniped(id))return sp;
  let profile=profiles.get(id);
  if(!profile){
    const arctic=sp.biome==='polar';
    profile={...sp,water:'swim',salinity:'salt',shelter:[],relief:0,
      terrain:arctic?{salt:.58,snow:.23,sand:.13,scree:.06}:{salt:.61,sand:.25,reef:.14},
      foliage:arctic?.028:.065,rocks:arctic?.48:.68,
      designNote:id==='walrus'?sp.designNote:arctic?'Leave a broad, open snow or gravel bank beside a cold saltwater pool. The animals haul out to rest.':
        'Paint a saltwater pool and leave an open beach at its edge so the animals can haul out to rest.'};
    profiles.set(id,profile);
  }
  return profile;
}
export function designSpecies(p:{species:SpeciesId;shore?:boolean;neighbors?:SpeciesId[]}){
  return [p.species,...p.neighbors??[]].map(id=>homeSpecies(id,!p.shore));
}

/** Only an unobstructed bank of the same enclosure counts. Never reach
 * across an interior fence to another pool, even at a diagonal corner. */
export function beachAccess(s:Sim,e:Exhibit){
  const w=s.state.world;
  let salt=0,dry=0;
  const banks:number[]=[];
  for(const t of e.tiles){
    if(!standable(s,t,HARD|ROCK|DEN))continue;
    const wet=waterAt(w,t);
    if(wet==='salt')salt++;
    if(wet)continue;
    dry++;
    const x=t%w.w,y=Math.floor(t/w.w);
    if(tileEdges(w,x,y).some((edge,i)=>{
      if(w.barrier[edge])return false;
      const [dx,dy]=DIRS[i],u=t+dx+dy*w.w;
      return x+dx>=0&&x+dx<w.w&&s.d.exhibitAt[u]===e.id&&waterAt(w,u)==='salt'&&standable(s,u,HARD|ROCK|DEN);
    }))banks.push(t);
  }
  return {dry,salt,banks};
}

export function beachIssue({dry,salt,banks}:ReturnType<typeof beachAccess>){
  if(!salt)return 'These animals live in water. Paint a saltwater pool beside a dry beach or use an aquarium tank.';
  if(!dry)return 'Leave dry ground beside the salt water for resting.';
  if(!banks.length)return 'Clear a stretch of bank at the saltwater edge so the animals can haul out.';
  return '';
}
