import type { SpeciesDef } from '../core/types.ts';
import type { WaterlifeId } from './ids.ts';

// Animals whose exhibit is mostly water and its edge. As in the main collection, ages and group sizes use the compressed game calendar.
export const WATERLIFE: Record<WaterlifeId, SpeciesDef> = {
  platypus: {
    id: 'platypus', name: 'Platypus', plural: 'Platypuses', latin: 'Ornithorhynchus anatinus', group: 'land',
    biome: 'wetland', range: 'Rivers and creeks of eastern Australia and Tasmania', status: 'NT', diet: 'insectivore',
    fact: 'A platypus dives with its eyes and ears shut. Its bill can feel the tiny electric signals that shrimps and insect larvae give off.',
    designNote: 'Dig a wide creek with soft, shady banks and a den to rest in. Guests see it best where the water is shallow.',
    cost: 1720, release: 41, popularity: 89, babyAppeal: 2.4, lifespan: 16, maturity: 2, gestation: 1, litter: [1, 3], breed: 0.074, research: 'forest_floor',
    size: 0.166, space: 17, spaceEach: 7, groupMin: 1, groupMax: 4,
    terrain: { fresh: 0.47, mud: 0.21, woodland: 0.18, lawn: 0.14 }, foliage: 0.26, rocks: 0.36, relief: 0,
    shelter: ['den'], coldHardy: true, heatHardy: false, water: 'swim', flight: 4.9, force: 8, jump: 0.2, climbs: false, danger: 0,
    prey: [], mixes: ['wallaby', 'wombat'], foodCost: 27, speed: 0.4,
  },
  pelican: {
    id: 'pelican', name: 'Great white pelican', plural: 'Great white pelicans', latin: 'Pelecanus onocrotalus', group: 'land',
    biome: 'wetland', range: 'Lakes and deltas from southeastern Europe to southern Africa', status: 'LC', diet: 'piscivore',
    fact: 'Great white pelicans fish as a team. They swim in a horseshoe, push the fish together and dip their bills at the same moment.',
    designNote: 'Give a flock a wide, open pond and a sandy bank. Their flight feathers are trimmed, so they stay on the ground.',
    cost: 640, release: 21, popularity: 71, babyAppeal: 1.72, lifespan: 30, maturity: 3, gestation: 1, litter: [1, 2], breed: 0.112, research: 'forest_floor',
    size: 0.4, space: 24, spaceEach: 3, groupMin: 5, groupMax: 16,
    terrain: { fresh: 0.5, sand: 0.2, mud: 0.17, lawn: 0.13 }, foliage: 0.12, rocks: 0.14, relief: 0,
    shelter: ['open', 'heated'], coldHardy: false, heatHardy: true, water: 'swim', flight: 3.4, force: 11, jump: 0.7, climbs: false, danger: 0,
    prey: [], mixes: ['flamingo', 'crowned_crane','australian_pelican'], foodCost: 24, speed: 0.45,
  },
  leafy_seadragon: {
    id: 'leafy_seadragon', name: 'Leafy seadragon', plural: 'Leafy seadragons', latin: 'Phycodurus eques', group: 'marine',
    biome: 'coast', range: 'Kelp and seagrass along the southern coast of Australia', status: 'LC', diet: 'carnivore',
    fact: 'The leaves are only a disguise. Small see-through fins on the neck and back do the swimming, so it seems to drift like seaweed.',
    designNote: 'Plant kelp in thick clumps with open sand between them. Unlike a seahorse, it cannot hold on with its tail.',
    cost: 1880, release: 47, popularity: 86, babyAppeal: 2.16, lifespan: 9, maturity: 2, gestation: 2, litter: [3, 6], breed: 0.098, research: 'kelp_forest',
    size: 0.18, space: 16, spaceEach: 4, groupMin: 2, groupMax: 8,
    terrain: { sand: 0.37, reef: 0.63 }, foliage: 0.37, rocks: 0.72, relief: 0,
    shelter: [], coldHardy: true, heatHardy: true, water: 'aquatic', salinity: 'salt', flight: 4.6, force: 3, jump: 0, climbs: false, danger: 0,
    prey: [], mixes: [], foodCost: 19, speed: 0.2,
  },
};
