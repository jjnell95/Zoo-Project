import type { SpeciesDef } from '../core/types.ts';
import type { AQUARIA_ANIMALS } from './ids.ts';

export const AQUARIA_LIFE:Record<typeof AQUARIA_ANIMALS[number],SpeciesDef>={
  axolotl:{
    id:'axolotl',name:'Axolotl',plural:'Axolotls',latin:'Ambystoma mexicanum',group:'marine',
    biome:'wetland',range:'The freshwater canals of Xochimilco in Mexico City',status:'CR',diet:'carnivore',
    fact:'Most salamanders lose their feathery gills as they grow up. Axolotls keep them and spend their adult lives underwater.',
    designNote:'Plant a cool freshwater tank with soft sand, a quiet retreat and a low bed of willow moss.',
    cost:890,release:68,popularity:76,babyAppeal:2.39,lifespan:15,maturity:1.5,gestation:1,litter:[2,5],breed:.108,research:'saltwater',
    size:.155,space:14,spaceEach:5,groupMin:1,groupMax:5,terrain:{sand:.81,mud:.19},
    foliage:.38,rocks:.44,relief:0,shelter:[],coldHardy:true,heatHardy:true,water:'aquatic',salinity:'fresh',flight:3,force:2,jump:0,climbs:false,danger:0,
    prey:[],mixes:[],foodCost:12,speed:.29,
  },
  anglerfish:{
    id:'anglerfish',name:'Humpback anglerfish',plural:'Humpback anglerfish',latin:'Melanocetus johnsonii',group:'marine',
    biome:'coast',range:'The dark midwaters of tropical and temperate oceans',status:'LC',diet:'piscivore',
    fact:'The female uses light from bacteria in a lure on her head to attract prey. The tiny male has no lure.',
    designNote:'This simulated deep-sea display dims the tank. Leave room for the female to hover and keep small fish out.',
    cost:2370,release:21,popularity:89,babyAppeal:1.8,lifespan:9,maturity:2,gestation:1,litter:[1,3],breed:.052,research:'open_ocean',
    size:.16,space:24,spaceEach:9,groupMin:1,groupMax:2,terrain:{sand:1},
    foliage:.05,rocks:.56,relief:0,shelter:[],coldHardy:true,heatHardy:true,water:'aquatic',salinity:'salt',flight:4.5,force:6,jump:0,climbs:false,danger:0,
    prey:['clownfish','seahorse','moorish_idol','leafy_seadragon','blue_tang','frogfish'],mixes:[],foodCost:23,speed:.25,
  },
  frogfish:{
    id:'frogfish',name:'Painted frogfish',plural:'Painted frogfish',latin:'Antennarius pictus',group:'marine',
    biome:'reef',range:'Shallow sponge beds and reefs of the Indo-Pacific',status:'LC',diet:'piscivore',
    fact:'A painted frogfish walks on its fins. It wiggles a little lure just above its mouth, then sucks in a passing fish.',
    designNote:'Build a sheltered reef of sponges and low coral heads with sandy spaces in between. Keep smaller fish apart.',
    cost:1040,release:18,popularity:73,babyAppeal:2,lifespan:10,maturity:1.5,gestation:1,litter:[1,4],breed:.089,research:'reef_craft',
    size:.157,space:17,spaceEach:8,groupMin:1,groupMax:2,terrain:{reef:.66,sand:.34},
    foliage:.36,rocks:1.13,relief:0,shelter:[],coldHardy:true,heatHardy:true,water:'aquatic',salinity:'salt',flight:2.6,force:4,jump:0,climbs:false,danger:0,
    prey:['clownfish','seahorse','leafy_seadragon','blue_tang'],mixes:[],foodCost:18,speed:.23,
  },
};
