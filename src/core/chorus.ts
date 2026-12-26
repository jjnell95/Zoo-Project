import type {SpeciesId} from './types.ts';

/** A pack member hears a call, sits up and takes a breath before joining.
 * The reply itself uses this same clock in the park and in a habitat test. */
export const HOWL_TICKS=42;
export const packCall=(id:SpeciesId)=>id==='gray_wolf'||id==='coyote';
