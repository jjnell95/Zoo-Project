import type { EdgingDef, EdgingId } from '../core/types.ts';
/** What can run along the sides of a path. It is there to be looked at: guests, animals and staff take no notice of it. */
export const EDGINGS: Record<EdgingId, EdgingDef> = {
  stone: { id: 'stone', name: 'Stone', cost: 1, hint: 'A row of pale stone blocks' },
  timber: { id: 'timber', name: 'Timber', cost: 1, hint: 'Low logs pegged to the ground' },
  flowers: { id: 'flowers', name: 'Flowers', cost: 3, hint: 'A band of flowers that turns with the seasons' },
  hedge: { id: 'hedge', name: 'Hedge', cost: 3, hint: 'A low clipped hedge' },
  rope: { id: 'rope', name: 'Rope', cost: 2, hint: 'Rope between short wooden posts' },
  lanterns: { id: 'lanterns', name: 'Lanterns', cost: 5, hint: 'Brass lanterns that light the walk after sunset' },
  flags: { id: 'flags', name: 'Flags', cost: 3, hint: 'Strings of colourful pennants on gold-tipped posts' },
  lacquer: { id:'lacquer', name:'Lacquer', cost:6, hint:'Red rails with gold caps and warm lights at dusk' },
};
/** Saved by name, so new ones may go anywhere. The world keeps an index into this list plus one, and 0 for none. */
export const EDGING_IDS = Object.keys(EDGINGS) as EdgingId[];
