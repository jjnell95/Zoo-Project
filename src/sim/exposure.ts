import { affectsExposure, screenedHut } from '../content/buildings.ts';
// How hard the crowd presses on each animal, and how well the crowd sees it. Most animals hardly mind people. A few are shy.
// Both questions walk the same line between two points, through barriers and planting.
import type { Sim, Animal, GuestGroup, Sighting, SpeciesId } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, SPECIES } from '../content/index.ts';
import { clamp, footprint, hEdge, vEdge } from '../core/grid.ts';
import { perSim } from './animal-memory.ts';
import { spoken } from './animal-names.ts';

export const SIGHT = 7;                 // tiles. Nobody farther off matters, either way
/** Tiles farther than that at which a large animal can still be made out: three for an elephant, five for a Tyrannosaurus, none for a lion. */
export const carries = (size: number): number => clamp((size - 0.5) * 3, 0, 5);
const DECK_BONUS = 3;
const PRESS = 0.6;                      // turns summed pressure into the 0..100 scale. One group of three on the rail is about 60
const THRONG = 0.6;                     // the tenth group along a rail frightens less than the first did
const EDGE = 1.5;                       // how suddenly people start to matter once inside the flight distance
const BLIND = 0.03;                     // what gets out of a viewing blind. An eighth of the usual pressure, once it is on the scale
const CROWD = Array.from({ length: 13 }, (_, n) => n ** 0.7);
const VIEW = [1, ...BARRIER_IDS.map(b => BARRIERS[b].view)];
const EXPOSE = [1, ...BARRIER_IDS.map(b => BARRIERS[b].expose)];
const SMOOTH = 3;                       // exposure closes a third of the gap each time it is sampled

/* ------------------------------------------------------------------ the line */
/** Result of the last cast(). One shared record keeps thousands of casts a second free of garbage. */
export const line = { view: 1, expose: 1, planting: 0 };
/** Walk the tiles from a guest to an animal. Barriers multiply view and expose, planting between the two ends adds up. */
export function cast(s: Sim, gx: number, gy: number, ax: number, ay: number): void {
  const w = s.state.world, tall = s.d.tall, cover = s.d.cover, barrier = w.barrier;
  let x = Math.floor(gx), y = Math.floor(gy);
  const ex = Math.floor(ax), ey = Math.floor(ay), dx = ax - gx, dy = ay - gy;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const stepX = dx ? Math.abs(1 / dx) : Infinity, stepY = dy ? Math.abs(1 / dy) : Infinity;
  let nextX = dx ? (sx > 0 ? x + 1 - gx : gx - x) * stepX : Infinity, nextY = dy ? (sy > 0 ? y + 1 - gy : gy - y) * stepY : Infinity;
  let view = 1, expose = 1, open = 1;
  for (let guard = 0; (x !== ex || y !== ey) && guard < 40; guard++) {
    let edge: number;
    // At an exact tie the end tile decides the axis, so rounding never walks past it.
    if (y === ey || (x !== ex && nextX < nextY)) { edge = vEdge(w, sx > 0 ? x + 1 : x, y); x += sx; nextX += stepX; }
    else { edge = hEdge(w, x, sy > 0 ? y + 1 : y); y += sy; nextY += stepY; }
    const b = barrier[edge];
    if (b) { view *= VIEW[b]; expose *= EXPOSE[b]; }
    if (x === ex && y === ey) break;
    if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue;
    // Low planting hides legs and bodies, not heads, so cover on the way counts for less than height does.
    const i = y * w.w + x, block = Math.max(tall[i], cover[i] * 0.55);
    if (block > 0) open *= 1 - 0.85 * block;
  }
  line.view = view; line.expose = expose; line.planting = 1 - open;
}

/* ------------------------------------------------------------------ blinds and decks */
interface Post { x: number; y: number; r2: number }
interface Posts { stamp: number; blinds: Post[]; decks: Post[] }
const postCache = perSim<Posts>(() => ({ stamp: -1, blinds: [], decks: [] }));
/** Only those that are open. Opening or closing one counts as building (`setOpen`), so the stamp notices. */
function posts(s: Sim): Posts {
  const c = postCache(s), v = s.d.versions.buildings;
  if (c.stamp === v) return c;
  c.stamp = v; c.blinds = []; c.decks = [];
  for (const b of s.state.buildings) {
    if (!b.open || !affectsExposure(b.def)) continue;
    const def = BUILDINGS[b.def], [fw, fd] = footprint(def, b.rot), r = def.radius ?? 1.6;
    (screenedHut(b.def) ? c.blinds : c.decks).push({ x: b.x + fw / 2, y: b.y + fd / 2, r2: r * r });
  }
  return c;
}
function near(list: Post[], x: number, y: number): boolean {
  for (const p of list) { const dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy <= p.r2) return true; }
  return false;
}

/* ------------------------------------------------------------------ pressure */
const tileOf = (s: Sim, x: number, y: number) => {
  const w = s.state.world;
  return clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1);
};
/** The few that need a private corner. Everybody else takes a crowd for granted. Kept as words, so a species can be listed before it is in the catalog. */
const SHY = new Set<string>(['okapi', 'snow_leopard', 'red_panda', 'giant_anteater', 'gorilla', 'giant_panda', 'leopard', 'clouded_leopard', 'thylacine', 'pallas_cat']);
export const isShy = (id: SpeciesId): boolean => SHY.has(id);
const USED_TO_US = 0.33;                // share of its flight distance that an ordinary zoo animal still keeps
/** People mean less to an animal that sits above their heads. */
const HIGH = 0.6;
/** Flight distance today: the species' own, much less for one that is not shy, less for a bold animal, less for one that has got used to guests. */
export const flightOf = (a: Animal) => SPECIES[a.species].flight * (SHY.has(a.species) ? 1 : USED_TO_US) * (1.35 - 0.7 * a.bold) * (1 - 0.4 * a.habit) * (a.aloft ? HIGH : 1);
const crowd = (g: GuestGroup) => CROWD[Math.min(g.members.length, CROWD.length - 1)];
/** Pressure of one group on something at (x,y) with this flight distance. */
function pressure(s: Sim, g: GuestGroup, blinds: Post[], x: number, y: number, flight: number, coverHere: number): number {
  const reach = flight < SIGHT ? flight : SIGHT, dx = g.x - x, dy = g.y - y;
  if (dx > reach || dx < -reach || dy > reach || dy < -reach) return 0;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= reach) return 0;
  cast(s, g.x, g.y, x, y);
  const cover = Math.min(1, coverHere + line.planting);
  const p = crowd(g) * (1 - (d / flight) ** EDGE) * line.expose * (1 - 0.85 * cover);
  return blinds.length && near(blinds, g.x, g.y) ? p * BLIND : p;
}
const scale = (sum: number) => 100 * (1 - Math.exp(-PRESS * sum ** THRONG));
/** Pressure 0..100 that an animal with this flight distance would feel at a point. Used to pick hiding places. */
export function pressureAt(s: Sim, x: number, y: number, flight: number, groups: readonly GuestGroup[] = s.state.guests): number {
  const blinds = posts(s).blinds, here = s.d.cover[tileOf(s, x, y)];
  let sum = 0;
  for (const g of groups) sum += pressure(s, g, blinds, x, y, flight, here);
  return scale(sum);
}

/** The same from a single family of three standing at `from`, if nobody else were about. For telling whether a place is quiet whoever comes by. */
export function familyAt(s: Sim, from: { x: number; y: number }, x: number, y: number, flight: number): number {
  return scale(pressure(s, { x: from.x, y: from.y, members: FAMILY } as GuestGroup, posts(s).blinds, x, y, flight, s.d.cover[tileOf(s, x, y)]));
}
const FAMILY: GuestGroup['members'] = [{ kind: 'adult', look: 0 }, { kind: 'adult', look: 0 }, { kind: 'child', look: 0 }];

/** Who is pressing on this animal, strongest first. The amounts add up to the total. */
export function exposureOn(s: Sim, a: Animal): { total: number; flight: number; sources: { group: number; distance: number; amount: number }[] } {
  const flight = flightOf(a), blinds = posts(s).blinds, here = s.d.cover[tileOf(s, a.x, a.y)];
  const sources: { group: number; distance: number; amount: number }[] = [];
  let sum = 0;
  for (const g of s.state.guests) {
    const p = pressure(s, g, blinds, a.x, a.y, flight, here);
    if (p <= 0) continue;
    sum += p;
    sources.push({ group: g.id, distance: Math.hypot(g.x - a.x, g.y - a.y), amount: p });
  }
  const total = scale(sum);
  for (const x of sources) x.amount *= total / sum;
  sources.sort((p, q) => q.amount - p.amount || p.group - q.group);
  return { total, flight, sources };
}

// A square two sight ranges wide can see visitors from at most one
// extra half-square on each edge. Each visitor belongs to four such
// neighborhoods. Append in arrival order so pressure sums stay identical.
const SPAN = SIGHT * 2;
function nearbyCrowds(s: Sim) {
  const width = Math.ceil(s.state.world.w / SPAN) + 2; // pad the map edges
  const cells: GuestGroup[][] = [];
  for (const g of s.state.guests) {
    const i = Math.floor((g.y + SIGHT) / SPAN) * width + Math.floor((g.x + SIGHT) / SPAN);
    (cells[i] ??= []).push(g);
    (cells[i + 1] ??= []).push(g);
    (cells[i + width] ??= []).push(g);
    (cells[i + width + 1] ??= []).push(g);
  }
  return (a: Animal) => cells[(Math.floor(a.y / SPAN) + 1) * width + Math.floor(a.x / SPAN) + 1] ?? EMPTY;
}
const EMPTY: readonly GuestGroup[] = [];

/** Exposure, composure and habit. Each animal is looked at every fifth tick, a fifth of them per tick. */
export function tickExposure(s: Sim): void {
  const { tick, animals } = s.state, immersed = s.state.research.done.includes('immersion') ? 1.25 : 1;
  const nearby = animals.length >= 50 && s.state.guests.length >= 20 ? nearbyCrowds(s) : undefined;
  for (const a of animals) {
    if ((tick + a.id) % 5) continue;
    const groups = nearby ? nearby(a) : s.state.guests;
    const now = a.sedated > tick || !groups.length ? 0 : pressureAt(s, a.x, a.y, flightOf(a), groups);
    a.exposure += (now - a.exposure) / SMOOTH;
    if (a.exposure < 0.01) a.exposure = 0;
    const calm = 100 - a.exposure, gap = calm - a.composure;
    // Nerves go in seconds and come back in half a minute, sooner behind something solid.
    const rate = gap < 0 ? 0.09 : 0.026 * (1 + 1.5 * s.d.cover[tileOf(s, a.x, a.y)]) * immersed;
    a.composure = clamp(a.composure + gap * rate, 0, 100);
    if (a.exposure > 5 && a.exposure < 40) a.habit = Math.min(1, a.habit + 0.0004);
  }
}

/* ------------------------------------------------------------------ what guests see */
/** What a guest standing at x,y can see now, clearest first. */
export function sightings(s: Sim, x: number, y: number,atRail=false): Sighting[] {
  const out: Sighting[] = [], p = posts(s), deck = atRail || p.decks.length > 0 && near(p.decks, x, y), range = SIGHT + (deck ? DECK_BONUS : 0);
  for (const h of herds(s)) {
    const most = range + h.far; if (h.x0 - x > most || x - h.x1 > most || h.y0 - y > most || y - h.y1 > most) continue;
    for (const a of h.animals) {
      const dx = a.x - x, dy = a.y - y, reach = range + carries(SPECIES[a.species].size);
      if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > reach) continue;
      // Cover only hides an animal that is using it. One at its ease in the same bushes shows most of itself.
      // Bulk carries: an elephant across the yard is a sight, a lemur is a rumor.
      const far = d / reach, fade = 1 - far * far * (0.75 - 0.4 * Math.min(1, SPECIES[a.species].size / 1.2));
      const cover = s.d.cover[tileOf(s, a.x, a.y)], best = fade * (a.act === 'hide' ? 0.35 * (1 - 0.8 * cover) : 1 - 0.45 * cover);
      if (best < 0.04) continue;
      cast(s, x, y, a.x, a.y);
      const clarity = best * line.view * (1 - line.planting * (deck ? 0.5 : 1));
      if (clarity >= 0.04) out.push({ animal: a, clarity, distance: d });
    }
  }
  return out.length > 1 ? out.sort((q, r) => r.clarity - q.clarity || q.animal.id - r.animal.id) : out;
}
/** What stands between guests and the residents of an exhibit, as things are now: they are too far off, there is planting on the line, or the fence is hard to see through. */
export function whyUnseen(s: Sim, exhibit: number, from: readonly number[]): 'far' | 'plants' | 'fence' | null {
  const herd = s.d.animalsIn(exhibit), w = s.state.world; let n = 0, far = 0, plants = 0, fence = 0;
  for (const t of from) for (const a of herd) {
    const x = t % w.w + 0.5, y = Math.floor(t / w.w) + 0.5; n++;
    if (Math.hypot(a.x - x, a.y - y) > SIGHT + carries(SPECIES[a.species].size)) { far++; continue; }
    cast(s, x, y, a.x, a.y); plants += line.planting; fence += 1 - line.view;
  }
  if (!n) return null; const near = Math.max(1, n - far); plants /= near; fence /= near;
  return far / n > 0.45 && far / n > plants ? 'far' : plants < 0.25 && fence < 0.35 ? null : worse(plants, fence);
}
/** Which of the two takes more of the view, planting or the fence. */
export const worse = (plants: number, fence: number): 'plants' | 'fence' => plants >= fence ? 'plants' : 'fence';
/** Residents grouped by exhibit with the box they currently occupy, built once a tick. */
interface Herd { id: number; x0: number; y0: number; x1: number; y1: number; far: number; animals: Animal[] }
interface Herds { tick: number; count: number; list: Herd[] }
const herdCache = perSim<Herds>(() => ({ tick: -1, count: -1, list: [] }));
function herds(s: Sim): Herd[] {
  const c = herdCache(s), { tick, animals } = s.state;
  if (c.tick === tick && c.count === animals.length) return c.list;
  c.tick = tick; c.count = animals.length; c.list = [];
  const byId = new Map<number, Herd>();
  for (const a of animals) {
    let h = byId.get(a.exhibit);
    if (!h) { h = { id: a.exhibit, x0: a.x, y0: a.y, x1: a.x, y1: a.y, far: 0, animals: [] }; byId.set(a.exhibit, h); c.list.push(h); }
    h.animals.push(a); h.far = Math.max(h.far, carries(SPECIES[a.species].size));
    // A little slack, because animals move between the first call of a tick and the last.
    h.x0 = Math.min(h.x0, a.x - 0.5); h.x1 = Math.max(h.x1, a.x + 0.5); h.y0 = Math.min(h.y0, a.y - 0.5); h.y1 = Math.max(h.y1, a.y + 0.5);
  }
  return c.list;
}

/* ------------------------------------------------------------------ the overlay */
const TYPICAL_FLIGHT = 5;
interface Reach { tiles: Int32Array; weight: Float32Array }
interface Field { stamp: string; reach: Map<number, Reach>; memory: Float32Array; seen: number }
const fieldCache = perSim<Field>(() => ({ stamp: '', reach: new Map(), memory: new Float32Array(0), seen: -1 }));
/** Share of a guest's presence on tile `from` that arrives at each tile around it. Fixed until something is built. */
function reachOf(s: Sim, from: number): Reach {
  const w = s.state.world, fx = from % w.w, fy = (from / w.w) | 0, r = Math.ceil(TYPICAL_FLIGHT), tiles: number[] = [], weight: number[] = [];
  for (let y = Math.max(0, fy - r); y <= Math.min(w.h - 1, fy + r); y++) for (let x = Math.max(0, fx - r); x <= Math.min(w.w - 1, fx + r); x++) {
    const d = Math.hypot(x - fx, y - fy);
    if (d >= TYPICAL_FLIGHT) continue;
    cast(s, fx + 0.5, fy + 0.5, x + 0.5, y + 0.5);
    const p = (1 - (d / TYPICAL_FLIGHT) ** EDGE) * line.expose * (1 - 0.85 * Math.min(1, s.d.cover[y * w.w + x] + line.planting));
    if (p > 0.01) { tiles.push(y * w.w + x); weight.push(p); }
  }
  return { tiles: Int32Array.from(tiles), weight: Float32Array.from(weight) };
}
/** Refresh d.exposure for the overlay. Called about once a second by the renderer while the overlay is on.
 *  Where people stood lately counts as much as where they stand now, so the picture shows habits and does not flicker. */
export function exposureField(s: Sim): void {
  const w = s.state.world, n = w.w * w.h, c = fieldCache(s), v = s.d.versions, out = s.d.exposure;
  const stamp = `${v.barriers}/${v.props}/${v.buildings}/${n}`;
  if (c.stamp !== stamp) { c.stamp = stamp; c.reach.clear(); }
  if (c.memory.length !== n) { c.memory = new Float32Array(n); c.seen = -1; }
  const first = c.seen < 0, now = new Float32Array(n), blinds = posts(s).blinds;
  for (const g of s.state.guests) now[tileOf(s, g.x, g.y)] += crowd(g) * (blinds.length && near(blinds, g.x, g.y) ? BLIND : 1);
  if (first || s.state.tick !== c.seen) {
    const fresh = first ? 1 : 0.12;
    for (let i = 0; i < n; i++) c.memory[i] += (now[i] - c.memory[i]) * fresh;
    c.seen = s.state.tick;
  }
  out.fill(0);
  for (let i = 0; i < n; i++) {
    const people = 0.4 * now[i] + 0.6 * c.memory[i];
    if (people < 0.02) continue;
    let r = c.reach.get(i);
    if (!r) { r = reachOf(s, i); c.reach.set(i, r); }
    for (let k = 0; k < r.tiles.length; k++) out[r.tiles[k]] += r.weight[k] * people;
  }
  for (let i = 0; i < n; i++) if (out[i]) out[i] = scale(out[i]) / 100;
}

/* ------------------------------------------------------------------ advice */
const SIDES = ['east', 'south', 'west', 'north'] as const;
export type Side = typeof SIDES[number];
/** Compass side a direction points to. */
export const sideOf = (dx: number, dy: number): Side => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north');
/** Which sides the crowd presses from, strongest first, with each side's share 0..1. */
export function pressedSides(s: Sim, a: Animal): { side: Side; share: number }[] {
  const { total, sources } = exposureOn(s, a), by = new Map<Side, number>();
  for (const x of sources) {
    const g = s.d.byId.group(x.group);
    if (g) { const k = sideOf(g.x - a.x, g.y - a.y); by.set(k, (by.get(k) ?? 0) + x.amount / total); }
  }
  return [...by].map(([side, share]) => ({ side, share })).sort((p, q) => q.share - p.share || SIDES.indexOf(p.side) - SIDES.indexOf(q.side));
}
/** One line on why an animal is nervous and what to do about it. Empty when it is calm, and always empty for the ones that are not shy,
 *  unless they are out of their exhibit. */
export function calmAdvice(s: Sim, a: Animal): string {
  if (a.composure >= 65 && a.exposure < 35) return '';
  const [one, many] = spoken(a.species), herd = s.state.animals.some(b => b !== a && b.exhibit === a.exhibit && b.species === a.species), who = herd ? `The ${many}` : `The ${one}`, are = herd ? 'are' : 'is';
  if (a.escaped) return `${a.name} is out! Get ${a.sex === 'm' ? 'him' : 'her'} back into an exhibit.`;
  if (!SHY.has(a.species)) return '';
  const ex = s.d.byId.exhibit(a.exhibit), sides = pressedSides(s, a).filter(x => x.share > 0.12);
  let refuge = 0;
  for (const t of ex?.tiles ?? []) refuge = Math.max(refuge, s.d.cover[t]);
  const bare = SPECIES[a.species].foliage < 0.15;      // at home among stones, and soon has more trees than it likes
  if (refuge < 0.4) return `${who} ${are} shy. Give ${herd ? 'them' : 'it'} ${bare ? '' : 'some thick plants or '}a shelter to hide in.`;
  if (sides.length >= 3) return `${who} ${are} shy, and guests look in from every side. Put a solid fence or a hedge along one or two of them.`;
  return `${who} ${are} shy. A bamboo fence${bare ? ' or a hedge' : ', a hedge or some trees'} between ${herd ? 'them' : 'it'} and the path would help.`;
}
