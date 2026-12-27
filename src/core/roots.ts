import { WATER_DROP, type PropDef } from './types.ts';

/** Vertical offset from the bank for plants and shells supported by water.
 * Both a browsing animal and the model need the same base for the leaves.
 * A tree rooted in the soil uses the local relief instead. */
export function pondBase(p: PropDef, scale: number): number | undefined {
  if (p.id === 'clam_bed') return undefined; // buried in the actual bottom
  if (p.needs === 'water') return -WATER_DROP + .004;
  if (p.needs === 'tidal' || p.needs==='bank' || p.id === 'reeds' || p.id === 'papyrus' || p.id === 'cattail' ||
      p.id === 'soft_rush' || p.id === 'sea_stars' || p.id === 'urchin_pool' || p.id === 'mussel_bed')
    return -WATER_DROP - p.height * scale * .23;
  return undefined;
}

export const PLANT_SIZES = { small: 0.85, medium: 1, large: 1.15 } as const;
export const canClump = (p: PropDef) => p.size === 1 && p.kind !== 'rock';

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
      return tank && (plant.salinity??'salt')===water;
    case 'bank':
      return !tank&&(!water||!plant.salinity||plant.salinity===water);
    case 'water':
      return !!water && !tank&&(!plant.salinity||plant.salinity===water);
    default:
      return !tank && !water;
  }
}

/** Explain the same substrate check in the brush, the arrangement preview and a stamp. */
export function plantingError(plant: PropDef, water: Water, tank = false, dry = 'dry land'): string {
  if (growsOn(plant, water, tank)) return '';
  const need = plant.needs === 'tank' && tank ? (plant.salinity==='fresh'?'needs a freshwater tank':'needs a saltwater tank') :
    plant.needs === 'tank' ? 'only lives in a tank' :
    plant.needs === 'tidal' ? 'needs a saltwater pond or tank' :
    plant.needs === 'bank' ? (plant.salinity==='fresh'?'needs land or a freshwater pond':'needs land or a pond') :
    plant.needs === 'water' ? (plant.salinity==='fresh'?'needs a freshwater pond':'needs a pond') : 'needs ' + dry;
  return plant.name + ' ' + need + '.';
}
