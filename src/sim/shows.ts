// The show stadium. Every few days the dolphins, orcas, sea lions or belugas of a tank nearby put on a show: the doors open, guests buy a ticket and
// sit down, and the performers leap in time. Tired, hungry, sick or unhappy animals stay out of it, and with none of them fit there is no show.
import type { Animal, Building, Exhibit, Sim, SpeciesDef } from '../core/types.ts';
import { TANK_DEPTH, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { angDiff, clamp, footprint } from '../core/grid.ts';
import { yearsOld } from './animal-memory.ts';
import { depthAt, showWaypoint } from './animal-nav.ts';
import { spoken } from './animal-names.ts';
import { centre } from './derive.ts';
import { doorTile, entranceTile, FAR, field } from './paths.ts';

declare module '../core/types.ts' {
  interface GameState { shows?: number }            // shows given since the zoo opened
  interface Building { toldShow?: number }          // tick of the last word about a show that was called off
}
/** Who performs. Kept as words, so a species can be listed before it is in the catalog. */
const STARS = new Set<string>(['commerson', 'pacific_dolphin', 'harbor_seal', 'dolphin', 'orca', 'sea_lion', 'beluga']);
export const REACH = 8;                             // tiles from the stadium to the nearest water of its tank
export const LENGTH = 90;                           // ticks a show runs
const EVERY = 10 * TICKS_PER_DAY, GATHER = 110, LATE = 30, AGAIN = 2 * TICKS_PER_DAY;   // from the start of one to the next, doors open before it, latecomers let in, and before trying again
const CAST = 6;

const isStadium = (b: Building) => BUILDINGS[b.def].role === 'show';
interface Bill { stamp: number; count: number; list: Building[] }
const bills = new WeakMap<Sim, Bill>();
export function stadiums(s: Sim): Building[] {
  let k = bills.get(s);
  if (!k || k.stamp !== s.d.versions.buildings || k.count !== s.state.buildings.length) bills.set(s, k = { stamp: s.d.versions.buildings, count: s.state.buildings.length, list: s.state.buildings.filter(isStadium) });
  return k.list;
}
const middle = (b: Building) => { const [w, d] = footprint(BUILDINGS[b.def], b.rot); return { x: b.x + w / 2, y: b.y + d / 2 }; };
/** Fit, fed, rested and in good spirits. */
const ready = (s: Sim, a: Animal) => STARS.has(a.species) && !a.sick && a.sedated <= s.state.tick && a.health > 55 && a.energy > 42 && a.happiness > 50 && a.hunger > 30 && a.composure > 40 && yearsOld(s, a) >= SPECIES[a.species].maturity * 0.5;
/** The tank a stadium plays to: the nearest within reach that keeps performers, the one with most of them fit when two are as near. */
export function stageFor(s: Sim, b: Building): Exhibit | null {
  const m = middle(b), [w, d] = footprint(BUILDINGS[b.def], b.rot);
  let best: Exhibit | null = null, top = Infinity;
  for (const e of s.state.exhibits) {
    if (!e.tank || !s.d.animalsIn(e.id).some(a => STARS.has(a.species))) continue;
    let far = Infinity;
    for (const t of e.tiles) { const c = centre(s.state.world, t); far = Math.min(far, Math.hypot(Math.max(0, Math.abs(c.x - m.x) - w / 2), Math.max(0, Math.abs(c.y - m.y) - d / 2))); }
    if (far <= REACH && far < top) { top = far; best = e; }
  }
  return best;
}
/** Can people get in just now? */
export const boarding = (s: Sim, b: Building): boolean => { const w = b.show, now = s.state.tick; return !!w && w.tank !== 0 && b.open && now >= w.next - GATHER && now < w.next + LATE && (w.until === 0 || w.until > now); };
/** When the doors close: a little way into the show. Whoever cannot be there by then need not set out. */
export const lastCall = (b: Building): number => (b.show ? b.show.next + LATE : 0);
/** When the show that is boarding or running is over. */
export const curtain = (b: Building): number => (b.show ? b.show.until || b.show.next + LENGTH : 0);
/** Does this stadium put on shows people can get to? It counts as something to see. */
export const inBusiness = (s: Sim, b: Building): boolean => b.open && !!stageFor(s, b) && field(s, entranceTile(s))[doorTile(s, b)] < FAR;

export function tickShows(s: Sim): void {
  const now = s.state.tick;
  for (const b of stadiums(s)) {
    const w = (b.show ??= { next: now + GATHER + AGAIN, until: 0, tank: 0, performers: [] });
    if (w.until) { if (now >= w.until || !b.open) finish(s, b); continue; }
    if (now < w.next - GATHER) continue;
    // Doors: only when there is somebody to see.
    if (!w.tank || !b.open) {
      const tank = b.open && doorTile(s, b) >= 0 ? stageFor(s, b) : null, all = tank ? s.d.animalsIn(tank.id).filter(a => STARS.has(a.species)) : [];
      if (!tank || !all.some(a => ready(s, a))) { w.tank = 0; w.next = now + GATHER + AGAIN; if (tank && all.length) sorry(s, b, all[0]); continue; }
      w.tank = tank.id;
    }
    if (now < w.next) continue;
    const cast = s.d.animalsIn(w.tank).filter(a => ready(s, a)).sort((p, q) => q.energy - p.energy || p.id - q.id).slice(0, CAST);
    if (!cast.length) { w.tank = 0; w.next = now + GATHER + AGAIN; continue; }
    w.performers = cast.map(a => a.id); w.until = now + LENGTH;
    for (const a of cast) { a.act = 'show'; a.actUntil = w.until; a.plan = 'show'; }
    if (!s.state.shows) s.say('good', `The first ${spoken(cast[0].species)[0]} show is starting!`, middle(b), { type: 'building', id: b.id });
  }
}
function finish(s: Sim, b: Building): void {
  const w = b.show!, now = s.state.tick;
  for (const id of w.performers) {
    const a = s.d.byId.animal(id);
    if (a && a.act === 'show') { a.act = 'swim'; a.plan = null; a.actUntil = now; a.hunger = Math.max(0, a.hunger - 3); }
  }
  if (now >= w.until) s.state.shows = (s.state.shows ?? 0) + 1;
  w.performers = []; w.until = 0; w.tank = 0; w.next = Math.max(now + GATHER + 1, w.next + EVERY);
}
function sorry(s: Sim, b: Building, a: Animal): void {
  if (b.toldShow !== undefined && s.state.tick - b.toldShow < 2 * TICKS_PER_MONTH) return;
  b.toldShow = s.state.tick;
  const [one, many] = spoken(a.species), several = s.d.animalsIn(a.exhibit).filter(o => o.species === a.species).length > 1, why = a.sick ? 'sick' : a.hunger <= 30 ? 'hungry' : a.energy <= 42 ? 'tired' : 'not happy enough';
  s.say('info', `No show today. The ${several ? many : one} ${several ? 'are' : 'is'} ${why}.`, middle(b), { type: 'building', id: b.id });
}

/* ------------------------------------------------------------------ what the performers do */
const LEAP = 30, UNDER = 0.45, WARM_UP = 16;        // ticks from one leap to the next, the part of it spent under water, and ticks to find their places
/** One tick of a performer. They go round in a ring at the deepest part of the tank, near the seats, and come out of the water by turns, and all at once at the end. */
export function perform(s: Sim, a: Animal, sp: SpeciesDef): boolean {
  const b = stadiums(s).find(q => q.show?.performers.includes(a.id)), w = b?.show, ex = s.d.byId.exhibit(a.exhibit);
  if (!b || !w || !w.until || !ex?.tank) return false;
  const n = w.performers.length, i = w.performers.indexOf(a.id), t = LENGTH - (w.until - s.state.tick), c = arena(s, b, ex), size = sp.size;
  const turn = Math.min(0.35, (0.15 + size * 0.04) / c.r), angle = t * turn + i * Math.PI * 2 / n, px = c.x + Math.cos(angle) * c.r, py = c.y + Math.sin(angle) * c.r;
  const target = showWaypoint(s, a, px, py);
  if (!target) return false;
  const dx = target.x - a.x, dy = target.y - a.y, d = Math.hypot(dx, dy), step = Math.min(d, 0.3);
  const placed = d < 0.7 && target.x === px && target.y === py;
  if (d > 1e-4) { a.x += dx / d * step; a.y += dy / d * step; }
  const along = placed ? angle + Math.PI / 2 : Math.atan2(dy, dx);
  a.heading += clamp(angDiff(a.heading, along), -0.35, 0.35);
  // Odd and even take turns until the last leap, which is everybody's.
  const last = t >= LENGTH - LEAP, k = t - WARM_UP - (!last && i % 2 ? LEAP / 2 : 0), phase = k < 0 ? 0 : last ? (t - (LENGTH - LEAP)) / LEAP : (k % LEAP) / LEAP, top = TANK_DEPTH * 0.9;
  const deep = top - TANK_DEPTH * 0.5 * Math.sin(Math.PI * Math.min(1, phase / UNDER)), high = top + (0.8 + size * 0.7) * Math.sin(Math.PI * Math.max(0, (phase - UNDER) / (1 - UNDER)));
  const z = !placed || k < 0 && !last ? TANK_DEPTH * 0.6 : phase < UNDER ? deep : high;
  a.pz = a.z; a.z += clamp(z - a.z, -0.35, 0.35); a.tz = a.z; a.tx = px; a.ty = py;
  a.energy = clamp(a.energy - 0.1, 0, 100); a.stimulation = clamp(a.stimulation + 0.2, 0, 100);
  return true;
}
/** The ring: as deep in the tank as there is room for, and as near the seats. */
export function arena(s: Sim, b: Building, ex: Exhibit): { x: number; y: number; r: number } {
  const m = middle(b);
  let best = ex.tiles[0], top = -Infinity, r = 0;
  for (const t of ex.tiles) {
    const c = centre(s.state.world, t);
    // Depth counts Manhattan steps to a wall tile. A diagonal cut in the
    // glass can be much closer. Inscribe the ring in the clear diamond,
    // leaving room to turn even in a one-tile channel.
    const room = clamp(depthAt(s, t) * Math.SQRT1_2 - 0.1, 0.35, 1.6);
    const score = room * 5 - Math.hypot(c.x - m.x, c.y - m.y) * 0.4;
    if (score > top + 1e-9) { top = score; best = t; r = room; }
  }
  return { ...centre(s.state.world, best), r };
}
