// One exhibit, built by rule: the same animals, purse and staff every time, with only the paths, the setback, the habitat and the plants to choose.
// This is how the promise of the game is measured. CURVES=1 npm test -- rules prints a table of it.
import type { BarrierId, BuildingId, Exhibit, PropId, Rot, Sim, SpeciesId, TerrainId } from '../src/core/types.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { BARRIERS, BUILDING_IDS, BUILDINGS, PROP_IDS, PROPS, SANDBOX, SPECIES, TERRAIN } from '../src/content/index.ts';
import { footprint, hEdge, vEdge } from '../src/core/grid.ts';
import { fairPrice } from '../src/sim/economy.ts';
import { createSim } from '../src/sim/sim.ts';
import { idealLeaf, leafOf, likedToys, shelterUnits } from '../src/sim/suitability.ts';
import { holding } from './bots.ts';
import { box, ok } from './core-util.ts';

export interface Plan { species: SpeciesId; n: number; sides: 1 | 2 | 3 | 4; cover?: number; lawn?: boolean; setback?: number; front?: BarrierId; blind?: boolean; seed?: number; months?: number; money?: number }
export interface Year { happiness: number; composure: number; mood: number; rating: number; visitors: number; look: number; cash: number }
const KNOWN = ['grasslands', 'forest_floor', 'big_cats', 'cold_country', 'shelter_design', 'primates', 'natural_barriers', 'blinds', 'heavy_engineering', 'giants'];

function furnish(s: Sim, p: Plan): Exhibit {
  const W = s.state.world, sp = SPECIES[p.species], g = p.setback ?? 0, wet = (t: number) => !!Object.values(TERRAIN)[W.terrain[t]].water;
  const need = sp.space + sp.spaceEach * (p.n - 1), h = Math.max(5, Math.min(9, Math.round(Math.sqrt(need * 0.8)))), w = Math.max(5, Math.ceil(need / h)), { x: ex, y: ey } = s.state.entrance, x = ex - (w >> 1), y = ey - 12 - h, around = box(s, x - 5, y - 5, w + 10, h + 10), tiles = box(s, x, y, w, h);
  s.apply({ type: 'bulldoze', tiles: around, what: 'props' }); s.apply({ type: 'sculpt', tiles: around, op: 'level', level: 1 });
  // Walks: the south side first, which is the one toward the gate, then east, north and west.
  const X0 = p.sides > 3 ? x - 1 - g : x, X1 = p.sides > 1 ? x + w + g : x + w - 1, Y0 = p.sides > 2 ? y - 1 - g : y, Y1 = y + h + g, walk = new Set([...box(s, X0, Y1, X1 - X0 + 1, 1), ...box(s, ex, Y1, 1, ey - Y1)]);
  if (p.sides > 1) for (const t of box(s, X1, Y0, 1, Y1 - Y0)) walk.add(t);
  if (p.sides > 2) for (const t of box(s, X0, Y0, X1 - X0, 1)) walk.add(t);
  if (p.sides > 3) for (const t of box(s, X0, Y0, 1, Y1 - Y0)) walk.add(t);
  ok(s, { type: 'path', tiles: [...walk].filter(t => !W.path[t]), path: 'gravel' });
  // Ground as the species likes it, water in the middle.
  const middle = (t: number) => Math.hypot(t % W.w + 0.5 - x - w / 2, Math.floor(t / W.w) + 0.5 - y - h / 2), mix = (Object.entries(sp.terrain) as [TerrainId, number][]).sort((a, b) => (TERRAIN[b[0]].water ? 1 : 0) - (TERRAIN[a[0]].water ? 1 : 0) || a[1] - b[1]);
  let pool = [...tiles].sort((a, b) => middle(a) - middle(b) || a - b);
  if (p.lawn) s.apply({ type: 'terrain', tiles: pool.slice(0, 2), terrain: sp.salinity === 'salt' ? 'salt' : 'fresh' });
  else for (const [k, [t, share]] of mix.entries()) { const take = k === mix.length - 1 ? pool : pool.slice(0, Math.max(TERRAIN[t].water ? 1 : 0, Math.round(share * tiles.length))); pool = pool.slice(take.length); if (take.length) s.apply({ type: 'terrain', tiles: take, terrain: t }); }
  const strong = holding(s, [p.species]).filter(b => BARRIERS[b].view >= 0.5).sort((a, b) => BARRIERS[a].cost - BARRIERS[b].cost)[0], south = Array.from({ length: w }, (_, i) => hEdge(W, x + i, y + h)), east = Array.from({ length: h }, (_, j) => vEdge(W, x + w, y + j)), north = south.map(e => e - h * W.w), west = Array.from({ length: h }, (_, j) => vEdge(W, x, y + j));
  for (const [k, edges] of [south, east, north, west].entries()) ok(s, { type: 'barrier', edges, barrier: k < p.sides ? p.front ?? strong : strong });
  const e = s.d.byId.exhibit(s.d.exhibitAt[tiles[0]])!;
  // Shelter, toys, rocks and plants go in from the corner farthest from anybody watching.
  const away = (t: number) => { const i = t % W.w - x, j = Math.floor(t / W.w) - y; return Math.min(h - 1 - j, p.sides > 1 ? w - 1 - i : 99, p.sides > 2 ? j : 99, p.sides > 3 ? i : 99); }, back = [...tiles].sort((a, b) => away(b) - away(a) || a - b);
  const put = (def: BuildingId) => { const [fw, fd] = footprint(BUILDINGS[def], 0); for (const t of back) { const foot = box(s, t % W.w, Math.floor(t / W.w), fw, fd); if (foot.every(q => s.d.exhibitAt[q] === e.id && !s.d.buildingAt[q] && !wet(q)) && s.apply({ type: 'building', def, x: t % W.w, y: Math.floor(t / W.w), rot: 0 }).ok) return; } };
  const roof = BUILDING_IDS.filter(b => BUILDINGS[b].shelter && sp.shelter.includes(BUILDINGS[b].shelter!) && s.unlocked(BUILDINGS[b])).sort((a, b) => BUILDINGS[a].cost - BUILDINGS[b].cost)[0];
  for (let room = 0; roof && room < p.n * shelterUnits(sp); room += BUILDINGS[roof].capacity!) put(roof);
  for (const toy of likedToys(p.species).filter(b => s.unlocked(BUILDINGS[b])).sort((a, b) => BUILDINGS[a].cost - BUILDINGS[b].cost).slice(0, 2)) put(toy);
  const grows = PROP_IDS.map(q => PROPS[q]).filter(q => q.kind !== 'garden' && q.biomes.includes(sp.biome) && q.needs !== 'water' && q.needs !== 'tank' && s.unlocked(q)), green = grows.filter(q => q.kind !== 'rock').sort((a, b) => leafOf(b) / b.cost - leafOf(a) / a.cost).slice(0, 2), stone = grows.filter(q => q.kind === 'rock').sort((a, b) => a.cost - b.cost)[0];
  const land = back.filter(t => !wet(t) && !s.d.buildingAt[t]), items: { def: PropId; x: number; y: number }[] = [], at = (t: number, k: number) => ({ x: t % W.w + (k & 1 ? 0.75 : 0.25), y: Math.floor(t / W.w) + (k & 2 ? 0.75 : 0.25) });
  if (stone && !p.lawn) for (let i = 0; i < Math.ceil(sp.rocks * tiles.length / 10 / stone.size); i++) items.push({ def: stone.id, ...at(land[(i * 5) % land.length], 3) });
  let left = p.lawn ? 0 : (p.cover ?? idealLeaf(sp)) * tiles.length;
  for (let i = 0; left > 0.05 && i < land.length * 3; i++) { const def = green[i % green.length], lap = Math.floor(i / (2 * land.length)); items.push({ def: def.id, ...at(land[(i >> 1) % land.length], lap ? 2 : i % 2) }); left -= leafOf(def); }
  if (items.length) ok(s, { type: 'prop', items });
  if (p.blind) for (const bx of [x + 1, x + 3]) ok(s, { type: 'building', def: 'viewing_blind', x: bx, y: Y1 - 1, rot: 0 });
  if (sp.cost * p.n > s.state.money) s.state.money += sp.cost * p.n;
  for (let i = 0; i < p.n; i++) ok(s, { type: 'buyAnimal', species: p.species, sex: i % 4 ? 'f' : 'm', x: x + 1.5 + (i % Math.max(1, w - 2)), y: y + h / 2 + (i % 2) * 0.5 });
  return e;
}
/** `cover` is greenery per tile, what the species likes when left out. `lawn` puts them on plain grass with nothing on it but a roof and a trough. */
/** Build it, open the gate, and see how the year went. The first two months are for settling in and do not count toward the averages. */
export function yearWith(p: Plan): Year {
  const money = p.money ?? 30000, s = createSim({ scenario: { ...SANDBOX, setup: undefined, research: KNOWN }, zooName: 'One', money, seed: 100 + (p.seed ?? 1) * 37 }), { x, y } = s.state.entrance;
  const place = (def: BuildingId, bx: number, by: number, rot: Rot) => ok(s, { type: 'building', def, x: bx, y: by, rot });
  s.apply({ type: 'bulldoze', tiles: box(s, x - 6, y - 12, 13, 12), what: 'props' }); ok(s, { type: 'path', tiles: box(s, x, y - 11, 1, 11), path: 'gravel' });
  place('snack_kiosk', x + 1, y - 5, 1); place('restroom', x + 1, y - 8, 1); place('soda_fountain', x - 1, y - 5, 3); for (const k of [3, 7, 10]) { place('bench', x, y - k, 0); place('bin', x, y - k + 1, 0); }
  ok(s, { type: 'hire', role: 'keeper', x, y: y - 3 });
  s.state.post!.next = 1e9;   // no letters, whose luck would drown the difference, and nobody falls ill either
  const e = furnish(s, p), sum = { happiness: 0, composure: 0, look: 0 }; let n = 0, k = 0;
  for (let m = 0; m < (p.months ?? 12); m++) {
    ok(s, { type: 'setAdmission', price: Math.round(fairPrice(s) * 20) / 20 });
    for (let t = 0; t < TICKS_PER_MONTH; t++) { s.step(); for (const a of s.state.animals) a.sick = null; if (m < 2 || t % 20) continue; k++; sum.look += e.look ?? 0; for (const a of s.state.animals) { sum.happiness += a.happiness; sum.composure += a.composure; n++; } }
  }
  const h = s.state.history.slice(2), mean = (f: (m: typeof h[number]) => number) => h.reduce((q, m) => q + f(m), 0) / h.length;
  return { happiness: sum.happiness / n, composure: sum.composure / n, look: sum.look / k, mood: mean(m => m.guestHappiness), rating: mean(m => m.rating), visitors: mean(m => m.guests), cash: s.state.money - money };
}
/** The same over several seeds, because any one year has its luck. */
export function years(p: Plan, seeds = 2): Year {
  const all = Array.from({ length: seeds }, (_, i) => yearWith({ ...p, seed: i + 1 })), out = { ...all[0] };
  for (const key of Object.keys(out) as (keyof Year)[]) out[key] = all.reduce((q, v) => q + v[key], 0) / seeds;
  return out;
}
