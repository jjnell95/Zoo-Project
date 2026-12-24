import type { TerrainId, TerrainDef, Biome } from '../core/types.ts';
const t = (id: TerrainId, name: string, cost: number, color: string, colorB: string, biomes: Biome[], water?: 'fresh' | 'salt'): TerrainDef => ({ id, name, cost, color, colorB, biomes, water });
/** color and colorB are the lighter and the darker of the two tones each ground is painted in. */
export const TERRAIN: Record<TerrainId, TerrainDef> = {
  lawn: t('lawn', 'Grass', 1, '#93C957', '#64A442', ['temperate', 'garden']),
  savanna: t('savanna', 'Savanna grass', 3, '#E8C85E', '#B99A42', ['savanna']),
  prairie: t('prairie', 'Prairie grass', 3, '#C6D255', '#8FA63A', ['prairie']),
  jungle: t('jungle', 'Rainforest floor', 4, '#67B04A', '#3F8543', ['rainforest', 'mesozoic']),
  woodland: t('woodland', 'Forest floor', 3, '#CC9A5A', '#937046', ['temperate']),
  taiga: t('taiga', 'Pine forest floor', 3, '#B08F62', '#85704C', ['boreal']),
  sand: t('sand', 'Sand', 3, '#FBE3A8', '#EBC67F', ['desert', 'coast', 'reef']),
  redearth: t('redearth', 'Red dirt', 3, '#D48B5A', '#A9603A', ['desert', 'savanna']),
  scree: t('scree', 'Gray stone', 4, '#C9C9C6', '#94979B', ['alpine']),
  snow: t('snow', 'Snow', 6, '#FFFFFF', '#CFE6F7', ['polar', 'alpine']),
  mud: t('mud', 'Mud', 3, '#8F6744', '#644529', ['wetland']),
  reef: t('reef', 'Coral sand', 8, '#F2BFA0', '#D98F7E', ['reef']),
  fresh: t('fresh', 'Fresh water', 10, '#5CCBD6', '#1F8FB8', ['wetland'], 'fresh'),
  salt: t('salt', 'Salt water', 14, '#3FB3DA', '#14679F', ['coast', 'polar'], 'salt'),
  meadow: t('meadow', 'Wildflower meadow', 4, '#A0CF61', '#549454', ['temperate', 'garden']),
  moss: t('moss', 'Deep moss', 5, '#4FA963', '#236653', ['rainforest', 'mesozoic']),
  clay: t('clay', 'Ochre clay', 3, '#F3AF45', '#CA633A', ['desert', 'savanna']),
  dunes: t('dunes', 'White dunes', 4, '#FFF9E1', '#E5DABD', ['desert', 'coast', 'reef']),
  shale: t('shale', 'Volcanic shale', 5, '#79697F', '#3F4556', ['alpine', 'mesozoic']),
  glacier: t('glacier', 'Glacial ice', 7, '#B3F6FF', '#6AAED5', ['polar', 'alpine']),
  peat: t('peat', 'Marsh soil', 4, '#968847', '#5D4B30', ['wetland']),
  lagoon: t('lagoon', 'Turquoise reef', 8, '#78DBBE', '#48999A', ['reef']),
  straw: t('straw', 'Dry savanna grass', 3, '#DCB160', '#9B6E30', ['savanna', 'desert']),
  fescue: t('fescue', 'Tall fescue', 4, '#A9BD73', '#507744', ['prairie', 'temperate']),
  leaves: t('leaves', 'Autumn leaves', 4, '#E7A040', '#8F3923', ['temperate']),
  needlebed: t('needlebed', 'Spruce duff', 4, '#978758', '#47523A', ['boreal', 'alpine']),
  bamboo_mat: t('bamboo_mat', 'Bamboo leaves', 5, '#B6B953', '#53733E', ['rainforest', 'mesozoic']),
  saltpan: t('saltpan', 'Salt flats', 4, '#F4EBD4', '#CFB4A2', ['desert', 'coast']),
  black_sand: t('black_sand', 'Black sand', 5, '#636066', '#2C2F35', ['desert', 'coast', 'mesozoic']),
  limestone: t('limestone', 'Limestone', 4, '#D9D5AD', '#8B8775', ['alpine', 'mesozoic']),
  silt: t('silt', 'Tidal silt', 4, '#B8A784', '#6C6248', ['wetland', 'coast']),
  shell_bed: t('shell_bed', 'Shell bed', 7, '#F1DAB3', '#A77769', ['reef', 'coast']),
};
/** A species can enjoy several shades and textures of the same ground. */
const variants: Partial<Record<TerrainId, TerrainId>> = {
  meadow: 'lawn', moss: 'jungle', clay: 'redearth', dunes: 'sand',
  shale: 'scree', glacier: 'snow', peat: 'mud', lagoon: 'reef',
  straw: 'savanna', fescue: 'prairie', leaves: 'woodland', needlebed: 'taiga', bamboo_mat: 'jungle', saltpan: 'sand', black_sand: 'sand', limestone: 'scree', silt: 'mud', shell_bed: 'reef',
};
export function soilType(id: TerrainId): TerrainId { return variants[id] ?? id; }
