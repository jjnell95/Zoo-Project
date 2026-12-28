// Two freeform starts. Both save as a normal sandbox, so the same park editor and saves work everywhere.
import type { NewGame } from '../core/game.ts';
import type { ScenarioDef, SetupKit, SpeciesId } from '../core/types.ts';
import { SANDBOX } from './scenarios.ts';
import { along, beds, flat, home, patch, pave, tank, woods, type Box } from './grounds-kit.ts';

/** A cleared, level plot. Keep the selected weather, calendar and seed, as well as the gate. */
export function blankPlot(map: ScenarioDef): ScenarioDef {
  return { ...map, view: undefined, setup(z) {
    const plot: Box = [2, 2, z.w - 4, z.h - 3];
    z.clear(...plot); flat(z, plot);
    z.paint(...plot, () => 'lawn');
  } };
}

export function creativeZoo(): NewGame {
  const name = 'Suncrest Zoo';
  return {
    scenario: { ...SANDBOX, name, place: name, seed: 3612, size: [96, 96], climate: 'tropical',
      startMonth: 4, view: { x: 46, y: 65, span: 32, centered: true }, setup: suncrest },
    zooName: name, freeBuild: true, allResearch: true,
  };
}

/** The two loops meet on the midway. The northern half of the map is open for expansion. */
function suncrest(z: SetupKit): void {
  z.sim.state.admission = 2.5;
  const site: Box = [22, 36, 64, 58];
  z.clear(...site); flat(z, site);
  z.paint(...site, (x, y) => patch(x, y, 7, 509) > 0.64 ? 'meadow' : 'lawn');

  // The boardwalk, the trampling ground round the watering hole and a tiled court at the gate.
  z.path(48, 69, 48, 83, 'brick', 3);
  z.path(48, 90, 48, 93, 'brick', 3);
  z.path(31, 68, 65, 68, 'brick', 2);
  z.path(31, 54, 31, 67, 'gravel', 2);
  z.path(31, 54, 65, 54, 'gravel');
  z.path(46, 54, 46, 67, 'cobblestone', 2);
  z.path(65, 55, 65, 68, 'gravel');
  z.path(31, 70, 31, 81, 'boardwalk', 2);
  z.path(31, 81, 65, 81, 'boardwalk', 2);
  z.path(65, 70, 65, 80, 'boardwalk');
  z.path(42, 70, 42, 80, 'brick', 2);
  z.path(49, 70, 49, 80, 'boardwalk');
  pave(z, [43, 84, 11, 6], 'terrazzo', [48, 85, 2, 4]);
  z.path(46, 85, 46, 88, 'brick');
  z.path(50, 85, 50, 88, 'brick');

  // A boardwalk along the show tank, and a woodland path behind the fossil lab.
  z.path(66, 55, 81, 55, 'boardwalk');
  z.path(66, 66, 81, 66, 'boardwalk');
  z.path(81, 56, 81, 65, 'boardwalk');
  z.path(48, 51, 48, 54, 'gravel');
  z.path(48, 51, 65, 51, 'gravel');
  z.path(65, 51, 65, 53, 'gravel');

  // The mixed plains, a family of sauropods, a flamingo pond and a reef big enough for a whale shark.
  home(z, { at: [33, 55, 13, 12], fence: 'moat', who: [['giraffe', 1, 2, 1], ['zebra', 1, 3, 1]],
    stand: [0.63, 0.64], shelter: [['heated_house', 1, 0], ['heated_house', 4, 0]],
    toys: [['salt_lick', 2, 7], ['puzzle_feeder', 10, 4], ['scent_post', 10, 9]], trees: ['acacia', 'baobab'], low: ['elephant_grass', 'thorn_scrub'], rocks: ['termite_mound'] });
  z.prop('sandstone_slab', 37.5, 58.5);
  z.hill(42, 59, 2.5, 1);
  z.paint(35, 59, 4, 3, (i, j) => Math.hypot(i - 36.5, (j - 60) * 1.3) < 1.8 ? 'fresh' : null);
  home(z, { at: [49, 55, 16, 11], fence: 'rampart', who: [['brachiosaurus', 1, 1, 1]],
    pond: [0.7, 0.6], stand: [0.32, 0.57], shelter: [['great_barn', 11, 0]], toys: [['salt_lick', 3, 3]],
    trees: ['tree_fern', 'monkey_puzzle', 'ginkgo'], low: ['cycad', 'horsetail', 'giant_fern'], rocks: ['basalt_columns'] });
  home(z, { at: [33, 70, 9, 11], fence: 'chain_link', sides: { e: 'glass_wall', s: 'glass_wall' },
    who: [['flamingo', 5, 7, 2]], pond: [0.42, 0.55], pondShape: 0.85, stand: [0.75, 0.44],
    shelter: [['lean_to', 1, 0], ['lean_to', 4, 0]], toys: [['basking_lamp', 6, 9]],
    trees: ['mangrove', 'willow'], low: ['reeds', 'papyrus'], rocks: ['boulder'] });
  tank(z, { at: [50, 70, 15, 11], who: [['whale_shark', 0, 1], ['sea_turtle', 1, 2], ['manta_ray', 1, 1]],
    filter: [66, 74, 1], plants: ['staghorn_coral', 'sea_fan', 'sponge', 'anemone', 'plate_coral'], toys: [['current_jet', 12, 4], ['float_toy', 5, 4]] });
  z.paint(50, 70, 15, 11, (x, y) => patch(x, y, 3, 114) < 0.36 ? 'sand' : null);

  // The swimming pool opens onto the stadium. The saltwater tank on the main loop
  // remains a quiet reef where animals can swim without taking part in the show.
  tank(z, { at: [67, 56, 14, 10], who: [['dolphin', 2, 3, 1]], filter: [82, 63, 1],
    plants: ['seagrass'], toys: [['float_toy', 3, 4], ['current_jet', 10, 6]] });
  home(z, { at: [51, 41, 13, 10], fence: 'rampart', who: [['tyrannosaurus', 0, 1]],
    shelter: [['great_barn', 8, 0]], toys: [['toy_ball', 2, 5], ['scent_post', 10, 7]], pond: [0.32, 0.29], hill: [8.4, 6.5, 2.45, 1], stone: 1.46,
    trees: ['tree_fern', 'monkey_puzzle', 'ginkgo'], low: ['cycad', 'giant_fern'], rocks: ['sandstone_slab', 'boulder'] });

  along(z, [
    ['wildlife_express', 26, 58, 3], ['cotton_candy', 30, 64, 3], ['bin', 31, 65],
    ['petting_farm', 28, 70, 3], ['tree_house', 34, 52], ['rock_falls', 45, 52],
    ['fossil_store', 61, 52], ['bin', 61, 54], ['bench', 55, 51, 2], ['trail_sign', 48, 54],
    ['show_stadium', 70, 52], ['lighthouse', 66, 70, 1], ['restroom', 76, 54],
    ['bin', 74, 55], ['soda_fountain', 68, 54], ['popcorn_cart', 69, 54], ['lamp', 66, 66],
    ['splash_pad', 70, 67, 2], ['reef_tunnel', 75, 67, 2], ['bench', 74, 66, 2], ['bin', 78, 66],
    ['ferris_wheel', 48, 66], ['pizza_stand', 53, 67], ['lemonade', 54, 67], ['photo_booth', 56, 67],
    ['fossil_arch', 59, 67], ['ice_cream_cart', 62, 67], ['restroom', 63, 67],
    ['carousel', 44, 70, 1], ['picnic_table', 44, 75, 1],
    // Set the two children's stalls on the court where families start their visit.
    ['face_paint', 45, 83], ['balloon_cart', 53, 90, 2],
    ['rainforest_cafe', 44, 79], ['butterfly_dome', 39, 83, 2], ['touch_pool', 55, 83, 2],
    ['education_pavilion', 58, 83, 2], ['gift_shop', 54, 87, 1], ['family_room', 41, 87, 3],
    ['info_booth', 50, 90, 1], ['pretzel_cart', 46, 90, 3], ['coffee', 46, 91, 3],
    ['whale_fountain', 48, 86], ['keeper_station', 38, 53], ['vet_hospital', 42, 52],
    ['paleo_lab', 57, 52], ['fossil_pit', 51, 52], ['first_aid', 44, 53],
    ['trail_sign', 46, 67], ['bench', 47, 60, 1], ['bin', 47, 64], ['lamp', 47, 66],
    ['bin', 53, 68], ['bench', 58, 68], ['lamp', 61, 68], ['bin', 64, 69],
    ['bench', 41, 68], ['lamp', 36, 69], ['bin', 33, 68], ['bin', 43, 74], ['bench', 42, 77, 1],
    ['bench', 47, 73, 3], ['lamp', 49, 76], ['bench', 49, 79, 3], ['bin', 47, 81], ['bin', 59, 82],
    ['bench', 45, 86, 3], ['bench', 51, 86, 1], ['bin', 43, 88], ['bin', 53, 88], ['lamp', 47, 92], ['lamp', 49, 92],
  ]);

  beds(z, 48, 56, 48, 65, ['flower_bed_red', 'flower_bed_yellow', 'bromeliad']);
  beds(z, 33, 67, 45, 67, ['flower_bed_yellow', 'flower_bed_red', 'flower_bed']);
  beds(z, 48, 85, 49, 85); beds(z, 48, 88, 49, 88);
  beds(z, 46, 92, 46, 93); beds(z, 50, 92, 50, 93);
  beds(z, 44, 78, 46, 78, ['paradise', 'poppy']);
  for (const [x, y] of [[48, 55], [52, 67], [57, 67], [61, 67], [44, 73], [45, 76], [50, 91], [44, 83], [52, 83]]) z.prop('fan_palm', x + 0.5, y + 0.5);
  z.scatter(44, 73, 3, 6, ['lavender', 'bromeliad', 'philodendron'], 0.95);
  beds(z, 75, 54, 75, 54); beds(z, 78, 54, 80, 54);
  const border: Box[] = [[24, 46, 26, 8], [50, 36, 16, 5], [64, 41, 5, 10], [65, 47, 20, 8], [82, 55, 4, 17], [25, 54, 6, 32], [66, 69, 6, 16], [31, 83, 12, 9], [54, 83, 12, 9]];
  for (const b of border) {
    woods(z, b, ['flame_tree', 'fan_palm', 'banana', 'jacaranda', 'kapok'], 0.34);
    z.scatter(...b, ['giant_fern', 'philodendron', 'bromeliad', 'paradise'], 0.35);
  }

  // Leave a verge of flowers around the attractions instead of a hard edge of bare grass.
  beds(z, 50, 53, 50, 52, ['bromeliad', 'paradise']);
  z.scatter(50, 52, 14, 2, ['tree_fern', 'cycad', 'giant_fern'], 0.5);
  z.scatter(47, 40, 4, 11, ['tree_fern', 'ginkgo', 'cycad'], 0.37);
  z.scatter(68, 70, 13, 2, ['fan_palm', 'lavender', 'paradise', 'date_palm'], 0.53);
  // Short rounds keep the flamingo pond and the two tanks staffed even
  // when both dinosaurs need a delivery. The two dinosaur keepers share a route.
  const carer = (role: 'keeper' | 'aquarist', x: number, y: number, ...residents: SpeciesId[]) => {
    z.staff(role, x, y);
    const staff = z.sim.state.staff.at(-1)!;
    staff.assigned = residents.map(species => z.sim.state.animals.find(a => a.species === species)!.exhibit);
  };
  carer('keeper', 51, 51, 'tyrannosaurus', 'brachiosaurus');
  carer('aquarist', 76, 55, 'dolphin'); z.staff('groundskeeper', 72, 55);
  carer('keeper', 46, 61, 'giraffe');
  carer('keeper', 61, 54, 'tyrannosaurus', 'brachiosaurus');
  carer('keeper', 42, 74, 'flamingo');
  z.staff('vet', 43, 54); carer('aquarist', 49, 73, 'whale_shark'); z.staff('educator', 59, 82);
  z.staff('groundskeeper', 48, 83); z.staff('groundskeeper', 48, 69); z.staff('groundskeeper', 31, 64);
  z.guests(8, 66, 55, 16, 12); z.guests(6, 31, 55, 2, 13); z.guests(5, 48, 51, 18, 4);
  z.guests(14, 32, 68, 34, 2); z.guests(8, 46, 55, 2, 13); z.guests(8, 42, 70, 8, 11);
  z.guests(8, 32, 81, 33, 2); z.guests(6, 43, 84, 11, 10);
  // The signs go up last, so that everything else keeps its number, and with the number its size and turn.
  z.building('welcome_arch', 48, 90);
  z.building('exhibit_sign', 32, 55, 1); z.building('exhibit_sign', 33, 81); z.building('exhibit_sign', 50, 81); z.building('exhibit_sign', 67, 66); z.building('exhibit_sign', 52, 51);
  // Lamps for a walk after dark: round the plaza, then along the promenade and up both sides of the park.
  for (const [x, y, rot] of [[43, 84, 0], [53, 84, 0], [43, 89, 2], [53, 89, 2], [38, 82, 2], [57, 82, 2], [65, 82, 2], [31, 76, 3], [31, 62, 3], [46, 58, 3], [65, 59, 1], [65, 75, 1], [43, 72, 1], [56, 54, 0]] as const) z.building('lamp', x, y, rot);
  // Catch wrappers along the routes guests take after leaving a food stand.
  for (const [x, y, rot] of [
    [47, 75, 3], [47, 69, 2], [47, 89, 2], // café, midway and gate stalls
    [34, 82, 2], [42, 81, 0], [31, 78, 3], // flamingo boardwalk
    [65, 65, 1], [67, 55, 0], [47, 55, 1], // stadium loop and dinosaur path
  ] as const) z.building('bin', x, y, rot);
  z.staff('groundskeeper', 49, 54); z.staff('groundskeeper', 65, 78);
}
