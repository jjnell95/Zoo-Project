import type { SpeciesDef } from '../core/types.ts';
import type { ANDEAN_ANIMALS } from './ids.ts';

// Natural history and taxonomic notes in docs/Andes.md. Space, group
// limits, maturation, care requirements and costs are gameplay values.
export const ANDEAN_LIFE: Record<typeof ANDEAN_ANIMALS[number],SpeciesDef> = {
  chilean_flamingo: {
    id:'chilean_flamingo', name:'Chilean flamingo', plural:'Chilean flamingos', latin:'Phoenicopterus chilensis',
    group:'land', biome:'wetland', range:'Andean salt lakes and the lowlands of southern South America', status:'NT', diet:'filter',
    fact:'The pink joints halfway up those blue-gray legs are ankles. The knees are tucked up near the body.',
    designNote:'Curve a broad, shallow salt lagoon around a low mud island. Leave plenty of open shore for the whole flock.',
    cost:195, release:14, popularity:64, babyAppeal:1.85, lifespan:32, maturity:3.5, gestation:1, litter:[1,1], breed:.11,
    size:.279, space:14, spaceEach:1.45, groupMin:6, groupMax:36, terrain:{salt:.44,mud:.29,sand:.19,lawn:.08},
    foliage:.09, rocks:.12, relief:0, shelter:['open'], coldHardy:true, heatHardy:true, water:'swim', salinity:'salt', flight:3.8,
    force:2,jump:.62,climbs:false,danger:0,prey:[],mixes:[],foodCost:7,speed:.253,
  },
  southern_viscacha: {
    id:'southern_viscacha', name:'Southern viscacha', plural:'Southern viscachas', latin:'Lagidium viscacia',
    group:'land', biome:'alpine', range:'Rocky slopes in the high Andes from Peru to Argentina', status:'LC',diet:'grazer',
    fact:'A viscacha has the ears of a rabbit and the tail of a squirrel. Its closest kin include the chinchillas.',
    designNote:'Build a sunny rock terrace above an open patch of grass, with a den at the base and short, gentle slopes.',
    cost:215,release:12,popularity:60,babyAppeal:2.4,lifespan:15,maturity:1.3,gestation:3,litter:[1,1],breed:.17,
    size:.214,space:13,spaceEach:2.2,groupMin:3,groupMax:16,terrain:{scree:.48,lawn:.31,prairie:.21},
    foliage:.095,rocks:1.42,relief:2,shelter:['den'],coldHardy:true,heatHardy:false,water:'none',flight:3.1,
    force:3,jump:1.4,climbs:false,danger:0,prey:[],mixes:[],foodCost:5,speed:.49,
  },
  huemul: {
    id:'huemul', name:'Huemul', plural:'Huemuls', latin:'Hippocamelus bisulcus',
    group:'land',biome:'alpine',range:'Southern Andes of Chile and Argentina',status:'EN',diet:'browser',research:'cold_country',
    fact:'Male huemuls grow short forked antlers and have a dark Y on the face. They shed their antlers each year.',
    designNote:'Scatter shrubs along a high woodland edge and leave a quiet clearing with a browse rack near the water.',
    cost:1180,release:55,popularity:79,babyAppeal:2.36,lifespan:15,maturity:2.2,gestation:5,litter:[1,1],breed:.09,
    size:.49,space:29,spaceEach:8,groupMin:2,groupMax:7,terrain:{woodland:.34,lawn:.32,scree:.27,fresh:.07},
    foliage:.205,rocks:.72,relief:2,shelter:['open'],coldHardy:true,heatHardy:false,water:'drink',flight:5.65,
    force:18,jump:1.78,climbs:false,danger:0,prey:[],mixes:[],foodCost:12,speed:.68,
  },
  kodkod: {
    id:'kodkod',name:'Kodkod',plural:'Kodkods',latin:'Leopardus guigna',cat:true,
    group:'land',biome:'temperate',range:'Temperate forests of Chile and western Argentina',status:'LC',diet:'carnivore',research:'forest_floor',
    fact:'The kodkod, called the guiña in Chile, is the smallest wild cat in the Americas. Its bushy tail has dark rings.',
    designNote:'Give this little hunter a shaded den, high perches and a thick belt of shrubs between its resting place and the path.',
    cost:780,release:18,popularity:75,babyAppeal:2.38,lifespan:15,maturity:2,gestation:3,litter:[1,3],breed:.102,
    size:.236,space:18,spaceEach:10,groupMin:1,groupMax:3,terrain:{woodland:.54,lawn:.33,scree:.13},
    foliage:.327,rocks:.48,relief:1,shelter:['den'],coldHardy:true,heatHardy:false,water:'none',flight:5.6,
    force:5,jump:1.62,climbs:true,danger:0,prey:['southern_viscacha','snowshoe_hare','prairie_dog'],mixes:[],foodCost:10,speed:.615,
  },
  darwins_fox: {
    id:'darwins_fox',name:'Darwin’s fox',plural:'Darwin’s foxes',latin:'Lycalopex fulvipes',
    group:'land',biome:'temperate',range:'Chiloé Island and pockets of temperate rainforest in mainland Chile',status:'EN',diet:'omnivore',research:'forest_floor',
    fact:'Darwin’s fox has a broad face, short legs and a dark coat. Much of its wild population lives on Chiloé Island.',
    designNote:'Thread a small stream along the edge of dense woodland and tuck a den into the cover. Leave room to forage.',
    cost:990,release:54,popularity:78,babyAppeal:2.45,lifespan:13,maturity:1.65,gestation:2.4,litter:[1,3],breed:.112,
    size:.282,space:21,spaceEach:8,groupMin:1,groupMax:5,terrain:{woodland:.53,lawn:.29,mud:.12,fresh:.06},
    foliage:.295,rocks:.34,relief:1,shelter:['den'],coldHardy:true,heatHardy:false,water:'drink',flight:4.46,
    force:6,jump:1.2,climbs:false,danger:0,prey:['southern_viscacha','prairie_dog'],mixes:[],foodCost:9,speed:.535,
  },
  south_american_sea_lion: {
    id:'south_american_sea_lion',name:'South American sea lion',plural:'South American sea lions',latin:'Otaria flavescens',
    group:'marine',biome:'coast',range:'Atlantic and Pacific coasts of South America',status:'LC',diet:'piscivore',research:'saltwater',
    fact:'An adult bull has a shaggy mane. A thick layer of blubber helps sea lions keep warm in the waters off Patagonia.',
    designNote:'Keep a clear swimming lane between rocks and a floating toy. A salt pool with a broad beach also suits this colony.',
    cost:1260,release:17,popularity:90,babyAppeal:2.32,lifespan:21,maturity:4,gestation:5,litter:[1,1],breed:.11,
    size:.635,space:32,spaceEach:9,groupMin:3,groupMax:13,terrain:{sand:.49,reef:.51},
    foliage:.07,rocks:1.32,relief:1,shelter:[],coldHardy:true,heatHardy:true,water:'aquatic',salinity:'salt',flight:2.85,
    force:39,jump:1.68,climbs:false,danger:1,prey:[],mixes:[],foodCost:34,speed:.73,
  },
};
