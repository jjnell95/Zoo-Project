import type { SpeciesDef } from '../core/types.ts';
import type { CANYON_ANIMALS } from './ids.ts';

// Keep the open scrub species compatible. Both predators need their own space.
const desert = {
  group:'land', biome:'desert', status:'LC', heatHardy:true, coldHardy:false,
  water:'drink', danger:0, relief:1, climbs:false, prey:[], mixes:[],
} satisfies Partial<SpeciesDef>;

export const CANYON_LIFE:Record<typeof CANYON_ANIMALS[number],SpeciesDef> = {
  bobcat:{
    ...desert, id:'bobcat', name:'Bobcat', plural:'Bobcats', latin:'Lynx rufus', cat:true,
    range:'Woodlands, scrub and rocky canyons from southern Canada to Mexico', diet:'carnivore',
    fact:'Look at the tip of a bobcat’s short tail. It is black on top and white underneath.',
    designNote:'Set a flat slab above the sand for a lookout. Tuck a den behind it and leave a clear run along the rocks.',
    cost:980, release:27, popularity:87, babyAppeal:2.4, lifespan:16, maturity:1.8, gestation:2, litter:[1,3], breed:.092, research:'big_cats',
    size:.254, space:29, spaceEach:12, groupMin:1, groupMax:2, terrain:{redearth:.36,sand:.24,scree:.22,savanna:.12,fresh:.06},
    foliage:.19, rocks:.92, relief:2, shelter:['den','heated'], coldHardy:true, flight:3.7, force:18, jump:2.7, climbs:true, danger:1,
    prey:['jackrabbit','gambels_quail','roadrunner','prairie_dog','snowshoe_hare'], foodCost:18, speed:.72,
  },
  jackrabbit:{
    ...desert, id:'jackrabbit', name:'Black-tailed jackrabbit', plural:'Black-tailed jackrabbits', latin:'Lepus californicus',
    range:'Open plains and deserts of the western United States and Mexico', diet:'browser',
    fact:'This long-legged hare can hide in the shade of a single bush. Look for the black tips of its ears poking up.',
    designNote:'Plant low shrubs at the ends of a long sandy run. A covey of quail can share the clearing.',
    cost:235, release:8, popularity:65, babyAppeal:2.24, lifespan:8, maturity:1, gestation:2, litter:[1,4], breed:.16,
    size:.17, space:21, spaceEach:5, groupMin:1, groupMax:8, terrain:{sand:.39,redearth:.28,savanna:.28,fresh:.05},
    foliage:.16, rocks:.28, shelter:['open','heated'], coldHardy:true, flight:4.2, force:5, jump:1.85,
    mixes:['gambels_quail'], foodCost:6, speed:.88,
  },
  ringtail:{
    ...desert, id:'ringtail', name:'Ringtail', plural:'Ringtails', latin:'Bassariscus astutus',
    range:'Rocky slopes and wooded canyons of the western United States and Mexico', diet:'omnivore',
    fact:'A ringtail keeps its balance on narrow ledges with a striped tail almost as long as its head and body together.',
    designNote:'Build up a rocky slope with a shaded den. Leave a flat ledge near the glass to see the tail at work.',
    cost:610, release:19, popularity:78, babyAppeal:2.29, lifespan:12, maturity:1.5, gestation:2, litter:[1,3], breed:.102, research:'grasslands',
    size:.157, space:18, spaceEach:8, groupMin:1, groupMax:2, terrain:{redearth:.32,scree:.29,sand:.21,savanna:.12,fresh:.06},
    foliage:.23, rocks:1.03, relief:2, shelter:['den','heated'], flight:3.42, force:6, jump:1.57, climbs:true,
    prey:['gambels_quail','leopard_gecko'], foodCost:10, speed:.58,
  },
  gambels_quail:{
    ...desert, id:'gambels_quail', name:'Gambel’s quail', plural:'Gambel’s quail', latin:'Callipepla gambelii',
    range:'Desert brush of the southwestern United States and northwestern Mexico', diet:'omnivore',
    fact:'A group of quail is called a covey. Watch for one bird standing guard while the others hurry from bush to bush.',
    designNote:'Keep a small flock together. Give them patches of sand between bushes and a quiet nesting spot.',
    cost:145, release:6, popularity:58, babyAppeal:2.15, lifespan:7, maturity:1, gestation:1, litter:[2,5], breed:.115,
    size:.15, space:13, spaceEach:2, groupMin:4, groupMax:16, terrain:{sand:.35,redearth:.32,savanna:.28,fresh:.05},
    foliage:.21, rocks:.26, shelter:['nest','open','heated'], flight:2.85, force:4, jump:1.76,
    mixes:['jackrabbit'], foodCost:5, speed:.54,
  },
};
