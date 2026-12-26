// The grassland herds, their smaller neighbors, and a big cat of the snowy Amur forests.
// As for the original collection, lifespans and breeding use the game's compressed seasons.
import type { SpeciesDef } from '../core/types.ts';
import type { GrasslandId } from './ids.ts';

export const GRASSLAND_LIFE:Record<GrasslandId,SpeciesDef>={
  eland:{
    id:'eland',name:'Common eland',plural:'Common elands',latin:'Tragelaphus oryx',group:'land',
    biome:'savanna',range:'Wooded grassland in eastern and southern Africa',status:'LC',diet:'grazer',
    fact:'The knees of a big bull click as he walks. Other bulls can tell how large he is by the pitch of the clicks.',
    designNote:'Leave a wide stretch of grass between clumps of shade trees. Give even a heavy bull a high fence.',
    cost:510,release:15,popularity:63,babyAppeal:1.85,lifespan:18,maturity:2.5,gestation:5,litter:[1,1],breed:.14,
    size:.73,space:28,spaceEach:8,groupMin:3,groupMax:12,terrain:{savanna:.7,redearth:.25,fresh:.05},foliage:.14,rocks:.2,relief:0,
    shelter:['open','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:4.1,force:36,jump:2.6,climbs:false,danger:1,
    prey:[],mixes:['zebra','giraffe','gazelle','ostrich','wildebeest','kudu','impala','waterbuck','guineafowl','wild_ass'],foodCost:21,speed:.64
  },
  waterbuck:{
    id:'waterbuck',name:'Waterbuck',plural:'Waterbuck',latin:'Kobus ellipsiprymnus',group:'land',
    biome:'savanna',range:'Rivers and lakesides in sub-Saharan Africa',status:'LC',diet:'grazer',
    fact:'Oily secretions help keep the shaggy coat dry. Look for a white ring on the rump of a common waterbuck.',
    designNote:'Give this herd a freshwater pool with grassy banks, a few shrubs and room to swim.',
    cost:490,release:16,popularity:62,babyAppeal:1.92,lifespan:15,maturity:2,gestation:4,litter:[1,1],breed:.155,
    size:.52,space:24,spaceEach:7,groupMin:3,groupMax:10,terrain:{savanna:.55,redearth:.18,fresh:.18,mud:.09},foliage:.19,rocks:.3,relief:0,
    shelter:['open','heated'],coldHardy:false,heatHardy:true,water:'swim',flight:4.9,force:24,jump:2.2,climbs:false,danger:0,
    prey:[],mixes:['zebra','giraffe','wildebeest','gazelle','impala','crowned_crane','eland','guineafowl'],foodCost:16,speed:.62
  },
  wild_ass:{
    id:'wild_ass',name:'African wild ass',plural:'African wild asses',latin:'Equus africanus',group:'land',
    biome:'desert',range:'Rocky desert in the Horn of Africa',status:'CR',diet:'grazer',
    fact:'Somali wild asses have stripes on their legs like a zebra. Each set of stripes is different.',
    designNote:'Offer a small drinking pool and patches of grass on dry sandy ground. Keep some shelter from the sun.',
    cost:1240,release:69,popularity:74,babyAppeal:2.13,lifespan:23,maturity:2.5,gestation:6,litter:[1,1],breed:.105,research:'grasslands',
    size:.49,space:25,spaceEach:8,groupMin:2,groupMax:8,terrain:{sand:.43,savanna:.32,redearth:.2,fresh:.05},foliage:.09,rocks:.64,relief:1,
    shelter:['open','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:4.4,force:26,jump:1.9,climbs:false,danger:0,
    prey:[],mixes:['gemsbok','scimitar_oryx','dromedary','eland','guineafowl'],foodCost:14,speed:.74
  },
  guineafowl:{
    id:'guineafowl',name:'Helmeted guineafowl',plural:'Helmeted guineafowl',latin:'Numida meleagris',group:'land',
    biome:'savanna',range:'Grasslands and open woodland in Africa',status:'LC',diet:'omnivore',
    fact:'The bony helmet on top of a guineafowl’s head is called a casque. Its chicks are called keets.',
    designNote:'Start with a flock of four. Leave open grass for foraging and low bushes for shelter.',
    cost:135,release:6,popularity:45,babyAppeal:1.9,lifespan:10,maturity:1,gestation:1,litter:[2,5],breed:.19,
    size:.16,space:12,spaceEach:2,groupMin:4,groupMax:18,terrain:{savanna:.62,redearth:.23,sand:.1,fresh:.05},foliage:.19,rocks:.17,relief:0,
    shelter:['nest','heated','open'],coldHardy:false,heatHardy:true,water:'drink',flight:3.9,force:6,jump:1.6,climbs:false,danger:0,
    prey:[],mixes:['zebra','gazelle','giraffe','ostrich','gemsbok','impala','wildebeest','eland','waterbuck','wild_ass','sulcata'],foodCost:5,speed:.51
  },
  honey_badger:{
    id:'honey_badger',name:'Honey badger',plural:'Honey badgers',latin:'Mellivora capensis',group:'land',
    biome:'savanna',range:'Africa, southwest Asia and the Indian subcontinent',status:'LC',diet:'omnivore',
    fact:'A honey badger uses its long front claws to dig for food. Its loose skin lets it twist around inside a predator’s grip.',
    designNote:'Give this strong climber a secure wall, a burrow and loose earth with patches of tall grass.',
    cost:910,release:23,popularity:78,babyAppeal:2.15,lifespan:16,maturity:1.5,gestation:3,litter:[1,2],breed:.12,research:'grasslands',
    size:.25,space:21,spaceEach:10,groupMin:1,groupMax:2,terrain:{redearth:.42,savanna:.38,sand:.15,fresh:.05},foliage:.19,rocks:.54,relief:1,
    shelter:['den','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:1.55,force:33,jump:1.5,climbs:true,danger:1,
    prey:['guineafowl','meerkat','leopard_gecko','king_cobra','prairie_dog','fennec'],mixes:[],foodCost:14,speed:.44
  },
  sulcata:{
    id:'sulcata',name:'African spurred tortoise',plural:'African spurred tortoises',latin:'Centrochelys sulcata',group:'land',
    biome:'desert',range:'The dry Sahel south of the Sahara',status:'EN',diet:'grazer',
    fact:'This tortoise digs deep burrows to escape the midday heat. The pointed scales on the backs of its thighs give it its name.',
    designNote:'Mix warm sand with grass and provide a burrow and a heated shelter. Keep the rocks low.',
    cost:660,release:39,popularity:67,babyAppeal:2.2,lifespan:38,maturity:5,gestation:5,litter:[2,4],breed:.09,research:'reptile_house',
    size:.22,space:14,spaceEach:5,groupMin:1,groupMax:6,terrain:{sand:.55,redearth:.21,savanna:.24},foliage:.08,rocks:.57,relief:0,
    shelter:['heated','den'],coldHardy:false,heatHardy:true,water:'none',flight:1.6,force:16,jump:.35,climbs:false,danger:0,
    prey:[],mixes:['guineafowl','radiated_tortoise'],foodCost:7,speed:.2
  },
  aardwolf:{
    id:'aardwolf',name:'Aardwolf',plural:'Aardwolves',latin:'Proteles cristata',group:'land',
    biome:'savanna',range:'Dry grasslands in eastern and southern Africa',status:'LC',diet:'insectivore',
    fact:'An aardwolf is a small relative of the hyena. It can lick up hundreds of thousands of termites in one night.',
    designNote:'Provide a den, a burrow and plenty of open grass with a few shrubs to hide behind.',
    cost:725,release:24,popularity:71,babyAppeal:2.15,lifespan:13,maturity:1.5,gestation:3,litter:[1,3],breed:.13,research:'grasslands',
    size:.24,space:20,spaceEach:9,groupMin:1,groupMax:2,terrain:{savanna:.5,redearth:.3,sand:.15,fresh:.05},foliage:.15,rocks:.35,relief:0,
    shelter:['den','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:5,force:13,jump:1.65,climbs:false,danger:0,
    prey:[],mixes:['gemsbok','gazelle','ostrich','kudu'],foodCost:12,speed:.46
  },
  amur_tiger:{
    id:'amur_tiger',name:'Amur tiger',plural:'Amur tigers',latin:'Panthera tigris altaica',group:'land',cat:true,
    biome:'boreal',range:'Russia’s Far East and northeastern China',status:'EN',diet:'carnivore',
    fact:'An Amur tiger grows a dense winter coat with a thick ruff around its face. Its broad paws spread its weight on snow.',
    designNote:'Leave room for a cold pool, rocky slopes and a secluded den among conifers. Use high walls.',
    cost:2180,release:79,popularity:98,babyAppeal:2.41,lifespan:17,maturity:3,gestation:3,litter:[1,3],breed:.092,research:'big_cats',
    size:.66,space:44,spaceEach:18,groupMin:1,groupMax:2,terrain:{taiga:.44,woodland:.15,snow:.16,scree:.1,fresh:.15},foliage:.31,rocks:.86,relief:2,
    shelter:['den','heated'],coldHardy:true,heatHardy:false,water:'swim',flight:5.5,force:56,jump:3.9,climbs:true,danger:3,
    prey:['red_deer','wild_horse','gray_wolf','wolverine','moose','snowshoe_hare','red_river_hog','waterbuck','eland','wild_ass','guineafowl','aardwolf'],mixes:[],foodCost:61,speed:.59
  }
};
