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
  amur_tiger:      [-1,0,1.28,1.55],
  aardwolf:        [-.43,0,.59,.72],
  guineafowl:      [-.36,0,.29,.58],
  white_rhino:     [-1.62,0,1.56,1.94],
  hippo:           [-1.56,0,1.32,1.63],
  elephant:        [-1.97,0,2.83,3.51],
  chital:          [-.715,0,.69,1.27],
  fishing_cat:     [-.496,0,.579,.623],
  gray_wolf:       [-.778,0,.691,1.132],
  brown_bear:      [-.837,0,.984,1.32],
  black_bear:      [-.68,0,.768,1.046],
  polar_bear:      [-.988,0,1.25,1.371],
  hyena:           [-.606,0,.77,1.238],
  lion:            [-.897,0,1.08,1.396],
  black_panther:   [-.67,0,.86,.99],
  scottish_wildcat:[-.332,0,.385,.463],
  sand_cat:        [-.29,0,.335,.356],
  fallow_deer:     [-.796,0,1.045,1.32],
  sumatran_tiger:  [-.9,0,1.14,1.35],
} as const satisfies Partial<Record<SpeciesId, [number, number, number, number]>>;
// Both sheets use identical normalized coordinates and cell order.
export const PATTERN_SIDE = 512;
export const PATTERN_SMALL = 256;
export const PATTERN_COLS = 5;
