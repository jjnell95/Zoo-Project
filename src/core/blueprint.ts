// A blueprint: part of a zoo as a drawing that can be turned, mirrored and set down anywhere. Ground, water, hills, paths, fences, plants and
// buildings. Never animals, people or money. Everything in one is counted from its own north-west corner, and its edges and corners are numbered
// as on a map of its own size (grid.ts). A blueprint is never changed once it is made: whatever alters one makes another.
import type { GroupPlans, BarrierId, BuildingId, Coat, Facade, EdgingId, PaintId, PathId, Prop, Rot, SpeciesId, TerrainId } from './types.ts';

export const PRINT_SIDE = 40;                                // tiles along a side at most
/** What is taken from an area: all of it, the ground and plants, what guests walk on and use, or whole exhibits. */
export type PrintPart = 'all' | 'garden' | 'built' | 'exhibit';
/** `paint` and `words` are the building's own. One without them wears the colors of the zoo it stands in, and a sign finds its own words. */
export interface PrintStand { def: BuildingId; x: number; y: number; rot: Rot; paint?: Coat; words?: string; facade?: Facade; course?:import('./lure.ts').Course; program?:import('./marine.ts').MarineProgram; schedule?:import('./events.ts').Schedule }
/** An enclosure that is closed all the way around. `at` is a tile in it. */
export interface PrintRoom { at: number; name?: string; species?: SpeciesId; community?: SpeciesId[]; groups?:GroupPlans; sizes?: Partial<Record<SpeciesId, number>>; family?: true; tankDepth?:import('./tank-depth.ts').TankDepth; tankLight?:import('./tank-light.ts').TankLight; viewPlan?:import('./visiting.ts').ViewPlan; aviary?:import('./aviary.ts').Aviary; gallery?:import('./gallery.ts').Gallery; feedingSpot?:number; salinity?: 'fresh' | 'salt'; gate?: number; stain?: PaintId }
export interface Blueprint {
  name: string; w: number; h: number;
  soil: (TerrainId | null)[]; path: (PathId | null)[];       // per tile. A tile with neither, and no building on it, is no part of the blueprint and stays as it is
  edging?: (EdgingId | null)[];                              // per tile, what runs along a path. Absent: no borders anywhere
  fence: [number, BarrierId][];
  plants: Omit<Prop, 'id'>[]; stands: PrintStand[]; rooms: PrintRoom[];
  rise?: number[];                                           // per corner, levels above the lowest. Absent: it lies the way the land does
}
/** The rectangle of a map that something is taken from. With `exhibit`, no other exhibit in it counts. */
export interface Area { x: number; y: number; w: number; h: number; exhibit?: number }
