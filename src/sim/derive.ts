// Values recomputed from state. Everything here must come out bit for bit the same whether it was built up command by
// command or from scratch after loading a save, so sums are integers and per-tile lists keep id order.
import type { Derived, GameState, Prop, Building, Animal } from '../core/types.ts';
import { BUILDINGS, PROPS, PATHS, PATH_IDS } from '../content/index.ts';
import { footprint, idx, tx, ty } from '../core/grid.ts';
import { awardOn, isTrophy } from './trophies.ts';

/** Appeal is counted in quarter points, so a path can be worth a fraction of a tree. */
const UNIT = 4;
const KERNEL = [2, 6, 12, 18, 20, 18, 12, 6, 2], REACH = 4, PEAK = 20 * 20 * UNIT;
const LITTER_DRAG = 0.07;                  // scenery lost per point of litter on the tile

export interface DerivedCore extends Derived {
  appeal: Int32Array;                      // per tile, unsmoothed
  smooth: Float32Array;                    // smoothed, before litter
  litterSeen: Uint8Array;                  // litter already subtracted from scenery
  immersion: boolean;                      // planting inside exhibits counts in full
  scratch: { row: Int32Array };
}

export const buildingTiles = (w: { w: number }, b: Pick<Building, 'def' | 'x' | 'y' | 'rot'>): number[] => {
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), out: number[] = [];
  for (let y = b.y; y < b.y + fd; y++) for (let x = b.x; x < b.x + fw; x++) out.push(idx(w, x, y));
  return out;
};
const middle = (w: { w: number }, b: Building) => { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); return idx(w, b.x + (fw >> 1), b.y + (fd >> 1)); };
export const propTile = (w: { w: number }, p: { x: number; y: number }) => idx(w, Math.floor(p.x), Math.floor(p.y));

/** Id lookup that survives other modules pushing to and splicing the array. A hit is checked against the array;
 *  a miss is only believed while the array still looks the way it did when it was indexed. */
function lookup<T extends { id: number }>(list: () => T[]): (id: number) => T | undefined {
  const at = new Map<number, number>();
  let seen: T[] | null = null, length = -1, last = -1;
  return id => {
    const a = list(), i = at.get(id);
    if (i !== undefined && a[i]?.id === id) return a[i];
    if (seen === a && length === a.length && last === (a[a.length - 1]?.id ?? 0)) return undefined;
    at.clear();
    for (let k = 0; k < a.length; k++) at.set(a[k].id, k);
    seen = a; length = a.length; last = a[a.length - 1]?.id ?? 0;
    const k = at.get(id);
    return k === undefined ? undefined : a[k];
  };
}

/** Everything from scratch. */
export function derive(state: GameState): DerivedCore {
  const n = state.world.w * state.world.h;
  const d: DerivedCore = {
    exhibitAt: new Int32Array(n), buildingAt: new Int32Array(n), propsAt: new Map(), cover: new Float32Array(n), tall: new Float32Array(n),
    scenery: new Float32Array(n), exposure: new Float32Array(n), appeal: new Int32Array(n), smooth: new Float32Array(n), litterSeen: new Uint8Array(n),
    immersion: state.research.done.includes('immersion'), scratch: { row: new Int32Array(n) },
    versions: { terrain: 1, paths: 1, barriers: 1, props: 1, buildings: 1, exhibits: 1 },
    byId: { exhibit: lookup(() => state.exhibits), animal: lookup(() => state.animals), building: lookup(() => state.buildings), group: lookup(() => state.guests), staff: lookup(() => state.staff) },
    animalsIn: id => { const out: Animal[] = []; for (const a of state.animals) if (a.exhibit === id) out.push(a); return out; },
  };
  for (const e of state.exhibits) for (const t of e.tiles) d.exhibitAt[t] = e.id;
  for (const b of state.buildings) for (const t of buildingTiles(state.world, b)) d.buildingAt[t] = b.id;
  for (const p of state.props) addPropAt(d, propTile(state.world, p), p);
  for (let t = 0; t < n; t++) retile(state, d, t);
  smoothScenery(state, d);
  return d;
}

export function addPropAt(d: Derived, tile: number, p: Prop): void {
  const l = d.propsAt.get(tile);
  if (!l) { d.propsAt.set(tile, [p]); return; }
  let i = l.length;
  while (i > 0 && l[i - 1].id > p.id) i--;
  l.splice(i, 0, p);
}
export function dropPropAt(d: Derived, tile: number, id: number): void {
  const l = d.propsAt.get(tile), i = l ? l.findIndex(p => p.id === id) : -1;
  if (!l || i < 0) return;
  l.splice(i, 1);
  if (!l.length) d.propsAt.delete(tile);
}

/** How far a plant or a roof stands in the way of a standing visitor's eyes: nothing below the knee, all of it above the head. */
const inTheWay = (height: number) => Math.min(1, Math.max(0, (height - 0.2) / 0.8));

/** Recompute cover, sight blocking and raw appeal for one tile. */
export function retile(state: GameState, d: DerivedCore, tile: number): void {
  const w = state.world;
  let open = 1, clear = 1, appeal = w.path[tile] ? PATHS[PATH_IDS[w.path[tile] - 1]].appeal : 0;
  const props = d.propsAt.get(tile), inside = d.exhibitAt[tile] !== 0;
  if (props) for (const p of props) {
    const def = PROPS[p.def];
    open *= 1 - def.cover;
    clear *= 1 - 0.9 * def.cover * inTheWay(def.height);
    appeal += Math.round(def.appeal * UNIT * (!inside || d.immersion ? 1 : 0.25));
  }
  const b = d.buildingAt[tile] ? d.byId.building(d.buildingAt[tile]) : undefined;
  if (b) {
    const def = BUILDINGS[b.def];
    if (def.cover) open *= 1 - def.cover;
    // A trophy is free, so it is worth looking at only with an award on it. Benches, blinds and decks are for standing in or beside, toys are see-through. Walls are walls.
    const solid = def.onPath || def.role === 'view' || def.role === 'entrance' ? 0 : def.role === 'enrich' ? (def.cover ?? 0) : def.role === 'shelter' ? 0.8 : 0.95;
    clear *= 1 - solid * inTheWay(def.height);
    if (middle(w, b) === tile && !(isTrophy(b.def) && !awardOn(state, b))) appeal += Math.round(def.appeal * UNIT);
  }
  d.cover[tile] = 1 - open; d.tall[tile] = 1 - clear; d.appeal[tile] = appeal;
}

/** Spread raw appeal over the neighbourhood: a separable bell four tiles wide, so a tree is worth its appeal where it stands. */
export function smoothScenery(state: GameState, d: DerivedCore, changed?: ReadonlySet<number>): void {
  const { w, h, litter } = state.world, { row } = d.scratch, { appeal, smooth } = d;
  // Keep the horizontal pass between edits. Only rows with an appeal change need
  // refreshing. The second pass reads that cache up to REACH rows either side.
  let x0 = 0, x1 = w, y0 = 0, y1 = h;
  if (changed) {
    x0 = w; y0 = h; x1 = y1 = 0;
    for (const i of changed) {
      const x = i % w, y = Math.floor(i / w);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
    }
    x0 = Math.max(0, x0 - REACH); x1 = Math.min(w, x1 + REACH);
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    let sum = 0;
    for (let k = Math.max(-REACH, -x), end = Math.min(REACH, w - 1 - x); k <= end; k++) sum += appeal[y * w + x + k] * KERNEL[k + REACH];
    row[y * w + x] = sum;
  }
  y0 = Math.max(0, y0 - REACH); y1 = Math.min(h, y1 + REACH);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    let sum = 0;
    for (let k = Math.max(-REACH, -y), end = Math.min(REACH, h - 1 - y); k <= end; k++) sum += row[(y + k) * w + x] * KERNEL[k + REACH];
    const i = y * w + x;
    smooth[i] = sum / PEAK;
    d.scenery[i] = smooth[i] - litter[i] * LITTER_DRAG;
  }
  if (changed) noticeLitter(state, d);
  else d.litterSeen.set(litter);
}

/** The immersion research is in: planting inside exhibits now counts in full as scenery, not by a quarter. */
export function immerse(state: GameState, d: DerivedCore): void {
  d.immersion = true;
  for (const t of d.propsAt.keys()) retile(state, d, t);
  smoothScenery(state, d);
}

/** Guests write litter straight into the world, so pick up what changed once a tick. */
export function noticeLitter(state: GameState, d: DerivedCore): void {
  const { litter } = state.world, seen = d.litterSeen;
  // Most paths stay clean. Skip four unchanged tiles at a time, including
  // empty land. Read actual byte values only where a group of tiles changed.
  let i = 0;
  if (!(litter.byteOffset % 4 || seen.byteOffset % 4)) {
    const n = litter.length >>> 2;
    const now = new Uint32Array(litter.buffer, litter.byteOffset, n);
    const was = new Uint32Array(seen.buffer, seen.byteOffset, n);
    for (let j = 0; j < n; j++, i += 4) {
      if (now[j] === was[j]) continue;
      was[j] = now[j];
      for (let k = i; k < i + 4; k++) d.scenery[k] = d.smooth[k] - litter[k] * LITTER_DRAG;
    }
  }
  for (; i < litter.length; i++) if (litter[i] !== seen[i]) {
    seen[i] = litter[i];
    d.scenery[i] = d.smooth[i] - litter[i] * LITTER_DRAG;
  }
}

export const tileOf = (w: { w: number; h: number }, p: { x: number; y: number }): number => {
  const x = Math.floor(p.x), y = Math.floor(p.y);
  return x < 0 || y < 0 || x >= w.w || y >= w.h ? -1 : idx(w, x, y);
};
export const centre = (w: { w: number }, tile: number) => ({ x: tx(w, tile) + 0.5, y: ty(w, tile) + 0.5 });
