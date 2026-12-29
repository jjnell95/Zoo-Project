import type { Building, GuestGroup, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { feel, type Visit } from './guest-memory.ts';

/** The party keeps a list of first sightings. Visiting an empty enclosure
 * or naming an animal as a favorite is not enough for a print or a pin. */
export function printSubject(g: GuestGroup): SpeciesId | undefined {
  const favorite = g.loves.find(id => g.seen.includes(id) && Object.hasOwn(SPECIES,id));
  if (favorite) return favorite;
  for (let i=g.seen.length-1; i>=0; i--) if (Object.hasOwn(SPECIES,g.seen[i])) return g.seen[i];
}

/** Each wall holds the last six different subjects, so the cost of a
 * studio in a packed park stays fixed. Never keep a departed guest alive. */
export function finishPrint(b: Building, g: GuestGroup, v: Visit, tick: number) {
  const species = printSubject(g);
  if (!species || v.portrait) return;
  const favorite = g.loves.includes(species);
  v.portrait = species;
  if (favorite) feel(g, 5);
  const wall = b.gallery ??= [];
  const index = wall.findIndex(p => p.species === species);
  if (index >= 0) wall.splice(index, 1);
  wall.unshift({species, name:g.name, tick, favorite});
  if (wall.length > 6) wall.pop();
}

export function earnPin(s: Sim, b: Building, g: GuestGroup, v: Visit) {
  if (v.ranger || g.seen.length < 3 || new Set(g.seen.filter(id=>Object.hasOwn(SPECIES,id))).size < 3) return;
  v.ranger = true;
  const pins = g.members.length*v.parties;
  b.pins = (b.pins ?? 0) + pins;
  const counters = s.state.counters;
  counters.rangerPins = (counters.rangerPins ?? 0) + pins;
  g.learning = Math.min(100, g.learning + 8);
  feel(g, 6);
}
