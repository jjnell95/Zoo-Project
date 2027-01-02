import type { MythAnimal } from './ids.ts';
import type { SpeciesDef } from '../core/types.ts';

// Imagined residents. Like the older legends they earn no conservation
// credit, have no fossil sites and never count as endangered species.
const myth={
  group:'cryptid',status:'MYTH',release:0,groupMin:1,coldHardy:true,heatHardy:true,
  water:'drink',climbs:false,relief:1,
} satisfies Partial<SpeciesDef>;
const ocean={
  ...myth,water:'aquatic',salinity:'salt',research:'open_ocean',biome:'coast',
  jump:0,relief:0,shelter:[],
} satisfies Partial<SpeciesDef>;

export const MYTH_LIFE:Record<MythAnimal,SpeciesDef>={
  dragon:{
    ...myth,id:'dragon',name:'Ember dragon',plural:'Ember dragons',latin:'Folklore of medieval Europe',
    range:'The mountain caves of dragon tales',biome:'alpine',diet:'carnivore',research:'giants',
    fact:'In European stories a dragon can spread its wings and breathe fire. Watch this one take a deep breath before its display.',
    designNote:'Build a strong wall around a rocky ridge. Leave a wide clearing so the dragon can unfold its wings.',
    cost:7380,popularity:100,babyAppeal:2.44,lifespan:40,maturity:5,gestation:8,litter:[1,2],breed:.056,
    size:2.45,space:78,spaceEach:29,groupMax:3,terrain:{scree:.46,taiga:.21,redearth:.18,woodland:.09,fresh:.06},
    foliage:.15,rocks:1.48,relief:3,shelter:['great','den'],flight:4.36,force:70,jump:2.22,danger:3,
    prey:['gazelle','blackbuck','sika_deer','ibex','wild_horse','bighorn','jackalope'],mixes:[],foodCost:145,speed:.552,
  },
  griffin:{
    ...myth,id:'griffin',name:'Griffin',plural:'Griffins',latin:'Folklore of the ancient Mediterranean',
    range:'High ridges and treasure hoards in legend',biome:'alpine',diet:'carnivore',research:'giants',
    fact:'A griffin combines the head and wings of an eagle with a lion’s body. In art, pairs of griffins often stand guard.',
    designNote:'Keep the front of the hill clear for wing displays and put the den among rocks on the far side.',
    cost:4110,popularity:94,babyAppeal:2.41,lifespan:34,maturity:4,gestation:6,litter:[1,2],breed:.077,
    size:1.24,space:46,spaceEach:16,groupMax:5,terrain:{scree:.41,lawn:.23,taiga:.22,woodland:.08,fresh:.06},
    foliage:.19,rocks:1.16,relief:3,shelter:['den','great'],flight:4.71,force:53,jump:2.6,danger:2,
    prey:['ibex','bighorn','jackalope','golden_pheasant'],mixes:[],foodCost:87,speed:.724,
  },
  unicorn:{
    ...myth,id:'unicorn',name:'Unicorn',plural:'Unicorns',latin:'Folklore of European woodlands',
    range:'Flowering glades in medieval stories',biome:'temperate',diet:'grazer',
    fact:'Medieval tapestries show a pale creature with a spiraling horn. Look for a bright point of light as this one bows.',
    designNote:'Mix a petal lawn with woodland and curve a path past the edge of the meadow. Try a grove of weeping cherries.',
    cost:1875,popularity:91,babyAppeal:2.48,lifespan:32,maturity:3,gestation:5,litter:[1,1],breed:.1,
    size:.726,space:33,spaceEach:11,groupMax:8,terrain:{lawn:.51,woodland:.29,prairie:.14,fresh:.06},
    foliage:.26,rocks:.22,shelter:['open','heated'],flight:5.2,force:19,jump:1.96,danger:1,
    prey:[],mixes:['sika_deer','fallow_deer','peafowl'],foodCost:30,speed:.895,
  },
  phoenix:{
    ...myth,id:'phoenix',name:'Phoenix',plural:'Phoenixes',latin:'Folklore of the ancient sun bird',
    range:'Sunlit groves in tales of rebirth',biome:'savanna',diet:'omnivore',research:'grasslands',
    fact:'In one version of the story, a phoenix builds a nest of fragrant branches. A new firebird rises from the ashes.',
    designNote:'Plant a bright grassland with a patch of sand in the middle. Leave space for the long tail to fan out.',
    cost:3520,popularity:96,babyAppeal:2.32,lifespan:40,maturity:4,gestation:3,litter:[1,1],breed:.077,
    size:.855,space:32,spaceEach:13,groupMax:4,terrain:{savanna:.39,sand:.25,redearth:.18,lawn:.12,fresh:.06},
    foliage:.23,rocks:.51,shelter:['nest','open'],flight:4.21,force:12,jump:2.02,danger:1,
    prey:[],mixes:['peafowl','golden_pheasant'],foodCost:33,speed:.665,
  },
  nine_tailed_fox:{
    ...myth,id:'nine_tailed_fox',name:'Nine-tailed fox',plural:'Nine-tailed foxes',latin:'Folklore of East Asia',
    range:'Fox tales of China, Korea and Japan',biome:'temperate',diet:'omnivore',research:'forest_floor',
    fact:'The nine-tailed fox appears in stories across East Asia. Count the tips as this one fans its tails among the flowers.',
    designNote:'Frame a woodland den with flowering plum and moss phlox. Keep an open patch of grass in sight of the glass.',
    cost:2350,popularity:92,babyAppeal:2.45,lifespan:31,maturity:3,gestation:4,litter:[1,2],breed:.09,
    size:.493,space:25,spaceEach:9,groupMax:6,terrain:{woodland:.51,lawn:.31,mud:.12,fresh:.06},
    foliage:.31,rocks:.6,shelter:['den','heated'],flight:5.05,force:14,jump:1.61,danger:1,
    prey:['jackalope','gambels_quail','golden_pheasant'],mixes:[],foodCost:24,speed:.812,
  },
  hydra:{
    ...myth,id:'hydra',name:'Hydra',plural:'Hydras',latin:'Folklore of ancient Lerna',
    range:'The marsh at Lerna in Greek myth',biome:'wetland',diet:'carnivore',research:'giants',water:'swim',
    fact:'In Greek myth, cutting off one head of the Hydra could make two grow back. Our marsh dweller has three heads to feed.',
    designNote:'Make a wide marsh with a muddy bank and a strong fence. Leave a patch of dry ground where all three heads can rise.',
    cost:4850,popularity:97,babyAppeal:2.02,lifespan:38,maturity:5,gestation:6,litter:[1,2],breed:.068,
    size:1.814,space:57,spaceEach:24,groupMax:3,terrain:{mud:.35,fresh:.29,woodland:.18,lawn:.18},
    foliage:.27,rocks:.63,shelter:['den','great'],flight:4.91,force:61,jump:1.8,danger:3,
    prey:['mallard','koi','jackalope','sika_deer','capybara'],mixes:[],foodCost:119,speed:.504,
  },
  kraken:{
    ...ocean,id:'kraken',name:'Kraken',plural:'Krakens',latin:'Folklore of the North Atlantic',
    range:'Deep waters in Scandinavian sea stories',diet:'piscivore',
    fact:'Sailors told of a monster that could pull a ship under the waves. From inside a tunnel, look for the curling arms overhead.',
    designNote:'Sink a long gallery into a deep blue tank and leave a broad sandy floor for the curling arms.',
    cost:6290,popularity:100,babyAppeal:2.13,lifespan:32,maturity:4,gestation:6,litter:[1,2],breed:.061,
    size:2.64,space:80,spaceEach:29,groupMax:3,terrain:{sand:.76,reef:.24},
    foliage:.24,rocks:.61,flight:4.05,force:74,danger:3,
    prey:['bluefin','mahi','marlin','dolphin','sea_lion','hippocampus'],mixes:[],foodCost:137,speed:.471,
  },
  hippocampus:{
    ...ocean,id:'hippocampus',name:'Hippocampus',plural:'Hippocamps',latin:'Folklore of the ancient Aegean',
    range:'Sea journeys in Greek and Roman art',biome:'reef',diet:'browser',research:'reef_craft',
    fact:'Artists gave this sea horse a horse’s forequarters and a fish’s tail. Some pictures show a team pulling a sea god’s chariot.',
    designNote:'Set a blue gallery below a reef and leave a long stretch for the herd to swim in formation.',
    cost:2630,popularity:92,babyAppeal:2.46,lifespan:31,maturity:3,gestation:5,litter:[1,2],breed:.09,
    size:1.218,space:44,spaceEach:14,groupMin:2,groupMax:7,terrain:{sand:.4,reef:.6},
    foliage:.35,rocks:.48,flight:3.76,force:24,danger:1,
    prey:[],mixes:['manta_ray','sea_turtle','regal_angelfish'],foodCost:39,speed:.729,
  },
};
