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
};
