// The paint shop: the cans of paint, the ready-made zoo colors, and which color everything wears. For show only: nothing in the sim asks.
import type { BarrierId, BuildingId, BuildingRole, Building, Coat, GameState, PaintId, SchemeId, ZooColors } from '../core/types.ts';
import { BUILDINGS } from './buildings.ts';

/** Bright, but all of one family: about as strong as the grass is green, so that any two stand well side by side, in June and in the snow. New ones go at the end. */
export const PAINTS: Record<PaintId, { name: string; hex: string }> = {
  poppy: { name: 'Poppy red', hex: '#D5382C' }, brick: { name: 'Brick', hex: '#A4452F' }, tangerine: { name: 'Tangerine', hex: '#DB7530' }, sunflower: { name: 'Sunflower', hex: '#F4BA2D' },
  cream: { name: 'Cream', hex: '#F7E8C3' }, leaf: { name: 'Leaf green', hex: '#7FB23E' }, pine: { name: 'Pine green', hex: '#2C6A40' }, mint: { name: 'Mint', hex: '#8FD0B2' }, teal: { name: 'Teal', hex: '#1C8F8B' },
  sky: { name: 'Sky blue', hex: '#7DC2E6' }, ocean: { name: 'Ocean blue', hex: '#3A7FBB' }, navy: { name: 'Navy', hex: '#2D4870' }, grape: { name: 'Grape', hex: '#774CAB' }, lilac: { name: 'Lilac', hex: '#B79CDA' },
  rose: { name: 'Rose', hex: '#E76F99' }, cocoa: { name: 'Cocoa', hex: '#7B4C30' }, storm: { name: 'Storm gray', hex: '#5A6970' }, snow: { name: 'Snow white', hex: '#F7F6F0' },
  fir: {name:'Dark fir',hex:'#27433C'}, honey:{name:'Linden honey',hex:'#DBAC70'},
};
export const PAINT_IDS = Object.keys(PAINTS) as PaintId[];

/** A scheme has three pairs and deals them out by what a building is for, so that a row of stands has some rhythm to it. Whatever is not named here takes the second. */
const TURN: Partial<Record<BuildingRole, 0 | 1 | 2>> = { food: 0, house: 0, show: 0, entrance: 0, shop: 2, ride: 2, teach: 2 };
/** Main and accent for the three. */
type Trio = readonly [readonly [PaintId, PaintId], readonly [PaintId, PaintId], readonly [PaintId, PaintId]];
export const SCHEMES: Record<SchemeId, { name: string; blurb: string; pairs: Trio }> = {
  safari: { name: 'Safari lodge', blurb: 'Baked earth, warm cream and a touch of sun.', pairs: [['brick', 'cream'], ['pine', 'sunflower'], ['tangerine', 'cocoa']] },
  jungle: { name: 'Rainforest', blurb: 'Deep greens with flashes of parrot yellow.', pairs: [['pine', 'sunflower'], ['leaf', 'cream'], ['teal', 'tangerine']] },
  harbor: { name: 'By the sea', blurb: 'Blue, white and a bright sail or two.', pairs: [['ocean', 'snow'], ['navy', 'sky'], ['teal', 'sunflower']] },
  fair: { name: 'Sunny fair', blurb: 'Red, gold and blue, like a day at the fair.', pairs: [['poppy', 'sunflower'], ['ocean', 'sunflower'], ['sunflower', 'poppy']] },
  candy: { name: 'Candy shop', blurb: 'Rose, mint and lilac.', pairs: [['rose', 'snow'], ['mint', 'rose'], ['lilac', 'sunflower']] },
  autumn: { name: 'Fall leaves', blurb: 'Tangerine, gold and cocoa.', pairs: [['tangerine', 'cocoa'], ['sunflower', 'brick'], ['brick', 'sunflower']] },
  royal: { name: 'Royal garden', blurb: 'Grape and navy, trimmed in gold.', pairs: [['grape', 'sunflower'], ['navy', 'cream'], ['lilac', 'grape']] },
  frost: { name: 'Winter lodge', blurb: 'Ice blue and navy, with the northern lights over them.', pairs: [['sky', 'snow'], ['navy', 'snow'], ['lilac', 'navy']] },
  blossom: { name: 'Blossom Valley', blurb: 'Red lacquer, pale paper and fir green with touches of honey.', pairs: [['poppy','cream'],['fir','honey'],['rose','fir']] },
};
export const SCHEME_IDS = Object.keys(SCHEMES) as SchemeId[];

/** Buildings with something to paint. src/render/models-paint.ts says what. */
export const PAINTED = [
  'entrance', 'snack_kiosk', 'soda_fountain', 'popcorn_cart', 'ice_cream_cart', 'cafeteria', 'restroom', 'picnic_table', 'gift_shop', 'balloon_cart',
  'show_stadium', 'carousel', 'education_pavilion', 'info_booth', 'overlook_deck', 'bin', 'flag_pole', 'ferris_wheel', 'turtle_twirl', 'playground', 'splash_pad', 'reef_tunnel', 'fossil_pit', 'butterfly_dome', 'touch_pool',
  'rainforest_cafe', 'pizza_stand', 'pretzel_cart', 'lemonade', 'coffee', 'photo_booth', 'face_paint', 'gazebo', 'family_room', 'trail_sign', 'wildlife_express', 'petting_farm', 'fossil_store', 'cotton_candy', 'lighthouse', 'tree_house',
  'taco_truck', 'noodle_house', 'smoothie', 'fish_chips', 'safari_hats', 'umbrella_cart', 'sponsor', 'picnic_pavilion', 'washrooms', 'swan_lake', 'nursery', 'pan_mine', 'encounter', 'high_walk',
  'balloon_safari', 'panda_buns', 'track_lab',
  'valley_market','spring_washrooms','orchid_court','cloud_glasshouse','tide_lab',
  'wildlife_studio', 'ranger_club', 'steppe_kitchen','cedar_terrace','cedar_hide',
  'whale_watch','predator_hide','manta_gliders','coconut_cafe','bench','lamp','drinking_fountain','viewing_blind',
  'orchard_cart', 'trail_lodge', 'coral_nursery', 'fossil_gallery', 'forest_table', 'refill_station', 'mist_arch',
  'keeper_station', 'vet_hospital', 'research_lab', 'compost', 'filtration_plant', 'exhibit_sign', 'welcome_arch',
] as const satisfies readonly BuildingId[];
export type Painted = typeof PAINTED[number];
const painted = new Set<string>(PAINTED);
const single = new Set<BuildingId>(['bench','lamp','soda_fountain', 'rainforest_cafe', 'restroom', 'bin', 'touch_pool', 'picnic_pavilion', 'washrooms', 'pan_mine', 'vet_hospital', 'research_lab', 'compost']);
/** Does it have a second color to choose? */
export const hasAccent = (def: BuildingId) => !single.has(def);
export const paintable = (def: BuildingId): def is Painted => painted.has(def);
/** Fences that can be stained or painted, whole exhibits at a time. Stone, hedge, bamboo and moat stay as nature made them. */
export const STAINED = ['chain_link', 'split_rail', 'stockade', 'steel_mesh', 'electric', 'concrete_wall', 'heavy_timber', 'glass_wall', 'tank_glass', 'panorama', 'porthole', 'rampart', 'reinforced_glass'] as const satisfies readonly BarrierId[];
export type Stained = typeof STAINED[number];
const stained = new Set<string>(STAINED);
export const stainable = (id: BarrierId): id is Stained => stained.has(id);

const own = (o: object, k: unknown): boolean => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export const isPaint = (v: unknown): v is PaintId => own(PAINTS, v);
export const isColors = (v: unknown): v is ZooColors => own(SCHEMES, v) || (Array.isArray(v) && v.length === 2 && v.every(isPaint));
/** null in a coat follows the zoo, 'own' is how it was built. */
export const isCoat = (v: unknown): v is Coat => Array.isArray(v) && v.length === 2 && v.every(x => x === null || x === 'own' || isPaint(x));

/** What the zoo's colors come to on this kind of building: main and accent, or null for the colors it was built in. */
export function zooCoat(colors: ZooColors | undefined, def: BuildingId): readonly [PaintId | null, PaintId | null] {
  if (!colors) return [null, null];
  return typeof colors === 'string' ? SCHEMES[colors].pairs[TURN[BUILDINGS[def].role] ?? 1] : colors;
}
/** The two colors a building wears now. null: the one it was built in. */
export function coatOf(s: Pick<GameState, 'colors'>, b: Pick<Building, 'def' | 'paint'>): [PaintId | null, PaintId | null] {
  if (!paintable(b.def)) return [null, null];
  const zoo = zooCoat(s.colors, b.def), pick = (i: 0 | 1) => { const p = b.paint?.[i] ?? null; return p === 'own' ? null : p ?? zoo[i]; };
  return [pick(0), pick(1)];
}
/** The same coat without the parts that say nothing, or undefined when that is all of it. */
export const tidyCoat = (c: Coat | null | undefined): Coat | undefined => (c && (c[0] || c[1]) ? [c[0], c[1]] : undefined);
