// Rebuild the portable Fossil Coast tour with node tools/run.mjs tools/coast.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SANDBOX, SPECIES, soilType } from '../src/content/index.ts';
import { COAST_IDS, WILDS_PROPS, WILDS_TERRAIN, TERRAIN_IDS } from '../src/content/ids.ts';
import { blankPlot } from '../src/content/creative.ts';
import { patch } from '../src/content/grounds-kit.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BuildingId, PropId, Rot, SpeciesId, SetupKit, TerrainId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { inRange } from '../src/sim/exhibits.ts';
import { LEAD, nearestExhibit, program, stations } from '../src/sim/feedings.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { dimensions, starterGroup } from '../src/sim/habitats.ts';
import { layout } from '../src/sim/layout.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { inBusiness, stadiums } from '../src/sim/shows.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { parkSite } from './park-site.ts';

type Stop = [BuildingId, number, number, Rot?];
const park = blankPlot(SANDBOX);
// Species, west edge of the habitat, path to face, direction of view.
const walks: [SpeciesId, number, number, 0 | 2][] = [
  ['polar_bear', 7, 18, 0],
  ['caribou', 22, 18, 0],
  ['yutyrannus', 34, 18, 0],
  ['beluga', 70, 18, 0],
  ['livyatan', 91, 18, 0],

  ['pachyrhinosaurus', 7, 20, 2],
  ['borealopelta', 21, 20, 2],
  ['lambeosaurus', 36, 20, 2],
  ['basilosaurus', 70, 20, 2],
  ['shonisaurus', 93, 20, 2],

  ['ceratosaurus', 7, 52, 0],
  ['deinocheirus', 23, 52, 0],
  ['flamingo', 40, 52, 0],
  ['tylosaurus', 70, 52, 0],
  ['leedsichthys', 94, 52, 0],

  ['alligator', 6, 55, 2],
  ['shunosaurus', 20, 55, 2],
  ['gallimimus', 36, 55, 2],
  ['plesiosaurus', 70, 55, 2],
  ['archelon', 87, 55, 2],
  ['eurypterus', 103, 55, 2],

  ['apatosaurus', 7, 88, 0],
  ['acrocanthosaurus', 29, 88, 0],
  ['helicoprion', 72, 88, 0],
  ['xiphactinus', 96, 88, 0],

  ['psittacosaurus', 10, 91, 2],
  ['citipati', 29, 91, 2],
  ['anomalocaris', 76, 91, 2],
  ['asteroceras', 99, 91, 2],

  // The south walk. A baboon troop to the west, and the boobies' dancing
  // ground beside the tide pools. The elephant seals follow below.
  ['hamadryas_baboon', 20, 106, 2],
  ['blue_footed_booby', 79, 106, 2],
];

// The gallery follows the water downstream. The west bank holds the land
// animals and the east bank the ocean tanks. Crossings double as overlooks.
function water(x: number, y: number): TerrainId | null {
  if (x < 53 || x > 67 || y < 12 || y > 105) return null;
  if (y < 28) {
    const r = Math.hypot((x - 60) * 1.21, y - 19);
    if (r < 6.1 + Math.cos(x * 1.89) * 0.77) return y < 19 ? 'pack_ice' : 'meltwater';
    return null;
  }
  const centre = 59.76 + 1.73 * Math.sin(y * 0.163);
  const width = 3.8 + 1.29 * Math.cos(y * 0.44);
  if (y < 45) return Math.abs(x - centre) < width * 0.48 ? 'meltwater' : null;
  if (y < 82) return Math.abs(x - centre) < width ? (y < 65 ? 'swamp' : 'reed_channel') : null;
  if (y >= 101 || (y >= 88 && y <= 91)) return null;
  return Math.abs(x - centre) < width + 0.33 ? 'tide_pool' : null;
}

function build(z: SetupKit) {
  park.setup!(z);
  const s = z.sim,
    st = s.state,
    w = st.world;
  const { run, at, near, pick, free, outside, hire } = parkSite(z);
  const ridge = (x: number, y: number) =>
    Math.max(0, 6 - Math.hypot(x - 60, y - 6), 4.63 - Math.hypot(x - 56, y - 7), 4.6 - Math.hypot(x - 64, y - 6));
  z.mold(52, 3, 16, 9, (x, y) => 2 + Math.round(ridge(x, y)));
  z.paint(2, 2, 116, 115, (x, y): TerrainId => {
    const wet = water(x, y);
    if (wet) return wet;
    const n = patch(x, y, 3.7, 437) + 0.15 * patch(x, y, 2.1, 730);
    if (y < 15 && x >= 51 && x <= 68) return ridge(x, y) > 1.3 ? 'blue_ice' : n > 0.62 ? 'moraine' : n > 0.43 ? 'glacier' : 'snow';
    if (y < 19) return n > 0.723 ? 'blue_ice' : n > 0.52 ? 'snow' : n > 0.36 ? 'moraine' : 'lichen_rock';
    if (y < 37) return n > 0.71 ? 'taiga' : n > 0.47 ? 'tundra' : n > 0.37 ? 'lichen_rock' : 'needlebed';
    if (x >= 68) return n > 0.76 ? 'tidal_rock' : n > 0.595 ? 'dunes' : n > 0.39 ? 'shell_bed' : n > 0.261 ? 'sand' : 'black_sand';
    if (y < 63) return n > 0.739 ? 'mud' : n > 0.578 ? 'moss' : n > 0.402 ? 'hummocks' : 'jungle';
    if (y < 80 && x > 30) return n > 0.7 ? 'peat' : n > 0.436 ? 'marsh' : n > 0.299 ? 'silt' : 'meadow';
    if (y < 98 && x >= 52) return n > 0.6 ? 'tidal_rock' : n > 0.42 ? 'shell_bed' : 'black_sand';
    if (y < 102) return n > 0.746 ? 'limestone' : n > 0.574 ? 'moss' : n > 0.285 ? 'jungle' : 'clay';
    return n > 0.718 ? 'limestone' : n > 0.42 ? 'meadow' : 'lawn';
  });

  // The cross walks lead to both sides of a bank of habitats. The slot
  // between the two rows leaves room for views and concession carts.
  for (const y of [18, 52, 88]) {
    const width = y === 18 ? 3 : 4;
    z.path(4, y + 1, 51, y + 1, y === 18 ? 'flagstones' : 'fossil_walk', width);
    z.path(52, y + 1, 68, y + 1, 'boardwalk', width);
    z.path(69, y + 1, 115, y + 1, 'seaglass', width);
  }
  for (const x of [4, 51, 68, 115]) z.path(x, 18, x, 106, x < 60 ? 'fossil_walk' : 'seaglass');
  for (const [x, y, end] of [
    [20, 18, 35],
    [35, 20, 35],
    [90, 18, 35],
    [39, 35, 52],
    [92, 35, 52],
    [18, 55, 70],
    [35, 55, 70],
    [85, 55, 70],
    [102, 55, 70],
    [27, 70, 106],
    [91, 70, 106],
  ])
    z.path(x, y, x, end, x < 60 ? 'endgrain' : 'seaglass');
  for (const y of [35, 70, 106]) {
    z.path(4, y, 51, y, 'cobblestone');
    z.path(51, y, 68, y, 'boardwalk');
    z.path(68, y, 115, y, 'flagstones');
  }
  // The glacier lookout is a dead end by design. A timber walk then
  // follows a winding channel to the restaurant and fossil shop.
  z.path(60, 13, 60, 17, 'boardwalk', 2);
  z.path(60, 21, 60, 87, 'boardwalk', 2);
  z.path(60, 92, 60, 101, 'boardwalk', 2);
  z.path(60, 102, 60, 117, 'terrazzo', 3);
  z.path(44, 91, 44, 106, 'terracotta', 2);
  z.path(74, 91, 74, 106, 'terracotta', 2);
  z.path(44, 101, 74, 101, 'brick', 2);
  z.path(44, 113, 74, 113, 'brick', 2);
  for (const x of [44, 74]) z.path(x, 106, x, 113, 'terracotta', 2);

  const sites = new Map<SpeciesId, number>();
  for (const [species, left, path, rot] of walks) {
    const def = SPECIES[species],
      style = 'reserve';
    const { width, depth } = dimensions(def, style);
    const x = left + (width >> 1),
      y = (rot === 2 ? path + 1 : path - depth) + (depth >> 1);
    run({ type: 'habitat', species, style, x, y, rot, variation: 103 * x + y });
    const e = s.d.byId.exhibit(s.d.exhibitAt[at(x, y)])!;
    z.animals(species, x + 0.5, y + 0.5, 1, starterGroup(def) - 1);
    sites.set(species, e.id);
  }
  // The planner above would put a seal in a tank. A bull can only rear up
  // and bellow on a beach.
  const draft = newEnclosure(s, 'elephant_seal');
  draft.shore = true;
  draft.name = 'Bellow Beach';
  const { print } = habitatPrint(s, draft)!;
  run({ type: 'stamp', x: 95, y: 107, rot: 2, print });
  const cove = st.exhibits.at(-1)!,
    herd = plannedArrival(s, cove, 'elephant_seal');
  assert.ok(herd.cmd, herd.reason);
  run(herd.cmd);
  sites.set('elephant_seal', cove.id);

  const stops: Stop[] = [
    ['show_stadium', 77, 20, 2],
    ['encounter', 36, 14, 3],
    ['encounter', 21, 47, 3],
    ['encounter', 25, 84, 3],
    ['encounter', 69, 59, 1],
    ['encounter', 92, 48, 3],
    ['encounter', 92, 22, 1],
    ['lighthouse', 65, 90],
    ['fossil_arch', 57, 103],
    ['paleo_lab', 40, 103],
    ['research_lab', 42, 110],
    ['nursery', 42, 100],
    ['fossil_pit', 39, 107],
    ['fossil_store', 55, 104],
    ['whale_fountain', 62, 107],
    ['gift_shop', 54, 111],
    ['photo_booth', 57, 110],
    ['info_booth', 62, 113],
    ['family_room', 68, 111],
    ['reef_tunnel', 72, 98],
    ['touch_pool', 84, 104],
    ['fish_chips', 63, 104],
    ['splash_pad', 68, 97],
    ['first_aid', 53, 108],
    ['wildlife_express', 18, 101],
    ['picnic_pavilion', 9, 101],
    ['balloon_cart', 56, 112],
    ['ferris_wheel', 93, 100],
    ['turtle_twirl', 94, 104],
    ['sponsor', 53, 103],
    ['overlook_deck', 54, 18],
    ['rock_falls', 64, 12],
    ['bat_cave', 19, 31],
    ['pan_mine', 24, 98],
    ['amphitheater', 11, 36, 2],
    ['rainforest_cafe', 54, 58],
    ['tree_house', 15, 51],
    ['high_walk', 42, 69],
    ['reptile_house', 17, 67],
    ['cafeteria', 53, 72, 2],
    ['butterfly_dome', 54, 81, 2],
    ['education_pavilion', 48, 29],
    ['aviary', 43, 35],
    ['noodle_house', 91, 67],
    ['safari_hats', 72, 35],
    ['gazebo', 55, 36],
    ['tea_garden', 63, 73],
  ];
  for (const [id, x, y, rot = 0] of stops) near(id, x, y, 15, rot);
  for (const e of st.exhibits) {
    if (!e.tank || st.buildings.some((b) => b.def === 'filtration_plant' && inRange(w, b, e))) continue;
    const t = e.tiles[0];
    near('filtration_plant', t % w.w, Math.floor(t / w.w));
  }
  const rest = [
    [20, 18],
    [50, 19],
    [87, 18],
    [104, 35],
    [27, 35],
    [15, 55],
    [47, 55],
    [73, 54],
    [94, 53],
    [22, 70],
    [76, 69],
    [14, 90],
    [47, 90],
    [97, 91],
    [54, 112],
    [69, 105],
  ];
  for (const [i, [x, y]] of rest.entries()) {
    if (i % 2 === 0) near('keeper_station', x, y - 1);
    near(i % 3 ? 'restroom' : 'washrooms', x, y);
    near((['coffee', 'smoothie', 'lemonade'] as const)[i % 3], x + 1, y);
    near((['pretzel_cart', 'taco_truck', 'ice_cream_cart'] as const)[i % 3], x - 1, y);
    near('drinking_fountain', x, y + 1);
    near('bin', x, y);
    near('bench', x - 1, y);
  }
  const seats: number[][] = [];
  w.path.forEach((p, t) => {
    const x = t % w.w,
      y = Math.floor(t / w.w);
    if (
      !p ||
      s.d.buildingAt[t] ||
      y > 115 ||
      water(x + 1, y) ||
      water(x, y + 1) ||
      seats.some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) < 7)
    )
      return;
    if (hash2(x, y, 189) < 0.38) seats.push([x, y]);
  });
  for (const [i, [x, y]] of seats.entries()) pick((['bench', 'bin', 'lamp', 'trail_sign'] as const)[i % 4], x, y, (i % 4) as Rot);

  // Long views of each landscape open between the buildings. On the
  // valley floor the same bank changes from wet woodland to salt pools.
  const plant = (x: number, y: number, width: number, depth: number, ids: PropId[], amount: number) =>
    z.scatter(x, y, width, depth, ids, amount, (i, j) => free(i, j) && !water(i, j));
  plant(51, 3, 18, 12, ['serac', 'serac', 'ice_arch', 'ice_slab', 'erratic', 'ice_slab'], 0.36);
  plant(
    3,
    2,
    114,
    17,
    ['mountain_hemlock', 'moss_campion', 'erratic', 'serac', 'blue_spruce', 'glacier_lily', 'snow_buttercup', 'fireweed'],
    0.29,
  );
  plant(
    3,
    19,
    114,
    19,
    [
      'arctic_poppy',
      'dwarf_birch',
      'reindeer_lichen',
      'purple_saxifrage',
      'arctic_lupine',
      'mountain_avens',
      'crowberry',
      'dwarf_willow',
      'mountain_hemlock',
      'aspen',
      'cloudberry',
    ],
    0.39,
  );
  plant(
    3,
    38,
    65,
    24,
    ['water_tupelo', 'saw_palmetto', 'bald_cypress', 'royal_fern', 'willow', 'buttonbush', 'skunk_cabbage', 'cycad'],
    0.36,
  );
  plant(3, 62, 65, 16, ['marsh_marigold', 'cardinal_flower', 'cattail', 'soft_rush', 'wild_calla', 'sedge', 'dawn_redwood', 'ginkgo'], 0.4);
  plant(3, 78, 47, 24, ['monkey_puzzle', 'tree_fern', 'wollemi', 'seed_fern', 'cycad', 'horsetail', 'ammonite', 'lycopod'], 0.29);
  plant(
    69,
    38,
    47,
    65,
    ['coconut', 'sea_oats', 'driftwood', 'cypress', 'basalt_columns', 'sea_stars', 'urchin_pool', 'mussel_bed', 'boulder'],
    0.24,
  );
  plant(52, 79, 17, 24, ['mussel_bed', 'boulder', 'urchin_pool', 'sea_stars', 'driftwood', 'arch_rock', 'sea_oats'], 0.29);
  plant(3, 102, 113, 14, ['ginkgo', 'elm', 'stone_pine', 'tree_fern', 'wild_rose', 'ammonite', 'magnolia', 'jacaranda', 'lavender'], 0.247);
  const surface = (wet: TerrainId, ids: PropId[], density: number) =>
    z.scatter(52, 12, 17, 90, ids, density, (i, j) => free(i, j) && water(i, j) === wet);
  surface('pack_ice', ['iceberg', 'ice_slab'], 0.21);
  surface('meltwater', ['iceberg'], 0.061);
  surface('swamp', ['water_tupelo', 'duckweed', 'duckweed', 'water_lily', 'spatterdock'], 0.43);
  surface('reed_channel', ['spatterdock', 'water_clover', 'soft_rush', 'cattail', 'water_lily', 'wild_rice'], 0.47);
  surface('tide_pool', ['sea_palm', 'irish_moss', 'feather_boa_kelp', 'coralline', 'surfgrass', 'sea_stars', 'urchin_pool'], 0.53);
  // Carry each landscape into the animal yards without changing the
  // keepers' soil ratios. Sanctuary structures and water stay in place.
  for (const [id, exhibit] of sites) {
    const tiles = s.d.byId.exhibit(exhibit)!.tiles;
    const soils = tiles.map((t): TerrainId => {
      const base = TERRAIN_IDS[w.terrain[t]],
        family = soilType(base);
      const n = patch(t % w.w, Math.floor(t / w.w), 3, 710);
      if (id === 'polar_bear') {
        if (family === 'salt') return 'pack_ice';
        if (family === 'snow') return n < 0.52 ? 'blue_ice' : 'snow';
        if (family === 'scree') return 'moraine';
      }
      if (id === 'caribou' && family === 'snow') return 'tundra';
      if (id === 'alligator' || id === 'deinocheirus') {
        if (family === 'fresh') return 'swamp';
        if (family === 'mud') return n > 0.44 ? 'hummocks' : 'peat';
      }
      if (id === 'flamingo') {
        if (family === 'fresh') return 'reed_channel';
        if (family === 'mud') return 'marsh';
      }
      if (id === 'yutyrannus' && family === 'scree') return 'lichen_rock';
      if (id === 'yutyrannus' && family === 'fresh') return 'meltwater';
      if ((id === 'eurypterus' || id === 'anomalocaris' || id === 'asteroceras') && family === 'reef')
        return n > 0.6 ? 'tidal_rock' : 'shell_bed';
      return base;
    });
    if (soils.some((k, i) => TERRAIN_IDS[w.terrain[tiles[i]]] !== k)) run({ type: 'terrain', terrain: soils[0], tiles, soils });
  }
  for (const [i, [species, id]] of [...sites].entries()) {
    const points = viewSpots(s, id).filter((t) => connected(s, t) && !s.d.buildingAt[t]);
    assert.ok(points.length, 'No viewing spot for ' + species);
    const from = (t: number): [number, number] => [t % w.w, Math.floor(t / w.w)];
    hire(s.d.byId.exhibit(id)!.tank ? 'aquarist' : 'keeper', from(points[points.length >> 1]), [id]);
    if (i % 2 === 0) hire('groundskeeper', from(points[0]));
    if (i % 4 === 0) hire('vet', from(points.at(-1)!));
  }
  for (const [i, b] of stations(s).entries()) {
    const id = nearestExhibit(s, b);
    assert.ok(id, 'Feeding stand ' + i);
    hire('educator', outside(b.def, b.x, b.y, b.rot), [id]);
    const event = program(s, b);
    // Each district has a dedicated educator. Advertise during the opening
    // rush, while the visitors already on these walks are choosing a stop.
    event.next = LEAD + 1 + i * 8;
    event.days = i % 2 ? 7 : 14;
  }
  for (const [x, y] of rest) z.guests(3, x - 3, y - 3, 7, 7);
  z.guests(15, 46, 104, 28, 11);
  z.guests(8, 77, 87, 22, 18);
  z.guests(6, 49, 64, 21, 15);
}

const zoo = createSim({
  scenario: { ...park, size: [120, 120], setup: build, startMonth: 5 },
  climate: 'temperate',
  seed: 4011,
  zooName: 'Fossil Coast',
  freeBuild: true,
  allResearch: true,
});
assert.deepEqual(setupIssues(zoo), []);
const original = saveSim(zoo),
  restored = loadSim(original);
const { animals, exhibits, world, buildings, staff } = restored.state;
assert.deepEqual(new Set(animals.map((a) => a.species)), new Set([...walks.map(([species]) => species), 'elephant_seal']));
assert.equal(exhibits.length, walks.length + 1);
for (const id of COAST_IDS)
  assert.ok(
    animals.some((a) => a.species === id),
    id,
  );
for (const id of WILDS_TERRAIN) assert.ok(world.terrain.includes(TERRAIN_IDS.indexOf(id)), id);
for (const id of WILDS_PROPS)
  assert.ok(
    restored.state.props.some((p) => p.def === id),
    id,
  );
world.path.forEach((p, t) => {
  if (p) assert.ok(connected(restored, t), String(t));
});
for (const b of buildings) assert.ok(frontOpen(restored, b), b.def);
for (const e of exhibits) {
  assert.deepEqual(layout(restored, e.id).filter((f) => f.key === 'door'), [], e.name);
  assert.ok(viewSpots(restored, e.id).length >= 3, e.name);
  if (e.tank)
    assert.ok(
      buildings.some((b) => b.def === 'filtration_plant' && inRange(world, b, e)),
      'No filtration for ' + e.name,
    );
  assert.ok(
    staff.some((p) => p.assigned.includes(e.id) && p.role === (e.tank ? 'aquarist' : 'keeper')),
    e.name,
  );
}
for (const a of animals) assert.ok(suitability(restored, a).score >= 90, a.species + ' ' + suitability(restored, a).score);
const talks = stations(restored).map((b) => nearestExhibit(restored, b));
assert.equal(new Set(talks).size, 6);
assert.ok(stadiums(restored).some((b) => inBusiness(restored, b)));
console.log(animals.length, 'animals in', exhibits.length, 'habitats.', talks.map((t) => restored.d.animalsIn(t!)[0].species).join(', '));
writeFileSync(process.argv[2] || 'src/content/coast.zoo.txt', (await openStore().pack(original)) + '\n');
