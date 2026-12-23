// Pure grid helpers shared by sim and renderer.
import type { World, Rot } from './types.ts';
import { LEVEL_H } from './types.ts';

export const idx = (w: { w: number }, x: number, y: number) => y * w.w + x;
export const inside = (w: { w: number; h: number }, x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h;
export const tx = (w: { w: number }, i: number) => i % w.w;
export const ty = (w: { w: number }, i: number) => (i / w.w) | 0;

/* Edges. Horizontal edge H(x,y), 0<=x<w, 0<=y<=h: the north side of tile (x,y), running from vertex (x,y) to (x+1,y).
 * Vertical edge V(x,y), 0<=x<=w, 0<=y<h: the west side of tile (x,y), running from vertex (x,y) to (x,y+1).
 * Ids: all horizontals first, then verticals. */
export const edgeCount = (w: number, h: number) => w * (h + 1) + (w + 1) * h;
export const hEdge = (w: { w: number }, x: number, y: number) => y * w.w + x;
export const vEdge = (w: { w: number; h: number }, x: number, y: number) => w.w * (w.h + 1) + y * (w.w + 1) + x;
export interface EdgeInfo { horizontal: boolean; x: number; y: number }
export function edgeInfo(w: { w: number; h: number }, e: number): EdgeInfo {
  const n = w.w * (w.h + 1);
  if (e < n) return { horizontal: true, x: e % w.w, y: (e / w.w) | 0 };
  const r = e - n;
  return { horizontal: false, x: r % (w.w + 1), y: (r / (w.w + 1)) | 0 };
}
/** The two tiles an edge separates, -1 where it lies on the map rim. [north/west, south/east] */
export function edgeTiles(w: { w: number; h: number }, e: number): [number, number] {
  const i = edgeInfo(w, e);
  if (i.horizontal) return [i.y > 0 ? idx(w, i.x, i.y - 1) : -1, i.y < w.h ? idx(w, i.x, i.y) : -1];
  return [i.x > 0 ? idx(w, i.x - 1, i.y) : -1, i.x < w.w ? idx(w, i.x, i.y) : -1];
}
/** Midpoint in tile coordinates. */
export function edgeMid(w: { w: number; h: number }, e: number): { x: number; y: number } {
  const i = edgeInfo(w, e);
  return i.horizontal ? { x: i.x + 0.5, y: i.y } : { x: i.x, y: i.y + 0.5 };
}
/** Edge between two orthogonally adjacent tiles, or -1. */
export function edgeBetween(w: { w: number; h: number }, a: number, b: number): number {
  const ax = tx(w, a), ay = ty(w, a), bx = tx(w, b), by = ty(w, b);
  if (ax === bx && Math.abs(ay - by) === 1) return hEdge(w, ax, Math.max(ay, by));
  if (ay === by && Math.abs(ax - bx) === 1) return vEdge(w, Math.max(ax, bx), ay);
  return -1;
}
/** N, E, S, W edges of a tile. */
export const tileEdges = (w: { w: number; h: number }, x: number, y: number): [number, number, number, number] =>
  [hEdge(w, x, y), vEdge(w, x + 1, y), hEdge(w, x, y + 1), vEdge(w, x, y)];
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const; // N E S W, same order as tileEdges

export const vertexLevel = (w: World, vx: number, vy: number) => w.heights[vy * (w.w + 1) + vx];
/** Ground height in world units at float tile coordinates, bilinear over the tile's four vertices. */
export function groundY(w: World, x: number, y: number): number {
  const cx = Math.min(Math.max(x, 0), w.w - 1e-4), cy = Math.min(Math.max(y, 0), w.h - 1e-4);
  const ix = cx | 0, iy = cy | 0, fx = cx - ix, fy = cy - iy, r = w.w + 1, i = iy * r + ix;
  const a = w.heights[i], b = w.heights[i + 1], c = w.heights[i + r], d = w.heights[i + r + 1];
  return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy) * LEVEL_H;
}
/** Is the tile flat? */
export function flat(w: World, x: number, y: number): boolean {
  const r = w.w + 1, i = y * r + x, a = w.heights[i];
  return a === w.heights[i + 1] && a === w.heights[i + r] && a === w.heights[i + r + 1];
}
/** Footprint size after rotation. */
export const footprint = (d: { w: number; d: number }, rot: Rot): [number, number] => (rot % 2 ? [d.d, d.w] : [d.w, d.d]);
/** Tile just outside the front of a building: where guests queue. Front is the middle of the side that faces `rot`. */
export function frontTile(d: { w: number; d: number }, x: number, y: number, rot: Rot): { x: number; y: number } {
  const [fw, fd] = footprint(d, rot);
  if (rot === 0) return { x: x + (fw >> 1), y: y + fd };
  if (rot === 1) return { x: x - 1, y: y + (fd >> 1) };
  if (rot === 2) return { x: x + (fw >> 1), y: y - 1 };
  return { x: x + fw, y: y + (fd >> 1) };
}
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
/** Shortest signed angle from a to b. */
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
