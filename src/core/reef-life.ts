import type { Animal, PropId, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

// These are optional visits to living plants and reef communities.
// Only the aquarium staff can provide the animals' full daily ration.
const foods={
  grass:['manatee_grass','seagrass','turtle_grass','shoal_grass','surfgrass'],
  algae:['gracilaria','sea_lettuce','sea_grapes','feather_caulerpa','dulse','sea_palm','bladderwrack'],
  sponge:['sponge','blue_sponge','barrel_sponge','glass_sponge','vase_sponge'],
  rubble:['coral_knoll','table_coral','plate_coral','scroll_coral','pillar_coral','brain_coral','coral_bridge','staghorn_coral'],
  cracks:['tree_worms','tube_worms','staghorn_coral','star_polyps','button_polyps','organ_pipe','elkhorn_coral'],
} satisfies Record<string,PropId[]>;
type Food=keyof typeof foods;
interface Visit {
  action:string;
  activity:string;
  foods:readonly Food[];
  angle:number;
  ticks:number;
  bites:number;
}
const nip:Visit={action:'Nibble algae',activity:'Nipping at the algae',foods:['algae'],angle:.538,ticks:71,bites:5};
const graze:Visit={action:'Graze seagrass',activity:'Grazing in the seagrass',foods:['grass'],angle:.389,ticks:125,bites:4};
const sponge:Visit={action:'Visit sponges',activity:'Taking small bites of sponge',foods:['sponge'],angle:.47,ticks:98,bites:4};
const probe:Visit={action:'Search the reef',activity:'Picking through coral crevices',foods:['cracks','rubble'],angle:.657,ticks:78,bites:5};
export const foragers:Partial<Record<SpeciesId,Visit>>={
  hawksbill:sponge,regal_angelfish:sponge,moorish_idol:sponge,
  manatee:graze,dugong:graze,sea_turtle:{...graze,foods:['grass','algae']},
  yellow_tang:nip,blue_tang:nip,
  parrotfish:{...nip,action:'Scrape the reef',activity:'Scraping algae off the reef',foods:['rubble'],bites:4},
  mandarinfish:probe,copperband:probe,wrasse:probe,
};
export function foragesOn(visit:Visit,id:PropId){
  return visit.foods.some(k=>(foods[k] as readonly PropId[]).includes(id));
}

export function reefMotion(a:Animal,tick:number){
  const v=foragers[a.species];
  if(!v||a.plan!=='forage'||a.act!=='enrich')return;
  const u=clamp(1-(a.actUntil-tick)/v.ticks,0,1);
  const t=clamp(Math.min(u,1-u)*7,0,1),engage=t*t*(3-2*t);
  const bite=2*Math.PI*v.bites*u;
  const reach=(.5+.5*Math.cos(bite))**2;
  const jaw=engage*(.5+.5*Math.cos(bite+.93));
  return {engage,reach,jaw,angle:v.angle*(.64+.36*reach)*engage};
}
export type ReefMotion=NonNullable<ReturnType<typeof reefMotion>>;
