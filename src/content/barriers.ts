import type { BarrierId, BarrierDef } from '../core/types.ts';
// view = how well guests see through. expose = how much of the crowd the animal feels. The gap between the two is what research buys.
const b = (id: BarrierId, name: string, cost: number, height: number, strength: number, climbable: boolean, view: number, expose: number, decay: number, blurb: string, x: Partial<BarrierDef> = {}): BarrierDef => ({ id, name, blurb, cost, height, strength, climbable, view, expose, decay, ...x });
export const BARRIERS: Record<BarrierId, BarrierDef> = {
  split_rail: b('split_rail', 'Split rail', 4, 1.3, 22, true, 1, 1, 1.6, 'Cheap and open. Holds calm grazers. Nothing stands between them and the crowd.'),
  chain_link: b('chain_link', 'Chain link', 6, 2.6, 38, true, 0.8, 0.95, 1.2, 'Serviceable and ugly. Anything with hands goes straight over it.'),
  stockade: b('stockade', 'Timber stockade', 8, 2.4, 45, false, 0.05, 0.12, 1.4, 'A solid timber screen. Gives an animal a back wall nobody stands behind.'),
  hedge: b('hedge', 'Hedge and wire', 9, 2, 30, false, 0.15, 0.2, 0.8, 'Clipped hornbeam over a hidden fence. A soft edge that takes the crowd off one side.'),
  steel_mesh: b('steel_mesh', 'Steel mesh', 12, 4, 62, false, 0.75, 0.9, 0.8, 'Tall, tight weave that fingers and claws cannot grip. Holds most cats and apes.'),
  stone_wall: b('stone_wall', 'Stone wall', 16, 3, 72, false, 0, 0.05, 0.3, 'Blocks everything, the view included. Use it for the back of the house.'),
  bamboo_screen: b('bamboo_screen', 'Bamboo screen', 10, 2.6, 34, false, 0.6, 0.25, 1.6, 'Visitors peer through the gaps. The animal barely knows they are there.', { research: 'natural_barriers' }),
  moat: b('moat', 'Sunken moat', 26, 4.2, 80, false, 1, 0.55, 0.2, 'Hagenbeck\'s trick of 1907: a dry ditch sunk out of sight. Nothing blocks the view, and the crowd is kept back.', { research: 'natural_barriers', sunken: true }),
  glass_wall: b('glass_wall', 'Laminated glass', 34, 3.4, 78, false, 0.95, 0.5, 0.5, 'Perfect views at arm\'s length, and it stops the noise. Shy animals still see faces.', { research: 'glasshouse' }),
  electric: b('electric', 'Electric strand', 18, 2.4, 82, false, 0.95, 0.9, 1.8, 'One lesson lasts a lifetime. Needs regular upkeep.', { research: 'heavy_engineering' }),
  heavy_timber: b('heavy_timber', 'Railroad-tie wall', 24, 3, 92, false, 0.55, 0.7, 0.5, 'Bolted railroad ties with gaps between. Made for animals that lean on things.', { research: 'heavy_engineering' }),
  rampart: b('rampart', 'Concrete rampart', 60, 6.5, 100, false, 0.6, 0.5, 0.2, 'Cast concrete fins, twenty feet high. Rated for things that have not lived for sixty-six million years.', { research: 'mesozoic' }),
  tank_glass: b('tank_glass', 'Tank wall', 48, 5, 96, false, 0.95, 0.45, 0.3, 'Structural acrylic in a steel frame. Close the loop with nothing else and it fills with water.', { research: 'saltwater', tank: true }),
};
