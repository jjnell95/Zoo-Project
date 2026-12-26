// Grasslands, swamps and treetops of the Indian subcontinent. As in
// the rest of the zoo, ages and births use the shortened park calendar.
import type { SpeciesDef } from '../core/types.ts';
import type { SouthAsiaId } from './ids.ts';

export const SOUTH_ASIA:Record<SouthAsiaId,SpeciesDef>={
  gaur:{
    id:'gaur',name:'Gaur',plural:'Gaur',latin:'Bos gaurus',group:'land',
    biome:'rainforest',range:'Forest clearings from India to Southeast Asia',status:'VU',diet:'grazer',
    fact:'A bull can stand over six feet tall at the shoulder. Look for the high ridge on his back and white stockings on all four legs.',
    designNote:'Keep a herd in a grassy clearing with forest along the edges. A bull needs a strong fence and space to turn.',
    cost:2460,release:56,popularity:78,babyAppeal:2.01,lifespan:23,maturity:3,gestation:5,litter:[1,1],breed:.103,research:'giants',
    size:.84,space:43,spaceEach:12,groupMin:3,groupMax:9,terrain:{jungle:.35,lawn:.25,prairie:.24,mud:.09,fresh:.07},foliage:.21,rocks:.35,relief:1,
    shelter:['great','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:3.4,force:62,jump:1.64,climbs:false,danger:3,
    prey:[],mixes:['chital','peafowl'],foodCost:56,speed:.61
  },
  nilgai:{
    id:'nilgai',name:'Nilgai',plural:'Nilgai',latin:'Boselaphus tragocamelus',group:'land',
    biome:'savanna',range:'Open woodland and scrub in India, Nepal and Pakistan',status:'LC',diet:'browser',
    fact:'Only the bulls grow a slate blue coat and short black horns. Cows keep the tawny color of a calf.',
    designNote:'Offer leafy branches on a rack and scatter trees across an open stretch of grass. Give a shy cow cover near the back.',
    cost:560,release:14,popularity:57,babyAppeal:1.87,lifespan:17,maturity:2.5,gestation:5,litter:[1,2],breed:.14,
    size:.536,space:29,spaceEach:8,groupMin:2,groupMax:10,terrain:{savanna:.37,prairie:.22,lawn:.16,woodland:.17,fresh:.08},foliage:.17,rocks:.33,relief:1,
    shelter:['open','heated'],coldHardy:true,heatHardy:true,water:'drink',flight:4.2,force:27,jump:2.25,climbs:false,danger:1,
    prey:[],mixes:['blackbuck','chital','peafowl'],foodCost:17,speed:.67
  },
  chital:{
    id:'chital',name:'Chital',plural:'Chital',latin:'Axis axis',group:'land',
    biome:'savanna',range:'Wooded grasslands of India, Nepal, Bangladesh and Sri Lanka',status:'LC',diet:'grazer',
    fact:'A chital keeps its white spots for life. Each antler of a grown stag usually has three points.',
    designNote:'Leave a meadow for grazing beside the trees and make room for a whole herd. Share their clearing with peafowl or nilgai.',
    cost:345,release:10,popularity:52,babyAppeal:2.09,lifespan:15,maturity:1.5,gestation:4,litter:[1,1],breed:.187,
    size:.401,space:24,spaceEach:6,groupMin:4,groupMax:14,terrain:{savanna:.22,prairie:.24,lawn:.25,woodland:.22,fresh:.07},foliage:.18,rocks:.24,relief:1,
    shelter:['open','heated'],coldHardy:true,heatHardy:true,water:'drink',flight:4.9,force:16,jump:2.48,climbs:false,danger:1,
    prey:[],mixes:['nilgai','gaur','blackbuck','peafowl','painted_stork'],foodCost:11,speed:.73
  },
  blackbuck:{
    id:'blackbuck',name:'Blackbuck',plural:'Blackbuck',latin:'Antilope cervicapra',group:'land',
    biome:'savanna',range:'Dry grasslands of India and Nepal',status:'LC',diet:'grazer',
    fact:'A male grows darker with age and his spiraling horns can make several full turns. Females usually have no horns at all.',
    designNote:'Give these fleet antelopes a broad, flat run. Keep most of the grass free of trees and use a tall fence.',
    cost:415,release:14,popularity:61,babyAppeal:1.95,lifespan:14,maturity:1.5,gestation:3,litter:[1,1],breed:.169,
    size:.315,space:27,spaceEach:7,groupMin:4,groupMax:14,terrain:{savanna:.45,prairie:.29,lawn:.16,sand:.05,fresh:.05},foliage:.11,rocks:.18,relief:0,
    shelter:['open','heated'],coldHardy:true,heatHardy:true,water:'drink',flight:5.3,force:13,jump:2.53,climbs:false,danger:1,
    prey:[],mixes:['nilgai','chital','peafowl'],foodCost:10,speed:.93
  },
  sloth_bear:{
    id:'sloth_bear',name:'Sloth bear',plural:'Sloth bears',latin:'Melursus ursinus',group:'land',
    biome:'rainforest',range:'Forests and scrub of India, Nepal and Sri Lanka',status:'VU',diet:'insectivore',
    fact:'The bear tears open termite mounds with its long claws. It closes its nostrils and sucks insects through a gap in its front teeth.',
    designNote:'Set a termite feeder on soft soil. Leave open ground to dig in and plant trees around a quiet, warm den.',
    cost:1540,release:54,popularity:79,babyAppeal:2.36,lifespan:24,maturity:3,gestation:4,litter:[1,2],breed:.103,research:'forest_floor',
    size:.451,space:35,spaceEach:11,groupMin:1,groupMax:4,terrain:{jungle:.36,woodland:.22,prairie:.18,redearth:.17,fresh:.07},foliage:.24,rocks:.94,relief:1,
    shelter:['den','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:4.81,force:47,jump:1.25,climbs:true,danger:2,
    prey:[],mixes:[],foodCost:35,speed:.59
  },
  fishing_cat:{
    id:'fishing_cat',name:'Fishing cat',plural:'Fishing cats',latin:'Prionailurus viverrinus',group:'land',
    biome:'wetland',range:'Marshes and mangroves in South and Southeast Asia',status:'VU',diet:'piscivore',
    fact:'A fishing cat can scoop prey out of the shallows with a paw. It will also dive completely underwater to catch a fish.',
    designNote:'Give this small cat reeds to hide in, open banks to fish from and a quiet retreat. Leave the water clear of rocks.',
    cost:1260,release:48,popularity:76,babyAppeal:2.33,lifespan:14,maturity:1.5,gestation:3,litter:[1,3],breed:.123,research:'big_cats',
    size:.273,space:23,spaceEach:7,groupMin:1,groupMax:4,terrain:{fresh:.31,mud:.22,lawn:.19,jungle:.28},foliage:.28,rocks:.57,relief:1,
    shelter:['den','heated'],coldHardy:false,heatHardy:true,water:'swim',flight:5.8,force:14,jump:2.63,climbs:true,danger:1,
    prey:['guineafowl','scarlet_ibis','kingfisher','lorikeet','macaw','prairie_dog'],mixes:[],foodCost:24,speed:.76
  },
  painted_stork:{
    id:'painted_stork',name:'Painted stork',plural:'Painted storks',latin:'Mycteria leucocephala',group:'land',
    biome:'wetland',range:'Shallow wetlands from Pakistan and India to Southeast Asia',status:'LC',diet:'piscivore',
    fact:'The stork sweeps its half-open bill through muddy water. The instant it feels a fish, the bill snaps shut.',
    designNote:'Build a wide shallow pool with room for several birds to fish side by side and a sheltered nesting area at the far end.',
    cost:540,release:19,popularity:62,babyAppeal:1.89,lifespan:22,maturity:3,gestation:1,litter:[1,3],breed:.123,research:'forest_floor',
    size:.304,space:19,spaceEach:5,groupMin:3,groupMax:12,terrain:{fresh:.33,mud:.2,lawn:.26,prairie:.1,jungle:.11},foliage:.18,rocks:.15,relief:0,
    shelter:['nest','heated'],coldHardy:false,heatHardy:true,water:'swim',flight:4.4,force:6,jump:2.1,climbs:false,danger:0,
    prey:[],mixes:['chital','flamingo','scarlet_ibis','peafowl','indian_rhino'],foodCost:16,speed:.43
  },
  lion_tailed_macaque:{
    id:'lion_tailed_macaque',name:'Lion-tailed macaque',plural:'Lion-tailed macaques',latin:'Macaca silenus',group:'land',
    biome:'rainforest',range:'Rainforests in the Western Ghats of southwestern India',status:'EN',diet:'omnivore',
    fact:'The tuft on the end of its tail gives this monkey its name. It stores fruit in cheek pouches to eat later.',
    designNote:'Link tall trees with climbing poles. Give the troop a treetop tower so they can feed high in the canopy.',
    cost:1830,release:94,popularity:84,babyAppeal:2.35,lifespan:23,maturity:3,gestation:4,litter:[1,1],breed:.098,research:'primates',
    size:.195,space:26,spaceEach:5,groupMin:3,groupMax:12,terrain:{jungle:.71,woodland:.19,mud:.04,fresh:.06},foliage:.34,rocks:.37,relief:1,
    shelter:['nest','heated'],coldHardy:false,heatHardy:true,water:'drink',flight:4.3,force:16,jump:2.51,climbs:true,danger:1,
    prey:[],mixes:[],foodCost:22,speed:.61
  }
};
