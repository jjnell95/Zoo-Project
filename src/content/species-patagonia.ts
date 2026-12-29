import type { SpeciesDef } from '../core/types.ts';
import type { PATAGONIA_ANIMALS } from './ids.ts';

export const PATAGONIA_LIFE: Record<typeof PATAGONIA_ANIMALS[number], SpeciesDef> = {
  guanaco: {
    id:'guanaco', name:'Guanaco', plural:'Guanacos', latin:'Lama guanicoe', group:'land',
    biome:'prairie', range:'Andean slopes and the windy plains of Patagonia', status:'LC', diet:'grazer',
    fact:'At the first hint of danger a guanaco gives a high alarm call. Look for the dark face above a long cinnamon neck.',
    designNote:'Give a herd a long grassy run and a low ridge to watch from. Lesser rheas can share the plain.',
    cost:310, release:10, popularity:61, babyAppeal:2, lifespan:19, maturity:2.5, gestation:5, litter:[1,1], breed:.15,
    size:.5, space:23, spaceEach:6, groupMin:3, groupMax:14, terrain:{prairie:.54, lawn:.22, scree:.18, fresh:.06},
    foliage:.12, rocks:.57, relief:1, shelter:['open'], coldHardy:true, heatHardy:false, water:'drink', flight:3.55,
    force:24, jump:1.45, climbs:false, danger:0, prey:[], mixes:['lesser_rhea','patagonian_mara'], foodCost:11, speed:.68,
  },
  patagonian_mara: {
    id:'patagonian_mara', name:'Patagonian mara', plural:'Patagonian maras', latin:'Dolichotis patagonum', group:'land',
    biome:'prairie', range:'Dry grassland and scrub in Argentina', status:'NT', diet:'grazer',
    fact:'Maras are long-legged relatives of guinea pigs. Several pairs can share one nursery burrow while raising their pups.',
    designNote:'Give a pair a den near the edge of an open grassy clearing. Leave space for their springy leaps.',
    cost:195, release:13, popularity:58, babyAppeal:2.25, lifespan:11, maturity:1, gestation:3, litter:[1,2], breed:.16,
    size:.225, space:14, spaceEach:2.7, groupMin:2, groupMax:12, terrain:{prairie:.55, lawn:.21, sand:.14, scree:.1},
    foliage:.14, rocks:.28, relief:0, shelter:['den'], coldHardy:true, heatHardy:true, water:'none', flight:2.5,
    force:7, jump:.84, climbs:false, danger:0, prey:[], mixes:['guanaco','lesser_rhea'], foodCost:5, speed:.62,
  },
  lesser_rhea: {
    id:'lesser_rhea', name:'Lesser rhea', plural:'Lesser rheas', latin:'Rhea pennata', group:'land',
    biome:'prairie', range:'Patagonian steppe and the high plains of the Andes', status:'LC', diet:'omnivore',
    fact:'A male lesser rhea sits on a clutch laid by several females. After the chicks hatch, he leads them out on the steppe.',
    designNote:'Use open prairie with a few stones. Keep a low bank clear for the flock to run and show off its spotted wings.',
    cost:275, release:11, popularity:62, babyAppeal:2.12, lifespan:17, maturity:2, gestation:2, litter:[2,5], breed:.11, research:'grasslands',
    size:.35, space:22, spaceEach:4, groupMin:3, groupMax:12, terrain:{prairie:.59, lawn:.21, scree:.15, fresh:.05},
    foliage:.1, rocks:.41, relief:1, shelter:['open'], coldHardy:true, heatHardy:false, water:'drink', flight:3.6,
    force:15, jump:1.2, climbs:false, danger:0, prey:[], mixes:['guanaco','patagonian_mara'], foodCost:8, speed:.72,
  },
  southern_pudu: {
    id:'southern_pudu', name:'Southern pudu', plural:'Southern pudus', latin:'Pudu puda', group:'land',
    biome:'temperate', range:'Dense forests of southern Chile and western Argentina', status:'NT', diet:'browser',
    fact:'This tiny deer slips through tunnels in thick undergrowth. A startled pudu may freeze until a predator passes.',
    designNote:'Plant a woodland corner for cover and leave a small sunny gap near the viewing path. A quiet pair does well.',
    cost:380, release:23, popularity:77, babyAppeal:2.38, lifespan:13, maturity:1.5, gestation:4, litter:[1,1], breed:.13, research:'forest_floor',
    size:.25, space:18, spaceEach:6, groupMin:1, groupMax:4, terrain:{woodland:.57,lawn:.27,mud:.1,fresh:.06},
    foliage:.45, rocks:.47, relief:2, shelter:['open','heated'], coldHardy:true, heatHardy:false, water:'drink', flight:4.2,
    force:8, jump:.98, climbs:false, danger:0, prey:[], mixes:[], foodCost:7, speed:.43,
  },
  culpeo: {
    id:'culpeo', name:'Culpeo', plural:'Culpeos', latin:'Lycalopex culpaeus', group:'land',
    biome:'alpine', range:'Mountain passes and scrub from the Andes to Tierra del Fuego', status:'LC', diet:'carnivore',
    fact:'The culpeo hunts small mammals along rocky slopes. Watch for a black brush at the tip of its long gray tail.',
    designNote:'Set a den above the path with room to prowl between boulders. Keep these hunters away from maras and pudus.',
    cost:425, release:16, popularity:68, babyAppeal:2.12, lifespan:13, maturity:1, gestation:2, litter:[2,4], breed:.1, research:'cold_country',
    size:.32, space:25, spaceEach:7, groupMin:1, groupMax:5, terrain:{scree:.38,prairie:.29,lawn:.19,taiga:.09,fresh:.05},
    foliage:.18, rocks:1.18, relief:3, shelter:['den'], coldHardy:true, heatHardy:false, water:'drink', flight:3.55,
    force:14, jump:1.5, climbs:false, danger:1, prey:['patagonian_mara','southern_pudu','guineafowl','prairie_dog','snowshoe_hare'], mixes:[], foodCost:14, speed:.63,
  }
};
