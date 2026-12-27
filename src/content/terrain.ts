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
  swamp: t('swamp', 'Cypress swamp', 11, '#65A887', '#174A42', ['wetland', 'rainforest', 'mesozoic'], 'fresh'),
  hummocks: t('hummocks', 'Swamp hummocks', 4, '#93AC42', '#464726', ['wetland', 'rainforest', 'mesozoic']),
  marsh: t('marsh', 'Sedge marsh', 5, '#B7C84A', '#74662D', ['wetland', 'temperate', 'prairie']),
  reed_channel: t('reed_channel', 'Marsh channel', 11, '#7BBEB7', '#376F66', ['wetland', 'temperate', 'prairie'], 'fresh'),
  tundra: t('tundra', 'Flowering tundra', 6, '#B3A151', '#815546', ['polar', 'alpine', 'boreal']),
  lichen_rock: t('lichen_rock', 'Lichen field', 5, '#9EAA77', '#656061', ['polar', 'alpine', 'boreal']),
  tide_pool: t('tide_pool', 'Tide pools', 14, '#54DECB', '#125672', ['coast', 'reef'], 'salt'),
  tidal_rock: t('tidal_rock', 'Tide pool ledges', 7, '#857C80', '#353847', ['coast', 'reef']),
  blue_ice: t('blue_ice', 'Crevassed glacier', 8, '#E7FBFF', '#589FDB', ['alpine', 'polar']),
  moraine: t('moraine', 'Glacial moraine', 5, '#A6ABA8', '#4B5663', ['alpine', 'polar']),
  meltwater: t('meltwater', 'Glacial lake', 11, '#8FE8DE', '#318FAD', ['alpine', 'polar', 'boreal'], 'fresh'),
  pack_ice: t('pack_ice', 'Broken pack ice', 15, '#609CCC', '#193E69', ['polar'], 'salt'),
  feather_moss: t('feather_moss','Taiga feather moss',4,'#94A657','#465D40',['boreal','alpine']),
  bilberry_heath: t('bilberry_heath','Bilberry heath',4,'#908758','#504C37',['boreal','temperate']),
  rain_litter: t('rain_litter','Rainforest leaf litter',4,'#8D7A40','#3E4A29',['rainforest','mesozoic']),
  laterite: t('laterite','Red laterite',4,'#C1784D','#783C2A',['rainforest']),
  oak_litter: t('oak_litter','Fallen oak leaves',3,'#C69453','#754529',['temperate']),
  bluebell_wood: t('bluebell_wood','Bluebell glade',5,'#85A356','#485F44',['temperate','garden']),
  wind_sand: t('wind_sand','Wind-rippled sand',3,'#F4C879','#D29246',['desert']),
  desert_pavement: t('desert_pavement','Desert pavement',4,'#C4946D','#805642',['desert']),
  redwood_duff: t('redwood_duff','Redwood forest floor',4,'#AB784B','#563B2E',['temperate','boreal']),
  sorrel_bed: t('sorrel_bed','Sorrel carpet',5,'#7DA04C','#2F5434',['temperate','garden']),
  granite: t('granite','Sierra granite',5,'#C9BEB0','#81776C',['alpine','boreal','temperate']),
  alpine_meadow: t('alpine_meadow','Alpine meadow',5,'#ABBA6A','#59623B',['alpine','prairie','boreal']),
  fresh_ford: t('fresh_ford', 'Freshwater shallows', 8, '#92C6A9', '#58A693', ['wetland', 'temperate'], 'fresh'),
  fresh_pool: t('fresh_pool', 'Deep freshwater', 13, '#438F89', '#14435A', ['wetland', 'rainforest'], 'fresh'),
  salt_shelf: t('salt_shelf', 'Tidal shallows', 12, '#8ADCCF', '#50B6B0', ['coast', 'reef'], 'salt'),
  salt_pool: t('salt_pool', 'Deep salt water', 17, '#328CAA', '#11335C', ['coast', 'polar'], 'salt'),
  pasture: t('pasture', 'Grazing lawn', 3, '#AACB67', '#669145', ['prairie', 'temperate', 'garden']),
  tall_grass: t('tall_grass', 'Tall oat grass', 4, '#D8BD67', '#817E3D', ['prairie', 'savanna']),
  wallow: t('wallow', 'Mud wallow', 5, '#9E7959', '#51372B', ['wetland', 'savanna']),
  game_trail: t('game_trail', 'Animal trail', 2, '#C8A274', '#8F6B49', ['savanna', 'temperate', 'prairie']),
};
/** Water column in tiles below the common water line. Adjacent paints
 * change bed elevation, never the surface or the salinity of a neighbour. */
export const POND_DEPTH = .34;
export function waterDepth(id: TerrainId): number {
  if (id === 'fresh_ford') return .072;
  if (id === 'salt_shelf') return .09;
  if (id === 'fresh_pool' || id === 'salt_pool') return .72;
  return TERRAIN[id].water ? POND_DEPTH : 0;
}
/** A species can enjoy several shades and textures of the same ground. */
const variants: Partial<Record<TerrainId, TerrainId>> = {
  fresh_ford: 'fresh', fresh_pool: 'fresh', salt_shelf: 'salt', salt_pool: 'salt',
  pasture: 'lawn', tall_grass: 'savanna', wallow: 'mud', game_trail: 'redearth',
  redwood_duff:'woodland',sorrel_bed:'woodland',granite:'scree',alpine_meadow:'prairie',
  feather_moss:'taiga',bilberry_heath:'taiga',rain_litter:'jungle',laterite:'jungle',
  oak_litter:'woodland',bluebell_wood:'woodland',wind_sand:'sand',desert_pavement:'redearth',
  meadow: 'lawn', moss: 'jungle', clay: 'redearth', dunes: 'sand',
  shale: 'scree', glacier: 'snow', peat: 'mud', lagoon: 'reef',
  straw: 'savanna', fescue: 'prairie', leaves: 'woodland', needlebed: 'taiga', bamboo_mat: 'jungle', saltpan: 'sand', black_sand: 'sand', limestone: 'scree', silt: 'mud', shell_bed: 'reef',
  swamp: 'fresh', hummocks: 'mud', marsh: 'mud', reed_channel: 'fresh',
  tundra: 'snow', lichen_rock: 'scree', tide_pool: 'salt', tidal_rock: 'reef',
  blue_ice: 'snow', moraine: 'scree', meltwater: 'fresh', pack_ice: 'salt',
};
export function soilType(id: TerrainId): TerrainId { return variants[id] ?? id; }
