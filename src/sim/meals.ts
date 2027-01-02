import { cowOf } from '../core/browse.ts';
import type { Animal, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/species.ts';
import { rationFor, type Ration } from '../content/rations.ts';

type Resident = Pick<Animal,'species'>;
export interface Tray {
  what:Ration;
  x:number;
  y:number;
  scale:number;
}

/** A separate tray per kind of food, on the same tile the zookeeper
 * visits. The footprint stays inside that tile even beside a fence. */
export function trays(herd:readonly Resident[], w:number, tile:number):Tray[] {
  const x=tile%w+.5,y=Math.floor(tile/w)+.5;
  const kinds=new Map<Ration,number>();
  for(const {species:id} of herd){
    const food=rationFor(id);
    const scale=Math.min(1.2,.56+.61*Math.sqrt(SPECIES[id].size));
    kinds.set(food,Math.max(kinds.get(food)??0,scale));
  }
  const n=kinds.size;
  const radius=n<2?0:.46/(1+Math.sin(Math.PI/n));
  const cap=n<2?1.2:(.46-radius)/.283;
  return [...kinds.keys()].sort().map((what,i)=>{
    const a=i*2*Math.PI/n+.375;
    return {what,x:x+radius*Math.cos(a),y:y+radius*Math.sin(a),scale:Math.min(cap,kinds.get(what)!)};
  });
}

export function dish(s:Sim,a:Animal,tile:number):Tray {
  const list=trays(s.d.animalsIn(a.exhibit),s.state.world.w,tile);
  const food=rationFor(a.species);
  return list.find(t=>t.what===food)??trays([a],s.state.world.w,tile)[0];
}

/** Horizontal reach in the animal's feeding pose, relative to its
 * standing profile. Measured at the bill, muzzle or trunk tip. A
 * penguin leans its whole body forward. A moose leaves its rack behind. */
const REACH:Partial<Record<SpeciesId,number>>={
  giraffe:1.119,elephant:.93,asian_elephant:.971,moose:.61,bison:.71,
  tapir:.63,white_rhino:.97,hippo:.943,wildebeest:.81,musk_ox:.82,yak:.82,
  gaur:.83,buffalo:.78,alpaca:1.25,dromedary:1.13,eland:.919,bighorn:.91,
  brown_bear:.71,black_bear:.76,sloth_bear:.81,spectacled_bear:.84,sun_bear:.82,
  polar_bear:.84,maned_wolf:.76,painted_dog:.81,dhole:.77,wolverine:.8,
  lion:.916,tiger:.894,amur_tiger:.837,sumatran_tiger:.91,hyena:.866,fishing_cat:.924,
  cheetah:.966,black_panther:.926,leopard:.926,jaguar:.927,snow_leopard:.909,
  humboldt_penguin:2.32,penguin:2.42,emperor_penguin:2.84,blue_footed_booby:1.09,pelican:1.35,brown_pelican:1.35,australian_pelican:1.35,trumpeter_swan:1.51,black_swan:1.51,black_necked_swan:1.51,
  nene:1.36,bar_headed_goose:1.36,canada_goose:1.36,wood_duck:1.18,mandarin_duck:1.18,mallard:1.18,pintail:1.23,shoveler:1.18,ruddy_duck:1.13,hooded_merganser:1.18,
  red_crowned_crane:1.47, golden_pheasant:1.06,
  sandhill_crane:1.4,crowned_crane:1.33,painted_stork:1.17,chilean_flamingo:1.12,flamingo:1.1,
  red_panda:.916,hamadryas_baboon:.87,red_ruffed:.986,mandrill:1.014,japanese_macaque:.997,
  hornbill:.67,toucan:.69,kingfisher:.71,hyacinth:.65,macaw:.74,bald_eagle:.8,
  mammoth:.69,brachiosaurus:1.47,styracosaurus:.84,triceratops:.85,centrosaurus:.85,
  smilodon:.79,tyrannosaurus:.84,woolly_rhino:.88,ceratosaurus:.88,
};
export function seatDistance(a:Pick<Animal,'species'|'sex'>,fore:number){
  const reach=REACH[a.species];
  return reach?Math.max(.16,fore*reach*(a.sex==='f'?cowOf(a.species):1)):
    Math.max(.2,fore*.92+.08);
}
