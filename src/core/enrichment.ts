import type { Animal, BuildingId, Sim, SpeciesId } from './types.ts';

/** The toy must still be there. The simulation stores its centre in the
 * existing target coordinates while the animal faces it. */
export function activeToy(s: Sim, a: Animal): BuildingId | undefined {
  if (a.plan !== 'toy' || a.act !== 'enrich') return;
  const w = s.state.world, x = Math.floor(a.tx), y = Math.floor(a.ty);
  if (x < 0 || x >= w.w || y < 0 || y >= w.h || Math.hypot(a.x - a.tx, a.y - a.ty) > 2.75) return;
  const id = s.d?.buildingAt?.[x + w.w * y];
  return id ? s.d.byId.building(id)?.def : undefined;
}

export type Foraging = 'termite_feeder' | 'browse_rack' | 'scent_log';
export const foraging = (id?: BuildingId): id is Foraging =>
  id === 'termite_feeder' || id === 'browse_rack' || id === 'scent_log';

// This is play. Neither the barrel nor the visible morsel dispenses an
// extra keeper ration. Two pick-up, inspection and opening cycles per visit.
export const PUZZLE_TICKS=126;
export const puzzleStep=(until:number,tick:number)=>{
  const t=Math.min(PUZZLE_TICKS,Math.max(0,tick+PUZZLE_TICKS-until));
  return 2*t/PUZZLE_TICKS-(t>=PUZZLE_TICKS*.5?1:0);
};

/** Short captions for an animal in the exhibit or the wildlife camera. */
export function atToy(toy: BuildingId | undefined, animal: SpeciesId) {
  switch (toy) {
    case 'termite_feeder':
      if (animal === 'guineafowl'||animal === 'wild_turkey') return 'Pecking at termites';
      if (animal === 'chimpanzee') return 'Fishing for termites';
      if (animal === 'aardwolf' || animal === 'giant_anteater' || animal === 'pangolin' || animal==='ground_pangolin'|| animal==='echidna' || animal === 'aardvark') return 'Licking up termites';
      return 'Digging for insects';
    case 'browse_rack':
      return animal === 'elephant' || animal === 'asian_elephant' ? 'Pulling down branches' : 'Stripping leaves from the rack';
    case 'lure_reel': return 'Playing with the lure';
    case 'scent_log': return 'Investigating a scent';
    case 'salt_lick': return 'Licking salt';
    case 'puzzle_feeder': return animal==='tufted_capuchin'?'Turning a treat in its hands':'Working out the treat barrel';
    case 'tire_swing': return 'Playing on the tire swing';
    case 'toy_ball': return 'Playing with a ball';
    case 'ice_block': return 'Licking an ice treat';
    case 'scent_post': return 'Scratching on the post';
    case 'basking_lamp': return 'Basking under a heat lamp';
    case 'climbing_frame': return 'Exploring the climbing bars';
    case 'mud_wallow': return 'Wallowing in mud';
    case 'hide_box': return 'Exploring a burrow';
  }
}
