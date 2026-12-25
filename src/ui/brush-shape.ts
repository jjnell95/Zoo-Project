// The outline of a brush. A square one follows the tiles, a round one leaves no corners, and a natural one has the uneven edge of
// a real pond or bed. The same shapes fill a box that is dragged out. How uneven the edge is follows from the place on the map,
// so the preview holds still and strokes that overlap grow into one another.
import { hash2 } from '../core/rng.ts';
import { inside } from '../core/grid.ts';
import { ovalTiles } from './curve.ts';
import { brushTiles, rectOf, rectTiles, type Dim, type Pt } from './geom.ts';

export type BrushShape = 'square' | 'round' | 'natural';
export const BRUSH_SHAPES: readonly { v: BrushShape; name: string; title: string }[] = [
  { v: 'square', name: 'Square', title: 'Square edges that follow the tiles' },
  { v: 'round', name: 'Round', title: 'Round edges, and a box becomes an oval' },
  { v: 'natural', name: 'Natural', title: 'Uneven edges, like a real pond or meadow' },
];
export const brushShapeOf = (v: string): BrushShape => BRUSH_SHAPES.find((s) => s.v === v)?.v ?? 'square';

/** Broad swells, from 0 to 1. */
function swell(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), ease = (t: number) => t * t * (3 - 2 * t), u = ease(x - ix), v = ease(y - iy), at = (i: number, j: number) => hash2(ix + i, iy + j, 611);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}
/** How far out from the middle, 1 at the edge, a natural outline runs at this tile. */
const edgeAt = (x: number, y: number) => 0.62 + 0.55 * swell(x / 2.6, y / 2.6) + 0.12 * (hash2(x, y, 613) - 0.5);

/** The tiles of a brush, laid as the square one is: even sizes lean south-east. */
export function shapeTiles(d: Dim, c: Pt, size: number, shape: BrushShape): number[] {
  const all = brushTiles(d, c, size); if (shape === 'square' || size < 3) return all;
  const lean = size % 2 ? 0 : 0.5, r = size / 2 - 0.1;
  return all.filter((t) => { const x = t % d.w, y = (t / d.w) | 0, q = Math.hypot(x - c.x - lean, y - c.y - lean); return shape === 'round' ? q <= r : q < 1 || q <= size * 0.62 * edgeAt(x, y); });
}
/** The tiles of a box dragged from corner to corner, or of the oval or the natural patch that fits it. */
export function areaTiles(d: Dim, a: Pt, b: Pt, shape: BrushShape): number[] {
  if (shape === 'square') return rectTiles(d, a, b);
  const r = rectOf(d, a, b); if (shape === 'round' || r.w < 4 || r.h < 4) return ovalTiles(d, a, b);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, set = new Set(rectTiles(d, a, b).filter((t) => { const x = t % d.w, y = (t / d.w) | 0; return Math.hypot((x + 0.5 - cx) / (r.w / 2), (y + 0.5 - cy) / (r.h / 2)) <= 1.04 * edgeAt(x, y) + 0.06; }));
  // One patch without holes: whatever hangs on to the middle, and the odd tile left out inside it.
  const start = Math.floor(cy) * d.w + Math.floor(cx), out = new Set([start]), beside = (t: number) => [t - 1, t + 1, t - d.w, t + d.w].filter((n) => inside(d, n % d.w, (n / d.w) | 0) && Math.abs((n % d.w) - (t % d.w)) < 2);
  for (const t of out) for (const n of beside(t)) if (set.has(n)) out.add(n);
  for (const t of [...out]) for (const n of beside(t)) if (!out.has(n) && beside(n).filter((q) => out.has(q)).length > 2) out.add(n);
  return [...out];
}
