// The tours open fresh copies of portable saves generated with the
// regular habitat builders in tools/ including wildwood.ts and willow.ts.
import { openStore } from '../saves.ts';
import { readState } from '../sim/save.ts';
import { STARFALL_FESTIVAL, TITAN_WALK, RIVER_TO_SEA, SPRING_WALK, GARDEN_FESTIVAL_CHALLENGE, COAST_PATROL, QUOKKA_QUEST, SOUTHERN_SKIES_CHALLENGE, tourChallenge, type TourChallenge } from '../sim/tour-challenge.ts';
import type { App } from './app.ts';
import mythicIsles from '../content/mythic-isles.zoo.txt';
import mythicPhoto from './art/mythic-isles.webp';
import thunderBasin from '../content/thunder-basin.zoo.txt';
import thunderPhoto from './art/thunder-basin.webp';
import giantRiver from '../content/giant-river.zoo.txt';
import riverPhoto from './art/giant-river.webp';
import blossomValley from '../content/blossom-valley.zoo.txt';
import blossomPhoto from './art/blossom-valley.webp';
import auroraSound from '../content/aurora-sound.zoo.txt';
import auroraPhoto from './art/aurora-sound.webp';
import canyonCreek from '../content/canyon-creek.zoo.txt';
import canyonPhoto from './art/canyon-creek.webp';
import whaleCoast from '../content/whale-coast.zoo.txt';
import whalePhoto from './art/whale-coast.webp';
import emeraldIsles from '../content/emerald-isles.zoo.txt';
import emeraldPhoto from './art/emerald-isles.webp';
import lodge from '../content/coast-redwood.zoo.txt';
import lodgePhoto from './art/coast-redwood.webp';
import wild from '../content/wild-encounters.zoo.txt';
import wildPhoto from './art/wild-encounters.webp';
import andes from '../content/andean-gardens.zoo.txt';
import andesPhoto from './art/andean-gardens.webp';
import skies from '../content/southern-skies.zoo.txt';
import skiesPhoto from './art/southern-skies.webp';
import lantern from '../content/lantern-bay.zoo.txt';
import lanternPhoto from './art/lantern-bay.webp';
import pond from '../content/millpond.zoo.txt';
import pondPhoto from './art/millpond.webp';
import tide from '../content/tidewater.zoo.txt';
import tidePhoto from './art/tidewater.webp';
import bay from '../content/redwood-bay.zoo.txt';
import bayPhoto from './art/redwood-bay.webp';
import glen from '../content/glen.zoo.txt';
import glenPhoto from './art/glen.webp';
import wildwood from '../content/wildwood.zoo.txt';
import wildwoodPhoto from './art/wildwood.webp';
import willow from '../content/willow.zoo.txt';
import willowPhoto from './art/willow.webp';
import coast from '../content/coast.zoo.txt';
import coastPhoto from './art/coast.webp';
import shores from '../content/shores.zoo.txt';
import shorePhoto from './art/shores.webp';
import canopy from '../content/canopy.zoo.txt';
import canopyPhoto from './art/canopy.webp';
import lakeside from '../content/lakeside.zoo.txt';
import atlas from '../content/atlas-gardens.zoo.txt';
import lakePhoto from './art/lakeside.webp';
import atlasPhoto from './art/atlas.webp';
import type { SpeciesId } from '../core/types.ts';

export interface Park {
  name: string;
  code: string;
  photo: string;
  animals: number;
  species: number;
  size: number;
  highlights: [SpeciesId, SpeciesId];
  description: string;
  start: [number, number, number];
  design?: boolean;
  challenge?: TourChallenge;
}

/** Read the actual brush drawing from a new copy. No running park or
 * saved design is replaced when opening the landscape in Custom zoo. */
export async function parkLandscape(park:Park) {
  const {state}=readState(await openStore().unpack(park.code));
  if(!state.design)throw Error('This park has no editable landscape.');
  return state.design;
}

// The same fresh copy opens from the front cover and from Zoo tours.
// A late decompression must never replace a different zoo the player chose.
export async function openTour(app:App,p:Park,mode:'visit'|'edit'|'challenge',current:()=>boolean,loaded:()=>void,close?:()=>void){
  const game=app.game;
  const code=mode==='challenge'&&p.challenge?await tourChallenge(p.code,p.challenge):p.code;
  if(!current())return;
  const r=await game.importCode(code,mode==='edit'?'edit':undefined,false,current);
  if(!r.ok)throw Error(r.reason??'That zoo could not be opened.');
  close?.();
  if(mode!=='edit')game.setSpeed(1);
  loaded();
  const [x,y,span]=p.start;
  game.view.focus(x,y,span*Math.min(1,Math.max(.66,app.root.clientWidth/900)));
  return true;
}

export const whalePark:Park={
  name:'Whale Coast',code:whaleCoast,photo:whalePhoto,
  animals:21,species:9,size:72,highlights:['right_whale','sumatran_tiger'],
  description:'Watch four kinds of whale, walk beneath makos and great hammerheads, then look for a tiger cub at the edge of the forest.',
  start:[35,56,20],design:true,challenge:COAST_PATROL,
};
export const islandPark:Park={
  name:'Emerald Isles',code:emeraldIsles,photo:emeraldPhoto,
  animals:52,species:12,size:64,highlights:['quokka','irrawaddy'],
  description:'Meet a quokka family, walk through two aviaries and dive into the reef tunnels. Ride the manta gliders beside Pearl Inlet.',
  start:[11,49,18],design:true,challenge:QUOKKA_QUEST,
};

export const mythicPark:Park={
  name:'Mythic Isles',code:mythicIsles,photo:mythicPhoto,
  animals:22,species:8,size:72,highlights:['dragon','kraken'],
  description:'Cross the castle lagoon to see a dragon breathe fire, count the hydra’s heads and walk beneath a kraken.',
  start:[34,33,18],design:true,challenge:STARFALL_FESTIVAL,
};
export const thunderPark:Park={
  name:'Thunder Basin',code:thunderBasin,photo:thunderPhoto,
  animals:14,species:6,size:72,highlights:['dreadnoughtus','regaliceratops'],
  description:'Follow a fossil trail to the giants of Titan Grove. Look down from six raised boardwalks at the armored backs and feathered tails below.',
  start:[19,18,12],design:true,challenge:TITAN_WALK,
};
export const riverPark:Park={
  name:'Giant River',code:giantRiver,photo:riverPhoto,
  animals:20,species:6,size:64,highlights:['forest_elephant','giant_oarfish'],
  description:'Trace a river from a family of forest elephants to the deep ocean. Watch a basking shark feed and a giant oarfish rise from the depths.',
  start:[18,14,13],design:true,challenge:RIVER_TO_SEA,
};

export const blossomPark:Park={
  name:'Blossom Valley',code:blossomValley,photo:blossomPhoto,
  animals:47,species:8,size:64,highlights:['red_crowned_crane','koi'],
  description:'Cross red bridges to a cherry grove. Watch a crane duet, follow the golden monkeys into the treetops and walk beneath schools of koi.',
  start:[33,32,19],design:true,challenge:SPRING_WALK,
};

export const auroraPark:Park={
  name:'Aurora Sound',code:auroraSound,photo:auroraPhoto,
  animals:10,species:3,size:56,highlights:['bowhead_whale','irish_elk'],
  description:'Walk beneath a bowhead and her calf, then follow a boardwalk over the sound to Irish elk and Elasmotherium.',
  start:[28,23,33],design:true,
};

export const canyonPark:Park={
  name:'Canyon Creek',code:canyonCreek,photo:canyonPhoto,
  animals:15,species:4,size:40,highlights:['bobcat','ringtail'],
  description:'Follow the paw prints across two bridges. Spot a bobcat kitten on the bluff, meet the ringtails and catch a talk beside the jackrabbits.',
  start:[17,24,21],design:true,
};

export const parks: Park[] = [
  mythicPark,thunderPark,riverPark,blossomPark,auroraPark,whalePark,islandPark,canyonPark,
  {
    name:'Andean Gardens',
    code:andes,
    photo:andesPhoto,
    animals:31,
    species:6,
    size:56,
    highlights:['chilean_flamingo','south_american_sea_lion'],
    description:'Take two trails from mountain ledges to a flamingo lagoon. Explore the glasshouse, visit a tide lab and watch the zookeepers feed the animals.',
    start:[31,36,24],
    challenge:GARDEN_FESTIVAL_CHALLENGE,
    design:true,
  },
  {
    name: 'Southern Skies',
    code: skies,
    photo: skiesPhoto,
    animals: 29,
    species: 8,
    size: 56,
    highlights: ['guanaco','patagonian_mara'],
    description: 'Meet five Patagonian families. Play the ranger quiz, collect wildlife prints and grow the crowd with Park office.',
    start: [29,32,25],
    design: true,
    challenge: SOUTHERN_SKIES_CHALLENGE,
  },
  {
    name: 'Wild Encounters',
    code: wild,
    photo: wildPhoto,
    animals: 25,
    species: 8,
    size: 64,
    highlights: ['tufted_capuchin','humboldt_penguin'],
    description: 'Cross a lorikeet aviary, join a giraffe feeding and explore the forest trail. Beyond the river, watch Quetzalcoatlus soar.',
    start: [32,39,21],
    design: true,
  },
  {
    name: 'Coast Redwood Lodge',
    code:lodge,
    photo:lodgePhoto,
    animals:9,
    species:2,
    size:56,
    highlights:['elk','black_bear'],
    description:'Watch elk from the dining terrace and cross Fern Creek to a sheltered bear hide. Edit the whole lodge district from the Workshop.',
    start:[19,28,22],
    design:true,
  },
  {
    name: 'Lantern Bay Zoo',
    code: lantern,
    photo: lanternPhoto,
    animals: 22,
    species: 9,
    size: 40,
    highlights: ['emperor_angelfish', 'red_panda'],
    description: 'Walk through two coral reefs, ride Balloon safari and cross the brook to meet a red panda cub, giant otters and beavers.',
    start: [20, 23, 23],
    design: true,
  },
  {
    name: 'Tidewater Gardens',
    code: tide,
    photo: tidePhoto,
    animals: 80,
    species: 27,
    size: 96,
    highlights: ['spinner_dolphin','hawksbill'],
    description: 'Stage a monthly dolphin show and three feeding talks. Explore planted reefs, a fur seal beach and a flooded forest, then copy a favourite habitat.',
    start: [48, 65, 22],
    design: true,
  },
  {
    name: 'Millpond Gardens',
    code: pond,
    photo: pondPhoto,
    animals: 70,
    species: 16,
    size: 56,
    highlights: ['black_necked_swan','mallard'],
    description: 'Follow a family of swans, watch mergansers dive and join four feeding talks. Copy a pair of ponds to start your own wetland walk.',
    start: [41, 12, 17],
    design: true,
  },
  {
    name: 'Wildwood Reserve',
    code: wildwood,
    photo: wildwoodPhoto,
    animals: 49,
    species: 15,
    size: 72,
    highlights: ['moose', 'scottish_wildcat'],
    description: 'Follow the river from the moose pond to Scottish wildcats and African crested porcupines. Four biomes share the same valley.',
    start: [44.5, 55, 20],
    design: true,
  },
  {
    name: 'Redwood Bay',
    code: bay,
    photo: bayPhoto,
    animals: 68,
    species: 30,
    size: 96,
    highlights: ['walrus', 'amur_leopard'],
    description: 'Walk from a walrus beach and a coral reef to two rhino glades and a ridge above the redwoods.',
    start: [47, 70, 22],
    design: true,
  },
  {
    name: 'Willow Bend Zoo',
    code: willow,
    photo: willowPhoto,
    animals: 130,
    species: 24,
    size: 104,
    highlights: ['japanese_macaque', 'pelican'],
    description: 'Cross the lake on a boardwalk, meet giant otters and pelicans, and follow four waterfalls up to a hot spring full of macaques.',
    start: [53, 75, 32],
  },
  {
    name: 'Fossil Coast',
    code: coast,
    photo: coastPhoto,
    animals: 83,
    species: 32,
    size: 120,
    highlights: ['yutyrannus', 'archelon'],
    description: 'Walk from a glacier to the tide pools. Find twelve new dinosaurs west of the river and twelve ancient sea creatures to the east. Baboons, boobies and elephant seals line the south walk.',
    start: [46, 15, 19],
  },
  {
    name: 'Wild Shores',
    code: shores,
    photo: shorePhoto,
    animals: 79,
    species: 36,
    size: 112,
    highlights: ['blue_whale', 'red_river_hog'],
    description: 'Meet a blue whale, watch the dolphins perform and follow the river inland to the cobra house and the mountain goats.',
    start: [56, 71, 22],
  },
  {
    name: 'Canopy Bird Park',
    code: canopy,
    photo: canopyPhoto,
    animals: 31,
    species: 14,
    size: 64,
    highlights: ['hyacinth', 'great_grey_owl'],
    description: 'Cross the lagoon and visit Owl Ridge. Open Flight in the Park guide to follow a bird from branch to branch.',
    start: [32, 50, 19],
  },
  {
    name: 'Lakeside Wildlife Park',
    code: lakeside,
    photo: lakePhoto,
    animals: 142,
    species: 57,
    size: 128,
    highlights: ['river_otter', 'macaw'],
    description: 'Watch siamangs swing along the Treetop Walk, cross the lake to Kingfisher Island or catch a harbor seal show.',
    start: [63, 105, 26],
  },
  {
    name: 'Atlas Gardens',
    code: atlas,
    photo: atlasPhoto,
    animals: 383,
    species: 152,
    size: 128,
    highlights: ['triceratops', 'giraffe'],
    description: 'Follow the big cats through the forest, watch a dolphin show and meet the giants of the fossil trail.',
    start: [62, 113, 25],
  },
  {
    name: 'The Hidden Glen',
    code: glen,
    photo: glenPhoto,
    animals: 8,
    species: 4,
    size: 40,
    highlights: ['jackalope', 'nessie'],
    description: 'Explore a valley of folklore. Find the jackalope and Sasquatch, meet a yeti and watch for Nessie at the surface.',
    start: [21, 17, 27],
    design: true,
  },
];
