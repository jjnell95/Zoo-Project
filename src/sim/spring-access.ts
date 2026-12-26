import type { Building, Sim, SpeciesId } from '../core/types.ts';
import { edgeBetween, idx } from '../core/grid.ts';
import { springSides } from '../core/springs.ts';
import { SPECIES } from '../content/index.ts';
import { groundOf, maskFor, ROCK, WATER } from './animal-nav.ts';

type Site = Pick<Building, 'x' | 'y'>;
export type SpringAccess = 'dry' | 'swim' | 'rocks' | 'blocked';

// The navigation grid is replaced on every build edit. Follow a large pond to
// shore just once, even if the entire troop is choosing where to bathe.
const sites = new WeakMap<Uint8Array, Map<number, SpringAccess>>();
export function springAccess(s: Sim, b: Site): SpringAccess {
  const { solid, walled } = groundOf(s), at = idx(s.state.world, b.x, b.y);
  let cache = sites.get(solid);
  if (!cache) sites.set(solid, cache = new Map());
  const found = cache.get(at);
  if (found) return found;
  const access = approach(s, b, at, solid, walled);
  cache.set(at, access);
  return access;
}

/** The same approach for a proposed spring and a finished one. Never count a
 * diagonal gap or a tile across a fence. Small decorative rocks are passable. */
function approach(s: Sim, b: Site, at: number, solid: Uint8Array, walled: Uint8Array): SpringAccess {
  const w = s.state.world, yard = s.d.exhibitAt[at], water = new Set<number>();
  let rocks = false;
  const dry = (from: number, t: number) => {
    const edge = edgeBetween(w, from, t);
    if (edge < 0 || w.barrier[edge] || walled[edge] || s.d.exhibitAt[t] !== yard) return false;
    if (solid[t] & ROCK) rocks = true;
    if (solid[t] === WATER) water.add(t);
    return !solid[t];
  };
  for (const [pool, t] of springSides(w, b.x, b.y)) if (dry(pool, t)) return 'dry';
  // Dry patches are joined by animal-nav's crossings. For a swim, follow the
  // water to shore. A puddle sealed in by rocks is no way in, even for swimmers.
  if (water.size) {
    const inPool = (t: number) => t === at || t === at + 1 || t === at + w.w || t === at + w.w + 1;
    for (const t of water) for (const q of [t - w.w, t + 1, t + w.w, t - 1]) {
      if (!inPool(q) && !water.has(q) && dry(t, q)) return 'swim';
    }
    if (s.d.byId.exhibit(yard)?.tiles.every(t => inPool(t) || solid[t])) return 'swim';
  }
  return rocks ? 'rocks' : 'blocked';
}

export const canBathe = (access: SpringAccess, id: SpeciesId) =>
  access === 'dry' || (access === 'swim' && !(maskFor(SPECIES[id], false) & WATER));

export function springAdvice(access: SpringAccess): string {
  if (access === 'dry') return '';
  if (access === 'swim') return 'Water keeps macaques out of the hot spring. Clear a dry route by painting grass up to one side.';
  if (access === 'rocks') return 'Big rocks block the hot spring. Clear one dry tile beside the pool.';
  return 'The hot spring is blocked. Move it or leave one dry tile open along a side.';
}

/** In a shared yard a capybara can swim in even when a macaque cannot.
 * Before adoption, use the species the player has planned for the exhibit. */
export function springWarning(s: Sim, b: Site): string {
  const yard = s.d.byId.exhibit(s.d.exhibitAt[idx(s.state.world, b.x, b.y)]);
  if (!yard || yard.tank) return 'Put the hot spring inside a land exhibit for macaques or capybaras.';
  const access = springAccess(s, b);
  if (access === 'swim') {
    const herd = s.d.animalsIn(yard.id);
    if (herd.length ? herd.every(a => a.species !== 'japanese_macaque') : yard.intended && yard.intended !== 'japanese_macaque') return '';
  }
  return springAdvice(access);
}
