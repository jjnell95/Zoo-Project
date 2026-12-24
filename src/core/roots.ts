import type { PropDef } from './types.ts';

export type Water = 'fresh' | 'salt' | null;

/** Auto-built aquariums and keeper advice should use submerged plants,
 * even if a creative player can also place a marsh tree along the edge. */
export function tankPlant(plant: PropDef, salinity: Water): boolean {
  return growsOn(plant, salinity, true) && (plant.needs !== 'any' || plant.kind === 'rock');
}

/** Ponds are terrain. A tank has its own salinity independent of the
 * material under the glass. Use the same rule in the brush and the sim. */
export function growsOn(plant: PropDef, water: Water, tank = false): boolean {
  switch (plant.needs) {
    case 'any':
      return true;
    case 'tidal':
      return water === 'salt';
    case 'tank':
      return tank;
    case 'water':
      return !!water && !tank;
    default:
      return !tank && !water;
  }
}
