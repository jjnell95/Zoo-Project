// The tours open fresh copies of portable saves generated with the
// regular habitat builders in tools/canopy.ts, lakeside.ts and atlas.ts.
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
    animals: 133,
    species: 53,
    size: 128,
    highlights: ['river_otter', 'macaw'],
    description: 'Visit the otter pool, cross the lake to Kingfisher Island or catch a harbor seal show.',
    start: [63, 105, 26],
  },
  {
    name: 'Atlas Gardens',
    code: atlas,
    photo: atlasPhoto,
    animals: 321,
    species: 128,
    size: 128,
    highlights: ['triceratops', 'giraffe'],
    description: 'Follow the big cats through the forest, watch a dolphin show and meet the giants of the fossil trail.',
    start: [62, 113, 25],
  },
];
