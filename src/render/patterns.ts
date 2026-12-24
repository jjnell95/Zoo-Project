import type { SpeciesId } from '../core/types.ts';

// Adult side elevations, in metres. Bind every joint in the animal's
// standing pose, so even an arched back keeps its own stripes. The art
// generator and the renderer use these same measurements.
export const PATTERNS = {
  zebra:           [-.92, 0, 1.12, 2.06],
  giraffe:         [-1.18, .1, 1.8, 4.99],
  tiger:           [-.9, 0, 1.14, 1.35],
  leopard:         [-.67, 0, .86, .99],
  jaguar:          [-.72, 0, .91, 1.01],
  cheetah:         [-.61, 0, .78, 1.14],
  snow_leopard:    [-.61, 0, .76, .92],
  clouded_leopard: [-.55, 0, .68, .73],
  okapi:           [-.87, 0, 1.08, 2.07],
  serval:          [-.5,0,.635,.931],
  ocelot:          [-.565,0,.69,.67],
  grevy:           [-.92, 0, 1.12, 2.06],
} as const satisfies Partial<Record<SpeciesId, [number, number, number, number]>>;
export const PATTERN_SIDE = 640;
export const PATTERN_COLS = 3;
