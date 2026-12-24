// The tools every opening is laid out with: a finished exhibit in one call, plazas, flower beds, woods.
// The camera stands south-west and looks north-east, so what is tall goes to the north and east of what should be seen,
// and stands and houses show their fronts when they face south (0) or west (1).
import type { BarrierId, BuildingId, PathId, PropDef, PropId, Rot, SetupKit, SpeciesId, TerrainId } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { PROP_IDS } from './ids.ts';
import { PROPS } from './props.ts';
import { SPECIES } from './species.ts';
import { TERRAIN } from './terrain.ts';
import { BUILDINGS } from './buildings.ts';

export type Lay = (z: SetupKit) => void;
export type At = [number, number];
export type Box = [x: number, y: number, w: number, h: number];
export const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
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
/** Soft patches: 0..1, about `size` tiles across. */
export function patch(x: number, y: number, size: number, seed: number): number {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), fx = smooth(0, 1, u - i), fy = smooth(0, 1, v - j), at = (a: number, b: number) => hash2(i + a, j + b, seed);
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}
/** Make a piece of ground level, if it is not. */
export function flat(z: SetupKit, [x, y, w, h]: Box, to = 2): void { const H = z.sim.state.world.heights; for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) if (H[j * (z.w + 1) + i] !== to) { z.mold(x, y, w, h, () => to); return; } }
/** Is this tile level? Water lies on no other. */
export const even = (z: SetupKit, i: number, j: number) => { const H = z.sim.state.world.heights, W = z.w + 1, l = H[j * W + i]; return H[j * W + i + 1] === l && H[(j + 1) * W + i] === l && H[(j + 1) * W + i + 1] === l; };
export const within = (b: Box, x: number, y: number, pad = 0) => x >= b[0] - pad && y >= b[1] - pad && x < b[0] + b[2] + pad && y < b[1] + b[3] + pad;

/* ------------------------------------------------------------------ paths and what stands along them */
export const pave = (z: SetupKit, [x, y, w, h]: Box, p: PathId, hole?: Box) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!hole || !within(hole, i, j)) z.path(i, j, i, j, p); };
export const FLOWERS: PropId[] = ['flower_bed_red', 'flower_bed_yellow', 'flower_bed_purple', 'flower_bed'];
/** Flower beds one to a tile along a line, the colours by turns. */
export const beds = (z: SetupKit, x0: number, y0: number, x1: number, y1: number, kinds: PropId[] = FLOWERS, every = 1) => { const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k += every) z.prop(kinds[(k / every) % kinds.length], x0 + dx * k + 0.5, y0 + dy * k + 0.5); };
/** Benches, bins, lamps: things that stand on a path. */
export const along = (z: SetupKit, list: [BuildingId, number, number, Rot?][]) => { for (const [b, x, y, r] of list) z.building(b, x, y, r ?? 0); };
/** Trees over a piece of ground, thick or thin, leaving the listed boxes open. Trees never stand on paths, water or buildings. */
export function woods(z: SetupKit, [x, y, w, h]: Box, trees: PropId[], thick: number, clear: Box[] = [], grove = 5): void {
  const seed = z.sim.state.seed; z.scatter(x, y, w, h, trees, thick, (i, j) => !clear.some(b => within(b, i, j)) && patch(i, j, grove, seed + 5) > 0.36);
}

/* ------------------------------------------------------------------ an exhibit with everything in it */
export interface Home {
  at: Box; fence: BarrierId; sides?: Partial<Record<'n' | 'e' | 's' | 'w', BarrierId>>;
  who: [species: SpeciesId, males: number, females: number, young?: number][];
  pond?: At; pondShape?: number; water?: number;                       // where the water lies, 0..1 across and down. Shape: how much longer than deep. water: at least this many tiles
  shelter?: [BuildingId, number, number, Rot?][]; toys?: [BuildingId, number, number][];   // tiles from the corner
  hill?: [x: number, y: number, r: number, level: number]; stand?: At;   // stand: where the animals are when the game opens, 0..1 across and down
  trees?: PropId[]; low?: PropId[]; rocks?: PropId[]; leaf?: number; stone?: number;       // leaf, stone: more or less than the animals ask for, times
  open?: boolean;                                                      // no fence: somebody else closes it
}
/** Ground, water, plants, rocks, shelter, toys, fence and animals, in the amounts the first species asks for, and laid so that they can be seen. */
export function home(z: SetupKit, o: Home): void {
  const [x, y, w, h] = o.at, sp = SPECIES[o.who[0][0]], n = w * h, seed = z.sim.state.seed + x * 7 + y * 13, W = z.w, tile = (i: number, j: number) => j * W + i;
  const spots: At[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) spots.push([i, j]);
  z.clear(x, y, w, h); flat(z, o.at);
  // Ground: the kind it wants most of everywhere, the rest in patches, mud along the water.
  const mix = (Object.entries(sp.terrain) as [TerrainId, number][]).sort((a, b) => b[1] - a[1]), wet = mix.find(([t]) => TERRAIN[t].water && !(sp.water === 'aquatic')), dry = mix.filter(m => m !== wet), [px, py] = o.pond ?? [0.34, 0.62], cx = x + w * px, cy = y + h * py, long = o.pondShape ?? 1.35;
  const from = (i: number, j: number) => { const dx = (i + 0.5 - cx) / long, dy = j + 0.5 - cy; return Math.hypot(dx, dy) * (1 + 0.22 * Math.sin(Math.atan2(dy, dx) * 3 + seed) + 0.12 * Math.sin(Math.atan2(dy, dx) * 5 + seed * 2)); };
  z.terrain(x, y, w, h, dry[0][0]);
  const plots = new Set<number>(); for (const [b, i, j, r] of [...(o.shelter ?? []), ...(o.toys ?? [])] as [BuildingId, number, number, Rot?][]) { const d = BUILDINGS[b], [fw, fd] = r && r % 2 ? [d.d, d.w] : [d.w, d.d]; for (let q = 0; q < fd; q++) for (let p = 0; p < fw; p++) plots.add(tile(x + i + p, y + j + q)); }
  let left = spots; const lay = (t: TerrainId, share: number, rank: (p: At) => number) => { const take = [...left].sort((a, b) => rank(a) - rank(b)).slice(0, Math.round(share * n)), set = new Set(take.map(p => tile(...p))); left = left.filter(p => !set.has(tile(...p))); if (take.length) z.paint(x, y, w, h, (i, j) => (set.has(tile(i, j)) ? t : null)); return set; };
  if (o.hill) z.hill(x + o.hill[0], y + o.hill[1], o.hill[2], o.hill[3]);
  const pond = wet ? lay(wet[0], Math.max(wet[1], (o.water ?? 4) / n), p => from(...p) + (plots.has(tile(...p)) ? 99 : 0)) : new Set<number>();
  for (const [k, [t, share]] of dry.slice(1).entries()) lay(t, share, t === 'mud' || (t === 'sand' && wet) ? p => from(...p) + patch(p[0], p[1], 2, seed + k) * 1.5 : p => patch(p[0], p[1], 3.2, seed + 31 * (k + 1)));
  // What animals and people build with.
    for (const [b, i, j, r] of o.shelter ?? []) z.building(b, x + i, y + j, r);
  for (const [b, i, j] of o.toys ?? []) if (BUILDINGS[b].id !== 'float_toy') z.building(b, x + i, y + j); else { const wetter = [...pond].sort((a, c) => a - c); if (wetter.length) { const t = wetter[wetter.length >> 1]; z.building(b, t % W, Math.floor(t / W)); } }
  // Trees go to the back, which is north and east, low plants and rocks in clumps, and the middle stays open.
  const suits = PROP_IDS.map(id => PROPS[id]).filter(p => p.kind !== 'garden' && !p.relic && !p.research && (p.needs === 'any' || (p.needs ?? 'land') === 'land') && p.biomes.includes(sp.biome)), pick = (ids: PropId[] | undefined, f: (p: PropDef) => boolean) => (ids ? ids.map(id => PROPS[id]) : suits.filter(f));
  const trees = pick(o.trees, p => p.kind === 'tree'), low = pick(o.low, p => p.kind === 'shrub' || p.kind === 'grass'), rocks = pick(o.rocks, p => p.kind === 'rock');
  const free = spots.filter(([i, j]) => !plots.has(tile(i, j)) && !pond.has(tile(i, j))), back = ([i, j]: At) => Math.min(j - y, x + w - 1 - i) + 0.35 * Math.max(0, 2 - Math.min(i - x, y + h - 1 - j)), used = new Set<number>(), green = new Set<number>();
  const items: [PropId, number, number][] = [], put = (d: PropDef, [i, j]: At, k: number) => { items.push([d.id, i + (d.size === 2 ? 0.5 : 0.25 + 0.5 * hash2(i, j + k, seed + 3)), j + (d.size === 2 ? 0.5 : 0.25 + 0.5 * hash2(i + k, j, seed + 4))]); };
  let leaf = sp.foliage * 0.5 * n * (o.leaf ?? 1.08); const share = trees.length && low.length ? 0.6 : trees.length ? 1 : 0;
  if (trees.length) { let part = leaf * share; const rows = [...free].sort((a, b) => back(a) + 2.4 * hash2(a[0], a[1], seed) - back(b) - 2.4 * hash2(b[0], b[1], seed)); for (let k = 0; part > 0.08 && k < rows.length; k++) { const d = trees[Math.floor(hash2(k, 1, seed) * trees.length)]; if (rows.slice(0, k).some(p => used.has(tile(...p)) && d.size === 2 && Math.abs(p[0] - rows[k][0]) + Math.abs(p[1] - rows[k][1]) < 2)) continue; put(d, rows[k], k); used.add(tile(...rows[k])); part -= d.cover * d.size; leaf -= d.cover * d.size; } }
  if (low.length) { const rows = free.filter(p => !used.has(tile(...p))).sort((a, b) => patch(a[0], a[1], 2.2, seed + 9) + 0.03 * back(a) - patch(b[0], b[1], 2.2, seed + 9) - 0.03 * back(b)); for (let k = 0; leaf > 0.08 && k < rows.length * 2; k++) { const d = low[Math.floor(hash2(k, 2, seed) * low.length)]; put(d, rows[k >> 1], k & 1); green.add(tile(...rows[k >> 1])); leaf -= d.cover * d.size; } }
  if (rocks.length && sp.rocks) { let need = sp.rocks * n / 10 * (o.stone ?? 1); const rows = free.filter(p => !used.has(tile(...p))).sort((a, b) => 0.5 * from(...a) + patch(a[0], a[1], 2.4, seed + 17) * 5 - 0.5 * from(...b) - patch(b[0], b[1], 2.4, seed + 17) * 5); for (let k = 0; need > 0.3 && k < rows.length; k++) { const d = rocks[Math.floor(hash2(k, 3, seed) * rocks.length)]; if (d.size === 2 && (used.has(tile(...rows[k])) || green.has(tile(...rows[k])))) continue; put(d, rows[k], k); used.add(tile(...rows[k])); need -= d.size; } }
  for (const [p, i, j] of items) z.prop(p, i, j);
  if (!o.open) fenced(z, o.at, o.fence, o.sides);
  for (const [s, m, f, young] of o.who) z.animals(s, x + w * (o.stand?.[0] ?? 0.52), y + h * (o.stand?.[1] ?? 0.5), m, f, young);
  // The first animal of the show opens it: standing to the front, and with a roar.
  const all = z.sim.state.animals, star = all.find(a => a.species === o.who[0][0] && a.x >= x && a.x < x + w && a.y >= y && a.y < y + h); if (star && !all.some(a => a.act === 'roar')) { star.act = 'roar'; star.actUntil = z.sim.state.tick + 70; star.heading = 1.05; }
}
/** A rectangle of fence, with another kind on some of its sides. */
export function fenced(z: SetupKit, [x, y, w, h]: Box, b: BarrierId, sides: Home['sides'] = {}): void {
  z.fence(x, y, w, 0, sides.n ?? b); z.fence(x, y + h, w, 0, sides.s ?? b); z.fence(x, y, 0, h, sides.w ?? b); z.fence(x + w, y, 0, h, sides.e ?? b);
}
/** A glass tank with sand, reef, plants and rocks, and the filter that keeps it clean. */
export function tank(z: SetupKit, o: { at: Box; who: Home['who']; filter: [number, number, Rot?]; plants?: PropId[]; toys?: Home['toys'] }): void {
  const [x, y, w, h] = o.at, sp = SPECIES[o.who[0][0]], seed = z.sim.state.seed + x + y * 3, n = w * h; z.clear(x, y, w, h); flat(z, o.at);
  const reef = (sp.terrain.reef ?? 0), rank = [...Array(n).keys()].map((k): At => [x + k % w, y + Math.floor(k / w)]).sort((a, b) => patch(a[0], a[1], 2.6, seed) - patch(b[0], b[1], 2.6, seed)), rough = new Set(rank.slice(0, Math.round(reef * n)).map(([i, j]) => j * z.w + i));
  z.paint(x, y, w, h, (i, j) => (rough.has(j * z.w + i) ? 'reef' : 'sand')); z.fence(x, y, w, h, 'tank_glass');
  z.building('filtration_plant', o.filter[0], o.filter[1], o.filter[2] ?? 0);
  for (const [b, i, j] of o.toys ?? []) z.building(b, x + i, y + j);
  const stone: PropId = PROPS.boulder.biomes.includes(sp.biome) ? 'boulder' : 'basalt_columns', full = new Set((o.toys ?? []).map(([, i, j]) => (y + j) * z.w + x + i)); for (let q = 0, need = sp.rocks * n / 10; need > 0.3 && q < n; q++) { const [i, j] = rank[(q * 7 + 2) % n]; if (full.has(j * z.w + i)) continue; full.add(j * z.w + i); z.prop(stone, i + 0.5, j + 0.5); need -= PROPS[stone].size; }
  const plants = (o.plants ?? ['seagrass']).map(p => PROPS[p]), room = rank.filter(([i, j]) => !full.has(j * z.w + i)); let leaf = sp.foliage * 0.5 * n * 1.1, k = 0; for (; leaf > 0.05 && k < n * 3; k++) { const [i, j] = room[(k * 3) % room.length], d = plants[k % plants.length]; z.prop(d.id, i + 0.2 + 0.6 * hash2(i, k, seed), j + 0.2 + 0.6 * hash2(j, k, seed)); leaf -= d.cover * d.size; }
  for (const [s, m, f, young] of o.who) z.animals(s, x + w / 2, y + h / 2, m, f, young);
}
