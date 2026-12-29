// The blueprints that come with the game, drawn with the pens of starter-kit.ts. `node tools/starters.mjs` writes them down as codes in
// src/content/starters.ts. How they are composed: the camera looks in from the south-west, so tall trees stand along the north and east, low flowers
// where people walk and look, one thing in the middle that the eye goes to, and two or three kinds of plants that come back.
import {newWaterside,plazaPrint} from '../src/sim/plaza.ts';
import { DISTRICTS } from './district-prints.ts';
import type { Blueprint } from '../src/core/blueprint.ts';
import { Board, all, any, band, disc, loose, not, rect } from './starter-kit.ts';

function welcomePlaza(): Blueprint {
  const b = new Board('Welcome plaza', 25, 20), hub = disc(12.5, 9.5, 5.7), isle = disc(12.5, 9.5, 2.3), ways = any(rect(11, 14, 3, 6), rect(0, 8, 8, 3), rect(17, 8, 8, 3)), green = disc(12.5, 9.5, 11.4, 1.18);
  b.soil('meadow', green); b.path('concrete', all(any(hub, ways), not(isle)), 'stone'); b.path('concrete', all(hub, not(isle), not(ways)), 'flowers'); b.path('flagstones', all(disc(12.5, 9.5, 3.65), not(isle)), 'stone');
  b.put('lion_statue', 12, 9); b.drift(['flower_bed_red', 'flower_bed_yellow'], all(isle, disc(12.5, 9.5, 1.7)), 1, 3); b.drift(['clipped_hedge'], isle, 1);
  // Stands along the back, in the colors of a fair.
  b.put('popcorn_cart', 9, 3, 0, ['poppy', 'cream']); b.put('snack_kiosk', 10, 3, 0, ['sunflower', 'poppy']); b.put('lemonade', 14, 3, 0, ['sunflower', 'leaf']); b.put('cotton_candy', 15, 3, 0, ['rose', 'snow']);
  b.put('welcome_arch', 12, 18, 0, ['pine', 'sunflower']); b.put('lamp', 11, 17); b.put('lamp', 13, 17); b.put('flower_arch', 1, 9, 1); b.put('flower_arch', 23, 9, 1);
  for (const [x, y, r] of [[7, 7, 3], [7, 11, 3], [17, 7, 1], [17, 11, 1], [10, 14, 2], [14, 14, 2]] as const) b.put('bench', x, y, r); b.put('bin', 11, 4); b.put('bin', 13, 4); b.put('lamp', 9, 5); b.put('lamp', 15, 5); b.put('flag_pole', 9, 13); b.put('flag_pole', 15, 13);
  b.plants([['topiary', 11.3, 3.3], ['topiary', 13.7, 3.3], ['topiary', 12.3, 2.8], ['topiary', 12.7, 2.8], ['elephant_topiary', 7.5, 15.5, 1.15], ['giraffe_topiary', 17.5, 15.5, 1.1]]);
  b.drift(['azalea', 'wild_rose', 'hydrangea'], any(band([[4, 6.8], [6, 5], [8.4, 2.9]], 1.5), band([[21, 6.8], [19, 5], [16.6, 2.9]], 1.5)), 0.85, 7); b.grove(['oak', 'elm', 'magnolia', 'maple'], all(green, any(band([[2, 6.6], [4.6, 3.6], [8, 1.2], [12.5, 0.6], [17, 1.2], [20.4, 3.6], [23, 6.6]], 2.6))), 1.8, 5);
  b.drift(['lavender', 'flower_bed_purple', 'lavender'], any(band([[4, 12.3], [5.6, 14.6], [9.8, 17]], 1.7), band([[21, 12.3], [19.4, 14.6], [15.2, 17]], 1.7)), 0.9, 5); b.drift(['flower_bed_yellow', 'coneflower'], any(band([[2.6, 12.4], [4.4, 15.6], [9, 18.4]], 1.1), band([[22.4, 12.4], [20.6, 15.6], [16, 18.4]], 1.1)), 0.8, 4);
  return b.finish();
}
function flamingoLagoon(): Blueprint {
  const b = new Board('Flamingo lagoon', 24, 18), home = any(rect(4, 3, 15, 8), rect(6, 2, 11, 10), rect(3, 5, 17, 4)), walk = any(rect(0, 12, 24, 2), band([[7, 13], [9.4, 14], [11.5, 14.6], [13.6, 14], [16, 13]], 2.4)), marsh = disc(11.5, 8.3, 12.4, 1.24);
  b.soil('marsh', marsh); b.soil('mud', home); b.soil('sand', all(home, loose(11, 7.6, 6.9, 1.6, 2))); b.soil('fresh', all(home, any(loose(9.6, 7, 4.6, 1.5, 4), loose(14.6, 8.2, 3, 1.3, 1))));
  b.path('gravel', walk, 'rope'); b.home('split_rail', home, 'flamingo', 'snow'); b.gate(11, 2, 0); b.put('heated_house', 15, 3, 0); b.put('lean_to', 5, 3, 0);
  b.put('exhibit_sign', 6, 12, 0); for (const x of [9, 13]) b.put('bench', x, 13, 2); b.put('trail_sign', 17, 12); b.put('bin', 15, 13); b.put('lamp', 4, 12); b.put('lamp', 19, 12); b.put('gazebo', 11, 16, 2);
  b.drift(['reeds', 'papyrus'], all(home, any(disc(5.2, 7.8, 1.3), disc(17, 9.6, 1.4), disc(12.6, 3.4, 1.4), disc(8, 10.6, 1))), 0.5, 3); b.drift(['victoria_lily', 'lotus', 'water_lily'], all(home, any(disc(8.2, 5.8, 1.1), disc(14.6, 7.6, 1), disc(6.6, 8.2, 0.8))), 0.7, 6);
  b.grove(['bald_cypress', 'mangrove', 'willow'], all(marsh, any(band([[1, 6], [3.2, 2.2], [8, 0.6], [15, 0.6], [20, 2], [22.6, 6]], 2.4))), 1.75, 4); b.grove(['coconut', 'fan_palm'], all(marsh, any(disc(21.6, 9.6, 1.6), disc(1.6, 9.4, 1.5))), 0.95, 2);
  b.drift(['hibiscus', 'marsh_marigold', 'elephant_ear', 'hibiscus'], all(marsh, not(home), any(band([[1.4, 10.8], [2, 7], [3.4, 3.4], [6, 1.6], [17, 1.6], [19.8, 3.4], [21, 7], [21.4, 10.8]], 1.6))), 0.55, 8); b.drift(['iris', 'wild_calla', 'cardinal_flower', 'iris'], any(band([[2, 14.8], [5.4, 15], [9, 16.4]], 1.7), band([[14, 16.4], [17.6, 15], [21, 14.8]], 1.7)), 0.95, 2);
  return b.finish();
}
function savannaLookout(): Blueprint {
  const b = new Board('Savanna lookout', 27, 21), home = any(rect(3, 4, 21, 8), rect(5, 2, 16, 11), rect(2, 6, 23, 4)), walk = any(rect(0, 14, 27, 2), rect(8, 13, 12, 2), band([[9, 15.4], [11.6, 16.6], [14, 17.1], [16.4, 16.6], [19, 15.4]], 2.6)), plain = disc(13.5, 10, 14.2, 1.3);
  b.soil('prairie', plain); b.soil('savanna', home); b.soil('redearth', all(home, any(loose(8.4, 9.2, 3.2, 1.6, 2), loose(20, 5.6, 2.6, 1.3, 5)))); b.soil('fresh', loose(14.4, 9.2, 2.7, 1.5, 3));
  b.path('gravel', walk, 'timber'); b.home('split_rail', home, 'zebra', 'cocoa'); b.gate(12, 2, 0); b.put('heated_house', 18, 3, 0); b.put('lean_to', 7, 3, 0); b.put('salt_lick', 10, 6); b.put('scent_post', 21, 8);
  b.put('exhibit_sign', 9, 13, 0); b.put('gazebo', 13, 18, 2); b.put('picnic_table', 12, 18, 2); b.put('picnic_table', 15, 18, 2); for (const x of [11, 16]) b.put('bench', x, 15, 2); b.put('bin', 18, 15); b.put('trail_sign', 19, 13); b.put('lamp', 7, 14); b.put('lamp', 21, 14); b.put('drinking_fountain', 10, 15);
  b.plants([['acacia', 5.5, 5.5, 1.1], ['baobab', 13.5, 3.5, 1.1], ['acacia', 22.5, 6.5, 1.1], ['acacia', 5.5, 10.5], ['termite_mound', 17.3, 6.7, 1.1], ['termite_mound', 17.8, 7.3, 0.9], ['termite_mound', 7.2, 7.8, 1], ['sandstone_slab', 20.5, 10.5], ['sandstone_slab', 8.5, 11.5], ['boulder', 21.7, 10.2], ['boulder', 9.8, 11.7]]);
  b.drift(['elephant_grass', 'feather_grass'], all(home, any(loose(4.6, 9, 1.7, 1, 2), loose(11.6, 4.6, 1.5, 1, 4), loose(23, 5.4, 1.3, 1, 1), loose(17.6, 11, 1.5, 1, 6), loose(12, 11.6, 1, 1, 3))), 0.65, 4);
  b.grove(['acacia', 'acacia', 'sausage_tree', 'flame_tree', 'baobab'], all(plain, not(home), any(band([[0.6, 9], [2, 4], [6, 1], [13, 0.4], [20, 1], [24.6, 4], [26, 9]], 2.2))), 2.1, 3); b.grove(['wattle'], any(disc(4.4, 17.4, 1.2), disc(22.8, 17.4, 1.2)), 0.8, 3);
  b.drift(['pampas', 'torch_aloe', 'protea', 'pampas'], any(band([[1.4, 17], [6, 17], [11, 19]], 1.7), band([[17, 19], [21, 17], [25.6, 17]], 1.7)), 0.9, 3); b.drift(['elephant_grass', 'feather_grass', 'torch_aloe', 'elephant_grass'], all(plain, not(home), band([[1, 12], [1.6, 7], [3, 2.8], [8, 1], [18, 1], [23.4, 2.8], [25.8, 8], [25.6, 12.4]], 1.6)), 0.6, 5);
  return b.finish();
}
function treetopWalk(): Blueprint {
  const b = new Board('Treetop walk', 24, 21), home = any(rect(4, 3, 14, 9), rect(6, 2, 10, 11)), walk = band([[-2, 16], [3, 16], [7.4, 14.2], [12, 14], [16, 14], [18.8, 12.8], [20, 10], [20, 5], [21, 2], [22, -1]], 2.2), wild = disc(11, 9.8, 12.6, 1.12);
  b.soil('jungle', wild); b.soil('moss', all(wild, any(loose(6, 17.6, 4, 1.5, 4), loose(20, 14, 5, 1.2, 2)))); b.soil('woodland', all(home, loose(8, 9, 2.5, 1.4, 2))); b.soil('fresh', loose(14.4, 9.6, 1.9, 1.3, 3));
  b.path('endgrain', walk, 'rope'); b.home('steel_mesh', home, 'golden_lion_tamarin', 'pine'); b.gate(10, 2, 0);
  b.put('treetop_tower', 9, 6); b.put('climbing_pole', 13, 6); b.put('climbing_pole', 7, 10); b.put('climbing_pole', 12, 10); b.put('climbing_pole', 16, 7); b.put('climbing_pole', 6, 5); b.put('heated_house', 14, 3, 0);
  b.put('exhibit_sign', 9, 13, 0); b.put('bench', 12, 14, 2); b.put('bench', 14, 14, 2); b.put('trail_sign', 5, 14); b.put('bin', 16, 14); b.put('lamp', 3, 15); b.put('lamp', 18, 13); b.put('lamp', 20, 6, 1); b.put('snack_kiosk', 9, 16, 2, ['leaf', 'sunflower']); b.put('lemonade', 10, 16, 2, ['teal', 'tangerine']);
  b.plants([['kapok', 11.5, 3.5, 1], ['tree_fern', 16.3, 11.3], ['banana', 4.7, 7.3], ['banana', 16.8, 4.8], ['banana', 5.2, 7.7], ['boulder', 13.2, 11.8], ['hollow_log', 9.8, 11.3], ['basalt_columns', 8.5, 3.5]]);
  b.drift(['philodendron', 'giant_fern', 'heliconia'], all(home, any(loose(5, 10.6, 1.6, 1, 2), loose(16.2, 5.6, 1.4, 1, 5), loose(7.6, 3.6, 1.6, 1, 1), loose(11.6, 12, 1.2, 1, 7), loose(16.6, 10.6, 1.2, 1, 7))), 0.75, 4);
  b.grove(['kapok', 'banyan', 'mango', 'kapok'], all(wild, not(home), any(band([[1, 12], [1.6, 6], [3.4, 2], [8, 0.4], [15, 0.4], [18.4, 1.4]], 2.2))), 1.85, 6); b.grove(['mango', 'kapok', 'mango'], all(wild, band([[22.8, 3], [22.8, 9], [21.4, 14], [17.6, 17.4]], 2.6)), 1.75, 2); b.grove(['banana', 'tree_fern', 'royal_palm'], all(wild, any(disc(5, 19, 2), disc(13.6, 18.4, 1.7))), 0.9, 5);
  b.drift(['philodendron', 'caladium', 'giant_fern', 'philodendron'], all(wild, not(home), any(band([[2.4, 13.4], [2.6, 8], [3.2, 2.6], [8, 1.2], [18, 1.2]], 1.9), band([[18.6, 3], [18.7, 9]], 0.8), band([[22, 4], [22, 10], [20, 14.6]], 1.4))), 0.62, 6); b.drift(['heliconia', 'bromeliad', 'rain_orchid', 'heliconia'], any(band([[2, 17.6], [7, 17], [9, 18.4]], 1.6), band([[11.8, 17], [15, 16.4], [18, 15.6]], 1.4)), 0.95, 3);
  return b.finish();
}
function snowySpring(): Blueprint {
  const b = new Board('Snowy hot spring', 23, 19), home = any(rect(4, 3, 14, 9), rect(6, 2, 10, 10)), walk = any(rect(0, 13, 23, 2), rect(7, 12, 8, 2), band([[7, 14], [9, 15.2], [11, 15.8], [13, 15.2], [15, 14]], 2.2)), white = disc(11.4, 9.2, 12.4, 1.24);
  b.soil('snow', white); b.soil('woodland', home); b.soil('scree', all(home, any(loose(13.6, 5.6, 3.2, 1.2, 2), loose(8.4, 9.2, 2.2, 1.3, 4)))); b.soil('snow', all(home, any(loose(5.6, 9.6, 1.9, 1, 2), loose(16.4, 9.8, 2, 1, 5), loose(10.2, 3.2, 1.7, 1.2, 1)))); b.soil('fresh', loose(14.4, 10.4, 1.2, 1.2, 3));
  b.hill(all(home, loose(14.4, 5.2, 3.1, 1.3, 2))); b.hill(all(home, loose(14.6, 5, 1.6, 1.2, 2)));
  b.path('flagstones', walk, 'stone'); b.home('steel_mesh', home, 'japanese_macaque', 'navy'); b.gate(8, 2, 0); b.put('hot_spring', 10, 8, 0); b.put('heated_house', 5, 4, 0); b.put('hot_spring', 7, 7, 1); b.put('scent_post', 12, 11);
  b.put('exhibit_sign', 8, 12, 0); b.put('bench', 10, 14, 2); b.put('bench', 12, 14, 2); b.put('bin', 14, 13); b.put('trail_sign', 15, 13); for (const x of [2, 6, 16, 20]) b.put('lamp', x, 13); b.put('gazebo', 10, 17, 2);
  b.plants([['douglas_fir', 16.5, 4.5, 0.95], ['birch', 17.2, 7.2], ['birch', 17.7, 6.3], ['japanese_maple', 4.8, 10.8, 1.1], ['japanese_maple', 9.3, 4.2, 1.1], ['basalt_columns', 14.5, 4.5, 1.1], ['basalt_columns', 12.5, 3.5, 0.9], ['boulder', 13.2, 7.3], ['boulder', 15.7, 6.3], ['boulder', 15.2, 6.8], ['slate', 9.7, 8.2], ['slate', 12.3, 9.8], ['boulder', 9.3, 7.7], ['boulder', 9.2, 10.3], ['erratic', 16.5, 9.5], ['slate', 10.7, 10.3], ['slate', 12.3, 7.7], ['boulder', 7.3, 9.8]]);
  b.drift(['bamboo', 'cinnamon_fern', 'bamboo'], all(home, any(loose(7.2, 3, 1.5, 1.2, 2), loose(16.8, 11, 1.3, 1, 4), loose(4.8, 7.4, 1, 1, 1), loose(11.4, 5.2, 1, 1, 1), loose(9.6, 11.6, 0.9, 1, 1))), 0.6, 2);
  b.grove(['spruce', 'blue_spruce', 'douglas_fir', 'larch', 'spruce'], all(white, not(home), any(band([[0.8, 10.6], [2, 5], [4.6, 1.6], [10, 0.4], [17, 1], [20, 4], [21.8, 9]], 2.5))), 1.25, 4); b.grove(['spruce', 'blue_spruce'], all(white, any(disc(4.4, 16.4, 1.6), disc(18, 16.4, 1.6))), 1, 3);
  b.drift(['heather', 'juniper'], all(white, any(band([[2, 15.8], [6, 16], [9.4, 17.6]], 1.6), band([[12.6, 17.6], [16, 16], [20.6, 15.8]], 1.6))), 0.85, 4); b.drift(['juniper', 'heather', 'lingonberry'], all(white, not(home), band([[2.6, 11.6], [2.8, 6], [5, 2], [17, 2], [19, 5], [19.4, 11.6]], 1.5)), 0.4, 6);
  return b.finish();
}
function nightGarden(): Blueprint {
  const b = new Board('Lantern garden', 21, 21), court = disc(10.5, 10.5, 3.9), isle = disc(10.5, 10.5, 1.2), walk = any(band([[2.5, 21], [2.8, 17], [6, 14], [10.5, 10.5]], 2.3), band([[18.5, 0], [18.2, 4], [15, 7], [10.5, 10.5]], 2.3), band([[10.5, 10.5], [6, 7.6], [3, 4.4], [0, 4]], 2), band([[10.5, 10.5], [15, 13.6], [18, 16.6], [21, 17]], 2)), green = disc(10.5, 10.5, 11.2);
  b.soil('moss', green); b.path('flagstones', all(any(court, walk), not(isle)), 'flowers'); b.plants([['jacaranda', 10.5, 10.5, 1.15]]); b.drift(['lavender'], isle, 1);
  for (const [x, y] of [[3, 16], [6, 13], [8, 12], [12, 8], [15, 6], [17, 3], [7, 8], [3, 5], [13, 12], [17, 15], [3, 18], [18, 0]] as const) b.put('lamp', x, y); b.put('flower_arch', 2, 19, 0); b.put('flower_arch', 18, 1, 0); b.put('flower_arch', 1, 4, 1); b.put('flower_arch', 19, 16, 1); for (const [x, y, r] of [[10, 13, 2], [10, 7, 0], [7, 10, 3], [13, 10, 1]] as const) b.put('bench', x, y, r);
  b.put('koi', 13, 16, 2); b.put('gazebo', 6, 4, 0); b.put('bin', 11, 13);
  b.plants([['japanese_maple', 6.3, 18.3, 1.1], ['japanese_maple', 11.7, 15.8, 1.1], ['japanese_maple', 15.8, 9.7, 1.1], ['japanese_maple', 3.2, 9.3, 1.1]]);
  b.drift(['lavender', 'flower_bed_purple', 'iris'], any(band([[5, 17], [8, 15.4], [11, 15.2], [14, 15]], 1.9), band([[16, 9], [13.6, 5.4], [10, 5.6]], 1.9), band([[3.6, 11.6], [4.6, 13]], 1.8), band([[14.4, 11.4], [17.6, 13.8]], 1.2)), 0.95, 3);
  b.grove(['jacaranda', 'cypress', 'magnolia', 'jacaranda'], all(green, any(band([[8, 0.8], [12.5, 1.4], [15.4, 3]], 3), band([[20, 5], [19.4, 9], [19.6, 13.6]], 2.4), disc(4.4, 1.6, 2))), 1.7, 3); b.grove(['cypress', 'dogwood', 'magnolia'], all(green, any(band([[8, 19.6], [12, 19.6], [17, 19.4]], 1.8), band([[1, 8], [0.8, 13]], 1.8))), 1.6, 5);
  b.drift(['hydrangea', 'snowdrop', 'iris'], all(green, any(band([[17, 18.4], [12, 18.6], [7, 19.6]], 1.6), band([[1.8, 11], [1.4, 15]], 1.6), band([[9, 3.4], [13, 3.4]], 1.5), band([[17.6, 6.4], [17.6, 11.6]], 1.4))), 0.85, 5);
  return b.finish();
}
function foodCourt(): Blueprint {
  const b = new Board('Picnic court', 24, 19), court = disc(12, 9, 6.6, 1.12), lawn = disc(12, 9, 4.2), ways = any(rect(0, 8, 8, 2), rect(16, 8, 8, 2), rect(11, 13, 2, 6)), green = disc(12, 9, 11.8, 1.26);
  b.soil('lawn', green); b.path('concrete', all(any(court, ways), not(lawn)), 'hedge');
  for (const [d, x, y, r, m, a] of [['taco_truck', 8, 2, 0, 'poppy', 'sunflower'], ['pretzel_cart', 10, 2, 0, 'tangerine', 'cream'], ['cotton_candy', 13, 2, 0, 'rose', 'snow'], ['lemonade', 14, 2, 0, 'sunflower', 'leaf'], ['popcorn_cart', 5, 6, 3, 'poppy', 'snow'], ['snack_kiosk', 5, 10, 3, 'mint', 'rose'], ['soda_fountain', 18, 6, 1, 'sky', null], ['umbrella_cart', 18, 10, 1, 'lilac', 'sunflower']] as const) b.put(d, x, y, r, [m, a]);
  b.put('gazebo', 11, 8, 0); b.put('picnic_table', 10, 10); b.put('picnic_table', 13, 10); b.put('picnic_table', 9, 8); b.put('picnic_table', 14, 8);
  for (const [x, y] of [[7, 5], [16, 5], [7, 12], [16, 12]] as const) b.put('lamp', x, y); for (const [x, y] of [[11, 3], [6, 8], [17, 9], [10, 13]] as const) b.put('bin', x, y); b.put('drinking_fountain', 13, 13); b.put('flower_arch', 11, 17, 0); b.put('flower_arch', 12, 17, 0); b.put('washrooms', 19, 5, 1, ['teal', null]); b.put('playground', 15, 15, 2);
  b.drift(['flower_bed_yellow', 'flower_bed_red'], all(lawn, not(disc(12, 9, 3.3)), not(rect(9, 7.4, 6, 3.6))), 1, 5); b.plants([['dogwood', 12.3, 1.2], ['dogwood', 11.7, 1.7]]);
  b.grove(['maple', 'oak', 'beech', 'maple'], all(green, any(band([[1.4, 6.4], [3.4, 3.4], [7, 1], [16.6, 0.8], [20.6, 3], [22.6, 6.4]], 2.5))), 1.85, 4); b.grove(['maple', 'oak', 'dogwood'], all(green, any(band([[2, 12], [5, 15.4], [8, 17.4]], 2), band([[22, 12], [20, 15]], 2))), 1.8, 2);
  b.drift(['sunflower', 'coneflower', 'poppy'], any(band([[7, 14.2], [8.8, 15.6], [9.6, 18]], 1.9), band([[14.4, 14.6], [14, 17.8]], 1.3), band([[18, 13.4], [19.6, 12]], 1.6)), 0.95, 3); b.drift(['wild_rose', 'berry_bush', 'azalea'], all(green, any(band([[2, 11.2], [5, 13.4]], 1.5), band([[22, 11], [20.4, 13.4]], 1.5), band([[3, 6.6], [6.6, 3]], 1.4), band([[15.8, 1.6], [18.6, 3.8]], 1.3))), 0.8, 7);
  return b.finish();
}
function blossomGarden(): Blueprint {
  const b = new Board('Blossom garden', 23, 19), pond = any(loose(13.4, 9.4, 3.9, 1.35, 2), loose(8.4, 11.6, 2.1, 1.1, 5)), walk = band([[-2, 15], [4, 15], [10, 15], [15, 14.8], [18.4, 13], [19.6, 10], [18.8, 7], [16, 5], [12, 4], [8, 5], [5.6, 7.6], [3, 9.4], [0, 10], [-2, 10]], 2.1), by = rect(18, 9, 1, 1), green = disc(11.5, 9.5, 12, 1.24);
  b.soil('moss', green); b.soil('fresh', all(pond, not(walk), not(by))); b.path('gravel', any(walk, by), 'stone');
  b.put('tea_garden', 11, 1, 0); b.put('gazebo', 21, 10, 1); b.put('koi', 2, 11, 2); for (const [x, y, r] of [[9, 15, 2], [14, 14, 2], [19, 9, 1], [14, 4, 0], [6, 7, 3]] as const) b.put('bench', x, y, r); for (const [x, y] of [[3, 15], [12, 14], [18, 12], [16, 4], [4, 8]] as const) b.put('lamp', x, y); b.put('bin', 9, 4); b.put('flower_arch', 1, 15, 1); b.put('flower_arch', 0, 9, 1);
  b.plants([['japanese_maple', 7.8, 8.2, 1.15], ['japanese_maple', 16.3, 6.8, 1.15], ['japanese_maple', 11.2, 13.2, 1.1], ['japanese_maple', 5.3, 12.8, 1.15], ['slate', 10.2, 13.2], ['boulder', 8.8, 9.2], ['slate', 7.3, 9.7], ['boulder', 7.2, 10.2], ['slate', 17.3, 11.3], ['boulder', 17.2, 11.8]]);
  b.drift(['lotus', 'water_lily'], all(pond, any(disc(12, 8.2, 1.1), disc(15.4, 10.4, 1), disc(8, 12.2, 0.9))), 0.75, 4); b.drift(['iris', 'azalea', 'iris'], all(loose(12, 9.6, 6.2, 1.35, 2), not(pond), not(walk)), 0.5, 3);
  b.grove(['cherry', 'jacaranda', 'cherry', 'magnolia'], all(green, any(band([[1.6, 6.6], [4, 3.6], [8, 1.6], [10, 1]], 2.6), band([[13.8, 1], [17, 1.6], [20.4, 4], [21.8, 7.6]], 2.8))), 1.8, 6); b.grove(['cherry', 'magnolia'], all(green, any(disc(5, 18, 1), disc(12.5, 18, 1), band([[17.6, 17], [20.4, 14.6]], 1.6))), 2.2, 4); b.grove(['bamboo'], all(green, any(disc(4.6, 5.6, 1.2), disc(19.4, 5.4, 1.1), disc(20.8, 13.4, 1))), 0.5, 4);
  b.drift(['azalea', 'wild_rose', 'hydrangea', 'wild_rose'], all(green, any(band([[2, 17], [7, 17.4], [12.4, 16.6], [17, 16.8], [20, 14.4]], 1.5), band([[2, 7.6], [4.6, 5], [7, 3], [10.4, 2.4]], 1.5), band([[13.6, 2.4], [17, 3], [19.8, 5.8], [21, 9]], 1.4))), 0.75, 5);
  return b.finish();
}
export const STARTERS: readonly { id: string; print: () => Blueprint; blurb: string }[] = [
  ...DISTRICTS,
  { id:'waterside', print:()=>plazaPrint(newWaterside(new Board('Fern Creek',11,7).s)),
    blurb:'A terrace, sheltered hide and quiet garden. Put the long edge beside a habitat.' },
  { id: 'plaza', print: welcomePlaza, blurb: 'A round plaza for the front gate, with food, flags and a lion in the middle.' },
  { id: 'picnic', print: foodCourt, blurb: 'Bright food stands around a lawn with picnic tables.' },
  { id: 'blossom', print: blossomGarden, blurb: 'A stone-edged path around a pond, under cherry trees.' },
  { id: 'lantern', print: nightGarden, blurb: 'Curving paths and many lamps. Best seen in evening light.' },
  { id: 'flamingo', print: flamingoLagoon, blurb: 'A shallow lagoon with a long view from the path.' },
  { id: 'savanna', print: savannaLookout, blurb: 'Open grassland for zebras, with a shady place to watch.' },
  { id: 'treetop', print: treetopWalk, blurb: 'Ropes and towers for small monkeys, and a path that winds around them.' },
  { id: 'spring', print: snowySpring, blurb: 'A hillside with hot springs for Japanese macaques.' },
];
