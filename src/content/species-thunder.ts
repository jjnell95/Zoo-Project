import type { ThunderAnimal } from './ids.ts';
import type { SpeciesDef } from '../core/types.ts';

// These tags describe the fossils. Coat colors, displays, herd sizes and
// the day-to-day needs of a living animal are interpretations for play.
const base={
  group:'prehistoric',biome:'mesozoic',status:'EX',research:'mesozoic',water:'drink',
  coldHardy:false,heatHardy:true,relief:1,climbs:false,jump:.34,
} satisfies Partial<SpeciesDef>;

export const THUNDER_LIFE:Record<ThunderAnimal,SpeciesDef>={
  dreadnoughtus:{
    ...base,id:'dreadnoughtus',name:'Dreadnoughtus',plural:'Dreadnoughtus',latin:'Dreadnoughtus schrani',
    range:'Southern Patagonia, Late Cretaceous',diet:'browser',research:'apex',
    fact:'Even the enormous skeleton found in Patagonia shows signs that the animal was still growing. Its neck stretched more than ten metres.',
    designNote:'Give this pair a broad floodplain with tall trees around the edge and a long viewing gallery.',
    cost:12750,release:143,popularity:100,babyAppeal:2.19,lifespan:40,maturity:5,gestation:8,litter:[1,2],breed:.048,
    size:3.5,space:90,spaceEach:38,groupMin:2,groupMax:5,terrain:{jungle:.42,woodland:.24,lawn:.19,mud:.09,fresh:.06},
    foliage:.27,rocks:.28,relief:0,shelter:['great'],flight:3.8,force:95,jump:.12,danger:3,
    prey:[],mixes:['argentinosaurus','ouranosaurus','diplodocus'],foodCost:216,speed:.344,
  },
  carcharodontosaurus:{
    ...base,id:'carcharodontosaurus',name:'Carcharodontosaurus',plural:'Carcharodontosaurus',latin:'Carcharodontosaurus saharicus',
    range:'Northern Africa, Late Cretaceous',diet:'carnivore',research:'apex',
    fact:'The name means shark-toothed lizard. Its long, blade-shaped teeth could slice into prey.',
    designNote:'Leave a wide hunting lane in front of a rocky bank. Use a reinforced barrier and shelter the back wall with trees.',
    cost:11350,release:133,popularity:99,babyAppeal:2.15,lifespan:33,maturity:5,gestation:7,litter:[1,2],breed:.049,
    size:3.02,space:87,spaceEach:35,groupMin:1,groupMax:2,terrain:{redearth:.41,jungle:.25,sand:.17,scree:.11,fresh:.06},
    foliage:.16,rocks:.88,shelter:['great','heated'],flight:4.83,force:95,jump:2.24,danger:3,
    prey:['ouranosaurus','protoceratops','iguanodon','gazelle','zebra','eland','ostrich','gigantoraptor'],
    mixes:[],foodCost:198,speed:.722,
  },
  ouranosaurus:{
    ...base,id:'ouranosaurus',name:'Ouranosaurus',plural:'Ouranosaurus',latin:'Ouranosaurus nigeriensis',
    range:'Niger, Early Cretaceous',diet:'browser',
    fact:'Long spines rose from the backbone. Here they support a striped sail, one possible shape for the animal’s back.',
    designNote:'Give the herd low ferns and a level clearing. Put the path beside the meadow for a side view of the sails.',
    cost:3420,release:67,popularity:84,babyAppeal:2.32,lifespan:29,maturity:3.6,gestation:5,litter:[1,2],breed:.082,
    size:1.73,space:53,spaceEach:18,groupMin:2,groupMax:7,terrain:{lawn:.32,jungle:.29,redearth:.22,mud:.09,fresh:.08},
    foliage:.26,rocks:.4,shelter:['great','open'],flight:4.61,force:56,jump:1.12,danger:2,
    prey:[],mixes:['iguanodon','parasaurolophus','dreadnoughtus','sauropelta'],foodCost:93,speed:.565,
  },
  regaliceratops:{
    ...base,id:'regaliceratops',name:'Regaliceratops',plural:'Regaliceratops',latin:'Regaliceratops peterhewsi',
    range:'Southern Alberta, Late Cretaceous',diet:'grazer',
    fact:'A ring of broad bony plates gave this dinosaur its crown. The first skull turned up in a cliff beside a river in Alberta.',
    designNote:'Keep a grassy foreground clear of tall plants. A shaded rock outcrop makes a backdrop for those crowns.',
    cost:4550,release:77,popularity:89,babyAppeal:2.28,lifespan:31,maturity:4,gestation:6,litter:[1,2],breed:.072,
    size:1.46,space:47,spaceEach:17,groupMin:2,groupMax:6,terrain:{jungle:.4,lawn:.34,woodland:.12,mud:.08,fresh:.06},
    foliage:.24,rocks:.61,shelter:['great','heated'],flight:4.18,force:71,jump:.31,danger:2,
    prey:[],mixes:['pachyrhinosaurus','centrosaurus','sauropelta'],foodCost:78,speed:.527,
  },
  gigantoraptor:{
    ...base,id:'gigantoraptor',name:'Gigantoraptor',plural:'Gigantoraptors',latin:'Gigantoraptor erlianensis',
    range:'Inner Mongolia, Late Cretaceous',diet:'omnivore',
    fact:'This tall cousin of smaller, feathered dinosaurs had a broad, toothless beak. Its own feathers are an artist’s guess.',
    designNote:'Give the pair a sunny sand flat for displays and a broad belt of foliage for cover.',
    cost:4380,release:78,popularity:92,babyAppeal:2.36,lifespan:26,maturity:3.58,gestation:5,litter:[1,2],breed:.075,
    size:1.86,space:54,spaceEach:18,groupMin:1,groupMax:5,terrain:{sand:.27,redearth:.3,lawn:.16,jungle:.2,fresh:.07},
    foliage:.2,rocks:.51,shelter:['great','open'],flight:4.67,force:55,jump:1.96,danger:2,
    prey:['gambels_quail','guineafowl'],mixes:['gallimimus','deinocheirus'],foodCost:86,speed:.815,
  },
  sauropelta:{
    ...base,id:'sauropelta',name:'Sauropelta',plural:'Sauropelta',latin:'Sauropelta edwardsorum',
    range:'Western North America, Early Cretaceous',diet:'browser',
    fact:'Long spikes protected its neck and shoulders. Small plates of bone in the skin formed flexible armor over its back.',
    designNote:'Grow a bank of low ferns and leave a strip of soft earth by the rocks where guests can see the shoulder spikes.',
    cost:3600,release:64,popularity:85,babyAppeal:2.08,lifespan:28,maturity:4,gestation:5,litter:[1,2],breed:.077,
    size:1.557,space:48,spaceEach:16,groupMin:1,groupMax:5,terrain:{jungle:.4,woodland:.29,redearth:.18,mud:.07,fresh:.06},
    foliage:.28,rocks:.7,shelter:['great','open'],flight:4.12,force:70,jump:.19,danger:2,
    prey:[],mixes:['regaliceratops','ouranosaurus','borealopelta'],foodCost:75,speed:.429,
  },
};
