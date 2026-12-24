// Search the dig book by species, fossil group, dig site, age or locality.
// Index the pairs, so one match at a shared quarry doesn't select every
// animal from that quarry, or a different site that yields the same animal.
import { DIGS, SPECIES } from '../content/index.ts';
import type { SpeciesId } from '../core/types.ts';
import { fossilGroups, fossilWords } from '../core/prehistory.ts';

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const index = DIGS.flatMap((site) =>
  (Object.keys(site.yields) as SpeciesId[]).map((id) => {
    const sp = SPECIES[id];
    const text = fold([sp.name, sp.latin, fossilWords(sp), ...fossilGroups(sp), site.name, site.age, site.place].join(' '));
    return { id, site: site.id, text };
  }),
);

export function fossilSearch(query: string) {
  const terms = fold(query).split(' ');
  const species = new Set<SpeciesId>(),
    sites = new Set<string>();
  for (const { id, site, text } of index) {
    if (terms.every((t) => text.includes(t))) {
      species.add(id);
      sites.add(site);
    }
  }
  return { species, sites };
}
