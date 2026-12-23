// What an exhibit is called until the player thinks of something better: "Exhibit 3" while it is empty, "Lion Exhibit" once somebody lives there.
import type { SpeciesId } from '../core/types.ts';
import { SPECIES_IDS } from '../content/index.ts';

/** A name that only says which one it is. */
export const PLAIN = /^(Exhibit|Tank) \d+$/;
const title = (id: string) => id.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
/** The id is the everyday name: "gray_wolf" makes a "Gray Wolf Exhibit", where the catalog name can be a mouthful. */
export const residentName = (id: SpeciesId, tank: boolean) => `${title(id)} ${tank ? 'Tank' : 'Exhibit'}`;
const BY_TITLE = new Map(SPECIES_IDS.map(id => [title(id), id]));
/** The species an exhibit was named after by itself, or null when the player had a hand in it. */
export function autoName(name: string): SpeciesId | null {
  let id = known.get(name);
  if (id === undefined) { const m = /^(.+) (Exhibit|Tank)( \d+)?$/.exec(name); id = (m && BY_TITLE.get(m[1])) ?? null; if (known.size > 500) known.clear(); known.set(name, id); }
  return id;
}
const known = new Map<string, SpeciesId | null>();
/** Names given by older versions, in today's words. Anything the player typed is left alone. */
export function modernName(name: string): string {
  const plain = /^Yard( \d+)$/.exec(name), old = /^(.+) (yard|tank)( \d+)?$/.exec(name);
  if (plain) return `Exhibit${plain[1]}`;
  const id = old && SPECIES_IDS.find(q => q.replace(/_/g, ' ') === old[1].toLowerCase());
  return id ? `${residentName(id, old![2] === 'tank')}${old![3] ?? ''}` : name;
}
