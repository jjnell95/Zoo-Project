import type { SpeciesDef, SpeciesId, BuildingId } from '../core/types.ts';
import type { WILLOW_CLIMBERS } from './ids.ts';

// Animals that live on ropes and boughs. As in the main collection, ages and group sizes use the compressed game calendar.
export const TREETOP_LIFE: Record<typeof WILLOW_CLIMBERS[number], SpeciesDef> = {
  siamang: {
    id: 'siamang', name: 'Siamang', plural: 'Siamangs', latin: 'Symphalangus syndactylus', group: 'land',
    biome: 'rainforest', range: 'Rainforests of Sumatra and the Malay Peninsula', status: 'EN', diet: 'omnivore',
    fact: 'A pair sings together to say where home is. The throat swells up as big as the head, and the song carries for more than a mile.',
    designNote: 'Put up three or more climbing poles, so the ropes make a long route to swing along. Keep a pair and their young.',
    cost: 3100, release: 105, popularity: 88, babyAppeal: 2.4, lifespan: 28, maturity: 3.5, gestation: 4.5, litter: [1, 1], breed: 0.07, research: 'primates',
    size: 0.21, space: 24, spaceEach: 5, groupMin: 2, groupMax: 6,
    terrain: { jungle: 0.78, woodland: 0.14, lawn: 0.08 }, foliage: 0.34, rocks: 0.3, relief: 1,
    shelter: ['heated', 'nest'], coldHardy: false, heatHardy: true, water: 'none', flight: 4.6, force: 20, jump: 2.4, climbs: true, danger: 1,
    prey: [], mixes: ['orangutan'], foodCost: 22, speed: 0.42,
  },
  spider_monkey: {
    id: 'spider_monkey', name: 'Spider monkey', plural: 'Spider monkeys', latin: 'Ateles geoffroyi', group: 'land',
    biome: 'rainforest', range: 'Forests from southern Mexico to Panama', status: 'EN', diet: 'omnivore',
    fact: 'The tail works like a fifth hand. A bare patch near its tip has ridges like a fingerprint, and it can hold up the whole monkey.',
    designNote: 'Give a troop plenty of ropes between poles and strong trees, with a little pool on the ground.',
    cost: 1650, release: 82, popularity: 83, babyAppeal: 2.3, lifespan: 24, maturity: 3, gestation: 4, litter: [1, 1], breed: 0.09, research: 'primates',
    size: 0.17, space: 22, spaceEach: 4, groupMin: 3, groupMax: 12,
    terrain: { jungle: 0.76, woodland: 0.19, fresh: 0.05 }, foliage: 0.36, rocks: 0.2, relief: 1,
    shelter: ['heated', 'nest'], coldHardy: false, heatHardy: true, water: 'drink', flight: 4.4, force: 16, jump: 2.6, climbs: true, danger: 1,
    prey: [], mixes: ['capybara'], foodCost: 17, speed: 0.5,
  },
  golden_lion_tamarin: {
    id: 'golden_lion_tamarin', name: 'Golden lion tamarin', plural: 'Golden lion tamarins', latin: 'Leontopithecus rosalia', group: 'land',
    biome: 'rainforest', range: 'Coastal rainforest near Rio de Janeiro in Brazil', status: 'EN', diet: 'omnivore',
    fact: 'Only a few hundred were once left in the wild. Families from zoos went back to the forest, and now there are thousands.',
    designNote: 'Keep a family together. They race along ropes and leap from pole to pole, so set the poles close to each other.',
    cost: 1280, release: 118, popularity: 85, babyAppeal: 2.4, lifespan: 13, maturity: 1.5, gestation: 2.5, litter: [1, 2], breed: 0.15, research: 'forest_floor',
    size: 0.15, space: 13, spaceEach: 2, groupMin: 2, groupMax: 10,
    terrain: { jungle: 0.8, woodland: 0.15, fresh: 0.05 }, foliage: 0.38, rocks: 0.15, relief: 1,
    shelter: ['nest', 'heated'], coldHardy: false, heatHardy: true, water: 'drink', flight: 3.4, force: 4, jump: 2.1, climbs: true, danger: 0,
    prey: [], mixes: ['two_toed_sloth'], foodCost: 6, speed: 0.55,
  },
  two_toed_sloth: {
    id: 'two_toed_sloth', name: 'Two-toed sloth', plural: 'Two-toed sloths', latin: 'Choloepus didactylus', group: 'land',
    biome: 'rainforest', range: 'Rainforests of northern South America', status: 'LC', diet: 'browser',
    fact: 'It eats, sleeps and has its baby upside down. The fur parts along the belly, so the rain runs right off.',
    designNote: 'One rope between two poles is a whole world to a sloth. Keep the exhibit warm, leafy and calm.',
    cost: 990, release: 30, popularity: 87, babyAppeal: 2.5, lifespan: 26, maturity: 3, gestation: 4.5, litter: [1, 1], breed: 0.08, research: 'forest_floor',
    size: 0.17, space: 12, spaceEach: 5, groupMin: 1, groupMax: 4,
    terrain: { jungle: 0.82, woodland: 0.18 }, foliage: 0.42, rocks: 0.1, relief: 0,
    shelter: ['heated', 'nest'], coldHardy: false, heatHardy: true, water: 'none', flight: 3.1, force: 10, jump: 0.2, climbs: true, danger: 0,
    prey: [], mixes: ['golden_lion_tamarin'], foodCost: 9, speed: 0.2,
  },
};
/** What they like to play with, apart from the climbing poles that are built for them. */
export const TREETOP_TOYS: Partial<Record<BuildingId, SpeciesId[]>> = {
  puzzle_feeder: ['lion_tailed_macaque', 'siamang', 'spider_monkey', 'golden_lion_tamarin'],
  tire_swing: ['lion_tailed_macaque', 'siamang', 'spider_monkey'],
  climbing_frame: ['lion_tailed_macaque', 'siamang', 'spider_monkey', 'golden_lion_tamarin'],
};
