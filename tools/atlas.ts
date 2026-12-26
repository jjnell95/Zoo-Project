// Atlas Gardens, a portable zoo built with the same planners a player uses.
// Regenerate after changing the design with node tools/run.mjs tools/atlas.ts
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { SPECIES, SANDBOX, BUILDINGS } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import type { SetupKit, BuildingId, PathId, StaffRole, SpeciesId, HabitatStyle, PropId, Rot, Command, TerrainId } from '../src/core/types.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { suitability } from '../src/sim/suitability.ts';
import { dimensions, starterGroup } from '../src/sim/habitats.ts';
import { layout as exhibitLayout } from '../src/sim/layout.ts';
import { inRange } from '../src/sim/exhibits.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { openStore } from '../src/saves.ts';
import { patch } from '../src/content/grounds-kit.ts';

// Each loop has a dirt or brick walk on the west and a boardwalk or cobblestones on the east.
const rows: [north: number, south: number, west: SpeciesId[], east: SpeciesId[]][] = [
  [2, 15,
    ['diplodocus', 'amargasaurus', 'brachiosaurus', 'parasaurolophus', 'gaur', 'nilgai'],
    ['megalodon', 'mosasaurus', 'elasmosaurus', 'tiger_shark', 'great_white']],
  [15, 28,
    ['spinosaurus', 'dilophosaurus', 'velociraptor', 'tyrannosaurus', 'carnotaurus', 'allosaurus'],
    ['humpback', 'orca', 'narwhal', 'beluga', 'ichthyosaurus', 'leatherback']],
  [28, 40,
    ['pachycephalosaurus', 'kentrosaurus', 'stegosaurus', 'ankylosaurus', 'therizinosaurus', 'chital', 'blackbuck'],
    ['dolphin', 'sea_otter', 'sea_lion', 'walrus', 'ribbon_seal', 'pacific_dolphin', 'harbor_seal']],
  [40, 51,
    ['iguanodon', 'styracosaurus', 'triceratops', 'dimetrodon', 'protoceratops', 'fishing_cat', 'painted_stork'],
    ['hammerhead', 'sawfish', 'reef_shark', 'manta_ray', 'eagle_ray', 'zebra_shark', 'bluespot']],
  [51, 62,
    ['dodo', 'thylacine', 'mammoth', 'woolly_rhino', 'smilodon', 'megatherium', 'bighorn', 'sloth_bear'],
    ['whale_shark', 'sea_turtle', 'octopus', 'sunfish', 'manatee', 'marlin', 'bluefin']],
  [66, 79,
    ['elephant', 'hippo', 'waterbuck', 'white_rhino', 'eland', 'ostrich', 'warthog', 'indian_rhino'],
    ['polar_bear', 'penguin', 'emperor_penguin', 'snow_leopard', 'ibex', 'amur_tiger', 'alpaca', 'asian_elephant']],
  [79, 89,
    ['painted_dog', 'coyote', 'hyena', 'aardwolf', 'leopard', 'lion', 'cheetah', 'cougar', 'lynx'],
    ['bison', 'pronghorn', 'elk', 'moose', 'brown_bear', 'gray_wolf', 'red_deer', 'prairie_dog']],
  [89, 99,
    ['gemsbok', 'camel', 'kangaroo', 'fennec', 'aardvark', 'meerkat', 'wild_ass', 'scimitar_oryx', 'emu'],
    ['raccoon', 'american_badger', 'honey_badger', 'black_bear', 'red_fox', 'red_panda', 'giant_panda', 'peafowl', 'clouded_leopard']],
  [99, 109,
    ['capybara', 'crocodile', 'sandhill_crane', 'crowned_crane', 'flamingo', 'guineafowl', 'giant_anteater', 'kudu', 'bongo'],
    ['trumpeter_swan', 'wild_turkey', 'chimpanzee', 'mandrill', 'gorilla', 'orangutan', 'lemur', 'okapi', 'sun_bear']],
  [109, 118,
    ['giant_tortoise', 'sulcata', 'komodo_dragon', 'gazelle', 'wildebeest', 'zebra', 'giraffe', 'buffalo'],
    ['whitetail', 'tiger', 'jaguar', 'tapir', 'black_panther', 'cassowary', 'koala', 'tasmanian_devil', 'lion_tailed_macaque']],
];

// Keep a crossing between the paths, even when the neighbors are giant dinosaurs.
function layout(herd: SpeciesId[], height: number) {
  const plots = herd.map((id) => {
    const d = SPECIES[id];
    const regular = dimensions(d, 'natural'),
      small = dimensions(d, 'box');
    return { id, style: 'natural' as HabitatStyle, boxWidth: undefined as number | undefined, small, turned: false, w: regular.width, h: regular.depth };
  });
  const order = plots.slice().sort((a, b) => (b.h > height ? 50 : 0) - (a.h > height ? 50 : 0) + (b.w - b.small.width) - (a.w - a.small.width));
  const spare = () => 57 - plots.reduce((n, p) => n + p.w + 1, 0);
  for (const p of order)
    if (p.h > height || spare() < 4) {
      p.style = 'box';
      p.w = p.small.width;
      p.h = p.small.depth;
    }
  // Fit long habitats north to south first. This leaves a crossing and
  // a verge beside the rail without undersizing any animal's enclosure.
  for (const p of plots.slice().sort((x, y) => (y.w - y.h) - (x.w - x.h))) {
    if (spare() >= 4) break;
    if (p.w <= height && p.w > p.h) {
      [p.w, p.h] = [p.h, p.w];
      p.turned = true;
    }
  }
  // Use the player's adjustable box tool in the busiest corridors.
  for (const p of plots.slice().sort((x, y) => y.w - x.w)) {
    if (spare() >= 2) break;
    if (p.style !== 'box') continue;
    for (let w = p.w - 1; w >= 5 && spare() < 2; w--) {
      const { depth } = dimensions(SPECIES[p.id], 'box', w);
      if (depth > height) break;
      p.w = p.boxWidth = w;
      p.h = depth;
      p.turned = false;
    }
  }
  assert(spare() >= 0 && plots.every(p => p.h <= height), herd.join(' '));
  return { plots, extra: spare() };
}

const park = blankPlot(SANDBOX);
function gardens(z: SetupKit) {
  park.setup!(z);
  const s = z.sim,
    st = s.state,
    w = st.world;
  st.admission = 2.8;
  const run = (cmd: Command) => {
    const r = s.apply(cmd);
    if (!r.ok) throw Error(JSON.stringify(cmd).slice(0, 130) + ' ' + r.reason);
    return r;
  };
  const at = (x: number, y: number) => y * w.w + x;
  const free = (x: number, y: number) => {
    const t = at(x, y);
    return w.owned[t] && !s.d.exhibitAt[t] && !s.d.buildingAt[t] && !w.path[t] && !s.d.propsAt.get(t)?.length;
  };
  const terrain = (x: number, y: number): TerrainId => {
    if ((x >= 60 && x <= 68) || (y >= 62 && y <= 66) || y > 118) return 'meadow';
    const v = patch(x, y, 6, 99);
    if (x < 60)
      return y < 51 ? (v > 0.5 ? 'moss' : 'jungle') : y < 62 ? (v > 0.5 ? 'snow' : 'taiga') : y < 99 ? (v > 0.54 ? 'savanna' : 'prairie') : 'meadow';
    return y < 62
      ? v > 0.44
        ? 'dunes'
        : 'lagoon'
      : y < 79
        ? v > 0.52
          ? 'glacier'
          : 'snow'
        : y < 99
          ? v > 0.52
            ? 'woodland'
            : 'meadow'
          : v > 0.46
            ? 'jungle'
            : 'moss';
  };
  z.paint(2, 2, 124, 123, (x, y) => terrain(x, y));
  z.path(64, 118, 64, 125, 'brick', 3);
  for (const x of [3, 60, 68, 125]) z.path(x, 2, x, 118, x === 125 ? 'boardwalk' : x === 3 ? 'gravel' : 'cobblestone');
  for (const y of [2, ...rows.map((r) => r[1]), 66]) {
    const middle = y === 62 || y === 66 || y === 118;
    z.path(3, y, 60, y, middle ? 'terrazzo' : y < 51 ? 'fossil_walk' : y < 62 ? 'gravel' : y < 99 ? 'terracotta' : 'brick');
    z.path(61, y, 67, y, 'terrazzo');
    z.path(68, y, 125, y, middle ? 'terrazzo' : y < 62 ? 'seaglass' : y < 99 ? 'flagstones' : 'endgrain');
  }
  const caretakers = (role: StaffRole, x: number, y: number, plots: number[]) => {
    z.staff(role, x, y);
    const staff = st.staff.at(-1)!;
    if (plots.length) run({ type: 'assign', staff: staff.id, exhibits: plots });
  };
  for (const [a, b, left, right] of rows)
    for (const side of [0, 1]) {
      const herd = side ? right : left,
        { plots, extra } = layout(herd, b - a - 1);
      const ids: number[] = [],
        pos: number[] = [];
      const mid = Math.ceil(plots.length / 2);
      let start = side ? 69 : 4;
      const gaps = new Array(plots.length - 1).fill(1);
      for (let k = 0; k < extra; k++) gaps[k < 3 ? mid - 1 : k % gaps.length]++;
      const walk = start + plots.slice(0, mid).reduce((v, p, i) => v + p.w + (i === mid - 1 ? 0 : gaps[i]), 0) + Math.floor(gaps[mid - 1] / 2);
      z.path(walk, a + 1, walk, b - 1, side && a < 62 ? 'boardwalk' : 'concrete');
      for (const [i, p] of plots.entries()) {
        const sp = SPECIES[p.id],
          x = start + (p.w >> 1),
          y = b - p.h + (p.h >> 1);
        run({ type: 'habitat', species: p.id, style: p.style, boxWidth: p.boxWidth, variation: x * 3 + y, x, y, rot: (p.turned ? i % 2 ? 3 : 1 : i % 2 ? 2 : 0) as Rot });
        const ex = s.d.byId.exhibit(s.d.exhibitAt[at(x, y)])!;
        assert(ex);
        ids.push(ex.id);
        pos.push(x);
        const n = starterGroup(sp);
        assert(ex.tiles.length >= sp.space + (n - 1) * sp.spaceEach, 'Too small for ' + sp.name);
        z.animals(p.id, x + 0.5, y + 0.5, n === 1 ? 0 : 1, n === 1 ? 1 : n - 1);
        start += p.w + (gaps[i] ?? 0);
      }
      const role = side && a < 62 ? 'aquarist' : 'keeper';
      for (let i = 0; i < ids.length; i += 2) caretakers(role, pos[i], b, ids.slice(i, i + 2));
      caretakers('groundskeeper', walk, b, ids);
      if (b === 15 || b === 40 || b === 79 || b === 99 || b === 118) z.staff('vet', walk, a);
      if (b === 28 || b === 62 || b === 89 || b === 118) z.staff('educator', pos[1], b);
    }
  const tryBuild = (def: BuildingId, x: number, y: number, rot: Rot = 0) => {
    const cmd = { type: 'building' as const, def, x, y, rot };
    const p = s.preview(cmd);
    if (!p.ok || (p.reason && BUILDINGS[def].needsPath)) return false;
    run(cmd);
    return true;
  };
  // Place shared filters beside paths, outside the tanks.
  for (const ex of st.exhibits.filter((e) => e.tank)) {
    const filters = () => st.buildings.filter((b) => b.def === 'filtration_plant');
    if (filters().some((b) => inRange(w, b, ex))) continue;
    const cx = ex.tiles.reduce((k, t) => k + (t % 128), 0) / ex.tiles.length,
      cy = ex.tiles.reduce((k, t) => k + Math.floor(t / 128), 0) / ex.tiles.length;
    const sites: { x: number; y: number; rot: Rot; score: number }[] = [];
    for (let x = 69; x < 125; x++)
      for (let y = 3; y < 62; y++)
        if (free(x, y)) {
          for (const rot of [0, 1, 2, 3] as const) {
            if (!free(x + 1 - (rot % 2), y + (rot % 2)) || !inRange(w, { def: 'filtration_plant', x, y, rot }, ex)) continue;
            const cmd = { type: 'building' as const, def: 'filtration_plant' as const, x, y, rot };
            const p = s.preview(cmd);
            if (p.ok && !p.reason) sites.push({ x, y, rot, score: Math.hypot(x - cx, y - cy) });
          }
        }
    const site = sites.sort((a, b) => a.score - b.score)[0];
    assert(site, ex.name);
    z.building('filtration_plant', site.x, site.y, site.rot);
  }
  // Each side of the garden walk faces the animals. A crossing leads into every neighborhood.
  z.path(64, 2, 64, 117, 'brick');
  for (const x of [4, 24, 44, 84, 104, 124]) z.path(x, 63, x, 65, 'brick', 2);
  const strip = (x: number, y: number, w: number, d: number, p: PathId) => {
    for (let i = 0; i < d; i++) z.path(x, y + i, x + w - 1, y + i, p);
  };
  strip(52, 124, 11, 1, 'terrazzo');
  strip(66, 124, 12, 1, 'terrazzo');
  z.path(52, 119, 52, 123, 'terrazzo');
  z.path(77, 119, 77, 123, 'terrazzo');
  z.path(60, 119, 60, 123, 'brick');
  z.path(68, 119, 68, 123, 'brick');
  const stalls: [BuildingId, number, number, Rot?][] = [
    // Entrance plaza
    ['wildlife_express', 54, 119, 0],
    ['info_booth', 62, 122, 3],
    ['balloon_cart', 66, 122, 1],
    ['ferris_wheel', 69, 119, 2],
    ['carousel', 73, 121, 0],
    ['gift_shop', 70, 122, 0],
    ['family_room', 50, 119, 2],
    ['pizza_stand', 61, 119, 2],
    ['lemonade', 62, 119, 2],
    ['photo_booth', 66, 119, 2],
    ['cotton_candy', 67, 119, 2],
    ['petting_farm', 46, 119, 2],
    ['lion_statue', 61, 121],
    ['sculpture', 67, 121],
    ['gazebo', 79, 119, 2],
    ['playground', 82, 119, 2],
    // Fossil wing
    ['paleo_lab', 61, 4, 1],
    ['vet_hospital', 61, 9],
    ['fossil_arch', 61, 14],
    ['fossil_store', 61, 17, 1],
    ['keeper_station', 61, 22, 1],
    ['family_room', 61, 26],
    ['fossil_pit', 61, 30, 1],
    ['popcorn_cart', 61, 35, 1],
    ['soda_fountain', 61, 36, 1],
    ['flag_pole', 60, 32],
    ['reptile_house', 61, 43, 1],
    ['restroom', 61, 50],
    ['rock_falls', 61, 54],
    ['coffee', 61, 59, 1],
    // Aquarium walk
    ['lighthouse', 66, 4],
    ['reef_tunnel', 65, 9, 3],
    ['touch_pool', 66, 17, 3],
    ['restroom', 67, 21, 3],
    ['snack_kiosk', 67, 24, 3],
    ['ice_cream_cart', 67, 26, 3],
    ['show_stadium', 65, 31, 3],
    ['whale_fountain', 66, 38],
    ['splash_pad', 65, 43, 3],
    ['lemonade', 67, 48, 3],
    ['first_aid', 67, 49, 3],
    ['tree_house', 66, 53, 3],
    ['family_room', 66, 60],
    // Main promenade
    ['insect_house', 61, 70, 1],
    ['restroom', 61, 77, 1],
    ['restroom', 67, 76, 3],
    ['research_lab', 66, 67],
    ['vet_hospital', 66, 71],
    ['keeper_station', 66, 74],
    ['viewing_blind', 61, 80, 2],
    ['overlook_deck', 61, 83, 1],
    ['pretzel_cart', 61, 86, 1],
    ['aviary', 65, 81, 3],
    ['coffee', 67, 87, 3],
    ['first_aid', 61, 90, 1],
    ['snack_kiosk', 61, 91, 1],
    ['soda_fountain', 61, 93, 1],
    ['restroom', 61, 98],
    ['butterfly_dome', 65, 93, 3],
    ['restroom', 66, 98],
    ['primate_house', 65, 101, 3],
    ['tree_house', 61, 101, 1],
    ['rainforest_cafe', 61, 105, 1],
    ['lemonade', 67, 108],
    ['gazebo', 61, 111, 1],
    ['face_paint', 61, 115, 1],
    ['fountain', 66, 114],
    ['trail_sign', 64, 117],
    // The long crosswalk through the gardens
    ['vet_hospital', 8, 63],
    ['keeper_station', 12, 64],
    ['restroom', 17, 65],
    ['fossil_store', 20, 63, 2],
    ['amphitheater', 27, 63],
    ['picnic_table', 34, 65],
    ['picnic_table', 36, 65],
    ['pretzel_cart', 39, 65],
    ['lemonade', 40, 65],
    ['restroom', 47, 65],
    ['education_pavilion', 52, 63],
    ['fountain', 61, 63],
    ['whale_fountain', 66, 63],
    ['turtle_twirl', 70, 63],
    ['family_room', 80, 64],
    ['cafeteria', 75, 64],
    ['vet_hospital', 89, 63],
    ['splash_pad', 93, 63],
    ['ice_cream_cart', 98, 65],
    ['balloon_cart', 99, 65],
    ['restroom', 108, 65],
    ['rock_falls', 112, 63],
    ['keeper_station', 121, 64],
  ];
  for (const [id, x, y, rot] of stalls) z.building(id, x, y, rot);
  // Local amenities along the viewing walks.
  const drinks: BuildingId[] = ['soda_fountain', 'coffee', 'lemonade'],
    meals: BuildingId[] = ['popcorn_cart', 'snack_kiosk', 'pizza_stand', 'pretzel_cart', 'ice_cream_cart'];
  const near = (id: BuildingId, x: number, y: number) => {
    for (let r = 0; r < 12; r++)
      for (const dx of r ? [-r, r] : [0])
        for (const rot of [2, 0] as const) {
          const bx = x + dx,
            by = rot === 2 ? y + 1 : y - BUILDINGS[id].d;
          if (!free(bx, by)) continue;
          if (tryBuild(id, bx, by, rot)) return true;
        }
    return false;
  };
  for (const [i, [a, b]] of rows.entries()) {
    for (const x of [3, 68]) {
      near('restroom', x + 23, b);
      near(meals[(i + (x === 3 ? 0 : 2)) % meals.length], x + 37, b);
      near(drinks[i % 3], x + 39, b);
      if (i % 2 === 0) near('keeper_station', x + 9, b);
      for (const d of [5, 23, 42, 53]) tryBuild('bin', x + d, b);
      for (const d of [9, 18, 35, 49]) tryBuild('bench', x + d, b);
      tryBuild('drinking_fountain', x + 12, b);
      tryBuild('lamp', x + 28, b);
      tryBuild('trail_sign', x + 2, b);
    }
    z.staff('groundskeeper', 64, b);
  }
  for (const x of [3, 60, 68, 125])
    for (let y = 7; y < 118; y += 14) {
      tryBuild('bin', x, y);
      tryBuild('bench', x, y + 4);
    }
  for (const x of [49, 57, 65, 71, 77]) tryBuild('bin', x, 118);
  for (const x of [50, 60, 68, 78]) tryBuild('flag_pole', x, 118);
  for (const x of [52, 62, 66, 76]) tryBuild('lamp', x, 124);
  for (const x of [63, 65]) tryBuild('flag_pole', x, 123);
  // Plant only the strips outside the fences. The exhibits keep their own plant mix.
  const garden = (x: number, y: number, w: number, d: number, list: PropId[], density: number) => {
    z.scatter(x, y, w, d, list, density, (i, j) => !!free(i, j));
  };
  garden(60, 2, 9, 116, ['jacaranda', 'fan_palm', 'lavender', 'flower_bed', 'flower_bed_red', 'topiary', 'lupine', 'paradise'], 0.78);
  garden(3, 63, 122, 3, ['cherry', 'willow', 'flower_bed_yellow', 'poppy', 'flower_bed_purple', 'lavender', 'cypress'], 0.66);
  garden(3, 119, 122, 7, ['acacia', 'fan_palm', 'jacaranda', 'paradise', 'flower_bed_red', 'flower_bed_yellow', 'bromeliad', 'lavender'], 0.67);
  garden(2, 2, 58, 50, ['tree_fern', 'cycad', 'horsetail', 'giant_fern', 'ginkgo', 'basalt_columns'], 0.55);
  garden(2, 52, 58, 10, ['spruce', 'juniper', 'boulder', 'dwarf_willow'], 0.49);
  garden(69, 2, 57, 60, ['fan_palm', 'date_palm', 'sandstone_slab', 'agave', 'lavender', 'paradise'], 0.47);
  garden(2, 67, 58, 32, ['acacia', 'thorn_scrub', 'elephant_grass', 'euphorbia', 'baobab'], 0.51);
  garden(2, 99, 58, 19, ['acacia', 'willow', 'reeds', 'date_palm', 'bromeliad'], 0.45);
  garden(69, 67, 57, 32, ['spruce', 'cypress', 'larch', 'boulder', 'maple', 'juniper'], 0.52);
  garden(69, 99, 57, 19, ['kapok', 'tree_fern', 'flame_tree', 'bamboo', 'bromeliad', 'banana'], 0.53);
  z.guests(13, 51, 118, 27, 8);
  z.guests(12, 53, 62, 23, 5);

  for (const [, b] of rows) for (const x of [3, 68]) z.guests(5, x, b, 57, 1);
}

const sim = createSim({
  scenario: { ...park, size: [128, 128], setup: gardens },
  climate: 'temperate',
  zooName: 'Atlas Gardens',
  seed: 7169,
  freeBuild: true,
  allResearch: true,
});
assert.deepEqual(setupIssues(sim), []);
const save = saveSim(sim);
const restored = loadSim(save);
const { animals, buildings, exhibits } = restored.state;
const collection = rows.flatMap(([, , west, east]) => [...west, ...east]);
assert.equal(collection.length, 152);
assert.equal(exhibits.length, collection.length);
assert.deepEqual(new Set(animals.map((a) => a.species)), new Set(collection));
for (const e of exhibits) assert.deepEqual(exhibitLayout(restored, e.id).filter((f) => f.key === 'door'), [], e.name);
for (const a of animals) assert.ok(suitability(restored, a).score >= 90, a.species);
for (const b of buildings) assert.ok(frontOpen(restored, b), b.def);
const file = process.argv[2] || 'src/content/atlas-gardens.zoo.txt';
writeFileSync(file, (await openStore().pack(save)) + '\n');
console.log(file, animals.length, 'animals in', exhibits.length, 'habitats');
