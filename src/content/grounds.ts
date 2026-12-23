// How each zoo looks when it opens. A line on top says what the place is, what follows puts it there.
// The camera stands south-west: up the screen is north-east, right is south-east. Coordinates count from the gate, (x, y) being the path tile just inside it.
import type { PropId, Rot, SetupKit, TerrainId } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { along, beds, even, fenced, flat, FLOWERS, home, off, patch, pave, smooth, tank, within, woods, type At, type Box, type Lay } from './grounds-kit.ts';
import { openGround } from './grounds-free.ts';

/** Take out what grew here and make the part near the gate level. */
const level = (z: SetupKit, at: Box) => { z.clear(3, 3, z.w - 6, z.entrance.y); flat(z, at); };
/** Put up a building and leave it shut and shabby. */
const shut = (z: SetupKit, def: 'carousel' | 'gift_shop' | 'ice_cream_cart' | 'balloon_cart' | 'cafeteria' | 'popcorn_cart', i: number, j: number, rot: Rot) => { z.building(def, i, j, rot); const b = z.sim.state.buildings.at(-1)!; z.sim.apply({ type: 'setOpen', building: b.id, open: false }); b.condition = 40; };
/** An old path with holes in it, paving in some of them and weeds in the rest. */
function cracked(z: SetupKit, x0: number, y0: number, x1: number, y1: number, sound: number): void {
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) { const x = x0 + dx * k, y = y0 + dy * k; if (hash2(x, y, 5) < sound) z.path(x, y, x, y, 'asphalt'); else if (hash2(x, y, 6) < 0.7) z.prop('rail_track', x + 0.5, y + 0.5, 0); else z.scatter(x, y, 1, 1, ['bluestem'], 2); }
}
const round = (cx: number, cy: number, r: number, f: (i: number, j: number) => void) => { for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) < r) f(i, j); };

/** A small zoo that has everything right once: a plaza with a fountain, one family of lions, and beside them a lot with nothing on it but grass. */
const firstZoo: Lay = z => {
  const { x, y } = z.entrance, lot: Box = [x + 5, y - 13, 13, 10];
  level(z, [x - 15, y - 20, 36, 21]); z.terrain(...lot, 'lawn');
  // Plaza, with an island in it.
  pave(z, [x - 5, y - 7, 10, 6], 'brick', [x - 2, y - 6, 4, 4]); pave(z, [x - 1, y - 1, 3, 2], 'brick');
  z.building('fountain', x - 1, y - 5); for (const [k, [i, j]] of ([[x - 2, y - 6], [x - 1, y - 6], [x, y - 6], [x + 1, y - 6], [x + 1, y - 5], [x + 1, y - 4], [x + 1, y - 3], [x, y - 3], [x - 1, y - 3], [x - 2, y - 3], [x - 2, y - 4], [x - 2, y - 5]] as At[]).entries()) z.prop(FLOWERS[k % 2 ? 1 : 0], i + 0.5, j + 0.5);
  // Paths: past the lions, round the lot, and west to the restroom.
  pave(z, [x + 3, y - 24, 2, 17], 'brick'); pave(z, [x + 5, y - 15, 16, 2], 'brick'); pave(z, [x - 15, y - 7, 10, 2], 'brick');
  home(z, { at: [x - 6, y - 16, 9, 9], fence: 'steel_mesh', who: [['lion', 1, 2, 2]], pond: [0.3, 0.72], hill: [7.5, 1.5, 2.6, 2], shelter: [['rock_den', 3, 0]], toys: [['scent_post', 6, 6]], trees: ['acacia'], low: ['elephant_grass'], rocks: ['boulder'], stone: 0.9 });
  z.building('snack_kiosk', x + 5, y - 3, 1); z.building('soda_fountain', x + 5, y - 2, 1); z.building('restroom', x - 10, y - 8, 0); z.building('popcorn_cart', x - 6, y - 4, 3);
  for (const i of [x - 3, x + 3]) z.building('lion_statue', i, y - 1);
  along(z, [['bench', x - 5, y - 3, 3], ['bench', x + 4, y - 7, 1], ['bench', x - 9, y - 6, 0], ['bench', x + 9, y - 15, 0], ['bench', x + 15, y - 15, 0], ['bench', x + 4, y - 18, 1], ['bin', x - 5, y - 2], ['bin', x + 4, y - 4], ['bin', x + 4, y - 12], ['bin', x - 13, y - 6], ['bin', x + 12, y - 15], ['lamp', x - 5, y - 7], ['lamp', x + 4, y - 9], ['lamp', x + 4, y - 14], ['lamp', x - 1, y - 1], ['lamp', x + 1, y - 1], ['lamp', x - 10, y - 6], ['lamp', x + 18, y - 15], ['flag_pole', x - 5, y - 6], ['flag_pole', x + 4, y - 2]]);
  z.building('picnic_table', x - 8, y - 5, 2); z.building('picnic_table', x - 11, y - 5, 2);
  beds(z, x + 6, y - 16, x + 18, y - 16, FLOWERS, 2); beds(z, x + 7, y - 1, x + 15, y - 1, FLOWERS, 2);
  z.prop('elephant_topiary', x + 6.5, y - 0.5); z.prop('giraffe_topiary', x - 3.5, y + 0.5);
  woods(z, [3, 3, z.w - 6, y - 3], ['oak', 'maple', 'birch', 'berry_bush'], 0.3, [lot, [x - 15, y - 18, 34, 17]], 4); z.scatter(x + 7, y - 25, 14, 8, ['oak', 'maple', 'birch'], 0.2);
  z.scatter(x - 20, y - 4, 13, 4, ['maple', 'oak', 'birch'], 0.24); z.scatter(x + 18, y - 13, 5, 12, ['maple', 'oak', 'birch', 'berry_bush'], 0.35); z.scatter(x - 14, y - 17, 7, 8, ['oak', 'birch', 'berry_bush', 'maple'], 0.32);
  z.staff('keeper', x + 3, y - 8); z.staff('groundskeeper', x - 4, y - 6);
  z.guests(6, x - 5, y - 8, 10, 7); z.guests(3, x + 3, y - 17, 2, 9); z.guests(1, x + 5, y - 15, 9, 2);
};

/** An old zoo gone to seed. Two bears on bare concrete, cages with nobody in them, a stand nailed shut, and maples turning red over all of it. */
const bearRescue: Lay = z => {
  const { x, y } = z.entrance, pit: Box = [x - 4, y - 15, 7, 6];
  level(z, [x - 15, y - 22, 34, 23]);
  pave(z, [x - 1, y - 8, 3, 9], 'asphalt'); pave(z, [pit[0] - 1, pit[1] - 1, 9, 8], 'asphalt', pit);
  z.terrain(...pit, 'scree'); z.terrain(x - 3, y - 11, 2, 1, 'fresh'); fenced(z, pit, 'steel_mesh', { n: 'stone_wall' }); z.animals('brown_bear', x, y - 12, 1, 1);
  // What nobody uses any more.
  z.row('boxcar', x - 5, y - 18, x + 3, y - 18); cracked(z, x - 6, y - 17, x + 5, y - 17, 0.45);
  cracked(z, x + 5, y - 9, x + 15, y - 9, 0.5); z.sim.apply({ type: 'bulldoze', tiles: [(y - 9) * z.w + x + 4] }); z.prop('field_gate', x + 4.5, y - 8.5, 1); 
  z.prop('water_tank', x + 7.5, y - 10.5, 0); z.prop('water_tank', x + 9.5, y - 10.5, 0); z.prop('salt_pump', x - 4.5, y - 4.5, 0); z.prop('cracked_pool', x + 13.5, y - 11.5); z.prop('salt_heap', x + 11.5, y - 11.5); z.prop('salt_heap', x - 7.5, y - 16.5); z.prop('hay_bale', x + 6.3, y - 11.6); z.prop('hay_bale', x + 4.6, y - 17.5);
  for (const [i, j] of [[x + 6, y - 15], [x - 7, y - 10], [x + 12, y - 6]] as At[]) z.prop('dead_snag', i + 0.5, j + 0.5);
  z.scatter(x - 7, y - 18, 24, 13, ['bluestem', 'bluestem', 'berry_bush'], 0.12, (i, j) => !within(pit, i, j));
  z.building('snack_kiosk', x + 2, y - 4, 1); z.building('restroom', x - 2, y - 7, 3);
  along(z, [['bench', x - 1, y - 6, 3], ['bin', x + 1, y - 6], ['lamp', x - 1, y - 2], ['lamp', x + 1, y - 8], ['bench', x - 5, y - 12, 3], ['lamp', x - 5, y - 16], ['lamp', x + 3, y - 16]]);
  z.wear(x - 8, y - 20, 26, 20, 100, 90);
  for (const [i, j] of [[x + 5, y - 5], [x + 8, y - 6], [x - 7, y - 6], [x - 9, y - 12], [x + 9, y - 15], [x + 15, y - 14]] as At[]) z.prop('maple', i + 0.5, j + 0.5);
  woods(z, [3, 3, z.w - 6, y - 3], ['maple', 'maple', 'oak', 'birch', 'berry_bush'], 0.4, [[x - 8, y - 20, 25, 19]], 4);
  z.staff('keeper', x, y - 6); z.guests(3, x - 5, y - 16, 9, 12);
};

/** African plains with no fence in sight: giraffes, zebras and ostriches behind a moat, baobabs, and red dust between the grass. */
const safari: Lay = z => {
  const { x, y } = z.entrance, plain: Box = [x - 9, y - 18, 15, 11];
  level(z, [x - 15, y - 24, 38, 25]);
  z.paint(2, 2, z.w - 4, y - 1, (i, j) => (patch(i, j, 5, 9) > 0.66 ? 'redearth' : 'savanna'));
  // A round plaza with a baobab in the middle of it, then along the moat on two sides.
  round(x + 0.5, y - 3.5, 3.9, (i, j) => { if (Math.hypot(i - x, j - y + 4) > 1.3) z.path(i, j, i, j, 'cobblestone'); }); pave(z, [x - 1, y - 1, 3, 2], 'cobblestone');
  z.prop('baobab', x + 0.5, y - 3.5); z.scatter(x - 1, y - 5, 3, 3, ['elephant_grass'], 1);
  pave(z, [x - 12, y - 7, 20, 2], 'cobblestone'); pave(z, [x + 6, y - 24, 2, 17], 'cobblestone');
  home(z, { at: plain, fence: 'moat', who: [['zebra', 1, 3, 1], ['giraffe', 1, 2, 1], ['ostrich', 1, 2]], pond: [0.42, 0.68], water: 14, shelter: [['heated_house', 1, 0], ['heated_house', 4, 0]], trees: ['acacia', 'baobab'], low: ['elephant_grass', 'thorn_scrub'], rocks: ['termite_mound', 'boulder'], leaf: 1.1 });
  z.building('snack_kiosk', x + 4, y - 4, 1); z.building('soda_fountain', x - 4, y - 4, 3); z.building('restroom', x - 12, y - 5, 2); z.building('overlook_deck', x + 8, y - 14, 1);
  along(z, [['bench', x - 7, y - 6, 0], ['bench', x + 4, y - 6, 0], ['bench', x + 7, y - 10, 1], ['bin', x - 2, y - 6], ['bin', x + 7, y - 12], ['bin', x + 2, y - 1 - 1], ['bench', x + 7, y - 17, 1]]);
  for (const [i, j] of [[x + 10, y - 9], [x + 12, y - 5], [x + 14, y - 13], [x - 8, y - 2]] as At[]) z.prop('acacia', i + 0.5, j + 0.5); z.prop('baobab', x + 11.5, y - 16.5); z.prop('baobab', x - 12.5, y - 9.5);
  for (const [i, j] of [[x + 9, y - 6], [x + 15, y - 9], [x - 4, y - 20]] as At[]) z.prop('termite_mound', i + 0.5, j + 0.5);
  z.scatter(x + 8, y - 12, 14, 11, ['elephant_grass', 'thorn_scrub'], 0.12); z.scatter(x - 14, y - 5, 10, 4, ['elephant_grass'], 0.2);
  woods(z, [3, 3, z.w - 6, y - 3], ['acacia', 'acacia', 'elephant_grass', 'thorn_scrub', 'baobab', 'sandstone_slab'], 0.16, [[x - 13, y - 22, 34, 21]], 4);
  z.staff('keeper', x, y - 6); z.staff('groundskeeper', x + 6, y - 9); z.guests(7, x - 12, y - 7, 20, 7); z.guests(4, x + 6, y - 20, 2, 13);
};

/** Snow to the tops of the boots: polar bears with ice and a cold pool, a colony of penguins, and log paths swept between the spruces. */
const snowZoo: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 15, y - 22, 36, 23]);
  z.paint(2, 2, z.w - 4, y, (i, j) => (patch(i, j, 6, 3) > 0.42 || within([x - 9, y - 18, 26, 18], i, j) ? 'snow' : 'taiga'));
  pave(z, [x - 1, y - 6, 4, 7], 'boardwalk'); pave(z, [x - 9, y - 7, 22, 2], 'boardwalk'); pave(z, [x + 3, y - 22, 2, 15], 'boardwalk');
  home(z, { at: [x - 9, y - 17, 12, 10], fence: 'glass_wall', sides: { n: 'concrete_wall' }, who: [['polar_bear', 1, 1]], stand: [0.16, 0.8], pond: [0.55, 0.62], pondShape: 1.6, hill: [2.5, 2.5, 3.4, 3], shelter: [['rock_den', 6, 0]], rocks: ['ice_slab', 'ice_slab', 'boulder'], low: ['cushion_plant', 'dwarf_willow'] });
  home(z, { at: [x + 5, y - 15, 9, 8], fence: 'glass_wall', sides: { n: 'stone_wall', e: 'stone_wall' }, who: [['emperor_penguin', 5, 7, 4]], pond: [0.42, 0.6], hill: [7, 1.5, 2.4, 2], shelter: [['heated_house', 2, 0]], rocks: ['ice_slab', 'boulder'], low: ['cushion_plant'] });
  z.building('snack_kiosk', x + 3, y - 4, 1); z.building('soda_fountain', x - 2, y - 4, 3); z.building('restroom', x + 9, y - 5, 2); z.building('lion_statue', x - 2, y - 1); z.building('lion_statue', x + 3, y - 1);
  along(z, [['bench', x - 6, y - 6, 0], ['bench', x + 6, y - 6, 0], ['bench', x + 4, y - 14, 1], ['bin', x - 1, y - 6], ['bin', x + 4, y - 10], ['lamp', x - 1, y - 2], ['lamp', x + 2, y - 2], ['lamp', x - 8, y - 6], ['lamp', x + 4, y - 7], ['lamp', x + 4, y - 17], ['lamp', x + 11, y - 6]]);
  for (const [i, j] of [[x - 11, y - 9], [x - 11, y - 13], [x - 5, y - 4], [x - 7, y - 3], [x + 6, y - 3], [x + 5, y - 19], [x + 15, y - 9], [x + 15, y - 13], [x + 13, y - 3]] as At[]) { z.prop('spruce', i + 0.4, j + 0.4); z.prop('spruce', i + 1.2, j + 0.9); }
  woods(z, [3, 3, z.w - 6, y - 3], ['spruce', 'spruce', 'spruce', 'larch', 'boulder'], 0.55, [[x - 10, y - 21, 28, 20]], 4); z.scatter(x - 18, y - 4, 13, 4, ['spruce'], 0.35);
  z.staff('keeper', x, y - 6); z.staff('groundskeeper', x + 3, y - 9); z.guests(6, x - 9, y - 7, 22, 7); z.guests(3, x + 3, y - 19, 2, 12);
};

/** A zoo that grew too fast: a wide avenue nobody sweeps, closed shops, one restroom, animals on thin grass and nine people on the payroll. */
const inDebt: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 18, y - 28, 42, 29]);
  pave(z, [x - 1, y - 22, 3, 23], 'asphalt'); pave(z, [x - 17, y - 10, 36, 3], 'asphalt');
  home(z, { at: [x + 3, y - 20, 11, 9], fence: 'steel_mesh', who: [['lion', 1, 3]], shelter: [['rock_den', 5, 0]], trees: ['acacia'], leaf: 0.6, pond: [0.3, 0.5] });
  z.terrain(x - 14, y - 20, 12, 9, 'savanna'); z.scatter(x - 14, y - 20, 12, 3, ['acacia', 'elephant_grass'], 0.16); z.paint(x - 14, y - 20, 12, 9, (i, j) => (patch(i, j, 3, 4) > 0.6 ? 'mud' : null)); z.terrain(x - 9, y - 15, 2, 2, 'fresh'); z.building('great_barn', x - 13, y - 20); z.fence(x - 14, y - 20, 12, 9, 'heavy_timber'); z.animals('elephant', x - 7, y - 15, 0, 2);
  z.fence(x - 15, y - 7, 9, 6, 'chain_link'); z.scatter(x - 15, y - 7, 9, 2, ['thorn_scrub'], 0.3); z.animals('zebra', x - 11, y - 4, 1, 3);
  z.terrain(x + 10, y - 7, 9, 6, 'sand'); z.fence(x + 10, y - 7, 9, 6, 'chain_link'); z.animals('camel', x + 14, y - 4, 1, 2);
  z.building('restroom', x + 2, y - 3, 1); z.building('snack_kiosk', x - 2, y - 4, 3); shut(z, 'cafeteria', x - 5, y - 7, 2); shut(z, 'carousel', x + 6, y - 7, 2); shut(z, 'gift_shop', x + 3, y - 7, 2); shut(z, 'balloon_cart', x + 2, y - 12, 1); shut(z, 'ice_cream_cart', x - 2, y - 11, 3);
  z.prop('water_tank', x + 4.5, y - 3.5, 0); z.prop('salt_pump', x - 3.5, y - 1.5, 0); z.sim.apply({ type: 'bulldoze', tiles: [x - 1, x, x + 1].map(i => (y - 21) * z.w + i) }); for (const i of [x - 1, x, x + 1]) z.prop('field_gate', i + 0.5, y - 20.5, 0); z.prop('hay_bale', x + 5.4, y - 1.6); z.prop('hay_bale', x - 1.6, y - 18.6); z.prop('salt_heap', x + 7.5, y - 2.5); z.prop('cracked_pool', x - 5.5, y - 2.5);
  along(z, [['bench', x - 1, y - 6, 3], ['bin', x + 1, y - 12], ['lamp', x - 1, y - 2], ['lamp', x + 1, y - 6], ['lamp', x - 6, y - 8], ['lamp', x + 9, y - 8], ['lamp', x + 1, y - 16]]);
  // A payroll for four times the zoo, and a ticket price to match.
  for (let i = 0; i < 4; i++) z.staff('keeper', x, y - 3 - i); for (let i = 0; i < 3; i++) z.staff('groundskeeper', x, y - 7 - i); z.staff('vet', x + 1, y - 10); z.staff('educator', x + 1, y - 11); z.sim.state.admission = 3;
  z.wear(x - 18, y - 30, 40, 30, 86, 110); z.wear(x + 3, y - 20, 11, 9, 95, 0); z.wear(x - 14, y - 20, 12, 9, 95, 0);
  z.scatter(x - 6, y - 10 + 3, 16, 1, ['bluestem', 'bluestem', 'berry_bush'], 0.6); z.scatter(x - 2, y - 21, 1, 11, ['bluestem'], 0.7); z.scatter(x + 2, y - 21, 1, 10, ['bluestem'], 0.6); z.scatter(x + 3, y - 4, 7, 4, ['bluestem', 'berry_bush'], 0.25); z.scatter(x - 6, y - 4, 4, 4, ['bluestem'], 0.4);
  woods(z, [3, 3, z.w - 6, y - 3], ['oak', 'maple', 'birch', 'berry_bush'], 0.3, [[x - 16, y - 22, 38, 21]], 4);
  z.guests(6, x - 12, y - 10, 26, 3); z.guests(3, x - 1, y - 9, 3, 8);
};

/** Ocean Park: a pier of a place, boardwalks over sand, sea lions and turtles behind glass, a show stadium, and the real sea beside it. */
const oceanPark: Lay = z => {
  const { x, y } = z.entrance, shore = x + 17;
  level(z, [x - 15, y - 24, 32, 25]);
  flat(z, [shore - 3, 0, z.w - shore + 3, y + 1]); z.paint(2, 2, z.w - 4, y - 1, (i, j) => (i + 2 * patch(i, j, 4, 2) > shore && even(z, i, j) ? 'salt' : i > x - 11 ? 'sand' : patch(i, j, 5, 6) > 0.5 ? 'sand' : null));
  pave(z, [x - 4, y - 6, 9, 5], 'boardwalk', [x - 1, y - 5, 3, 3]); pave(z, [x - 1, y - 1, 3, 2], 'boardwalk'); pave(z, [x - 13, y - 7, 27, 2], 'boardwalk'); pave(z, [x + 3, y - 24, 2, 17], 'boardwalk'); pave(z, [x + 5, y - 15, 10, 2], 'boardwalk');
  z.building('sculpture', x, y - 4); beds(z, x - 1, y - 5, x + 1, y - 5, ['flower_bed_yellow', 'flower_bed_red', 'flower_bed_yellow']); beds(z, x - 1, y - 3, x + 1, y - 3, ['flower_bed_yellow', 'flower_bed_red', 'flower_bed_yellow']);
  tank(z, { at: [x - 9, y - 16, 12, 9], who: [['sea_lion', 2, 5]], filter: [x - 11, y - 13, 3] });
  tank(z, { at: [x + 5, y - 13, 9, 6], who: [['sea_turtle', 2, 3]], filter: [x + 14, y - 11, 0] });
  pave(z, [x - 9, y - 17, 12, 1], 'boardwalk'); z.building('show_stadium', x - 7, y - 20, 0);
  z.building('snack_kiosk', x + 5, y - 4, 1); z.building('soda_fountain', x + 5, y - 3, 1); z.building('restroom', x - 10, y - 5, 2); z.building('info_booth', x - 5, y - 4, 3);
  for (let j = y - 22; j < y - 1; j += 3) z.prop('dike_post', shore - 1.6, j + 0.5);
  along(z, [['bench', x - 4, y - 2, 3], ['bench', x + 4, y - 2, 1], ['bench', x - 6, y - 6, 0], ['bench', x + 8, y - 6, 0], ['bench', x + 7, y - 15, 0], ['bin', x - 4, y - 6], ['bin', x + 4, y - 9], ['bin', x + 11, y - 15], ['lamp', x - 2, y - 6], ['lamp', x + 4, y - 6], ['lamp', x + 4, y - 14], ['lamp', x - 11, y - 6], ['lamp', x + 12, y - 6], ['flag_pole', x + 13, y - 7], ['flag_pole', x + 14, y - 15]]);
  for (const [i, j] of [[x - 6, y - 3], [x + 7, y - 3], [x + 9, y - 2], [x + 12, y - 4], [x + 6, y - 17], [x + 9, y - 18], [x + 13, y - 17], [x - 12, y - 9], [x - 12, y - 16], [x - 14, y - 4], [x - 2, y - 21], [x + 1, y - 21], [x + 15, y - 6]] as At[]) z.prop('date_palm', i + 0.5, j + 0.5);
  z.scatter(4, 4, shore - 8, y - 6, ['date_palm', 'date_palm', 'boulder', 'berry_bush'], 0.1, (i, j) => !within([x - 11, y - 20, 28, 19], i, j));
  z.staff('aquarist', x, y - 6); z.staff('educator', x + 3, y - 8); z.staff('groundskeeper', x - 4, y - 6); z.guests(8, x - 12, y - 7, 25, 7); z.guests(3, x - 9, y - 17, 12, 1); z.guests(3, x + 3, y - 16, 10, 9);
};

/** A garden of a zoo in cherry blossom: tigers with a cub, red pandas in the trees, and a rock face for snow leopards. */
const rareBabies: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 15, y - 24, 36, 25]);
  pave(z, [x - 4, y - 6, 9, 5], 'terrazzo', [x - 1, y - 5, 3, 3]); pave(z, [x - 1, y - 1, 3, 2], 'terrazzo'); pave(z, [x - 13, y - 7, 20, 2], 'terrazzo'); pave(z, [x + 3, y - 24, 2, 17], 'terrazzo'); pave(z, [x + 5, y - 14, 16, 2], 'terrazzo');
  z.prop('topiary', x + 0.5, y - 3.5); for (const [i, j] of [[x - 1, y - 5], [x, y - 5], [x + 1, y - 5], [x - 1, y - 4], [x + 1, y - 4], [x - 1, y - 3], [x, y - 3], [x + 1, y - 3]] as At[]) z.prop((i + j) % 2 ? 'flower_bed_purple' : 'flower_bed', i + 0.5, j + 0.5);
  home(z, { at: [x - 8, y - 17, 11, 10], fence: 'moat', sides: { n: 'steel_mesh', w: 'steel_mesh' }, who: [['tiger', 1, 1, 1]], pond: [0.42, 0.66], pondShape: 1.6, hill: [8.5, 1.5, 2.8, 2], shelter: [['rock_den', 3, 0]], toys: [['scent_post', 7, 5]], trees: ['kapok', 'tree_fern', 'bamboo'], low: ['philodendron'], rocks: ['basalt_columns'] });
  home(z, { at: [x + 5, y - 12, 7, 5], fence: 'glass_wall', sides: { n: 'hedge', e: 'hedge' }, who: [['red_panda', 1, 1, 1]], hill: [5.5, 0.5, 2.2, 2], shelter: [['nest_platform', 2, 0], ['nest_platform', 4, 2]], toys: [['climbing_frame', 0, 2]], trees: ['bamboo', 'maple'], low: ['berry_bush'], rocks: ['hollow_log', 'boulder'] });
  home(z, { at: [x + 6, y - 23, 9, 8], fence: 'steel_mesh', who: [['snow_leopard', 1, 1]], hill: [5.5, 2, 4.5, 5], shelter: [['rock_den', 0, 0]], toys: [['scent_post', 2, 5]], low: ['dwarf_willow', 'juniper'], trees: ['larch'], rocks: ['basalt_columns', 'boulder'] });
  z.building('snack_kiosk', x + 5, y - 5, 1); z.building('soda_fountain', x + 5, y - 4, 1); z.building('restroom', x - 12, y - 5, 2); z.building('lion_statue', x - 3, y - 1); z.building('lion_statue', x + 3, y - 1);
  along(z, [['bench', x - 4, y - 3, 3], ['bench', x + 4, y - 3, 1], ['bench', x - 7, y - 6, 0], ['bench', x + 4, y - 16, 1], ['bench', x + 10, y - 13, 0], ['bin', x - 4, y - 6], ['bin', x + 4, y - 9], ['bin', x + 14, y - 13], ['lamp', x - 4, y - 5], ['lamp', x + 4, y - 7], ['lamp', x + 4, y - 14], ['lamp', x - 10, y - 6], ['lamp', x + 17, y - 13]]);
  for (const [i, j] of [[x - 6, y - 4], [x - 9, y - 3], [x - 5, y - 2], [x + 7, y - 4], [x + 9, y - 6], [x + 10, y - 3], [x + 13, y - 5], [x + 13, y - 11], [x + 16, y - 9], [x - 10, y - 9], [x - 11, y - 13], [x - 10, y - 17], [x + 16, y - 17], [x + 17, y - 21]] as At[]) z.prop('orchard_tree', i + 0.5, j + 0.5);
  beds(z, x + 7, y - 15, x + 15, y - 15, ['flower_bed_purple', 'flower_bed'], 2); beds(z, x + 13, y - 12, x + 19, y - 12, ['flower_bed_red', 'flower_bed_yellow'], 2);
  woods(z, [3, 3, z.w - 6, y - 3], ['oak', 'orchard_tree', 'maple', 'birch', 'berry_bush'], 0.3, [[x - 12, y - 24, 33, 23]], 4);
  z.staff('keeper', x, y - 6); z.staff('keeper', x + 4, y - 12); z.staff('vet', x + 3, y - 8); z.staff('groundskeeper', x - 4, y - 6); z.guests(6, x - 12, y - 7, 18, 6); z.guests(4, x + 3, y - 18, 12, 11);
};

/** Cold steppe under yellow birches, with a woolly mammoth on it: one, and he would like company. The bones of the others are coming out of the ground by the path. */
const iceAge: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 16, y - 24, 38, 25]);
  z.paint(2, 2, z.w - 4, y - 1, (i, j) => (patch(i, j, 4, 3) > 0.7 ? 'snow' : patch(i, j, 6, 8) > 0.62 ? 'taiga' : 'prairie'));
  pave(z, [x - 1, y - 7, 4, 8], 'gravel'); pave(z, [x - 12, y - 8, 28, 2], 'gravel'); pave(z, [x + 6, y - 24, 2, 16], 'gravel');
  home(z, { at: [x - 10, y - 20, 16, 12], fence: 'heavy_timber', who: [['mammoth', 1, 0]], pond: [0.6, 0.66], hill: [2.5, 2, 3.5, 2], low: ['juniper', 'berry_bush'], trees: ['spruce', 'spruce', 'larch'], rocks: ['boulder'], stone: 1.4 });
  // The dig.
  for (const [i, j] of [[x + 10, y - 12], [x + 13, y - 11], [x + 11, y - 15]] as At[]) z.prop('dig_scaffold', i + 0.5, j + 0.5, 0); for (const [i, j] of [[x + 12, y - 13], [x + 9, y - 14], [x + 14, y - 14]] as At[]) z.prop('tar_seep', i + 0.5, j + 0.5);
  z.terrain(x + 9, y - 16, 7, 6, 'mud'); for (let j = y - 17; j < y - 9; j += 2) for (const i of [x + 8, x + 16]) z.prop('survey_stake', i + 0.6, j + 0.5); z.prop('hay_bale', x + 9.4, y - 10.6); z.prop('hay_bale', x + 15.4, y - 11.5);
  z.building('paleo_lab', x + 9, y - 6, 2); z.prop('fossil', x - 2.5, y - 2.5, 0); z.prop('fossil', x + 4.5, y - 2.5, 0);
  z.building('snack_kiosk', x + 3, y - 5, 1); z.building('soda_fountain', x - 2, y - 5, 3); z.building('restroom', x - 7, y - 6, 2);
  along(z, [['bench', x - 5, y - 7, 0], ['bench', x + 5, y - 7, 0], ['bench', x + 7, y - 12, 1], ['bench', x + 7, y - 18, 1], ['bin', x - 1, y - 7], ['bin', x + 7, y - 9], ['lamp', x - 1, y - 2], ['lamp', x + 2, y - 2], ['lamp', x - 9, y - 7], ['lamp', x + 7, y - 15]]);
  for (const [i, j] of [[x - 5, y - 4], [x - 8, y - 3], [x - 11, y - 5], [x + 6, y - 4], [x + 14, y - 3], [x + 17, y - 8], [x + 17, y - 13], [x + 9, y - 19], [x + 13, y - 19], [x - 12, y - 11], [x - 12, y - 15]] as At[]) { z.prop('birch', i + 0.3, j + 0.4); z.prop('spruce', i + 1.1, j + 0.8); }
  z.scatter(x - 14, y - 6, 34, 5, ['boulder', 'juniper', 'bluestem'], 0.12); woods(z, [3, 3, z.w - 6, y - 3], ['spruce', 'birch', 'spruce', 'boulder', 'juniper'], 0.36, [[x - 13, y - 23, 34, 22]], 4);
  z.sim.state.fossils.mammoth = 55; z.staff('keeper', x, y - 7); z.staff('groundskeeper', x + 6, y - 9); z.guests(7, x - 10, y - 8, 24, 8); z.guests(3, x + 6, y - 18, 2, 10);
};

/** A block in the middle of town: brick houses on two sides, plane trees in the pavement, small exhibits packed round a carousel, and a crowd. */
const downtown: Lay = z => {
  const { x, y } = z.entrance, W = z.w;
  z.clear(0, 0, W, z.h); z.mold(0, 0, W + 1, z.h + 1, () => 2); z.paint(0, 0, W, y + 2, () => 'lawn');
  // The houses stand next door: in the picture and not for sale.
  z.next(0, 0, W, 5); z.next(x + 15, 0, W - x - 15, z.h); for (let i = 1; i < x + 16; i++) z.prop('town_house', i + 0.5, 3.5, 0); for (let j = 5; j < y - 1; j++) z.prop('town_house', x + 16.5, j + 0.5, 1);
  pave(z, [x - 7, y - 9, 15, 2], 'concrete'); pave(z, [x - 7, y - 7, 2, 7], 'concrete'); pave(z, [x - 2, y - 7, 5, 7], 'concrete'); pave(z, [x + 5, y - 7, 3, 7], 'concrete'); pave(z, [x - 7, y - 4, 15, 4], 'concrete', [x + 3, y - 5, 2, 2]); pave(z, [x - 1, y, 3, 1], 'concrete'); pave(z, [x - 16, y - 9, 30, 2], 'concrete'); pave(z, [x + 7, y - 27, 2, 18], 'concrete'); pave(z, [x - 5, y - 19, 12, 2], 'concrete'); pave(z, [x - 7, y - 19, 2, 10], 'concrete');
  z.building('carousel', x - 5, y - 7, 1); z.building('fountain', x + 3, y - 5);
  home(z, { at: [x - 5, y - 17, 12, 8], fence: 'glass_wall', who: [['gorilla', 1, 3, 1]], hill: [9.5, 1.5, 3, 2], shelter: [['heated_house', 1, 0]], toys: [['climbing_frame', 6, 4]], trees: ['kapok', 'tree_fern', 'banana'], low: ['philodendron'], rocks: ['basalt_columns', 'hollow_log'] });
  home(z, { at: [x - 15, y - 16, 7, 7], fence: 'split_rail', who: [['flamingo', 5, 7]], pond: [0.5, 0.55], shelter: [['lean_to', 0, 0], ['lean_to', 2, 0]], toys: [['float_toy', 3, 3]], low: ['reeds', 'papyrus'], trees: ['willow'] });
  home(z, { at: [x + 9, y - 17, 5, 6], fence: 'glass_wall', who: [['meerkat', 3, 5, 3]], hill: [3.5, 1.5, 2, 1], shelter: [['heated_house', 0, 0]], toys: [['hide_box', 2, 4]], trees: ['saguaro'], low: ['agave'], rocks: ['termite_mound', 'sandstone_slab'] });
  z.building('snack_kiosk', x + 8, y - 6, 1); z.building('soda_fountain', x + 8, y - 5, 1); z.building('popcorn_cart', x + 8, y - 3, 1); z.building('restroom', x - 8, y - 4, 3); z.building('restroom', x + 9, y - 10, 0); z.building('gift_shop', x - 13, y - 7, 2);
  z.prop('street_tree', x + 3.5, y - 5.5, 0); z.prop('street_tree', x + 4.5, y - 6.5, 0); beds(z, x + 3, y - 7, x + 3, y - 7); beds(z, x + 4, y - 6, x + 4, y - 6);
  for (const [i, j] of [[x - 6, y - 2], [x - 2, y - 2], [x + 2, y - 2], [x + 6, y - 2], [x + 6, y - 7], [x - 1, y - 8]] as At[]) { z.sim.apply({ type: 'bulldoze', tiles: [j * W + i], what: 'paths' }); z.prop('street_tree', i + 0.5, j + 0.5, 0); }
  along(z, [['bench', x - 4, y - 2, 0], ['bench', x + 4, y - 2, 0], ['bench', x + 1, y - 6, 3], ['bench', x - 7, y - 13, 3], ['bench', x + 8, y - 13, 1], ['bench', x, y - 19, 0], ['bench', x - 11, y - 8, 0], ['bin', x - 3, y - 2], ['bin', x + 5, y - 2], ['bin', x + 7, y - 8], ['bin', x - 7, y - 16], ['bin', x + 8, y - 20], ['lamp', x - 7, y - 1], ['lamp', x + 7, y - 1], ['lamp', x - 7, y - 9], ['lamp', x + 7, y - 9], ['lamp', x - 5, y - 19], ['lamp', x + 7, y - 19], ['lamp', x - 14, y - 8], ['flag_pole', x - 1, y - 1], ['flag_pole', x + 1, y - 1]]);
  for (let i = 5; i < x + 13; i += 3) z.prop('street_tree', i + 0.5, 5.5, 0); for (let j = 8; j < y - 3; j += 3) z.prop('street_tree', x + 14.5, j + 0.5, 0);
  z.scatter(4, 8, x - 20, y - 12, ['oak', 'maple', 'berry_bush'], 0.12); beds(z, x - 15, y - 1, x - 9, y - 1, FLOWERS, 1); beds(z, x + 10, y - 1, x + 13, y - 1, FLOWERS, 1);
  z.staff('keeper', x, y - 6); z.staff('keeper', x + 2, y - 6); z.staff('groundskeeper', x - 1, y - 4); z.staff('groundskeeper', x + 4, y - 7); z.guests(20, x - 8, y - 10, 17, 10); z.guests(10, x - 16, y - 20, 32, 12);
};

/** Jungle, big fences and a Triceratops with her calf. The largest pen in the park is finished, and there is nobody in it yet. */
const dinosaurPark: Lay = z => {
  const { x, y } = z.entrance, rex: Box = [x + 6, y - 24, 14, 10];
  level(z, [x - 18, y - 28, 42, 29]);
  z.paint(2, 2, z.w - 4, y - 1, (i, j) => (patch(i, j, 5, 4) > 0.6 ? 'jungle' : null));
  pave(z, [x - 4, y - 6, 9, 5], 'cobblestone', [x, y - 4, 1, 1]); pave(z, [x - 1, y - 1, 3, 2], 'cobblestone'); pave(z, [x - 14, y - 8, 30, 2], 'cobblestone'); pave(z, [x + 4, y - 28, 2, 20], 'cobblestone'); pave(z, [x + 6, y - 14, 15, 2], 'cobblestone');
  home(z, { at: [x - 10, y - 20, 14, 12], fence: 'rampart', who: [['triceratops', 0, 1, 1]], pond: [0.4, 0.6], hill: [11.5, 2, 3.4, 2], shelter: [['great_barn', 1, 0]], trees: ['tree_fern', 'monkey_puzzle', 'cycad'], low: ['cycad', 'horsetail'], rocks: ['sandstone_slab'] });
  home(z, { at: [x + 6, y - 12, 7, 4], fence: 'glass_wall', who: [['velociraptor', 1, 2]], hill: [5.5, 0.5, 2, 1], shelter: [['heated_house', 0, 0]], low: ['cycad'], trees: ['tree_fern'], rocks: ['sandstone_slab'] });
  // The pen that is waiting.
  z.clear(...rex); z.paint(...rex, (i, j) => (patch(i, j, 3, 6) > 0.62 ? 'redearth' : 'jungle')); fenced(z, rex, 'rampart'); z.scatter(rex[0], rex[1], rex[2], 3, ['monkey_puzzle', 'tree_fern', 'cycad'], 0.3);
  z.prop('fossil', x + 0.5, y - 3.5, 0); z.prop('fossil', x + 14.5, y - 11.5, 0);
  z.building('paleo_lab', x + 8, y - 6, 2); z.building('snack_kiosk', x + 5, y - 5, 1); z.building('soda_fountain', x + 5, y - 4, 1); z.building('restroom', x - 9, y - 6, 2); z.building('first_aid', x - 5, y - 4, 3);
  for (const [i, j] of [[x + 15, y - 9], [x + 17, y - 11]] as At[]) z.prop('dig_scaffold', i + 0.5, j + 0.5, 0);
  along(z, [['bench', x - 4, y - 3, 3], ['bench', x + 4, y - 2, 1], ['bench', x - 6, y - 7, 0], ['bench', x + 5, y - 17, 1], ['bench', x + 11, y - 13, 0], ['bin', x - 4, y - 6], ['bin', x + 5, y - 11], ['bin', x + 15, y - 13], ['lamp', x - 2, y - 6], ['lamp', x + 3, y - 6], ['lamp', x + 5, y - 9], ['lamp', x + 5, y - 15], ['lamp', x - 9, y - 7], ['lamp', x + 13, y - 7]]);
  for (const [i, j] of [[x - 6, y - 3], [x - 8, y - 2], [x + 7, y - 2], [x + 12, y - 3], [x + 15, y - 5], [x - 12, y - 10], [x - 12, y - 15], [x + 17, y - 9], [x - 13, y - 4]] as At[]) z.prop('kapok', i + 0.5, j + 0.5);
  z.scatter(x - 14, y - 6, 34, 5, ['tree_fern', 'philodendron', 'cycad', 'banana'], 0.3); woods(z, [3, 3, z.w - 6, y - 3], ['kapok', 'tree_fern', 'banana', 'cycad', 'philodendron', 'monkey_puzzle'], 0.5, [[x - 11, y - 26, 32, 25]], 4);
  z.staff('keeper', x, y - 6); z.staff('keeper', x + 4, y - 10); z.staff('groundskeeper', x - 4, y - 6); z.guests(8, x - 12, y - 8, 26, 7); z.guests(4, x + 4, y - 20, 14, 12);
};

/** Rock, tall grass and two of the most beautiful animals there are. Everything that comes here will be a cat. */
const bigCats: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 15, y - 24, 36, 25]);
  z.paint(2, 2, z.w - 4, y - 1, (i, j) => (patch(i, j, 5, 4) > 0.66 ? 'savanna' : null));
  pave(z, [x - 4, y - 5, 9, 4], 'concrete'); pave(z, [x - 1, y - 1, 3, 2], 'concrete'); pave(z, [x - 12, y - 7, 18, 2], 'concrete'); pave(z, [x + 4, y - 24, 2, 17], 'concrete'); pave(z, [x + 6, y - 6, 12, 2], 'concrete');
  home(z, { at: [x - 8, y - 18, 12, 11], fence: 'moat', sides: { n: 'steel_mesh', w: 'steel_mesh' }, who: [['tiger', 1, 1]], pond: [0.4, 0.62], pondShape: 1.7, hill: [9, 2, 3.4, 3], shelter: [['rock_den', 2, 0]], toys: [['scent_post', 8, 6]], trees: ['kapok', 'tree_fern', 'bamboo'], low: ['philodendron'], rocks: ['basalt_columns'] });
  home(z, { at: [x + 6, y - 14, 9, 8], fence: 'steel_mesh', who: [['leopard', 1, 1]], hill: [6.5, 1.5, 3, 2], shelter: [['rock_den', 1, 0]], toys: [['scent_post', 5, 4]], trees: ['acacia'], low: ['elephant_grass'], rocks: ['sandstone_slab', 'boulder'] });
  z.building('lion_statue', x - 3, y - 1); z.building('lion_statue', x + 3, y - 1);  z.building('snack_kiosk', x + 5, y - 4, 1); z.building('soda_fountain', x + 5, y - 3, 1); z.building('restroom', x - 9, y - 5, 2);
  along(z, [['bench', x - 4, y - 3, 3], ['bench', x - 6, y - 6, 0], ['bench', x + 5, y - 11, 1], ['bench', x + 5, y - 18, 1], ['bin', x - 4, y - 5], ['bin', x + 5, y - 9], ['bin', x + 4, y - 2], ['lamp', x - 4, y - 2], ['lamp', x + 4, y - 5], ['lamp', x + 5, y - 7], ['lamp', x + 5, y - 15], ['lamp', x - 10, y - 6], ['flag_pole', x - 1, y - 1], ['flag_pole', x + 1, y - 1]]);
  for (const [i, j] of [[x - 6, y - 3], [x + 8, y - 4], [x + 11, y - 3], [x + 16, y - 7], [x + 16, y - 12], [x - 10, y - 10], [x - 10, y - 15], [x + 8, y - 17], [x + 13, y - 18]] as At[]) z.prop('oak', i + 0.5, j + 0.5);
  z.scatter(x + 7, y - 5, 12, 4, ['boulder', 'berry_bush', 'flower_bed_red'], 0.16); woods(z, [3, 3, z.w - 6, y - 3], ['oak', 'maple', 'birch', 'boulder', 'berry_bush'], 0.34, [[x - 11, y - 22, 30, 21]], 4);
  z.staff('keeper', x, y - 6); z.staff('groundskeeper', x - 4, y - 5); z.guests(7, x - 11, y - 7, 18, 6); z.guests(3, x + 4, y - 20, 2, 13);
};

/** Under the tall trees: a family of gorillas behind glass, lemurs on their platforms, wet leaves, and a boardwalk through all of it. */
const rainforest: Lay = z => {
  const { x, y } = z.entrance;
  level(z, [x - 15, y - 24, 36, 25]);
  z.paint(2, 2, z.w - 4, y, (i, j) => (within([x - 5, y - 6, 11, 7], i, j) ? null : patch(i, j, 5, 4) > 0.3 ? 'jungle' : null)); z.line([[2, y - 21], [x - 12, y - 19], [x - 11, y - 11], [x - 14, y - 4], [2, y - 3]], 2.2, 'fresh');
  pave(z, [x - 4, y - 5, 9, 4], 'boardwalk'); pave(z, [x - 1, y - 1, 3, 2], 'boardwalk'); pave(z, [x - 9, y - 7, 24, 2], 'boardwalk'); pave(z, [x + 4, y - 24, 2, 17], 'boardwalk');
  home(z, { at: [x - 8, y - 18, 12, 11], fence: 'glass_wall', sides: { n: 'steel_mesh', w: 'steel_mesh' }, who: [['gorilla', 1, 3, 2]], hill: [9, 2, 3.4, 3], shelter: [['heated_house', 1, 0]], toys: [['climbing_frame', 5, 6], ['tire_swing', 9, 6]], trees: ['kapok', 'tree_fern', 'banana'], low: ['philodendron'], rocks: ['basalt_columns', 'hollow_log'], leaf: 0.95 });
  home(z, { at: [x + 6, y - 13, 7, 6], fence: 'glass_wall', who: [['lemur', 2, 4, 2]], hill: [5.5, 1, 2.4, 1], shelter: [['nest_platform', 1, 0], ['nest_platform', 3, 1]], toys: [['climbing_frame', 2, 3]], trees: ['tree_fern', 'banana'], low: ['philodendron'], rocks: ['hollow_log'] });
  z.building('snack_kiosk', x + 5, y - 4, 1); z.building('soda_fountain', x + 5, y - 3, 1); z.building('restroom', x + 9, y - 5, 2); z.building('info_booth', x - 5, y - 3, 3);
  along(z, [['bench', x - 4, y - 3, 3], ['bench', x - 6, y - 6, 0], ['bench', x + 7, y - 6, 0], ['bench', x + 5, y - 11, 1], ['bench', x + 5, y - 19, 1], ['bin', x - 4, y - 5], ['bin', x + 5, y - 9], ['bin', x + 12, y - 6], ['lamp', x - 4, y - 2], ['lamp', x + 4, y - 2], ['lamp', x + 5, y - 7], ['lamp', x + 5, y - 15]]);
  for (const [i, j] of [[x - 6, y - 3], [x - 8, y - 5], [x + 7, y - 3], [x + 13, y - 3], [x + 14, y - 9], [x + 14, y - 13], [x - 10, y - 9], [x - 10, y - 16], [x + 7, y - 16], [x + 11, y - 17]] as At[]) z.prop('kapok', i + 0.5, j + 0.5);
  z.scatter(x - 9, y - 5, 4, 4, ['philodendron', 'tree_fern', 'banana'], 0.7); z.scatter(x + 6, y - 4, 12, 3, ['philodendron', 'tree_fern', 'banana'], 0.55); z.scatter(x + 13, y - 14, 5, 7, ['philodendron', 'tree_fern', 'banana'], 0.6); z.scatter(x + 6, y - 18, 12, 4, ['philodendron', 'tree_fern'], 0.4);
  woods(z, [3, 3, z.w - 6, y - 3], ['kapok', 'tree_fern', 'banana', 'philodendron', 'bamboo'], 0.7, [[x - 9, y - 22, 28, 21]], 4);
  z.staff('keeper', x, y - 6); z.staff('groundskeeper', x - 4, y - 5); z.guests(7, x - 8, y - 7, 22, 6); z.guests(3, x + 4, y - 20, 2, 13);
};

/** One long tank of sharks and turtles as big as the sea can spare, on a white beach, and the plans for a bigger one. */
const sharkCove: Lay = z => {
  const { x, y } = z.entrance, shore = x + 18;
  level(z, [x - 15, y - 24, 33, 25]); flat(z, [shore - 3, 0, z.w - shore + 3, y + 1]);
  z.paint(2, 2, z.w - 4, y - 1, (i, j) => (i + 2 * patch(i, j, 4, 2) > shore && even(z, i, j) ? 'salt' : 'sand'));
  round(x + 0.5, y - 4.5, 3.6, (i, j) => z.path(i, j, i, j, 'terrazzo')); pave(z, [x - 1, y - 1, 3, 2], 'terrazzo'); pave(z, [x - 12, y - 8, 26, 2], 'terrazzo'); pave(z, [x + 6, y - 24, 2, 16], 'terrazzo');
  tank(z, { at: [x - 10, y - 18, 16, 10], who: [['reef_shark', 2, 4], ['sea_turtle', 1, 2], ['manta_ray', 1, 1]], filter: [x - 12, y - 14, 3], plants: ['staghorn_coral', 'sea_fan', 'brain_coral'] });
  home(z, { at: [x + 8, y - 15, 8, 7], fence: 'glass_wall', who: [['penguin', 5, 6, 3]], pond: [0.4, 0.6], hill: [6.5, 1.5, 2.2, 1], shelter: [['rock_den', 2, 0]], low: ['reeds'], trees: [], rocks: ['boulder', 'basalt_columns'] });
  z.building('snack_kiosk', x + 5, y - 6, 2); z.building('soda_fountain', x + 6, y - 6, 2); z.building('restroom', x - 7, y - 6, 2); z.building('info_booth', x - 4, y - 6, 2);
  for (let j = y - 21; j < y - 1; j += 3) z.prop('dike_post', shore - 1.4, j + 0.5);
  along(z, [['bench', x - 8, y - 7, 0], ['bench', x + 3, y - 7, 0], ['bench', x + 9, y - 7, 0], ['bench', x + 7, y - 13, 1], ['bench', x + 7, y - 19, 1], ['bin', x - 2, y - 7], ['bin', x + 7, y - 10], ['bin', x + 12, y - 7], ['lamp', x - 11, y - 7], ['lamp', x - 5, y - 7], ['lamp', x + 7, y - 7], ['lamp', x + 7, y - 16], ['flag_pole', x - 1, y - 1], ['flag_pole', x + 1, y - 1]]);
  for (const [i, j] of [[x - 5, y - 3], [x - 8, y - 3], [x + 5, y - 3], [x + 8, y - 4], [x + 11, y - 3], [x + 14, y - 4], [x + 9, y - 18], [x + 13, y - 17], [x - 12, y - 10], [x - 12, y - 4], [x - 13, y - 17], [x - 3, y - 20], [x + 2, y - 20]] as At[]) z.prop('date_palm', i + 0.5, j + 0.5);
  z.scatter(4, 9, shore - 8, y - 11, ['date_palm', 'date_palm', 'boulder'], 0.08, (i, j) => !within([x - 13, y - 20, 30, 19], i, j));
  z.staff('aquarist', x, y - 7); z.staff('keeper', x + 6, y - 10); z.staff('groundskeeper', x - 3, y - 7); z.guests(8, x - 11, y - 8, 24, 7); z.guests(3, x + 6, y - 20, 2, 13);
};

const WORN = { act: 'sit' as const, composure: 40, happiness: 30, stimulation: 12, health: 72, habit: 0, bold: 0.2 };
export const GROUNDS = {
  first_yard: firstZoo, the_pit: (z: SetupKit) => { bearRescue(z); for (const a of z.sim.state.animals) Object.assign(a, WORN); }, no_fences: safari, long_winter: snowZoo, red_ink: inDebt, low_tide: oceanPark, pedigree: rareBabies,
  tar_and_ice: iceAge, short_visit: downtown, deep_time: dinosaurPark, big_cats: bigCats, rainforest, shark_cove: sharkCove, sandbox: openGround,
} satisfies Record<string, Lay>;
