import { REEF_FISH, WATERFOWL_IDS } from '../content/ids.ts';
import type { BuildingDef, SpeciesDef, SpeciesId } from './types.ts';

// Species that settle on the bottom or take cover in cracks. A passing
// dolphin can be small enough for an arch without sleeping in one.
const COVER = new Set<SpeciesId>([
  ...REEF_FISH,
  'clownfish','seahorse','moorish_idol','triggerfish','eurypterus','royal_gramma','mandarinfish',
  'pajama_cardinal','cleaner_wrasse','cardinal_tetra','blue_ram','axolotl','frogfish','nautilus',
  'blue_tang','blue_ring','yellow_tang','discus','lionfish','leafy_seadragon','copperband',
  'bannerfish','archerfish','garibaldi','piranha','regal_angelfish','parrotfish','cuttlefish',
  'sea_turtle','hawksbill','epaulette','bluespot','ribbon_eel','motoro','octopus','wrasse',
  'spiny_lobster','bowmouth','cowfish','porcupinefish','moray','atlantic_horseshoe_crab','spider_crab','wobbegong','zebra_shark',
]);

export function fitsOpening(sp:SpeciesDef,b:BuildingDef){
  return b.opening===undefined||sp.size<=b.opening;
}

const ROOKERY = new Set<SpeciesId>([...WATERFOWL_IDS,'chilean_flamingo','flamingo','pelican','brown_pelican','blue_footed_booby','australian_pelican','crowned_crane',
  'shoebill','scarlet_ibis','puffin','red_crowned_crane','golden_pheasant','sandhill_crane','trumpeter_swan','painted_stork']);

/** A low reed nest is also open cover for waterbirds. It provides no
 * heat, and its low walls do not suit tree-nesting animals. */
export function creditsShelter(sp:SpeciesDef,b:BuildingDef,kinds:readonly string[]){
  if(!b.shelter||!fitsOpening(sp,b))return false;
  if(b.id==='beaver_lodge')return sp.id==='beaver'&&kinds.includes('den');
  if(b.id==='otter_holt')return sp.id==='river_otter'&&kinds.includes('heated');
  if(b.id==='reed_rookery')return ROOKERY.has(sp.id)&&(kinds.includes('open')||kinds.includes('nest'));
  return kinds.includes(b.shelter);
}

/** Include optional shelters for animals without a care requirement.
 * Keep the choice of a dry shore distinct from that of a deep tank. */
export function shelterFor(sp:SpeciesDef,b:BuildingDef){
  if(!b.shelter||!fitsOpening(sp,b))return false;
  if(b.shelter==='reef')return sp.water==='aquatic'&&COVER.has(sp.id)&&
    (sp.salinity!=='fresh'||b.id!=='kelp_tunnel'&&b.id!=='reef_shelf');
  if(sp.water==='aquatic')return false;
  if(sp.shelter.length)return creditsShelter(sp,b,sp.shelter);
  if(b.shelter==='den')return sp.water==='swim'&&b.id==='basalt_cave';
  return b.shelter==='open'&&(b.opening!==undefined||sp.size<.9)||b.shelter==='great'&&sp.size>=.9;
}
