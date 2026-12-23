import type { TerrainId, TerrainDef, Biome } from '../core/types.ts';
const t = (id: TerrainId, name: string, cost: number, color: string, colorB: string, biomes: Biome[], water?: 'fresh' | 'salt'): TerrainDef => ({ id, name, cost, color, colorB, biomes, water });
/** color and colorB are the two tones each tile mixes for a cut-paper look. */
export const TERRAIN: Record<TerrainId, TerrainDef> = {
  lawn: t('lawn', 'Lawn', 1, '#8DB65B', '#82AB52', ['temperate', 'garden']),
  savanna: t('savanna', 'Savanna grass', 3, '#D3B65C', '#C6A74F', ['savanna']),
  prairie: t('prairie', 'Prairie sod', 3, '#A9B45A', '#9CA64E', ['prairie']),
  jungle: t('jungle', 'Rainforest floor', 4, '#4F7A45', '#466E3E', ['rainforest', 'mesozoic']),
  woodland: t('woodland', 'Leaf litter', 3, '#8B7A4B', '#7D6D43', ['temperate']),
  taiga: t('taiga', 'Needle floor', 3, '#6E7B55', '#626E4C', ['boreal']),
  sand: t('sand', 'Sand', 3, '#E6CF9C', '#DCC28B', ['desert', 'coast', 'reef']),
  redearth: t('redearth', 'Red earth', 3, '#C67A4E', '#B96F45', ['desert', 'savanna']),
  scree: t('scree', 'Scree', 4, '#A7A29A', '#98938C', ['alpine']),
  snow: t('snow', 'Packed snow', 6, '#F3F7F8', '#E4EDF0', ['polar', 'alpine']),
  mud: t('mud', 'Marsh mud', 3, '#7A5F45', '#6D543D', ['wetland']),
  reef: t('reef', 'Reef rock', 8, '#D9A58C', '#C98F7B', ['reef']),
  fresh: t('fresh', 'Fresh water', 10, '#57AFB4', '#4BA3AA', ['wetland'], 'fresh'),
  salt: t('salt', 'Salt water', 14, '#2F8FA8', '#28839C', ['coast', 'polar'], 'salt'),
};
