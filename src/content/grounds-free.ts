// The maps of freeform. Each opens on the same small welcome in its own materials: the gate, a paved plaza with something in the middle of it,
// a loop of path round a lot that is ready for the first exhibit, a few stands and benches. Everything beyond is the player's.
import type { BuildingId, PathId, PropId, ScenarioDef, SetupKit, SpeciesId, TerrainId } from '../core/types.ts';
import { along, beds, even, flat, FLOWERS, home, off, patch, pave, smooth, within, woods, type At, type Box, type Home, type Lay } from './grounds-kit.ts';

export interface FreeMap {
  id: string; name: string; blurb: string;                             // one sentence for the card
  size: [number, number]; climate: ScenarioDef['climate']; seed: number; startMonth: number;
  view: (gate: At) => { x: number; y: number; span: number };
  starters: SpeciesId;                                                 // who lives in the loop when the player asks for a pair to start with
  lay: (z: SetupKit, starters: boolean) => void;
}
interface Look { path: PathId; middle: BuildingId | PropId; around?: PropId[]; shade: PropId[]; low: PropId[]; ground?: TerrainId; lamps?: boolean; pair: Pick<Home, 'who' | 'fence'> & Partial<Home> }
const LOT = (x: number, y: number): Box => [x - 4, y - 17, 10, 9];
/** Gate, plaza, loop and stands. The lot inside the loop stays empty unless a pair of animals was asked for. */
function welcome(z: SetupKit, k: Look, starters: boolean): void {
  const { x, y } = z.entrance, lot = LOT(x, y), small = z.w < 36;
  z.clear(x - 9, y - 20, 20, 22); flat(z, [x - 9, y - 20, 20, 21]); if (k.ground) z.terrain(...lot, k.ground);
  pave(z, [x - 4, y - 6, 10, 5], k.path, [x - 1, y - 5, 4, 3]); pave(z, [x - 1, y - 1, 3, 2], k.path); pave(z, [x - 6, y - 19, 14, 13], k.path, lot);
  if (k.middle === 'fountain') z.building('fountain', x, y - 5); else if (k.middle === 'sculpture' || k.middle === 'lion_statue') z.building(k.middle, x, y - 4); else z.prop(k.middle as PropId, x + 0.5, y - 3.5);
  if (k.around) for (const [i, j] of [[x - 1, y - 5], [x + 2, y - 5], [x - 1, y - 3], [x + 2, y - 3], [x - 1, y - 4], [x + 2, y - 4], [x, y - 3], [x + 1, y - 3]] as At[]) z.prop(k.around[(i + j + 99) % k.around.length], i + 0.5, j + 0.5);
  z.building('snack_kiosk', x + 6, y - 5, 1); z.building('soda_fountain', x + 6, y - 4, 1); z.building('restroom', x - 5, y - 5, 3);
  along(z, [['bench', x - 4, y - 2, 3], ['bench', x + 5, y - 2, 1], ['bench', x + 7, y - 12, 1], ['bench', x - 6, y - 12, 3], ['bench', x + 1, y - 19, 0], ['bin', x - 4, y - 6], ['bin', x + 5, y - 6], ['bin', x + 7, y - 16], ['bin', x - 6, y - 16]]);
  if (k.lamps !== false) along(z, [['lamp', x - 2, y - 2], ['lamp', x + 3, y - 2], ['lamp', x - 6, y - 8], ['lamp', x + 7, y - 8], ['lamp', x - 6, y - 19], ['lamp', x + 7, y - 19]]);
  for (const [n, [i, j]] of ([[x - 8, y - 9], [x - 8, y - 14], [x + 9, y - 9], [x + 9, y - 14], [x - 6, y - 2], [x + 8, y - 3]] as At[]).entries()) if (!small) z.prop(k.shade[n % k.shade.length], i + 0.5, j + 0.5);
  if (!small) z.scatter(x + 7, y - 6, 4, 6, k.low, 0.22);
  if (starters) { home(z, { at: lot, shelter: [], ...k.pair }); z.staff('keeper', x + 2, y - 7); z.guests(7, x - 5, y - 7, 12, 6); z.guests(3, x - 6, y - 19, 14, 2); }
}
/** Everywhere but the welcome and the ground right behind it. */
const beyond = (z: SetupKit): Box => [z.entrance.x - 14, z.entrance.y - 26, 30, 26];
const all = (z: SetupKit): Box => [2, 2, z.w - 4, z.entrance.y];

const meadow = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance; welcome(z, { path: 'brick', middle: 'fountain', around: ['flower_bed_red', 'flower_bed_yellow'], shade: ['maple', 'oak'], low: ['flower_bed_purple', 'berry_bush'], pair: { who: [['zebra', 1, 1]], fence: 'chain_link', shelter: [['lean_to', 1, 0]] } }, s);
  if (z.w > 44) { z.blob(x + 18, y - 12, 3.6, 'fresh'); z.scatter(x + 13, y - 17, 11, 11, ['reeds'], 0.2); z.prop('willow', x + 14.5, y - 15.5); }
  woods(z, all(z), ['oak', 'maple', 'birch', 'berry_bush'], 0.22, [beyond(z)], 6);
};
const savanna = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance; z.paint(2, 2, z.w - 4, y, (i, j) => (patch(i, j, 5, z.sim.state.seed) > 0.68 ? 'redearth' : 'savanna'));
  welcome(z, { path: 'cobblestone', middle: 'baobab', around: ['elephant_grass'], shade: ['acacia'], low: ['elephant_grass'], pair: { who: [['zebra', 1, 1]], fence: 'chain_link', shelter: [['lean_to', 1, 0]] } }, s);
  if (z.w > 44) { z.blob(x - 17, y - 14, 3.4, 'fresh'); z.scatter(x - 22, y - 19, 11, 11, ['papyrus'], 0.2); }
  woods(z, all(z), ['acacia', 'acacia', 'baobab', 'elephant_grass', 'thorn_scrub', 'termite_mound'], 0.12, [beyond(z)], 5);
};
const desert = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance; z.paint(2, 2, z.w - 4, y, (i, j) => (patch(i, j, 6, z.sim.state.seed + 2) > 0.62 ? 'redearth' : 'sand'));
  welcome(z, { path: 'gravel', middle: 'hoodoo', around: ['agave'], shade: ['date_palm', 'saguaro'], low: ['agave', 'spinifex'], pair: { who: [['camel', 1, 1]], fence: 'chain_link', shelter: [['lean_to', 1, 0]] } }, s);
  if (z.w > 44) { z.blob(x + 17, y - 13, 3, 'fresh'); for (const [i, j] of [[x + 13, y - 13], [x + 15, y - 17], [x + 20, y - 15], [x + 21, y - 11], [x + 16, y - 9]] as At[]) z.prop('date_palm', i + 0.5, j + 0.5); for (const [i, j] of [[x - 13, y - 22], [x - 16, y - 20], [x - 12, y - 25], [x + 8, y - 29]] as At[]) if (j > 3 && i > 2) z.prop('hoodoo', i + 0.5, j + 0.5); }
  woods(z, all(z), ['saguaro', 'saguaro', 'agave', 'spinifex', 'boulder', 'sandstone_slab'], 0.1, [beyond(z)], 5);
};
const snowfield = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance; z.paint(2, 2, z.w - 4, y, (i, j) => (patch(i, j, 6, z.sim.state.seed + 1) > 0.74 ? 'taiga' : 'snow'));
  welcome(z, { path: 'boardwalk', middle: 'lion_statue', around: ['juniper'], shade: ['spruce'], low: ['spruce', 'boulder'], pair: { who: [['gray_wolf', 1, 1]], fence: 'steel_mesh', shelter: [['lean_to', 1, 0]], rocks: ['boulder'] } }, s);
  if (z.w > 44) { z.blob(x + 18, y - 14, 4, 'salt'); z.scatter(x + 12, y - 20, 12, 12, ['ice_slab', 'boulder'], 0.06); }
  woods(z, all(z), ['spruce', 'spruce', 'spruce', 'larch', 'boulder'], 0.32, [beyond(z)], 5);
};
const jungle = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance; z.paint(2, 2, z.w - 4, y, (i, j) => (patch(i, j, 5, z.sim.state.seed + 4) > 0.34 ? 'jungle' : null));
  if (z.w > 44) z.line([[2, y - 24], [x - 13, y - 21], [x - 12, y - 12], [x - 16, y - 5], [2, y - 4]], 2.4, 'fresh');
  welcome(z, { path: 'boardwalk', middle: 'tree_fern', around: ['philodendron'], shade: ['kapok', 'banana'], low: ['philodendron', 'tree_fern'], pair: { who: [['flamingo', 3, 3]], fence: 'split_rail', shelter: [['lean_to', 1, 0]], trees: ['willow'], low: ['papyrus', 'reeds'], pond: [0.5, 0.55] } }, s);
  woods(z, all(z), ['kapok', 'tree_fern', 'banana', 'philodendron', 'bamboo'], 0.45, [beyond(z)], 5);
};
const island = (z: SetupKit, s: boolean) => {
  // The sea comes round close enough to be seen from the gate.
  const { x, y } = z.entrance, big = z.w > 44, rim = (i: number, j: number) => Math.min(i - (x - 22), x + 17 - i, j - 4) - 3 * patch(i, j, 5, z.sim.state.seed + 3);
  if (big) { flat(z, [0, 0, z.w, y + 1]); z.paint(2, 2, z.w - 4, y - 1, (i, j) => { const d = rim(i, j); return d < 0 && even(z, i, j) ? 'salt' : d < 3.5 ? 'sand' : null; }); }
  welcome(z, { path: 'boardwalk', middle: 'date_palm', around: ['flower_bed_yellow', 'flower_bed_red'], shade: ['date_palm'], low: ['flower_bed_yellow', 'berry_bush'], pair: { who: [['flamingo', 3, 3]], fence: 'split_rail', shelter: [['lean_to', 1, 0]], trees: ['willow'], low: ['papyrus', 'reeds'], pond: [0.5, 0.55] } }, s);
  if (big) for (let j = 8; j < y - 3; j++) for (let i = x - 24; i < x + 18; i++) if (rim(i, j) > 0.4 && rim(i, j) < 1.4 && i > 2 && i < z.w - 3 && (i * 7 + j * 3) % 9 === 0) z.prop('dike_post', i + 0.5, j + 0.5);
  z.scatter(4, 4, z.w - 8, y - 5, ['date_palm', 'date_palm', 'boulder'], 0.1, (i, j) => !within([x - 11, y - 22, 23, 22], i, j) && (!big || rim(i, j) > 0.6));
};
const valley = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance, big = z.w > 44, near: Box = [x - 12, y - 24, 27, 25], west: At[] = [[4, y - 6], [7, y * 0.55], [5, 6]], east: At[] = [[x + 25, y - 5], [x + 22, y - 18], [x + 26, 6]], up = (i: number, j: number) => Math.max(...[west, east].map(l => { const { d, along: a } = off(l, i, j); return 8.5 - d + 1.1 * Math.sin(a * 0.5) + 0.6 * Math.sin(a * 1.3); }));
  if (big) {
    z.mold(2, 2, z.w - 4, y - 3, (i, j, now) => { const t = up(i, j); return within(near, i, j, 1) ? 2 : t < 0 ? Math.min(3, now) : 2 + 2 * smooth(0, 2.2, t) + 2 * smooth(3.4, 5, t) + 2 * smooth(6, 7.6, t); });
    z.paint(2, 2, z.w - 4, y - 2, (i, j) => { const t = up(i + 0.5, j + 0.5); return within(near, i, j, 1) || t < 0.3 ? null : t < 2.2 || (t > 3.4 && t < 5) || t > 6 ? 'scree' : 'woodland'; });
    z.line([[x + 6, 3], [x + 10, y - 26], [x + 12, y - 16]], 1.6, 'fresh'); z.blob(x + 12, y - 13, 2.6, 'fresh'); z.scatter(x + 8, y - 17, 8, 8, ['reeds', 'boulder'], 0.14);
  }
  welcome(z, { path: 'cobblestone', middle: 'sculpture', around: ['juniper', 'flower_bed_purple'], shade: ['spruce', 'birch'], low: ['boulder', 'berry_bush'], pair: { who: [['bison', 1, 1]], fence: 'heavy_timber' } }, s);
  woods(z, all(z), ['spruce', 'spruce', 'larch', 'birch', 'boulder'], 0.3, [beyond(z)], 5);
};
const city = (z: SetupKit, s: boolean) => {
  const { x, y } = z.entrance, W = z.w, big = W >= 36; z.clear(0, 0, W, z.h); z.mold(0, 0, W + 1, z.h + 1, () => 2); z.paint(0, 0, W, y + 2, () => 'lawn');
  if (big) { z.next(0, 0, W, 5); z.next(W - 5, 0, 5, z.h); for (let i = 1; i < W - 3; i++) z.prop('town_house', i + 0.5, 3.5, 0); for (let j = 5; j < y - 1; j++) z.prop('town_house', W - 3.5, j + 0.5, 1); }
  welcome(z, { path: 'concrete', middle: 'fountain', around: FLOWERS, shade: ['maple'], low: ['flower_bed_red', 'flower_bed_yellow'], pair: { who: [['flamingo', 3, 3]], fence: 'split_rail', shelter: [['lean_to', 1, 0]], trees: ['willow'], low: ['papyrus', 'reeds'], pond: [0.5, 0.55] } }, s);
  if (big) for (let i = 4; i < W - 7; i += 3) z.prop('street_tree', i + 0.5, 6.5, 0); if (big) for (let j = 9; j < y - 2; j += 3) z.prop('street_tree', W - 6.5, j + 0.5, 0);
  beds(z, x - 9, y - 1, x - 5, y - 1, FLOWERS, 1);
};
const at = (span = 24) => ([x, y]: At) => ({ x: x + 1, y: y - 10, span });
/** What the freeform form offers. The first is what a new player gets. */
export const FREE_MAPS: FreeMap[] = [
  { id: 'meadow', name: 'Green Park', blurb: 'Flat green grass and shady trees. The easiest place to start.', size: [56, 56], climate: 'temperate', seed: 4021, startMonth: 3, view: at(), starters: 'zebra', lay: meadow },
  { id: 'savanna', name: 'Savanna', blurb: 'Golden grass, baobabs and a water hole. Lions feel at home here.', size: [64, 64], climate: 'arid', seed: 5107, startMonth: 3, view: at(), starters: 'zebra', lay: savanna },
  { id: 'desert', name: 'Desert', blurb: 'Warm sand, tall cactus and an oasis with palm trees.', size: [56, 56], climate: 'arid', seed: 6203, startMonth: 9, view: at(), starters: 'camel', lay: desert },
  { id: 'snowfield', name: 'Snowfield', blurb: 'Snow, pine trees and a cold lake. Polar bears and penguins love it.', size: [60, 60], climate: 'continental', seed: 7309, startMonth: 11, view: at(), starters: 'gray_wolf', lay: snowfield },
  { id: 'jungle', name: 'Rainforest', blurb: 'Tall trees, big leaves and a river. Great for apes and tigers.', size: [60, 60], climate: 'tropical', seed: 8111, startMonth: 2, view: at(), starters: 'flamingo', lay: jungle },
  { id: 'island', name: 'Island', blurb: 'Beaches on three sides and the ocean all around.', size: [56, 56], climate: 'coastal', seed: 9203, startMonth: 5, view: at(), starters: 'flamingo', lay: island },
  { id: 'valley', name: 'Mountain Valley', blurb: 'A green valley between rocky hills, with a stream.', size: [64, 64], climate: 'temperate', seed: 1307, startMonth: 4, view: at(), starters: 'bison', lay: valley },
  { id: 'city', name: 'City Block', blurb: 'A small lot in the middle of town. Every tile counts!', size: [40, 40], climate: 'temperate', seed: 1409, startMonth: 4, view: at(), starters: 'flamingo', lay: city },
];
/** Before a map is picked: the one that goes with the climate. */
const BY_CLIMATE: Record<ScenarioDef['climate'], FreeMap['lay']> = { temperate: meadow, arid: savanna, continental: snowfield, tropical: jungle, coastal: island };
export const openGround: Lay = z => BY_CLIMATE[z.sim.state.climate](z, false);
/** The scenario to start for a map. It is SANDBOX in every way that a save cares about, so saves of all maps load alike. */
export function freeScenario(base: ScenarioDef, m: FreeMap, starters = false): ScenarioDef {
  const [w, h] = m.size; return { ...base, name: m.name, place: m.name, brief: m.blurb, size: m.size, seed: m.seed, climate: m.climate, startMonth: m.startMonth, view: m.view([w >> 1, h - 3]), setup: z => m.lay(z, starters) };
}
