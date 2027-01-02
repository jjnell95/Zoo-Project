import type { LivingGiant } from './ids.ts';
import type { SpeciesDef } from '../core/types.ts';

const forest={
  group:'land',biome:'rainforest',water:'swim',coldHardy:false,heatHardy:true,climbs:false,relief:1,
} satisfies Partial<SpeciesDef>;
const sea={
  group:'marine',biome:'coast',water:'aquatic',salinity:'salt',shelter:[],research:'open_ocean',
  coldHardy:true,heatHardy:true,climbs:false,relief:0,jump:0,
} satisfies Partial<SpeciesDef>;

export const GIANT_LIFE:Record<LivingGiant,SpeciesDef>={
  forest_elephant:{
    ...forest,id:'forest_elephant',name:'African forest elephant',plural:'African forest elephants',latin:'Loxodonta cyclotis',
    range:'Rainforests of central and western Africa',status:'CR',diet:'browser',
    fact:'Look for round ears and slender tusks that point down. Fruit seeds can travel far through the forest in elephant dung.',
    designNote:'Plant a belt of fruit trees, leave a wide clearing at the front and make a pool deep enough to splash in.',
    cost:4450,release:116,popularity:96,babyAppeal:2.47,lifespan:40,maturity:5,gestation:8,litter:[1,1],breed:.057,research:'giants',
    size:1.326,space:57,spaceEach:18,groupMin:2,groupMax:8,terrain:{jungle:.52,woodland:.17,mud:.17,fresh:.14},
    foliage:.33,rocks:.37,shelter:['great','heated'],flight:4.2,force:63,jump:.57,danger:2,
    prey:[],mixes:['bongo','okapi'],foodCost:151,speed:.48,
  },
  wild_water_buffalo:{
    ...forest,id:'wild_water_buffalo',name:'Wild water buffalo',plural:'Wild water buffalo',latin:'Bubalus arnee',
    biome:'wetland',range:'River floodplains of South and Southeast Asia',status:'EN',diet:'grazer',
    fact:'A wild water buffalo’s horns sweep out to the sides before turning up. Both males and females have them.',
    designNote:'Shape a muddy river bend beside a stretch of grazing land. Leave room for the herd to wade in together.',
    cost:1350,release:59,popularity:81,babyAppeal:2.15,lifespan:26,maturity:3,gestation:5,litter:[1,1],breed:.107,research:'giants',
    size:.88,space:36,spaceEach:11,groupMin:3,groupMax:12,terrain:{lawn:.36,mud:.26,prairie:.14,fresh:.24},
    foliage:.21,rocks:.29,shelter:['open','great'],flight:4.8,force:46,jump:1.39,danger:2,
    prey:[],mixes:['chital','painted_stork','nilgai'],foodCost:58,speed:.635,
  },
  giant_forest_hog:{
    ...forest,id:'giant_forest_hog',name:'Giant forest hog',plural:'Giant forest hogs',latin:'Hylochoerus meinertzhageni',
    range:'Forests and clearings in tropical Africa',status:'LC',diet:'grazer',water:'drink',
    fact:'The biggest wild pig has a bristly coat and a broad snout. Adults can surround their piglets to keep predators away.',
    designNote:'Make a leafy forest edge beside a sunny clearing and set a mud wallow where guests can see the family.',
    cost:930,release:21,popularity:76,babyAppeal:2.39,lifespan:18,maturity:2,gestation:3,litter:[2,4],breed:.14,research:'forest_floor',
    size:.575,space:28,spaceEach:8,groupMin:3,groupMax:11,terrain:{jungle:.44,lawn:.26,mud:.23,fresh:.07},
    foliage:.32,rocks:.51,shelter:['heated','open'],flight:5.5,force:29,jump:.91,danger:1,
    prey:[],mixes:['bongo','red_river_hog'],foodCost:39,speed:.529,
  },
  basking_shark:{
    ...sea,id:'basking_shark',name:'Basking shark',plural:'Basking sharks',latin:'Cetorhinus maximus',
    range:'Cool and temperate seas around the world',status:'EN',diet:'filter',
    fact:'Swimming with its mouth wide open, this shark strains tiny drifting animals from the water using combs on its gills.',
    designNote:'Give this gentle shark a long, open channel. Set a plankton spring just beyond the gallery.',
    cost:5030,release:98,popularity:97,babyAppeal:1.88,lifespan:37,maturity:5,gestation:7,litter:[1,2],breed:.063,
    size:2.05,space:72,spaceEach:26,groupMin:1,groupMax:4,terrain:{sand:.88,reef:.12},
    foliage:.18,rocks:.32,flight:3.6,force:59,danger:1,prey:[],mixes:['sunfish','bluefin'],foodCost:108,speed:.697,
  },
  wels_catfish:{
    ...sea,id:'wels_catfish',name:'Wels catfish',plural:'Wels catfish',latin:'Silurus glanis',
    biome:'wetland',salinity:'fresh',research:'saltwater',range:'Lakes and rivers in Europe and western Asia',status:'LC',diet:'piscivore',
    fact:'The two longest whiskers sit above a broad mouth. Four short ones hang below it, helping this hunter sense nearby prey.',
    designNote:'Run a low gallery past an open muddy bottom. Leave a dark corner among the plants for a resting fish.',
    cost:940,release:23,popularity:73,babyAppeal:1.71,lifespan:31,maturity:3,gestation:3,litter:[1,3],breed:.117,
    size:.864,space:33,spaceEach:12,groupMin:1,groupMax:5,terrain:{sand:.28,mud:.72},
    foliage:.32,rocks:.56,flight:3.27,force:25,danger:1,prey:['koi','cardinal_tetra','discus','blue_ram'],mixes:[],foodCost:32,speed:.543,
  },
  giant_oarfish:{
    ...sea,id:'giant_oarfish',name:'Giant oarfish',plural:'Giant oarfish',latin:'Regalecus glesne',
    range:'The open ocean, often far below the surface',status:'LC',diet:'piscivore',
    fact:'An oarfish can hang head up in the sea. Waves travel along the long red fin on its back to move it through the water.',
    designNote:'Build a deep tank with a broad stretch of open water. Watch its silver sides from a glass gallery.',
    cost:3500,release:63,popularity:91,babyAppeal:1.85,lifespan:23,maturity:4,gestation:4,litter:[1,2],breed:.078,
    size:1.94,space:65,spaceEach:24,groupMin:1,groupMax:5,terrain:{sand:.89,reef:.11},
    foliage:.14,rocks:.24,flight:4.5,force:22,danger:0,prey:['seahorse','leafy_seadragon','firefish','mandarinfish'],mixes:['sunfish'],foodCost:60,speed:.492,
  },
};
