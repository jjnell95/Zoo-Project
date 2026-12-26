// Willow Bend, a garden zoo on a hillside. A river comes down from a tarn in the snow, over four falls, to a lake below the front gate.
// Rebuild the portable save with:  node tools/run.mjs tools/willow.ts
// Add --year to let it run itself for twelve months first and check every one, or --draft to look at a plan that does not fit yet.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { BUILDINGS, PATH_IDS, SANDBOX } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import { LANDLIFE_IDS, WILLOW_CLIMBERS, WATERLIFE_IDS } from '../src/content/ids.ts';
import { frontTile } from '../src/core/grid.ts';
import { hash2 } from '../src/core/rng.ts';
import { TICKS_PER_MONTH, type BuildingId, type EdgingId, type PathId, type PropId, type Rot, type SetupKit, type TerrainId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { inRange } from '../src/sim/exhibits.ts';
import { LEAD, nearestExhibit, program, stations } from '../src/sim/feedings.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { readiness } from '../src/sim/readiness.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { exhibitBeside } from '../src/sim/signs.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { groves } from '../src/sim/treetops.ts';
import { bestView } from '../src/sim/views.ts';
import { noise } from '../src/sim/world.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { blob, gardener, nearest, smoothLine, type P } from './garden-kit.ts';
import { parkSite } from './park-site.ts';

const SIDE = 104, park = blankPlot(SANDBOX), DRAFT = process.argv.includes('--draft');

/* ------------------------------------------------------------------ the plan */
// The camera looks from the south-west to the north-east, so the land climbs that way and every view goes up the hill. A walk changes level only where
// it runs straight along the tiles: `steps` says from which point on it lies on which level.
interface Walk { line: P[]; width: number; kind: PathId; edge: EdgingId; from: number; steps: [x: number, y: number, level: number][] }
const walk = (points: P[], width: number, kind: PathId, edge: EdgingId, from: number, steps: Walk['steps'] = [], closed = false): Walk => ({ line: smoothLine(points, closed), width, kind, edge, from, steps });
const LOOP = walk([[52, 86.5], [44, 86.5], [37, 86.5], [30, 86], [23.5, 83.4], [17.6, 78.4], [14.9, 72], [14.5, 66], [14.5, 60], [14.5, 53], [14.5, 46], [15, 40], [18.4, 32.6], [25, 27.4], [32, 25.6], [37, 25.5], [43, 25.5], [50, 25.5], [57, 25.5], [64, 23.2], [71, 20.8], [76, 20.5], [82, 20.5], [87.4, 22], [89.5, 26.6], [89.5, 32], [88.8, 37], [86, 43.6], [84.5, 48], [84.5, 53], [84.5, 58], [84.5, 64], [82.6, 70], [77.6, 76], [71, 81], [65, 84.6], [59, 86.5]], 3, 'brick', 'stone', 2,
  [[36, 25.5, 3], [54, 25.5, 4], [78, 20.5, 5], [89.5, 30, 4], [84.5, 50, 3], [84.5, 61, 2]], true);
const WALKS: Walk[] = [LOOP,
  walk([[53, 81], [48.8, 75.8], [45.8, 70], [43.8, 64], [42.5, 57], [42.5, 50], [43.8, 44], [46.8, 38], [48.5, 33], [48.5, 26]], 2, 'gravel', 'timber', 2, [[48.5, 31, 3]]),
  walk([[42.5, 50], [35, 47.6], [26, 47], [15, 47.6]], 2, 'endgrain', 'timber', 2),
  walk([[60.4, 24.6], [62.5, 29], [62.5, 36], [62.5, 44], [61, 50], [57.4, 55.6], [50, 57], [43, 58.6]], 2, 'gravel', 'timber', 4, [[62.5, 32, 3], [62.5, 45, 2]]),
  walk([[84, 57.5], [78, 57.5], [72, 57.5], [66, 57], [61, 56.6], [56, 56.2]], 2, 'gravel', 'timber', 3, [[76, 57.5, 2]]),
  walk([[73, 57.5], [72.9, 63], [70.8, 69], [67.8, 75], [64.6, 83]], 2, 'gravel', 'hedge', 2),
  walk([[86.4, 22], [84.5, 26], [84.5, 31], [81.6, 35.4], [78, 37.5], [70, 37.5], [66, 37.5], [62.5, 35.6]], 2, 'flagstones', 'stone', 5, [[84.5, 28, 4], [77, 37.5, 3]]),
];
const TARN = blob(88, 9.6, 5, 3.8, -20, 0.12, 4);
const REACHES: { line: P[]; width: number; level: number }[] = [
  { line: smoothLine([[84, 18.4], [82.6, 20.4], [81.4, 22.4]]), width: 3, level: 5 },
  { line: smoothLine([[79.4, 28.6], [77.4, 30.4], [74.8, 32.4]]), width: 3.2, level: 4 },
  { line: smoothLine([[73, 38.6], [70.6, 41.8], [67.4, 45.6], [64.6, 49.2]]), width: 3.6, level: 3 },
  { line: smoothLine([[63, 56], [61.8, 58], [60, 61]]), width: 4, level: 1 },
];
const LAKE = blob(58, 67, 10.5, 7, -18, 0.13, 9);
/** A lotus pond in the rainforest. */
const HOLLOW = blob(37, 43, 2.7, 1.7, -14, 0.14, 7);
/** A waterhole among rocks at the edge of the savanna. */
const HOLE = blob(10.4, 23.6, 2.6, 1.8, 20, 0.14, 5);
const OUT = smoothLine([[50, 69], [43, 69.8], [35, 71], [26, 70.4], [18, 71], [10, 73.4], [0, 74]]);
/** Boards across the lake, by way of the island with the gazebo. */
const CROSSING = smoothLine([[53.5, 77], [55, 73.6], [57.2, 70], [60, 67.6], [63.6, 67], [67, 68], [70.8, 69.4]]), ISLE: P = [60.4, 65.8];
/** Rock falls between one reach and the next. */
const FALLS: [x: number, y: number, rot: Rot][] = [[83, 14, 0], [79, 24, 0], [72, 34, 0], [62, 51, 0]];

function build(z: SetupKit) {
  park.setup!(z);
  const s = z.sim, st = s.state, w = st.world, g = gardener(z), site = parkSite(z), { at, X, Y, area, ribbon, path, plant, bed, grove, shade, put, home, every, run } = g;
  st.admission = 2;

  /* ---------------- the land */
  const hill = (x: number, y: number) => {
    const d = x - y + 6 * (noise(x / 13, y / 13, 71) - 0.5) + 3 * (noise(x / 5, y / 5, 72) - 0.5), up = (from: number, to: number) => Math.min(1, Math.max(0, (d - from) / (to - from)));
    return 2 + (y < 62 ? up(8, 13) : 0) + up(28, 34) + up(50, 56) + up(68, 74) + 1.8 * Math.max(0, 1 - Math.hypot(x - 99, y - 14) / 9) + 1.4 * Math.max(0, 1 - Math.hypot(x - 72, y - 6) / 8);
  };
  const levels = WALKS.map(({ line, from, steps }) => { const at = steps.map(([x, y, level]) => ({ i: nearest(line, x, y).i, level })); return (i: number) => at.reduce((l, q) => i >= q.i ? q.level : l, from); });
  z.mold(0, 0, SIDE, SIDE, (x, y) => { for (const [k, q] of WALKS.entries()) { const p = nearest(q.line, x, y); if (p.d < q.width / 2 + 1.1) return levels[k](p.i); } return hill(x, y); });
  const isle = every((x, y) => Math.hypot(x + 0.5 - ISLE[0], (y + 0.5 - ISLE[1]) * 1.12) < 3.1), lake = new Set([...area(LAKE)].filter(t => !isle.has(t))), out = ribbon(OUT, 4.6), tarn = area(TARN), hollow = area(HOLLOW), hole = area(HOLE), reaches = REACHES.map(r => g.neat(ribbon(r.line, r.width))), wet = new Set([...lake, ...out, ...tarn, ...hollow, ...hole, ...reaches.flatMap(r => [...r])]);
  const pour = (tiles: Set<number>, level: number, water: TerrainId) => {
    const set = new Set<number>(); for (const t of tiles) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set.add((Y(t) + j) * (SIDE + 1) + X(t) + i);
    if ([...set].some(v => w.heights[v] !== level)) z.mold(0, 0, SIDE, SIDE, (x, y, now) => set.has(y * (SIDE + 1) + x) ? level : now);
    z.paint(0, 0, SIDE, SIDE, (x, y) => tiles.has(at(x, y)) ? water : null);
  };

  /* ---------------- soils, by what grows there */
  z.paint(2, 2, SIDE - 4, SIDE - 3, (x, y, level): TerrainId => {
    const p = noise(x / 6, y / 6, 81), q = noise(x / 2.7, y / 2.7, 82), edge = 3 * (p - 0.5);
    if (y < 23.6 + edge && x < 62 + edge || y < 38 + edge && x < 13.4 + edge) return p > 0.6 ? 'straw' : 'savanna';
    if (level > 5.4) return p > 0.6 ? 'moraine' : p > 0.42 ? 'snow' : 'needlebed';
    if (level > 4.4) return p > 0.62 ? 'moraine' : p > 0.4 ? 'needlebed' : 'meadow';
    if (x < 40.5 + edge && y < 66 + edge && y > 26 + edge) return p > 0.55 ? 'moss' : 'jungle';
    if (Math.hypot(x - 84, y - 82) < 8.5 + 2 * edge) return p > 0.56 ? 'dunes' : p > 0.4 ? 'shell_bed' : 'meadow';
    return p + 0.25 * (q - 0.5) > 0.5 ? 'meadow' : 'lawn';
  });
  pour(tarn, 6, 'meltwater'); pour(hollow, 2, 'fresh'); pour(hole, 2, 'fresh'); pour(reaches[0], 5, 'meltwater'); pour(reaches[1], 4, 'fresh'); pour(reaches[2], 3, 'fresh'); pour(new Set([...lake, ...out, ...reaches[3]]), 1, 'fresh');
  z.paint(54, 60, 13, 12, (x, y) => isle.has(at(x, y)) ? 'meadow' : null);

  /* ---------------- walks and courts */
  const some = (cx: number, cy: number, rx: number, ry: number, turn = 0, seed = 1) => area(blob(cx, cy, rx, ry, turn, 0.16, seed));
  const pave = (tiles: Set<number>, kind: PathId, edging: EdgingId | null) => { const dry = [...tiles].filter(t => !wet.has(t) && !w.path[t]), over = [...tiles].filter(t => wet.has(t) && !w.path[t]); if (dry.length) path(dry, kind, edging); if (over.length) path(over, 'boardwalk', 'rope'); };
  const corner = every((x, y) => [48, 49, 56, 57].includes(x) && [81, 82, 89, 90].includes(y)), planter = every((x, y) => Math.hypot(x - 52.5, y - 85.5) < 2.95 || corner.has(at(x, y))), ring = every((x, y) => Math.hypot(x - 52.5, y - 85.5) < 5.72), court = every((x, y) => Math.hypot((x - 52.5) / 8.7, (y - 85.5) / 7.3) < 1);
  pave(new Set([...ring].filter(t => !planter.has(t))), 'terrazzo', null);
  pave(new Set([...court].filter(t => !planter.has(t))), 'cobblestone', 'flowers');
  pave(every((x, y) => (x >= 51 && x <= 53 && y >= 98 && y <= 101) || (x >= 51 && x <= 58 && y >= 98 && y <= 99) || (x >= 57 && x <= 58 && y >= 90 && y <= 99)), 'cobblestone', 'flowers');
  pave(some(81.8, 79.8, 3.7, 3.4, 0, 5), 'cobblestone', 'stone');
  for (const q of WALKS) pave(new Set([...ribbon(q.line, q.width)].filter(t => !planter.has(t))), q.kind, q.edge);
  pave(ribbon(CROSSING, 1.7), 'gravel', 'timber');
  // A notch one tile wide between two walks is paved over.
  for (let n = 0; n < 2; n++) for (const t of every((x, y) => { const p = (i: number, j: number) => w.path[at(x + i, y + j)] > 0; return !w.path[at(x, y)] && !planter.has(at(x, y)) && (p(-1, 0) && p(1, 0) || p(0, -1) && p(0, 1)); })) { const by = [t - 1, t + 1, t - w.w, t + w.w].find(q => w.path[q])!; path([t], wet.has(t) ? 'boardwalk' : PATH_IDS[w.path[by] - 1]); }

  /* ---------------- exhibits */
  const lie = (cx: number, cy: number, rx: number, ry: number, turn: number, seed: number, wob = 0.08) => area(blob(cx, cy, rx, ry, turn, wob, seed, 2.7));
  const plans: Parameters<typeof home>[0][] = [
    { name: 'Long Meadow', tiles: lie(28, 13.6, 12.6, 6.8, 0, 3), fence: 'moat', who: [{ id: 'giraffe', m: 1, f: 3, young: 1 }, { id: 'gerenuk', m: 1, f: 4 }, { id: 'ostrich', m: 1, f: 2 }],
      soils: [['savanna', 0.5], ['straw', 0.12], ['redearth', 0.3], ['sand', 0.04]], build: [['heated_house', 35, 8], ['heated_house', 32, 7], ['salt_lick', 23, 15], ['puzzle_feeder', 31, 16], ['salt_lick', 35, 14]], specimens: [['baobab', 20.5, 10.5]], trees: ['acacia', 'acacia', 'acacia', 'quiver_tree', 'wattle'], low: ['elephant_grass', 'thorn_scrub', 'torch_aloe'], rocks: ['termite_mound', 'boulder'], clear: [[25, 15], [30, 16]], stand: [28, 15] },
    { name: 'Elephant Hollow', tiles: lie(53, 13.6, 8.7, 6.6, 0, 6), fence: 'heavy_timber', who: [{ id: 'elephant', m: 1, f: 2, young: 1 }],
      soils: [['savanna', 0.5], ['straw', 0.1], ['redearth', 0.18], ['mud', 0.13]], pools: [{ shape: blob(50, 16.4, 3.4, 2, 10, 0.12, 3), water: 'fresh' }], build: [['great_barn', 56, 8], ['toy_ball', 52, 12], ['mud_wallow', 55, 16]], specimens: [['baobab', 47.5, 10.5]], trees: ['sausage_tree', 'acacia'], low: ['elephant_grass', 'papyrus'], rocks: ['boulder'], clear: [[52, 15]], stand: [53, 14] },
    { name: 'Lion Rocks', tiles: lie(35.8, 34, 7.2, 4.8, 0, 5), fence: 'moat', who: [{ id: 'lion', m: 1, f: 3, young: 1 }],
      soils: [['savanna', 0.62], ['straw', 0.12], ['redearth', 0.2]], pools: [{ shape: blob(32, 36, 1.5, 1.2), water: 'fresh' }], hill: [[38.5, 33, 3.4, 2]], build: [['rock_den', 40, 31], ['rock_den', 37, 30], ['toy_ball', 34, 33], ['scent_post', 40, 36]], trees: ['acacia'], low: ['elephant_grass', 'thorn_scrub'], rocks: ['sandstone_slab', 'sandstone_slab', 'boulder'], clear: [[35, 34]], stand: [36, 34] },
    { name: 'Quill Corner', tiles: lie(9.4, 33, 4.1, 3.4, 0, 7), fence: 'moat', who: [{ id: 'crested_porcupine', m: 1, f: 2, young: 1 }],
      soils: [['savanna', 0.45], ['redearth', 0.5]], pools: [{ shape: blob(8.6, 34.6, 1.1, 0.9), water: 'fresh' }], build: [['rock_den', 10, 30], ['hide_box', 8, 32], ['salt_lick', 11, 34]], trees: ['quiver_tree', 'wattle'], low: ['torch_aloe', 'thorn_scrub'], rocks: ['termite_mound', 'boulder'], stand: [10, 33] },
    { name: 'Siamang Heights', tiles: lie(25.6, 55, 7.6, 5.2, 0, 8), fence: 'moat', who: [{ id: 'siamang', m: 1, f: 2, young: 1 }, { id: 'orangutan', m: 1, f: 1, young: 1 }],
      soils: [['jungle', 0.74], ['woodland', 0.14], ['lawn', 0.1]], build: [['heated_house', 29, 51], ['treetop_tower', 21, 52], ['climbing_pole', 20, 56], ['climbing_pole', 24, 58], ['climbing_pole', 28, 56], ['climbing_pole', 25, 52], ['climbing_frame', 30, 55], ['tire_swing', 23, 55]], trees: ['kapok', 'banana', 'tree_fern'], low: ['philodendron', 'heliconia', 'giant_fern', 'elephant_ear'], rocks: ['hollow_log', 'basalt_columns'], leaf: 1.6, clear: [[23, 55], [26, 56]], stand: [24, 55] },
    { name: 'Tamarin Lookout', tiles: lie(7, 53, 3.8, 5.2, 0, 9), fence: 'moat', who: [{ id: 'golden_lion_tamarin', m: 1, f: 3, young: 1 }, { id: 'two_toed_sloth', m: 1, f: 1, young: 1 }],
      soils: [['jungle', 0.6], ['moss', 0.2], ['woodland', 0.15]], pools: [{ shape: blob(8, 55.6, 1.1, 1), water: 'fresh' }], build: [['heated_house', 6, 49], ['treetop_tower', 4, 52], ['climbing_pole', 8, 53], ['climbing_pole', 5, 56], ['climbing_pole', 9, 57], ['puzzle_feeder', 7, 54]], trees: ['banana', 'cacao'], low: ['heliconia', 'philodendron', 'maidenhair'], rocks: ['hollow_log'], leaf: 1.6, stand: [7, 53] },
    { name: 'Spider Monkey Falls', tiles: lie(24.6, 40.6, 6, 4, 0, 11), fence: 'moat', who: [{ id: 'spider_monkey', m: 1, f: 3, young: 1 }],
      soils: [['jungle', 0.6], ['moss', 0.16], ['woodland', 0.19]], pools: [{ shape: blob(22, 42.6, 1.6, 1.1), water: 'fresh' }], build: [['heated_house', 27, 37], ['treetop_tower', 21, 38], ['climbing_pole', 25, 41], ['climbing_pole', 28, 42], ['climbing_pole', 24, 43], ['tire_swing', 23, 41]], trees: ['kapok', 'tree_fern', 'banana'], low: ['heliconia', 'philodendron', 'giant_fern'], rocks: ['hollow_log', 'boulder'], leaf: 1.5, stand: [24, 41] },
    { name: 'Tiger Falls', tiles: lie(53, 45.4, 6.8, 4.8, 0, 12), fence: 'moat', who: [{ id: 'tiger', m: 1, f: 1, young: 1 }],
      soils: [['jungle', 0.4], ['moss', 0.15], ['woodland', 0.25]], pools: [{ shape: blob(51, 47.6, 3.4, 1.9, 8, 0.12, 5), water: 'fresh' }], hill: [[55.5, 43, 3, 2]], build: [['rock_den', 56, 41], ['scent_post', 49, 44], ['toy_ball', 53, 45]], trees: ['bamboo', 'banyan', 'tree_fern'], low: ['giant_fern', 'philodendron', 'heliconia'], rocks: ['basalt_columns', 'boulder'], float: ['water_lily', 'lotus'], leaf: 1.4, clear: [[51, 44]], stand: [52, 44] },
    { name: 'Hot Spring Terrace', tiles: lie(70.6, 12.4, 6, 4.8, 0, 13), fence: 'moat', who: [{ id: 'japanese_macaque', m: 2, f: 5, young: 2 }],
      soils: [['woodland', 0.4], ['leaves', 0.1], ['lawn', 0.2], ['scree', 0.25]], pools: [{ shape: blob(67.6, 14.4, 1.4, 1), water: 'fresh' }], hill: [[73, 10, 3, 2]], build: [['hot_spring', 69, 12], ['lean_to', 73, 13], ['climbing_frame', 72, 15]], trees: ['japanese_maple', 'cedar', 'cherry'], low: ['azalea', 'maidenhair'], rocks: ['boulder', 'slate'], clear: [[69, 14]], stand: [70, 14] },
    { name: 'Snow Leopard Ridge', tiles: lie(97, 21, 4.4, 6.4, 0, 14), fence: 'moat', who: [{ id: 'snow_leopard', m: 1, f: 1, young: 1 }],
      soils: [['scree', 0.5], ['moraine', 0.2], ['snow', 0.2], ['lawn', 0.1]], hill: [[98.5, 19, 4, 4]], build: [['rock_den', 98, 22], ['scent_post', 95, 24], ['hide_box', 95, 18]], trees: ['larch', 'spruce'], low: ['juniper', 'heather'], rocks: ['basalt_columns', 'boulder', 'erratic'], clear: [[95, 21]], stand: [95, 21] },
    { name: 'Pallas Cat Crags', tiles: lie(96, 36, 4.2, 3.8, 0, 15), fence: 'moat', who: [{ id: 'pallas_cat', m: 1, f: 1 }],
      soils: [['scree', 0.45], ['taiga', 0.2], ['snow', 0.3]], pools: [{ shape: blob(94.6, 37.6, 1.1, 0.9), water: 'fresh' }], hill: [[97, 35, 2.6, 2]], build: [['rock_den', 97, 37], ['hide_box', 95, 34], ['scent_post', 95, 39]], trees: ['larch'], low: ['cushion_plant', 'edelweiss'], rocks: ['boulder', 'slate'], stand: [95, 36] },
    { name: 'Red Panda Glade', tiles: lie(78.4, 43.8, 3.8, 3.5, 0, 16), fence: 'moat', who: [{ id: 'red_panda', m: 1, f: 1, young: 1 }],
      soils: [['woodland', 0.5], ['leaves', 0.2], ['lawn', 0.2], ['scree', 0.1]], hill: [[80, 42, 2.4, 2]], build: [['rock_den', 80, 41], ['climbing_frame', 77, 43], ['hide_box', 79, 45]], trees: ['bamboo', 'japanese_maple', 'birch'], low: ['azalea', 'cinnamon_fern'], rocks: ['hollow_log', 'boulder'], stand: [78, 44] },
    { name: 'Panda Grove', tiles: lie(94, 50.4, 6.2, 5, 0, 17), fence: 'moat', who: [{ id: 'giant_panda', m: 1, f: 1, young: 1 }],
      soils: [['woodland', 0.55], ['leaves', 0.1], ['lawn', 0.2], ['scree', 0.1]], pools: [{ shape: blob(91, 52.4, 1.8, 1.2), water: 'fresh' }], hill: [[95.5, 48.5, 3, 2]], build: [['rock_den', 96, 47], ['climbing_frame', 93, 50], ['toy_ball', 91, 50]], specimens: [['japanese_maple', 89.5, 48.5], ['japanese_maple', 97.5, 53.5]], trees: ['bamboo'], low: ['azalea', 'cinnamon_fern'], rocks: ['boulder', 'hollow_log'], leaf: 1.7, clear: [[91, 50]], stand: [92, 51] },
    { name: 'Penguin Cove', tiles: lie(94.4, 65.4, 6, 4.4, 0, 18), fence: 'glass_wall', who: [{ id: 'penguin', m: 5, f: 6, young: 2 }],
      soils: [['sand', 0.4], ['scree', 0.25]], pools: [{ shape: blob(92, 66.4, 4.2, 2.6, 0, 0.12, 6), water: 'salt' }], build: [['rock_den', 97, 62], ['lean_to', 94, 62], ['float_toy', 92, 66]], trees: [], low: ['sea_oats'], rocks: ['boulder', 'basalt_columns'], stand: [94, 64] },
    { name: 'Lantern Lagoon', tiles: lie(31, 94, 8.8, 4.8, 0, 19, 0.1), fence: 'split_rail', who: [{ id: 'pelican', m: 4, f: 5, young: 1 }, { id: 'flamingo', m: 6, f: 8, young: 2 }],
      soils: [['mud', 0.27], ['sand', 0.17], ['lawn', 0.08]], pools: [{ shape: blob(30.2, 94.4, 7.2, 3.1, 0, 0.13, 8), water: 'fresh' }], build: [['lean_to', 36, 91], ['lean_to', 34, 90], ['lean_to', 25, 91], ['basking_lamp', 33, 91], ['puzzle_feeder', 28, 90], ['float_toy', 28, 94]], trees: ['willow'], low: ['papyrus', 'reeds'], rocks: ['hollow_log'], stand: [31, 92] },
    { name: 'Otter Bend', tiles: lie(31, 78.2, 6.8, 3.9, 0, 20, 0.1), fence: 'glass_wall', who: [{ id: 'river_otter', m: 2, f: 3, young: 2 }],
      soils: [['jungle', 0.26], ['mud', 0.16], ['lawn', 0.13]], pools: [{ shape: blob(29.8, 78.4, 5.2, 2.5, 0, 0.12, 4), water: 'fresh' }], build: [['rock_den', 35, 76], ['float_toy', 28, 78], ['puzzle_feeder', 34, 79]], trees: ['willow', 'mangrove'], low: ['giant_fern', 'papyrus'], rocks: ['hollow_log'], float: ['water_lily', 'lotus'], stone: 1.4, stand: [33, 78] },
    { name: 'Platypus Creek', tiles: lie(10.6, 85.4, 4.4, 3.5, 0, 21), fence: 'split_rail', who: [{ id: 'platypus', m: 1, f: 1, young: 1 }],
      soils: [['mud', 0.21], ['woodland', 0.18], ['lawn', 0.14]], pools: [{ shape: blob(10, 85.9, 3.5, 2.4, 0, 0.12, 3), water: 'fresh' }], build: [['rock_den', 12, 82], ['float_toy', 9, 85], ['hide_box', 13, 85]], trees: ['willow', 'mangrove'], low: ['reeds', 'giant_fern', 'iris'], rocks: ['hollow_log'], float: ['water_lily'], stand: [12, 86] },
    { name: 'Kelp Forest', tiles: lie(75.6, 88, 4.6, 3.2, 0, 1, 0), fence: 'tank_glass', who: [{ id: 'leafy_seadragon', m: 2, f: 4 }],
      soils: [['reef', 0.63], ['sand', 0.37]], build: [['current_jet', 74, 87]], trees: [], low: ['kelp', 'ribbon_kelp', 'kelp', 'seagrass'], rocks: ['basalt_columns', 'boulder'], leaf: 1.7, clear: [[74, 89]], stand: [75, 89] },
    { name: 'Sea Otter Bay', tiles: lie(91, 77.6, 5.4, 3.6, 0, 1, 0), fence: 'tank_glass', who: [{ id: 'sea_otter', m: 2, f: 3, young: 1 }],
      soils: [['reef', 0.6], ['sand', 0.4]], build: [['float_toy', 89, 78], ['current_jet', 93, 76]], trees: [], low: ['kelp', 'seagrass', 'sea_lettuce'], rocks: ['boulder', 'basalt_columns'], leaf: 2.4, clear: [[89, 78]], stand: [90, 78] },
  ];
  const sick: string[] = [], attempt = (what: string, f: () => unknown) => { try { f(); } catch (e) { sick.push(`${what}: ${(e as Error).message}`); } };
  for (const p of plans) attempt(p.name, () => home(p));

  // Decks to look from: the walk widens to the fence, and boards and ropes always mean there is somebody to see.
  const decks: [number, number, number, number][] = [[24, 23.4, 3.6, 3.2], [51, 22, 3.4, 2.4], [36.5, 28.4, 3.2, 2.2], [44, 36, 1.8, 2.4], [14.2, 33.4, 2.2, 2.4], [17.2, 55, 2, 2.6], [27, 48.8, 3.2, 1.8], [11.6, 53, 2, 2.6], [24, 45.2, 2.8, 1.6], [45.4, 44.6, 1.8, 2.4],
    [70, 18.4, 3.4, 2.4], [91.6, 23, 2, 2.4], [91, 36, 2, 2.2], [83, 43.4, 2.2, 2.2], [87, 50.4, 2, 2.6], [87.4, 65, 2.6, 2.6], [31, 88.4, 3.6, 1.8], [31, 83.6, 3.4, 2], [17, 82.4, 2.6, 2.4], [75.4, 82.6, 2.6, 3], [85.4, 77.4, 2, 2.4]];
  // On the broad ones the boards leave a place for a tree, and the benches go round it.
  const shadeTrees: [PropId, number, number][] = [['acacia', 23, 23], ['acacia', 51, 22], ['bamboo', 26, 49], ['japanese_maple', 70, 18], ['japanese_maple', 88, 50], ['willow', 32, 83], ['dogwood', 30, 88], ['stone_pine', 88, 65], ['magnolia', 76, 82]], gaps = new Set(shadeTrees.map(([, x, y]) => at(x, y)));
  for (const [x, y, rx, ry] of decks) attempt('deck ' + x + ',' + y, () => pave(new Set([...area(blob(x, y, rx, ry, 0, 0.05, 2, 2.6))].filter(t => !s.d.exhibitAt[t] && !s.d.buildingAt[t] && !gaps.has(t))), 'boardwalk', 'rope'));
  for (const [def, x, y] of shadeTrees) attempt('tree on a deck ' + x + ',' + y, () => put(def, x + 0.5, y + 0.5));

  /* ---------------- buildings */
  /** On the nearest site that has its front on a walk and looks this way. */
  const stand = (def: BuildingId, x: number, y: number, rot: Rot = 0, reach = 3) => attempt(def + ' ' + x + ',' + y, () => { for (let r = 0; r <= reach; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && site.pick(def, x + i, y + j, rot)) return; throw Error('no site'); });
  for (const [x, y, rot] of FALLS) stand('rock_falls', x, y, rot, 2);
  attempt('garden', () => run({ type: 'place', place: 'entrance_garden', x: 49, y: 93, rot: 0 }));
  attempt('courtyard', () => run({ type: 'place', place: 'cafe_courtyard', x: 47, y: 51, rot: 0 }));
  attempt('bay', () => run({ type: 'place', place: 'savanna_bay', x: 31, y: 21, rot: 2 }));
  attempt('fountain', () => run({ type: 'building', def: 'whale_fountain', x: 52, y: 85, rot: 0 }));
  attempt('gazebo', () => run({ type: 'building', def: 'gazebo', x: 60, y: 64, rot: 0 }));
  site.pick('welcome_arch', 52, 100, 0);
  for (const [x, y] of [[49, 81], [57, 81], [49, 89], [57, 89]]) { put('cherry', x + 0.5, y + 0.5); }
  // A clipped hedge round the fountain holds the court together in winter, with a line of yellow inside it.
  for (let y = 84.25; y < 88; y += 0.5) for (let x = 51.25; x < 55; x += 0.5) { const d = Math.max(Math.abs(x - 53), Math.abs(y - 86)); if (d > 1) put(d > 1.5 ? 'clipped_hedge' : (x + y) % 1 ? 'flower_bed_yellow' : 'lavender', x, y); }
  bed(corner, ['flower_bed_yellow', 'hydrangea', 'lavender'], 1.5, 1.2); bed(planter, ['hydrangea', 'lavender', 'hydrangea', 'wild_rose', 'hydrangea'], 2.5, 1.6);
  const stands: [BuildingId, number, number, Rot?, number?][] = [
    // The arrival court. The shops look west, over the topiary garden, and the north side stays open to the lake.
    ['carousel', 41, 82, 0], ['gift_shop', 59, 92, 1], ['coffee', 59, 95, 1], ['info_booth', 59, 97, 1], ['washrooms', 38, 84, 0], ['ice_cream_cart', 58, 80, 0, 4], ['face_paint', 47, 80, 0, 4], ['popcorn_cart', 61, 89, 1], ['lemonade', 61, 90, 1], ['photo_booth', 42, 89, 2], ['balloon_cart', 44, 89, 2], ['first_aid', 60, 100, 1],
    // By the lagoon, on the way to the platypus.
    ['family_room', 20, 77, 0], ['smoothie', 23, 80, 0], ['encounter', 26, 83, 0, 3], ['encounter', 35, 88, 2, 2], ['viewing_blind', 14, 81, 0, 5],
    // In the rainforest, where the ropes come close to the walk on both sides.
    ['noodle_house', 17, 62, 1, 4], ['restroom', 17, 65, 1, 4], ['encounter', 17, 51, 1, 4], ['soda_fountain', 17, 45, 1, 4], ['tree_house', 10, 42, 3, 5], ['snack_kiosk', 17, 43, 1, 4],
    // The savanna walk.
    ['restroom', 43, 22, 0, 4], ['cafeteria', 44, 22, 0, 2], ['lemonade', 48, 23, 0], ['overlook_deck', 20, 26, 0, 4], ['encounter', 55, 23, 0, 2],
    // Up on the hill it is cool enough for a hot drink all year.
    ['coffee', 87, 18, 0, 4], ['pretzel_cart', 89, 19, 0, 4], ['lemonade', 65, 80, 0, 4], ['restroom', 91, 28, 1, 4], ['encounter', 72, 18, 0, 4], ['gazebo', 66, 39, 0, 4], ['butterfly_dome', 51, 31, 1, 4], ['overlook_deck', 91, 31, 1, 4],
    // Under the oaks below the pandas.
    ['taco_truck', 87, 57, 0, 4], ['restroom', 87, 60, 1, 4], ['soda_fountain', 87, 56, 1, 4], ['encounter', 87, 47, 1, 4], ['popcorn_cart', 80, 59, 2, 4], ['picnic_pavilion', 78, 54, 0, 4],
    // Kelp Cove.
    ['family_room', 87, 70, 1, 4], ['fish_chips', 84, 74, 0, 5], ['smoothie', 86, 82, 1, 6], ['touch_pool', 83, 75, 0, 6], ['encounter', 91, 26, 1, 2],
    ['tea_garden', 66, 71, 1, 4], ['koi', 48, 62, 0, 4],
  ];
  for (const q of stands) stand(...q);
  // Work goes on behind the trees along the fence: vets, sheds and the filters of the two tanks.
  const hidden: [BuildingId, number, number][] = [['picnic_pavilion', 20, 86], ['picnic_pavilion', 17, 60], ['picnic_pavilion', 86, 62], ['picnic_pavilion', 41, 21], ['umbrella_cart', 60, 100], ['filtration_plant', 97, 81], ['filtration_plant', 82, 92], ['vet_hospital', 96, 95], ['keeper_station', 91, 94], ['keeper_station', 4, 65], ['keeper_station', 62, 4], ['vet_hospital', 4, 42], ['keeper_station', 98, 57], ['vet_hospital', 80, 4]];
  for (const [def, x, y] of hidden) attempt(def, () => site.near(def, x, y, 8));
  st.colors = 'jungle';

  /* ---------------- signs, seats and lamps */
  const isWalk = (t: number) => w.path[t] > 0 && !s.d.buildingAt[t], front: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  for (const e of st.exhibits) attempt('sign ' + e.name, () => {      // where the walk comes nearest, read from the south or the west, and out of the way
    let best = -1, look: Rot = 0, least = Infinity;
    for (const t of every((x, y) => isWalk(at(x, y)))) for (const rot of [0, 1] as Rot[]) { const cmd = { type: 'building', def: 'exhibit_sign', x: X(t), y: Y(t), rot } as const; if (exhibitBeside(s, cmd)?.id !== e.id) continue;
      const sides = [1, -1, w.w, -w.w].filter(q => !w.path[t + q]).length, d = Math.min(...e.tiles.map(q => Math.hypot(X(q) - X(t), Y(q) - Y(t)))) - 0.7 * Math.min(sides, 2) + (w.path[t + front[rot][1] * w.w + front[rot][0]] ? 0 : 1); if (d < least) { least = d; best = t; look = rot; } }
    if (best < 0) throw Error('no place'); run({ type: 'building', def: 'exhibit_sign', x: X(best), y: Y(best), rot: look });
  });
  /** Seats stand at the edge of a walk with planting behind them, and look at animals or water if there are any. */
  const worth = (t: number, rot: Rot) => { const [i, j] = front[rot]; let v = 0; for (let k = 1; k <= 7; k++) for (let q = -1; q <= 1; q++) { const n = t + (j * k + i * q) * w.w + i * k + j * q; if (s.d.exhibitAt[n]) v += 1; else if (wet.has(n)) v += 0.6; } return v; };
  const seats: number[] = [], far = (list: number[], t: number, d: number) => list.every(q => Math.hypot(X(q) - X(t), Y(q) - Y(t)) >= d);
  const spots = [...every((x, y) => isWalk(at(x, y)) && y < 97)].flatMap(t => ([0, 1, 2, 3] as Rot[]).filter(rot => { const [i, j] = front[rot]; return !w.path[t - j * w.w - i] && !s.d.buildingAt[t - j * w.w - i] && !s.d.exhibitAt[t - j * w.w - i] && w.path[t + j * w.w + i]; }).map(rot => ({ t, rot, v: worth(t, rot) + (rot < 2 ? 1.5 : 0) }))).sort((a, b) => b.v - a.v || a.t - b.t);
  for (const { t, rot } of spots) if (!s.d.buildingAt[t] && far(seats, t, 6.4)) { run({ type: 'building', def: 'bench', x: X(t), y: Y(t), rot }); seats.push(t); }
  const rim = [...every((x, y) => { const t = at(x, y); return isWalk(t) && [1, -1, w.w, -w.w].filter(q => !w.path[t + q]).length === 1; })].sort((a, b) => (X(a) * 7 + Y(a) * 13) % 17 - (X(b) * 7 + Y(b) * 13) % 17), lamps: number[] = [], bins: number[] = [], doors = new Set(st.buildings.filter(b => BUILDINGS[b.def].needsPath).map(b => { const f = frontTile(BUILDINGS[b.def], b.x, b.y, b.rot); return at(f.x, f.y); }));
  for (const t of rim) { if (s.d.buildingAt[t] || doors.has(t)) continue; if (far(lamps, t, Math.hypot(X(t) - 53, Y(t) - 82) < 14 ? 5.2 : 5.9)) { run({ type: 'building', def: 'lamp', x: X(t), y: Y(t), rot: 0 }); lamps.push(t); } else if (far(bins, t, st.buildings.some(b => BUILDINGS[b.def].role === 'food' && Math.hypot(b.x - X(t), b.y - Y(t)) < 5) ? 3 : 5.4)) { run({ type: 'building', def: 'bin', x: X(t), y: Y(t), rot: 0 }); bins.push(t); } }
  for (const [x, y] of [[43, 59], [62, 46], [73, 59], [15, 58], [82, 73], [48, 26], [84, 33], [28, 86]]) attempt('post', () => { const t = rim.filter(q => !s.d.buildingAt[q] && !doors.has(q)).sort((a, b) => Math.hypot(X(a) - x, Y(a) - y) - Math.hypot(X(b) - x, Y(b) - y))[0]; run({ type: 'building', def: 'trail_sign', x: X(t), y: Y(t), rot: 0 }); });
  st.buildings.filter(b => ['cafeteria', 'taco_truck', 'pizza_stand', 'fish_chips', 'noodle_house', 'popcorn_cart', 'snack_kiosk'].includes(b.def)).forEach(b => { for (let n = 0; n < 5; n++) try { site.near('picnic_table', b.x + 1, b.y + 2, 8, 1); } catch { /* no room */ } });

  /* ---------------- planting: groves first, then beds along the walks and the water */
  const spring: PropId[] = ['cherry', 'magnolia', 'dogwood'], oaks: PropId[] = ['oak', 'maple', 'oak', 'cedar', 'beech'], birches: PropId[] = ['birch', 'aspen'], pines: PropId[] = ['blue_spruce', 'larch', 'cedar'], bush: PropId[] = ['acacia', 'acacia', 'coral_tree', 'acacia', 'wattle', 'baobab'], palms: PropId[] = ['kapok', 'tree_fern', 'mango', 'banana', 'traveller_palm', 'kapok', 'royal_palm'];
  // Round the waterhole: baobabs, flat sandstone and aloes.
  for (const [def, x, y] of [['baobab', 13.5, 20.5], ['baobab', 6.5, 21.5], ['baobab', 14.5, 25.5], ['sandstone_slab', 9.5, 20.5], ['sandstone_slab', 7.5, 25.5], ['arch_rock', 11.5, 19.5], ['termite_mound', 6.5, 18.5], ['boulder', 13.5, 23.5], ['coral_tree', 9.5, 27.5]] as const) attempt('waterhole ' + def, () => put(def, x, y));
  bed(some(10.4, 23.6, 4.6, 3.6, 20, 25), ['torch_aloe', 'elephant_grass', 'papyrus', 'torch_aloe'], 1.8);
  // Round the lake: willows with their feet in the water, blossom on the west lawn, oaks up the east bank.
  for (const [x, y] of [[47.5, 63.5], [49.5, 74.5], [66.5, 74.5], [69.5, 61.5], [54.5, 58.5], [40.5, 73.5], [21.5, 67.5], [36.5, 67.5]]) { if (site.free(Math.floor(x), Math.floor(y))) put('willow', x, y); }
  grove(some(43.4, 77.6, 5.4, 3, 0, 2), [...spring, 'willow', 'cedar'], 1.8); grove(some(24, 100, 12, 1.6, 0, 16), ['willow', 'bald_cypress', 'cedar'], 2.2); grove(some(38, 63, 3.6, 3, 0, 3), oaks, 2.1); grove(some(78, 64, 4.4, 4, 0, 4), oaks, 2.1); grove(some(67, 66, 1.8, 4, 0, 5), spring, 2.2);
  grove(some(76, 51.5, 6, 3.6, 0, 6), [...oaks, 'dogwood'], 1.9); grove(some(68, 30, 5, 3.6, 0, 7), pines, 1.7); grove(some(55.4, 34.6, 5.6, 4.8, 0, 8), [...birches, 'magnolia', 'dogwood'], 1.8); grove(some(67, 42, 2.6, 3.4, 0, 17), [...birches, 'dogwood'], 1.9); for (const [def, x, y] of [['banyan', 40.5, 40.5], ['traveller_palm', 34.5, 40.5], ['banyan', 39.5, 45.5], ['tree_fern', 34.5, 44.5], ['royal_palm', 36.5, 39.5], ['royal_palm', 38.5, 39.5]] as const) if (site.free(Math.floor(x), Math.floor(y))) put(def, x, y); grove(some(36.6, 43.4, 5.4, 4.8, 0, 18), ['bamboo', 'tree_fern', 'bamboo', 'banana'], 1.1); bed(some(37, 43, 4, 3.2, 0, 24), ['paradise', 'hibiscus', 'heliconia'], 1.4); grove(some(95, 43.5, 5, 1.6, 0, 9), pines, 1.7);
  grove(some(94, 58, 6, 1.8, 0, 10), oaks, 2.1); grove(some(97, 88, 4.6, 10, 0, 11), ['stone_pine', 'cypress'], 2.2); grove(some(66, 96, 14, 4, 0, 12), oaks, 2.1); grove(some(41, 98, 7, 3, 0, 13), spring, 2);
  grove(some(15, 96, 8, 4, 0, 14), ['willow', 'bald_cypress'], 2.4); grove(some(5, 76, 3, 5, 0, 15), ['willow', 'bald_cypress'], 2.4);
  attempt('isle', () => { put('willow', 58.5, 65.5); put('cherry', 62.5, 64.5); });
  const near = (t: number, r: number, f = (q: number) => w.path[q] > 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (f(t + j * w.w + i)) return true; return false; }, land = (t: number) => !wet.has(t), water = (t: number) => wet.has(t);
  const zone = (x: number, y: number): 'dry' | 'high' | 'jungle' | 'marsh' | 'coast' | 'garden' => y < 24.5 && x < 63 || y < 38 && x < 13 ? 'dry' : x > 62 && y < 40 ? 'high' : x < 41 && y < 67 && y > 25 ? 'jungle' : x < 44 && y >= 67 ? 'marsh' : Math.hypot(x - 84, y - 82) < 9.5 ? 'coast' : 'garden';
  const inZone = (kind: ReturnType<typeof zone>) => every((x, y) => zone(x, y) === kind);
  bed(some(53.8, 36.6, 3, 2.2, -20, 21), ['lavender'], 2); bed(some(74.4, 49.6, 2.6, 1.6, 10, 22), ['lavender', 'coneflower'], 2);
  // Along the fence the game's own layouts do the planting: layered rainforest, a margin of reeds and a pine grove.
  plant(every((x, y) => zone(x, y) === 'jungle' && (x < 12 || y > 61 && x > 17)), ['kapok', 'tree_fern', 'banana', 'philodendron', 'maidenhair', 'elephant_ear'], 'layered'); plant(every((x, y) => zone(x, y) === 'marsh' && (x < 15 || y > 97)), ['willow', 'bald_cypress', 'sedge', 'cinnamon_fern', 'iris', 'royal_fern'], 'margin'); plant(every((x, y) => zone(x, y) === 'high' && (y < 7 || x > 90)), ['blue_spruce', 'larch', 'rowan', 'juniper', 'heather', 'lingonberry'], 'grove');
  grove(inZone('jungle'), palms, 1.25, 0.95); grove(inZone('dry'), bush, 2.8, 0.4); grove(inZone('high'), pines, 1.9, 0.5); grove(inZone('coast'), ['stone_pine', 'cypress', 'stone_pine', 'fan_palm'], 1.9, 0.8);
  grove(every((x, y) => zone(x, y) === 'garden' && noise(x / 5, y / 5, 95) > 0.6), [...birches, ...oaks], 1.9, 0.9); grove(every((x, y) => zone(x, y) === 'marsh' && noise(x / 5, y / 5, 95) > 0.52), ['willow', 'bald_cypress', 'dogwood'], 2.2, 0.8);
  grove(every((x, y) => (x > 90 || y > 92) && zone(x, y) === 'garden'), oaks, 2.2, 0.7);
  shade((x, y) => { const k = zone(x, y); return k === 'garden' || k === 'marsh' ? 'moss' : k === 'high' ? 'needlebed' : null; });
  const beds: Record<ReturnType<typeof zone>, PropId[]> = {
    dry: ['torch_aloe', 'feather_grass', 'elephant_grass', 'protea', 'feather_grass'], high: ['heather', 'lupine', 'fireweed', 'edelweiss', 'lingonberry'], jungle: ['elephant_ear', 'philodendron', 'heliconia', 'maidenhair', 'philodendron'],
    marsh: ['iris', 'cardinal_flower', 'sedge', 'iris', 'hydrangea'], coast: ['lavender', 'sea_oats', 'pampas', 'lavender'], garden: ['hydrangea', 'feather_grass', 'hydrangea', 'lavender', 'feather_grass', 'wild_rose', 'hydrangea'] };
  /** Tall grass in drifts, one kind at a time, with mown lawn between them. */
  const meadow: Record<ReturnType<typeof zone>, PropId[]> = {
    dry: ['elephant_grass', 'feather_grass', 'elephant_grass'], high: ['heather', 'lupine', 'juniper', 'bluestem'], jungle: ['maidenhair', 'philodendron', 'cinnamon_fern', 'elephant_ear'],
    marsh: ['sedge', 'cinnamon_fern', 'sedge', 'bluestem'], coast: ['pampas', 'sea_oats', 'feather_grass'], garden: ['bluestem', 'coneflower', 'feather_grass', 'bluestem'] };
  for (const [kind, mix] of Object.entries(beds) as [ReturnType<typeof zone>, PropId[]][]) bed(every((x, y) => zone(x, y) === kind && near(at(x, y), 2) && noise(x / 4.5, y / 4.5, 91) > (kind === 'jungle' ? 0.35 : kind === 'garden' ? 0.57 : 0.52)), mix, kind === 'dry' || kind === 'jungle' ? 1.6 : 2.2, 3.4);
  // Every corner of a fence has something growing in it.
  for (const [kind, mix] of Object.entries(beds) as [ReturnType<typeof zone>, PropId[]][]) bed(every((x, y) => { const t = at(x, y); return zone(x, y) === kind && !s.d.exhibitAt[t] && [1, -1, w.w, -w.w].filter(q => s.d.exhibitAt[t + q]).length > 1; }), mix, 2);
  bed(every((x, y) => land(at(x, y)) && near(at(x, y), 1, water) && y > 26 && noise(x / 3, y / 3, 92) > 0.42), ['iris', 'sedge', 'cattail', 'sedge', 'cardinal_flower'], 1.7);
  bed(every((x, y) => water(at(x, y)) && y > 26 && near(at(x, y), 2, land) && noise(x / 3.4, y / 3.4, 93) > 0.6), ['water_lily'], 1);
  bed(hollow, ['lotus'], 1.2);
  for (const t of every((x, y) => land(at(x, y)) && near(at(x, y), 1, water) && hash2(x, y, 94) < 0.13)) { const it = { def: (['boulder', 'slate', 'boulder'] as PropId[])[t % 3], x: X(t) + 0.25, y: Y(t) + 0.75 }; if (site.free(X(t), Y(t)) && s.preview({ type: 'prop', items: [it] }).ok) run({ type: 'prop', items: [it] }); }
  for (const [kind, mix] of Object.entries(meadow) as [ReturnType<typeof zone>, PropId[]][]) bed(every((x, y) => zone(x, y) === kind && noise(x / 5.5, y / 5.5, 96) > (kind === 'jungle' ? 0.36 : kind === 'coast' ? 0.5 : kind === 'dry' ? 0.52 : 0.6)), mix, kind === 'jungle' ? 1.1 : 2.4, 5);

  /* ---------------- people */
  const byName = (name: string) => st.exhibits.find(e => e.name === name)!, teams = [['Long Meadow'], ['Elephant Hollow', 'Quill Corner'], ['Lion Rocks'], ['Siamang Heights'], ['Tamarin Lookout'], ['Tamarin Lookout', 'Spider Monkey Falls'], ['Spider Monkey Falls'], ['Tiger Falls'], ['Hot Spring Terrace'], ['Snow Leopard Ridge', 'Pallas Cat Crags'], ['Red Panda Glade', 'Panda Grove'], ['Penguin Cove'], ['Penguin Cove', 'Panda Grove'], ['Lantern Lagoon'], ['Lantern Lagoon'], ['Lantern Lagoon', 'Otter Bend'], ['Otter Bend', 'Platypus Creek'], ['Kelp Forest'], ['Sea Otter Bay'], ['Sea Otter Bay', 'Kelp Forest']];
  if (sick.length) { console.log(sick.join('\n')); process.exitCode = 2; if (!DRAFT) throw Error('The plan does not fit'); }
  if (!sick.length) { for (const [i, team] of teams.entries()) {
    const homes = team.map(byName), spots = viewSpots(s, homes[0].id).filter(t => !s.d.buildingAt[t] && connected(s, t)), t = spots[spots.length >> 1];
    site.hire(homes[0].tank ? 'aquarist' : 'keeper', [X(t), Y(t)], homes.map(e => e.id)); site.hire('groundskeeper', [X(spots[0]), Y(spots[0])]); if (i % 5 === 2) site.hire('vet', [X(spots[0]), Y(spots[0])]); }
  for (const [i, b] of stations(s).entries()) { const e = nearestExhibit(s, b); if (!e) { throw Error('Nobody to feed at ' + b.x + ',' + b.y); } site.hire('educator', site.outside(b.def, b.x, b.y, b.rot), [e]); const f = program(s, b); f.next = LEAD + 1 + 40 * i; f.days = i % 2 ? 7 : 14; }
  for (const box of [[45, 79, 16, 13, 30], [16, 74, 24, 14, 8], [12, 38, 6, 26, 8], [20, 23, 40, 6, 12], [62, 16, 30, 10, 9], [82, 30, 10, 34, 10], [70, 64, 18, 20, 9], [40, 28, 26, 32, 10], [60, 54, 24, 28, 10], [53, 64, 16, 14, 14], [51, 92, 8, 9, 5]] as const) z.guests(box[4], box[0], box[1], box[2], box[3]); }
}

const zoo = createSim({ scenario: { ...park, size: [SIDE, SIDE], setup: build, startMonth: 3 }, climate: 'temperate', seed: 60417, zooName: 'Willow Bend Zoo', freeBuild: true, allResearch: true });
const issues = setupIssues(zoo); if (issues.length) { console.log(issues.join('\n')); if (!DRAFT) throw Error('Not everything was built'); }
// Ten days go by before the gates open, so that the monkeys are up on their ropes and the crowd has found its way round.
for (let i = 0; i < 200; i++) zoo.step();
const saved = saveSim(zoo);

/* ------------------------------------------------------------------ it checks itself */
function check(s: ReturnType<typeof loadSim>, least: number, when: string) {
  const { state: st, d } = s;
  for (const a of st.animals) { const f = suitability(s, a); assert.ok(f.score >= least, `${when}: ${a.species} ${f.score.toFixed(1)} ${f.parts.filter(p => p.score < 90).map(p => `${p.key} ${p.score.toFixed(0)} ${p.advice}`).join(' | ')}`); }
  for (const e of st.exhibits) { const undone = readiness(s, e.id)!.rows.filter(r => !r.done); assert.deepEqual(undone.map(r => r.text), [], `${when}: ${e.name}`); assert.ok(d.animalsIn(e.id).length, e.name); }
  assert.equal(st.counters.deaths + st.counters.escapes, 0, when);
}
if (!DRAFT) {
  const back = loadSim(saved), { world, animals, exhibits, buildings, staff } = back.state;
  check(back, 90, 'On the first day');
  assert.equal(exhibits.length, 19);
  for (const id of [...LANDLIFE_IDS, ...WILLOW_CLIMBERS, ...WATERLIFE_IDS]) assert.ok(animals.some(a => a.species === id), id);
  world.path.forEach((p, t) => { if (p) assert.ok(connected(back, t), `No way to ${t % world.w},${Math.floor(t / world.w)}`); });
  for (const b of buildings) assert.ok(frontOpen(back, b), `${b.def} at ${b.x},${b.y}`);
  for (const e of exhibits) {
    assert.ok(viewSpots(back, e.id).length >= 8 && bestView(back, e.id)!.q > 0.75, e.name + ' is hard to see');
    assert.ok(staff.some(p => p.assigned.includes(e.id) && p.role === (e.tank ? 'aquarist' : 'keeper')), e.name);
    if (e.tank) assert.ok(buildings.some(b => b.def === 'filtration_plant' && inRange(world, b, e)), e.name);
  }
  assert.equal(new Set(stations(back).map(b => nearestExhibit(back, b))).size, 7);
  for (const id of WILLOW_CLIMBERS) assert.ok(groves(back, animals.find(a => a.species === id)!.exhibit)[0].length >= 4, `${id} has a short way through the trees`);
  // A whole year on its own: nobody hungry, cold, crowded or out, and no month in which many guests go home with the same complaint.
  if (process.argv.includes('--year')) for (let month = 1; month <= 12; month++) {
    for (let i = 0; i < TICKS_PER_MONTH; i++) back.step();
    check(back, 85, `Month ${month}`); const last = back.state.history.at(-1)!; assert.ok(last.guestHappiness > (month > 1 ? 80 : 70), `Month ${month}: guests at ${last.guestHappiness.toFixed(0)}`);
    console.log('month', month, 'guests', last.guests, 'happy', last.guestHappiness.toFixed(0), 'animals', back.state.animals.length, last.animalHappiness.toFixed(0));
  }
}
const { animals, exhibits, staff, props, buildings } = zoo.state;
console.log(animals.length, 'animals of', new Set(animals.map(a => a.species)).size, 'species in', exhibits.length, 'exhibits, with', staff.length, 'staff,', props.length, 'plants and', buildings.length, 'buildings');
writeFileSync(process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'src/content/willow.zoo.txt', (await openStore().pack(saved)) + '\n');
