import type { Coat,Facade } from './types.ts';
import type { GardenMix } from './plant-mix.ts';

/** A copy in the park, independent of the browser's Workshop library.
 * Paving changes the drawing only. A district mix is a planting brush,
 * never permission to remove or replace the living collection. */
export interface Finish { name:string; facade:Facade; paint:Coat }
export const PAVING=['existing','limestone','hardwood','mixed'] as const;
export type Paving=typeof PAVING[number];
export interface District {
  id:number;
  name:string;
  style:Finish;
  buildings:number[];
  held:number[];  // linked, with a local design retained until explicitly reset
  paving:Paving;
  paths:number[];
  garden?:GardenMix;
}
export type Plan=Omit<District,'id'>;
/** Zero makes a new district. Removing a district leaves the current
 * clothes on buildings and reveals the path materials underneath. */
export type DistrictOrder={type:'district';id:number;plan:Plan|null};
export const DISTRICT_LIMIT=48;
export const DISTRICT_NAME=36;
