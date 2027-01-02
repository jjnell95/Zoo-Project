import { CLAM_TICKS } from './clams.ts';
import { CRAB_TICKS, SHRIMP_TICKS, preyFor } from './bottom-hunt.ts';
import { SHELL_TICKS } from './otter.ts';
import type { Animal, PropId, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

// These are optional visits to living plants and reef communities.
// Only the aquarium staff can provide the animals' full daily ration.
const foods={
  clams:['clam_bed'],
  shellfish:['mussel_bed','urchin_pool'],
  insects:['water_wisteria','tiger_lotus','vallisneria','amazon_sword','java_fern','fanwort','red_rotala','sunken_root','hairgrass'],
  grass:['manatee_grass','seagrass','turtle_grass','shoal_grass','surfgrass'],
  algae:['gracilaria','sea_lettuce','sea_grapes','feather_caulerpa','dulse','sea_palm','bladderwrack'],
  sponge:['sponge','blue_sponge','barrel_sponge','glass_sponge','vase_sponge'],
  rubble:['coral_knoll','table_coral','plate_coral','scroll_coral','pillar_coral','brain_coral','coral_bridge','staghorn_coral'],
  crab:['button_polyps','star_polyps','sea_stars','tree_worms','tube_worms','organ_pipe','shoal_grass','turtle_grass','sea_lettuce','mussel_bed','urchin_pool'],
  shrimp:['water_wisteria','hairgrass','willow_moss','java_fern','vallisneria','amazon_sword','fanwort','hornwort','red_rotala'],
  cracks:['tree_worms','tube_worms','staghorn_coral','star_polyps','button_polyps','organ_pipe','elkhorn_coral'],
} satisfies Record<string,PropId[]>;
type Food=keyof typeof foods;
interface Visit {
  action:string;
  activity:string;
  foods:readonly Food[];
  // The descent to the mouth differs from the body's pitch on animals
  // with a bent snout. Forward reach is measured in nose-to-centre lengths.
  angle:number;
  pitch?:number;
  forward?:number;
  ticks:number;
  bites:number;
}
const nip:Visit={action:'Nibble algae',activity:'Nipping at the algae',foods:['algae'],angle:.538,ticks:71,bites:5};
const graze:Visit={action:'Graze seagrass',activity:'Grazing in the seagrass',foods:['grass'],angle:.389,ticks:125,bites:4};
const sponge:Visit={action:'Visit sponges',activity:'Taking small bites of sponge',foods:['sponge'],angle:.47,ticks:98,bites:4};
const probe:Visit={action:'Search the reef',activity:'Picking through coral crevices',foods:['cracks','rubble'],angle:.657,ticks:78,bites:5};
export const foragers:Partial<Record<SpeciesId,Visit>>={
  koi:{...probe,action:'Search the plants',activity:'Nosing through the plants',foods:['insects','shrimp'],angle:.43,bites:4},
  cowfish:{...probe,action:'Search the reef floor',activity:'Searching between coral heads',angle:.53},
  porcupinefish:{...probe,action:'Hunt shellfish',activity:'Hunting shellfish in the reef',foods:['shellfish','cracks'],bites:3},
  bowmouth:{...probe,action:'Sweep the sand',activity:'Searching for crabs in the sand',foods:['crab','shellfish'],angle:.26,bites:2},
  emperor_angelfish:sponge,powder_blue_tang:nip,foxface:nip,sixline_wrasse:probe,
  hawksbill:sponge,regal_angelfish:sponge,moorish_idol:sponge,
  manatee:{...graze,pitch:.15,forward:.843},dugong:{...graze,pitch:.105,forward:.855},sea_turtle:{...graze,foods:['grass','algae']},
  yellow_tang:nip,blue_tang:nip,
  parrotfish:{...nip,action:'Scrape the reef',activity:'Scraping algae off the reef',foods:['rubble'],bites:4},
  mandarinfish:probe,copperband:probe,wrasse:{...probe,pitch:.52},
};
const insects:Visit={action:'Shoot a water jet',activity:'Hunting insects above the water',foods:['insects'],angle:.589,ticks:62,bites:1};
const clams:Visit={action:'Dig for clams',activity:'Searching the sand for clams',foods:['clams'],angle:1.34,ticks:CLAM_TICKS,bites:1};
const shells:Visit={action:'Crack shellfish',activity:'Cracking a shell on a stone',foods:['shellfish'],angle:.704,ticks:SHELL_TICKS,bites:4};
const bottom:Record<'shrimp'|'crab',Visit>={
  shrimp:{action:'Catch a shrimp',activity:'Stalking a shrimp',foods:['shrimp'],angle:0,ticks:SHRIMP_TICKS,bites:1},
  crab:{action:'Hunt a crab',activity:'Trapping a crab',foods:['crab'],angle:0,ticks:CRAB_TICKS,bites:1},
};
export function dietFor(a:Pick<Animal,'species'>){
  const prey=preyFor(a.species);
  return prey?bottom[prey]:a.species==='walrus'?clams:a.species==='archerfish'?insects:a.species==='sea_otter'?shells:foragers[a.species];
}
export function foragesOn(visit:Visit,id:PropId){
  return visit.foods.some(k=>(foods[k] as readonly PropId[]).includes(id));
}

export function reefGreens(id:PropId){
  const among=(ids:readonly PropId[])=>ids.includes(id);
  if(among(foods.grass))return 'blade';
  if(among(foods.algae))return id==='gracilaria'||id==='dulse'?'red':'algae';
}

export function reefMotion(a:Animal,tick:number){
  const v=foragers[a.species];
  if(!v||a.plan!=='forage'||a.act!=='enrich')return;
  const u=clamp(1-(a.actUntil-tick)/v.ticks,0,1);
  const t=clamp(Math.min(u,1-u)*7,0,1),engage=t*t*(3-2*t);
  const bite=2*Math.PI*v.bites*u;
  const reach=(.5+.5*Math.cos(bite))**2;
  const jaw=engage*(.5+.5*Math.cos(bite+.93));
  const dip=(.64+.36*reach)*engage;
  return {engage,reach,jaw,angle:v.angle*dip,pitch:(v.pitch??v.angle)*dip,cycle:v.bites*u};
}
// The fish sights along its upturned mouth, spits from just below
// the surface and races to the place where the insect will land.
// Both flight and interception run on simulation time, even in a replay.
export const sightLine=.807;
export function hunt(a:Animal,tick:number){
  if(a.species!=='archerfish'||a.plan!=='forage'||a.act!=='enrich')return;
  const t=insects.ticks+tick-a.actUntil;
  const ramp=(at:number,n:number)=>{
    const u=clamp((t-at)/n,0,1);
    return u*u*(3-2*u);
  };
  const lift=ramp(0,13)-ramp(28,5);
  const lunge=ramp(29,8),back=ramp(39,19);
  return {t,lunge,angle:insects.angle*lift+.194*(lunge-back)-.274*Math.sin(Math.PI*back),
    insect:.39*(1-ramp(27,5)**1.74)+.017,catching:lunge-back};
}
export type Hunt=NonNullable<ReturnType<typeof hunt>>;
export type ReefMotion=NonNullable<ReturnType<typeof reefMotion>>;

export const stationTicks=112;
/** The wrasse works its way from the gills to the base of the tail
 * and back. A client holds out its fins and tilts a little nose up. */
export function stationMotion(a:Animal,tick:number){
  if(!a.station||a.plan!=='clean'||a.act!=='groom')return;
  const u=clamp(1-(a.actUntil-tick)/stationTicks,0,1);
  const t=Math.min(1,7*Math.min(u,1-u)),offer=t*t*(3-2*t);
  const along=.39*Math.cos(u*Math.PI*2);
  const stroke=Math.sin(u*Math.PI*20);
  return {offer,along,stroke,working:a.species==='cleaner_wrasse',side:a.station.side};
}
export type StationMotion=NonNullable<ReturnType<typeof stationMotion>>;
