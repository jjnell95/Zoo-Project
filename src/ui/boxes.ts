// Where things may lie on the screen: what floats over the ground keeps off the animals and the panels, and a first view keeps clear of the bars.
import type { Pt } from './geom.ts';

export interface Box { l: number; t: number; r: number; b: number }
export const meets = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
export const within = (a: Box, b: Box) => a.l >= b.l && a.r <= b.r && a.t >= b.t && a.b <= b.b;
export const grow = (a: Box, by: number): Box => ({ l: a.l - by, t: a.t - by, r: a.r + by, b: a.b + by });
export const boxOf = (r: { left: number; top: number; right: number; bottom: number }): Box => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });

/** Whether a room that was `before` and is `now` has lost ground, and the spot was in it: what lay off the screen or under a panel already is not newly covered. */
export const takes = (before: Box, now: Box, at: Pt) => within({ l: at.x, t: at.y, r: at.x, b: at.y }, before) && !within(before, now);

/** The side of the speaker a remark hangs on. `x`, `y` is its top left corner, `tail` how far along its edge the point sits, in pixels. */
export interface Spot { side: 'up' | 'down' | 'left' | 'right'; slide: -1 | 0 | 1; x: number; y: number; tail: number }
const GAP = 12, REACH = 16, NIB = 18;                        // off the head and feet, off either side, and the least from a corner to the point
/** One place a remark `w` by `h` could hang from somebody whose head and feet are here. */
export function spotAt(side: Spot['side'], slide: Spot['slide'], head: Pt, foot: Pt, w: number, h: number): Spot {
  if (side === 'left' || side === 'right') return { side, slide: 0, x: side === 'left' ? head.x - REACH - w : head.x + REACH, y: (head.y + foot.y - h) / 2, tail: h / 2 };
  const tail = w / 2 - slide * (w / 2 - Math.min(NIB, w / 2)); return { side, slide, x: head.x - tail, y: side === 'up' ? head.y - GAP - h : foot.y + GAP, tail };
}
/** All of them. Over the head comes first, unless that is towards what must not be hidden: then the one that keeps farthest from it. */
export function spots(head: Pt, foot: Pt, w: number, h: number, shun?: Pt): Spot[] {
  const all = [spotAt('up', 0, head, foot, w, h), spotAt('up', 1, head, foot, w, h), spotAt('up', -1, head, foot, w, h), spotAt('down', 0, head, foot, w, h), spotAt('down', 1, head, foot, w, h), spotAt('down', -1, head, foot, w, h), spotAt('right', 0, head, foot, w, h), spotAt('left', 0, head, foot, w, h)];
  if (!shun) return all; const far = (s: Spot) => Math.hypot(s.x + w / 2 - shun.x, s.y + h / 2 - shun.y);
  return all.map((s, i) => ({ s, i, d: far(s) })).sort((a, b) => b.d - a.d || a.i - b.i).map(x => x.s);
}
export const spotBox = (s: Spot, w: number, h: number): Box => ({ l: s.x, t: s.y, r: s.x + w, b: s.y + h });
/** The first place that lies on the page and touches nothing. */
export const clearSpot = (all: Spot[], w: number, h: number, page: Box, full: readonly Box[]): Spot | null => all.find(s => { const b = spotBox(s, w, h); return within(b, page) && !full.some(f => meets(b, f)); }) ?? null;

/** How to get `what` into `room` with the least fuss: first `scale` the picture about its middle `mid`, then slide it by `dx`, `dy`. What cannot fit is centred. */
export function fitInto(what: Box, room: Box, mid: Pt, least = 0): { scale: number; dx: number; dy: number } {
  const scale = Math.max(least, Math.min(1, (room.r - room.l) / Math.max(1, what.r - what.l), (room.b - room.t) / Math.max(1, what.b - what.t)));
  const to = (v: number, m: number) => m + (v - m) * scale, slide = (lo: number, hi: number, a: number, b: number) => hi - lo > b - a + 0.5 ? (a + b - lo - hi) / 2 : lo < a ? a - lo : hi > b ? b - hi : 0;
  return { scale, dx: slide(to(what.l, mid.x), to(what.r, mid.x), room.l, room.r), dy: slide(to(what.t, mid.y), to(what.b, mid.y), room.t, room.b) };
}
