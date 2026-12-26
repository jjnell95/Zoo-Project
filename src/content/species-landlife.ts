import type { SpeciesDef } from '../core/types.ts';
import type { LandlifeId } from './ids.ts';

// Four land animals that each reward something the player builds: tall leaves, rocks to peer from, a quiet den and a hot spring.
// As in the main collection, ages and group sizes use the compressed game calendar.
export const LANDLIFE: Record<LandlifeId, SpeciesDef> = {
  gerenuk: {
    id: 'gerenuk', name: 'Gerenuk', plural: 'Gerenuks', latin: 'Litocranius walleri', group: 'land',
    biome: 'savanna', range: 'Dry bushland from the Horn of Africa to northern Tanzania', status: 'NT', diet: 'browser',
    fact: 'It stands straight up on its hind legs to eat, so it reaches leaves that other antelopes cannot. It hardly ever needs to drink.',
    designNote: 'Plant acacias and other trees with leaves up high. Then watch it stand up to eat.',
    cost: 620, release: 26, popularity: 66, babyAppeal: 2.05, lifespan: 12, maturity: 1.5, gestation: 3, litter: [1, 1], breed: 0.15, research: 'grasslands',
    size: 0.37, space: 22, spaceEach: 6, groupMin: 2, groupMax: 8,
    terrain: { savanna: 0.55, redearth: 0.35, sand: 0.1 }, foliage: 0.2, rocks: 0.25, relief: 1,
    shelter: ['open', 'heated'], coldHardy: false, heatHardy: true, water: 'none', flight: 6.2, force: 13, jump: 2.4, climbs: false, danger: 0,
    prey: [], mixes: ['giraffe', 'gazelle', 'kudu', 'ostrich', 'crested_porcupine'], foodCost: 11, speed: 0.82,
  },
  pallas_cat: {
    id: 'pallas_cat', name: 'Pallas\'s cat', plural: 'Pallas\'s cats', latin: 'Otocolobus manul', group: 'land', cat: true,
    biome: 'alpine', range: 'Cold, rocky steppe from Iran and Mongolia to the Himalayas', status: 'LC', diet: 'carnivore',
    fact: 'It is no bigger than a house cat. The thick fur makes it look twice as heavy, and its pupils shrink to dots instead of slits.',
    designNote: 'Scatter rocks and add a cave to peek out from. This shy cat likes stones better than trees.',
    cost: 1180, release: 36, popularity: 84, babyAppeal: 2.4, lifespan: 11, maturity: 1, gestation: 2, litter: [2, 5], breed: 0.1, research: 'cold_country',
    size: 0.165, space: 18, spaceEach: 6, groupMin: 1, groupMax: 2,
    terrain: { scree: 0.45, taiga: 0.2, snow: 0.3, fresh: 0.05 }, foliage: 0.08, rocks: 1.2, relief: 2,
    shelter: ['den'], coldHardy: true, heatHardy: false, water: 'drink', flight: 5.4, force: 9, jump: 1.7, climbs: false, danger: 0,
    prey: ['prairie_dog', 'lorikeet', 'kingfisher', 'leopard_gecko'], mixes: [], foodCost: 11, speed: 0.36,
  },
  crested_porcupine: {
    id: 'crested_porcupine', name: 'African crested porcupine', plural: 'African crested porcupines', latin: 'Hystrix cristata', group: 'land',
    biome: 'savanna', range: 'Italy, North Africa and savannas south to Tanzania', status: 'LC', diet: 'omnivore',
    fact: 'A porcupine cannot shoot its quills. It raises them, shakes the hollow ones on its tail until they rattle, and runs backward.',
    designNote: 'Give the family a cave to share and earth to dig in. Keep the path a little way back.',
    cost: 430, release: 12, popularity: 68, babyAppeal: 2.2, lifespan: 20, maturity: 1.5, gestation: 2, litter: [1, 3], breed: 0.15, research: 'grasslands',
    size: 0.19, space: 14, spaceEach: 4, groupMin: 2, groupMax: 8,
    terrain: { savanna: 0.45, redearth: 0.5, fresh: 0.05 }, foliage: 0.15, rocks: 0.7, relief: 1,
    shelter: ['den', 'heated'], coldHardy: true, heatHardy: true, water: 'drink', flight: 3.4, force: 12, jump: 0.3, climbs: false, danger: 0,
    prey: [], mixes: ['gerenuk', 'meerkat', 'aardvark'], foodCost: 9, speed: 0.44,
  },
  japanese_macaque: {
    id: 'japanese_macaque', name: 'Japanese macaque', plural: 'Japanese macaques', latin: 'Macaca fuscata', group: 'land',
    biome: 'temperate', range: 'Forests and mountains of Honshu, Shikoku and Kyushu in Japan', status: 'LC', diet: 'omnivore',
    fact: 'No other monkey lives so far north. In one snowy valley the troop warms up in hot springs, and a good soak calms them down.',
    designNote: 'Build a hot spring. When it is cold, the whole troop climbs in to soak.',
    cost: 780, release: 16, popularity: 88, babyAppeal: 2.35, lifespan: 25, maturity: 3.5, gestation: 4, litter: [1, 1], breed: 0.11, research: 'cold_country',
    size: 0.16, space: 20, spaceEach: 3, groupMin: 4, groupMax: 16,
    terrain: { woodland: 0.5, lawn: 0.2, scree: 0.25, fresh: 0.05 }, foliage: 0.26, rocks: 0.9, relief: 2,
    shelter: ['open', 'heated'], coldHardy: true, heatHardy: true, water: 'drink', flight: 3.6, force: 20, jump: 2.2, climbs: true, danger: 1,
    prey: [], mixes: ['capybara'], foodCost: 10, speed: 0.44,
  },
};
