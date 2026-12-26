// The tours open fresh copies of portable saves generated with the
// regular habitat builders in tools/willow.ts, coast.ts, shores.ts, canopy.ts, lakeside.ts and atlas.ts.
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
}

export const parks: Park[] = [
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
    animals: 68,
    species: 29,
    size: 120,
    highlights: ['yutyrannus', 'archelon'],
    description: 'Walk from a glacier to the tide pools. Find twelve new dinosaurs west of the river and twelve ancient sea creatures to the east.',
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
    animals: 29,
    species: 13,
    size: 64,
    highlights: ['hyacinth', 'snowy_owl'],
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
];
