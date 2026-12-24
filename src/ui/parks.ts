// The two large zoos open as fresh copies. Their portable files are built
// by tools/lakeside.ts and tools/atlas.ts with the regular habitat builders.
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
  highlights: [SpeciesId, SpeciesId];
  description: string;
  start: [number, number, number];
}

export const parks: Park[] = [
  {
    name: 'Lakeside Wildlife Park',
    code: lakeside,
    photo: lakePhoto,
    animals: 133,
    species: 53,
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
    highlights: ['triceratops', 'giraffe'],
    description: 'Follow the big cats through the forest, watch a dolphin show and meet the giants of the fossil trail.',
    start: [62, 113, 25],
  },
];
