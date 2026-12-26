// North American mountains, grasslands and wetlands. A species' size is
// its length in tiles. Breeding and lifespans use the zoo's shorter calendar.
import type { SpeciesDef } from '../core/types.ts';
import type { NorthernId } from './ids.ts';

export const NORTH_AMERICA:Record<NorthernId,SpeciesDef>={
  bighorn:{
    id:'bighorn',name:'Bighorn sheep',plural:'Bighorn sheep',latin:'Ovis canadensis',group:'land',
    biome:'alpine',range:'Western North America from Canada to Mexico',status:'LC',diet:'grazer',
    fact:'The hard rim of each hoof grips small ledges. A soft pad inside the rim helps the sheep keep its footing on steep rock.',
    designNote:'Build a rocky slope with high ledges for the sheep and leave a grassy clearing below for grazing.',
    research:'cold_country',cost:675,release:18,popularity:67,babyAppeal:1.88,lifespan:16,maturity:2,gestation:4,litter:[1,1],breed:.148,
    size:.429,space:27,spaceEach:8,groupMin:3,groupMax:12,terrain:{scree:.43,prairie:.25,lawn:.12,snow:.15,fresh:.05},foliage:.1,rocks:1.32,relief:3,
    shelter:['open'],coldHardy:true,heatHardy:true,water:'drink',flight:3.8,force:29,jump:2.35,climbs:false,danger:1,
    prey:[],mixes:['mountain_goat'],foodCost:13,speed:.65
  },
  elk:{
    id:'elk',name:'Elk',plural:'Elk',latin:'Cervus canadensis',group:'land',
    biome:'temperate',range:'Forests and mountain meadows of North America and Asia',status:'LC',diet:'grazer',
    fact:'A bull grows a new rack of antlers every year. Listen for the high whistle at the top of his bugle.',
    designNote:'Give the herd a wide meadow, a wooded retreat and a little mud beside a pool where bulls can wallow.',
    cost:635,release:18,popularity:69,babyAppeal:1.95,lifespan:19,maturity:2.5,gestation:5,litter:[1,1],breed:.131,
    size:.633,space:33,spaceEach:10,groupMin:3,groupMax:11,terrain:{lawn:.29,woodland:.27,prairie:.22,taiga:.13,fresh:.06,mud:.03},foliage:.22,rocks:.33,relief:2,
    shelter:['open'],coldHardy:true,heatHardy:false,water:'drink',flight:4.7,force:37,jump:2.43,climbs:false,danger:1,
    prey:[],mixes:['whitetail','wild_turkey','bison','pronghorn'],foodCost:19,speed:.69
  },
  whitetail:{
    id:'whitetail',name:'White-tailed deer',plural:'White-tailed deer',latin:'Odocoileus virginianus',group:'land',
    biome:'temperate',range:'Woodland edges from southern Canada to South America',status:'LC',diet:'browser',
    fact:'A deer raises its tail like a white flag when alarmed. The spots on a fawn help it disappear in patches of sunlight.',
    designNote:'Plant cover at the back for shy fawns and place a browse rack near the trees. Deer can jump a low fence.',
    cost:315,release:11,popularity:54,babyAppeal:2.14,lifespan:14,maturity:1.5,gestation:4,litter:[1,2],breed:.168,
    size:.408,space:20,spaceEach:6,groupMin:2,groupMax:11,terrain:{woodland:.47,lawn:.32,prairie:.16,fresh:.05},foliage:.28,rocks:.26,relief:1,
    shelter:['open','heated'],coldHardy:true,heatHardy:true,water:'drink',flight:5.3,force:16,jump:2.5,climbs:false,danger:0,
    prey:[],mixes:['elk','wild_turkey','sandhill_crane'],foodCost:11,speed:.71
  },
  coyote:{
    id:'coyote',name:'Coyote',plural:'Coyotes',latin:'Canis latrans',group:'land',
    biome:'prairie',range:'Open country and cities across North and Central America',status:'LC',diet:'omnivore',
    fact:'A few coyotes can sound like a large pack by changing pitch as they yip and howl together.',
    designNote:'Give a pair a quiet den and an open stretch for running. Set a scent log near the grass for them to investigate.',
    cost:395,release:12,popularity:64,babyAppeal:2.12,lifespan:14,maturity:1.5,gestation:2,litter:[2,4],breed:.14,
    size:.308,space:25,spaceEach:7,groupMin:2,groupMax:8,terrain:{prairie:.55,woodland:.15,sand:.15,lawn:.1,fresh:.05},foliage:.15,rocks:.53,relief:1,
    shelter:['den','open'],coldHardy:true,heatHardy:true,water:'drink',flight:3.9,force:17,jump:2.1,climbs:false,danger:1,
    prey:['prairie_dog','snowshoe_hare','guineafowl','wild_turkey','peafowl','armadillo'],mixes:[],foodCost:18,speed:.78
  },
  sandhill_crane:{
    id:'sandhill_crane',name:'Sandhill crane',plural:'Sandhill cranes',latin:'Antigone canadensis',group:'land',
    biome:'wetland',range:'Marshes and open grasslands in North America and northeastern Siberia',status:'LC',diet:'omnivore',
    fact:'Sandhill cranes bow, leap and toss bits of grass as they dance. Even young cranes join in.',
    designNote:'Keep a grassy dance floor close to the shallows. Let a pair nest out of sight of the busiest path.',
    cost:375,release:14,popularity:59,babyAppeal:1.93,lifespan:21,maturity:3,gestation:1,litter:[1,2],breed:.112,
    size:.313,space:21,spaceEach:5,groupMin:2,groupMax:8,terrain:{lawn:.29,prairie:.29,mud:.17,fresh:.25},foliage:.18,rocks:.19,relief:0,
    shelter:['nest','open'],coldHardy:true,heatHardy:true,water:'swim',flight:4.7,force:6,jump:1.61,climbs:false,danger:0,
    prey:[],mixes:['whitetail','trumpeter_swan','wild_turkey'],foodCost:11,speed:.46
  },
  wild_turkey:{
    id:'wild_turkey',name:'Wild turkey',plural:'Wild turkeys',latin:'Meleagris gallopavo',group:'land',
    biome:'temperate',range:'Forests and clearings across North America',status:'LC',diet:'omnivore',
    fact:'A male spreads his tail into a great fan to display. The bare skin on his head can change color in seconds.',
    designNote:'Keep the flock near trees with a clearing for displays. A treat barrel gives them something to peck at.',
    cost:205,release:7,popularity:47,babyAppeal:1.71,lifespan:10,maturity:1,gestation:1,litter:[2,4],breed:.151,
    size:.25,space:15,spaceEach:4,groupMin:3,groupMax:14,terrain:{woodland:.46,lawn:.29,prairie:.21,fresh:.04},foliage:.25,rocks:.22,relief:1,
    shelter:['open','nest'],coldHardy:true,heatHardy:true,water:'drink',flight:3,force:6,jump:1.36,climbs:false,danger:0,
    prey:[],mixes:['whitetail','elk','sandhill_crane'],foodCost:6,speed:.53
  },
  american_badger:{
    id:'american_badger',name:'American badger',plural:'American badgers',latin:'Taxidea taxus',group:'land',
    biome:'prairie',range:'Grasslands from southern Canada to northern Mexico',status:'LC',diet:'carnivore',
    fact:'A badger digs after ground squirrels with long front claws. A coyote sometimes waits to catch prey leaving by another tunnel.',
    designNote:'Put a den on sandy ground away from the crowd and leave enough open soil for digging.',
    research:'grasslands',cost:455,release:16,popularity:61,babyAppeal:2.16,lifespan:14,maturity:1.5,gestation:4,litter:[1,3],breed:.109,
    size:.197,space:17,spaceEach:8,groupMin:1,groupMax:4,terrain:{prairie:.48,sand:.37,lawn:.11,fresh:.04},foliage:.12,rocks:.47,relief:1,
    shelter:['den'],coldHardy:true,heatHardy:true,water:'drink',flight:4.3,force:27,jump:.8,climbs:false,danger:1,
    prey:['prairie_dog','snowshoe_hare','rattlesnake'],mixes:[],foodCost:13,speed:.39
  },
  trumpeter_swan:{
    id:'trumpeter_swan',name:'Trumpeter swan',plural:'Trumpeter swans',latin:'Cygnus buccinator',group:'land',
    biome:'wetland',range:'Sheltered lakes and marshes in western and northern North America',status:'LC',diet:'grazer',
    fact:'A long loop of windpipe inside the breastbone helps the swan make a deep, resonant call. A young swan is called a cygnet.',
    designNote:'Give the pair a large freshwater pool and a broad grassy bank. Tuck a nest among plants by the water.',
    research:'forest_floor',cost:645,release:24,popularity:72,babyAppeal:2.17,lifespan:23,maturity:3.5,gestation:2,litter:[2,4],breed:.11,
    size:.442,space:28,spaceEach:7,groupMin:2,groupMax:8,terrain:{fresh:.54,mud:.12,lawn:.24,woodland:.1},foliage:.2,rocks:.16,relief:0,
    shelter:['nest','open'],coldHardy:true,heatHardy:false,water:'swim',flight:4.1,force:10,jump:1.43,climbs:false,danger:0,
    prey:[],mixes:['sandhill_crane'],foodCost:15,speed:.48
  }
};
