// Pure drawing-board geometry: which tiles and edges a drag covers. No DOM, no state.
import { hEdge, vEdge, idx, inside, clamp, edgeTiles } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
export interface Dim { w: number; h: number }
export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }

/** Tiles between two corners, clipped to the map. */
export function rectOf(d: Dim, a: Pt, b: Pt): Rect {
  const x0 = clamp(Math.min(a.x, b.x), 0, d.w - 1), y0 = clamp(Math.min(a.y, b.y), 0, d.h - 1), x1 = clamp(Math.max(a.x, b.x), 0, d.w - 1), y1 = clamp(Math.max(a.y, b.y), 0, d.h - 1);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export function rectTiles(d: Dim, a: Pt, b: Pt): number[] {
  const r = rectOf(d, a, b), out: number[] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(idx(d, x, y));
  return out;
}
/** Square brush centred on a tile. Even sizes lean south-east. */
export function brushTiles(d: Dim, c: Pt, size: number): number[] {
  const o = Math.floor((size - 1) / 2), out: number[] = [];
  for (let y = c.y - o; y < c.y - o + size; y++) for (let x = c.x - o; x < c.x - o + size; x++) if (inside(d, x, y)) out.push(idx(d, x, y));
  return out;
}
/** Every tile the pointer crossed between two samples, so fast strokes leave no gaps. */
export function strokeTiles(a: Pt, b: Pt): Pt[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)), out: Pt[] = [];
  for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; out.push({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) }); }
  return out;
}
/** The same, stepping only from side to side: guests do not cut corners, so a path painted at a slant needs the tiles between. */
export function crossedTiles(a: Pt, b: Pt): Pt[] {
  const nx = Math.abs(b.x - a.x), ny = Math.abs(b.y - a.y), out: Pt[] = [{ ...a }]; let { x, y } = a;
  for (let i = 0, j = 0; i < nx || j < ny;) { if (j >= ny || (i < nx && (2 * i + 1) * ny <= (2 * j + 1) * nx)) { x += Math.sign(b.x - a.x); i++; } else { y += Math.sign(b.y - a.y); j++; } out.push({ x, y }); }
  return out;
}
/** One-corner run of tiles. The first leg follows whichever way the drag set out. */
export function pathTiles(d: Dim, a: Pt, b: Pt, xFirst: boolean, width = 1): number[] {
  const set = new Set<number>(), add = (x: number, y: number) => { for (const t of brushTiles(d, { x, y }, width)) set.add(t); };
  const c = xFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
  for (const t of strokeTiles(a, c)) add(t.x, t.y);
  for (const t of strokeTiles(c, b)) add(t.x, t.y);
  return [...set];
}
/** One-corner run of edges between two vertices. */
export function edgeRun(d: Dim, a: Pt, b: Pt, xFirst: boolean): number[] {
  const out: number[] = [], A = { x: clamp(a.x, 0, d.w), y: clamp(a.y, 0, d.h) }, B = { x: clamp(b.x, 0, d.w), y: clamp(b.y, 0, d.h) };
  const alongX = (y: number) => { for (let x = Math.min(A.x, B.x); x < Math.max(A.x, B.x); x++) out.push(hEdge(d, x, y)); };
  const alongY = (x: number) => { for (let y = Math.min(A.y, B.y); y < Math.max(A.y, B.y); y++) out.push(vEdge(d, x, y)); };
  if (xFirst) { alongX(A.y); alongY(B.x); } else { alongY(A.x); alongX(B.y); }
  return out;
}
/** The fence line round a rectangle of tiles. */
export function perimeter(d: Dim, r: Rect): number[] {
  const out: number[] = [];
  for (let x = r.x; x < r.x + r.w; x++) out.push(hEdge(d, x, r.y), hEdge(d, x, r.y + r.h));
  for (let y = r.y; y < r.y + r.h; y++) out.push(vEdge(d, r.x, y), vEdge(d, r.x + r.w, y));
  return out;
}
/** Every edge touching a rectangle of tiles, rim included: used to pull fences out by the armful. */
export function edgesIn(d: Dim, r: Rect): number[] {
  const out: number[] = [];
  for (let y = r.y; y <= r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(hEdge(d, x, y));
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x <= r.x + r.w; x++) out.push(vEdge(d, x, y));
  return out;
}
/** Barrier edges round a set of tiles: an edge with a tile of the set on exactly one side. */
export function outline(d: Dim, tiles: readonly number[]): number[] {
  const set = new Set(tiles), out: number[] = [];
  for (const t of tiles) {
    const x = t % d.w, y = (t / d.w) | 0;
    for (const e of [hEdge(d, x, y), hEdge(d, x, y + 1), vEdge(d, x, y), vEdge(d, x + 1, y)]) { const [a, b] = edgeTiles(d, e); if (set.has(a) !== set.has(b)) out.push(e); }
  }
  return out;
}
/** Where a plant sits: whole-tile plants at the centre, small ones in one of four quarters. */
export const snapProp = (fx: number, fy: number, size: 1 | 2): Pt => size === 2 ? { x: Math.floor(fx) + 0.5, y: Math.floor(fy) + 0.5 } : { x: (Math.floor(fx * 2) + 0.5) / 2, y: (Math.floor(fy * 2) + 0.5) / 2 };

/** Loose planting for a tile. Same salt, same answer, so the ghost does not shimmer while the pointer moves. */
export function scatterAt(tile: Pt, size: 1 | 2, salt: number): Pt | null {
  const r = hash2(tile.x, tile.y, salt);
  if (r > (size === 2 ? 0.2 : 0.42)) return null;
  if (size === 2) return { x: tile.x + 0.5, y: tile.y + 0.5 };
  const q = Math.floor(hash2(tile.y, tile.x, salt + 7) * 4);
  return { x: tile.x + 0.25 + (q % 2) * 0.5, y: tile.y + 0.25 + (q >> 1) * 0.5 };
}
