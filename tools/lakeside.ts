// A second working zoo. Rebuild the portable save with
// node tools/run.mjs tools/lakeside.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SANDBOX, SPECIES, BUILDINGS, BUILDING_IDS, PROP_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import { patch } from '../src/content/grounds-kit.ts';
import { footprint, frontTile, idx } from '../src/core/grid.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BuildingId, Command, PathId, PropId, Rot, SetupKit, StaffRole, SpeciesId, TerrainId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { inRange } from '../src/sim/exhibits.ts';
import { LEAD, nearestExhibit, program, stations } from '../src/sim/feedings.ts';
import { dimensions, starterGroup } from '../src/sim/habitats.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { inBusiness, stadiums } from '../src/sim/shows.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';

type Plot = [species: SpeciesId, x: number, y: number, reserve?: boolean, rot?: Rot];
type Point = [x: number, y: number];
type Venue = [id: BuildingId, x: number, y: number, rot?: Rot];
const park = blankPlot(SANDBOX);

// Coordinates are the north-west corner of each enclosure. Leave space
// for a clear viewing side, a maintenance entrance and loose planting.
const plots: Plot[] = [
  // Fossil Basin
  ['argentinosaurus', 5, 5, true],
  ['giganotosaurus', 29, 8],
  ['baryonyx', 48, 8, true],
  ['utahraptor', 67, 11],
  ['edmontonia', 7, 22, true, 2],
  ['plateosaurus', 23, 22, false, 2],
  ['centrosaurus', 38, 22, true, 2],
  ['corythosaurus', 58, 22, true, 2],
  // Deep Time and the cold-water galleries
  ['liopleurodon', 81, 7, true],
  ['sperm_whale', 101, 5, true],
  ['dunkleosteus', 82, 22, true, 2],
  ['giant_squid', 102, 22, true, 2],
  ['thresher', 95, 40],
  ['leopard_seal', 110, 40],
  ['vaquita', 97, 51, false, 2],
  ['lemon_shark', 110, 51, false, 2],
  ['harbor_seal', 96, 63, true],
  ['dugong', 110, 63],
  // The reef and the nursery tanks
  ['blue_tang', 94, 75, false, 2],
  ['clownfish', 104, 75, false, 2],
  ['lionfish', 114, 75, false, 2],
  ['moon_jelly', 97, 84],
  ['nautilus', 111, 84],
  // Northern Highlands
  ['musk_ox', 5, 40, true],
  ['arctic_fox', 23, 43],
  ['caribou', 5, 53, true, 2],
  ['yak', 21, 53, true, 2],
  ['markhor', 6, 66, true],
  ['saiga', 22, 66, true],
  ['wild_horse', 6, 78, true, 2],
  ['maned_wolf', 22, 78, true, 2],
  // Sun Trail
  ['black_rhino', 6, 91, true],
  ['grevy', 24, 94, true],
  ['patas', 37, 93, true],
  ['caracal', 6, 106, true, 2],
  ['serval', 20, 106, true, 2],
  ['impala', 33, 106, true, 2],
  ['secretary_bird', 36, 117, false, 2],
  // Kingfisher Island
  ['shoebill', 51, 55, true],
  ['scarlet_ibis', 67, 55, true],
  ['alligator', 51, 66, false, 2],
  ['gharial', 66, 66, false, 2],
  // Treehouse Walk
  ['spectacled_bear', 82, 94, true],
  ['puffin', 99, 95, true],
  ['marine_iguana', 113, 95, true],
  ['red_ruffed', 80, 107, true, 2],
  ['ocelot', 96, 107, true, 2],
  ['beaver', 112, 107, true, 2],
  ['macaw', 80, 118, false, 2],
  ['wombat', 98, 118, false, 2],
  ['wallaby', 112, 118, false, 2],
  // Lakeside Gardens
  ['river_otter', 51, 95, true],
  ['pygmy_hippo', 67, 96, true],
];

function build(z: SetupKit) {
  park.setup!(z);
  const s = z.sim,
    st = s.state,
    w = st.world;
  st.admission = 3;
  const at = (x: number, y: number) => idx(w, x, y);
  const run = (cmd: Command) => {
    const outcome = s.apply(cmd);
    if (!outcome.ok) throw Error(JSON.stringify(cmd).slice(0, 144) + ' ' + outcome.reason);
    return outcome;
  };
  const free = (x: number, y: number) => {
    const t = at(x, y);
    return !!w.owned[t] && !w.path[t] && !s.d.exhibitAt[t] && !s.d.buildingAt[t] && !s.d.propsAt.get(t)?.length;
  };
  const lake = (x: number, y: number) => {
    const a = Math.atan2(y - 64, x - 64);
    const d = Math.hypot((x - 64) * 0.93, y - 64) + 1.12 * Math.sin(5 * a + 0.28) + 1.08 * Math.cos(3 * a - 0.86);
    const island = (x >= 49 && x <= 79 && y >= 52 && y <= 76) || d < 13.5;
    const edge = d < 22.6 && x > 39 && x < 89 && y > 39 && y < 89;
    const causeway = Math.abs(x - 64) <= 1 || Math.abs(y - 64) <= 1;
    return edge && !island && !causeway;
  };
  z.paint(2, 2, 124, 123, (x, y): TerrainId => {
    const p = patch(x, y, 5, 229) + 0.24 * patch(x, y, 2, 50);
    if (lake(x, y)) return 'fresh';
    if (y < 35 && x < 79) return p > 0.73 ? 'moss' : p > 0.5 ? 'jungle' : 'leaves';
    if (x < 37 && y < 63) return p > 0.69 ? 'glacier' : p > 0.49 ? 'snow' : 'needlebed';
    if (x < 38 && y < 89) return p > 0.79 ? 'limestone' : p > 0.58 ? 'fescue' : 'prairie';
    if (x < 49 && y >= 89) return p > 0.68 ? 'savanna' : p > 0.43 ? 'straw' : 'clay';
    if (y < 38 || (x >= 93 && y <= 91)) return p > 0.76 ? 'dunes' : p > 0.53 ? 'lagoon' : 'shell_bed';
    if (x > 79 && y >= 91) return p > 0.73 ? 'woodland' : p > 0.47 ? 'moss' : 'bamboo_mat';
    if (y < 92 && x < 91) return p > 0.84 ? 'peat' : p > 0.56 ? 'meadow' : 'moss';
    return p > 0.65 ? 'meadow' : 'lawn';
  });

  const trail = (kind: PathId, width: number, ...points: Point[]) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [xx, yy] = points[i];
      z.path(x, y, xx, yy, kind, width);
    }
  };
  const cross = (x: number, top: number, bottom: number, p: PathId) => z.path(x, top, x, bottom, p);
  // Every loop meets the next walk. The two narrow causeways allow
  // the island to stay open from four directions throughout the year.
  trail('fossil_walk', 3, [4, 20], [79, 20]);
  trail('gravel', 1, [4, 20], [4, 35], [80, 35], [80, 20], [79, 20]);
  for (const x of [21, 35, 54, 75]) cross(x, 21, 35, 'flagstones');
  trail('endgrain', 1, [4, 19], [4, 4], [25, 4], [25, 6], [65, 6], [65, 9], [80, 9]);
  for (const [x, y] of [
    [25, 6],
    [45, 6],
    [65, 9],
    [80, 9],
  ])
    cross(x, y, 19, 'gravel');

  trail('seaglass', 3, [80, 20], [123, 20]);
  trail('boardwalk', 1, [80, 20], [80, 4], [122, 4], [122, 35], [80, 35]);
  cross(99, 4, 35, 'concrete');
  for (const x of [93, 123]) cross(x, 35, 92, 'boardwalk');
  cross(108, 36, 74, 'seaglass');
  for (const y of [36, 48, 60, 71, 82, 90]) z.path(93, y, 123, y, 'seaglass', 2);
  for (const x of [102, 112]) cross(x, 72, 82, 'boardwalk');
  cross(106, 83, 89, 'seaglass');

  trail('flagstones', 2, [4, 35], [4, 37], [36, 37], [36, 64]);
  for (const y of [49, 64, 74, 87]) z.path(4, y, 37, y, y < 70 ? 'flagstones' : 'gravel', 2);
  trail('endgrain', 1, [4, 37], [4, 88], [37, 88], [37, 64]);
  for (const [x, a, b] of [
    [19, 37, 49],
    [18, 49, 64],
    [19, 64, 74],
    [18, 74, 87],
  ])
    cross(x, a, b, 'gravel');

  trail('terracotta', 2, [4, 87], [4, 89], [49, 89], [49, 105]);
  trail('terracotta', 2, [4, 103], [48, 103], [48, 105], [79, 105]);
  trail('gravel', 1, [4, 89], [4, 115], [47, 115], [47, 105]);
  for (const [x, a, b] of [
    [21, 89, 103],
    [36, 89, 103],
    [18, 104, 115],
    [31, 104, 115],
  ])
    cross(x, a, b, 'gravel');

  trail('endgrain', 1, [79, 91], [124, 91], [124, 116], [79, 116], [79, 91]);
  for (const y of [103, 115]) z.path(79, y, 124, y, 'endgrain', 2);
  for (const [x, top, bottom] of [
    [96, 91, 103],
    [110, 91, 103],
    [93, 104, 116],
    [109, 104, 116],
  ])
    cross(x, top, bottom, 'endgrain');
  z.path(49, 90, 79, 90, 'cobblestone', 2);
  cross(79, 90, 91, 'cobblestone');
  z.path(49, 104, 79, 104, 'brick');
  cross(64, 91, 104, 'brick');
  trail('cobblestone', 1, [36, 37], [43, 37], [43, 39], [84, 39], [84, 37], [93, 37]);
  trail('boardwalk', 1, [37, 64], [39, 64], [39, 83], [43, 83], [43, 89]);
  trail('boardwalk', 1, [89, 37], [89, 53], [91, 53], [91, 76], [89, 76], [89, 91]);
  trail('boardwalk', 2, [64, 35], [64, 90]);
  trail('boardwalk', 2, [36, 64], [93, 64]);
  trail('boardwalk', 1, [49, 53], [79, 53], [79, 75], [49, 75], [49, 53]);
  // The grand entrance, midway and booths.
  z.path(64, 104, 64, 125, 'brick', 3);
  for (const y of [108, 115, 122]) z.path(49, y, 79, y, 'terrazzo', 2);
  for (const x of [49, 55, 59, 69, 74, 79]) cross(x, 106, 123, 'brick');
  z.path(47, 115, 49, 115, 'terracotta');
  cross(58, 108, 115, 'terrazzo');
  cross(70, 108, 115, 'terrazzo');

  const sites = new Map<SpeciesId, number>();
  for (const [species, left, top, reserve, rot = 0] of plots) {
    const def = SPECIES[species],
      style = reserve ? 'reserve' : 'natural';
    const { width, depth } = dimensions(def, style);
    const x = left + (width >> 1),
      y = top + (depth >> 1);
    run({ type: 'habitat', species, style, x, y, rot, variation: 103 * x + y });
    const e = s.d.byId.exhibit(s.d.exhibitAt[at(x, y)])!;
    const n = starterGroup(def);
    z.animals(species, x + 0.5, y + 0.5, 1, n - 1);
    sites.set(species, e.id);
  }
  // Place the midway by hand. The train runs at the foot of the
  // otter pool. The swan boats and wheel frame the opposite shore.
  const venues: Venue[] = [
    ['wildlife_express', 50, 110],
    ['gazebo', 56, 110, 2],
    ['koi', 56, 113],
    ['carousel', 60, 110, 2],
    ['tea_garden', 60, 113],
    ['encounter', 60, 107],
    ['bee_flight', 66, 110, 2],
    ['family_room', 66, 113],
    ['sponsor', 66, 107],
    ['swan_lake', 75, 110, 2],
    ['ferris_wheel', 75, 117, 2],
    ['gift_shop', 77, 120],
    ['flag_pole', 62, 122],
    ['flag_pole', 66, 122],
    ['flower_arch', 64, 119],
    ['info_booth', 62, 120, 3],
    ['balloon_cart', 66, 120, 1],
    ['safari_hats', 62, 117, 2],
    ['umbrella_cart', 66, 117, 2],
    ['lion_statue', 62, 114],
    ['photo_booth', 68, 114],
    ['fountain', 60, 118, 1],
    ['picnic_pavilion', 56, 117, 2],
    ['washrooms', 51, 117, 2],
    ['taco_truck', 52, 121],
    ['smoothie', 54, 121],
    ['noodle_house', 71, 120],
    ['playground', 71, 117, 2],
    ['nursery', 71, 110, 2],
    ['lemonade', 71, 114],
    ['face_paint', 72, 114],
    ['first_aid', 73, 114],
    ['picnic_table', 56, 121],
    ['picnic_table', 57, 121],
    ['flag_pole', 63, 108],
    ['flag_pole', 65, 108],
    // Marine annex
    ['show_stadium', 96, 60, 1],
    ['reef_tunnel', 88, 40, 1],
    ['touch_pool', 94, 38],
    ['splash_pad', 89, 84, 3],
    ['whale_fountain', 120, 37, 3],
    ['lighthouse', 119, 61],
    ['fish_chips', 107, 70],
    ['nursery', 104, 84, 1],
    // Fossil exhibits and field station
    ['paleo_lab', 39, 16],
    ['fossil_arch', 46, 18],
    ['fossil_store', 26, 17],
    ['mammoth_statue', 26, 22],
    ['pan_mine', 62, 17],
    ['bat_cave', 42, 36, 2],
  ];
  const pick = (id: BuildingId, x: number, y: number, rot: Rot) => {
    const d = BUILDINGS[id],
      [width, depth] = footprint(d, rot);
    if (x < 2 || x + width > 126 || y < 2 || y + depth > 125) return false;
    for (let i = x; i < x + width; i++)
      for (let j = y; j < y + depth; j++) {
        if (d.onPath ? !w.path[at(i, j)] || s.d.buildingAt[at(i, j)] : !free(i, j)) return false;
      }
    const f = frontTile(d, x, y, rot);
    if (d.needsPath && !w.path[at(f.x, f.y)]) return false;
    const cmd = { type: 'building' as const, def: id, x, y, rot };
    const check = s.preview(cmd);
    if (!check.ok || (d.needsPath && check.reason)) return false;
    run(cmd);
    return true;
  };
  const near = (id: BuildingId, x: number, y: number, radius = 16, first: Rot = 0) => {
    const order = ([first, 0, 1, 2, 3] as Rot[]).filter((v, i, l) => l.indexOf(v) === i);
    for (let gap = 0; gap <= radius; gap++) {
      for (let j = -gap; j <= gap; j++)
        for (const i of gap === Math.abs(j) ? [0] : [gap - Math.abs(j), Math.abs(j) - gap]) {
          for (const rot of order) if (pick(id, x + i, y + j, rot)) return st.buildings.at(-1)!;
        }
    }
    throw Error('No site for ' + [id, x, y].join(' '));
  };
  for (const [id, x, y, rot = 0] of venues) near(id, x, y, 12, rot);
  // Share a filter between tanks where their service radii overlap.
  for (const [x, y] of [
    [97, 16],
    [99, 28],
    [107, 43],
    [107, 65],
    [108, 87],
  ])
    near('filtration_plant', x, y);
  const outside = (def: BuildingId, x: number, y: number, rot: Rot) => {
    const f = frontTile(BUILDINGS[def], x, y, rot);
    return [f.x, f.y] as Point;
  };
  // Care stations and guest stops at each fork.
  const stops: Venue[] = [
    ['reptile_house', 33, 35],
    ['fossil_pit', 67, 35],
    ['rock_falls', 68, 18],
    ['insect_house', 71, 34],
    ['amphitheater', 16, 35],
    ['bat_cave', 29, 39],
    ['high_walk', 35, 52],
    ['turtle_twirl', 16, 76],
    ['tree_house', 35, 67],
    ['petting_farm', 15, 117],
    ['overlook_deck', 28, 90],
    ['encounter', 22, 101],
    ['primate_house', 87, 92],
    ['butterfly_dome', 90, 108],
    ['aviary', 90, 119],
    ['rainforest_cafe', 114, 93],
    ['education_pavilion', 111, 118],
    ['sponsor', 70, 76],
    ['encounter', 56, 74],
    ['tree_house', 50, 58],
    ['cafeteria', 85, 37],
    ['fish_chips', 113, 20],
    ['coffee', 81, 4],
    ['overlook_deck', 81, 38],
    ['touch_pool', 91, 74],
    ['lighthouse', 102, 37],
    ['snack_kiosk', 107, 60],
    ['viewing_blind', 49, 72],
    ['koi', 63, 52],
    ['research_lab', 22, 41],
    ['vet_hospital', 18, 34],
    ['vet_hospital', 84, 92],
    ['vet_hospital', 101, 58],
    ['vet_hospital', 44, 87],
    ['keeper_station', 64, 15],
    ['keeper_station', 32, 69],
    ['keeper_station', 48, 104],
    ['keeper_station', 97, 91],
    ['sponsor', 90, 55],
    ['encounter', 63, 32],
  ];
  for (const [id, x, y, rot = 0] of stops) near(id, x, y, 16, rot);

  const courts: Point[] = [
    [12, 19],
    [44, 20],
    [69, 21],
    [100, 20],
    [119, 36],
    [108, 49],
    [106, 73],
    [98, 91],
    [19, 49],
    [21, 64],
    [18, 77],
    [36, 89],
    [19, 103],
    [63, 53],
    [79, 65],
    [56, 75],
    [64, 91],
    [79, 104],
    [107, 104],
    [91, 116],
    [120, 115],
    [49, 115],
  ];
  const snacks: BuildingId[] = ['pretzel_cart', 'fish_chips', 'ice_cream_cart', 'pizza_stand', 'popcorn_cart', 'snack_kiosk'];
  for (const [i, [x, y]] of courts.entries()) {
    near(i % 4 ? 'restroom' : 'family_room', x, y);
    near(snacks[i % snacks.length], x - 2, y);
    near(i % 3 === 0 ? 'lemonade' : i % 3 === 1 ? 'smoothie' : 'soda_fountain', x + 2, y);
    if (i % 2 === 0) near('picnic_table', x + 2, y + 1);
    near('bin', x, y);
    near('bench', x - 2, y);
    near('lamp', x + 3, y);
    near('drinking_fountain', x + 1, y);
  }
  // Every rest stop has its own bins. Keep the middle of longer
  // stretches of path clear for sightseeing and passing guests.
  const furniture: Point[] = [];
  w.path.forEach((p, t) => {
    if (!p || s.d.buildingAt[t]) return;
    const x = t % w.w,
      y = (t / w.w) | 0;
    const next = furniture.some(([i, j]) => Math.abs(i - x) + Math.abs(j - y) < 7);
    if (next || y >= 124 || hash2(x, y, 97) > 0.56) return;
    furniture.push([x, y]);
  });
  for (const [i, [x, y]] of furniture.entries())
    pick((['bin', 'bench', 'bin', 'lamp', 'trail_sign', 'bench'] as const)[i % 6], x, y, (i % 4) as Rot);

  // A distinct planting scheme for each landscape. Float the smaller
  // water plants close to the shore and preserve sight lines over the lake.
  const beds = (x: number, y: number, bw: number, bh: number, mix: PropId[], density: number) => {
    z.scatter(x, y, bw, bh, mix, density, (i, j) => free(i, j) && !lake(i, j));
  };
  beds(3, 3, 76, 32, ['dawn_redwood', 'lycopod', 'horsetail', 'seed_fern', 'cycad', 'ammonite', 'giant_fern', 'tree_fern', 'ginkgo'], 0.31);
  beds(80, 3, 45, 35, ['royal_palm', 'eucalyptus', 'sea_oats', 'coconut', 'lavender', 'quiver_tree', 'mangrove'], 0.34);
  beds(93, 38, 32, 53, ['traveller_palm', 'hibiscus', 'elephant_ear', 'sea_oats', 'fan_palm', 'sandstone_slab', 'heliconia'], 0.36);
  beds(
    3,
    36,
    33,
    29,
    ['heather', 'cloudberry', 'bristlecone', 'blue_spruce', 'larch', 'douglas_fir', 'erratic', 'lingonberry', 'snowdrop'],
    0.4,
  );
  beds(3, 65, 34, 22, ['edelweiss', 'aspen', 'cottonwood', 'rowan', 'feather_grass', 'coneflower', 'sunflower', 'sagebrush'], 0.34);
  beds(
    3,
    88,
    45,
    37,
    ['acacia', 'sausage_tree', 'palo_verde', 'joshua_tree', 'ocotillo', 'coral_tree', 'yucca', 'agave', 'elephant_grass', 'thorn_scrub'],
    0.31,
  );
  beds(
    79,
    92,
    46,
    33,
    ['cacao', 'mango', 'tree_fern', 'caladium', 'rain_orchid', 'bamboo', 'cinnamon_fern', 'maidenhair', 'banana', 'banyan'],
    0.43,
  );
  beds(
    37,
    36,
    55,
    54,
    [
      'elm',
      'beech',
      'aspen',
      'magnolia',
      'dogwood',
      'willow',
      'cottonwood',
      'iris',
      'bald_cypress',
      'pitcher',
      'sedge',
      'wild_rice',
      'hydrangea',
    ],
    0.33,
  );
  beds(
    48,
    90,
    31,
    36,
    ['jacaranda', 'cherry', 'cypress', 'olive', 'wild_rose', 'lavender', 'protea', 'flower_bed_red', 'poppy', 'lupine', 'pampas'],
    0.57,
  );
  z.scatter(
    39,
    39,
    51,
    51,
    ['water_poppy', 'pickerelweed', 'water_lily', 'water_hyacinth', 'lotus', 'victoria_lily'],
    0.34,
    (i, j) => free(i, j) && lake(i, j) && (!lake(i - 1, j) || !lake(i, j + 1) || !lake(i + 1, j) || !lake(i, j - 1) || hash2(i, j, 5) < 0.074),
  );
  const reef = s.d.byId.exhibit(sites.get('clownfish')!)!;
  for (const t of reef.tiles) {
    if (s.d.buildingAt[t] || s.d.propsAt.get(t)?.length) continue;
    z.prop('organ_pipe', (t % w.w) + 0.25, Math.floor(t / w.w) + 0.25);
    break;
  }
  // The ridges beyond the walks soften the boundary of the playable site.
  for (const [x, y, d, l] of [
    [14, 121, 4, 3],
    [28, 121, 3, 2],
    [32, 42, 3, 2],
    [53, 5, 2, 1],
    [23, 4, 2, 1],
  ])
    z.hill(x, y, d, l);

  const hire = (role: StaffRole, [x, y]: Point, exhibits: number[] = []) => {
    z.staff(role, x, y);
    if (exhibits.length) run({ type: 'assign', staff: st.staff.at(-1)!.id, exhibits });
  };
  // Give each care team a short walk between neighbors. The large northern
  // reserves and the tanks get a dedicated zookeeper or aquarist.
  const teams: SpeciesId[][] = [
    ['argentinosaurus'],
    ['giganotosaurus'],
    ['baryonyx'],
    ['utahraptor'],
    ['edmontonia'],
    ['plateosaurus'],
    ['centrosaurus'],
    ['corythosaurus'],
    ['musk_ox', 'caribou'],
    ['arctic_fox', 'yak'],
    ['markhor', 'wild_horse'],
    ['saiga', 'maned_wolf'],
    ['black_rhino', 'caracal'],
    ['grevy', 'serval'],
    ['patas', 'impala', 'secretary_bird'],
    ['shoebill', 'alligator'],
    ['scarlet_ibis', 'gharial'],
    ['spectacled_bear', 'red_ruffed'],
    ['puffin', 'ocelot'],
    ['marine_iguana', 'beaver'],
    ['macaw', 'wombat', 'wallaby'],
    ['river_otter', 'pygmy_hippo'],
  ];
  for (const [species, id] of sites) if (s.d.byId.exhibit(id)!.tank) teams.push([species]);
  for (const [i, group] of teams.entries()) {
    const ids = group.map((species) => sites.get(species)!);
    const tank = s.d.byId.exhibit(ids[0])!.tank;
    const choices = viewSpots(s, ids[0]).filter((t) => !s.d.buildingAt[t] && connected(s, t));
    assert.ok(choices.length, group[0]);
    const start = (k: number): Point => [choices[k] % w.w, Math.floor(choices[k] / w.w)];
    hire(tank ? 'aquarist' : 'keeper', start(choices.length >> 1), ids);
    if (i % 2 === 0) hire('groundskeeper', start(0));
    if (i % 4 === 0) hire('vet', start(choices.length - 1));
  }
  for (const [i, b] of stations(s).entries()) {
    const target = nearestExhibit(s, b);
    assert.ok(target);
    hire('educator', outside(b.def, b.x, b.y, b.rot), [target]);
    const f = program(s, b);
    f.next = LEAD + 1;
    f.days = i % 2 ? 7 : 14;
  }
  for (const b of st.buildings) {
    if (b.def === 'keeper_station' || b.def === 'washrooms') hire('groundskeeper', outside(b.def, b.x, b.y, b.rot));
  }
  for (const [i, [x, y]] of courts.entries()) z.guests(i % 3 === 0 ? 4 : 3, x - 3, y - 3, 7, 7);
  z.guests(12, 50, 107, 28, 16);
  z.guests(6, 94, 56, 19, 12);
  z.guests(7, 54, 23, 18, 13);
  z.guests(6, 16, 95, 12, 13);
  z.guests(5, 54, 65, 10, 12);
  z.guests(6, 56, 99, 10, 9);
}

const zoo = createSim({
  scenario: { ...park, size: [128, 128], setup: build, startMonth: 4 },
  climate: 'temperate',
  seed: 921434,
  zooName: 'Lakeside Wildlife Park',
  freeBuild: true,
  allResearch: true,
});
assert.deepEqual(setupIssues(zoo), []);
const original = saveSim(zoo),
  restored = loadSim(original);
const { animals, exhibits, buildings, props, world } = restored.state;
assert.equal(exhibits.length, plots.length);
assert.deepEqual(new Set(animals.map((a) => a.species)), new Set(plots.map(([id]) => id)));
for (const id of PROP_IDS.slice(PROP_IDS.indexOf('aspen'), PROP_IDS.indexOf('bubble_coral') + 1)) {
  assert.ok(
    props.some((p) => p.def === id),
    id,
  );
}
for (const id of BUILDING_IDS.slice(BUILDING_IDS.indexOf('taco_truck'), BUILDING_IDS.indexOf('mammoth_statue') + 1)) {
  assert.ok(
    buildings.some((b) => b.def === id),
    id,
  );
}
for (const [i, id] of TERRAIN_IDS.entries()) assert.ok(world.terrain.includes(i), id);
world.path.forEach((p, t) => {
  if (p) assert.ok(connected(restored, t), String(t));
});
for (const a of animals) assert.ok(suitability(restored, a).score >= 90, a.species);
for (const b of buildings) assert.ok(frontOpen(restored, b), b.def);
for (const e of exhibits) {
  assert.ok(viewSpots(restored, e.id).length >= 3, e.name);
  if (e.tank)
    assert.ok(
      buildings.some((b) => b.def === 'filtration_plant' && inRange(world, b, e)),
      e.name,
    );
  assert.ok(
    restored.state.staff.some((p) => p.assigned.includes(e.id) && p.role === (e.tank ? 'aquarist' : 'keeper')),
    e.name,
  );
}
assert.equal(new Set(stations(restored).map((b) => nearestExhibit(restored, b))).size, 4);
assert.ok(stadiums(restored).some((b) => inBusiness(restored, b)));
console.log(animals.length, 'animals in', exhibits.length, 'habitats with', restored.state.staff.length, 'staff');
writeFileSync(process.argv[2] || 'src/content/lakeside.zoo.txt', (await openStore().pack(original)) + '\n');
