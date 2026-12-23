// How each posting's land looks before anybody builds on it. A line on top says what the place is; what follows puts it there.
// Everything near the gate is laid out for the first look: the camera stands south-west, so east and north of the walk is what it sees.
import type { PropId, SetupKit, TerrainId } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';

type Lay = (z: SetupKit) => void;
type At = [number, number];
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Distance from a point to a line through several, and how far along it the nearest place is. */
export function off(line: At[], x: number, y: number): { d: number; along: number } {
  let d = Infinity, along = 0, run = 0;
  for (let k = 1; k < line.length; k++) {
    const [ax, ay] = line[k - 1], dx = line[k][0] - ax, dy = line[k][1] - ay, len = Math.hypot(dx, dy), t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (len * len))), far = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (far < d) { d = far; along = run + t * len; }
    run += len;
  }
  return { d, along };
}
const avenue = (z: SetupKit, len: number, p: 'gravel' | 'asphalt' | 'brick' = 'gravel', width = 2) => { const { x, y } = z.entrance; z.path(x, y - len, x, y, p, width); };
/** An old walk with weeds where the paving has gone. */
function cracked(z: SetupKit, x0: number, y0: number, x1: number, y1: number, sound: number): void {
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) { const x = x0 + dx * k, y = y0 + dy * k; if (hash2(x, y, 5) < sound) z.path(x, y, x, y, 'asphalt'); else z.scatter(x, y, 1, 1, ['bluestem'], 2); }
}
const orchard = (z: SetupKit, x: number, y: number, across: number, down: number, gone: number) => { for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) if (hash2(x + i, y + j, 9) >= gone) z.prop('orchard_tree', x + i * 3 + 0.5, y + j * 3 + 0.5); };

/** A hayfield with last year's bales still in rows, a farm lane, a stone fence, an orchard in blossom and a pond. */
const firstYard: Lay = z => {
  const { x, y } = z.entrance, lane = y - 10;
  z.clear(3, 11, 38, y - 11);
  z.paint(5, 12, 34, lane - 13, (_, j) => (j % 3 === 0 ? 'savanna' : 'prairie'));
  z.blob(x + 14, lane - 4, 3.6, 'fresh');
  z.line([[2, lane + 0.5], [x + 0.5, lane + 0.5], [x + 0.5, 13]], 1, 'mud');
  avenue(z, 9);
  for (let j = 12; j < lane - 1; j += 3) for (let i = 6; i < 38; i += 3) if (Math.abs(i - x) > 1 && hash2(i, j, 21) < 0.8) z.scatter(i, j, 1, 1, ['hay_bale'], 1);
  z.prop('field_gate', x - 0.5, lane + 0.5, 0); z.row('fallen_wall', 6, lane - 1, x - 2, lane - 1, 0.7); z.row('fallen_wall', x + 3, lane, x + 10, lane, 0.85);
  orchard(z, x + 5, lane + 2, 4, 3, 0.1);
  z.scatter(5, lane + 2, x - 8, 2, ['spruce'], 0.95);
  z.scatter(x + 9, lane - 9, 11, 10, ['reeds'], 0.16); z.prop('willow', x + 10.5, lane - 6.5);
};

/** A municipal zoo of 1928: two cages end to end inside a loop of cracked asphalt, bears in one and nobody in the other. */
const thePit: Lay = z => {
  const { x, y } = z.entrance, cy = y - 16, px = x + 6, pw = 11, east = px + pw;
  z.clear(6, cy - 9, 36, 25);
  avenue(z, 12);
  z.terrain(x - 2, cy - 2, 5, 5, 'scree'); z.fence(x - 2, cy - 2, 5, 5, 'steel_mesh');
  z.path(x - 3, cy - 3, x + 3, cy - 3, 'asphalt'); z.path(x - 3, cy + 3, x + 3, cy + 3, 'asphalt'); z.path(x - 3, cy - 3, x - 3, cy + 3, 'asphalt'); z.path(x + 3, cy - 3, x + 3, cy + 3, 'asphalt');
  z.terrain(px, cy - 2, pw, 5, 'scree'); z.terrain(px + 3, cy, 3, 1, 'mud'); z.fence(px, cy - 2, pw, 5, 'steel_mesh'); z.wear(px, cy - 2, pw, 5, 55, 0);
  cracked(z, x + 4, cy + 3, east, cy + 3, 0.86); cracked(z, x + 4, cy - 3, east, cy - 3, 0.72); cracked(z, east, cy - 2, east, cy + 2, 0.7);
  z.scatter(px, cy - 2, pw, 5, ['bluestem', 'thorn_scrub'], 0.3);
  for (const [i, j, r] of [[x - 4, cy + 4, 3], [x + 5, cy + 4, 2.6], [x - 4, cy - 3, 2.6]]) z.blob(i, j, r, 'prairie');
  z.animals('brown_bear', x, cy, 1, 1);
  z.staff('keeper', x, y - 6); z.building('snack_kiosk', x + 2, y - 5, 1);
  for (const i of [x + 7, x + 11, x + 15]) z.prop('street_tree', i + 0.5, cy + 5.5, 0);
  for (const i of [x - 5, x + 5, x + 9, x + 13, x + 17]) z.prop('street_tree', i + 0.5, cy - 4.5, 0);
  for (const j of [y - 9, y - 5]) z.prop('street_tree', x - 1.5, j + 0.5, 0);
  for (const [i, j] of [[x - 3, cy + 3], [x + 3, cy + 3], [x + 3, cy - 3], [px + 5, cy + 3]] as At[]) z.building('lamp', i, j, 0);
  z.scatter(3, 3, 12, 30, ['oak', 'maple', 'birch'], 0.12); z.scatter(x + 5, y - 8, 14, 7, ['maple', 'oak'], 0.07); z.scatter(6, 3, 34, 8, ['oak', 'birch'], 0.12);
};

/** A hill farm let go: a bowl of granite ledges that faces the gate, a brook across the front of it, and stone walls half down. */
const noFences: Lay = z => {
  const { x, y } = z.entrance, bowl: At = [x + 10, y - 12], bridge = y - 5;
  /** How far up the bowl a place lies: nothing on the floor and on the side toward the gate, then ledge by ledge. */
  const climb = (i: number, j: number) => { const dx = i - bowl[0], dy = j - bowl[1], d = Math.hypot(dx, dy) || 1, back = ((dx - dy) * 0.707) / d; return (d - 4.6) * smooth(-0.62, -0.1, back); };
  z.clear(3, 10, 46, 34);
  z.paint(2, 2, 48, y - 3, (i, j) => { const t = climb(i + 0.5, j + 0.5); return t < 0.1 && Math.hypot(i + 0.5 - bowl[0], j + 0.5 - bowl[1]) < 5 ? 'lawn' : (t > 0.1 && t < 1.5) || (t > 3 && t < 4.4) || (t > 6 && t < 7.2) ? 'scree' : 'prairie'; });
  z.line([[2, bridge - 9], [10, bridge - 5], [16, bridge], [x + 11, bridge], [x + 16, bridge - 1], [50, bridge + 1]], 2, 'fresh');
  z.mold(2, 2, 48, y - 5, (i, j, now) => { const t = climb(i, j); return Math.max(t > -1 && t < 12 ? 2 : now, 2 + 2 * smooth(0, 1.5, t) + 2 * smooth(3, 4.4, t) + smooth(6, 7.2, t)); });
  z.hill(11, 15, 9, 3);
  z.path(x, y - 13, x, bridge - 2, 'gravel', 2); z.path(x, bridge - 1, x, bridge, 'boardwalk', 2); z.path(x, bridge + 1, x, y, 'gravel', 2);
  z.row('fallen_wall', x + 5, y - 2, x + 20, y - 2, 0.85); z.prop('field_gate', x + 4.5, y - 1.5, 0);
  z.row('fallen_wall', 14, y - 11, x - 4, y - 11, 0.75); z.row('fallen_wall', 12, y - 27, 12, y - 14, 0.75); z.row('fallen_wall', x + 6, y - 28, x + 22, y - 28, 0.8);
  z.scatter(x - 1, y - 32, 25, 29, ['maple', 'birch', 'maple'], 0.2, (i, j) => { const t = climb(i + 0.5, j + 0.5); return (t > 1.6 && t < 2.9) || (t > 4.5 && t < 5.9) || t > 7.4; });
  z.scatter(3, 10, 21, 22, ['maple', 'birch', 'oak'], 0.1); z.scatter(4, bridge - 9, 45, 13, ['reeds', 'boulder'], 0.05);
};

/** A clearing cut out of black spruce and gold larch beside a dark lake, and the railroad halt that somebody forgot. */
const longWinter: Lay = z => {
  const { x, y } = z.entrance, track = y - 5, open = (i: number, j: number) => ((i - x - 4) / 10.5) ** 2 + ((j - y + 9) / 7.5) ** 2;
  z.clear(2, 2, 48, y - 1);
  z.paint(2, 2, 48, y - 3, (i, j) => (open(i, j) > 1 ? 'taiga' : open(i, j) > 0.72 ? 'woodland' : 'prairie'));
  z.blob(x + 11, y - 16, 5.5, 'fresh'); z.blob(x + 17, y - 21, 5, 'fresh'); z.blob(x + 14, y - 19, 3, 'fresh');
  z.hill(12, 17, 9, 3);
  avenue(z, 12);
  z.path(x + 2, track - 1, x + 8, track - 1, 'boardwalk'); z.building('bench', x + 5, track - 1, 0); z.building('lamp', x + 8, track - 1, 0);
  const cars = [x + 11, x + 14];
  for (let i = x + 3; i < 50; i++) if (!cars.includes(i) && !cars.includes(i - 1)) z.prop('rail_track', i + 0.5, track + 0.5, 0);
  for (const i of cars) { z.prop('boxcar', i + 0.5, track + 0.5, 2); z.prop('boxcar', i + 1.5, track + 0.5, 0); }
  z.prop('water_tank', x + 9.5, track - 1.5, 0);
  for (const [i, j] of [[x + 4, y - 15], [x + 9, y - 10], [x + 17, y - 13], [x + 5, y - 21]] as At[]) z.prop('dead_snag', i + 0.5, j + 0.5);
  z.scatter(2, 2, 48, y - 3, ['spruce', 'larch', 'spruce', 'larch', 'birch'], 0.42, (i, j) => open(i, j) > 1.05); z.scatter(x - 6, y - 19, 24, 16, ['hollow_log', 'boulder', 'juniper'], 0.03);
};

/** A zoo bought on credit: a promenade for crowds that never came, a shuttered carousel, weeds, trash, and the next yard still in stakes. */
const redInk: Lay = z => {
  const { x, y } = z.entrance, shut = (def: 'carousel' | 'gift_shop' | 'ice_cream_cart' | 'balloon_cart', i: number, j: number, rot: 0 | 1 | 2 | 3) => { z.building(def, i, j, rot); const b = z.sim.state.buildings.at(-1)!; z.sim.apply({ type: 'setOpen', building: b.id, open: false }); b.condition = 40; };
  // The harbor is on the east side.
  z.mold(z.w - 9, 0, 9, z.h, () => 2); z.paint(z.w - 9, 0, 9, z.h, (i, j) => (i >= z.w - 2 ? 'salt' : i + hash2(j >> 1, 7, 3) * 3 > z.w - 6 ? 'sand' : null));
  z.clear(4, y - 24, 44, 24);
  avenue(z, 18, 'asphalt'); z.path(x - 14, y - 10, x + 17, y - 10, 'asphalt', 3);
  z.terrain(x + 4, y - 19, 11, 8, 'savanna'); z.fence(x + 4, y - 19, 11, 8, 'steel_mesh'); z.scatter(x + 5, y - 18, 9, 3, ['acacia', 'elephant_grass'], 0.3); z.animals('lion', x + 9, y - 13, 1, 2);
  z.terrain(x - 14, y - 19, 11, 8, 'savanna'); z.fence(x - 14, y - 19, 11, 8, 'chain_link'); z.animals('zebra', x - 9, y - 15, 1, 3);
  z.fence(x - 16, y - 8, 7, 6, 'chain_link'); z.animals('ostrich', x - 13, y - 5, 1, 2);
  z.fence(x + 10, y - 8, 8, 6, 'chain_link'); z.animals('camel', x + 14, y - 5, 1, 2);
  z.building('restroom', x + 2, y - 2, 1); z.building('cafeteria', x - 8, y - 8, 2);
  shut('carousel', x + 6, y - 8, 2); shut('gift_shop', x + 3, y - 8, 2); shut('ice_cream_cart', x - 3, y - 8, 2); shut('balloon_cart', x + 3, y - 12, 0);
  // A payroll for four times the zoo, and a gate price to match.
  for (let i = 0; i < 4; i++) z.staff('keeper', x, y - 3 - i); for (let i = 0; i < 3; i++) z.staff('groundskeeper', x, y - 7 - i); z.staff('vet', x + 1, y - 10); z.staff('educator', x + 1, y - 11); z.sim.state.admission = 3;
  // Where the money ran out: a yard pegged and dug and never fenced.
  z.terrain(x - 13, y - 29, 10, 7, 'mud'); for (let k = 0; k <= 9; k += 3) for (const j of [y - 29, y - 23]) z.prop('survey_stake', x - 13 + k + 0.5, j + 0.5);
  z.wear(x - 18, y - 30, 40, 18, 66, 0); z.wear(x - 18, y - 11, 40, 11, 90, 95); z.wear(x + 4, y - 19, 11, 8, 95, 0);
  z.scatter(x - 15, y - 12, 34, 1, ['bluestem', 'thorn_scrub', 'bluestem'], 0.55); z.scatter(x - 9, y - 8, 19, 1, ['bluestem', 'thorn_scrub'], 0.5); z.scatter(x - 1, y - 18, 4, 17, ['bluestem', 'thorn_scrub'], 0.3); z.scatter(x + 4, y - 4, 6, 3, ['bluestem', 'juniper'], 0.35);
};

/** A shut salt works: evaporation pans from sea blue to pink to white, dikes on pilings, and wind pumps with vanes missing. */
const lowTide: Lay = z => {
  const { x, y } = z.entrance, floor: TerrainId[][] = [['salt', 'salt', 'salt'], ['reef', 'salt', 'salt'], ['salt', 'reef', 'salt'], ['reef', 'sand', 'salt'], ['sand', 'salt', 'reef']];
  const col = (k: number) => x + 4 + k * 6, row = (k: number) => y - 32 + k * 6;
  z.clear(3, 4, 43, y - 4);
  z.paint(2, 2, 44, y - 1, (i, j) => (i > x + 1 || Math.sin(i * 0.5 + j * 0.23) + Math.sin(j * 0.41 - i * 0.17) > 0.75 ? 'sand' : i > x - 4 && j > y - 16 ? null : 'prairie'));
  z.terrain(col(0) - 1, row(0) - 1, 19, 31, 'mud');
  floor.forEach((r, j) => r.forEach((t, i) => z.terrain(col(i), row(j), 5, 5, t)));
  avenue(z, 14);
  for (const [i, j] of [[0, 4], [1, 3], [2, 4], [1, 1]] as At[]) z.prop('salt_pump', col(i) + 5.5, row(j) - 0.5, 0);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) { z.scatter(col(i), row(j) - 1, 5, 1, ['dike_post'], 0.4); z.scatter(col(i) - 1, row(j), 1, 5, ['dike_post'], 0.3); }
  for (const [i, j] of [[col(1) + 1, row(3) + 1], [col(1) + 3, row(3) + 2], [col(1) + 1, row(3) + 3], [col(0) + 3, row(4) + 1]] as At[]) z.prop('salt_heap', i + 0.5, j + 0.5);
  z.scatter(4, 6, 18, 36, ['date_palm', 'boulder', 'bluestem', 'juniper'], 0.07);
};

/** An estate gone to the creditors: a brick walk under old oaks, and a walled garden with its hedges grown shaggy. */
const pedigree: Lay = z => {
  const { x, y } = z.entrance, X0 = x + 6, X1 = x + 18, Y0 = y - 14, Y1 = y - 3, mid = y - 9;
  /** A bed edged in box, a clipped bird or cone in the middle of it, and most of the flowers still coming up. */
  const bed = (i: number, j: number, w: number, h: number) => {
    for (let b = 0; b < h * 2; b++) for (let a = 0; a < w * 2; a++) if ((a === 0 || b === 0 || a === w * 2 - 1 || b === h * 2 - 1) && hash2(i * 2 + a, j * 2 + b, 13) < 0.86) z.prop('clipped_hedge', i + a / 2 + 0.25, j + b / 2 + 0.25);
    z.prop('topiary', i + w / 2 + 0.25, j + h / 2 + 0.25); z.scatter(i + 1, j + 1, w - 2, h - 2, ['flower_bed', 'flower_bed', 'berry_bush'], 1.3);
  };
  z.clear(x - 6, y - 34, 28, 33);
  z.hill(12, 14, 8, 3);
  avenue(z, 16, 'brick'); z.path(x + 2, mid, X1 - 1, mid, 'brick', 2); z.path(X0 + 5, Y0 + 1, X0 + 5, Y1 - 1, 'brick', 2);
  for (let j = y - 16; j < y - 2; j += 2) for (const i of [x - 2, x + 3]) if (i < x || j < mid - 1 || j > mid + 2) z.prop(hash2(i, j, 3) < 0.7 ? 'oak' : 'maple', i + 0.5, j + 0.5);
  z.row('garden_wall', X0 + 1, Y0, X1 - 1, Y0); z.row('garden_wall', X0 + 1, Y1, X1 - 1, Y1, 0.85); z.row('garden_wall', X1, Y0 + 1, X1, Y1 - 1, 0.8); z.row('garden_wall', X0, Y0 + 1, X0, mid - 2); z.row('garden_wall', X0, mid + 3, X0, Y1 - 1);
  for (const [i, j] of [[X0, mid - 1], [X0, mid + 2], [X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1], [x - 1, y - 1], [x + 2, y - 1]] as At[]) z.prop('brick_gatepost', i + 0.5, j + 0.5, 0);
  bed(X0 + 1, Y0 + 1, 4, 4); bed(X0 + 1, Y1 - 4, 4, 4); bed(X0 + 7, Y1 - 4, 5, 4);
  z.terrain(X0 + 8, Y0 + 2, 3, 2, 'fresh'); z.scatter(X0 + 8, Y0 + 2, 3, 2, ['water_lily'], 1.2); z.prop('willow', X0 + 11.5, Y0 + 1.5);
  orchard(z, x + 7, y - 30, 5, 4, 0.2); z.scatter(x - 12, y - 14, 9, 11, ['oak', 'maple'], 0.09);
};

/** A dry mesa in terraces of scree, tar seeps bubbling at its foot, and a university dig under striped canvas beside them. */
const tarAndIce: Lay = z => {
  const { x, y } = z.entrance, spine: At[] = [[x + 8, 8], [x + 15, 22], [x + 21, y - 14], [x + 24, y - 4]];
  const deep = (i: number, j: number) => { const { d, along } = off(spine, i, j); return 11.5 - d + 1.1 * Math.sin(along * 0.55) + 0.7 * Math.sin(along * 1.3 + 2); };
  z.clear(4, 4, 50, y - 4);
  z.mold(2, 2, 52, y - 1, (i, j, now) => { const t = deep(i, j); return Math.max(t > -1 ? 2 : now, 2 + 2 * smooth(0, 2.4, t) + 2 * smooth(4.4, 6.6, t) + 2 * smooth(8.4, 10.4, t)); });
  z.paint(2, 2, 52, y - 2, (i, j) => { const t = deep(i + 0.5, j + 0.5); return t < 0 ? null : t < 2.4 || (t > 4.4 && t < 6.6) || (t > 8.4 && t < 10.4) ? 'scree' : t < 4.4 ? 'sand' : 'redearth'; });
  z.blob(x + 7, y - 6, 3, 'mud');
  avenue(z, 14);
  for (const [i, j] of [[x + 5, y - 6], [x + 7, y - 7], [x + 8, y - 5], [x + 6, y - 4], [x + 9, y - 8]] as At[]) z.prop('tar_seep', i + 0.5, j + 0.5);
  for (const [i, j] of [[x + 7, y - 13], [x + 10, y - 14], [x + 8, y - 17]] as At[]) z.prop('dig_scaffold', i + 0.5, j + 0.5, 0);
  for (let j = y - 19; j < y - 9; j += 2) for (let i = x + 4; i < x + 14; i += 2) z.scatter(i, j, 1, 1, ['survey_stake'], hash2(i, j, 4) < 0.8 ? 1 : 0);
  z.scatter(3, 3, 50, y - 4, ['juniper', 'agave', 'juniper', 'sandstone_slab'], 0.05);
};

/** A tight city lot: freight cars on one side, a boulevard on the other, and a parking apron with plane trees in iron grates. */
const sundayCrowds: Lay = z => {
  const { x, y } = z.entrance, rail = x + 14, lot = y - 13;
  z.clear(2, 2, 37, y - 1);
  z.terrain(rail - 1, 0, 40 - rail + 1, y + 2, 'scree'); z.next(rail, 0, 40 - rail, y + 3);
  z.path(x, y - 8, x, y, 'asphalt', 3);
  z.path(x + 2, lot, x + 9, lot, 'asphalt'); for (let j = lot + 1; j < y - 2; j++) for (let i = x + 2; i <= x + 9; i++) if (!((i - x - 2) % 4 === 1 && (j - lot) % 4 === 2)) z.path(i, j, i, j, 'asphalt');
  for (let j = lot + 2; j < y - 2; j += 4) for (const i of [x + 3, x + 7]) z.prop('street_tree', i + 0.5, j + 0.5, 0);
  z.row('garden_wall', rail - 2, 6, rail - 2, y - 2, 0.86);
  // Tracks run off the map at the north end. Cars stand on two of the three.
  const cars: Record<number, number[]> = { [rail]: [9, 12, 20, 23, 26], [rail + 2]: [15, 18, 30] };
  z.clear(rail, 0, 40 - rail, y + 3);
  for (const i of [rail, rail + 2, rail + 4]) for (let j = 0; j <= y; j++) {
    const car = cars[i] ?? [];
    if (car.includes(j)) { z.prop('boxcar', i + 0.5, j + 0.5, 3); continue; }
    if (car.includes(j - 1)) { z.prop('boxcar', i + 0.5, j + 0.5, 1); continue; }
    z.prop('rail_track', i + 0.5, j + 0.5, 1);
  }
  z.prop('water_tank', rail + 1.5, y - 12.5, 0);
  for (let j = 4; j < y - 1; j += 4) z.prop('street_tree', 3.5, j + 0.5, 0);
  for (const i of [6, 10, 14, 26, 30]) z.prop('street_tree', i + 0.5, y - 0.5, 0);
  // A tenement stood here until March.
  z.terrain(x - 10, y - 14, 8, 7, 'scree'); z.terrain(x - 8, y - 12, 4, 3, 'mud'); z.row('garden_wall', x - 10, y - 15, x - 3, y - 15, 0.6); z.row('garden_wall', x - 11, y - 14, x - 11, y - 8, 0.5); z.scatter(x - 10, y - 14, 8, 7, ['bluestem', 'thorn_scrub', 'boulder'], 0.2);
  for (const [i, j] of [[x - 11, y - 6], [x - 6, y - 6], [x - 2, y - 6], [x - 2, y - 15]] as At[]) z.prop('survey_stake', i + 0.5, j + 0.5);
};

/** Two walls of banded badlands with a dry wash between them, hoodoos standing in it, and a committee's stakes up the middle. */
const deepTime: Lay = z => {
  const { x, y } = z.entrance, east: At[] = [[x + 20, 6], [x + 17, 22], [x + 20, 36], [x + 16.5, y - 6]], west: At[] = [[x - 19, 6], [x - 22, 20], [x - 18, 36], [x - 22, y - 10]];
  /** How far in from the foot of the nearer wall. The feet are cut into gullies. */
  const deep = (i: number, j: number) => Math.max(...[east, west].map(l => { const { d, along } = off(l, i, j); return 7.6 - d + 1.1 * Math.sin(along * 0.62) + 0.5 * Math.sin(along * 1.5 + 1); }));
  const BEDS: TerrainId[] = ['sand', 'redearth', 'scree', 'sand', 'redearth', 'mud'];
  z.clear(4, 4, 56, y - 4);
  z.paint(2, 2, 60, y - 1, () => 'prairie');
  z.mold(2, 2, 60, y - 1, (i, j, now) => Math.max(Math.min(now, 3), 2 + Math.min(6, Math.max(0, deep(i, j)))));
  z.paint(2, 2, 60, y - 1, (i, j) => { const t = deep(i + 0.5, j + 0.5); return t < -1.2 ? null : t < 0 ? 'sand' : BEDS[Math.min(5, Math.floor(t / 1.15))]; });
  z.line([[x + 2, 2], [x - 3, 16], [x + 4, 30], [x + 6, y - 18], [x + 9, y - 8], [x + 7, y - 1]], 3, 'sand');
  avenue(z, 20);
  for (const [i, j] of [[x + 8, y - 8], [x + 9, y - 12], [x + 6, y - 15], [x + 7, y - 20], [x - 5, y - 14]] as At[]) z.prop('hoodoo', i + 0.5, j + 0.5);
  for (let j = y - 19; j < y - 2; j += 4) for (const i of [x - 2, x + 3]) z.prop('survey_stake', i + 0.5, j + 0.5);
  z.prop('dig_scaffold', x + 6.5, y - 4.5, 0);
  z.scatter(4, 4, 56, y - 6, ['juniper', 'bluestem', 'dead_snag'], 0.035);
};

/** Free play: rough meadow with a pond, a few old trees and the end of somebody's stone wall. The ground at the gate is left clear. */
const openGround: Lay = z => {
  const { x, y } = z.entrance, climate = z.sim.state.climate, east = x + 14, room = east + 6 < z.w && y > 30;
  const [rough, trees, low]: [TerrainId, PropId[], PropId[]] = climate === 'arid' ? ['sand', ['juniper', 'saguaro'], ['agave', 'boulder']] : climate === 'tropical' ? ['jungle', ['kapok', 'tree_fern', 'banana'], ['philodendron']] : climate === 'coastal' ? ['prairie', ['date_palm', 'oak'], ['boulder', 'juniper']] : climate === 'continental' ? ['prairie', ['birch', 'spruce', 'maple'], ['juniper', 'boulder']] : ['prairie', ['oak', 'maple', 'birch'], ['berry_bush', 'boulder']];
  const far = (i: number, j: number) => Math.abs(i - x) > 11 || j < y - 20;
  z.paint(3, 3, z.w - 6, y - 5, (i, j, level) => (level < 3 && far(i, j) && Math.sin(i * 0.41 + j * 0.19 + z.sim.state.seed) + Math.sin(j * 0.37 - i * 0.23) > 0.55 ? rough : null));
  if (room) { z.clear(east - 4, y - 17, 9, 10); z.blob(east, y - 12, 3.2, 'fresh'); z.scatter(east - 4, y - 16, 9, 9, ['reeds'], 0.22); for (const [i, j] of [[x - 12, y - 8], [x + 11, y - 5], [x - 13, y - 19], [x + 11, y - 20]] as At[]) z.prop(trees[0], i + 0.5, j + 0.5); z.scatter(east + 1, y - 19, 8, 10, trees, 0.12); z.scatter(6, y - 15, x - 18, 1, ['fallen_wall'], 0.8); }
  z.scatter(4, 4, z.w - 8, y - 8, [...trees, ...low], 0.035, far);
  avenue(z, 8);
};

const WORN = { composure: 22, happiness: 30, stimulation: 12, health: 72, habit: 0, bold: 0.2 };
export const GROUNDS = { first_yard: firstYard, the_pit: (z: SetupKit) => { thePit(z); for (const a of z.sim.state.animals) Object.assign(a, WORN); }, no_fences: noFences, long_winter: longWinter, red_ink: redInk, low_tide: lowTide, pedigree, tar_and_ice: tarAndIce, short_visit: sundayCrowds, deep_time: deepTime, sandbox: openGround } satisfies Record<string, Lay>;
