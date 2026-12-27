// A small working park highlighting perched birds. Rebuild with
// node tools/run.mjs tools/canopy.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SANDBOX, SPECIES } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import { patch } from '../src/content/grounds-kit.ts';
import { FOREST_FLYERS } from '../src/core/canopy.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BuildingId, PropId, Rot, SetupKit, SpeciesId, TerrainId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { takeWing } from '../src/sim/animal-flight.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { region } from '../src/sim/animal-nav.ts';
import { LEAD, nearestExhibit, program, stations } from '../src/sim/feedings.ts';
import { dimensions, starterGroup } from '../src/sim/habitats.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { parkSite } from './park-site.ts';

const park = blankPlot(SANDBOX);
const plots: [SpeciesId, number, number, Rot][] = [
  // Owl Ridge, along the back of the park
  ['barn_owl', 5, 5, 0],
  ['snowy_owl', 17, 5, 0],
  ['great_grey_owl', 28, 5, 0],
  ['eagle_owl', 39, 5, 0],
  ['peregrine', 50, 5, 0],
  // Lookouts across the lagoon
  ['toucan', 5, 15, 2],
  ['hornbill', 7, 28, 0],
  ['bald_eagle', 48, 15, 2],
  ['kingfisher', 46, 28, 0],
  // Red Gum Walk
  ['kookaburra', 7, 38, 2],
  ['cockatoo', 21, 38, 0],
  ['lorikeet', 36, 38, 0],
  // The macaw gardens, either side of the entrance
  ['macaw', 19, 49, 2],
  ['hyacinth', 35, 49, 2],
];

function build(z: SetupKit) {
  park.setup!(z);
  const s = z.sim,
    st = s.state,
    w = st.world;
  const { at, free, run, pick, near, outside, hire } = parkSite(z);
  const pond = (x: number, y: number) => {
    const a = Math.atan2(y - 25, x - 32);
    return Math.hypot((x - 32) * 0.76, y - 25) < 9.1 + 0.65 * Math.cos(5 * a) && Math.hypot(x - 32, y - 25) > 3.7 && x !== 32 && y !== 25;
  };
  z.paint(2, 2, 60, 59, (x, y): TerrainId => {
    const n = patch(x, y, 4, 23) + 0.18 * patch(x, y, 2, 9);
    if (pond(x, y)) return 'fresh';
    if (y < 15 && x > 16 && x < 33) return n > 0.65 ? 'scree' : 'snow';
    if (y < 15 && x >= 33) return n > 0.63 ? 'scree' : 'taiga';
    if (y < 15) return n > 0.75 ? 'meadow' : 'woodland';
    if ((x < 20 && y < 36) || y > 48) return n > 0.81 ? 'leaves' : n > 0.51 ? 'jungle' : 'moss';
    if (x > 45 && y < 36) return n > 0.72 ? 'silt' : n > 0.35 ? 'woodland' : 'limestone';
    return n > 0.75 ? 'fescue' : n > 0.41 ? 'meadow' : 'lawn';
  });
  // Keep all walks connected, including the four bridges to the island.
  z.path(32, 36, 32, 61, 'brick', 3);
  z.path(4, 13, 60, 13, 'flagstones', 2);
  z.path(4, 25, 60, 25, 'boardwalk');
  z.path(32, 13, 32, 36, 'boardwalk');
  z.path(4, 36, 60, 36, 'terracotta', 2);
  z.path(4, 46, 60, 46, 'endgrain', 2);
  z.path(10, 57, 54, 57, 'brick', 2);
  for (const x of [4, 15, 27, 38, 49, 60]) z.path(x, 4, x, 13, 'gravel');
  for (const x of [4, 18, 46, 60]) z.path(x, 13, x, 25, 'gravel');
  z.path(4, 4, 60, 4, 'gravel');
  for (const x of [4, 18, 45, 60]) z.path(x, 25, x, 36, 'boardwalk');
  for (const x of [4, 18, 47, 60]) z.path(x, 37, x, 46, 'endgrain');
  for (const x of [10, 17, 46, 54]) z.path(x, 47, x, 57, 'terracotta');
  for (const y of [40, 44]) z.path(47, y, 60, y, 'flagstones');
  z.path(52, 36, 52, 46, 'flagstones');

  const sites = new Map<SpeciesId, number>();
  for (const [species, left, top, rot] of plots) {
    const def = SPECIES[species],
      style = 'reserve';
    const { width, depth } = dimensions(def, style);
    const x = left + (width >> 1),
      y = top + (depth >> 1);
    // Turn the falcon's rock ledge away from the launch area.
    const variation = 39 * x + 7 * y + (species === 'peregrine' ? 1 : 0);
    run({ type: 'habitat', species, style, x, y, rot, variation });
    const e = s.d.byId.exhibit(s.d.exhibitAt[at(x, y)])!;
    z.animals(species, x + 0.5, y + 0.5, 1, starterGroup(def) - 1);
    sites.set(species, e.id);
  }
  // Book talks on three walks, with an educator at the front of each stand.
  const amenities: [BuildingId, number, number, Rot?][] = [
    ['encounter', 14, 48, 2],
    ['encounter', 56, 27, 0],
    ['encounter', 16, 12, 0],
    ['aviary', 54, 37],
    ['butterfly_dome', 56, 41],
    ['amphitheater', 6, 47, 2],
    ['rainforest_cafe', 48, 48],
    ['rock_falls', 11, 51],
    ['gift_shop', 29, 57],
    ['tea_garden', 29, 23],
    ['gazebo', 33, 26],
    ['photo_booth', 34, 58],
    ['washrooms', 17, 58],
    ['first_aid', 37, 58],
    ['playground', 55, 53],
    ['keeper_station', 18, 24],
    ['keeper_station', 46, 21],
    ['keeper_station', 49, 44],
  ];
  for (const [b, x, y, r = 0] of amenities) near(b, x, y, 9, r);
  const pauses = [
    [17, 11],
    [46, 10],
    [17, 28],
    [45, 33],
    [17, 45],
    [47, 55],
  ];
  for (const [i, [x, y]] of pauses.entries()) {
    near('restroom', x, y);
    near(i % 2 ? 'smoothie' : 'lemonade', x + 1, y);
    near(i % 2 ? 'pretzel_cart' : 'ice_cream_cart', x - 1, y);
    near('drinking_fountain', x, y + 1);
    near('bin', x, y);
    near('bench', x - 1, y);
  }
  const furniture: number[][] = [];
  w.path.forEach((p, t) => {
    if (!p || s.d.buildingAt[t]) return;
    const x = t % w.w,
      y = Math.floor(t / w.w);
    if (y >= 60 || pond(x + 1, y) || pond(x, y + 1) || furniture.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 7)) return;
    if (hash2(x, y, 42) < 0.53) furniture.push([x, y]);
  });
  for (const [i, [x, y]] of furniture.entries()) pick((['bench', 'bin', 'lamp', 'trail_sign'] as const)[i % 4], x, y, (i % 4) as Rot);

  const garden = (x: number, y: number, bw: number, bh: number, mix: PropId[], density: number) =>
    z.scatter(x, y, bw, bh, mix, density, (i, j) => free(i, j) && !pond(i, j));
  garden(2, 2, 15, 11, ['cedar', 'beech', 'aspen', 'coneflower', 'heather'], 0.37);
  garden(17, 2, 17, 11, ['dwarf_willow', 'cloudberry', 'sedge', 'boulder', 'edelweiss'], 0.28);
  garden(34, 2, 28, 11, ['blue_spruce', 'aspen', 'snowdrop', 'larch', 'erratic'], 0.38);
  garden(2, 14, 16, 22, ['banyan', 'cacao', 'caladium', 'heliconia', 'rain_orchid', 'elephant_ear'], 0.32);
  garden(45, 14, 17, 22, ['bald_cypress', 'cottonwood', 'sedge', 'cinnamon_fern', 'willow'], 0.34);
  garden(18, 14, 27, 22, ['magnolia', 'wild_rose', 'sedge', 'cinnamon_fern', 'cottonwood', 'hydrangea'], 0.24);
  z.scatter(19, 16, 27, 20, ['water_lily', 'pickerelweed', 'water_poppy', 'lotus'], 0.17, (x, y) => free(x, y) && pond(x, y));
  garden(2, 36, 60, 11, ['eucalyptus', 'protea', 'yucca', 'coneflower', 'feather_grass', 'elephant_grass'], 0.31);
  garden(2, 47, 60, 14, ['mango', 'traveller_palm', 'rain_orchid', 'hibiscus', 'maidenhair', 'banana', 'heliconia'], 0.32);
  for (const [i, id] of Array.from(sites.values()).entries()) {
    const points = viewSpots(s, id).filter((t) => connected(s, t) && !s.d.buildingAt[t]);
    assert.ok(points.length, 'No viewing spot for ' + id);
    const start = (t: number): [number, number] => [t % w.w, Math.floor(t / w.w)];
    hire('keeper', start(points[points.length >> 1]), [id]);
    if (i % 3 === 0) hire('groundskeeper', start(points[0]));
    if (i % 5 === 0) hire('vet', start(points.at(-1)!));
  }
  for (const [i, b] of stations(s).entries()) {
    const target = nearestExhibit(s, b);
    assert.ok(target);
    hire('educator', outside(b.def, b.x, b.y, b.rot), [target]);
    const f = program(s, b);
    f.next = LEAD + 1 + i * 90;
    f.days = 7;
  }
  for (const [x, y] of pauses) z.guests(4, x - 3, y - 3, 7, 7);
  z.guests(7, 29, 47, 7, 13);
}

const zoo = createSim({
  scenario: { ...park, size: [64, 64], setup: build, startMonth: 5 },
  climate: 'temperate',
  seed: 23478,
  zooName: 'Canopy Bird Park',
  freeBuild: true,
  allResearch: true,
});
assert.deepEqual(setupIssues(zoo), []);
for (const e of zoo.state.exhibits) {
  const group = zoo.d.animalsIn(e.id);
  const r = region(zoo, e.id)!;
  assert.ok(r.boughs.length >= 2, e.name);
  const airborne = group.some((a) => takeWing(zoo, a, r, group, bodyFor(zoo, a)));
  assert.ok(airborne, 'No clear takeoff in ' + e.name);
}
const original = saveSim(zoo),
  restored = loadSim(original);
const { animals, exhibits, world, buildings } = restored.state;
assert.deepEqual(new Set(animals.map((a) => a.species)), FOREST_FLYERS);
assert.equal(exhibits.length, plots.length);
world.path.forEach((p, t) => {
  if (p) assert.ok(connected(restored, t), String(t));
});
for (const a of animals) assert.ok(suitability(restored, a).score >= 90, a.species);
for (const b of buildings) assert.ok(frontOpen(restored, b), b.def);
for (const e of exhibits) assert.ok(viewSpots(restored, e.id).length >= 3, e.name);
assert.equal(new Set(stations(restored).map((b) => nearestExhibit(restored, b))).size, 3);
console.log(animals.length, 'birds in', exhibits.length, 'habitats,', animals.filter((a) => a.act === 'fly').length, 'airborne');
writeFileSync(process.argv[2] || 'src/content/canopy.zoo.txt', (await openStore().pack(original)) + '\n');
