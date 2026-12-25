// The three ways to lay a path, and what to say about the part of it nobody could walk to.
import type { Sim } from '../core/types.ts';
import { cutOff } from '../sim/paths.ts';
import { brushTiles, pathTiles, rectOf, rectTiles, type Dim, type Pt } from './geom.ts';
import { plural } from './text.ts';
import type { IconId } from './icons.ts';

export type PathMode = 'line' | 'brush' | 'plaza';
export const PATH_MODES: { v: PathMode; name: string; ic: IconId; title: string }[] = [
  { v: 'line', name: 'Line', ic: 'line', title: 'Line: drag a path with one corner' },
  { v: 'brush', name: 'Brush', ic: 'brush', title: 'Brush: paint a path wherever you drag' },
  { v: 'plaza', name: 'Plaza', ic: 'yard', title: 'Plaza: drag from corner to corner and fill it' },
];
/** A stroke under way: where it began, every tile brushed so far, and the way a line set out. */
export interface PathStroke { from: Pt; seen: ReadonlySet<number>; xFirst: boolean }

/** The tiles a path would take if the player let go at `to`. Without a stroke, the ones it would begin with. */
export function drawPath(d: Dim, mode: PathMode, width: number, to: Pt, s: PathStroke | null): { tiles: number[]; note: string } {
  if (mode === 'plaza') { const from = s?.from ?? to, r = rectOf(d, from, to); return { tiles: rectTiles(d, from, to), note: `${r.w} by ${r.h} tiles` }; }
  const tiles = !s ? brushTiles(d, to, width) : mode === 'brush' ? [...s.seen] : pathTiles(d, s.from, to, s.xFirst, width);
  return { tiles, note: plural(tiles.length, 'tile') };
}

/** The part of a stroke that guests could not get to, and a word about it. `refused` tiles are not going to be path at all. */
export function pathGap(sim: Sim, tiles: readonly number[], refused: readonly number[] = []): { cut: number[]; warn: string } {
  const no = new Set(refused), laid = tiles.filter(t => !no.has(t)), cut = cutOff(sim, laid);
  return { cut, warn: !cut.length ? '' : cut.length === laid.length ? 'This path does not reach the front gate yet.' : 'Part of this path does not reach the front gate yet.' };
}
