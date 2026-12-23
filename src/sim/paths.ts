import type { Sim } from '../core/types.ts';
/** Path-tile route from one path tile to another, excluding the start, or null. Cached distance fields per target. */
export function route(_s: Sim, _from: number, _to: number): number[] | null { return null; }
/** Steps from `from` to `to` on paths, Infinity when not connected. */
export function pathDistance(_s: Sim, _from: number, _to: number): number { return Infinity; }
/** Path tiles from which an exhibit can be watched (within 3 tiles, some view through the barrier), best first. */
export function viewSpots(_s: Sim, _exhibit: number): number[] { return []; }
export function nearestPath(_s: Sim, _x: number, _y: number, _max?: number): number { return -1; }
/** Is the tile walkable path connected to the entrance? */
export function connected(_s: Sim, _tile: number): boolean { return false; }
