// Turn a drag into a smooth bend or a steady stroke, then trace it in connected path tiles or fence panels.
// Pure geometry, no DOM and no state.
import { clamp, hEdge, inside, vEdge } from '../core/grid.ts';
import { crossedTiles, rectOf, type Dim, type Pt } from './geom.ts';

/** How a curve bends: the way it was drawn, or a set bow to one side or the other, or one of each. */
export type Bend = 'free' | 'left' | 'right' | 'ess';
export const BENDS: readonly { v: Bend; name: string; title: string }[] = [
  { v: 'free', name: 'My drag', title: 'Follow the bend you draw' },
  { v: 'left', name: 'Left', title: 'One even bend to the left' },
  { v: 'right', name: 'Right', title: 'One even bend to the right' },
  { v: 'ess', name: 'S', title: 'An S, left and then right' },
];

const mix = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Add to the trail of a drag. Going back over the way it came takes the trail back with it, so a drag can be drawn out and thought better of. */
export function follow(trail: Pt[], p: Pt): void {
  const end = trail[trail.length - 1]; if (end && far(end, p) < 0.3) return;
  for (let i = 0; i < trail.length - 4; i++) if (far(trail[i], p) < 0.6) { trail.length = i + 1; break; }
  trail.push({ x: p.x, y: p.y });
}

/** The two points that a smooth line from `a` to `b` leans toward. A drag is matched as nearly as one bend, or an S, can match it. */
function pulls(a: Pt, b: Pt, bend: Bend, trail: readonly Pt[]): [Pt, Pt] {
  const l = far(a, b), n = l ? { x: (b.y - a.y) / l, y: (a.x - b.x) / l } : { x: 0, y: 0 }, p = mix(a, b, 1 / 3), q = mix(a, b, 2 / 3), off = (c: Pt, by: number): Pt => ({ x: c.x + n.x * by * l, y: c.y + n.y * by * l });
  if (bend !== 'free') { const by = 0.36; return bend === 'left' ? [off(p, by), off(q, by)] : bend === 'right' ? [off(p, -by), off(q, -by)] : [off(p, by * 0.8), off(q, -by * 0.8)]; }
  // Least squares over the trail, each point at its share of the way. A light pull toward the straight line keeps a short or crooked drag from flying off.
  const way = [a, ...trail, b], at = [0]; for (let i = 1; i < way.length; i++) at.push(at[i - 1] + far(way[i - 1], way[i])); const all = at[at.length - 1]; if (!all) return [p, q];
  const hold = 0.004 * way.length; let aa = hold, ab = 0, bb = hold, ax = hold * p.x, ay = hold * p.y, bx = hold * q.x, by = hold * q.y;
  way.forEach((c, i) => {
    const t = at[i] / all, u = 1 - t, f = 3 * u * u * t, g = 3 * u * t * t, x = c.x - u ** 3 * a.x - t ** 3 * b.x, y = c.y - u ** 3 * a.y - t ** 3 * b.y;
    aa += f * f; ab += f * g; bb += g * g; ax += f * x; ay += f * y; bx += g * x; by += g * y;
  });
  const d = aa * bb - ab * ab; return [{ x: (ax * bb - bx * ab) / d, y: (ay * bb - by * ab) / d }, { x: (bx * aa - ax * ab) / d, y: (by * aa - ay * ab) / d }];
}
/** Points closely spaced along one smooth bend from `a` to `b`. */
export function bow(a: Pt, b: Pt, bend: Bend, trail: readonly Pt[]): Pt[] {
  const [p, q] = pulls(a, b, bend, trail), n = Math.max(1, Math.ceil((far(a, p) + far(p, q) + far(q, b)) * 5)), out: Pt[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, c = (k: 'x' | 'y') => u ** 3 * a[k] + 3 * u * u * t * p[k] + 3 * u * t * t * q[k] + t ** 3 * b[k]; out.push({ x: c('x'), y: c('y') }); }
  return out;
}

/** Fences join posts at tile corners. Trace the bow in order, clipping each post to the map
 * and walking back to a repeated post so a tight turn never leaves a loop or a spur. */
export function curveEdges(d: Dim, a: Pt, b: Pt, bend: Bend, trail: readonly Pt[]): number[] {
  const snap = (p: Pt) => ({ x: clamp(Math.round(p.x), 0, d.w), y: clamp(Math.round(p.y), 0, d.h) });
  const start = snap(a), end = snap(b);
  if (start.x === end.x && start.y === end.y) return [];
  // Round halfway points and break diagonal ties the same way when retracing a fence backwards.
  if (start.x > end.x || (start.x === end.x && start.y > end.y)) {
    const reversed = bend === 'left' ? 'right' : bend === 'right' ? 'left' : bend;
    return curveEdges(d, end, start, reversed, [...trail].reverse()).reverse();
  }
  const posts = [start], key = (p: Pt) => p.y * (d.w + 1) + p.x, seen = new Map([[key(start), 0]]);
  for (const p of bow(start, end, bend, trail)) {
    const last = posts.at(-1)!, next = snap(p);
    if (last.x === next.x && last.y === next.y) continue;
    for (const q of crossedTiles(last, next).slice(1)) {
      const before = seen.get(key(q));
      if (before === undefined) { seen.set(key(q), posts.length); posts.push(q); }
      else while (posts.length > before + 1) seen.delete(key(posts.pop()!));
    }
  }
  return posts.slice(1).map((q, i) => {
    const p = posts[i];
    return p.y === q.y ? hEdge(d, Math.min(p.x, q.x), p.y) : vEdge(d, p.x, Math.min(p.y, q.y));
  });
}

/** A stroke without the shake of the hand: what strays less than `slack` from a straight line is straight, what runs almost along the tiles runs along them, and turns are rounded. */
export function steady(trail: readonly Pt[], slack = 0.62): Pt[] {
  if (trail.length < 3) return [...trail];
  const keep = new Set([0, trail.length - 1]), split = (i: number, j: number): void => {
    const a = trail[i], b = trail[j], l = far(a, b); let worst = slack, at = -1;
    for (let k = i + 1; k < j; k++) { const p = trail[k], t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l))) : 0, d = far(p, mix(a, b, t)); if (d > worst) { worst = d; at = k; } }
    if (at > 0) { keep.add(at); split(i, at); split(at, j); }
  };
  split(0, trail.length - 1);
  const pts = [...keep].sort((a, b) => a - b).map((i) => ({ ...trail[i] }));
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y); if (dy < 0.75 && dx > 4 * dy) b.y = a.y; else if (dx < 0.75 && dy > 4 * dx) b.x = a.x; }
  let line = pts;
  for (let pass = 0; pass < 3; pass++) {
    // Cut every corner, no further than a tile and a half back from it.
    const next = [line[0]]; for (let i = 1; i < line.length - 1; i++) { const a = line[i - 1], c = line[i], b = line[i + 1], cut = (o: Pt) => mix(c, o, Math.min(1.5 / (1 << pass) / Math.max(1e-6, far(c, o)), pass ? 0.25 : 0.4)); next.push(cut(a), cut(b)); } next.push(line[line.length - 1]); line = next;
  }
  return line;
}

/** The tiles within half of `width` of a line, joined side to side from its first tile to its last. */
export function ribbon(d: Dim, sparse: readonly Pt[], width: number): number[] {
  const line = sparse.flatMap((p, i) => { if (!i) return [p]; const a = sparse[i - 1], n = Math.max(1, Math.ceil(far(a, p) * 4)); return Array.from({ length: n }, (_, k) => mix(a, p, (k + 1) / n)); });
  const set = new Set<number>(), tile = (p: Pt): Pt => ({ x: Math.floor(p.x), y: Math.floor(p.y) }), spine: Pt[] = [];
  line.forEach((p, i) => { for (const q of crossedTiles(tile(line[Math.max(0, i - 1)]), tile(p))) { const e = spine[spine.length - 1]; if (!e || e.x !== q.x || e.y !== q.y) spine.push(q); } });
  // A step aside that comes straight back, a few tiles on, leaves a tooth on the line. Walk past it.
  for (let i = 0; i < spine.length; i++) for (let j = Math.min(spine.length - 1, i + 6); j > i + 1; j--) {
    const a = spine[i], b = spine[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.abs(dx) + Math.abs(dy); if ((dx && dy) || l !== j - i - 2) continue;
    spine.splice(i + 1, j - i - (l ? 1 : 0), ...Array.from({ length: Math.max(0, l - 1) }, (_, k) => ({ x: a.x + Math.sign(dx) * (k + 1), y: a.y + Math.sign(dy) * (k + 1) }))); break;
  }
  const add = (x: number, y: number) => { if (inside(d, x, y)) set.add(y * d.w + x); };
  if (width < 2 || spine.length < 2) { for (const p of spine) add(p.x, p.y); return [...set]; }
  // An even width has its middle on a line between tiles, south-east of the one pointed at, as the square brush has.
  const lean = width % 2 ? 0 : 0.5, r = width / 2 - 0.1, first = line[0], last = line[line.length - 1];
  // Both ends are cut straight across the way the line runs there.
  const outward = (e: Pt, on: readonly Pt[]): Pt => { const q = on.find((p) => far(p, e) > 1) ?? on[on.length - 1], l = far(q, e) || 1; return { x: (e.x - q.x) / l, y: (e.y - q.y) / l }; };
  const ends = [{ e: first, u: outward(first, line) }, { e: last, u: outward(last, [...line].reverse()) }];
  for (const p of line) for (let y = Math.floor(p.y + lean - r); y <= p.y + lean + r; y++) for (let x = Math.floor(p.x + lean - r); x <= p.x + lean + r; x++) {
    const cx = x + 0.5 - lean, cy = y + 0.5 - lean; if (Math.hypot(cx - p.x, cy - p.y) > r || ends.some(({ e, u }) => far(p, e) < r && (cx - e.x) * u.x + (cy - e.y) * u.y > 0.6 + lean / 4)) continue;
    add(x, y);
  }
  // Take off single teeth and fill single gaps along the sides: neither is meant, and both would show in the kerb.
  const has = (x: number, y: number) => inside(d, x, y) && set.has(y * d.w + x), round = (t: number) => { const x = t % d.w, y = (t / d.w) | 0; return +has(x - 1, y) + +has(x + 1, y) + +has(x, y - 1) + +has(x, y + 1); };
  for (let pass = 0; pass < 2; pass++) {
    for (const t of [...set]) if (round(t) < 2) set.delete(t);
    for (const t of [...set]) for (const s of [t - 1, t + 1, t - d.w, t + d.w]) if (s >= 0 && s < d.w * d.h && Math.abs((s % d.w) - (t % d.w)) < 2 && !set.has(s) && round(s) > 2) set.add(s);
  }
  return [...set];
}

/** A circle or an oval that fills the box between two corners. */
export function ovalTiles(d: Dim, a: Pt, b: Pt): number[] {
  const r = rectOf(d, a, b), out: number[] = [], cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (((x + 0.5 - cx) / r.w) ** 2 + ((y + 0.5 - cy) / r.h) ** 2 <= 0.25 + 1e-9) out.push(y * d.w + x);
  return out;
}
