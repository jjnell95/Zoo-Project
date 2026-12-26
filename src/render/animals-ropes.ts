// Between the simulation and the pose: what an animal up on the ropes has hold of in this frame, read off the ropes as they hang.
import type { Animal, Sim } from '../core/types.ts';
import { climbAt, freeAt, isTreetop, KNACKS, ropeAt, sagOf, seatAt } from '../core/treetops.ts';
import { wayUp } from '../sim/animal-treetop.ts';
import type { Net } from '../sim/treetops.ts';
import type { Hold, Grip } from './animals-climbing.ts';

/** The ordinary act that comes nearest to one on the ropes, for the parts of the pose that are the same on the ground. */
export function highAct(a: Animal): Animal['act'] {
  if (a.act !== 'swing' && a.act !== 'climb') return a.act;
  if (a.aloft?.way !== 'rope') return 'walk';
  const style = isTreetop(a.species) && KNACKS[a.species].style;
  return style === 'run' ? 'run' : style === 'balance' ? 'walk' : 'swing';
}
/** Where a drawing stands: its place, the height of its feet, the way it faces and the tiles to a metre of it. */
export interface Stand { x: number; floor: number; z: number; heading: number; scale: number }
export interface Footing { hold?: Hold; beam: boolean; slope: number; lift: number }
const NONE: Footing = { beam: false, slope: 0, lift: 0 };
/** Null when it stands on its own feet, on the ground or on a deck, and needs nothing but the ordinary pose. */
export function onRopes(sim: Sim, net: Net, a: Animal, k: Stand, grip: Grip): Footing {
  const p = a.aloft, at = p && net.stops.get(p.at); if (!p || !at || !isTreetop(a.species)) return NONE;
  const knack = KNACKS[a.species], dx = k.x - at.x, dz = k.z - at.y, c = Math.cos(k.heading), s = Math.sin(k.heading), scale = k.scale;
  const base = { x: k.x, y: k.floor, z: k.z, c, s, scale, grip, deck: at.deck };
  if (p.way === 'up' || p.way === 'down') {
    const { part } = climbAt(wayUp(sim, a, knack, at), p.d); if (part === 'walk') return NONE;
    const out = Math.hypot(dx, dz);
    return { ...NONE, hold: { ...base, mode: part, rope: { x0: 0, y0: 0, h0: 0, x1: 1, y1: 0, h1: 0 }, len: 1, sag: 0, d: 0, free: 1, moving: true, skin: out - at.skin, edge: out - at.rim } };
  }
  if (p.way === 'deck' && knack.style === 'crawl') { const out = Math.hypot(dx, dz); return { ...NONE, hold: { ...base, deck: 1e3, mode: 'post', rope: { x0: 0, y0: 0, h0: 0, x1: 1, y1: 0, h1: 0 }, len: 1, sag: 0, d: 0, free: 1, moving: a.act === 'swing' || a.act === 'climb', skin: out - at.mast, edge: 1e3 } }; }
  const to = p.way === 'rope' && p.to ? net.stops.get(p.to) : undefined; if (!to) return NONE;
  const len = Math.hypot(to.x - at.x, to.y - at.y), ux = (to.x - at.x) / len, uz = (to.y - at.y) / len, d = Math.min(len, Math.max(0, dx * ux + dz * uz)), sag = sagOf(len);
  const rope = { x0: at.x, y0: at.y, h0: at.tie, x1: to.x, y1: to.y, h1: to.tie }, free = freeAt(d, len, seatAt(at.rim, knack), seatAt(to.rim, knack)), moving = a.act === 'swing';
  if (knack.style === 'run' && free >= 0.999) { const e = 0.08 / len, u = d / len; return { beam: true, slope: Math.atan2(ropeAt(rope, Math.min(1, u + e), sag) - ropeAt(rope, Math.max(0, u - e), sag), 0.16), lift: 0.019 }; }
  return { ...NONE, hold: { ...base, deck: d < len / 2 ? at.deck : to.deck, mode: knack.style, rope, len, sag, d, free, moving, skin: 0,
    edge: d < len / 2 ? at.rim - d : len - to.rim - d } };
}
