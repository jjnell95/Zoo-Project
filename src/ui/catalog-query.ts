// The category, search field and optional facets narrow ONE ordered list.
// Unlocking and affordability answer different questions from animal taste.
import { SPECIES } from '../content/index.ts';
import { REGIONS, type RegionId } from '../content/regions.ts';
import type { Biome, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { holds } from '../sim/animal-escape.ts';
import { homeSpecies } from '../sim/coastal.ts';
import { compatible, starterArea } from '../sim/community.ts';
import type { Category } from './app.ts';
import { departments, lockReason, matches, type Item } from './catalogue.ts';
import { BIOME } from './text.ts';

export interface Facets {
  unlocked?: boolean;
  affordable?: boolean;
  pinned?: boolean;
  biome?: Biome;
  collection?: SpeciesDef['group'];
  region?: RegionId;
  room?: number;
  exhibit?: number;
}
export interface CatalogQuery {
  scope: Category | 'all' | 'wildlife';
  text: string;
  department: string;
  sort: string;
  facets: Facets;
}
export const collections = { land: 'Land animals', marine: 'Ocean animals', prehistoric: 'Prehistoric animals', cryptid:'Myths and cryptids' };
export const affordable = (sim: Sim, i: Item) => !!sim.state.freeBuild || !i.price || sim.state.money >= i.price;

export function facetNames(f: Facets, sim: Sim) {
  return [f.unlocked && 'Unlocked', f.affordable && 'Affordable', f.pinned && 'Pinned', f.biome && BIOME[f.biome],
    f.region && REGIONS[f.region].label, f.collection && collections[f.collection],
    f.room && 'Up to ' + f.room + ' tiles', f.exhibit && ('Match · ' + (sim.d.byId.exhibit(f.exhibit)?.name ?? 'Exhibit removed'))
  ].filter((x): x is string => !!x);
}

/** Current neighbors and fence, deliberately independent of space, terrain,
 * locks and money. Adopt still previews an actual position and group. */
export function communityMatch(sim: Sim, exhibit: number, id: SpeciesId): boolean {
  const ex = sim.d.byId.exhibit(exhibit);
  if (!ex) return false;
  const sp = homeSpecies(id, ex.tank);
  if ((sp.water === 'aquatic') !== ex.tank) return false;
  const herd = sim.d.animalsIn(exhibit);
  if (ex.tank && herd.length && (sp.salinity ?? 'salt') !== ex.salinity) return false;
  if (herd.some(a => a.species !== id && !compatible(a.species, id))) return false;
  return holds(sim, exhibit, id).ok;
}

const regions = new Map<RegionId, Set<string>>();
function inRegion(key: RegionId, it: Item) {
  if (!regions.has(key)) {
    const r = REGIONS[key];
    regions.set(key, new Set([...r.animals.map(id=>'a:'+id), ...[...r.ground,...r.canopy].map(id=>'r:'+id)]));
  }
  return regions.get(key)!.has(it.key);
}

export function inScope(i: Item, scope: CatalogQuery['scope'], sim: Sim) {
  const only = sim.scenario.only;
  return (!i.species || !only || only.includes(i.species)) &&
    (scope === 'all' || (scope === 'wildlife' ? !!i.species : i.cat === scope));
}

export function queryItems(items: Item[], sim: Sim, q: CatalogQuery, pinned: (key: string) => boolean,
  likes?: (it: Item) => boolean) {
  const f = q.facets;
  const list = items.filter(i => {
    if (!inScope(i, q.scope, sim)) return false;
    if (q.text && !matches(i, q.text)) return false;
    if (q.department && !departments(i).includes(q.department)) return false;
    if (f.pinned && !pinned(i.key)) return false;
    if (f.biome && !i.biomes?.includes(f.biome)) return false;
    if (f.region && !inRegion(f.region, i)) return false;
    if (f.collection && (!i.species || SPECIES[i.species].group !== f.collection)) return false;
    if (f.room && (!i.species || starterArea([i.species]) > f.room)) return false;
    if (f.affordable && !affordable(sim,i)) return false;
    if (f.unlocked && lockReason(sim,i)) return false;
    if (f.exhibit && (!i.species || !communityMatch(sim,f.exhibit,i.species))) return false;
    return !likes || likes(i);
  });
  const byName = (a: Item,b: Item) => a.name.localeCompare(b.name, 'en');
  if (q.sort === 'abc') list.sort(byName);
  if (q.sort === 'price') list.sort((a,b) => a.price - b.price || byName(a,b));
  return list;
}
