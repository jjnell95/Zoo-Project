// The paths of a blueprint as they will be drawn: along lines that flow, with a raised kerb and the border that goes with them. For the ghost under
// the pointer and for the little model in the library.
import * as THREE from 'three';
import type { EdgingId, PaintId, World } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { PATHS, PATH_IDS } from '../content/index.ts';
import { edgeTiles, groundY } from '../core/grid.ts';
import { roomTiles } from '../sim/blueprint.ts';
import { stainable } from '../content/paints.ts';
import { flowNear, type Flow } from './view-flow.ts';
import { PATH_RISE, WATER_ID, type Relief } from './view-relief.ts';
import { eachPiece } from './view-edging.ts';
import { EDGING_IDS } from '../content/edgings.ts';

type RGB = readonly [number, number, number];
type Corner = readonly [x: number, y: number, z: number];
const tint = (hex: string, k = 1): RGB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const TOP = PATH_IDS.map(p => [tint(PATHS[p].color), tint(PATHS[p].color, 0.93)]), KERB = tint('#A89F92'), FOOT = tint('#857C70');
/** One tile of paving: its top, its kerb and the outer face of that. `ink` recolors all of it. */
export function pave(w: World, flow: Flow, t: number, lift: number, put: (a: Corner, b: Corner, c: Corner, ink: RGB) => void, ink?: RGB): void {
  const x = t % w.w, y = Math.floor(t / w.w), rim = flow.shape(x, y), n = rim.length, top = ink ?? TOP[Math.max(0, w.path[t] - 1)][(x + y) % 2], up = PATH_RISE + lift, at = (px: number, py: number, e: number): Corner => [x + px, groundY(w, x + px, y + py) + e, y + py];
  let mx = 0, my = 0; for (const q of rim) { mx += q.ix / n; my += q.iy / n; } const mid = at(mx, my, up);
  for (let k = 0; k < n; k++) {
    const a = rim[k], b = rim[(k + 1) % n]; put(mid, at(a.ix, a.iy, up), at(b.ix, b.iy, up), top); if (!a.open) continue;
    const A = at(a.ox, a.oy, up + 0.016), B = at(b.ox, b.oy, up + 0.016), C = at(b.ix, b.iy, up + 0.016), D = at(a.ix, a.iy, up + 0.016), low = at(a.ox, a.oy, lift - 0.03), next = at(b.ox, b.oy, lift - 0.03); put(D, A, B, ink ?? KERB); put(D, B, C, ink ?? KERB); put(A, low, next, ink ?? FOOT); put(A, next, B, ink ?? FOOT);
  }
}
/** Where the paths of a drawing will run once it lies at x, y, among those that are there. `next` is the land with the drawing on it. */
export function printFlow(relief: Relief, next: World, p: Blueprint, x: number, y: number, stands: number[]): Flow | null {
  if (!p.path.some(Boolean)) return null; const built = relief.built.slice(); for (const t of stands) built[t] = 1; return flowNear({ ...relief, world: next, built }, x, y, x + p.w - 1, y + p.h - 1);
}
/** The pieces of its borders, by kind. */
export function printBorders(w: World, flow: Flow, tiles: readonly { t: number; id: EdgingId }[]): Map<string, { id: EdgingId; kind: number; at: THREE.Matrix4[] }> {
  const out = new Map<string, { id: EdgingId; kind: number; at: THREE.Matrix4[] }>(), laid = new Map(tiles.map(q => [q.t, q.id])), on = (t: number) => laid.get(t) ?? EDGING_IDS[(w.edging?.[t] ?? 0) - 1];
  for (const { t, id } of tiles) eachPiece(w, flow, t, id, (kind, m) => { const k = `${id}:${kind}`; let l = out.get(k); if (!l) out.set(k, l = { id, kind, at: [] }); l.at.push(m.clone()); }, on);
  return out;
}
const stains = new WeakMap<Blueprint, Map<number, PaintId>>();
/** What each fence of a drawing is painted in. Between two exhibits the first one's color wins, as it does in the zoo. */
export function fenceStains(p: Blueprint): Map<number, PaintId> {
  let m = stains.get(p); if (m) return m; stains.set(p, m = new Map()); if (!p.rooms.some(r => r.stain)) return m;
  const home = new Map<number, number>(); p.rooms.forEach((r, i) => { for (const t of roomTiles(p, r)) home.set(t, i); });
  for (const [e, id] of p.fence) { if (!stainable(id)) continue; const by = edgeTiles(p, e).map(t => home.get(t)).filter((i): i is number => i !== undefined && !!p.rooms[i].stain).sort((a, b) => a - b)[0]; if (by !== undefined) m.set(e, p.rooms[by].stain!); }
  return m;
}
export const wetPath = (w: World, t: number) => WATER_ID[w.terrain[t]];
