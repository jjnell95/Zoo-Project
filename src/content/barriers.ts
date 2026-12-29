import { TANK_DEPTH, type BarrierId, type BarrierDef } from '../core/types.ts';
// view = how well guests see through. expose = how much of the crowd a shy animal feels. The gap between the two is what research buys.
const b = (id: BarrierId, name: string, cost: number, height: number, strength: number, climbable: boolean, view: number, expose: number, decay: number, blurb: string, x: Partial<BarrierDef> = {}): BarrierDef => ({ id, name, blurb, cost, height, strength, climbable, view, expose, decay, ...x });
export const BARRIERS: Record<BarrierId, BarrierDef> = {
  chain_link: b('chain_link', 'Chain link fence', 6, 2.6, 38, true, 0.8, 0.95, 1.2, 'A good first fence. Easy to see through, but climbers can get over it.'),
  split_rail: b('split_rail', 'Post and rope fence', 4, 1.3, 22, true, 1, 1, 1.6, 'Low and cheap, with a perfect view. Only for calm animals that do not jump.'),
  stockade: b('stockade', 'Wooden slat fence', 8, 2.4, 45, false, 0.05, 0.12, 1.4, 'Solid boards. Guests cannot see through it, so use it along the back.'),
  hedge: b('hedge', 'Hedge', 9, 2, 30, false, 0.15, 0.2, 0.8, 'A green hedge with a fence hidden inside. Hard to see through.'),
  bamboo_screen: b('bamboo_screen', 'Bamboo fence', 10, 2.6, 34, false, 0.6, 0.25, 1.6, 'Guests peek through the gaps. Shy animals hardly notice them.', { research: 'natural_barriers' }),
  steel_mesh: b('steel_mesh', 'Iron bar fence', 12, 4, 62, false, 0.75, 0.9, 0.8, 'Tall iron bars that no animal can climb. Great for big cats and apes.'),
  stone_wall: b('stone_wall', 'Stone wall', 16, 3, 72, false, 0, 0.05, 0.3, 'Very strong, but nobody can see over it.'),
  electric: b('electric', 'Electric fence', 18, 2.4, 82, false, 0.95, 0.9, 1.8, 'Animals learn to stay away from it. Clear views, but it needs repairs often.', { research: 'heavy_engineering' }),
  concrete_wall: b('concrete_wall', 'Concrete wall', 20, 3.2, 84, false, 0, 0.05, 0.15, 'Plain, tough and almost never needs repairs. Guests cannot see over it.', { research: 'glasshouse' }),
  heavy_timber: b('heavy_timber', 'Log fence', 24, 3, 92, false, 0.55, 0.7, 0.5, 'Thick logs with gaps to look through. Strong enough for an elephant.', { research: 'heavy_engineering' }),
  moat: b('moat', 'Moat', 26, 4.2, 80, false, 1, 0.55, 0.2, 'An open view across a dry ditch. Some animals can jump it or overpower its banks. Check the species in Habitats.', { research: 'natural_barriers', sunken: true }),
  glass_wall: b('glass_wall', 'Glass panel wall', 34, 3.4, 78, false, 0.95, 0.5, 0.5, 'Guests can stand nose to nose with the animals.', { research: 'glasshouse' }),
  tank_glass: b('tank_glass', 'Aquarium glass', 48, 5, 96, false, 0.95, 0.45, 0.3, 'Put it all the way around and it fills with water for ocean animals.', { research: 'saltwater', tank: true }),
  rock_bluff: b('rock_bluff', 'Rock bluff', 32, 4.6, 89, false, 0, 0.04, 0.22, 'Overhanging ledges hide the back of the habitat from guests. Pair with a viewing window.', { research: 'natural_barriers' }),
  reinforced_glass: b('reinforced_glass', 'Reinforced glass', 47, 4.5, 90, false, 0.98, 0.4, 0.38, 'Tall, smooth panels for a clear view of big cats and other strong climbers.', { research: 'glasshouse' }),
  rampart: b('rampart', 'Dinosaur fence', 60, 6.5, 100, false, 0.6, 0.5, 0.2, 'Giant steel posts and heavy cable. The only fence that stops a T. rex.', { research: 'mesozoic' }),
  panorama: b('panorama', 'Panoramic acrylic', 69, 5, 96, false, 1, 0.34, 0.24, 'Bonded clear panels give an uninterrupted view from the gravel to the surface.', { research: 'saltwater', tank: true }),
  porthole: b('porthole', 'Brass porthole', 62, 5, 96, false, 0.7, 0.2, 0.26, 'A tall, round-ended window. The frame shelters the edges from the crowd.', { research: 'saltwater', tank: true }),
  reef_wall: b('reef_wall', 'Coral drop-off', 74, 5, 96, false, 0, 0.03, 0.19, 'A solid limestone face dotted with shelves of coral. Leave windows along the path.', { research: 'saltwater', tank: true }),
  basalt_wall: b('basalt_wall', 'Basalt coast', 60, 5, 96, false, 0, 0.03, 0.15, 'Dark volcanic columns and ribbons of kelp form a secluded underwater cliff.', { research: 'saltwater', tank: true }),
  root_wall: b('root_wall', 'Mangrove bank', 66, 5, 96, false, 0, 0.03, 0.21, 'Branching roots and trailing leaves line a sheltered, solid riverbank.', { research: 'saltwater', tank: true }),
  glacier_wall: b('glacier_wall', 'Glacier face', 71, 5, 96, false, 0, 0.03, 0.18, 'Blue ice and a shelf of snow hide a solid tank wall. Pair it with clear viewing panels.', { research: 'saltwater', tank: true }),
};

/** Height in world units, including the coping above the water line. */
export const barrierHeight = (id: BarrierId) => BARRIERS[id].tank ? TANK_DEPTH + 0.13 : BARRIERS[id].height * 0.3;
