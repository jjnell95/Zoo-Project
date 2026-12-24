// Rebuild the portable Wild Shores tour with node tools/run.mjs tools/shores.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SANDBOX, SPECIES } from '../src/content/index.ts';
import { SHORES_IDS, type ShoresId } from '../src/content/ids.ts';
import { blankPlot } from '../src/content/creative.ts';
import { patch } from '../src/content/grounds-kit.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BuildingId, PropId, Rot, SetupKit, TerrainId } from '../src/core/types.ts';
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
import { parkSite } from './park-site.ts';

type Stop = [BuildingId, number, number, Rot?];
const park = blankPlot(SANDBOX);
// Species, west edge of the habitat, path to face, direction of view.
const walks: [ShoresId, number, number, 0 | 2][] = [
  // Headwaters. Follow the river from the high country down to the marsh.
  ['snowshoe_hare', 6, 17, 0],
  ['wolverine', 22, 17, 0],
  ['mountain_goat', 38, 17, 0],
  ['skunk', 8, 18, 2],
  ['blue_tongue', 23, 18, 2],
  ['snapping_turtle', 39, 18, 2],
  // Sun terraces to the east.
  ['sable_antelope', 62, 17, 0],
  ['bat_eared_fox', 79, 17, 0],
  ['dromedary', 95, 17, 0],
  ['radiated_tortoise', 64, 18, 2],
  ['leopard_gecko', 81, 18, 2],
  ['gila_monster', 94, 18, 2],
  // The canopy walk.
  ['dhole', 6, 44, 0],
  ['reticulated_python', 21, 44, 0],
  ['king_cobra', 38, 44, 0],
  ['panther_chameleon', 63, 44, 0],
  ['green_iguana', 79, 44, 0],
  ['frilled_lizard', 96, 44, 0],
  ['anaconda', 5, 45, 2],
  ['coati', 24, 45, 2],
  ['armadillo', 39, 45, 2],
  ['pangolin', 62, 45, 2],
  ['red_river_hog', 81, 45, 2],
  ['rattlesnake', 94, 45, 2],
  // Reef gardens on either side of the lighthouse lagoon.
  ['seahorse', 8, 70, 0],
  ['wrasse', 24, 70, 0],
  ['moorish_idol', 76, 70, 0],
  ['triggerfish', 94, 70, 0],
  ['cuttlefish', 6, 71, 2],
  ['wobbegong', 24, 71, 2],
  ['moray', 78, 71, 2],
  ['spider_crab', 94, 71, 2],
  // Open ocean. The sea-glass promenade ends at the dolphin theater.
  ['sand_tiger', 7, 105, 0],
  ['blue_whale', 28, 105, 0],
  ['commerson', 65, 105, 0],
  ['mahi', 91, 105, 0],
];

function build(z: SetupKit) {
  park.setup!(z);
  const s = z.sim,
    st = s.state,
    w = st.world;
  const { run, at, near, pick, free, outside, hire } = parkSite(z);
  // A river through the middle of the park widens to a lagoon. Dry
  // crossings leave the bridges and island picnic spots buildable.
  const water = (x: number, y: number) => {
    if (y < 57) {
      if (y < 6 || [17, 18, 31, 32, 44, 45].includes(y) || x <= 51 || x >= 60) return false;
      return Math.abs(x - 55.5 - Math.sin(y * 0.285)) < 2.38 + 0.5 * Math.cos(y * 0.69);
    }
    if (y <= 59 || y >= 83 || x < 40 || x > 72 || x === 56 || x === 57 || y === 70 || y === 71) return false;
    const t = Math.atan2(y - 71, x - 56),
      d = Math.hypot((x - 56) * 0.682, y - 71);
    return d > 5.24 + 0.432 * Math.sin(t * 5) && d < 10.67 + 0.52 * Math.sin(t * 6);
  };
  z.paint(2, 2, 108, 107, (x, y): TerrainId => {
    if (water(x, y)) return 'fresh';
    const n = patch(x, y, 4, 639) + 0.146 * patch(x, y, 2, 8);
    if (y < 18 && x < 51) return n > 0.7 ? 'scree' : x < 21 ? 'taiga' : 'snow';
    if (y < 30 && x < 52) return n > 0.652 ? 'meadow' : x > 34 ? 'silt' : 'woodland';
    if (x > 90 && y < 56) return n > 0.69 ? 'redearth' : 'sand';
    if (y < 31 && x > 61) return n > 0.703 ? 'redearth' : 'savanna';
    if (y < 57) return n > 0.843 ? 'leaves' : n > 0.61 ? 'jungle' : n > 0.344 ? 'moss' : 'fescue';
    if (y < 84 && Math.abs(x - 56) < 18) return n > 0.732 ? 'limestone' : n > 0.5 ? 'sand' : 'meadow';
    if (y < 84) return n > 0.76 ? 'limestone' : n > 0.321 ? 'meadow' : 'sand';
    return n > 0.76 ? 'limestone' : n > 0.55 ? 'sand' : 'lawn';
  });
  // The paths define the edge of every habitat. Side loops give
  // visitors another route to the main shows without doubling back.
  z.path(4, 5, 107, 5, 'gravel');
  z.path(4, 17, 107, 17, 'terracotta', 2);
  z.path(4, 31, 107, 31, 'flagstones', 2);
  z.path(4, 44, 107, 44, 'endgrain', 2);
  z.path(4, 57, 107, 57, 'cobblestone', 2);
  for (const x of [4, 19, 36, 51, 60, 76, 92, 107]) {
    z.path(x, 5, x, 31, x < 52 ? 'gravel' : 'terracotta');
    z.path(x, 32, x, 57, 'endgrain');
  }
  for (const y of [17, 31, 44]) z.path(51, y, 60, y, 'boardwalk', 2);
  z.path(4, 70, 107, 70, 'seaglass', 2);
  z.path(4, 84, 107, 84, 'seaglass', 2);
  for (const x of [4, 21, 38, 73, 90, 107]) z.path(x, 57, x, 84, 'seaglass');
  z.path(56, 57, 56, 84, 'boardwalk', 2);
  z.path(38, 70, 73, 70, 'boardwalk', 2);
  for (const x of [51, 61]) z.path(x, 68, x, 74, 'brick');
  for (const y of [68, 74]) z.path(51, y, 61, y, 'brick');
  z.path(4, 89, 107, 89, 'brick', 2);
  z.path(4, 105, 107, 105, 'seaglass', 2);
  for (const x of [4, 23, 48, 63, 80, 90, 107]) z.path(x, 84, x, 105, 'boardwalk');
  z.path(56, 84, 56, 109, 'brick', 3);
  for (const y of [94, 100]) z.path(48, y, 63, y, 'terrazzo', 2);
  z.path(80, 98, 90, 98, 'seaglass');
  z.path(80, 93, 90, 93, 'seaglass');
  z.path(23, 98, 27, 98, 'brick');

  const sites = new Map<ShoresId, number>();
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

  const stops: Stop[] = [
    ['show_stadium', 81, 95, 2],
    ['encounter', 26, 99],
    ['encounter', 39, 73],
    ['encounter', 20, 12, 1],
    ['encounter', 74, 14, 3],
    ['encounter', 20, 48],
    ['encounter', 79, 46, 2],
    ['lighthouse', 54, 69],
    ['gazebo', 58, 72],
    ['tea_garden', 53, 72],
    ['whale_fountain', 54, 98],
    ['gift_shop', 50, 101, 2],
    ['info_booth', 58, 103, 2],
    ['photo_booth', 53, 103, 2],
    ['family_room', 59, 101, 2],
    ['reef_tunnel', 83, 89],
    ['touch_pool', 82, 101],
    ['turtle_twirl', 85, 101],
    ['fish_chips', 62, 99],
    ['splash_pad', 61, 90],
    ['umbrella_cart', 53, 96],
    ['first_aid', 59, 96],
    ['wildlife_express', 16, 91, 2],
    ['picnic_pavilion', 10, 91, 2],
    ['balloon_cart', 58, 96],
    ['ferris_wheel', 98, 92, 2],
    ['face_paint', 91, 93],
    ['sponsor', 50, 96],
    ['noodle_house', 48, 91, 2],
    ['overlook_deck', 19, 74],
    ['swan_lake', 42, 86],
    ['butterfly_dome', 64, 86],
    ['rainforest_cafe', 60, 56],
    ['tree_house', 34, 53],
    ['insect_house', 34, 55],
    ['rock_falls', 37, 8],
    ['bat_cave', 24, 8],
    ['high_walk', 49, 29],
    ['reptile_house', 89, 29],
    ['cafeteria', 63, 34, 2],
    ['education_pavilion', 39, 34, 2],
    ['aviary', 17, 32],
    ['safari_hats', 92, 32],
    ['fountain', 61, 29],
  ];
  for (const [id, x, y, rot = 0] of stops) near(id, x, y, 12, rot);
  for (const [x, y] of [
    [19, 67],
    [91, 72],
    [23, 94],
    [81, 97],
  ])
    near('filtration_plant', x, y);
  for (const e of st.exhibits) {
    if (!e.tank || st.buildings.some((b) => b.def === 'filtration_plant' && inRange(w, b, e))) continue;
    const t = e.tiles[0];
    near('filtration_plant', t % w.w, Math.floor(t / w.w));
  }
  const rest = [
    [14, 17],
    [37, 29],
    [79, 30],
    [97, 17],
    [21, 45],
    [49, 56],
    [86, 56],
    [17, 71],
    [81, 71],
    [53, 84],
    [25, 98],
    [59, 103],
    [89, 98],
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
      y > 106 ||
      water(x + 1, y) ||
      water(x, y + 1) ||
      seats.some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) < 7)
    )
      return;
    if (hash2(x, y, 189) < 0.38) seats.push([x, y]);
  });
  for (const [i, [x, y]] of seats.entries()) pick((['bench', 'bin', 'lamp', 'trail_sign'] as const)[i % 4], x, y, (i % 4) as Rot);

  const plant = (x: number, y: number, bw: number, bh: number, mix: PropId[], density: number) =>
    z.scatter(x, y, bw, bh, mix, density, (i, j) => free(i, j) && !water(i, j));
  plant(2, 2, 49, 16, ['blue_spruce', 'aspen', 'snowdrop', 'larch', 'erratic', 'edelweiss'], 0.34);
  plant(2, 18, 49, 14, ['bald_cypress', 'sedge', 'willow', 'cinnamon_fern', 'cottonwood'], 0.31);
  plant(51, 2, 10, 55, ['cottonwood', 'sedge', 'boulder', 'cinnamon_fern', 'willow'], 0.29);
  plant(61, 2, 46, 30, ['acacia', 'feather_grass', 'protea', 'yucca', 'boulder', 'elephant_grass'], 0.248);
  plant(2, 32, 49, 26, ['banyan', 'cacao', 'caladium', 'banana', 'rain_orchid', 'elephant_ear', 'heliconia'], 0.38);
  plant(61, 32, 30, 26, ['mango', 'traveller_palm', 'hibiscus', 'maidenhair', 'banana', 'heliconia'], 0.37);
  plant(91, 32, 17, 26, ['yucca', 'boulder', 'feather_grass', 'elephant_grass'], 0.19);
  plant(2, 58, 106, 26, ['bald_cypress', 'hibiscus', 'sedge', 'magnolia', 'caladium', 'heather', 'hydrangea'], 0.22);
  plant(2, 84, 106, 24, ['beech', 'aspen', 'hibiscus', 'hydrangea', 'magnolia', 'wild_rose', 'maidenhair'], 0.22);
  z.scatter(39, 3, 36, 81, ['water_lily', 'pickerelweed', 'water_poppy', 'lotus'], 0.156, (x, y) => free(x, y) && water(x, y));
  for (const [i, [species, id]] of [...sites].entries()) {
    const points = viewSpots(s, id).filter((t) => connected(s, t) && !s.d.buildingAt[t]);
    assert.ok(points.length, 'No viewing spot for ' + species);
    const from = (t: number): [number, number] => [t % w.w, Math.floor(t / w.w)];
    hire(SPECIES[species].water === 'aquatic' ? 'aquarist' : 'keeper', from(points[points.length >> 1]), [id]);
    if (i % 2 === 0) hire('groundskeeper', from(points[0]));
    if (i % 4 === 0) hire('vet', from(points.at(-1)!));
  }
  for (const [i, b] of stations(s).entries()) {
    const id = nearestExhibit(s, b);
    assert.ok(id, 'Feeding stand ' + i);
    hire('educator', outside(b.def, b.x, b.y, b.rot), [id]);
    const event = program(s, b);
    event.next = LEAD + 1 + i * 64;
    event.days = i % 2 ? 7 : 14;
  }
  for (const [x, y] of rest) z.guests(3, x - 3, y - 3, 7, 7);
  z.guests(12, 47, 94, 18, 13);
  z.guests(7, 75, 91, 17, 14);
  z.guests(5, 49, 64, 15, 14);
}

const zoo = createSim({
  scenario: { ...park, size: [112, 112], setup: build, startMonth: 3 },
  climate: 'temperate',
  seed: 7138,
  zooName: 'Wild Shores',
  freeBuild: true,
  allResearch: true,
});
assert.deepEqual(setupIssues(zoo), []);
const original = saveSim(zoo),
  restored = loadSim(original);
const { animals, exhibits, world, buildings, staff } = restored.state;
assert.deepEqual(new Set(animals.map((a) => a.species)), new Set(SHORES_IDS));
assert.equal(exhibits.length, SHORES_IDS.length);
world.path.forEach((p, t) => {
  if (p) assert.ok(connected(restored, t), String(t));
});
for (const b of buildings) assert.ok(frontOpen(restored, b), b.def);
for (const e of exhibits) {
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
writeFileSync(process.argv[2] || 'src/content/shores.zoo.txt', (await openStore().pack(original)) + '\n');
