// Enclosures: finding them, keeping their identity while the player redraws fences, gates, and daily wear.
import type { Animal, BarrierDef, Exhibit, Staff, World } from '../core/types.ts';
import { TICKS_PER_DAY, DAYS_PER_MONTH, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { edgeMid, edgeTiles, footprint, idx, tx, ty } from '../core/grid.ts';
import { chance } from '../core/rng.ts';
import { centre, tileOf } from './derive.ts';
import { dollars, nothingTouched, type Edit, type SimCore, type Touched } from './sim-core.ts';
import { maskFor, standable, walkTo } from './animal-nav.ts';
import { forget, noteFallen, recall, recrew, remember, type Fallen, type Ruin } from './ruins.ts';
import { waterAt } from './world.ts';

declare module '../core/types.ts' { interface Exhibit { foul?: boolean } }   // the player has been told about this water, and it has not cleared since
export const MIN_TILES = 4, MAX_TILES = 900;
const OPEN = -1, POCKET = -2;                       // region labels: reaches the map rim, closed but not an exhibit
const BARRIER_AT: (BarrierDef | null)[] = [null, ...BARRIER_IDS.map(id => BARRIERS[id])];
export const barrierAt = (w: World, e: number) => BARRIER_AT[w.barrier[e]] ?? null;

interface Region { tiles: number[]; tank: boolean }
export interface Scan { label: Int32Array; regions: Region[] }   // label = index into regions, OPEN or POCKET

/** Flood fill the whole map, bounded by barriers. */
export function scanRegions(w: World): Scan {
  const n = w.w * w.h, W = w.w, V = W * (w.h + 1), label = new Int32Array(n).fill(-9), queue = new Int32Array(n), regions: Region[] = [];
  const { barrier, path } = w;
  for (let start = 0; start < n; start++) {
    if (label[start] !== -9) continue;
    let head = 0, tail = 0, rim = false, walk = false;
    queue[tail++] = start; label[start] = OPEN;
    while (head < tail) {
      const i = queue[head++], x = i % W, y = (i / W) | 0, v = V + y * (W + 1) + x;
      if (x === 0 || y === 0 || x === W - 1 || y === w.h - 1) rim = true;
      if (path[i]) walk = true;
      if (y > 0 && !barrier[i] && label[i - W] === -9) { label[i - W] = OPEN; queue[tail++] = i - W; }
      if (y < w.h - 1 && !barrier[i + W] && label[i + W] === -9) { label[i + W] = OPEN; queue[tail++] = i + W; }
      if (x > 0 && !barrier[v] && label[i - 1] === -9) { label[i - 1] = OPEN; queue[tail++] = i - 1; }
      if (x < W - 1 && !barrier[v + 1] && label[i + 1] === -9) { label[i + 1] = OPEN; queue[tail++] = i + 1; }
    }
    if (rim) continue;
    const ok = !walk && tail >= MIN_TILES && tail <= MAX_TILES, mark = ok ? regions.length : POCKET;
    for (let k = 0; k < tail; k++) label[queue[k]] = mark;
    if (ok) regions.push({ tiles: Array.from(queue.subarray(0, tail)).sort((a, b) => a - b), tank: false });
  }
  for (const [k, r] of regions.entries()) r.tank = rimEdges(w, r.tiles, t => label[t] === k).every(e => !!barrierAt(w, e)?.tank);
  return { label, regions };
}
/** Edges with one side in the set and the other side out of it, in tile order. */
export function rimEdges(w: World, tiles: number[], within: (tile: number) => boolean): number[] {
  const out: number[] = [], W = w.w, V = W * (w.h + 1);
  for (const i of tiles) {
    const x = i % W, y = (i / W) | 0, v = V + y * (W + 1) + x;
    if (y === 0 || !within(i - W)) out.push(i);
    if (x === W - 1 || !within(i + 1)) out.push(v + 1);
    if (y === w.h - 1 || !within(i + W)) out.push(i + W);
    if (x === 0 || !within(i - 1)) out.push(v);
  }
  return out;
}
export const perimeter = (c: SimCore, e: Exhibit): number[] => rimEdges(c.state.world, e.tiles, t => c.d.exhibitAt[t] === e.id);

/* ------------------------------------------------------------------ names */
const PLAIN = /^(Yard|Tank) \d+$/;
function plainName(c: SimCore, e: Exhibit): string {
  const kind = e.tank ? 'Tank' : 'Yard', taken = new Set(c.state.exhibits.filter(o => o !== e).map(o => o.name));
  let n = Math.max(1, c.state.exhibits.filter(o => o.tank === e.tank).length);
  while (taken.has(`${kind} ${n}`)) n++;
  return `${kind} ${n}`;
}
/** The first animals to move in give an unnamed exhibit its name. A name the player chose is never touched. */
export function nameAfterResidents(c: SimCore, e: Exhibit): boolean {
  if (!PLAIN.test(e.name)) return false;
  const first = c.state.animals.find(a => a.exhibit === e.id);
  if (!first) return false;
  // The id is the everyday name: "gray_wolf" makes a "Gray wolf yard", where the catalogue name can be a mouthful.
  const word = first.species.replace(/_/g, ' '), base = `${word[0].toUpperCase()}${word.slice(1)} ${e.tank ? 'tank' : 'yard'}`, taken = new Set(c.state.exhibits.map(o => o.name));
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  e.name = name;
  return true;
}

/** Quality of an exhibit is how well it suits the animals in it. Refreshed daily, and at once when somebody moves in. */
export function judge(c: SimCore, e: Exhibit): void {
  const l = c.d.animalsIn(e.id);
  e.quality = l.length ? l.reduce((n, a) => n + a.suitability, 0) / l.length : 0;
}

/* ------------------------------------------------------------------ gates */
const CARRY = 4, QUIET = 6;            // tiles from the gate a keeper will carry a bucket, and from a walk past which distance stops mattering
const SHUT = 9999;
const solid = (c: SimCore, tile: number) => { const b = c.d.buildingAt[tile], own = b ? c.d.byId.building(b) : undefined; return !!own && !BUILDINGS[own.def].onPath; };
/** Nowhere to put a meal down: a building or a rock that fills the tile. */
const taken = (c: SimCore, tile: number) => solid(c, tile) || !!c.d.propsAt.get(tile)?.some(p => PROPS[p.def].kind === 'rock' && PROPS[p.def].size === 2);

/** Steps over open ground from every tile to the nearest path that leads to the front gate. */
function access(c: SimCore): Int32Array {
  const w = c.state.world, W = w.w, V = W * (w.h + 1), n = W * w.h, dist = new Int32Array(n).fill(SHUT), queue = new Int32Array(n);
  let head = 0, tail = 0;
  const spread = (ok: (tile: number) => boolean, cost: number) => {
    while (head < tail) {
      const i = queue[head++], x = i % W, y = (i / W) | 0, v = V + y * (W + 1) + x;
      const go = (j: number, e: number) => { if (!w.barrier[e] && dist[j] === SHUT && ok(j)) { dist[j] = dist[i] + cost; queue[tail++] = j; } };
      if (y > 0) go(i - W, i);
      if (y < w.h - 1) go(i + W, i + W);
      if (x > 0) go(i - 1, v);
      if (x < W - 1) go(i + 1, v + 1);
    }
  };
  const start = idx(w, c.state.entrance.x, c.state.entrance.y);
  dist[start] = 0; queue[tail++] = start;
  spread(j => w.path[j] !== 0 && !solid(c, j), 0);
  head = 0;
  spread(j => !solid(c, j) && !waterAt(w, j), 1);
  return dist;
}
const sides = (w: World, e: Exhibit, edge: number, at: Int32Array): { inner: number; outer: number } => {
  const [a, b] = edgeTiles(w, edge);
  return a >= 0 && at[a] === e.id ? { inner: a, outer: b } : { inner: b, outer: a };
};
/** Lower is better: close to a path, dry and clear inside, near the middle of a side. */
function gateScore(c: SimCore, e: Exhibit, edge: number, reach: Int32Array, mid: { x: number; y: number }): number {
  const w = c.state.world, { inner, outer } = sides(w, e, edge, c.d.exhibitAt), m = edgeMid(w, edge);
  return (outer < 0 ? SHUT : reach[outer]) * 10 + (solid(c, inner) ? 400 : 0) + (!e.tank && waterAt(w, inner) ? 200 : 0) + 0.5 * Math.hypot(m.x - mid.x, m.y - mid.y);
}
const middleOf = (w: World, e: Exhibit) => { let x = 0, y = 0; for (const t of e.tiles) { x += tx(w, t); y += ty(w, t); } return { x: x / e.tiles.length + 0.5, y: y / e.tiles.length + 0.5 }; };

/** Where keepers leave food: on dry clear ground within a few steps of the gate, as far from the public walks as that allows, so that
 *  nobody has to face the crowd for a meal. */
export function placeFood(c: SimCore, e: Exhibit): void {
  const w = c.state.world;
  if (e.gate < 0) { e.foodAt = e.tiles[0] ?? 0; return; }
  const m = edgeMid(w, e.gate), inner = sides(w, e, e.gate, c.d.exhibitAt).inner, walks: { x: number; y: number }[] = [];
  const x0 = Math.floor(m.x), y0 = Math.floor(m.y), near = CARRY + QUIET;
  if (!e.tank) for (let y = Math.max(0, y0 - near); y <= Math.min(w.h - 1, y0 + near); y++) for (let x = Math.max(0, x0 - near); x <= Math.min(w.w - 1, x0 + near); x++) if (w.path[idx(w, x, y)]) walks.push({ x: x + 0.5, y: y + 0.5 });
  let best = inner, score = Infinity;
  for (const t of e.tiles) {
    const p = centre(w, t), d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d > CARRY) continue;
    let quiet = QUIET;
    for (const q of walks) quiet = Math.min(quiet, Math.hypot(q.x - p.x, q.y - p.y));
    const s = 0.3 * Math.abs(d - 1.5) - quiet + (taken(c, t) ? 50 : 0) + (!e.tank && waterAt(w, t) ? 30 : 0);
    if (s < score - 1e-9) { score = s; best = t; }
  }
  e.foodAt = best;
}
/** A rock on the usual place, or a shed across the way to it. The food goes where the residents can get at it, as near the gate as may be. */
function setTable(c: SimCore, e: Exhibit): void {
  const w = c.state.world, herd = c.d.animalsIn(e.id).filter(a => SPECIES[a.species].water !== 'aquatic'), reach = (a: Animal, t: number) => walkTo(c, tileOf(w, a), t, maskFor(SPECIES[a.species], false)) < Infinity;
  if (!herd.length || e.gate < 0 || (!taken(c, e.foodAt) && herd.some(a => standable(c, e.foodAt, maskFor(SPECIES[a.species], false)) && reach(a, e.foodAt)))) return;
  const m = edgeMid(w, e.gate);
  let best = -1, score = -Infinity;
  for (const t of e.tiles) {
    const near = -Math.hypot(tx(w, t) + 0.5 - m.x, ty(w, t) + 0.5 - m.y);
    if (near <= score || taken(c, t) || !standable(c, t, maskFor(SPECIES[herd[0].species], false)) || !reach(herd[0], t)) continue;
    score = near; best = t;
  }
  if (best >= 0) { e.foodAt = best; c.emit('exhibits', { ids: [e.id] }); }
}
const goodGate = (c: SimCore, e: Exhibit) => {
  if (e.gate < 0 || !c.state.world.barrier[e.gate]) return false;
  const [a, b] = edgeTiles(c.state.world, e.gate), ina = a >= 0 && c.d.exhibitAt[a] === e.id, inb = b >= 0 && c.d.exhibitAt[b] === e.id;
  return ina !== inb;
};
/** Give every exhibit a working gate. Automatic gates move when a clearly better place turns up, manual ones only when their fence is gone. */
export function settleGates(c: SimCore, improve = true): number[] {
  let reach: Int32Array | null = null;
  const moved: number[] = [];
  for (const e of c.state.exhibits) {
    const ok = goodGate(c, e);
    if (ok && (improve || c.d.exhibitAt[e.foodAt] !== e.id)) { const was = e.foodAt; placeFood(c, e); if (e.foodAt !== was) moved.push(e.id); }
    if (ok && (!improve || e.gateManual)) continue;
    reach ??= access(c);
    const mid = middleOf(c.state.world, e);
    let best = -1, score = Infinity;
    for (const edge of perimeter(c, e)) { const s = gateScore(c, e, edge, reach, mid); if (s < score - 1e-9) { score = s; best = edge; } }
    if (ok && (best === e.gate || gateScore(c, e, e.gate, reach, mid) - score < 15)) continue;
    e.gate = best; e.gateManual = false;
    placeFood(c, e);
    moved.push(e.id);
  }
  return moved;
}

/* ------------------------------------------------------------------ identity */
const keep = (ed: Edit | null, a: Animal) => { if (ed && !ed.animals.has(a.id)) ed.animals.set(a.id, { ...a }); };
const same = (a: number[], b: number[]) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

/** Match the enclosures on the ground with the ones on the books. Each keeps its identity through the region that holds most
 *  of its old tiles; merged ones hand over their stores, split ones share them. Residents follow the ground under their feet.
 *  Returns the ids of exhibits that were created, changed or closed. */
export function reconcile(c: SimCore, ed: Edit | null): Set<number> {
  const { state, d } = c, w = state.world, { label, regions } = scanRegions(w), changed = new Set<number>(), list = state.exhibits;
  const pairs: { ex: Exhibit; r: number; n: number }[] = [], size = new Map(list.map(e => [e.id, Math.max(1, e.tiles.length)]));
  for (const ex of list) {
    const hits = new Map<number, number>();
    for (const t of ex.tiles) if (label[t] >= 0) hits.set(label[t], (hits.get(label[t]) ?? 0) + 1);
    for (const [r, n] of hits) pairs.push({ ex, r, n });
  }
  pairs.sort((a, b) => b.n - a.n || a.ex.id - b.ex.id || a.r - b.r);
  const holder: (Exhibit | undefined)[] = regions.map(() => undefined), kept = new Set<Exhibit>();
  for (const p of pairs) if (!holder[p.r] && !kept.has(p.ex)) { holder[p.r] = p.ex; kept.add(p.ex); }

  // Closed ones first, so whatever takes over their ground inherits what was in the store.
  const heirs = new Map<number, number>(), gone = list.filter(e => !kept.has(e)), ruins = gone.map((ex): Ruin => ({ exhibit: { ...ex }, tick: state.tick, crew: [] }));
  for (const [i, ex] of gone.entries()) {
    changed.add(ex.id);
    const heir = pairs.find(p => p.ex === ex && holder[p.r]), into = heir && holder[heir.r];
    if (!into) continue;
    Object.assign(ruins[i].exhibit, { food: 0, donations: 0, donationsLast: 0, viewers: 0, viewersLast: 0 });
    heirs.set(ex.id, into.id);
    const a = size.get(into.id)!, b = size.get(ex.id)!;
    into.dirt = (into.dirt * a + ex.dirt * b) / (a + b);
    into.food += ex.food; into.donations += ex.donations; into.donationsLast += ex.donationsLast; into.viewers += ex.viewers; into.viewersLast += ex.viewersLast;
  }
  if (gone.length) { let k = 0; for (const e of list) if (kept.has(e)) list[k++] = e; list.length = k; }

  const back: Ruin[] = [];
  for (const [r, region] of regions.entries()) {
    const ex = holder[r];
    if (ex) {
      // The second test catches an exhibit that undo has just put back on the books: same ground, but the map does not know it yet.
      if (!same(ex.tiles, region.tiles) || d.exhibitAt[region.tiles[0]] !== ex.id) { ex.tiles = region.tiles; changed.add(ex.id); }
      if (ex.tank !== region.tank) {
        ex.tank = region.tank; changed.add(ex.id);
        if (ex.tank) ex.waterQuality = 100;
        if (PLAIN.test(ex.name)) ex.name = plainName(c, ex);
      }
      continue;
    }
    const from = pairs.find(p => p.r === r)?.ex, share = from ? Math.min(1, pairs.find(p => p.r === r)!.n / size.get(from.id)!) : 0;
    const ruin = recall(c, region.tiles), old = ruin?.exhibit, current = !!ruin && Math.floor(ruin.tick / TICKS_PER_MONTH) === Math.floor(state.tick / TICKS_PER_MONTH);
    const fresh: Exhibit = {
      id: old?.id ?? c.id(), name: '', tiles: region.tiles, gate: old?.gate ?? -1, gateManual: old?.gateManual ?? false, tank: region.tank, salinity: from?.salinity ?? old?.salinity ?? 'salt',
      waterQuality: from && from.tank === region.tank ? from.waterQuality : 100, food: from && kept.has(from) ? from.food * share : old?.food ?? 0, foodAt: old && region.tiles.includes(old.foodAt) ? old.foodAt : region.tiles[0],
      dirt: from?.dirt ?? old?.dirt ?? 0, donations: 0, donationsLast: 0, viewers: 0, viewersLast: 0, quality: 0,
    };
    if (old && current) for (const k of ['donations', 'donationsLast', 'viewers', 'viewersLast'] as const) fresh[k] = old[k];
    if (from && kept.has(from)) from.food -= fresh.food;
    list.push(fresh);
    fresh.name = old && !PLAIN.test(old.name) ? old.name : plainName(c, fresh);
    if (ruin) back.push(ruin);
    changed.add(fresh.id);
  }
  if (!changed.size) return changed;
  if (back.length) list.sort((a, b) => a.id - b.id);       // in order of id, as a loaded game has them
  d.exhibitAt.fill(0);
  for (const e of list) for (const t of e.tiles) d.exhibitAt[t] = e.id;

  const loose = new Map<number, Animal[]>(), caught: Animal[] = [];
  for (const a of state.animals) {
    const t = tileOf(w, a), here = t < 0 ? 0 : d.exhibitAt[t];
    if (a.exhibit === here || !(changed.has(a.exhibit) || changed.has(here))) continue;
    if (here) {
      keep(ed, a);
      if (a.escaped) caught.push(a);
      a.exhibit = here; a.escaped = false;
      continue;
    }
    const home = c.d.byId.exhibit(a.exhibit) ?? c.d.byId.exhibit(heirs.get(a.exhibit) ?? 0);
    keep(ed, a);
    if (home && (t < 0 || label[t] !== OPEN)) { step(w, a, home); a.exhibit = home.id; continue; }  // fenced into a corner too small to live in
    const was = a.exhibit;
    a.exhibit = 0; a.escaped = true;
    state.counters.escapes++;
    (loose.get(was) ?? loose.set(was, []).get(was)!).push(a);
  }
  for (const [id, out] of loose) {
    const name = c.d.byId.exhibit(id)?.name ?? gone.find(e => e.id === id)?.name ?? 'an exhibit', a = out[0];
    c.say('bad', out.length === 1 ? `${name} is open and ${a.name} is out.` : `${name} is open and ${out.length} animals are out.`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
    for (const x of out) c.emit('escape', { animal: x.id });
  }
  if (caught.length) c.say('good', caught.length === 1 ? `${caught[0].name} is behind a fence again.` : `${caught.length} animals are behind a fence again.`, { x: caught[0].x, y: caught[0].y }, { type: 'animal', id: caught[0].id });
  const reassign = (s: Staff) => { if (ed && !ed.assigned.has(s.id)) ed.assigned.set(s.id, s.assigned); };
  for (const s of state.staff) if (s.assigned.some(id => gone.some(e => e.id === id))) {
    reassign(s);
    const was = s.assigned;
    s.assigned = [...new Set(was.map(id => heirs.get(id) ?? id))].filter(id => c.d.byId.exhibit(id));
    for (const r of ruins) if (was.includes(r.exhibit.id)) r.crew.push({ id: s.id, was, left: s.assigned });
  }
  for (const r of back) recrew(c, r, reassign);
  remember(c, ruins);
  return changed;
}
/** Put an animal on the nearest tile of an exhibit. */
function step(w: World, a: Animal, e: Exhibit): void {
  let best = e.tiles[0], bd = Infinity;
  for (const t of e.tiles) { const p = centre(w, t), q = (p.x - a.x) ** 2 + (p.y - a.y) ** 2; if (q < bd) { bd = q; best = t; } }
  const p = centre(w, best);
  a.x = a.px = a.tx = p.x; a.y = a.py = a.ty = p.y;
}

/* ------------------------------------------------------------------ wear and tear */
const DAILY = 7;                       // tick of the day this runs on, away from the accounts
const WORN = 35;

/** Every tick: notice barriers that have given way. Once a day: dirt, food, water and barrier condition.
 *  Returns the edges that collapsed, for the caller to tidy up after. */
export function tickExhibits(c: SimCore): number[] {
  const w = c.state.world, broken: number[] = [], { barrier, barrierCond } = w;
  // A barrier without condition has failed, and condition without a barrier means something took the section out bodily.
  for (let e = 0; e < barrier.length; e++) if ((barrier[e] === 0) !== (barrierCond[e] === 0)) broken.push(e);
  if (c.state.tick % TICKS_PER_DAY !== DAILY) return broken;
  wear(c, broken);
  forget(c);
  const filters = c.state.buildings.filter(b => BUILDINGS[b.def].role === 'filter' && b.open);
  const load = new Map<number, { size: number; n: number; fit: number }>();
  for (const a of c.state.animals) if (a.exhibit) {
    const l = load.get(a.exhibit) ?? { size: 0, n: 0, fit: 0 };
    l.size += 0.5 + (SPECIES[a.species]?.size ?? 0.5); l.n++; l.fit += a.suitability;
    load.set(a.exhibit, l);
  }
  for (const e of c.state.exhibits) {
    const l = load.get(e.id), spread = Math.sqrt(Math.max(4, e.tiles.length) / 20), n = l?.n ?? 0;
    // Rain and time slowly clean an empty yard. Four zebras in a fair-sized one make about a cleaning's worth a month.
    e.dirt = Math.min(100, Math.max(0, e.dirt + (l ? 0.8 * l.size / spread : -1.5)));
    e.food = e.food < 0.05 ? 0 : e.food * 0.985;
    e.quality = n ? l!.fit / n : 0;
    if (n) nameAfterResidents(c, e);
    if (n && !e.tank) setTable(c, e);
    if (e.tank) tankWater(c, e, filters.some(f => inRange(w, f, e)), l?.size ?? 0, spread);
    else e.waterQuality += (100 - 0.6 * e.dirt - e.waterQuality) * 0.12;
  }
  return broken;
}
function tankWater(c: SimCore, e: Exhibit, filtered: boolean, bodies: number, spread: number): void {
  const before = e.waterQuality;
  if (filtered) e.waterQuality += (100 - 0.4 * e.dirt - before) * 0.1;
  else e.waterQuality = Math.max(0, before - 0.7 - 1.2 * bodies / spread);
  if (e.waterQuality > 75) delete e.foul;
  if (!e.foul && e.waterQuality < 55) {
    e.foul = true;
    c.say('bad', filtered ? `The water in ${e.name} is turning green. It needs cleaning.` : `The water in ${e.name} is going bad. There is no filtration plant within twelve tiles.`, centre(c.state.world, e.tiles[e.tiles.length >> 1]), { type: 'exhibit', id: e.id });
  }
}
/** Does a plant reach a tank? Measured from the middle of the plant to the nearest tile of water. */
export function inRange(w: World, b: { def: keyof typeof BUILDINGS; x: number; y: number; rot: 0 | 1 | 2 | 3 }, e: Exhibit): boolean {
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), x = b.x + fw / 2, y = b.y + fd / 2, r = BUILDINGS[b.def].radius ?? 12;
  return e.tiles.some(t => { const p = centre(w, t); return (p.x - x) ** 2 + (p.y - y) ** 2 <= r * r; });
}
/** One thirtieth of the barriers weather each day, so every section loses its monthly share. Rot speeds up once it has set in. */
function wear(c: SimCore, broken: number[]): void {
  const w = c.state.world, { barrier, barrierCond } = w, day = Math.floor(c.state.tick / TICKS_PER_DAY) % DAYS_PER_MONTH;
  for (let e = day; e < barrier.length; e += DAYS_PER_MONTH) {
    if (!barrier[e] || !barrierCond[e]) continue;
    const def = barrierAt(w, e)!, was = barrierCond[e], loss = def.decay * (was < WORN ? 2 : 1), whole = Math.floor(loss);
    barrierCond[e] = Math.max(0, was - whole - (chance(c.state, loss - whole) ? 1 : 0));
    if (!barrierCond[e]) broken.push(e);
    else if (was >= WORN && barrierCond[e] < WORN) warnWorn(c, e, def);
  }
}
function warnWorn(c: SimCore, edge: number, def: BarrierDef): void {
  const w = c.state.world, ex = edgeTiles(w, edge).map(t => (t < 0 ? undefined : c.d.byId.exhibit(c.d.exhibitAt[t]))).find(Boolean);
  // One warning per exhibit until somebody mends it. After that the player has been told.
  const mates = ex ? perimeter(c, ex) : [];
  if (mates.some(e => e !== edge && w.barrier[e] && w.barrierCond[e] < WORN)) return;
  const what = def.name.toLowerCase();
  c.say('bad', ex ? `The ${what} around ${ex.name} is down to a third of its strength. A groundskeeper can mend it.` : `A stretch of ${what} is down to a third of its strength.`, edgeMid(w, edge), ex && { type: 'exhibit', id: ex.id });
}
/** Clear away barriers that have given way. The caller refreshes exhibits afterwards. */
export function collapse(c: SimCore, edges: number[]): Touched {
  const w = c.state.world, touched = nothingTouched(), told = new Set<number>(), down: Fallen[] = [];
  const helped = c.state.staff.some(p => p.role === 'groundskeeper'), next = (cost: number) => (!helped ? 'Put it back, or hire a groundskeeper who will' : !c.state.freeBuild && cost > c.state.money ? `Putting it back costs ${dollars(cost)}, and there is not that much left` : 'A groundskeeper is on the way to put it back');
  for (const e of edges) {
    if (w.barrier[e]) down.push({ edge: e, barrier: w.barrier[e], tick: c.state.tick });
    const def = barrierAt(w, e), id = edgeTiles(w, e).map(t => (t < 0 ? 0 : c.d.exhibitAt[t])).find(Boolean) ?? 0;
    w.barrier[e] = 0; w.barrierCond[e] = 0; touched.edges.add(e);
    if (told.has(id)) continue;
    told.add(id);
    const ex = c.d.byId.exhibit(id);
    c.say('bad', `A section of ${def?.name.toLowerCase() ?? 'fence'} has come down${ex ? ` at ${ex.name}` : ''}. ${next(def?.cost ?? 0)}.`, edgeMid(w, e), ex && { type: 'exhibit', id });
  }
  noteFallen(c, down);
  return touched;
}
