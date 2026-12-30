// Ready-made places for guests: small examples of a well composed corner of a zoo. They are drawn as plans, one letter a tile, seen from above with
// north at the top. Whatever is built from one is ordinary path, plants and furniture that the player may change afterwards.
//
// How they are composed: tall trees along the back (north and east, away from the usual camera, which looks in from the south-west), low planting where
// people look out, seats in the shade with something to look at, a trash can by the food, and two or three kinds of plants that come back rather than one
// of everything. A place is often turned to meet a path, so no tall tree stands diagonally next to a table, where one of the four turns would hide it.
import type { BuildingId, PathId, PlaceId, PropId, Rot, TerrainId } from '../core/types.ts';

/** What grows on a tile: one plant that fills it (and which way it looks, if that matters), or one in each quarter: north-west, north-east, south-west,
 *  south-east. 0 leaves a quarter open. */
type Bed = [PropId] | [PropId, number] | [PropId | 0, PropId | 0, PropId | 0, PropId | 0];
export interface PlaceDef {
  id: PlaceId; name: string; blurb: string; tip: string;
  path: PathId; soil: TerrainId; pond?: TerrainId;
  /** `:` path. `^ v < >` path with a bench that looks that way. `#` under a building of `stands`. `~` pond, `=` path over it.
   *  A capital is a bed on land, a small letter one in the pond, both from `beds`. A dot is not part of the place and stays as it is. */
  plan: string[];
  beds: Record<string, Bed>;
  /** Buildings and path furniture: what, the north-west tile, and which way the front looks. */
  stands: [BuildingId, number, number, Rot][];
  /** Path tiles on the edge that are meant to meet the player's own path, and which way out that is. The first is the main way in. */
  joins: [number, number, Rot][];
  /** The south side is a view: over an exhibit, or over the water. */
  view?: true;
  /** The focal point, then what grows round it: the picture in the catalog. */
  pic: { kind: 'building'; id: BuildingId } | { kind: 'prop'; id: PropId }; by: [PropId, PropId];
}

export const PLACES: Record<PlaceId, PlaceDef> = {
  market_square: {
    id:'market_square',name:'Valley market square',
    blurb:'A dining hall, washrooms and a tide lab on a wide, shaded crossing.',
    tip:'Line up the crosswalk with a busy through path. Use the side exits to reach the next district.',
    path:'flagstones',soil:'meadow',
    plan:[
      'LFP###PFL',
      '##F###F##',
      '##P###P##',
      ':::::::::',
      '::v:::v::',
      'PF:::::FP',
      'LFF:::FFL',
    ],
    beds:{
      L:['lenga'],F:['firebush','inca_lily','inca_lily','copihue'],
      P:['mountain_puya','coiron','inca_lily','mountain_puya'],
    },
    stands:[['valley_market',3,0,0],['spring_washrooms',0,1,0],['tide_lab',7,1,0],
      ['bin',2,3,0],['bin',6,3,0],['lamp',1,4,1],['lamp',7,4,3],['mist_arch',4,6,0]],
    joins:[[4,6,0],[3,6,0],[5,6,0],[0,3,1],[0,4,1],[8,3,3],[8,4,3]],
    pic:{kind:'building',id:'valley_market'},by:['inca_lily','lenga'],
  },
  glasshouse_walk: {
    id:'glasshouse_walk',name:'Cloud forest walk',
    blurb:'A glasshouse surrounded by a loop trail, shaded seats and a full bonus for plant variety.',
    tip:'Connect both ends to make a through route. Keep six kinds of plants nearby for the full bonus.',
    path:'paw_stones',soil:'woodland',
    plan:[
      'LBP:::PBL',
      'P:::::::P',
      'F>:###:<F',
      'B::###::B',
      'F>:###:<F',
      'P:::::::P',
      'FBP:::PBF',
    ],
    beds:{
      L:['lenga'],B:['copihue','sword_fern','firebush','sword_fern'],
      P:['inca_lily','mountain_puya','inca_lily','calafate'],F:['inca_lily','sword_fern','sword_fern','copihue'],
    },
    stands:[['cloud_glasshouse',3,2,0],['flower_arch',4,6,0],['bin',6,5,0],['refill_station',2,1,2],['lamp',1,5,1],['lamp',7,1,3]],
    joins:[[4,6,0],[3,6,0],[5,6,0],[4,0,2],[3,0,2],[5,0,2]],
    pic:{kind:'building',id:'cloud_glasshouse'},by:['copihue','sword_fern'],
  },
  tide_court: {
    id:'tide_court',name:'Lagoon courtyard',
    blurb:'A Pacific tide lab and an orchid courtyard beside a lily pool with a boardwalk.',
    tip:'Join this boardwalk to an aquarium or wetland trail. The lab uses the animals guests actually saw.',
    path:'boardwalk',soil:'meadow',pond:'fresh',
    plan:[
      'L##F###FL',
      'F##P###PF',
      ':::::::::',
      ':v:::::v:',
      'Pq~:::~qP',
      'Fl~:::~lF',
      'LFP:::PFL',
    ],
    beds:{
      L:['lenga'],F:['mountain_puya','inca_lily','inca_lily','copihue'],
      P:['sword_fern','inca_lily','sword_fern','inca_lily'],
      q:['cattail',0,'water_lily',0],l:[0,'water_lily','water_lily',0],
    },
    stands:[['tide_lab',1,0,0],['orchid_court',4,0,0],['bin',2,3,0],['refill_station',6,3,0],
      ['lamp',3,5,1],['lamp',5,5,3]],
    joins:[[4,6,0],[3,6,0],[5,6,0],[0,2,1],[8,2,3]],
    pic:{kind:'building',id:'tide_lab'},by:['water_lily','copihue'],
  },
  savanna_bay: {
    id: 'savanna_bay', name: 'Savanna viewing bay', blurb: 'Shady benches that look out over an exhibit.', tip: 'Turn the open side to an exhibit.',
    path: 'gravel', soil: 'savanna',
    plan: [
      'AGR:GAG',
      'GPv:vPA',
      ':::::::',
    ],
    beds: {
      A: ['acacia'],
      G: ['elephant_grass', 'feather_grass', 'feather_grass', 'elephant_grass'],
      P: ['torch_aloe', 'elephant_grass', 'feather_grass', 'torch_aloe'],
      R: ['termite_mound', 'elephant_grass', 'torch_aloe', 'feather_grass'],
    },
    stands: [['trail_sign', 3, 0, 0], ['bin', 1, 2, 0]],
    joins: [[3, 0, 2], [0, 2, 1], [6, 2, 3]], view: true,
    pic: { kind: 'building', id: 'bench' }, by: ['acacia', 'torch_aloe'],
  },
  picnic_nook: {
    id: 'picnic_nook', name: 'Woodland picnic nook', blurb: 'Picnic tables in a clearing under tall trees.', tip: 'Put it near a food stand.',
    path: 'endgrain', soil: 'woodland',
    plan: [
      'FDFDFO',
      'F#B#FF',
      'F:::#D',
      'F::::F',
      'LF::FF',
    ],
    beds: {
      O: ['oak'],
      B: ['birch', 'cinnamon_fern', 'cinnamon_fern', 0],
      D: ['birch', 'cinnamon_fern', 'cinnamon_fern', 'azalea'],
      F: ['cinnamon_fern', 'azalea', 0, 'cinnamon_fern'],
      L: ['hollow_log', 'cinnamon_fern', 'cinnamon_fern', 0],
    },
    stands: [['picnic_table', 1, 1, 0], ['picnic_table', 3, 1, 0], ['picnic_table', 4, 2, 1], ['bin', 2, 2, 0], ['trail_sign', 3, 4, 0]],
    joins: [[2, 4, 0], [3, 4, 0]],
    pic: { kind: 'building', id: 'picnic_table' }, by: ['birch', 'azalea'],
  },
  wetland_overlook: {
    id: 'wetland_overlook', name: 'Wetland overlook', blurb: 'A boardwalk over a lily pond, with benches at the end.', tip: 'Put it by a pond and the two become one.',
    path: 'boardwalk', soil: 'marsh', pond: 'fresh',
    plan: [
      'WRI:IRW',
      'Rr~=~rR',
      'I~v=v~I',
      'r~===~r',
      'l~~l~~l',
    ],
    beds: {
      W: ['willow'],
      R: ['papyrus', 'reeds', 'iris', 'papyrus'],
      I: ['iris', 'reeds', 'reeds', 'iris'],
      r: ['papyrus', 0, 'reeds', 0],
      l: ['water_lily', 0, 0, 'lotus'],
    },
    stands: [['lamp', 3, 1, 0]],
    joins: [[3, 0, 2]], view: true,
    pic: { kind: 'prop', id: 'lotus' }, by: ['willow', 'papyrus'],
  },
  cafe_courtyard: {
    id: 'cafe_courtyard', name: 'Rainforest cafe courtyard', blurb: 'Lunch on a leafy patio, and pizza at tables in the shade.', tip: 'Hungry guests stay longer when they can sit down.',
    path: 'endgrain', soil: 'jungle',
    plan: [
      'KP###PK',
      'PF###FP',
      'F:::::#',
      'F#:H:#F',
      'HF:::FH',
    ],
    beds: {
      K: ['mango'],
      P: ['banana', 'giant_fern', 'giant_fern', 'heliconia'],
      F: ['giant_fern', 'heliconia', 'giant_fern', 'giant_fern'],
      H: ['heliconia', 'giant_fern', 'giant_fern', 'heliconia'],
    },
    stands: [['rainforest_cafe', 2, 0, 0], ['picnic_table', 1, 3, 3], ['picnic_table', 5, 3, 1], ['pizza_stand', 6, 2, 1], ['bin', 1, 2, 0]],
    joins: [[3, 4, 0], [2, 4, 0], [4, 4, 0]],
    pic: { kind: 'building', id: 'rainforest_cafe' }, by: ['heliconia', 'banana'],
  },
  entrance_garden: {
    id: 'entrance_garden', name: 'Planted entrance garden', blurb: 'A rose arch, and a ring of path around a leafy elephant.', tip: 'Put it on the way in from the gate.',
    path: 'concrete', soil: 'meadow',
    plan: [
      'CHF:FHC',
      'LF:::FR',
      'L>:E:<R',
      'LF:::FR',
      'TJF:FJT',
    ],
    beds: {
      C: ['cherry'],
      E: ['elephant_topiary', 0.8],
      T: ['topiary', 'lavender', 'lavender', 'lavender'],
      F: ['flower_bed_red', 'flower_bed_yellow', 'flower_bed_yellow', 'flower_bed_red'],
      H: ['clipped_hedge', 'clipped_hedge', 'lavender', 'lavender'], J: ['lavender', 'lavender', 'clipped_hedge', 'clipped_hedge'],
      L: ['clipped_hedge', 'lavender', 'clipped_hedge', 'lavender'], R: ['lavender', 'clipped_hedge', 'lavender', 'clipped_hedge'],
    },
    stands: [['flower_arch', 3, 4, 0], ['bin', 2, 1, 3]],
    joins: [[3, 4, 0], [3, 0, 2]],
    pic: { kind: 'prop', id: 'elephant_topiary' }, by: ['cherry', 'flower_bed_red'],
  },
};
