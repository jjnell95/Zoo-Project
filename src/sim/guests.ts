import type { Sim, GuestGroup } from '../core/types.ts';
export function tickGuests(_s: Sim): void {}
export function spawnGroup(_s: Sim): GuestGroup | null { return null; }
/** Most common current complaints and praises, for the reports panel. */
export function opinion(_s: Sim): { text: string; tone: -1 | 0 | 1; count: number }[] { return []; }
