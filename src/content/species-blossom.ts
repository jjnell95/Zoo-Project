import type { BlossomAnimal } from './ids.ts';
import type { SpeciesDef } from '../core/types.ts';

const grove={
  group:'land',biome:'temperate',status:'LC',coldHardy:true,heatHardy:true,
  water:'drink',danger:0,relief:1,climbs:false,prey:[],mixes:[],
} satisfies Partial<SpeciesDef>;
const river={
  ...grove,group:'marine',biome:'wetland',water:'aquatic',salinity:'fresh',
  relief:0,jump:0,shelter:[],research:'saltwater',
} satisfies Partial<SpeciesDef>;

export const BLOSSOM_LIFE:Record<BlossomAnimal,SpeciesDef>={
  red_crowned_crane:{
    ...grove,id:'red_crowned_crane',name:'Red-crowned crane',plural:'Red-crowned cranes',latin:'Grus japonensis',
    biome:'wetland',range:'Marshes of northeastern Asia and northern Japan',status:'VU',diet:'omnivore',
    fact:'The red patch on this crane’s head is bare skin. Look for the black feathers on its wings when it dances.',
    designNote:'Set a low boardwalk beside a clear patch of grass. Give the pair a reed bed and a quiet stretch of shallows.',
    cost:1290,release:46,popularity:85,babyAppeal:2.23,lifespan:30,maturity:3.5,gestation:2,litter:[1,2],breed:.093,research:'forest_floor',
    size:.367,space:30,spaceEach:9,groupMin:2,groupMax:6,terrain:{lawn:.39,mud:.26,woodland:.08,fresh:.27},
    foliage:.19,rocks:.22,relief:0,shelter:['nest','open'],water:'swim',flight:4.43,force:8,jump:1.82,
    mixes:['mandarin_duck'],foodCost:14,speed:.48,
  },
  sika_deer:{
    ...grove,id:'sika_deer',name:'Sika deer',plural:'Sika deer',latin:'Cervus nippon',
    range:'Forest edges and clearings in East Asia',diet:'grazer',
    fact:'A startled sika can spread the white patch on its rump. It is a bright warning flag for the rest of the herd.',
    designNote:'Place an open meadow in front of the trees. Leave a gap for drinking and let golden pheasants use the shade.',
    cost:435,release:13,popularity:66,babyAppeal:2.24,lifespan:18,maturity:1.5,gestation:4,litter:[1,1],breed:.15,
    size:.386,space:25,spaceEach:6,groupMin:3,groupMax:12,terrain:{lawn:.46,woodland:.34,prairie:.14,fresh:.06},
    foliage:.24,rocks:.29,shelter:['open','heated'],flight:4.64,force:16,jump:2.46,danger:1,
    mixes:['golden_pheasant','peafowl'],foodCost:11,speed:.74,
  },
  golden_pheasant:{
    ...grove,id:'golden_pheasant',name:'Golden pheasant',plural:'Golden pheasants',latin:'Chrysolophus pictus',
    range:'Mountain forests in central and western China',diet:'omnivore',
    fact:'When a male shows off, he spreads a cape of orange feathers striped with black. The hen’s brown feathers blend in with fallen leaves.',
    designNote:'Mix low flowers and patches of bare ground below the trees. A small flock can share a clearing with sika deer.',
    cost:245,release:8,popularity:68,babyAppeal:2.16,lifespan:12,maturity:1.5,gestation:1,litter:[2,4],breed:.101,
    size:.229,space:16,spaceEach:3,groupMin:3,groupMax:12,terrain:{lawn:.37,woodland:.43,prairie:.14,fresh:.06},
    foliage:.32,rocks:.24,shelter:['nest','open'],flight:3.25,force:4,jump:1.81,
    mixes:['sika_deer','peafowl'],foodCost:6,speed:.5,
  },
  tanuki:{
    ...grove,id:'tanuki',name:'Japanese raccoon dog',plural:'Japanese raccoon dogs',latin:'Nyctereutes viverrinus',
    range:'Woodland, riverbanks and even city parks in Japan',diet:'omnivore',
    fact:'The tanuki wears a raccoon’s mask and can sound like a cat. It belongs to the dog family.',
    designNote:'Nestle a den among the rocks and put a few berry bushes near the viewing glass. A pair needs a retreat of its own.',
    cost:590,release:19,popularity:79,babyAppeal:2.38,lifespan:13,maturity:1.2,gestation:2,litter:[2,4],breed:.096,
    size:.22,space:21,spaceEach:7,groupMin:2,groupMax:6,terrain:{woodland:.54,lawn:.26,mud:.12,fresh:.08},
    foliage:.32,rocks:.66,shelter:['den','heated'],flight:3.22,force:8,jump:1.42,
    prey:['golden_pheasant','gambels_quail'],foodCost:10,speed:.53,
  },
  golden_takin:{
    ...grove,id:'golden_takin',name:'Golden takin',plural:'Golden takins',latin:'Budorcas taxicolor bedfordi',
    biome:'alpine',range:'Wooded slopes of the Qinling Mountains in China',status:'VU',diet:'browser',
    fact:'A takin can reach the leaves on a young tree by leaning its whole weight against the trunk and bending it over.',
    designNote:'Build a wooded ridge with rocks on one side and a long grassy slope on the other. Leave a feeding spot by the path.',
    cost:1340,release:48,popularity:83,babyAppeal:2.28,lifespan:21,maturity:3.4,gestation:5,litter:[1,1],breed:.115,research:'cold_country',
    size:.585,space:39,spaceEach:9,groupMin:3,groupMax:12,terrain:{scree:.26,woodland:.27,prairie:.21,taiga:.2,fresh:.06},
    foliage:.23,rocks:.91,relief:3,shelter:['open','great','heated'],heatHardy:false,flight:3.57,force:48,jump:1.98,danger:1,
    foodCost:22,speed:.49,
  },
  golden_snub_nosed_monkey:{
    ...grove,id:'golden_snub_nosed_monkey',name:'Golden snub-nosed monkey',plural:'Golden snub-nosed monkeys',latin:'Rhinopithecus roxellana',
    range:'Mountain forests of central China',status:'EN',diet:'browser',
    fact:'A thick coat keeps this blue-faced monkey warm high in the mountains. When snow covers the forest, the troop can feed on lichens.',
    designNote:'Link two climbing towers above a grove. Build a high boardwalk so guests can meet the troop among the branches.',
    cost:2230,release:74,popularity:94,babyAppeal:2.47,lifespan:23,maturity:4,gestation:4,litter:[1,1],breed:.096,research:'primates',
    size:.302,space:34,spaceEach:6,groupMin:4,groupMax:14,terrain:{woodland:.52,taiga:.19,lawn:.14,scree:.09,fresh:.06},
    foliage:.39,rocks:.48,relief:2,shelter:['nest','heated'],heatHardy:false,flight:4.1,force:21,jump:2.81,climbs:true,danger:1,
    foodCost:20,speed:.61,
  },
  koi:{
    ...river,id:'koi',name:'Koi carp',plural:'Koi carp',latin:'Cyprinus carpio',
    range:'Ornamental carp bred in Japan and kept in ponds around the world',status:'NE',diet:'omnivore',
    fact:'A white koi with red patches is called Kohaku. Try following a single fish by the pattern on its back.',
    designNote:'Use a shallow freshwater tank with a sandy bed. Watch from above to see the colors of the whole school.',
    cost:175,release:5,popularity:71,babyAppeal:1.8,lifespan:28,maturity:2,gestation:1,litter:[2,5],breed:.071,
    size:.204,space:14,spaceEach:2,groupMin:5,groupMax:28,terrain:{sand:.74,mud:.26},
    foliage:.22,rocks:.25,flight:2.47,force:3,foodCost:5,speed:.44,
  },
  giant_salamander:{
    ...river,id:'giant_salamander',name:'Japanese giant salamander',plural:'Japanese giant salamanders',latin:'Andrias japonicus',
    range:'Cool, rocky streams of western Japan',status:'VU',diet:'carnivore',
    fact:'Look for the frills of skin along this salamander’s sides. Those folds give it more surface area to take in oxygen from the stream.',
    designNote:'Keep the freshwater cool and clear. Frame a low window with moss and rocks and leave room to turn on the sand.',
    cost:1180,release:48,popularity:81,babyAppeal:2.04,lifespan:40,maturity:5,gestation:3,litter:[1,2],breed:.067,
    size:.339,space:25,spaceEach:10,groupMin:1,groupMax:2,terrain:{sand:.69,mud:.31},
    foliage:.25,rocks:.86,flight:2.89,force:8,prey:['koi','cardinal_tetra','blue_ram'],foodCost:13,speed:.29,
  },
};
