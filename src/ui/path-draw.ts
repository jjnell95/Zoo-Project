// The ways to lay a path, and what to say about the part of it nobody could walk to.
import type { Sim } from '../core/types.ts';
import { cutOff } from '../sim/paths.ts';
import { brushTiles, pathTiles, rectOf, rectTiles, type Dim, type Pt } from './geom.ts';
import { plural } from './text.ts';
import type { IconId } from './icons.ts';
import { bow, ovalTiles, ribbon, steady, type Bend } from './curve.ts';

export type PathMode = 'line' | 'curve' | 'brush' | 'plaza' | 'round';
export const PATH_MODES: { v: PathMode; name: string; ic: IconId; title: string }[] = [
  { v: 'line', name: 'Line', ic: 'line', title: 'Line: drag a path with one corner' },
  { v: 'curve', name: 'Curve', ic: 'curve', title: 'Curve: drag a smooth bend from end to end' },
  { v: 'brush', name: 'Brush', ic: 'brush', title: 'Brush: paint a path wherever you drag' },
  { v: 'plaza', name: 'Plaza', ic: 'yard', title: 'Plaza: drag from corner to corner and fill it' },
  { v: 'round', name: 'Round', ic: 'round', title: 'Round plaza: drag from corner to corner for a circle or an oval' },
];
/** A stroke under way: where it began, every tile brushed so far, the way a line set out, and the drag itself in fractions of a tile. */
export interface PathStroke { from: Pt; seen: ReadonlySet<number>; xFirst: boolean; trail?: readonly Pt[] }
const middle = (p: Pt): Pt => ({ x: p.x + 0.5, y: p.y + 0.5 });

/** The tiles a path would take if the player let go at `to`. Without a stroke, the ones it would begin with. */
export function drawPath(d: Dim, mode: PathMode, width: number, to: Pt, s: PathStroke | null, bend: Bend = 'free'): { tiles: number[]; note: string } {
  if (mode === 'plaza') { const from = s?.from ?? to, r = rectOf(d, from, to); return { tiles: rectTiles(d, from, to), note: `${r.w} by ${r.h} tiles` }; }
  if (mode === 'round') { const from = s?.from ?? to, r = rectOf(d, from, to); return { tiles: ovalTiles(d, from, to), note: r.w === r.h ? r.w > 1 ? `Circle, ${r.w} tiles across` : '1 tile' : `Oval, ${r.w} by ${r.h} tiles` }; }
  // A press that has not gone anywhere yet lays what one click would.
  const moved = !!s && (s.from.x !== to.x || s.from.y !== to.y || (s.trail?.length ?? 0) > 2), dab = () => brushTiles(d, to, width);
  const tiles = !s ? dab() : mode === 'curve' ? moved ? ribbon(d, bow(middle(s.from), middle(to), bend, s.trail ?? []), width) : dab()
    : mode === 'brush' ? !s.trail ? [...s.seen] : moved ? ribbon(d, steady([middle(s.from), ...s.trail, middle(to)]), width) : dab() : pathTiles(d, s.from, to, s.xFirst, width);
  return { tiles, note: plural(tiles.length, 'tile') };
}

/** The part of a stroke that guests could not get to, and a word about it. `refused` tiles are not going to be path at all. */
export function pathGap(sim: Sim, tiles: readonly number[], refused: readonly number[] = []): { cut: number[]; warn: string } {
  const no = new Set(refused), laid = tiles.filter(t => !no.has(t)), cut = cutOff(sim, laid);
  return { cut, warn: !cut.length ? '' : cut.length === laid.length ? 'This path does not reach the front gate yet.' : 'Part of this path does not reach the front gate yet.' };
}
