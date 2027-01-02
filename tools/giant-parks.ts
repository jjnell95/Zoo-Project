// Rebuild with node tools/run.mjs tools/giant-parks.ts [slug]
// Each stop, crossing and tour uses the ordinary in-game building commands.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { LivingGiant, MythAnimal, ThunderAnimal } from '../src/content/ids.ts';
import { isGate, newDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import type { GalleryStyle } from '../src/core/gallery.ts';
import { hash2 } from '../src/core/rng.ts';
import type { Ink, TrailMarks } from '../src/core/trails.ts';
import type { BuildingId, EdgingId, Exhibit, PathId, PropId, TerrainId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { birdStatus, walkLines } from '../src/sim/aviary.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { customGame } from '../src/sim/designer.ts';
import { galleryLines } from '../src/sim/gallery.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { firstGarden, gardenPaths, pathGarden, type PathGarden } from '../src/sim/path-gardens.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { waterAt } from '../src/sim/world.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

type Resident=LivingGiant|MythAnimal|ThunderAnimal;
type Point=[number,number];
type Shape=(x:number,y:number)=>boolean;
type Park={
  slug:string;
  map:Pick<ZooDesign,'name'|'seed'|'size'|'climate'|'region'|'month'|'colors'|'path'|'border'|'brief'>;
  center:Point;
  plots:[Resident,number,number,PathId,EdgingId,GalleryStyle][];
  water:Shape[];
  island:Shape;
  lanes:Shape[];
  trails:[string,Ink,TrailMarks,Resident[]][];
  talks:Resident[];
  plaza:[PropId,number,number,number,number][];
  attractions:[BuildingId,number,number][];
  stops:Point[];
  ground:(x:number,y:number,bank:boolean,fold:number)=>TerrainId;
  mix:(x:number,y:number)=>PathGarden['style'];
  grove:(x:number,y:number,bank:boolean)=>PropId[];
  view:[number,number,number];
};

const road=(...points:Point[])=>band(points,2.12);
const isles:Park={
  slug:'mythic-isles',
  map:{name:'Mythic Isles',seed:'Celestial tides',size:72,climate:'temperate',region:'blossom',month:5,
    colors:'royal',path:'limestone',border:'lanterns',
    brief:'Cross the castle lagoon to Ember Peak. Watch the dragon breathe fire, count the hydra’s heads and dive beneath the kraken.'},
  center:[34,32],
  plots:[
    ['unicorn',8,48,'paw_stones','lanterns','pearl'],
    ['phoenix',6,31,'sunburst','stone','brass'],
    ['griffin',5,11,'flagstones','stone','brass'],
    ['dragon',26,7,'flagstones','lanterns','brass'],
    ['nine_tailed_fox',51,11,'hardwood','lacquer','pearl'],
    ['hydra',50,26,'boardwalk','rope','lagoon'],
    ['kraken',46,44,'seaglass','lanterns','aurora'],
    ['hippocampus',26,48,'seaglass','stone','pearl'],
  ],
  water:[
    loose(34.4,33,13.77,1.28,2,.121),
    band([[22,0],[23.8,11],[22.8,19],[26,23.2],[27,28],[27,41],[24.8,45.2],[16,45.4],[8,43.5],[0,48]],3),
    band([[48,0],[47.6,18],[50,23.6],[46.4,30],[44.8,38.5],[49,41.6],[57,41.7],[72,38.1]],3.62),
    band([[38,41],[42,44.7],[44.6,49],[44.3,58],[48,66],[58,72]],2.96),
    band([[26.3,28.3],[18.9,26.8],[10.9,28.6],[0,24]],2.76),
  ],
  island:loose(34.7,32.9,6.01,1.09,9,.108),
  lanes:[
    // The archipelago has a continuous outer circuit and four causeways.
    road([36.5,68],[36,63.7],[28,63],[22,60.5],[18,58]),
    road([35.6,64],[40,63],[48,62.6],[54.4,58.8]),
    road([24.1,54.5],[27.2,54.5]),road([42,54.4],[47.2,54.7]),
    road([13.7,49.7],[12,46.7],[13,41.5]),
    road([13.8,32.6],[11.3,28.2],[13.9,22.6]),
    road([20,16.2],[23,15.6],[27.3,16.3]),road([44.8,15],[48,16.3],[52.7,15.4]),
    road([58.7,20.3],[57,23],[58,27.2]),
    // A returning boardwalk looks straight back through the glass of Serpent Marsh.
    road([51.3,32.4],[48.1,33.2],[47.8,38.3],[52.6,41.4],[58.2,40.7],[61.4,39]),
    road([54,38.6],[55.4,41.3],[55,45.3]),
    road([19,37.4],[23.4,35],[29.8,33.2],[31.3,33]),
    road([38,33],[42,34.6],[48.3,33.1]),
    road([34.4,36.7],[34,40],[36.4,44.5],[35.3,49.5]),
    road([35.5,20.7],[35,24.8],[33.7,29.2]),
    road([18.6,22],[21.5,24.2],[26,23.4],[29.1,20.6]),
    road([44.1,20.2],[45.4,23.4],[49,24.6],[53.4,21]),
    road([19,43.2],[22,40.6],[26,43],[29,49.6]),
    road([41.2,48.5],[43,44.4],[48.6,43],[50.8,46]),
    band([[33.9,29.2],[37.9,30],[38.4,34.9],[35,36.8],[31.6,35.2],[30.8,32],[31.8,30],[34,29.2]],1.84),
  ],
  trails:[
    ['Crown of Fire','ochre','paw',['unicorn','phoenix','griffin','dragon']],
    ['Monsters of the Deep','lagoon','fin',['hippocampus','kraken','hydra']],
    ['Moon Gate','plum','leaf',['nine_tailed_fox','dragon','griffin']],
  ],
  talks:['dragon','unicorn','hydra','kraken'],
  plaza:[
    ['starfall_keep',34,32,1.15,-.604],['starfall_keep',33,31,.85,-.38],['starfall_keep',35,33,.85,-.96],
    ['moon_crystals',36,32,1.09,.7],['moon_crystals',32,33,.89,1.7],
    ['cloud_pine',36,31,1.08,.6],['jacaranda',32,31,1.02,.28],['amethyst',33,33,.96,1.1],
    ['stone_lantern',33,34,1.03,.51],['stone_lantern',35,34,1.03,.51],
  ],
  attractions:[
    ['flower_arch',22,60],['mist_arch',48,40],['flower_arch',48,22],['mist_arch',28,33],
    ['tea_garden',19,45],['rock_falls',24,20],['rock_falls',48,25],['firefly_glade',41,45],
    ['trail_lodge',26,61],['wildlife_studio',53,62],['noodle_house',54,23],['panda_buns',26,46],
  ],
  stops:[[33,64],[13,45],[21,31],[26,23],[48,20],[46,39],[56,43],[42,60]],
  ground:(x,y,bank,fold)=>bank?fold>.33?'mossy_stone':'fern_bank':
    y<25&&x<45?fold>.2?'granite':'ginkgo_leaves':
    x>48&&y<35?fold<.36?'maple_drift':'mossy_stone':
    fold>.83?'alpine_meadow':fold>-.4?'blue_flower_field':'petal_lawn',
  mix:(x,y)=>y<26?x>48?'sakura':'gold':x<26?'sakura':y<=44?'moon':'brook',
  grove:(x,y,edge)=>edge?['forest_grass','fringe_tree','red_spider_lily','moon_crystals','sedge','amethyst','moss_phlox']:
    y<27&&x<46?['flame_tree','obsidian','cloud_pine','bristlecone','granite_boulder','dragon_tree','basalt_columns']:
    x>48&&y<45?['japanese_maple','royal_fern','weeping_cherry','water_tupelo','hollow_log','moon_crystals']:
    ['jacaranda','weeping_cherry','moon_crystals','fringe_tree','baby_blue_eyes','magnolia','amethyst','cloud_pine'],
  view:[34,33,18],
};

const basin:Park={
  slug:'thunder-basin',
  map:{name:'Thunder Basin',seed:'Beneath the red cliffs',size:72,climate:'temperate',region:'redwoods',month:8,
    colors:'autumn',path:'fossil_walk',border:'timber',
    brief:'Follow the fossil trail through a river canyon. Step into the treetops of Titan Grove and watch for a tail sweep in Shieldwood.'},
  center:[35,34],
  plots:[
    ['sauropelta',13,48,'hardwood','timber','brass'],
    ['ouranosaurus',6,29,'boardwalk','rope','lagoon'],
    ['dreadnoughtus',9,8,'fossil_walk','timber','brass'],
    ['carcharodontosaurus',42,7,'flagstones','stone','brass'],
    ['regaliceratops',49,28,'terracotta','timber','pearl'],
    ['gigantoraptor',42,48,'fossil_walk','stone','brass'],
  ],
  water:[
    band([[36,0],[34.7,7.8],[38,16.8],[36,22.7],[29,26.8],[26.3,33.5],[28.6,40.3],[37,44.8],[37.7,50],[31.9,58.2],[24,66],[21,72]],4.1),
    loose(37,45.5,6,1.35,11,.205),
    band([[0,46],[10.2,44.6],[21.5,45.4],[28.7,40.4]],2.51),
    band([[36.7,22.1],[42.1,25],[51,24],[58.3,25.4],[68.2,22],[72,22]],2.66),
  ],
  island:loose(35.5,34.8,5.1,1.128,97,.085),
  lanes:[
    // A ridge over the river, a meandering lower bank and the excavation court.
    road([36.4,67],[36.6,62.5],[39.4,58],[43.3,56]),
    road([36.4,63.4],[28,62.4],[22,59.5]),road([27.1,55],[33.5,55.6],[39,52.7],[43.2,53.7]),
    road([20,49.4],[17.7,44.5],[14.6,40]),
    road([11.5,31.4],[8.2,28],[10,24],[14.6,22.5]),
    road([21,30.7],[25,27.4],[25.4,22.8]),
    road([30,15],[35.7,17.3],[39.3,15.1],[43.3,15.3]),
    road([56.7,20.6],[57,24.4],[61,29.8]),
    road([49.7,20.6],[46,24.1],[49.8,29.3],[51,32.3]),
    road([57,40.2],[58.4,43.2],[57,46.5],[52,49.5]),
    road([22.6,35],[27.8,34.4],[31.2,35]),
    road([39.8,35],[45.2,32.4],[50.7,34.8]),
    road([30.3,21],[33.8,24],[35,30.5]),
    road([44.4,19.8],[41.3,25.8],[35.3,30.5]),
    road([26.3,49.8],[31,43],[35.8,38.4],[43.7,42.1],[46,49.1]),
    band([[35,30.5],[39.2,31.4],[40,35.2],[38.6,38.1],[35.2,38.5],[31,37.1],[30.9,33.4],[32.8,30.6],[35,30.5]],2.05),
  ],
  trails:[
    ['From Armor to Giants','fern','leaf',['sauropelta','ouranosaurus','dreadnoughtus']],
    ['Claws and Crowns','ochre','paw',['gigantoraptor','regaliceratops','carcharodontosaurus']],
    ['Across the Canyon','rose','stops',['ouranosaurus','regaliceratops']],
  ],
  talks:['dreadnoughtus','carcharodontosaurus','gigantoraptor','regaliceratops'],
  plaza:[
    ['titan_fossil',35,34,1.15,-.22],['sandstone_slab',33,35,1.14,.5],['ammonite',36,35,1.03,.06],
    ['cycad',33,33,1.12,.12],['ginkgo',36,32,1.14,.36],['dawn_redwood',37,33,1.14,.68],
    ['seed_fern',37,35,1.11,.59],['horsetail',34,35,1.09,.38],
  ],
  attractions:[
    ['fossil_arch',35,62],['fossil_arch',31,33],['fossil_gallery',40,32],['fossil_store',34,61],
    ['fossil_pit',30,39],['paleo_lab',41,26],['rock_falls',34,20],['rock_falls',28,42],
    ['trail_lodge',23,25],['steppe_kitchen',52,45],['pizza_stand',49,26],['popcorn_cart',26,45],
  ],
  stops:[[36,61],[16,44],[23,28],[31,21],[49,24],[55,44],[38,41],[43,51]],
  ground:(x,y,bank,fold)=>bank?fold<.24?'silt':'fern_bank':
    x>38&&y<47?fold>.47?'redearth':fold<-.41?'limestone':'clay':
    y>43?fold>.27?'laterite':fold>-.68?'steppe':'redearth':
    fold>.41?'ginkgo_leaves':fold<-.24?'redwood_duff':'fern_bank',
  mix:(x,y)=>x>44&&y<45?'gold':'fossil',
  grove:(x,y,edge)=>edge?['giant_fern','horsetail','sedge','bald_cypress','basalt_columns','ammonite','seed_fern']:
    x>39||y>46?['monkey_puzzle','ginkgo','sandstone_slab','lycopod','cycad','spire','ammonite','boulder']:
    ['dawn_redwood','giant_fern','ginkgo','tree_fern','seed_fern','cycad','monkey_puzzle','wollemi'],
  view:[19,18,12],
};

const river:Park={
  slug:'giant-river',
  map:{name:'Giant River',seed:'After the rains',size:64,climate:'tropical',region:'rainforest',month:6,
    colors:'jungle',path:'hardwood',border:'rope',
    brief:'Trace a river from the forest elephants’ clearing to the ocean. Walk beneath a basking shark and watch a giant oarfish rise from the deep.'},
  center:[31,30],
  plots:[
    ['basking_shark',7,43,'seaglass','timber','pearl'],
    ['giant_forest_hog',5,26,'endgrain','rope','brass'],
    ['forest_elephant',8,6,'hardwood','timber','brass'],
    ['wild_water_buffalo',37,7,'boardwalk','rope','lagoon'],
    ['wels_catfish',44,25,'boardwalk','rope','lagoon'],
    ['giant_oarfish',38,43,'seaglass','lanterns','aurora'],
  ],
  water:[
    band([[36,0],[31,8],[32.6,17.7],[26,23],[24,30],[25,36],[34.6,40],[31.4,49],[32,55],[25,63]],4.56),
    band([[26.5,22.8],[37.3,23.6],[41,28],[39,37],[34.6,40.2]],3.69),
    band([[0,22],[9,24.2],[18,22.6],[26,23]],2.22),
    band([[64,44.8],[51,40],[39.7,38.8],[30,40]],2.61),
    loose(23.5,34.5,5.5,1.16,3,.163),loose(31.5,46,5.05,1.08,3,.1),
  ],
  island:loose(31.6,30.6,5.13,1.11,6,.106),
  lanes:[
    road([32.6,62],[32.2,58.4],[28.2,55.7],[26,52.5]),
    road([31.4,58.4],[26,60],[18.9,59.4],[16,56.7]),
    road([31.6,58.4],[39.5,58.6],[44.3,55.4]),
    road([16,44.4],[10.8,40.1],[11.5,36.4]),
    road([12,27.5],[16,24],[16.8,19.4]),
    road([26.5,14],[30.3,15],[34.7,12.4],[38,13.6]),
    road([49.2,19],[47.5,23.6],[50.8,26.7]),
    road([51.1,35.6],[50,38.8],[51.5,44.6]),
    road([21.8,19.6],[25.9,23.5],[32.3,26.7],[40,20]),
    road([18.4,32.4],[22.7,30.8],[27.8,31.1]),
    road([35.3,31],[39.2,33.2],[45.5,31.2]),
    road([21.3,44.6],[24.2,40],[31.6,34],[39.8,38.7],[42.2,44.6]),
    road([25.8,48.5],[30.4,48.2],[34.5,50],[39.2,49]),
    band([[32.3,26.7],[35.4,28.3],[35.6,31.4],[33.6,34],[30.7,34.3],[27.7,32.2],[27.8,28.7],[29,27.1],[32.3,26.7]],1.96),
  ],
  trails:[
    ['River Giants','fern','paw',['giant_forest_hog','forest_elephant','wild_water_buffalo']],
    ['Blue Depths','lagoon','fin',['basking_shark','giant_oarfish','wels_catfish']],
    ['Willow Bend','indigo','leaf',['wels_catfish','wild_water_buffalo','forest_elephant']],
  ],
  talks:['forest_elephant','giant_oarfish','wild_water_buffalo','basking_shark'],
  plaza:[
    ['elephant_fountain',31,30,1.15,.2],['torch_ginger',30,31,.98,.77],['jade_vine',33,30,1.08,1.14],
    ['orchid_tree',30,29,1.13,.47],['screw_pine',33,29,1.15,.25],['paradise',32,31,1.11,.52],
    ['birds_nest_fern',29,30,1.02,.31],['granite_boulder',32,29,.98,.92],
  ],
  attractions:[
    ['mist_arch',24,40],['mist_arch',40,31],['rock_falls',34,17],['rock_falls',24,24],
    ['tree_house',40,23],['rainforest_cafe',34,37],['trail_lodge',14,23],['tide_lab',33,47],
    ['coral_nursery',50,40],['orchard_cart',21,33],['smoothie',45,21],['fish_chips',33,52],
  ],
  stops:[[32,57],[15,40],[20,23],[32,16],[44,23],[42,39],[30,47]],
  ground:(x,y,bank,fold)=>bank?fold>.27?'fern_bank':'flood_meadow':
    y>42?fold>.36?'oyster_sand':'coastal_turf':
    fold>.24?'jungle':fold>-.43?'rain_litter':'laterite',
  mix:(x,y)=>y>39?'lagoon':'orchid',
  grove:(x,y,edge)=>edge?['royal_fern','papyrus','bald_cypress','iris','screw_pine','giant_fern','boulder','red_ginger']:
    y>42?['coconut','fan_palm','bromeliad','torch_ginger','mango','orchid_tree','paradise','coconut']:
    ['kapok','fan_palm','jade_vine','banana','strangler_fig','monstera','red_ginger','tree_fern','coral_tree','hollow_log'],
  view:[18,14,13],
};

async function build(p:Park){
  const d:ZooDesign={...newDesign(),...p.map,hills:26,terrain:'plain',water:0,trees:17,clearing:4,manualPaths:true};
  const n=d.size,c=n/2,[cx,cy]=p.center;
  const draft=createSim(customGame(d,true));
  const plots=p.plots.map(([id,x,y,surface,edging,style])=>{
    const plan=naturePlan(draft,id);
    Object.assign(plan,{walk:'ring',wide:false,surface,edging});
    const {print}=habitatPrint(draft,plan)!;
    return {id,x,y,print,style};
  });
  const foundation=new Set<number>();
  for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
    const t=x+y*n,u=x+.5,v=y+.5;
    if(!validGround(n,t)||isGate(n,t))continue;
    const water=!p.island(u,v)&&p.water.some(f=>f(u,v));
    const paved=p.lanes.some(f=>f(u,v))||y>=n-8&&Math.abs(x-c)<=(y===n-8?3:1);
    if(paved)d.marks[t]=water?'bridge':'path';
    else if(water)d.marks[t]='fresh';
    else if(y<6&&hash2(x,y,153)>.72)d.marks[t]=p===basin?'mesa':'summit';
    else if(p.island(u,v)||x>=4&&x<n-4&&y>=6&&y<n-3)d.marks[t]='land';
  }
  for(const {id,x,y,print} of plots)for(let i=0;i<print.w*print.h;i++){
    const t=x+i%print.w+n*(y+Math.floor(i/print.w));
    assert(!foundation.has(t),'Overlap at '+id);
    // Where the paths reach into rounded corners or a tank's filter row,
    // carry the walk over spare tiles right up to the viewing ring.
    const col=i%print.w,row=Math.floor(i/print.w);
    if(!print.path[i]&&!print.soil[i]&&(d.marks[t]==='path'||d.marks[t]==='bridge')&&
       !print.stands.some(q=>q.y===row&&q.x<=col&&col<=q.x+Number(q.def==='filtration_plant'))){
      print.path[i]=d.path;
      print.edging![i]=d.border;
    }
    d.marks[t]=print.path[i]?'path':'land';
    foundation.add(t);
  }
  const s=createSim(customGame(d,true)),st=s.state,w=st.world;
  const site=parkSite({sim:s,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
  const {run,near,hire,at,free}=site;
  if(process.env.PREVIEW_MAP)console.log(Array.from({length:n},(_,y)=>String(y).padStart(2,'0')+' '+Array.from({length:n},(_,x)=>{
    const t=at(x,y);
    return w.path[t]?connected(s,t)?'#':'?':foundation.has(t)?'.':waterAt(w,t)?'~':' ';
  }).join('')).join('\n'));
  const missing=Array.from(w.path,(_,t)=>t).filter(t=>w.path[t]&&!connected(s,t));
  assert(!missing.length,'Check paths '+missing.map(t=>[t%n,Math.floor(t/n)].join(',')).slice(0,7).join(' '));
  const homes=new Map<Resident,Exhibit>();
  for(const {id,x,y,print,style} of plots){
    run({type:'stamp',x,y,rot:0,print});
    const e=st.exhibits.at(-1)!;
    homes.set(id,e);
    if(e.tank){
      const axis=id==='basking_shark'?'along':'across';
      const line=galleryLines(s,e,style).filter(q=>q.axis===axis&&q.doors.every(d=>d.linked)&&!q.obstacle)
        .sort((a,b)=>a.lost-b.lost||a.move-b.move||b.span.length-a.span.length)[0];
      assert(line,'Gallery at '+e.name);
      run({type:'gallery',exhibit:e.id,gallery:line.gallery,clear:true});
      run({type:'viewPlan',exhibit:e.id,plan:{pace:'regular',inside:true}});
    }else{
      const clear=walkLines(s,e,true).filter(a=>!a.block&&a.linked===2);
      // Leave the near meadow open so long necks stand against the distant timber.
      const crossing=id==='dreadnoughtus'?clear.find(a=>a.r.to-a.r.from<n&&Math.floor(a.r.from/n)<=y+5)??clear[0]:clear[0];
      assert(crossing,'Canopy crossing at '+e.name);
      run({type:'aviary',exhibit:e.id,route:{...crossing.r,raised:true,closed:false,style}});
    }
    const views=viewSpots(s,e.id).filter(t=>connected(s,t));
    assert(views.length,e.name);
    const t=views[views.length>>1];
    hire(e.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[e.id]);
    const arrival=plannedArrival(s,e,id);
    assert(arrival.cmd,id+' '+arrival.reason);
    const cmd=arrival.cmd;
    if(id==='dreadnoughtus'&&cmd.type==='buyAnimal'){cmd.x=x+9.5;cmd.y=y+9.5;}
    run(cmd);
    const herd=s.d.animalsIn(e.id);
    run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:herd.length,extra:'ask'}}]});
    console.log(id,herd.length,suitability(s,herd[0]).score);
  }

  const bridges=Array.from(w.path,(_,i)=>i).filter(i=>w.path[i]&&waterAt(w,i));
  if(p===isles)run({type:'path',tiles:bridges,path:'boardwalk',borderOnly:true,edging:'lacquer'});
  for(const [i,[name,color,markers,animals]] of p.trails.entries()){
    const stops=animals.map(k=>homes.get(k)!.id);
    run({type:'trail',plan:{name,color,markers,offer:i===2?'regular':'featured',stops}});
  }
  run({type:'growth',target:260});

  // Reserve the central landmark first. Services and shops should land
  // beside the road without taking over the island.
  for(const [def,u,v,scale,rot] of p.plaza){
    assert(free(u,v)&&!waterAt(w,at(u,v)),def+' at '+u+','+v);
    run({type:'prop',garden:true,items:[{def,x:u+.5,y:v+.5,scale,rot,form:def==='starfall_keep'?0:undefined}]});
  }
  for(const [i,id] of p.talks.entries())site.talk(homes.get(id)!,160+160*i);
  near('welcome_arch',c-1,n-6);
  near('info_booth',c-3,n-7);
  near('gift_shop',c+3,n-6);
  near('ranger_club',c+5,n-7);
  for(const [def,x,y] of p.attractions)near(def,x,y,13);
  near('keeper_station',c-10,22);
  near('keeper_station',c+11,22);
  near('keeper_station',c-11,n-24);
  near('vet_hospital',c-8,n-11,13,2);
  near('lemonade',c-13,n-25);
  near('snack_kiosk',c-10,n-13,12,2);
  near('ice_cream_cart',c+8,n-29);
  near('soda_fountain',c+18,n-20,12,2);
  near('picnic_pavilion',c+8,n-9,12,2);
  for(const [x,y] of p.stops){
    for(const def of ['restroom','refill_station','picnic_table','bin','bench'] as const)near(def,x,y,13);
    const post=near('lamp',x,y);
    hire('groundskeeper',[post.x,post.y]);
  }
  for(const [u,v] of [[c,n-8],[c-3,21]]) {
    const lamp=near('lamp',u,v);
    hire('vet',[lamp.x,lamp.y]);
  }

  const ground:number[]=[],paints:TerrainId[]=[];
  const bank=(t:number)=>[-n,n,-1,1].some(k=>waterAt(w,t+k));
  const outside=(t:number)=>!foundation.has(t)&&!s.d.exhibitAt[t]&&w.owned[t]===1;
  for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
    const t=at(x,y);
    if(!outside(t)||w.path[t]||waterAt(w,t)||s.d.buildingAt[t])continue;
    const fold=Math.sin(.378*x+.18*y)+.76*Math.sin(.47*y-.09*x)+hash2(x,y,854)*.39;
    const soil:TerrainId=p.island(x+.5,y+.5)?p===basin?'limestone':p===river?'fern_bank':'raked_gravel':
      p.ground(x,y,bank(t),fold);
    ground.push(t);paints.push(soil);
  }
  run({type:'terrain',tiles:ground,terrain:'meadow',soils:paints});

  const paths=gardenPaths(s);
  for(const style of new Set(paths.map(t=>p.mix(t%n,Math.floor(t/n))))){
    const stretch=paths.filter(t=>p.mix(t%n,Math.floor(t/n))===style);
    for(const density of ['lush','natural','light'] as const){
      const area=stretch.filter(t=>{
        const x=t%n,y=Math.floor(t/n);
        return (Math.hypot(x-cx,y-cy)<14?'lush':y>=n-12?'light':'natural')===density;
      });
      const plan=pathGarden(s,area,{...firstGarden,style,density});
      if(plan.cmd.items.length)run(plan.cmd);
    }
  }

  const items:{def:PropId;x:number;y:number;scale:number}[]=[];
  for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
    const t=at(x,y);
    if(!free(x,y)||!outside(t)||p.island(x+.5,y+.5))continue;
    const roll=(k:number)=>hash2(x,y,st.seed+k);
    const shore=!!waterAt(w,t),edge=bank(t);
    if([t-1,t+1,t-n,t+n].some(i=>w.path[i]||s.d.buildingAt[i]))continue;
    if(roll(55)>(shore?.27:edge?.77:y>n-14?.38:.55))continue;
    const pool:PropId[]=shore?['lotus','floating_heart','water_lily','water_clover']:p.grove(x,y,edge);
    const def=pool[Math.floor(roll(17)*pool.length)];
    items.push({def,x:x+.5,y:y+.5,scale:.85+.3*roll(87)});
  }
  if(items.length)run({type:'prop',garden:true,items});
  for(const e of st.exhibits){
    if(e.aviary)assert.equal(birdStatus(s,e),'');
    for(const a of s.d.animalsIn(e.id))assert(suitability(s,a).score>=90,a.species);
  }
  const [x,y,span]=p.view;
  setOpeningRules(s,{...d,openingView:{x,y,span,rot:0}});
  const code=await openStore().pack(saveSim(playOpening(s)));
  writeFileSync('src/content/'+p.slug+'.zoo.txt',code+'\n');
  console.log(st.zooName,st.animals.length,st.props.length,st.staff.length,paths.length,code.length);
}

for(const park of [isles,basin,river])if(!process.argv[2]||process.argv[2]===park.slug)await build(park);
