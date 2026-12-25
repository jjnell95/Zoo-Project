// A habitat pattern is drawn in local coordinates. Moving the cursor never rolls a new
// pond or consumes the zoo's random numbers. The same drawing feeds preview and construction.
import type { BarrierId, BuildingId, HabitatCommand, HabitatStyle, Prop, Rot, Sim, SpeciesDef, TerrainId } from '../core/types.ts';
import { ROCK_BASKERS } from '../core/wildlife.ts';
import { BOUGHS, CANOPY_BIRDS } from '../core/canopy.ts';
import { BARRIER_IDS, BARRIERS, BUILDING_IDS, BUILDINGS, PROP_IDS, PROPS, SPECIES, SPECIES_IDS, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';
import { idx, inside, tileEdges } from '../core/grid.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { inRange } from './exhibits.ts';
import { growsOn, tankPlant } from '../core/roots.ts';
import { corners, waterAt, MAX_LEVEL, MAX_STEP } from './world.ts';
import { hash2 } from '../core/rng.ts';
import { idealLeaf, leafOf, likedToys, shelterUnits, suits } from './suitability.ts';
import { isPost, isTreetop, NEAR, REACH } from '../core/treetops.ts';

interface Spot { x: number; y: number }
type Filter = Spot & { def: 'filtration_plant'; rot: Rot };
export interface Habitat {
  width: number; depth: number; fence?: BarrierId;
  ground: (Spot & { soil: TerrainId })[];
  hill: (Spot & { level: number })[];
  filter?: Filter | 'shared' | 'blocked';
  structures: (Spot & { def: BuildingId; rot: Rot })[];
  plants: Omit<Prop, 'id'>[];
}

/** A breeding pair, or the smallest social group the species needs. */
export const starterGroup = (sp: SpeciesDef) => Math.min(sp.groupMax, Math.max(2, sp.groupMin));

/** A box saves money on fencing. Natural and reserve layouts round off the corners
 * and leave the family space for babies. Reserve adds space for a second species. */
export function dimensions(sp: SpeciesDef, style: HabitatStyle, boxWidth?: number) {
  const box = style === 'box', large = style === 'reserve', family = starterGroup(sp);
  const need = Math.ceil((sp.space + (family - 1) * sp.spaceEach) * (box ? 1 : large ? 1.8 : 1.18));
  const width = box && Number.isSafeInteger(boxWidth) ? Math.max(5, Math.min(24, boxWidth!)) : Math.max(box ? 5 : large ? 10 : 7, Math.ceil(Math.sqrt(need * (box ? 1.12 : 1.5))));
  const cut = box ? 0 : Math.max(1, Math.round(width / 5.5));
  const depth = Math.max(box ? 5 : large ? 8 : 6, Math.ceil((need + 2 * cut * (cut + 1)) / width));
  return { width, depth, cut };
}

type Cell = Spot & { i:number; j:number; key:number; soil:TerrainId };

/** Find two clear landing trees in the same row or column. A pond can
 * lie between them, but leave the strip free of trunks, rocks and roofs. */
function flightLane(spots: Cell[], cells: Cell[], width: number, depth: number) {
  const open = new Set(spots.map(t => t.key));
  for (const t of cells) if (TERRAIN[t.soil].water) open.add(t.key);
  let best = -Infinity;
  let lane: { first:Cell; last:Cell; angle:number; middle:Set<number> } | undefined;
  for (const a of spots) for (const b of spots) {
    const across = a.j === b.j;
    if (!across && a.i !== b.i) continue;
    const distance = across ? b.i - a.i : b.j - a.j;
    if (distance < 3 || distance > 8) continue;
    const mid = ((across ? width : depth) - 1) / 2;
    const start = across ? a.i : a.j;
    if (start > mid || start + distance < mid) continue;
    const score = Math.min(6, distance) - .15 * Math.abs(2*start + distance - 2*mid);
    if (score <= best) continue;
    const middle = new Set<number>();
    const step = across ? 1 : width;
    for (let k = a.key + step; k < b.key && open.has(k); k += step) middle.add(k);
    if (middle.size !== distance - 1) continue;
    lane = {first:a, last:b, angle:across ? 0 : -Math.PI/2, middle};
    best = score;
  }
  return lane;
}

const tones = new Map(TERRAIN_IDS.map(id => [id, TERRAIN_IDS.filter(k => k !== id && soilType(k) === id)]));
export function habitatFor(s: Sim, cmd: HabitatCommand): Habitat {
  const sp = SPECIES[cmd.species], { width, depth, cut } = dimensions(sp, cmd.style, cmd.boxWidth);
  const seed = SPECIES_IDS.indexOf(sp.id) * 1193 + cmd.variation, tank = sp.water === 'aquatic', box = cmd.style === 'box';
  const rnd = (n: number) => hash2(n, seed, 73), x0 = cmd.x - (width >> 1), y0 = cmd.y - (depth >> 1);
  // Ordinary wear starts on the first day. Leave time for the maintenance crew
  // to reach the fence before an adult can push through.
  const safe = BARRIER_IDS.map(id => BARRIERS[id]).filter(b => !!b.tank === tank && b.strength * 0.95 >= sp.force && b.height >= sp.jump &&
    !(sp.climbs && b.climbable && b.height < 4) && s.unlocked(b) && !s.scenario.noBarriers?.includes(b.id));
  const value = (b: typeof safe[number]) => b.cost * (box ? 1 : 0.45) + (1 - b.view) * 46 + (b.strength * 0.86 < sp.force ? 21 : 0) + (sp.flight > 4 ? b.expose * 24 : 0);
  safe.sort((a, b) => value(a) - value(b));
  const fence = safe[0]?.id;
  const cells: Cell[] = [];
  for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
    if (Math.min(i, width - 1 - i) + Math.min(j, depth - 1 - j) < cut) continue;
    cells.push({ x: i + x0, y: j + y0, i, j, key: j * width + i, soil: 'lawn' });
  }

  // Fill from different centres, stopping each soil at its share of the exhibit.
  // Put water down first to get a continuous pool with a gently irregular shore.
  const mix = (Object.entries(sp.terrain) as [TerrainId, number][]).sort(([a, p], [b, q]) => Number(!!TERRAIN[b].water) - Number(!!TERRAIN[a].water) || p - q);
  let remaining = cells.slice(), share = 0, pool: Spot | undefined;
  for (const [n, [soil, fraction]] of mix.entries()) {
    const wet = TERRAIN[soil].water, colors = tones.get(soil)!.filter(k => TERRAIN[k].biomes.includes(sp.biome));
    const alt = colors.length ? colors[Math.floor(rnd(38 + n) * colors.length)] : undefined;
    const cx = (wet ? 0.65 + rnd(1) * 0.23 : rnd(n + 3)) * width, cy = (wet ? 0.28 + rnd(2) * 0.45 : rnd(n + 12)) * depth;
    if (wet) pool ??= { x: cx / width, y: cy / depth };
    const distance = (t: typeof cells[number]) => (t.i - cx) ** 2 + (t.j - cy) ** 2 * 0.84 + rnd(50 + t.key) * 2.2;
    remaining.sort((a, b) => distance(a) - distance(b));
    share += fraction;
    const count = Math.max(wet ? 1 : 0, Math.round(cells.length * share) - (cells.length - remaining.length));
    const patch = remaining.splice(0, n === mix.length - 1 ? remaining.length : count);
    for (const [i, t] of patch.entries()) t.soil = !box && alt && i < Math.floor(patch.length * 0.33) ? alt : soil;
  }

  const structures: Habitat['structures'] = [], plants: Habitat['plants'] = [];
  const free = new Set(cells.filter(t => !TERRAIN[t.soil].water).map(t => t.key));
  // Buildings and big rocks must leave the ground in front of every shelter open, and may not wall off part of the exhibit.
  const dry = new Set(free), clear = new Set(sp.water === 'swim' ? cells.map(t => t.key) : dry), fronts: number[][] = [];
  /** The parts such ground falls into, less the nooks nobody misses. */
  const parts = (on: Set<number>, least = Math.max(4, cells.length / 25)) => {
    const seen = new Set<number>(), out: Set<number>[] = [];
    for (const k of on) if (!seen.has(k)) {
      const part = new Set([k]);
      for (const q of part) for (const r of [q - width, q + width, q % width ? q - 1 : -1, (q + 1) % width ? q + 1 : -1]) if (on.has(r)) part.add(r);
      for (const q of part) seen.add(q);
      if (part.size >= least) out.push(part);
    }
    return out;
  };
  const spoils = (keys: number[], front?: number[]) => {
    if (tank) return false;
    const left = parts(new Set([...clear].filter(k => !keys.includes(k))));
    return (!CANOPY_BIRDS.has(sp.id) && left.length > parts(clear).length) || [...fronts, ...front ? [front] : []].some(f => !f.some(k => dry.has(k) && left.some(p => p.has(k))));
  };
  /** Would this cut off even a tile or two? Animals get to those by walking through whatever is in the way. */
  const nooks = (keys: number[]) => !tank && !CANOPY_BIRDS.has(sp.id) && parts(new Set([...clear].filter(k => !keys.includes(k))), 1).length > parts(clear, 1).length;
  /** `neat` asks for a place that leaves no nook behind it. Without it such places come first, and the others will do. */
  const place = (id: BuildingId, a: number, b: number, only?: number, neat?: boolean): boolean => {
    if (neat === undefined) return place(id, a, b, only, true) || place(id, a, b, only, false);
    const d = BUILDINGS[id], dist = (t: typeof cells[number]) => (t.i - a * (width - d.w)) ** 2 + (t.j - b * (depth - d.d)) ** 2;
    for (const t of cells.slice().sort((p, q) => dist(p) - dist(q))) {
      if (t.i + d.w > width || t.j + d.d > depth || (only !== undefined && t.key !== only)) continue;
      const keys = Array.from({ length: d.w * d.d }, (_, k) => t.key + (k % d.w) + Math.floor(k / d.w) * width);
      if (keys.some(k => !free.has(k))) continue;
      const front = d.shelter && t.j + d.d < depth ? Array.from({ length: d.w }, (_, k) => t.key + k + d.d * width) : [], flat = id === 'mud_wallow';
      if (!flat && (spoils(keys, d.shelter ? front : undefined) || (neat && nooks(keys)))) continue;
      for (const k of keys) { free.delete(k); if (!flat) clear.delete(k); }
      if (d.shelter) fronts.push(front);
      structures.push({ x: t.x, y: t.y, rot: 0, def: id });
      return true;
    }
    return false;
  };
  /** Posts round the middle of the habitat, a comfortable rope apart. Returns the tiles that lie under the ropes, where nothing tall may stand. */
  function ring(): Set<number> {
    const family = cmd.style === 'reserve' ? 6 : box ? 3 : 4, want = sp.id === 'two_toed_sloth' ? family - 1 : family, tower = !box && s.unlocked(BUILDINGS.treetop_tower);
    const set: Spot[] = [], under = new Set<number>(), solid = new Set(structures.flatMap(b => { const d = BUILDINGS[b.def]; return Array.from({ length: d.w * d.d }, (_, k) => (b.y - y0 + Math.floor(k / d.w)) * width + b.x - x0 + (k % d.w)); }));
    const below = (p: Spot, q: Spot) => { const len = Math.hypot(p.x - q.x, p.y - q.y), out = new Set<number>(); for (let u = 0; u <= 1; u += 0.1 / len) for (const side of [-0.42, 0, 0.42]) out.add(Math.floor(p.y + (q.y - p.y) * u + (q.x - p.x) / len * side) * width + Math.floor(p.x + (q.x - p.x) * u - (q.y - p.y) / len * side)); return out; };
    const tied = (p: Spot) => set.filter(q => { const g = Math.hypot(p.x - q.x, p.y - q.y); return g <= REACH - 0.2 && ![...below(p, q)].some(k => solid.has(k)); });
    const rx = Math.min((width - 1) / 2 - 1.1, 2.7 + want * 0.14), ry = Math.min((depth - 1) / 2 - 1.1, 2.3 + want * 0.12), turn = rnd(41) * 0.7 + 0.35;
    for (let n = 0; n < want; n++) {
      const id: BuildingId = !n && tower ? 'treetop_tower' : 'climbing_pole', d = BUILDINGS[id], a = turn + n * Math.PI * 2 / want, gx = (width - d.w) / 2 + Math.cos(a) * rx, gy = (depth - d.d) / 2 + Math.sin(a) * ry, at = (c: Cell): Spot => ({ x: c.i + d.w / 2, y: c.j + d.d / 2 });
      const near = cells.filter(c => free.has(c.key) && set.every(q => Math.hypot(at(c).x - q.x, at(c).y - q.y) > NEAR + 0.9) && (!set.length || tied(at(c)).length)).sort((p, q) => Math.hypot(p.i - gx, p.j - gy) - Math.hypot(q.i - gx, q.j - gy))
        .slice(0, 8), put = (neat: boolean) => near.find(c => place(id, c.i / Math.max(1, width - d.w), c.j / Math.max(1, depth - d.d), c.key, neat)), spot = put(true) ?? put(false);
      if (!spot) continue;
      for (const q of tied(at(spot))) for (const k of below(at(spot), q)) under.add(k);
      set.push(at(spot));
    }
    return under;
  }
  const roofs = BUILDING_IDS.map(id => BUILDINGS[id]).filter(b => b.shelter && sp.shelter.includes(b.shelter) && s.unlocked(b));
  const winter = !box && !sp.coldHardy && s.state.climate !== 'tropical';
  const rank = (b: typeof roofs[number]) => winter && b.shelter === 'heated' ? -1 : b.cost;
  const roof = roofs.sort((a, b) => rank(a) - rank(b))[0];
  if (roof && roof.capacity) {
    const demand = shelterUnits(sp) * starterGroup(sp);
    // A platypus digs in at the water's edge. The first dry ground beside the pool will do.
    const bank = sp.id === 'platypus' ? pool : undefined;
    for (let n = 0; n < Math.ceil(demand / roof.capacity); n++) if (!place(roof.id, bank ? bank.x : 0.1 + 0.25 * rnd(n + 25), bank ? bank.y : 0.1)) break;
  }
  // Treetop animals get their ropes before anything else: posts in a wide ring, each within reach of the next.
  const roped = isTreetop(sp.id) ? ring() : new Set<number>(), later = [...roped].filter(k => free.delete(k));
  const toys = likedToys(sp.id).filter(k => !isPost(k) && s.unlocked(BUILDINGS[k]) && (tank || BUILDINGS[k].place !== 'tank'));
  const toyRank = (k: BuildingId) => k === 'hot_spring' && sp.coldHardy ? -1 : box ? BUILDINGS[k].cost : rnd(BUILDING_IDS.indexOf(k) + 32);
  toys.sort((a, b) => toyRank(a) - toyRank(b)).slice(0, box ? 1 : 2).forEach((k, i) => k === 'hot_spring' ? place(k, 0.5, 0.45) : place(k, i ? 0.72 : 0.33, i ? 0.25 : 0.73));      // a spring goes where everybody can see it
  for (const k of later) free.add(k);

  // Leave sightlines open in the middle and plant groups along the outside.
  const border = (t: typeof cells[number]) => Math.min(t.i, t.j, width - t.i - 1, depth - t.j - 1);
  const priority = (t: typeof cells[number]) => rnd(t.key + 650) + 0.43 * border(t) + 0.36 * (t.i / width + t.j / depth);
  let spots = cells.filter(t => free.has(t.key)).sort((a, b) => priority(a) - priority(b));
  const lane = CANOPY_BIRDS.has(sp.id) ? flightLane(spots,cells,width,depth) : undefined;
  if (lane) spots = [lane.first, lane.last, ...spots.filter(t => t !== lane.first && t !== lane.last && !lane.middle.has(t.key))];
  const local = PROP_IDS.map(id => PROPS[id]).filter(p => s.unlocked(p) && p.kind !== 'garden' && suits(p, sp) &&
    (tank ? tankPlant(p,sp.salinity ?? 'salt') : growsOn(p,null)));
  function plant(rocks: boolean, goal: number) {
    const options = local.filter(p => rocks ? p.kind === 'rock' : !!leafOf(p));
    const amount = (p: typeof options[number]) => rocks ? p.size : leafOf(p);
    if (!options.length) return;
    const worth = (p: typeof options[number]) => amount(p) / (box ? p.cost : Math.sqrt(p.cost));
    options.sort((a, b) => worth(b) - worth(a));
    const perches = !rocks && CANOPY_BIRDS.has(sp.id) ? options.filter(p=>BOUGHS[p.id]) : [];
    // Where the local biome supports them, reserve the first suitable
    // rock for basking and the first flexible stem for a seahorse.
    const feature = rocks && ROCK_BASKERS.has(sp.id) && goal >= 1 ? options.find(p => p.id === 'sandstone_slab') :
      !rocks && sp.id === 'seahorse' ? options.find(p => p.id === 'seagrass') ?? options.find(p => p.flexible) :
      !rocks && sp.id === 'leafy_seadragon' ? options.find(p => p.id === 'kelp') ?? options.find(p => p.flexible) : null;
    let n = 0;
    while (goal > 0.001 && spots.length > 1) {
      const t = spots.shift()!;
      // Vary the canopy and undergrowth. Avoid a whole tree for a tiny last gap.
      const within = options.filter(p => amount(p) <= goal + (rocks ? 1 : 0.35));
      const pool = (within.length ? within : options).filter(p => !roped.has(t.key) || (p.kind !== 'tree' && p.height < (p.kind === 'rock' ? 0.5 : 0.85)));
      if (!pool.length) continue;
      // Put the first perches on the perimeter, reaching into open air.
      const perch = perches.length && n < Math.max(2,starterGroup(sp)) ? perches[n % perches.length] : null;
      const p = perch ?? (n === 0 ? feature : null) ?? pool[Math.floor(rnd(391 + t.key) ** (box || n === 0 ? 4 : 1.35) * pool.length)];
      if (p.kind === 'rock' && p.size === 2) { if (spoils([t.key])) continue; clear.delete(t.key); }
      const rot = !perch ? rnd(740 + t.key) * 6.28 : lane && n < 2 ? lane.angle + Math.PI*n :
        Math.atan2(t.j - (depth-1)/2,(width-1)/2 - t.i);
      const offset = (k: number) => p.size === 2 ? 0.5 : rnd(k) < 0.5 ? 0.25 : 0.75;
      plants.push({ def: p.id, x: t.x + offset(300 + t.key), y: t.y + offset(570 + t.key), rot, scale: 0.85 + rnd(980 + t.key) * 0.3 });
      goal -= amount(p); n++;
    }
  }
  plant(false, idealLeaf(sp) * cells.length);
  plant(true, sp.rocks * cells.length / 10);
  // A knoll for climbing on flat sites. Every corner it lifts is surrounded by four
  // free, dry tiles. The rim, waterline and foundations keep their original heights.
  const hill: Habitat['hill'] = [], world = s.state.world, stride = world.w + 1;
  const level = world.heights[cells[0].y * stride + cells[0].x], rise = Math.min(sp.relief, MAX_LEVEL - level);
  if (!box && !tank && rise > 0 && x0 >= 0 && y0 >= 0 && x0 + width <= world.w && y0 + depth <= world.h &&
    cells.every(t => {
      const v = t.y * stride + t.x;
      return [v, v + 1, v + stride, v + stride + 1].every(k => world.heights[k] === level);
    })) {
    const dry = new Set<number>();
    for (const { i, j, key } of cells) if (i && j && [key, key - 1, key - width, key - width - 1].every(k => free.has(k) && !roped.has(k))) dry.add(key);
    const room = (k: number) => [-1, 1, -width, width].filter(d => dry.has(k + d)).length;
    const merit = (k: number) => room(k) + rnd(1300 + k);
    const peak = [...dry].sort((a, b) => merit(b) - merit(a))[0];
    for (const k of dry) {
      const i = k % width, j = Math.floor(k / width);
      const r = Math.hypot(i - peak % width, j - Math.floor(peak / width));
      const lift = Math.min(room(k) === 4 ? rise : MAX_STEP, Math.round(rise * Math.max(0, 1 - r / (1.6 + 0.6 * rise))));
      if (lift > 0) hill.push({ x: x0 + i, y: y0 + j, level: level + lift });
    }
  }

  // Turn the completed plan about its centre. The stored position of a building is its
  // top-left tile, while a shrub is a point, often a quarter tile off centre.
  const rot = cmd.rot ?? 0, w = rot % 2 ? depth : width, h = rot % 2 ? width : depth;
  const ground = cells.map(({ x, y, soil }) => ({ x, y, soil }));
  if (rot) {
    function turn(p: Spot, fw: number, fd: number) {
      const i = p.x - x0, j = p.y - y0;
      p.x = cmd.x - (w >> 1) + (rot === 1 ? depth - j - fd : rot === 2 ? width - i - fw : j);
      p.y = cmd.y - (h >> 1) + (rot === 1 ? i : rot === 2 ? depth - j - fd : width - i - fw);
    }
    for (const t of ground) turn(t, 1, 1);
    for (const v of hill) turn(v, 0, 0);
    for (const b of structures) { const d = BUILDINGS[b.def]; turn(b, d.w, d.d); b.rot = rot; }
    for (const p of plants) { turn(p, 0, 0); p.rot = (p.rot + (4 - rot) * Math.PI / 2) % (2 * Math.PI); }
  }
  const filter = tank && cmd.filter ? filterSite(s, cmd, w, h, ground) : undefined;
  return { width: w, depth: h, fence, ground, hill, structures, plants, filter };
}

/** Use an existing filter before buying another. Try the back first, leaving a tile
 * for a path. Nothing outside the tank may be cleared or graded to make it fit. */
function filterSite(s: Sim, cmd: HabitatCommand, w: number, h: number, ground: Spot[]): Habitat['filter'] {
  const world = s.state.world, def = BUILDINGS.filtration_plant;
  const plot = { tiles: ground.map(t => idx(world, t.x, t.y)) };
  if (s.state.buildings.some(b => b.open && b.def === def.id && inRange(world, b, plot))) return 'shared';
  if (!s.unlocked(def)) return 'blocked';
  const x = cmd.x - (w >> 1), y = cmd.y - (h >> 1);
  const failed = new Set(s.state.fallen?.map(f => f.edge));
  for (let side = 0; side < 4; side++) {
    const rot = ((side + (cmd.rot ?? 0)) % 4) as Rot;
    for (const shift of [0, 1, -1, 2, -2, 3, -3]) {
      const a = rot === 1 ? x + w + 1 : rot === 3 ? x - 2 : cmd.x - 1 + shift;
      const b = rot === 0 ? y - 2 : rot === 2 ? y + h + 1 : cmd.y - 1 + shift;
      if (!inside(world, a, b) || !inside(world, a + 1 - rot % 2, b + rot % 2)) continue;
      const spot: Filter = { def: 'filtration_plant', x: a, y: b, rot };
      const floor = buildingTiles(world, spot), level = world.heights[b * (world.w + 1) + a];
      if (floor.some(t => !world.owned[t] || world.path[t] || waterAt(world, t) || s.d.exhibitAt[t] || s.d.buildingAt[t] ||
        s.d.propsAt.get(t)?.length || corners(world, t).some(v => world.heights[v] !== level) ||
        tileEdges(world, t % world.w, Math.floor(t / world.w)).some(e => world.barrier[e] || failed.has(e)))) continue;
      if (s.state.animals.some(animal => floor.includes(tileOf(world, animal)))) continue;
      if (inRange(world, spot, plot)) return spot;
    }
  }
  return 'blocked';
}
