import type { Sim, Animal, Sighting } from '../core/types.ts';
export function tickExposure(_s: Sim): void {}
/** What a guest standing at x,y can see now, clearest first. */
export function sightings(_s: Sim, _x: number, _y: number): Sighting[] { return []; }
/** Who is pressing on this animal, strongest first. */
export function exposureOn(_s: Sim, _a: Animal): { total: number; flight: number; sources: { group: number; distance: number; amount: number }[] } { return { total: 0, flight: 0, sources: [] }; }
/** Refresh d.exposure for the overlay. Called about once a second by the renderer while the overlay is on. */
export function exposureField(_s: Sim): void {}
