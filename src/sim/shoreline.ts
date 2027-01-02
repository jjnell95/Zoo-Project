// The player can draw a pond after making the landscape. Trace the final
// waterline so streams join lakes, bridges retain their foundations and
// both kinds of water can share a map.
import type { PropId, TerrainId } from '../core/types.ts';
import { growsOn } from '../core/roots.ts';
import { hash2 } from '../core/rng.ts';
import { REGIONS, regionAt, type RegionId } from '../content/regions.ts';
import { PROPS } from '../content/props.ts';
import { validGround, type ZooDesign } from '../content/zoo-design.ts';
import { noise, terrainIndex, waterAt, type FreshLand, type FreshPlant } from './world.ts';

interface Flora {
  shallows:PropId[];
  pool:PropId[];
  meadow:PropId[];
  trees:PropId[];
}

const rivers:Record<ZooDesign['climate'],Flora>={
  temperate:{
    shallows:['soft_rush','cattail','reeds','pickerelweed'],pool:['water_lily','spatterdock'],
    meadow:['sedge','royal_fern','marsh_marigold','sedge','buttonbush','royal_fern','iris'],
    trees:['willow','water_tupelo','bald_cypress','willow','cottonwood'],
  },
  continental:{
    shallows:['sedge','soft_rush','sedge'],pool:['spatterdock','sedge'],
    meadow:['cottongrass','dwarf_willow','sedge','lupine','royal_fern'],
    trees:['larch','spruce','birch'],
  },
  arid:{
    shallows:['reeds','papyrus'],pool:['water_lily'],
    meadow:['bluestem','elephant_grass','sedge','agave'],trees:['date_palm','fan_palm','cottonwood'],
  },
  tropical:{
    shallows:['papyrus','water_clover','pickerelweed','reeds'],pool:['lotus','victoria_lily','water_lily'],
    meadow:['giant_fern','elephant_ear','philodendron','cinnamon_fern','bromeliad'],
    trees:['banyan','royal_palm','tree_fern','kapok'],
  },
  coastal:{
    shallows:['reeds','soft_rush','pickerelweed'],pool:['water_lily','water_clover'],
    meadow:['sedge','iris','saw_palmetto','royal_fern'],trees:['bald_cypress','willow','water_tupelo'],
  },
};
const districts:Record<RegionId,Flora>={
  blossom:{
    shallows:['pickerelweed','soft_rush','arrowhead'],pool:['floating_heart','lotus','water_lily'],
    trees:['weeping_cherry','fringe_tree','willow'],meadow:['forest_grass','hosta','toad_lily','red_spider_lily'],
  },
  andes:{
    ...rivers.temperate,trees:['lenga','monkey_puzzle','juniper'],meadow:['sword_fern','copihue','inca_lily','sedge'],
  },
  patagonia:{
    ...rivers.temperate,trees:['lenga','hazel','beech'],meadow:['coiron','calafate','lupine','pampas'],
  },
  floodplain:{
    shallows:['soft_rush','cattail','arrowhead','golden_club'],pool:['frogbit','spatterdock','water_hawthorn'],
    trees:['willow','water_tupelo','bald_cypress'],meadow:['sedge','iris','marsh_marigold','royal_fern'],
  },
  headland:{
    ...rivers.coastal,trees:['juniper','stone_pine','willow'],meadow:['sedge','dune_grass','sea_oats','sea_lavender'],
  },
  redwoods:{
    ...rivers.temperate,trees:['vine_maple','coast_redwood','redwood'],
    meadow:['salmonberry','sword_fern','wood_sorrel','trillium','monkeyflower'],
  },
  sierra:{
    ...rivers.continental,trees:['whitebark_pine','incense_cedar','sequoia'],
    meadow:['monkeyflower','granite_boulder','lupine','penstemon','bear_grass'],
  },
  taiga:{
    ...rivers.continental,shallows:['sedge','buckbean','soft_rush','buckbean'],
    trees:['larch','balsam_fir','birch'],meadow:['cottongrass','bilberry','dwarf_willow','twinflower','sedge'],
  },
  rainforest:{
    ...rivers.tropical,trees:['strangler_fig','tree_fern','banyan'],
    meadow:['elephant_ear','birds_nest_fern','jewel_orchid','red_ginger','bromeliad'],
  },
  deciduous:{
    ...rivers.temperate,trees:['willow','hornbeam','birch'],
    meadow:['iris','maidenhair','bluebell','sedge','foxglove'],
  },
  desert:{
    ...rivers.arid,trees:['date_palm','camel_thorn','fan_palm'],
    meadow:['dune_grass','sedge','torch_aloe','dune_grass'],
  },
};
const coast:Flora={
  shallows:['mussel_bed','surfgrass','irish_moss'],pool:['surfgrass','sea_palm'],
  meadow:['sea_oats','sea_oats','sedge','pampas'],trees:['stone_pine','juniper'],
};
const headland:Flora={
  shallows:['cordgrass','mussel_bed','irish_moss','surfgrass'],pool:['surfgrass','sea_palm','sea_lettuce'],
  meadow:['sea_oats','dune_grass','glasswort','sea_lavender','cordgrass'],trees:['stone_pine','juniper'],
};
const warmCoast:Flora={...coast,meadow:['sea_oats','saw_palmetto','hibiscus'],trees:['mangrove','coconut','fan_palm']};

function bankSoil(climate:ZooDesign['climate'],salt:boolean,edge:boolean,f:number):TerrainId {
  if(salt)return edge ? (f<.34?'tidal_rock':f<.67?'sand':'shell_bed') : f<.55?'dunes':'sand';
  if(climate==='arid')return edge ? (f<.5?'silt':'sand') : f<.55?'savanna':'redearth';
  if(climate==='continental')return edge ? (f<.44?'moraine':'marsh') : f<.48?'tundra':'taiga';
  if(edge)return f<.37?'silt':f<.68?'marsh':'hummocks';
  if(climate==='tropical')return f<.44?'jungle':'moss';
  return f<.36?'moss':f<.74?'meadow':'fescue';
}

// Search outwards to the nearest tile on the opposite side. Stay local
// so a change to one inlet leaves other parts of the map untouched.
const offsets:{x:number;y:number;dist:number}[]=[];
for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
  const dist=Math.hypot(x,y);
  if(dist && dist<=3.2)offsets.push({x,y,dist});
}
offsets.sort((a,b)=>a.dist-b.dist);

export function plantBanks(land:FreshLand,d:ZooDesign,seed:number) {
  const {world:w}=land,n=w.w,wooded=d.banks==='wooded',cx=Math.floor(n/2);
  const ocean=d.climate==='coastal'||d.climate==='tropical'?warmCoast:coast;
  const replaced=new Uint8Array(n*n), plants:FreshPlant[]=[];
  for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
    const i=y*n+x,mark=d.marks[i];
    // A drawn beach, clearing, hill or wood always wins. The clearing
    // at the entrance also stays empty unless water was drawn by hand.
    if(!validGround(n,i)||w.path[i]||mark&&mark!=='fresh'&&mark!=='salt')continue;
    const water=waterAt(w,i);
    if(!water&&Math.hypot(x-cx,(n-y-3.5)*.894)<=d.clearing)continue;
    let distance=0,salt=water==='salt',path=false;
    for(const q of offsets){
      if(q.dist>1.5&&(distance||water&&q.dist>2.3))break;
      const a=x+q.x,b=y+q.y;
      if(a<0||b<0||a>=n||b>=n)continue;
      const j=a+b*n,other=waterAt(w,j);
      if(q.dist<1.5&&w.path[j])path=true;
      if(!distance&&!!other!==!!water){
        distance=q.dist;
        if(other)salt=other==='salt';
      }
    }
    if(!distance)continue;
    const district=regionAt(d,i),edge=distance<1.5;
    const flora=salt?district==='headland'?headland:ocean:district?districts[district]:rivers[d.climate];
    const random=(k:number)=>hash2(x,y,seed+630+k);
    const patch=noise(x/4.6,y/4.6,seed+817), tuft=noise(x/2.15,y/2.15,seed+851);
    const pocket=.72*patch+.28*tuft;
    const color=noise(x/3.7,y/3.7,seed+899);
    // Vary species independently of density. Otherwise the two criteria
    // select the same tree throughout the denser parts of every grove.
    const pick=(bed:PropId[])=>{
      const cluster=noise(x/3.5,y/3.5,seed+483);
      const choice=.5+(cluster-.5)*1.13+(random(6)-.5)*.67;
      return bed[Math.min(bed.length-1,Math.max(0,Math.floor(choice*bed.length)))];
    };
    // A broken outer margin, instead of drawing three even stripes.
    if(!edge&&distance>1.65+2.2*color)continue;
    replaced[i]=1;
    if(!water){
      const local=district&&REGIONS[district];
      const soil=district==='headland'&&salt?(color<.55?'oyster_sand':edge?'basalt_shore':'coastal_turf'):
        district==='floodplain'&&!salt?(color<.49||edge?'peat_bank':'flood_meadow'):
        local&&!salt&&!edge?local.landscape.banks[color<.5?0:1]:
        bankSoil(local?.climate??d.climate,salt,edge,color);
      w.terrain[i]=terrainIndex(soil);
    }
    let def:PropId;
    if(water){
      // Keep long runs of open water and quiet, leafy backwaters.
      if(path||random(3)>(edge?.52:.21)||pocket<.43)continue;
      def=pick(edge&&tuft>.37?flora.shallows:flora.pool);
    }else if(!path&&wooded&&pocket>.49&&random(3)<(edge?.19:.49)){
      def=pick(flora.trees);
    }else if(edge&&random(14)<(color<.37?.36:.086)){
      def=random(2)<.29?'driftwood':'boulder';
    }else{
      if(random(5)>(edge?.39:.14)+(pocket-.42)*1.62)continue;
      def=pick(flora.meadow);
    }
    const p=PROPS[def];
    if(!growsOn(p,water)||path&&p.height>.8)continue;
    if(p.size===2)plants.push({def,tile:i});
    else {
      const start=Math.floor(random(4)*4);
      const count=p.kind==='rock'||random(9)>.53?1:pocket>.68?3:2;
      for(let q=0;q<count;q++)plants.push({def,tile:i,quarter:(start+q)%4});
    }
  }
  land.plants=land.plants.filter(p=>!replaced[p.tile]).concat(plants);
}
