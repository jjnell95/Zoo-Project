// Players made of code, for judging the balance of the game. They issue ordinary commands and read only what the screens show.
import type { Animal, BarrierId, BuildingId, Command, Exhibit, PropId, Rot, Sim, SpeciesId, StaffRole, TerrainId } from '../src/core/types.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { BARRIER_IDS, BARRIERS, BUILDINGS, DIGS, PATHS, PROP_IDS, PROPS, SPECIES, SPECIES_IDS, TERRAIN } from '../src/content/index.ts';
import { footprint, frontTile, hEdge, vEdge } from '../src/core/grid.ts';
import { fairPrice, goalProgress } from '../src/sim/economy.ts';
import { opinion } from '../src/sim/guests.ts';
import { idealLeaf, leafOf, likedToys, shelterUnits, suitability } from '../src/sim/suitability.ts';
import { isShy } from '../src/sim/exposure.ts';
import { transferValue } from '../src/sim/animals.ts';
import { answerPost, askedFor, taken } from './bots-letters.ts';

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0), mean = (v: number[]) => (v.length ? sum(v) / v.length : 0);
export interface Party { species: SpeciesId; n: number }
interface Lot { x: number; y: number; w: number; h: number; front: 'n' | 's' }       // front: the side with the walk
interface Street { row: number; west: number; east: number }

/** Builds onto whatever paths a zoo opens with: first along the ones that are there, then as a comb, one avenue north from where the paths end and streets across it. Each exhibit is seen from one side. */
export class Builder {
  streets: Street[] = []; kept = new Set<number>(); readonly ax: number; readonly foot: number; readonly depth: number;
  constructor(readonly s: Sim) {
    const { x, y } = s.state.entrance, w = s.state.world, on = (i: number, j: number) => i >= 0 && j >= 0 && i < w.w && w.path[j * w.w + i] > 0, seen = new Set<number>([y * w.w + x]), q = [y * w.w + x];
    for (let k = 0; k < q.length; k++) for (const t of [q[k] - 1, q[k] + 1, q[k] - w.w, q[k] + w.w]) if (!seen.has(t) && w.path[t]) { seen.add(t); q.push(t); }
    const top = Math.min(...q.map(t => Math.floor(t / w.w))), row = q.filter(t => Math.floor(t / w.w) === top).map(t => t % w.w).sort((a, b) => a - b);
    this.ax = row.reduce((a, i) => (Math.abs(i - x) < Math.abs(a - x) && row.includes(i + 1) ? i : a), row[0]); this.foot = top; this.depth = w.h < 42 ? 7 : 8;
    for (let k = 2; k < top; k++) for (const i of [this.ax, this.ax + 1]) this.kept.add(this.at(i, k));      // the avenue will need this ground one day
    for (let j = y; j >= top; j--) for (let i = 2; i < w.w - 2; i++) if (on(i, j) && !on(i - 1, j)) { let e = i; while (on(e + 1, j)) e++; if (e - i >= 4) this.streets.push({ row: j, west: i, east: e }); i = e; }
    for (let r = top - 2 - this.depth; r - 5 >= 2; r -= 2 * this.depth + 4) this.streets.push({ row: r, west: this.ax, east: this.ax + 1 });
  }
  get w() { return this.s.state.world; }
  at = (x: number, y: number) => y * this.w.w + x;
  do(c: Command) { return this.s.apply(c); }
  box(x: number, y: number, w: number, h: number) { const out: number[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w.w && j < this.w.h) out.push(this.at(i, j)); return out; }
  rim(x: number, y: number, w: number, h: number) { const m = this.w, out: number[] = []; for (let i = x; i < x + w; i++) out.push(hEdge(m, i, y), hEdge(m, i, y + h)); for (let j = y; j < y + h; j++) out.push(vEdge(m, x, j), vEdge(m, x + w, j)); return out; }
  free(t: number) { const w = this.w, d = this.s.d; return w.owned[t] === 1 && !w.path[t] && !d.buildingAt[t] && !d.exhibitAt[t] && !this.kept.has(t) && !TERRAIN[Object.keys(TERRAIN)[0] as TerrainId].water; }
  steep(t: number) { const i = t + Math.floor(t / this.w.w), h = this.w.heights, l = [h[i], h[i + 1], h[i + this.w.w + 1], h[i + this.w.w + 2]]; return Math.max(...l) - Math.min(...l) > 2; }
  wet(t: number) { const id = Object.values(TERRAIN)[this.w.terrain[t]]; return !!id?.water; }
  clear(x: number, y: number, w: number, h: number) { return x >= 2 && y >= 2 && x + w <= this.w.w - 2 && y + h <= this.w.h - 1 && this.box(x, y, w, h).every(t => this.free(t) && !this.wet(t)); }

  /** Corners to be shifted, times levels, to bring a piece of ground to one height: the shovel work a hillside asks for. */
  earth(x: number, y: number, w: number, h: number): number { const W = this.w.w + 1, l: number[] = []; for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) l.push(this.w.heights[j * W + i]); const mid = [...l].sort((a, b) => a - b)[l.length >> 1]; return l.reduce((n, v) => n + Math.abs(v - mid), 0); }

  /** The plot nearest the gate with room for a yard of this size and a strip of planting before it. Ten corners of digging count as one more tile to walk, and nobody cuts a yard out of a cliff. */
  plot(w: number, h: number): { lot: Lot; street: Street } | null {
    let first: { lot: Lot; street: Street; far: number } | null = null;
    for (const street of this.streets) {
      let best: { lot: Lot; street: Street; far: number } | null = null; const mid = (street.west + street.east) / 2;
      for (const front of ['s', 'n'] as const) {
        const y = front === 's' ? street.row - 1 - h : street.row + 2, strip = front === 's' ? y : street.row + 1;
        for (let x = 2; x + w <= this.w.w - 2; x++) {
          const far = Math.max(0, x > this.ax ? x - this.ax - 2 : this.ax - x - w) + Math.max(0, street.west - x, x + w - 1 - street.east) * 0.5;
          // A tile between neighbors, so that one fence never replaces a length of the other.
          if ((best && far >= best.far) || !this.clear(x, strip, w, h + 1) || ![...this.box(x - 1, y, 1, h), ...this.box(x + w, y, 1, h), ...this.box(x, front === 's' ? y - 1 : y + h, w, 1)].every(t => !this.s.d.exhibitAt[t])) continue;
          // The street has to be able to get there.
          if (![...this.box(x, street.row, Math.max(0, street.west - x), 1), ...this.box(street.east + 1, street.row, Math.max(0, x + w - 1 - street.east), 1)].every(t => this.w.path[t] || this.kept.has(t) || (this.free(t) && !this.wet(t)))) continue;
          const dig = this.earth(x, Math.min(y, strip), w, h + 1), cost = far + dig / 10;
          if (dig < w * h * 1.6 && (!best || cost < best.far)) best = { lot: { x, y, w, h, front }, street, far: cost };
        }
      }
      if (best && street.row < this.foot) return first ?? best;
      if (best && (!first || best.far + Math.abs(mid - this.ax) * 0 < first.far)) first = best;
    }
    return first;
  }
  /** Can it stand there, leaving aside what it costs? */
  fits(def: BuildingId, x: number, y: number, rot: Rot) { const o = this.s.preview({ type: 'building', def, x, y, rot }); return o.ok || /^Needs \$/.test(o.reason ?? ''); }
  pave(tiles: number[]) { for (const t of tiles) if (this.steep(t)) this.do({ type: 'sculpt', tiles: [t], op: 'level' }); const need = tiles.filter(t => !this.w.path[t]); if (!need.length) return; const wet = need.filter(t => this.wet(t)); if (wet.length) this.do({ type: 'terrain', tiles: wet, terrain: 'lawn' }); this.do({ type: 'path', tiles: need, path: 'gravel' }); }
  /** Avenue up to this street, and the street as far as the plot. */
  reach(street: Street, x0: number, x1: number): number[] {
    const out = this.box(this.ax, street.row, 2, Math.max(0, this.foot - street.row + 1));
    street.west = Math.min(street.west, x0); street.east = Math.max(street.east, x1);
    return [...out, ...this.box(street.west, street.row, street.east - street.west + 1, 1)].filter(t => !this.w.path[t]);
  }
  /** The nearest place to `near` where this building fits, with its door on a path if it needs one. */
  site(def: BuildingId, near: { x: number; y: number }, reach = 40): { x: number; y: number; rot: Rot } | null {
    const d = BUILDINGS[def], w = this.w; let best: { x: number; y: number; rot: Rot } | null = null, top = reach;
    if (!d.needsPath) {
      for (let t = 0; t < w.path.length; t++) { const x = t % w.w, y = Math.floor(t / w.w), far = Math.hypot(x - near.x, y - near.y); if (far < top && this.clear(x, y, d.w, d.d) && this.fits(def, x, y, 0)) { best = { x, y, rot: 0 }; top = far; } }
      return best;
    }
    for (let t = 0; t < w.path.length; t++) {
      if (!w.path[t]) continue;
      const px = t % w.w, py = Math.floor(t / w.w), far = Math.hypot(px - near.x, py - near.y);
      if (far >= top) continue;
      for (const rot of [0, 1, 2, 3] as Rot[]) {
        const [fw, fd] = footprint(d, rot), f = frontTile(d, 0, 0, rot), x = px - f.x, y = py - f.y;
        if (this.clear(x, y, fw, fd) && this.fits(def, x, y, rot)) { best = { x, y, rot }; top = far; break; }
      }
    }
    return best;
  }
}

/** Do what one line of an exhibit's notes asks for. True when something was built. */
export function mend(b: Builder, e: Exhibit, key: string, much = 1, advice = ''): boolean {
  const s = b.s, w = b.w, was = s.state.money, a = s.d.animalsIn(e.id)[0], open = e.tiles.filter(t => !s.d.buildingAt[t]), inside = new Set(e.tiles.map(t => s.d.byId.building(s.d.buildingAt[t])?.def));
  if (!a) return false;
  const sp = SPECIES[a.species], phase = Math.floor(s.state.tick / TICKS_PER_MONTH);
  const grows = (rock: boolean) => PROP_IDS.map(i => PROPS[i]).filter(d => (d.kind === 'rock') === rock && d.kind !== 'garden' && d.biomes.includes(sp.biome) && s.unlocked(d) && (e.tank ? d.needs === 'tank' || d.needs === 'any' : d.needs !== 'tank' && d.needs !== 'water')).sort((x, y) => x.cost / x.cover - y.cost / y.cover)[0];
  if (key === 'terrain') {
    const mix = (Object.entries(sp.terrain) as [TerrainId, number][]).filter(([t]) => !TERRAIN[t].water).sort((x, y) => y[1] - x[1]), dry = open.filter(t => !b.wet(t)), cut = Math.round(dry.length * (mix[1] ? mix[0][1] / (mix[0][1] + mix[1][1]) : 1));
    if (much > 1 && mix[1]) b.do({ type: 'terrain', tiles: dry.slice(cut), terrain: mix[1][0] });
    b.do({ type: 'terrain', tiles: dry.slice(0, much > 1 ? cut : Math.ceil(dry.length * 0.6)), terrain: mix[0][0] });
  } else if (/too many/.test(advice)) {
    // Too much of a good thing: thin it, a tile here and there.
    const planted = e.tiles.filter(t => s.d.propsAt.get(t)?.some(p => (PROPS[p.def].kind === 'rock') === (key === 'rocks')));
    return b.do({ type: 'bulldoze', tiles: planted.filter((_, i) => i % 4 === 0), what: 'props' }).ok;
  } else if (key === 'foliage' || key === 'rocks') {
    const def = grows(key === 'rocks'), n = key === 'rocks' ? 3 : 8;
    if (def) b.do({ type: 'prop', items: open.filter((t, i) => i % 5 === phase % 5 && (def.needs === 'any' || !b.wet(t))).slice(0, n * much).map(t => ({ def: def.id, x: t % w.w + 0.6, y: Math.floor(t / w.w) + 0.4 })) });
  } else if (key === 'water') b.do({ type: 'terrain', tiles: open.slice(open.length >> 1, (open.length >> 1) + (sp.water === 'swim' ? 6 : 2)), terrain: sp.salinity === 'salt' ? 'salt' : 'fresh' });
  else if (key === 'relief') { const rows = [...e.tiles].sort((p, q) => p - q), t = rows[0]; for (let k = 0; k < Math.ceil(sp.relief); k++) b.do({ type: 'sculpt', tiles: [t, t + 1, t + w.w, t + w.w + 1], op: 'raise' }); }
  else if (key === 'shelter' || key === 'climate') {
    const kinds = key === 'climate' ? ['heated', 'great'] : sp.shelter as string[];
    const roof = (Object.keys(BUILDINGS) as BuildingId[]).filter(d => BUILDINGS[d].shelter && kinds.includes(BUILDINGS[d].shelter!) && sp.shelter.includes(BUILDINGS[d].shelter!) && s.unlocked(BUILDINGS[d])).sort((x, y) => BUILDINGS[x].cost - BUILDINGS[y].cost)[0];
    if (roof) furnish(b, e, null, [roof], []);
  } else if (key === 'social') { if (s.d.animalsIn(e.id).filter(q => q.species === a.species).length < sp.groupMin && s.canBuy(sp.id).ok) b.do({ type: 'buyAnimal', species: sp.id, sex: a.sex === 'm' ? 'f' : 'm', x: a.x, y: a.y }); }
  else if (key === 'enrichment') { const toy = likedToys(sp.id).find(d => s.unlocked(BUILDINGS[d]) && !inside.has(d)); if (toy) furnish(b, e, null, [], [toy]); }
  return s.state.money < was;
}

/** Barriers a species cannot get past, with some wear allowed for. */
export function holding(s: Sim, list: SpeciesId[]): BarrierId[] {
  return BARRIER_IDS.filter(b => {
    const d = BARRIERS[b];
    if (d.tank || !s.unlocked(d) || s.scenario.noBarriers?.includes(b)) return false;
    return list.every(id => { const a = SPECIES[id]; return a.jump <= d.height && (a.force * 1.15 <= d.strength || d.strength >= 100) && !(a.climbs && d.climbable && d.height < 4); });
  });
}
const winters = (s: Sim) => s.state.climate === 'continental' || s.state.climate === 'temperate' || s.state.climate === 'coastal';

export interface Design { party: Party[]; w: number; h: number; tiles: number; ground: [TerrainId, number][]; front: BarrierId; back: BarrierId; shelter: BuildingId[]; toys: BuildingId[]; plants: { def: PropId; n: number }[]; rocks: { def: PropId; n: number } | null; relief: number; tank: boolean; cost: number; pull: number }
/** What a good yard for these animals would be, and what it would cost. Null when it cannot be built yet. */
export function design(s: Sim, depth: number, party: Party[], frugal = false): Design | null {
  const lead = SPECIES[party[0].species], defs = party.map(p => SPECIES[p.species]), tank = lead.water === 'aquatic';
  if (defs.some(d => !s.canBuy(d.id).ok)) return null;
  const need = party.reduce((n, p, i) => n + (i ? 0.5 : 1) * (SPECIES[p.species].space + SPECIES[p.species].spaceEach * (p.n - 1)), 0) * 1.04;
  // Deep enough that the back row is out of reach of the walk.
  const h = Math.max(4, Math.min(depth, Math.max(Math.round(Math.sqrt(need * 0.75)), Math.ceil(Math.max(...defs.map(d => d.flight)) * 0.9) + 1))), w = Math.max(4, Math.ceil(need / h)), tiles = w * h;
  let front: BarrierId = 'tank_glass', back: BarrierId = 'tank_glass';
  if (!tank) {
    const ok = holding(s, defs.map(d => d.id));
    if (!ok.length) return null;
    const flight = Math.max(...defs.map(d => d.flight * (isShy(d.id) ? 1 : 0.33)));
    const good = (b: BarrierId) => BARRIERS[b].view * 1.2 - BARRIERS[b].expose * 0.16 * flight - BARRIERS[b].cost * (frugal ? 0.02 : 0.009);
    front = ok.reduce((a, b) => (good(b) > good(a) ? b : a));
    if (BARRIERS[front].view < 0.4) return null;      // nothing that holds them can be seen through
    back = ok.reduce((a, b) => (BARRIERS[b].cost < BARRIERS[a].cost ? b : a));
  } else if (!s.unlocked(BARRIERS.tank_glass)) return null;
  const count = (share: number) => Math.round(share * tiles), ground = (Object.entries(lead.terrain) as [TerrainId, number][]).map(([t, v]): [TerrainId, number] => [t, lead.water === 'drink' && TERRAIN[t].water ? Math.max(1, count(v)) : count(v)]);
  // Shelter: warm where the winter needs it, otherwise whatever is cheapest.
  const warm = defs.some(d => !d.coldHardy) && winters(s) && !tank, shelter: BuildingId[] = [];
  const kinds = lead.shelter, units = sum(party.map(p => SPECIES[p.species].shelter.length ? p.n * shelterUnits(SPECIES[p.species]) : 0));
  const roofs = (Object.keys(BUILDINGS) as BuildingId[]).filter(b => BUILDINGS[b].shelter && s.unlocked(BUILDINGS[b]) && (warm ? ['heated', 'great'].includes(BUILDINGS[b].shelter!) : kinds.includes(BUILDINGS[b].shelter!))).sort((a, b) => BUILDINGS[a].cost - BUILDINGS[b].cost);
  if (warm && !roofs.length) return null;
  if (roofs.length && kinds.length) for (let have = 0; have < units && shelter.length < 3; have += BUILDINGS[roofs[0]].capacity!) shelter.push(roofs[0]);
  const toys = likedToys(lead.id).filter(b => s.unlocked(BUILDINGS[b])).sort((a, b) => BUILDINGS[a].cost - BUILDINGS[b].cost).slice(0, 3);
  const grows = PROP_IDS.map(p => PROPS[p]).filter(p => s.unlocked(p) && p.kind !== 'garden' && (p.biomes.includes(lead.biome) || (tank && lead.biome === 'polar' && p.biomes.includes('coast'))) && (tank ? p.needs === 'tank' || (p.needs === 'any' && p.kind === 'rock') : (p.needs ?? 'land') === 'land' || p.needs === 'any'));
  const green = grows.filter(p => p.kind !== 'rock' && leafOf(p) > 0).sort((a, b) => leafOf(b) / b.cost - leafOf(a) / a.cost), stone = grows.filter(p => p.kind === 'rock').sort((a, b) => a.cost / a.size - b.cost / b.size)[0];
  const plants: Design['plants'] = []; let cover = idealLeaf(lead) * tiles;
  if (green.length && cover > 0) {
    const shady = defs.some(d => !d.heatHardy) ? green.filter(p => p.shade >= 0.6 && p.size === 1).sort((a, b) => a.cost - b.cost)[0] : undefined;
    if (shady) { const n = Math.min(Math.ceil(0.2 * tiles / (shady.shade * 0.6)), Math.floor(cover / leafOf(shady))); if (n > 0) { plants.push({ def: shady.id, n }); cover -= n * leafOf(shady); } }
    for (const [k, p] of green.slice(0, 2).entries()) { const n = Math.round(cover * (k ? 1 : 0.6) / leafOf(p)); if (n > 0) { plants.push({ def: p.id, n }); cover -= n * leafOf(p); } }
  }
  const rocks = lead.rocks > 0 && stone ? { def: stone.id, n: Math.ceil(Math.max(1, lead.rocks * tiles / 10) / stone.size) } : null, relief = tank ? 0 : Math.min(3, Math.ceil(lead.relief));
  const cost = sum(ground.map(([t, n]) => n * TERRAIN[t].cost)) + w * BARRIERS[front].cost + (w + 2 * h) * BARRIERS[back].cost + sum([...shelter, ...toys].map(b => BUILDINGS[b].cost)) + sum(plants.map(p => p.n * PROPS[p.def].cost)) + (rocks ? rocks.n * PROPS[rocks.def].cost : 0)
    + relief * 60 + sum(party.map(p => p.n * SPECIES[p.species].cost)) + (w + 6) * PATHS.gravel.cost + w * 7 + (tank ? 400 : 0);
  return { party, w, h, tiles, ground, front, back, shelter, toys, plants, rocks, relief, tank, cost, pull: sum(defs.map(d => d.popularity)) / 100 };
}

export function build(b: Builder, d: Design): Exhibit | null {
  const spot = b.plot(d.w, d.h), s = b.s, W = b.w;
  if (!spot) return null;
  const { lot, street } = spot, { x, y, w, h, front } = lot, tiles = b.box(x, y, w, h), strip = b.box(x, front === 's' ? y + h : y - 1, w, 1);
  b.do({ type: 'bulldoze', tiles: [...tiles, ...strip], what: 'props' });
  const heights = tiles.map(t => W.heights[t + Math.floor(t / W.w)]), level = heights.sort((p, q) => p - q)[heights.length >> 1];
  b.do({ type: 'sculpt', tiles: [...tiles, ...strip], op: 'level', level });
  b.pave(b.reach(street, x, x + w - 1));
  const back = (k: number) => (front === 's' ? y + k : y + h - 1 - k);                  // row k from the back fence
  if (d.relief) { const mound = b.box(x, front === 's' ? y : y + h - 2, 2, 2); for (let k = 0; k < d.relief; k++) b.do({ type: 'sculpt', tiles: mound, op: 'raise' }); }
  const flat = (t: number) => { const i = t + Math.floor(t / W.w), l = W.heights[i]; return W.heights[i + 1] === l && W.heights[i + W.w + 1] === l && W.heights[i + W.w + 2] === l; };
  const mx = x + w * 0.62, my = y + h / 2, order = [...tiles].sort((p, q) => (flat(q) ? 1 : 0) - (flat(p) ? 1 : 0) || Math.hypot(p % W.w + 0.5 - mx, Math.floor(p / W.w) + 0.5 - my) - Math.hypot(q % W.w + 0.5 - mx, Math.floor(q / W.w) + 0.5 - my));
  // Keep the back corner by the shelter dry.
  const dry = new Set(b.box(x + 2, front === 's' ? y : y + h - 2, Math.min(w - 2, 5), 2)), wetFirst = [...d.ground].sort((p, q) => (TERRAIN[q[0]].water ? 1 : 0) - (TERRAIN[p[0]].water ? 1 : 0) || p[1] - q[1]);
  let pool = [...order.filter(t => !dry.has(t)), ...order.filter(t => dry.has(t))];
  for (const [k, [t, n]] of wetFirst.entries()) { const take = k === wetFirst.length - 1 ? pool : pool.slice(0, n); pool = pool.slice(take.length); if (take.length) b.do({ type: 'terrain', tiles: take, terrain: t }); }
  const all = b.rim(x, y, w, h), face = new Set(Array.from({ length: w }, (_, i) => hEdge(W, x + i, front === 's' ? y + h : y)));
  b.do({ type: 'barrier', edges: all.filter(e => !face.has(e)), barrier: d.back });
  b.do({ type: 'barrier', edges: [...face], barrier: d.front });
  const ex = s.d.byId.exhibit(s.d.exhibitAt[tiles[0]]);
  if (!ex) return null;
  furnish(b, ex, lot, d.shelter, d.toys);
  const spots = [...tiles].filter(t => !s.d.buildingAt[t]).sort((p, q) => Math.abs(Math.floor(p / W.w) - back(0)) - Math.abs(Math.floor(q / W.w) - back(0)) || (p * 7919) % 13 - (q * 7919) % 13);
  const rows = spots.slice(0, Math.max(6, Math.ceil(spots.length * 0.55)));
  let k = 0; const items: { def: PropId; x: number; y: number }[] = [];
  for (const p of [...d.plants, ...(d.rocks ? [d.rocks] : [])]) for (let i = 0; i < p.n; i++) { const t = rows[k++ % rows.length]; items.push({ def: p.def, x: t % W.w + 0.25 + 0.5 * (k % 2), y: Math.floor(t / W.w) + 0.25 + 0.5 * ((k >> 1) % 2) }); }
  if (items.length) b.do({ type: 'prop', items });
  if (d.tank) { const at = { x: x + w / 2, y: y + h / 2 }; if (!s.state.buildings.some(f => f.def === 'filtration_plant' && Math.hypot(f.x + 1 - at.x, f.y - at.y) < 9)) { const p = b.site('filtration_plant', at, 10); if (p) b.do({ type: 'building', def: 'filtration_plant', ...p }); } }
  b.do({ type: 'prop', items: strip.filter((_, i) => i % 2 === 0).map(t => ({ def: 'flower_bed', x: t % W.w + 0.5, y: Math.floor(t / W.w) + 0.5 })) });
  for (const t of strip) b.kept.add(t);
  for (const p of d.party) for (let i = 0; i < p.n; i++) b.do({ type: 'buyAnimal', species: p.species, sex: i === 0 && p.n > 1 || i === 4 ? 'm' : 'f', x: x + w / 2 + (i % 3) - 1, y: y + h / 2 + (Math.floor(i / 3) % 3) - 1 });
  return ex;
}
/** Put shelters and toys on clear ground, toward the back. */
export function furnish(b: Builder, ex: Exhibit, lot: Lot | null, shelter: BuildingId[], toys: BuildingId[]): void {
  const W = b.w, s = b.s, rows = ex.tiles.map(t => Math.floor(t / W.w)), far = lot?.front === 'n' ? Math.max(...rows) : Math.min(...rows);
  const order = [...ex.tiles].sort((p, q) => Math.abs(Math.floor(p / W.w) - far) - Math.abs(Math.floor(q / W.w) - far) || p - q);
  for (const def of [...shelter, ...toys]) {
    const [fw, fd] = footprint(BUILDINGS[def], 0), all = shelter.includes(def) ? order : [...order].reverse();
    for (const t of all) {
      const x = t % W.w, y = Math.floor(t / W.w), foot = b.box(x, y, fw, fd);
      if (foot.length < fw * fd || !foot.every(q => ex.tiles.includes(q) && !s.d.buildingAt[q] && (!b.wet(q) || ex.tank))) continue;
      if (b.do({ type: 'building', def, x, y, rot: 0 }).ok) break;
      if (!s.preview({ type: 'building', def, x, y, rot: 0 }).ok && s.state.money < BUILDINGS[def].cost) break;
    }
  }
}

/* ------------------------------------------------------------------ the careful player */
/** `share` names animals to house together where land is short, the hardest to please first. */
export interface Style { wish?: SpeciesId[]; must?: Party[]; research?: string[]; reserve?: number; save?: number; most?: number; price?: number; dig?: SpeciesId[]; ads?: boolean; hurry?: boolean; only?: (id: SpeciesId) => boolean; share?: SpeciesId[][]; opening?: (p: Careful) => void; monthly?: (p: Careful) => void }
const ROOMY = 16;                       // exhibits a map holds with room to spare for a large one
export class Careful {
  b: Builder; log: string[] = []; built = 0;
  constructor(readonly s: Sim, readonly style: Style = {}) { this.b = new Builder(s); style.opening?.(this); }
  get st() { return this.s.state; }
  do(c: Command) { return this.s.apply(c); }
  /** Last month's running result, building and buying left out. */
  running() { const m = this.st.history.at(-1); return m ? m.income - m.expense - (m.ledger.construction ?? 0) - (m.ledger.animals ?? 0) - (m.ledger.expeditions ?? 0) : 0; }
  count(def: BuildingId) { return this.st.buildings.filter(x => x.def === def).length; }
  staff(role: StaffRole, n: number) { const have = this.st.staff.filter(p => p.role === role); const { x, y } = this.st.entrance; for (let i = have.length; i < n; i++) this.do({ type: 'hire', role, x, y: y - 2 }); for (let i = n; i < have.length; i++) this.do({ type: 'fire', id: have[have.length - 1 - (i - n)].id }); }
  /** Put one up where the next nearest of its kind is farthest off. */
  serve(def: BuildingId): boolean {
    const w = this.b.w, d = BUILDINGS[def], same = this.st.buildings.filter(x => BUILDINGS[x.def].role === d.role && x.def !== 'entrance');
    if (this.st.money < d.cost + 300 || !this.s.unlocked(d)) return false;
    let at = { x: this.b.ax, y: this.st.entrance.y - 5 }, top = -1;
    for (let t = 0; t < w.path.length; t++) if (w.path[t]) { const x = t % w.w, y = Math.floor(t / w.w), near = Math.min(14, ...same.map(q => Math.hypot(q.x - x, q.y - y))) - 0.25 * Math.abs(x - this.b.ax); if (near > top) { top = near; at = { x, y }; } }
    if (d.onPath) { for (const t of this.walks()) { const x = t % w.w, y = Math.floor(t / w.w); if (Math.hypot(x - at.x, y - at.y) < 4 && this.do({ type: 'building', def, x, y, rot: 0 }).ok) return true; } return false; }
    const p = this.b.site(def, at);
    return !!p && this.do({ type: 'building', def, ...p }).ok;
  }
  walks() { const w = this.b.w, out: number[] = []; for (let t = 0; t < w.path.length; t++) if (w.path[t] && !this.s.d.buildingAt[t]) out.push(t); return out; }
  yards() { return this.st.exhibits.filter(e => this.s.d.animalsIn(e.id).length); }
  species() { return new Set(this.st.animals.filter(a => a.exhibit).map(a => a.species)); }
  goal(kind: string) { return this.s.scenario.goals.find(g => g.kind === kind); }

  /** How many of a kind the goals name. */
  asked(id: SpeciesId) { return Math.max(0, ...this.s.scenario.goals.filter(g => g.kind === 'have_species' && g.species === id).map(g => g.count ?? g.target)); }
  /** Company for animals the goals want more of, and somebody for an exhibit that stands empty. */
  stock(): void {
    const s = this.s, keep = this.style.reserve ?? 1200, w = this.b.w;
    for (const g of s.scenario.goals) {
      const id = g.species;
      if (g.kind !== 'have_species' || !id || !s.canBuy(id).ok) continue;
      const sp = SPECIES[id], here = this.st.animals.filter(a => a.exhibit && a.species === id), held = holding(s, [id]);
      const empty = this.st.exhibits.filter(e => !s.d.animalsIn(e.id).length && e.tank === (sp.water === 'aquatic') && e.tiles.length >= sp.space && held.includes(BARRIER_IDS[w.barrier[hEdge(w, e.tiles[0] % w.w, Math.floor(e.tiles[0] / w.w))] - 1]));
      const home = here.length ? s.d.byId.exhibit(here[0].exhibit) : empty[0];
      if (!home) {
        // Somebody lives in the only place that would do, and there is no room for another? Then they move out.
        const fit = this.st.exhibits.filter(e => { const l = s.d.animalsIn(e.id); return l.length > 0 && !l.some(a => this.asked(a.species)) && e.tank === (sp.water === 'aquatic') && e.tiles.length >= sp.space && held.includes(BARRIER_IDS[w.barrier[hEdge(w, e.tiles[0] % w.w, Math.floor(e.tiles[0] / w.w))] - 1]); }), d = fit.length ? design(s, this.b.depth, [{ species: id, n: Math.max(1, this.asked(id)) }]) : null;
        if (fit.length && (!d || !this.b.plot(d.w, d.h))) for (const a of s.d.animalsIn(fit[0].id)) this.do({ type: 'transferAnimal', id: a.id });
        continue;
      }
      for (let n = here.length; n < this.asked(id) && this.st.money > sp.cost + keep; n++) {
        const t = home.tiles[(home.tiles.length >> 1) + n], males = here.filter(a => a.sex === 'm').length;
        if (!this.do({ type: 'buyAnimal', species: id, sex: males ? 'f' : n ? 'm' : 'f', x: t % w.w + 0.5, y: Math.floor(t / w.w) + 0.5 }).ok) break;
        here.push(this.st.animals.at(-1)!);
      }
    }
  }

  /** The next yard worth having: what the goals need first, then whatever pulls most for its price. */
  next(budget: number): Design | null {
    const have = this.species(), st = this.style, size = (id: SpeciesId): Party => { const d = SPECIES[id]; return { species: id, n: d.groupMax === 1 ? 1 : Math.max(d.groupMin, Math.min(2, d.groupMax)) }; };
    // Three dinosaurs can cost a year's takings. While that is out of reach, a small yard now brings it nearer.
    const far = (d: Design) => d.cost > budget + 9 * Math.max(0, this.running());
    for (const p of st.must ?? []) if (!have.has(p.species)) { const d = design(this.s, this.b.depth, [p]); if (d && this.b.plot(d.w, d.h)) { if (!far(d)) return d; budget = Math.min(budget, d.cost * 0.12); } }
    for (const id of st.wish ?? []) if (!have.has(id)) { const d = design(this.s, this.b.depth, [size(id)]); if (d && this.b.plot(d.w, d.h)) return d; }
    for (const id of askedFor(this.st.letters)) if (!have.has(id) && st.only?.(id) !== false) { const d = design(this.s, this.b.depth, [size(id)]); if (d && d.cost <= budget && this.b.plot(d.w, d.h)) return d; }
    let best: Design | null = null, top = 0;
    for (const id of SPECIES_IDS) {
      if (have.has(id) || st.only?.(id) === false) continue;
      const mates = st.share?.find(g => g.includes(id))?.filter(q => !have.has(q) && this.s.canBuy(q).ok) ?? [id], d = design(this.s, this.b.depth, mates.map(size));
      if (!d || d.cost > budget || (SPECIES[id].water === 'aquatic' && !this.species().size)) continue;
      const v = d.pull / (d.cost + 2500 + 40 * SPECIES[id].foodCost * d.party[0].n);
      if (v > top && this.b.plot(d.w, d.h)) { top = v; best = d; }
    }
    return best;
  }
  month(): void {
    const st = this.st, last = st.history.at(-1), yards = this.yards(), land = yards.filter(e => !e.tank), tanks = yards.length - land.length, visitors = last?.guests ?? 0;
    this.do({ type: 'setAdmission', price: Math.round(fairPrice(this.s) * (this.style.price ?? 1.05) * 20) / 20 });
    this.style.monthly?.(this);
    answerPost(this.b, true, yards.length < (this.style.most ?? 40) && (this.style.must ?? []).every(p => this.species().has(p.species)));
    // People. One keeper to three or four yards, somebody with a broom once there are crowds, a vet when there is a collection to lose.
    if (yards.length) {
      const hungry = st.animals.some(a => a.hunger < 30) || land.some(e => e.dirt > 60);
      const keepers = Math.max(1, Math.ceil(land.length / 3.5) + (hungry && st.staff.filter(p => p.role === 'keeper').length <= land.length / 3 ? 1 : 0));
      if (land.length) this.staff('keeper', keepers);
      if (tanks) this.staff('aquarist', Math.ceil(tanks / 3));
      this.staff('groundskeeper', visitors > 220 || yards.length >= 3 ? 1 + Math.floor(visitors / 900) : 0);
      const named = this.s.scenario.goals.map(g => g.species);       // an animal the board asked for by name is not left to get better by itself
      this.staff('vet', yards.length >= 6 || st.animals.some(a => a.sick && (st.money > 1500 || named.includes(a.species))) ? 1 : 0);
      this.staff('educator', this.goal('education') ? 1 + (visitors > 500 ? 1 : 0) : visitors > 500 || taken(this.b, 'learning') ? 1 : 0);
    }
    this.fix(visitors);
    this.expeditions();
    this.better();
    this.study();
    this.sell();
    this.bank();
    this.stock();
    for (let k = 0; k < 3 && this.grow(); k++);
  }
  /** Read the complaints and deal with the loudest. */
  fix(visitors: number): void {
    const said = opinion(this.s), parties = Math.max(8, visitors / 2.9), loud = (re: RegExp) => sum(said.filter(o => o.tone < 0 && re.test(o.text)).map(o => o.count)) / parties;
    if (!this.yards().length) return;
    if (!this.count('snack_kiosk')) this.serve('snack_kiosk');
    if (!this.count('restroom')) this.serve('restroom');
    if (visitors > 90 && !this.count('soda_fountain')) this.serve('soda_fountain');
    if (loud(/Nowhere to buy food|line at the hot dog/) > 0.05) this.serve(this.s.unlocked(BUILDINGS.cafeteria) && !this.count('cafeteria') && this.st.money > 6000 ? 'cafeteria' : 'snack_kiosk');
    if (loud(/Nowhere to get a drink|line at the drink/) > 0.05) this.serve('soda_fountain');
    if (loud(/restroom/) > 0.05) this.serve('restroom');
    if (loud(/Nowhere to sit/) > 0.03 || !this.count('bench')) for (let i = 0; i < 3; i++) this.serve('bench');
    if (loud(/Litter/) > 0.06 || !this.count('bin')) for (let i = 0; i < 3; i++) this.serve('bin');
    if (loud(/paths look bare/) > 0.1) for (const t of this.walks().filter((_, i) => i % 9 === 0)) this.do({ type: 'prop', items: [{ def: 'flower_bed', x: t % this.b.w.w + 1.5, y: Math.floor(t / this.b.w.w) + 0.5 }] });
    if (visitors > 350) for (const def of ['gift_shop', 'balloon_cart', 'ice_cream_cart', 'info_booth'] as const) if (this.s.unlocked(BUILDINGS[def]) && !this.count(def) && this.st.money > BUILDINGS[def].cost + 1200) { this.serve(def); break; }
    if (this.goal('education')) for (const def of ['info_booth', 'education_pavilion', 'amphitheater'] as const) if (this.s.unlocked(BUILDINGS[def]) && !this.count(def) && (this.style.must ?? []).every(p => this.species().has(p.species)) && this.st.money > BUILDINGS[def].cost + 1500) { this.serve(def); break; }
    if (visitors > 900 && this.s.unlocked(BUILDINGS.carousel) && !this.count('carousel') && this.st.money > 8000) this.serve('carousel');
  }
  /** Go round with the notes, worst yard first, and spend what can be spared on putting things right. */
  better(): void {
    const till = Math.max(this.st.money - Math.max(120, (this.st.money - 200) * 0.5), 100);
    const mark = this.goal('exhibit_quality')?.target ?? 0;
    for (const e of [...this.yards()].sort((a, b) => a.quality - b.quality)) {
      // A yard the board would mark down is gone over until nothing in it is less than good.
      const herd = this.s.d.animalsIn(e.id), good = e.quality < mark + 3 ? 95 : 75;
      if (mean(herd.map(x => x.composure)) < 70) this.calm(e);
      for (const p of suitability(this.s, herd[0]).parts.filter(x => x.score < (x.key === 'enrichment' ? 99 : good)).sort((p, q) => (100 - q.score) * q.weight - (100 - p.score) * p.weight)) {
        if (this.st.money < till) return;
        mend(this.b, e, p.key, 2, p.advice);
      }
    }
  }
  /** A screen of clipped hedge between the walk and a nervous animal, every other tile. */
  calm(e: Exhibit): void {
    const w = this.b.w, d = this.s.d, items: { def: PropId; x: number; y: number }[] = [];
    for (const t of e.tiles) for (const q of [t - w.w, t + w.w, t - 1, t + 1]) if (!d.exhibitAt[q] && !w.path[q] && !d.buildingAt[q] && (q % 2 === 0)) items.push({ def: 'clipped_hedge', x: q % w.w + 0.3, y: Math.floor(q / w.w) + 0.3 });
    if (items.length) this.do({ type: 'prop', items });
    // Still on edge with the hedge in? Then a screen in place of the open fence.
    const sp = SPECIES[d.animalsIn(e.id)[0].species], screen = holding(this.s, [sp.id]).filter(b => BARRIERS[b].view >= 0.4 && BARRIERS[b].expose <= 0.55).sort((a, b) => BARRIERS[a].expose - BARRIERS[b].expose)[0], face = e.tiles.flatMap(t => [[t, t + w.w], [t - w.w, t]] as const).filter(([a, b]) => (d.exhibitAt[a] === e.id) !== (d.exhibitAt[b] === e.id)).map(([, b]) => hEdge(w, b % w.w, Math.floor(b / w.w)));
    if (screen && !items.length) this.do({ type: 'barrier', edges: face.filter(q => w.barrier[q] && BARRIERS[BARRIER_IDS[w.barrier[q] - 1]].view > 0.5), barrier: screen });
  }
  study(): void {
    const r = this.st.research, list = this.style.research ?? ['shelter_design', 'grasslands', 'souvenirs', 'menus', 'enrichment_1', 'natural_barriers', 'forest_floor', 'big_cats', 'cold_country', 'interpretation', 'amusements', 'members'];
    if (!r.active) { const n = list.find(id => !r.done.includes(id)); if (n) this.do({ type: 'research', node: n }); }
    const spare = this.st.money - (this.style.reserve ?? 1200), rate = this.running() - (this.st.history.at(-1)?.ledger.research ?? 0);
    const want = !r.active ? 0 : this.style.hurry ? (spare > 9000 || rate > 1800 ? 3 : spare > 3500 || rate > 900 ? 2 : spare > 500 ? 1 : 0) : rate > 2200 ? 3 : rate > 1000 && spare > 500 ? 2 : rate > 350 && spare > 800 || spare > 5000 ? 1 : 0;
    this.do({ type: 'setResearchBudget', level: want as 0 });
  }
  /** Keep a team in the field for whatever is wanted and not yet whole. */
  expeditions(): void {
    const st = this.st, wanted = (this.style.dig ?? []).filter(id => (st.fossils[id] ?? 0) < 100);
    if (!wanted.length || !this.s.unlocked(BUILDINGS.paleo_lab)) return;
    if (!this.count('paleo_lab')) { if (st.money > 8000) this.serve('paleo_lab'); if (!this.count('paleo_lab')) return; }
    for (const id of wanted) for (const d of DIGS.filter(x => x.yields[id]).sort((a, b) => b.yields[id]! / b.months - a.yields[id]! / a.months)) if (st.money > d.cost + 800 && this.do({ type: 'expedition', site: d.id }).ok) return;
  }
  /** Move animals on when the yard is full. */
  sell(): void {
    for (const e of this.yards()) {
      const herd = this.s.d.animalsIn(e.id), by = new Map<SpeciesId, Animal[]>();
      for (const a of herd) { const l = by.get(a.species); if (l) l.push(a); else by.set(a.species, [a]); }
      for (const [id, l] of by) {
        const sp = SPECIES[id], grown = l.filter(a => (this.st.tick - a.born) / (12 * TICKS_PER_MONTH) >= sp.maturity), room = Math.max(sp.groupMin, Math.floor((e.tiles.length - sp.space) / Math.max(1, sp.spaceEach)) + 1, 2), cap = Math.max(this.asked(id), Math.min(sp.groupMax, room, Math.max(2, sp.groupMin) + 1));
        const years = (a: Animal) => (this.st.tick - a.born) / (12 * TICKS_PER_MONTH), value = (a: Animal) => transferValue(this.s, a);
        const extra = grown.filter(a => a.dam !== 0 && !a.sick).sort((p, q) => value(q).points - value(p).points);
        for (const a of extra.slice(0, Math.max(0, grown.length - cap))) this.do({ type: 'transferAnimal', id: a.id });
        // A lodger that does not suit the yard goes somewhere that suits it, when the board counts every yard.
        if (by.size > 1 && this.goal('exhibit_quality') && suitability(this.s, l[0]).score < 60) { for (const a of l) this.do({ type: 'transferAnimal', id: a.id }); continue; }
        const marked = e.quality < (this.goal('exhibit_quality')?.target ?? 0) + 3;       // a crowded yard costs marks, whoever is in it
        // Young that will eat more than they will ever fetch go early, unless the zoo is in the business of breeding.
        if (!this.goal('conservation')) for (const a of l.filter(x => x.dam !== 0 && !x.sick && years(x) < sp.maturity).slice(0, Math.max(0, l.length - cap))) if (marked || (sp.maturity - years(a)) * 12 * sp.foodCost > Math.min(sp.cost * 0.5, sp.release * 12 + sp.popularity * 1.5) * 0.7) this.do({ type: 'transferAnimal', id: a.id });
      }
    }
  }
  bank(): void {
    const st = this.st, keep = this.style.reserve ?? 1200, g = this.goal('no_loan');
    if (st.loan > 0 && (st.money > keep + st.loan + 500 && this.enough() || (g ? this.enough() && this.built >= 3 : st.money > keep + 4000)) && st.money > keep + 500) this.do({ type: 'loan', amount: -Math.floor(Math.min(st.loan, st.money - keep)) });
    const guests = this.goal('guests_month'), seen = st.history.at(-1)?.guests ?? 0;
    const level = guests && seen > guests.target * 0.72 && seen < guests.target && st.money > 2000 ? 3 : seen > 1300 ? 3 : seen > 650 ? 2 : 0;
    this.do({ type: 'setMarketing', level: level as 0 });
  }
  /** Does the zoo still need more, or is it time to save? */
  enough(): boolean {
    const g = this.s.scenario.goals, left = g.filter(x => !goalProgress(this.s, x).done);
    return left.length > 0 && left.every(x => ['money', 'no_loan', 'animal_happiness', 'composure', 'exhibit_quality', 'guest_happiness', 'education'].includes(x.kind));
  }
  /** Money kept back for an animal the goals name and nobody can sell us yet. */
  promised(): number {
    const st = this.st, soon = (id: SpeciesId) => (SPECIES[id].group === 'prehistoric' ? (st.fossils[id] ?? 0) >= 60 && (st.fossils[id] ?? 0) < 100 : !this.s.canBuy(id).ok);
    return (this.style.must ?? []).some(p => !this.species().has(p.species) && soon(p.species)) ? this.style.save ?? 0 : 0;
  }
  grow(): boolean {
    // What can be paid for today, or by the end of next season if the money is coming in.
    const st = this.st, keep = this.promised() + (this.style.reserve ?? 1200) + Math.max(0, -this.running()) * 3 + 60 * this.yards().length, d = this.next(st.money - keep + Math.max(400, this.running() * 3));
    if (!d || this.yards().length >= (this.style.most ?? 40)) return false;
    if (this.enough() && this.built >= 3 && this.running() > 300) return false;
    // Land runs out before money does. While an animal the goals name is still to come, the last of it is kept for that one.
    const owed = (this.style.must ?? []).filter(p => !this.species().has(p.species)).map(p => p.species);
    if (owed.length && this.yards().length >= ROOMY && !d.party.some(p => owed.includes(p.species))) return false;
    if (st.money < d.cost * 1.08 + keep) return false;
    const before = st.money, ex = build(this.b, d);
    this.built++;
    this.log.push(`m${Math.floor(st.tick / 600)} ${d.party.map(p => `${p.n} ${p.species}`).join('+')} est ${Math.round(d.cost)} paid ${Math.round(before - st.money)} ${ex ? '' : 'FAILED'}`);
    if (!ex) return false;
    const w = this.b.w, mid = ex.tiles[0] % w.w + d.w / 2, street = this.walks().filter(t => Math.abs(t % w.w - mid) < d.w / 2 && Math.abs(Math.floor(t / w.w) - Math.floor(ex.tiles[0] / w.w)) < d.h + 3);
    for (const [i, def] of [[0, 'bench'], [street.length >> 1, 'bin']] as const) if (street[i] !== undefined) this.do({ type: 'building', def, x: street[i] % w.w, y: Math.floor(street[i] / w.w), rot: 0 });
    return true;
  }
}
