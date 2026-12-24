import { SPECIES } from '../content/species.ts';
import { fossilGroups } from '../core/prehistory.ts';
import type { Animal, Sim, SpeciesId } from '../core/types.ts';

const categories = ['All species', 'Fossil Coast', 'Dinosaurs', 'Ancient seas'] as const;
const groups = new Map<SpeciesId, string[]>();

/** Keep the original within-exhibit shortcuts. Longer routes visit one
 * animal per species, favouring the one already in front of the camera. */
export function cameraRoutes(sim: Sim, current: Animal) {
  const family = current.exhibit ? sim.d.animalsIn(current.exhibit) : [];
  const nearby = family.length > 1;
  const routes = new Map<string, readonly Animal[]>([[nearby ? 'This habitat' : 'All animals', nearby ? family : sim.state.animals]]);
  const species = new Map<SpeciesId, Animal>();
  for (const a of sim.state.animals) {
    if (a.id === current.id || !species.has(a.species)) species.set(a.species, a);
  }
  const roster = Array.from(species.values());
  for (const group of categories) {
    const stops =
      group === 'All species'
        ? roster
        : roster.filter(({ species: id }) => {
            if (!groups.has(id)) groups.set(id, fossilGroups(SPECIES[id]));
            return groups.get(id)!.includes(group);
          });
    if (stops.length && (stops.length > 1 || group !== 'All species')) routes.set(group, stops);
  }
  return routes;
}
