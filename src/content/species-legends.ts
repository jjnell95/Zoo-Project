// These four are stories. The range and subtitle refer to the stories,
// the exhibit requirements and life histories are game rules.
import type { SpeciesDef } from '../core/types.ts';
import type { LEGENDS_ANIMALS } from './ids.ts';

const story={group:'cryptid',status:'MYTH',groupMin:1,release:0,climbs:false,coldHardy:true} as const;
export const LEGENDS_LIFE:Record<typeof LEGENDS_ANIMALS[number],SpeciesDef>={
  jackalope:{
    ...story,id:'jackalope',name:'Jackalope',plural:'Jackalopes',latin:'Folklore of the American West',
    biome:'desert',range:'Wyoming and the western plains',diet:'browser',
    fact:'Western tall tales describe a jackrabbit with antlers. In some versions it sings along with the cowboys around their campfire.',
    designNote:'This antlered hare from folklore likes low shrubs, a burrow and open sand for bounding.',
    cost:1800,popularity:78,babyAppeal:2.27,lifespan:11,maturity:1,gestation:2,litter:[1,3],breed:.14,
    size:.231,space:19,spaceEach:6,groupMax:7,terrain:{sand:.48,savanna:.32,redearth:.12,prairie:.08},
    foliage:.15,rocks:.68,relief:1,shelter:['den','open'],heatHardy:true,water:'none',flight:4.8,force:6,jump:1.84,danger:0,
    prey:[],mixes:[],foodCost:12,speed:.93,
  },
  sasquatch:{
    ...story,id:'sasquatch',name:'Sasquatch',plural:'Sasquatches',latin:'Folklore of the Pacific Northwest',
    biome:'temperate',range:'Forests of western North America',diet:'omnivore',
    fact:'Bigfoot stories often start with a vast, bare footprint in soft ground. A dark shape between two trees is all the storyteller sees.',
    designNote:'Build a redwood glade for this forest legend. Leave an opening near the stream to look for tracks.',
    cost:2880,popularity:88,babyAppeal:2.1,lifespan:33,maturity:4,gestation:8,litter:[1,1],breed:.085,research:'forest_floor',
    size:.96,space:46,spaceEach:15,groupMax:4,terrain:{woodland:.51,jungle:.21,mud:.13,lawn:.09,fresh:.06},
    foliage:.394,rocks:.71,relief:2,shelter:['den','great'],heatHardy:false,water:'drink',flight:6.3,force:41,jump:1.3,danger:2,
    prey:[],mixes:[],foodCost:61,speed:.576,
  },
  yeti:{
    ...story,id:'yeti',name:'Yeti',plural:'Yetis',latin:'Folklore of the Himalayas',
    biome:'alpine',range:'High valleys and passes of the Himalayas',diet:'omnivore',
    fact:'Stories of the yeti vary across the Himalayas. This snowy mountain giant is an imagined resident of a high, rocky pass.',
    designNote:'Give this legendary mountain dweller a cold cave, broken rock and a high ridge above the snow.',
    cost:3230,popularity:90,babyAppeal:2.2,lifespan:37,maturity:5,gestation:8,litter:[1,2],breed:.074,research:'cold_country',
    size:1.09,space:50,spaceEach:18,groupMax:4,terrain:{snow:.58,scree:.26,taiga:.1,fresh:.06},
    foliage:.17,rocks:1.39,relief:3,shelter:['den','great'],heatHardy:false,water:'drink',flight:4.3,force:48,jump:1.28,danger:2,
    prey:[],mixes:[],foodCost:76,speed:.576,
  },
  nessie:{
    ...story,id:'nessie',name:'Loch Ness monster',plural:'Loch Ness monsters',latin:'Folklore of the Scottish Highlands',
    biome:'wetland',range:'Loch Ness in northern Scotland',diet:'piscivore',
    fact:'In stories about Loch Ness, a hump breaks the dark surface and a long neck rises above the water. People call the creature Nessie.',
    designNote:'Build a long freshwater tank for Nessie. Leave a clear channel for this lake legend to surface.',
    cost:3980,popularity:93,babyAppeal:2.2,lifespan:40,maturity:5,gestation:8,litter:[1,1],breed:.063,research:'saltwater',
    size:1.97,space:60,spaceEach:23,groupMax:3,terrain:{sand:.41,mud:.59},
    foliage:.27,rocks:.44,relief:0,shelter:[],heatHardy:true,water:'aquatic',salinity:'fresh',flight:3.7,force:40,jump:0,danger:1,
    prey:['axolotl'],mixes:[],foodCost:85,speed:.735,
  },
};
