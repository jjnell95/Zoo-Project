// Architectural parts all fit the original footprint and front door.
import type { BuildingId, Facade, PaintId } from '../core/types.ts';
import { cleanText } from '../core/text.ts';

export const WORKSHOP = [
  'entrance', 'gift_shop', 'snack_kiosk', 'soda_fountain', 'cafeteria', 'restroom', 'info_booth',
  'education_pavilion', 'rainforest_cafe', 'pizza_stand', 'lemonade', 'coffee', 'photo_booth', 'face_paint',
  'family_room', 'fossil_store', 'noodle_house', 'smoothie', 'fish_chips', 'safari_hats', 'sponsor',
  'wildlife_studio', 'ranger_club', 'steppe_kitchen', 'valley_market', 'spring_washrooms', 'tide_lab',
  'orchard_cart', 'trail_lodge', 'coral_nursery', 'fossil_gallery',
  'washrooms', 'nursery', 'keeper_station', 'vet_hospital', 'research_lab',
] as const satisfies readonly BuildingId[];
const types = new Set<BuildingId>(WORKSHOP);
export const canDesign = (def: BuildingId) => types.has(def);
export const SIGN_LIMIT = 32;
export const ROOFS = {
  gable: 'Gable', hip: 'Hipped', thatch: 'Thatch', pagoda: 'Pagoda', terrace: 'Terrace', vault: 'Barrel vault',
};
export const WALLS = {
  boards: 'Clapboard', brick: 'Red brick', stucco: 'Stucco', stone: 'Fieldstone', logs: 'Log cabin', bamboo: 'Bamboo', cedar:'Cedar & stone',
};
export const SHADES = {
  bare: 'Open', stripes: 'Stripes', porch: 'Porch', vine: 'Grapevine', scallop: 'Scallops',
};
export const TOPS = {
  bare: 'Plain', flags: 'Pennants', clock: 'Clock', cupola: 'Cupola', chimney: 'Chimney', paw: 'Paw crest',
};
export interface Style { name: string; facade: Facade; paint: [PaintId, PaintId] }
function style(name: string, main: PaintId, accent: PaintId, roof: Facade['roof'], walls: Facade['walls'], shade: Facade['shade'], top: Facade['top'], flowers = true, lights = true): Style {
  return { name, facade: { roof, walls, shade, top, flowers, lights, sign: '' }, paint: [main, accent] };
}
export const REDWOOD_STYLE=style('Redwood lodge','fir','honey','gable','cedar','porch','bare');
export const STYLES: readonly Style[] = [
  style('Park lodge', 'pine', 'cream', 'gable', 'logs', 'porch', 'paw'),
  style('Seaside', 'ocean', 'snow', 'hip', 'boards', 'stripes', 'flags'),
  style('Savanna', 'sunflower', 'brick', 'thatch', 'stucco', 'porch', 'paw', false),
  style('Rose garden', 'brick', 'cream', 'terrace', 'stone', 'vine', 'bare'),
  style('Jade pavilion', 'teal', 'poppy', 'pagoda', 'bamboo', 'bare', 'cupola'),
  style('Old town', 'navy', 'sunflower', 'hip', 'brick', 'scallop', 'clock'),
  style('Conservatory', 'mint', 'pine', 'vault', 'stone', 'bare', 'bare'),
  style('Carnival', 'poppy', 'sunflower', 'vault', 'boards', 'stripes', 'flags', false),
  style('Alpine', 'brick', 'pine', 'gable', 'stone', 'bare', 'chimney'),
  style('Citrus grove', 'tangerine', 'teal', 'terrace', 'stucco', 'scallop', 'cupola'),
  style('Orchid house', 'grape', 'rose', 'pagoda', 'stucco', 'vine', 'bare'),
  style('Island hut', 'cocoa', 'mint', 'thatch', 'bamboo', 'bare', 'flags', true, false),
  REDWOOD_STYLE,
];
const fits = (list: object, key: unknown) => typeof key === 'string' && Object.hasOwn(list, key);
export function isFacade(value: unknown): value is Facade {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 7) return false;
  const f = value as Facade;
  return fits(ROOFS, f.roof) && fits(WALLS, f.walls) && fits(SHADES, f.shade) && fits(TOPS, f.top)
    && typeof f.flowers === 'boolean' && typeof f.lights === 'boolean'
    && typeof f.sign === 'string' && f.sign.length <= SIGN_LIMIT && cleanText(f.sign, SIGN_LIMIT) === f.sign;
}
/** Letters and colors are applied separately, so copies can share all the geometry. */
export const facadeKey = (f?: Facade) => f ? [f.roof, f.walls, f.shade, f.top, +f.flowers, +f.lights].join('.') : '';
