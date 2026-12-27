// Places a keeper can deliberately make by painting. Build the lists
// alongside the existing navigation region and invalidate them together.
import type { Animal, SpeciesDef, SpeciesId, TerrainId, World } from '../core/types.ts';
import { TERRAIN_IDS, soilType } from '../content/index.ts';
import { groundY, clamp } from '../core/grid.ts';
import type { Body } from '../core/bodies.ts';
import type { Region } from './animal-nav.ts';

export const WADERS = new Set<SpeciesId>(['painted_stork','sandhill_crane','crowned_crane','flamingo','scarlet_ibis','shoebill']);
export const BATHERS = new Set<SpeciesId>([
  'warthog','red_river_hog','hippo','pygmy_hippo','white_rhino','black_rhino','indian_rhino',
  'javan_rhino','sumatran_rhino','elephant','asian_elephant','gaur','buffalo','tapir','bairds_tapir',
]);
export const ford=(id:TerrainId)=>id==='fresh_ford'||id==='salt_shelf';
export const pool=(id:TerrainId)=>id==='fresh_pool'||id==='salt_pool';
export class GroundSites {
  shallow:number[]=[];
  open:number[]=[];
  ordinary:number[]=[];
  deep:number[]=[];
  graze:number[]=[];
  bath:number[]=[];
  trails:number[]=[];
  add(t:number,id:TerrainId,wet:boolean) {
    if(wet) {
      if(ford(id))this.shallow.push(t);
      else {
        this.open.push(t);
        (pool(id)?this.deep:this.ordinary).push(t);
      }
    } else if(id==='pasture'||id==='tall_grass')this.graze.push(t);
    else if(id==='wallow')this.bath.push(t);
    else if(id==='game_trail')this.trails.push(t);
  }
}

export function swimmingPlaces(r:Region,id:SpeciesId) {
  const {shallow,open,deep,ordinary}=r.sites;
  if(WADERS.has(id))return shallow.length?shallow:ordinary.length?ordinary:r.wet;
  return deep.length?deep:open.length?open:r.wet;
}
export const grazingPlaces=(r:Region,sp:SpeciesDef)=>
  sp.diet==='grazer' && r.sites.graze.length ? r.sites.graze : r.grass;

/** Prefer the middle of a mud patch or a deep pocket to its rim.
 * An isolated hand-painted square remains a legal destination. */
export function footingRoom(w:World,t:number) {
  const id=w.terrain[t], x=t%w.w;
  let room=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    if(x+i<0||x+i>=w.w||!i&&!j||w.terrain[t+i+j*w.w]!==id)continue;
    room+=i&&j?.51:1;
  }
  return room;
}

const surface=TERRAIN_IDS.map(soilType);
const climbers=new Set<SpeciesId>(['ibex','bighorn','mountain_goat','snow_leopard']);
/** Look part of a stride ahead. Brake before a downhill ledge and
 * shorten steps under load on the uphill. Use the horizontal component
 * of pace, since motion along a grade covers more ground. */
export function terrainPace(w:World, a:Animal, body:Body, dx:number, dy:number) {
  const r=clamp(body.fore*.72,.18,.62);
  const front=groundY(w,a.x+dx*r,a.y+dy*r);
  const back=groundY(w,a.x-dx*r,a.y-dy*r);
  const grade=(front-back)/(2*r);
  const hill=grade===0?1:1/(1+Math.min(1.18,Math.abs(grade))*
    (climbers.has(a.species)?.28:grade>0?.87:.622));
  const t=Math.floor(a.y)*w.w+Math.floor(a.x),id=w.terrain[t],paint=TERRAIN_IDS[id];
  if(paint==='game_trail')return hill*1.105;
  if(paint==='tall_grass')return hill*.936;
  if(paint==='wallow')return hill*(BATHERS.has(a.species)?.73:.61);
  if(ford(paint))return hill*(WADERS.has(a.species)?.91:.714);
  const soil=surface[id];
  if(soil==='mud')return hill*(BATHERS.has(a.species)||WADERS.has(a.species)?.955:.84);
  if(soil==='fresh'||soil==='salt') {
    // Animals with a long, low body move best once they are buoyant.
    if(a.species==='river_otter'||a.species==='beaver'||a.species==='crocodile'||a.species==='alligator')return hill*1.11;
    if(WADERS.has(a.species))return hill*.736;
    if(a.species==='moose'||a.species==='elephant'||a.species==='asian_elephant'||a.species==='hippo')return hill*.74;
  }
  return hill;
}
