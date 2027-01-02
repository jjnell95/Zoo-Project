import { waterAt } from './world.ts';
import { homeSpecies } from './coastal.ts';
// A list in a plan is a suggestion. Arrival orders use the same adoption
// rules for one group, a mixed exhibit or an entire walk.
import type { GroupPlans, Command, Exhibit, Sim, SpeciesDef, SpeciesId, TerrainId } from '../core/types.ts';
import { canAdoptFamily, groupSize, plannedNumber } from './adoption.ts';
import { SPECIES, TERRAIN } from '../content/index.ts';

export const MAX_GROUPS=3;
/** A breeding pair, or the smallest social group the species needs. */
export { starterGroup } from './adoption.ts';

export function compatible(one:SpeciesId,other:SpeciesId) {
  const a=SPECIES[one],b=SPECIES[other];
  return a.mixes.includes(other)&&b.mixes.includes(one)&&!a.prey.includes(other)&&!b.prey.includes(one)&&
    (a.water==='aquatic')===(b.water==='aquatic')&&
    (a.water!=='aquatic'||(a.salinity??'salt')===(b.salinity??'salt'));
}

export function isCommunity(v:unknown):v is SpeciesId[]{
  if(!Array.isArray(v)||v.length<2||v.length>MAX_GROUPS)return false;
  for(let i=0;i<v.length;i++){
    const id=v[i];
    if(typeof id!=='string'||!Object.hasOwn(SPECIES,id))return false;
    for(let k=0;k<i;k++)if(!compatible(v[k],id as SpeciesId))return false;
  }
  return true;
}

/** Reserve space for the group at maturity. Each species counts its own
 * group in full, plus half the area of each compatible group. */
export function starterArea(ids:readonly SpeciesId[],groups?:GroupPlans) {
  const sizes=ids.map(id=>{const sp=SPECIES[id];return sp.space+(plannedNumber(id,groups)-1)*sp.spaceEach;});
  return Math.ceil((sizes.reduce((a,b)=>a+b,0)+Math.max(...sizes))/2);
}

/** Average the land shares, reserving the largest contiguous pool requested
 * by any swimmer before scaling the land back to fill the remaining area. */
export function sharedTerrain(residents:readonly SpeciesDef[],area:number) {
  if(residents.length===1)return residents[0].terrain;
  const mix:SpeciesDef['terrain']={};
  let wet=0,dry=0;
  for(const sp of residents)for(const [id,n] of Object.entries(sp.terrain) as [TerrainId,number][]){
    const old=mix[id]??0;
    if(TERRAIN[id].water){
      const goal=Math.max(old,n,(sp.water==='swim'?3:1)/area);
      mix[id]=goal;wet+=goal-old;
    }else{mix[id]=old+n;dry+=n;}
  }
  for(const id of Object.keys(mix) as TerrainId[]){
    mix[id]!*=TERRAIN[id].water?Math.min(1,.85/wet):(1-Math.min(.85,wet))/dry;
  }
  return mix;
}

/** A custom pool replaces the combined water share. Keep the relative
 * proportions of the other soils and any fresh and salt water mix. */
export function exhibitSoils(residents:readonly SpeciesDef[],area:number,water?:number) {
  const base=sharedTerrain(residents,area);
  if(water==null || residents[0].water==='aquatic')return base;
  const entries=Object.entries(base) as [TerrainId,number][];
  let wet=0,dry=0;
  for(const [k,n] of entries)if(TERRAIN[k].water)wet+=n;else dry+=n;
  if(!dry)return base;
  const mix:SpeciesDef['terrain']={},pool=Math.max(0,Math.min(.9,water));
  if(!wet&&pool>0)mix.fresh=pool;
  for(const [k,n] of entries){
    const share=TERRAIN[k].water?n*pool/wet:n*(1-pool)/dry;
    if(share>0)mix[k]=share;
  }
  return mix;
}

/** Start in different parts of the enclosure. The ordinary adoption
 * preview chooses the actual open tiles for a whole social group. */
export function arrivalOrder(sim:Sim,ex:Exhibit,id:SpeciesId,family=!!ex.family&&canAdoptFamily(id),composition=ex.groups?.[id],
  incoming:readonly import('./arrival.ts').Landing[]=[]) {
  const sp=homeSpecies(id,ex.tank),herd=sim.d.animalsIn(ex.id);
  const count=herd.filter(a=>a.species===id).length;
  const company=incoming.length?[...herd,...incoming]:herd;
  const other=company.find(a=>a.species!==id&&!compatible(a.species,id));
  const w=sim.state.world.w,number=composition?groupSize(composition):plannedNumber(id),unlocked=sim.canBuy(id);
  const reason=count?'Already here':other?'Would not mix with '+SPECIES[other.species].name:
    !unlocked.ok?unlocked.reason??'Unavailable':
    (sp.water==='aquatic')!==ex.tank?'Needs a different enclosure':
    ex.tank&&herd.length&&sp.salinity&&sp.salinity!==ex.salinity?'Needs '+sp.salinity+' water':'';
  if(reason||!ex.tiles.length)return {count,number,reason:reason||'No open ground'};
  let tile=ex.tiles[0],best=-Infinity;
  const xMid=ex.tiles.reduce((n,t)=>n+t%w,0)/ex.tiles.length;
  const yMid=ex.tiles.reduce((n,t)=>n+Math.floor(t/w),0)/ex.tiles.length;
  for(const t of ex.tiles){
    const x=t%w,y=Math.floor(t/w);
    let gap=4;
    for(const a of company)gap=Math.min(gap,Math.hypot(a.x-x-.5,a.y-y-.5));
    let value=gap-Math.hypot(x-xMid,y-yMid)*.18;
    // A raised boardwalk can obscure the whole family from above.
    // Favor a visible bank beside it for freshwater swimmers. Keep the
    // normal landing by the water for a pinniped beach.
    const walk=ex.aviary;
    if(walk?.raised){
      const offset=walk.to-walk.from<w?Math.abs(y-Math.floor(walk.from/w)):Math.abs(x-walk.from%w);
      if(sp.water==='swim'&&waterAt(sim.state.world,t)==='fresh')value-=2.5;
      value-=.55*Math.max(0,2-offset);
    }
    if(value>best){best=value;tile=t;}
  }
  const cmd:Command={type:'buyAnimal',species:id,x:tile%w+.5,y:Math.floor(tile/w)+.5,sex:'f',...(composition?{composition}:{group:number>1,...(family?{family}:{})})};
  return {count,number,cmd};
}

export function plannedArrival(sim:Sim,ex:Exhibit,id:SpeciesId,family=!!ex.family&&canAdoptFamily(id),composition=ex.groups?.[id]) {
  const {count,number,cmd,reason}=arrivalOrder(sim,ex,id,family,composition);
  if(!cmd)return {count,number,reason};
  const check=sim.preview(cmd);
  return {count,number,reason:check.reason,cmd:check.ok?cmd:undefined,cost:check.cost};
}
