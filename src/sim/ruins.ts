// What is remembered of exhibits that are no longer there. Close the gap within a year and the same place comes back: its name,
// its gate, its keepers. Also which sections of barrier came down by themselves, so that a groundskeeper can put them back.
import type { Animal, Exhibit, Sim, Staff } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, SPECIES } from '../content/index.ts';
import { edgeInfo, edgeTiles, hEdge, vEdge } from '../core/grid.ts';

export interface Ruin {
  exhibit: Exhibit; tick: number;
  crew: { id: number; was: number[]; left: number[] }[];    // who was assigned there, to what, and what was left of that afterwards
}
export interface Fallen { edge: number; barrier: number; tick: number }   // barrier as in world.barrier
declare module '../core/types.ts' { interface GameState { ruins?: Ruin[]; fallen?: Fallen[] } }
// Both lists are replaced and never changed in place, so an Edit can hold on to the old ones.

const FORGET = 12 * TICKS_PER_MONTH, MOST = 40;
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function remember(s: Sim, closed: Ruin[]): void {
  if (!closed.length) return;
  const ids = new Set(closed.map(r => r.exhibit.id));
  s.state.ruins = [...(s.state.ruins ?? []).filter(r => !ids.has(r.exhibit.id)), ...closed].slice(-MOST);
}
/** The exhibit that used to stand on this ground, if most of it is enclosed again. It leaves the list. */
export function recall(s: Sim, tiles: number[]): Ruin | undefined {
  const all = s.state.ruins;
  if (!all?.length) return undefined;
  const ground = new Set(tiles);
  let best: Ruin | undefined, most = 0;
  for (const r of all) {
    if (s.d.byId.exhibit(r.exhibit.id)) continue;
    let n = 0;
    for (const t of r.exhibit.tiles) if (ground.has(t)) n++;
    if (n > most && n >= 0.6 * r.exhibit.tiles.length && n >= 0.35 * tiles.length) { most = n; best = r; }
  }
  if (best) s.state.ruins = all.filter(r => r !== best);
  return best;
}
/** Can this person still look after that exhibit? It may be gone, or a tank by now, or a tank no longer. */
export function suits(s: Sim, p: Staff, id: number): boolean {
  const e = s.d.byId.exhibit(id);
  return !!e && (p.role === 'keeper' ? !e.tank : p.role === 'aquarist' ? e.tank : true);
}
/** Send its people back to it, unless they have been given something else to do since. */
export function recrew(s: Sim, r: Ruin, before: (p: Staff) => void): void {
  for (const c of r.crew) {
    const p = s.d.byId.staff(c.id);
    if (p && same(p.assigned, c.left)) { before(p); p.assigned = c.was.filter(id => suits(s, p, id)); }
  }
}
/** Once a day. */
export function forget(s: Sim): void {
  const st = s.state, fresh = (r: { tick: number }) => st.tick - r.tick < FORGET;
  if (st.ruins && !st.ruins.every(fresh)) st.ruins = st.ruins.filter(fresh);
  if (st.fallen && !st.fallen.every(fresh)) st.fallen = st.fallen.filter(fresh);
}

/* ------------------------------------------------------------------ sections to put back */
export function noteFallen(s: Sim, down: Fallen[]): void {
  if (down.length) clearFallen(s, down.map(f => f.edge), down);
}
/** The player has dealt with these stretches one way or another. */
export function clearFallen(s: Sim, edges: Iterable<number>, add: Fallen[] = []): void {
  const list = s.state.fallen ?? [], gone = new Set(edges), left = list.filter(f => !gone.has(f.edge));
  if (left.length !== list.length || add.length) s.state.fallen = [...left, ...add];
}
// The fallen list is replaced on each change. Index it once, but check
// the actual supports and path crossings on every visit to a repair site.
const fallenIndex = new WeakMap<Fallen[], Map<number, Fallen>>();
export function gapAt(s: Sim, edge: number): Fallen | undefined {
  const list = s.state.fallen, w = s.state.world;
  if (!list?.length || w.barrier[edge]) return;
  let down = fallenIndex.get(list);
  if (!down) {
    down = new Map(list.map(f => [f.edge, f]));
    fallenIndex.set(list, down);
  }
  const f = down.get(edge);
  if (!f) return;
  const i = edgeInfo(w, edge), [a, b] = edgeTiles(w, edge);
  if (a >= 0 && b >= 0 && ((w.path[a] && w.path[b]) || (s.d.buildingAt[a] && s.d.buildingAt[a] === s.d.buildingAt[b]))) return;
  const holds = (x: number, y: number) => [x > 0 ? hEdge(w, x - 1, y) : -1, x < w.w ? hEdge(w, x, y) : -1, y > 0 ? vEdge(w, x, y - 1) : -1, y < w.h ? vEdge(w, x, y) : -1]
    .some(e => e >= 0 && e !== edge && (w.barrier[e] || down.has(e)));
  if (holds(i.x, i.y) && (i.horizontal ? holds(i.x + 1, i.y) : holds(i.x, i.y + 1))) return f;
}
export function gaps(s: Sim): Fallen[] {
  return s.state.fallen?.filter(f => gapAt(s, f.edge)) ?? [];
}
export const priceOf = (f: Fallen): number => BARRIERS[BARRIER_IDS[f.barrier - 1]]?.cost ?? 0;

const WAIT = 180, WAIT_DRY = 80;       // ticks to hold off finding another home for animals whose own is being mended. Swimmers have less time
/** Is somebody about to make this animal's old exhibit whole again? */
export function onTheMend(s: Sim, a: Animal): boolean {
  const st = s.state, r = a.home ? st.ruins?.find(q => q.exhibit.id === a.home) : undefined;
  return !!r && st.tick - r.tick < (SPECIES[a.species].water === 'aquatic' ? WAIT_DRY : WAIT) && st.staff.some(p => p.role === 'groundskeeper') && gaps(s).some(f => (st.freeBuild || st.money >= priceOf(f)) && edgeTiles(st.world, f.edge).some(t => r.exhibit.tiles.includes(t)));
}
