import type { SpeciesDef, SpeciesId } from '../core/types.ts';
import { REEF_FISH } from './ids.ts';

type ReefFish = typeof REEF_FISH[number];
const reef = {
  group:'marine', biome:'reef', status:'LC', research:'reef_craft',
  babyAppeal:1.89, gestation:1, litter:[1,3], groupMin:1, groupMax:4,
  relief:0, shelter:[], coldHardy:true, heatHardy:true, water:'aquatic', salinity:'salt',
  force:7, jump:0, climbs:false, danger:0, prey:[],
} satisfies Partial<SpeciesDef>;

// These fish share a spacious display with separate rock outcrops for shelter.
const community = (id:ReefFish, ...others:SpeciesId[]) => [...REEF_FISH.filter(k => k !== id), ...others];

export const REEF_LIFE:Record<ReefFish,SpeciesDef> = {
  emperor_angelfish:{
    ...reef, id:'emperor_angelfish', name:'Emperor angelfish', plural:'Emperor angelfish', latin:'Pomacanthus imperator',
    range:'Coral reefs of the Indian and Pacific oceans, from East Africa to Hawaii', diet:'omnivore',
    fact:'Young emperors wear rings of electric blue and white. As they grow, the rings give way to long yellow stripes.',
    designNote:'Build a shaded ledge beside a patch of blue sponges. Leave a clear passage for this broad fish to turn.',
    cost:1060, release:42, popularity:86, lifespan:18, maturity:3, breed:.08, foodCost:17,
    size:.228, space:21, spaceEach:6, groupMax:3, terrain:{sand:.42,reef:.58}, foliage:.335, rocks:.85,
    flight:2.43, speed:.548, mixes:community('emperor_angelfish','clownfish','blue_tang','cleaner_wrasse','bannerfish'),
  },
  powder_blue_tang:{
    ...reef, id:'powder_blue_tang', name:'Powder blue tang', plural:'Powder blue tangs', latin:'Acanthurus leucosternon',
    range:'Shallow reefs of the Indian Ocean, from East Africa to Indonesia', diet:'grazer',
    fact:'This fish can graze alone or join a crowd of tangs. Its small mouth can reach algae growing inside cracks.',
    designNote:'Plant sea lettuce on low rocks along a long swimming lane. Keep an open stretch in front of the glass.',
    cost:710, release:31, popularity:79, lifespan:15, maturity:2, breed:.107, foodCost:11,
    size:.187, space:19, spaceEach:5, groupMax:9, terrain:{sand:.51,reef:.49}, foliage:.282, rocks:.69,
    flight:2.59, speed:.822, mixes:community('powder_blue_tang','clownfish','pajama_cardinal','cleaner_wrasse','bannerfish'),
  },
  foxface:{
    ...reef, id:'foxface', name:'Foxface rabbitfish', plural:'Foxface rabbitfish', latin:'Siganus vulpinus',
    range:'Lagoons and outer reefs of the western Pacific', diet:'grazer',
    fact:'The long snout lets a foxface pull algae from between coral branches. Its raised fin spines carry venom.',
    designNote:'Grow patches of sea grapes around coral heads. Leave enough room for a pair to feed side by side.',
    cost:615, release:29, popularity:74, lifespan:12, maturity:2, breed:.105, foodCost:10,
    size:.174, space:16, spaceEach:4, groupMax:6, terrain:{sand:.48,reef:.52}, foliage:.318, rocks:.72,
    flight:2.4, speed:.612, mixes:community('foxface','blue_tang','copperband','clownfish','cleaner_wrasse'),
  },
  firefish:{
    ...reef, id:'firefish', name:'Firefish', plural:'Firefish', latin:'Nemateleotris magnifica',
    range:'Reef slopes across the tropical Indian and Pacific oceans', diet:'carnivore',
    fact:'A firefish hovers above its hiding place to catch drifting plankton. At the first hint of danger it darts into the hole.',
    designNote:'Leave a sandy clearing close to a reef shelter. Set a plankton spring just beyond it.',
    cost:435, release:19, popularity:68, lifespan:7, maturity:1, breed:.146, foodCost:6,
    size:.15, space:11, spaceEach:3, groupMax:2, terrain:{sand:.59,reef:.41}, foliage:.246, rocks:.76,
    flight:3.08, speed:.669, mixes:community('firefish','mandarinfish','pajama_cardinal','clownfish','yellow_tang'),
  },
  sixline_wrasse:{
    ...reef, id:'sixline_wrasse', name:'Six-line wrasse', plural:'Six-line wrasses', latin:'Pseudocheilinus hexataenia',
    range:'Coral thickets in the Red Sea and across the Indo-Pacific', diet:'carnivore',
    fact:'A six-line wrasse slips between coral branches in search of tiny animals. A dark spot near its tail looks like a second eye.',
    designNote:'Leave gaps in a thicket of staghorn coral so this little hunter can search the branches for food.',
    cost:475, release:22, popularity:70, lifespan:8, maturity:1, breed:.115, foodCost:7,
    size:.153, space:13, spaceEach:4, groupMax:2, terrain:{sand:.39,reef:.61}, foliage:.365, rocks:.84,
    flight:2.51, speed:.745, mixes:community('sixline_wrasse','clownfish','yellow_tang','blue_tang'),
  },
  banggai_cardinal:{
    ...reef, id:'banggai_cardinal', name:'Banggai cardinalfish', plural:'Banggai cardinalfish', latin:'Pterapogon kauderni',
    range:'Shallow bays around the Banggai Islands of Indonesia', status:'EN', diet:'carnivore',
    fact:'The father shelters the eggs in his mouth. He keeps the newly hatched fish there until they can swim away.',
    designNote:'Keep at least four together. Give the school branching corals and a quiet patch of sand beside a plankton spring.',
    cost:765, release:58, popularity:81, lifespan:6, maturity:1, litter:[2,4], breed:.105, foodCost:7,
    size:.15, space:15, spaceEach:2, groupMin:4, groupMax:18, terrain:{sand:.53,reef:.47}, foliage:.292, rocks:.64,
    flight:2.32, speed:.426, mixes:community('banggai_cardinal','pajama_cardinal','mandarinfish','clownfish','blue_tang'),
  },
};
