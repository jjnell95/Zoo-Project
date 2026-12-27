// Finding what is under the cursor. Plain arithmetic, no three.js, so it can be tested in node.
import type { FenceLines } from './view-fences.ts';
import { MAX_LEVEL } from '../sim/world.ts';
import { LEVEL_H, type World } from '../core/types.ts';
import { groundY, hEdge, vEdge, inside } from '../core/grid.ts';

export interface Beam { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }  // direction is unit length and points down
export interface Hit { x: number; y: number; up: number; t: number }

/** Where a beam meets the ground. Marches down through the height range, then halves the last step. Off the map the land carries on flat from its rim. */
export function hitGround(w: World, b: Beam): Hit | null {
  if (b.dy > -1e-6) return null;
  const top = MAX_LEVEL*LEVEL_H+.05, start = Math.max(0, (top - b.oy) / b.dy), step = 0.09 / Math.max(0.2, Math.hypot(b.dx, b.dz)), over = (t: number) => b.oy + b.dy * t - groundY(w, b.ox + b.dx * t, b.oz + b.dz * t);
  let a = start; const end = (-0.05 - b.oy) / b.dy;
  for (let t = start; ; t += step) {
    const last = t >= end, at = last ? end : t;
    if (over(at) <= 0) { let lo = a, hi = at; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (over(m) > 0) lo = m; else hi = m; } return { x: b.ox + b.dx * hi, y: b.oz + b.dz * hi, up: b.oy + b.dy * hi, t: hi }; }
    if (last) return { x: b.ox + b.dx * end, y: b.oz + b.dz * end, up: 0, t: end };
    a = at;
  }
}
/** Entry distance into an upright box, or -1. */
export function hitBox(b: Beam, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
  let lo = -Infinity, hi = Infinity;
  for (const [o, d, a, c] of [[b.ox, b.dx, x0, x1], [b.oy, b.dy, y0, y1], [b.oz, b.dz, z0, z1]]) {
    if (Math.abs(d) < 1e-9) { if (o < a || o > c) return -1; continue; }
    const p = (a - o) / d, q = (c - o) / d; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
  }
  return hi >= lo && hi >= 0 ? Math.max(0, lo) : -1;
}
/** First tile of a tank the beam passes through between two distances, walking in small steps. */
export function enterTank(b: Beam, w: { w: number; h: number }, tiles: { has(i: number): boolean }, from: number, to: number, lines?: FenceLines): { tile: number; x: number; y: number; t: number } | null {
  for (let t = from; t <= to; t += 0.05) { const x = b.ox + b.dx * t, y = b.oz + b.dz * t, [u, v] = lines?.moved.length ? lines.grid(x, y) : [x, y], tx = Math.floor(u), ty = Math.floor(v); if (inside(w, tx, ty) && tiles.has(ty * w.w + tx)) return { tile: ty * w.w + tx, x, y, t }; }
  return null;
}
/** Edge closest to a point, clamped to the map. */
export function nearestEdge(w: { w: number; h: number }, fx: number, fy: number): number {
  const x = Math.min(w.w - 1, Math.max(0, Math.floor(fx))), y = Math.min(w.h - 1, Math.max(0, Math.floor(fy))), u = fx - x, v = fy - y;
  const d = [v, 1 - u, 1 - v, u], k = d.indexOf(Math.min(...d));
  return k === 0 ? hEdge(w, x, y) : k === 1 ? vEdge(w, x + 1, y) : k === 2 ? hEdge(w, x, y + 1) : vEdge(w, x, y);
}
