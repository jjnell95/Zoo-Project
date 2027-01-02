import { REGIONS, featuredRegion } from '../content/regions.ts';
import type { Biome, PropDef, PropId, Sim, SpeciesDef, TerrainId } from '../core/types.ts';
import { BLOSSOM_PROPS, CANYON_ANIMALS, PROP_IDS, PROPS, TERRAIN } from '../content/index.ts';
import { growsOn, tankPlant } from '../core/roots.ts';
import { leafOf, suits } from './suitability.ts';
import { LEAPERS } from '../core/ledge.ts';
import { BLOSSOM, BRANCH_CLIMBERS, ROCK_BASKERS } from '../core/wildlife.ts';
import { BOUGHS, CANOPY_BIRDS } from '../core/canopy.ts';

const canyon=(id:SpeciesDef['id'])=>id==='roadrunner'||CANYON_ANIMALS.some(a=>a===id);
export type Layer = 'canopy' | 'undergrowth' | 'stone';
export type PlantChoice = Partial<Record<Layer,PropId|null>>;
export const layerOf=(p:PropDef):Layer=>p.kind==='tree'?'canopy':p.kind==='rock'?'stone':'undergrowth';

/** Palettes favor plants found together. The full set that counts for
 * suitability is still available for hand planting in the designer. */
const palette: Partial<Record<Biome,PropId[]>> = {
  savanna:['acacia','baobab','sausage_tree','marula','red_oat','fountain_grass','elephant_grass','thorn_scrub','feather_grass','torch_aloe','euphorbia','sandstone_slab','boulder'],
  rainforest:['kapok','banyan','tree_fern','banana','bamboo','guava','resurrection_fern','bromeliad','giant_fern','philodendron','hollow_log','boulder'],
  temperate:['oak','birch','beech','maple','crabapple','blackberry','wild_strawberry','bracken','cinnamon_fern','berry_bush','wild_rose','hollow_log','boulder'],
  prairie:['cottonwood','oak','bluestem','juniper','mulberry','blue_grama','buffaloberry','blanket_flower','coneflower','poppy','feather_grass','sandstone_slab','boulder'],
  boreal:['spruce','larch','blue_spruce','birch','juniper','lingonberry','berry_bush','heather','dwarf_birch','blueberry','bearberry','slate','boulder','hollow_log'],
  alpine:['mountain_hemlock','larch','spruce','juniper','cushion_plant','glacier_lily','heather','gooseberry','bearberry','slate','boulder','erratic'],
  desert:['quiver_tree','date_palm','palo_verde','agave','tsamma','blue_grama','torch_aloe','yucca','ocotillo','thorn_scrub','sandstone_slab','boulder'],
  wetland:['bald_cypress','willow','water_tupelo','persimmon','arrowhead','scouring_rush','papyrus','reeds','elephant_grass','cattail','buttonbush','royal_fern','hollow_log'],
  polar:['dwarf_willow','cottongrass','crowberry','bearberry','heather','dwarf_birch','reindeer_lichen','sedge','ice_slab','erratic','boulder'],
  coast:['cypress','fan_palm','sea_oats','sea_lavender','buckthorn','glasswort','cordgrass','pampas','reeds','boulder','slate'],
  mesozoic:['cycad','monkey_puzzle','ginkgo','seed_fern','horsetail','bracken','resurrection_fern','giant_fern','ammonite','basalt_columns','sandstone_slab'],
};
const northPacific=new Set<PropId>([
  'kelp','bull_kelp','ribbon_kelp','sugar_kelp','feather_boa_kelp','sea_palm',
  'gracilaria','surfgrass','bladderwrack','oarweed','sea_lettuce','seagrass','sea_pen','dulse','anemone',
  'basalt_columns','erratic','boulder','mussel_bed','urchin_pool','sea_stars','arch_rock',
]);
/** Keep the submerged forest in the otter's own range. Selecting a
 * particular species of plant or a rock still takes priority. */
export function kelpCoast(p:PropDef,choice?:PlantChoice){
  return northPacific.has(p.id)||choice?.[layerOf(p)]===p.id;
}
const shore = new Set<PropId>(['arrowhead','golden_club','cordgrass','scouring_rush','sea_lavender','glasswort','umbrella_palm','screw_pine','sedge','papyrus','reeds','cattail','elephant_grass','soft_rush','willow','royal_fern']);
function suited(s:Sim,p:PropDef,residents:readonly SpeciesDef[]){
  return s.unlocked(p)&&p.kind!=='garden'&&(p.kind==='rock'||leafOf(p)>0)&&residents.some(q=>suits(p,q));
}

/** Automatic groves grow on land, and tanks get submerged plants.
 * For hand planting offer the substrates actually present in the drawing. */
export function plantingOptions(s:Sim,residents:readonly SpeciesDef[],soil?:readonly (TerrainId|null)[]) {
  const sp=residents[0],tank=sp.water==='aquatic',salinity=sp.salinity??'salt';
  const surfaces=soil&&(tank?[salinity]:[...new Set(soil.filter(t=>t!==null).map(t=>TERRAIN[t].water??null))]);
  return PROP_IDS.map(id=>PROPS[id]).filter(p=>suited(s,p,residents)&&
    (surfaces?surfaces.some(w=>growsOn(p,w,tank)):tank?tankPlant(p,salinity):growsOn(p,null)));
}

export function manualPlant(s:Sim,residents:readonly SpeciesDef[],p:PropDef,soil:TerrainId){
  const sp=residents[0],tank=sp.water==='aquatic';
  return suited(s,p,residents)&&growsOn(p,tank?sp.salinity??'salt':TERRAIN[soil].water??null,tank);
}

export function plantMenu(s:Sim,residents:readonly SpeciesDef[],soil?:readonly (TerrainId|null)[]) {
  const choices:Record<Layer,PropId[]>={canopy:[],undergrowth:[],stone:[]};
  for(const p of plantingOptions(s,residents,soil)){
    if(CANOPY_BIRDS.has(residents[0].id)&&p.kind==='tree'&&!BOUGHS[p.id])continue;
    choices[layerOf(p)].push(p.id);
  }
  for(const ids of Object.values(choices))ids.sort((a,b)=>PROPS[a].name.localeCompare(PROPS[b].name));
  if(residents.some(q=>LEAPERS.has(q.id)||ROCK_BASKERS.has(q.id))){
    const i=choices.stone.indexOf('sun_ledge');
    if(i>0)choices.stone.unshift(choices.stone.splice(i,1)[0]);
  }
  if(residents.some(q=>BRANCH_CLIMBERS.has(q.id))){
    const i=choices.stone.indexOf('basking_branch');
    if(i>0)choices.stone.unshift(choices.stone.splice(i,1)[0]);
  }
  return choices;
}
const valleyPlants=new Set<PropId>(BLOSSOM_PROPS);
/** Extra flowers are always available to paint by hand. Keep the automatic
 * planting of older plans true to their original region and seed. */
export function localPlants(residents:readonly SpeciesDef[],choice?:PlantChoice){
  const valley=residents.some(sp=>BLOSSOM.has(sp.id));
  return (p:PropDef)=>valley||!valleyPlants.has(p.id)||choice?.[layerOf(p)]===p.id;
}
export function chosenPlant(p:PropDef,choice?:PlantChoice){
  const preference=choice?.[layerOf(p)];
  return preference===undefined||preference===p.id;
}

/** Pick from plants which suit the most residents, before choosing the
 * size or style of a grove. A tree chosen by hand still takes priority.
 * On some sites only grasses can be shared, so keep them as an option
 * even at a spot that would ordinarily get a tree. */
export function sharedPlants(available:PropDef[],residents:SpeciesDef[],choice?:PlantChoice){
  const support=available.map(p=>residents.filter(q=>suits(p,q)).length);
  const best=Math.max(...support);
  return available.filter((p,i)=>support[i]===best||p.id===choice?.[layerOf(p)]);
}

type Tile = {key:number; i:number; j:number; soil:TerrainId};
const distance=(a:Tile,b:Tile)=>(a.i-b.i)**2+(a.j-b.j)**2;

/** Distribute a limited foliage budget among small groves, leaving clear
 * sight lines from the paths. One clump follows the pool wherever it moves.
 * No new occupied tiles are created, every tree is a normal, editable prop. */
export function groves<T extends Tile>(cells:readonly T[],available:T[],width:number,depth:number,
  residents:readonly SpeciesDef[],rand:(i:number)=>number,choice:PlantChoice) {
  const water=new Set(cells.filter(c=>TERRAIN[c.soil].water).map(c=>c.key));
  const bank=(t:T)=>water.has(t.key-width)||water.has(t.key+width)||
    (!!t.i&&water.has(t.key-1))||(t.i<width-1&&water.has(t.key+1));
  const remaining=new Set(available);
  const anchors=new Set<T>(),spots:T[]=[];
  const count=Math.min(12,Math.max(3,Math.ceil(cells.length/23)));
  for(let i=0;i<count&&remaining.size;i++){
    const u=rand(31057+i),v=rand(31664+i);
    const x=(i===0?.47+.19*u:i===1?.72:i===2?.14:i===3?.83:.1+.82*u)*width;
    const y=(i===0?.09+.16*v:i===1?.49:i===2?.35+.2*v:i===3?.74:.09+.69*v)*depth;
    let best:T|undefined,score=Infinity;
    for(const t of remaining){
      let value=(t.i+.5-x)**2+(t.j+.5-y)**2+(i===1&&water.size&&!bank(t)?width*width+depth*depth:0);
      if(t.i===0||t.j===0||t.i===width-1||t.j===depth-1)value+=1.52;
      for(const p of anchors)value+=Math.max(0,6-distance(t,p))*2.5;
      if(value<score){score=value;best=t;}
    }
    if(!best)break;
    const anchor=best;
    anchors.add(anchor);remaining.delete(anchor);spots.push(anchor);
    const size=i===1?1:1+Math.floor(2*rand(29023+i));
    const near=[...remaining].filter(t=>distance(anchor,t)<=3);
    const weight=(t:T)=>distance(t,anchor)+rand(t.key+32008)-(i===1&&bank(t)?1.7:0);
    near.sort((a,b)=>weight(a)-weight(b));
    for(const t of near.slice(0,size)){remaining.delete(t);spots.push(t);}
  }
  const primary=residents[0],home=featuredRegion(primary.id);
  const favorites=new Set(residents.flatMap(q=>{
    const region=featuredRegion(q.id);
    if(BLOSSOM.has(q.id))return [...BLOSSOM_PROPS,'bamboo','cherry','japanese_maple','ginkgo','slate','boulder','hollow_log'] as PropId[];
    if(q.id==='quokka'||q.id==='numbat')return ['rainbow_gum','eucalyptus','bottlebrush','kangaroo_paw','berry_bush','bracken','hollow_log','slate'] as PropId[];
    if(q.id==='crowned_pigeon'||q.id==='bali_myna'||q.id==='tree_kangaroo'||q.id==='proboscis_monkey'||
      q.id==='sumatran_tiger'||q.id==='harpy_eagle'||q.id==='fossa')
      return ['moreton_fig','lychee','rainbow_gum','lipstick_palm','frangipani','tree_fern','tiare','torch_ginger','croton','rex_begonia','hollow_log','boulder'] as PropId[];
    // These American species live among cacti, across the ocean
    // from the African thorns and aloes of the dune brush.
    if(canyon(q.id))return ['palo_verde','saguaro','ocotillo','yucca','opuntia','sandstone_slab'] as PropId[];
    if(region==='andes'){
      if(q.biome==='wetland')return ['sedge','glasswort','pampas','cordgrass','boulder'];
      if(q.biome==='coast')return ['dune_grass','sea_oats','glasswort','basalt_columns','boulder'];
    }
    if(region==='patagonia'){
      if(q.biome==='temperate')return ['lenga','calafate','sword_fern','blackberry','bracken','wild_strawberry'];
      if(q.biome==='alpine')return ['lenga','juniper','lupine','calafate','coiron','bear_grass'];
    }
    if(region==='redwoods')return [...REGIONS.redwoods.landscape.mix,'salmonberry','trillium','maidenhair'] as PropId[];
    if(region==='sierra')return [...REGIONS.sierra.landscape.mix,'granite_stack','lupine','glacier_lily'] as PropId[];
    return region?REGIONS[region].landscape.mix:palette[q.biome]??[];
  }));
  function choose(t:T,options:PropDef[],rocks:boolean,index:number) {
    const tree=anchors.has(t)||(!rocks&&index===0);
    const layer:Layer=rocks?'stone':tree?'canopy':'undergrowth';
    let pool=options.filter(p=>layerOf(p)===layer);
    if(!pool.length)pool=options;
    if(choice[layer]&&pool.some(p=>p.id===choice[layer]))return PROPS[choice[layer]!];
    if(index===0&&tree&&!rocks) {
      const preferred:PropId|undefined=primary.id==='giant_panda'||primary.id==='red_panda'?'bamboo':
        canyon(primary.id)?'palo_verde':primary.id==='scottish_wildcat'?'birch':
        home?REGIONS[home].canopy[1]:primary.biome==='savanna'?'acacia':primary.biome==='boreal'?'spruce':undefined;
      if(preferred&&pool.some(p=>p.id===preferred))return PROPS[preferred];
    }
    const waterside=bank(t);
    const reeds=waterside?pool.filter(p=>shore.has(p.id)):[];
    const regional=pool.filter(p=>favorites.has(p.id));
    const suitable=reeds.length?reeds:regional.length?regional:pool;
    return suitable[Math.floor(rand(37021+t.key)*suitable.length)];
  }
  return {spots:[...spots,...remaining],choose,bank};
}
