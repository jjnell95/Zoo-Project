// Places a keeper can deliberately make by painting. Build the lists
// alongside the existing navigation region and invalidate them together.
import type { Animal, SpeciesDef, SpeciesId, TerrainId, World } from '../core/types.ts';
import { TERRAIN_IDS, soilType } from '../content/index.ts';
import { groundY, clamp, flat } from '../core/grid.ts';
import type { Body } from '../core/bodies.ts';
import type { Region } from './animal-nav.ts';

export const WADERS = new Set<SpeciesId>(['painted_stork','sandhill_crane','red_crowned_crane','crowned_crane','chilean_flamingo','flamingo','scarlet_ibis','shoebill']);
export const BATHERS = new Set<SpeciesId>([
  'warthog','red_river_hog','hippo','pygmy_hippo','white_rhino','black_rhino','indian_rhino',
  'javan_rhino','sumatran_rhino','elephant','asian_elephant','gaur','buffalo','tapir','bairds_tapir','lowland_tapir',
]);
export const ford=(id:TerrainId)=>id==='fresh_ford'||id==='salt_shelf';
export const pool=(id:TerrainId)=>id==='fresh_pool'||id==='salt_pool';
export const ROLLERS:Partial<Record<SpeciesId,number>>={ javan_rhino:.77,sumatran_rhino:.98, gaur:.49,sloth_bear:.32,elk:.49,coyote:.27,american_badger:.16, red_river_hog: .69, dromedary: .42, dhole: .26, giant_panda: 1.6, elephant: 0.5, zebra: 0.6, white_rhino: 0.5, woolly_rhino: 0.5, warthog: 0.7, bison: 0.5, camel: 0.3, brown_bear: 0.7, black_bear: 0.8, polar_bear: 0.8, red_panda: 0.5, lion: 0.6, tiger: 0.6, leopard: 0.5, black_panther: 0.5, snow_leopard: 0.6, cheetah: 0.5, jaguar: 0.4, smilodon: 0.5, gray_wolf: 0.5, hyena: 0.4, thylacine: 0.3, capybara: 0.3, hippo: 0.25, chimpanzee: 0.4, mammoth: 0.3, wildebeest: 0.25 };
export class GroundSites {
  shallow:number[]=[];
  open:number[]=[];
  ordinary:number[]=[];
  deep:number[]=[];
  graze:number[]=[];
  bath:number[]=[];
  dust:number[]=[];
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
    else if(id==='sand'||id==='wind_sand'||id==='dunes'||id==='clay'||id==='redearth')this.dust.push(t);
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

/** Leave space for a neighbour to stretch its legs. Count a bath
 * already claimed by an approaching animal as occupied. */
export function dustRoom(w:World,t:number,a:Animal,peers:readonly Animal[]){
  const x=t%w.w,y=Math.floor(t/w.w);
  let room=footingRoom(w,t);
  if(!flat(w,x,y))room-=5;
  for(const other of peers)if(a!==other){
    let distance=Math.hypot(other.x-x-.5,other.y-y-.5);
    if(other.plan==='dust')distance=Math.min(distance,Math.hypot(other.tx-x-.5,other.ty-y-.5));
    room-=Math.max(0,1.75-distance)*6;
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
