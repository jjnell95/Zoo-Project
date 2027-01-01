import type { SpeciesDef } from '../core/types.ts';
import type { AuroraAnimal } from './ids.ts';

const steppe={
  group:'prehistoric',status:'EX',diet:'grazer',research:'lost_worlds',coldHardy:true,
  heatHardy:false,climbs:false,water:'drink',shelter:[],prey:[],relief:1,
} satisfies Partial<SpeciesDef>;

// Life cycles and space are scaled for the game. The single horn and
// winter coats are reconstructions, not preserved colours or dimensions.
export const AURORA_LIFE:Record<AuroraAnimal,SpeciesDef>={
  bowhead_whale:{
    id:'bowhead_whale',name:'Bowhead whale',plural:'Bowhead whales',latin:'Balaena mysticetus',
    group:'marine',biome:'polar',range:'Arctic and subarctic seas',status:'LC',diet:'filter',research:'open_ocean',
    fact:'The huge arched head can break through sea ice so the whale can breathe. Look for a white chin and a smooth back without a dorsal fin.',
    designNote:'Leave a long lane over the glass passage. Choose Ocean depth and place a plankton spring beside the lane.',
    cost:11800,release:97,popularity:100,babyAppeal:2.49,lifespan:40,maturity:5,gestation:8,litter:[1,1],breed:.043,
    size:3.26,space:90,spaceEach:40,groupMin:1,groupMax:4,terrain:{sand:.95,reef:.05},foliage:.062,rocks:.19,relief:0,
    shelter:[],coldHardy:true,heatHardy:true,water:'aquatic',salinity:'salt',flight:4.16,force:86,jump:0,climbs:false,
    danger:0,prey:[],mixes:['beluga'],foodCost:148,speed:.411,
  },
  elasmotherium:{
    ...steppe,id:'elasmotherium',name:'Elasmotherium',plural:'Elasmotherium',latin:'Elasmotherium sibiricum',
    biome:'prairie',range:'Ice Age grasslands of Eurasia',
    fact:'This giant relative of living rhinos grazed on tough grasses. A bony dome on its forehead may have supported a single enormous horn.',
    designNote:'Leave an open sweep of grass between the rocks. A bison herd can share the pasture if there is room.',
    cost:7900,release:122,popularity:97,babyAppeal:2.42,lifespan:32,maturity:4.5,gestation:7,litter:[1,1],breed:.055,
    size:1.12,space:48,spaceEach:17,groupMin:1,groupMax:4,terrain:{prairie:.63,taiga:.12,snow:.14,scree:.06,fresh:.05},
    foliage:.11,rocks:.46,flight:4.2,force:68,jump:.47,danger:2,mixes:['bison','woolly_rhino'],foodCost:84,speed:.47,
  },
  irish_elk:{
    ...steppe,id:'irish_elk',name:'Irish elk',plural:'Irish elk',latin:'Megaloceros giganteus',
    biome:'boreal',range:'Open woodlands and plains of Ice Age Eurasia',
    fact:'The antlers of this giant deer could span more than three metres. Stags shed them and grew a new pair each year.',
    designNote:'Group the trees at the back and keep the meadow open so the stags can turn their wide antlers.',
    cost:5750,release:105,popularity:93,babyAppeal:2.31,lifespan:21,maturity:2.6,gestation:4,litter:[1,1],breed:.099,
    size:.764,space:36,spaceEach:10,groupMin:2,groupMax:12,terrain:{prairie:.44,taiga:.28,snow:.16,scree:.06,fresh:.06},
    foliage:.21,rocks:.35,flight:4.67,force:29,jump:2.16,danger:1,mixes:['caribou','mammoth'],foodCost:38,speed:.68,
  },
};
