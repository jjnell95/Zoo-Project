// What a sign says. A pure question about the zoo as it stands: the picture, the panel and the tool all ask it here.
import type { Building, BuildingId, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIES } from '../content/species.ts';
import { clamp, footprint } from '../core/grid.ts';
import { dayDate } from '../core/dates.ts';
import { awardOn, isTrophy } from './trophies.ts';

/** As much as still reads from across the plaza. */
export const MOST_WORDS = 28;
/** How far a sign looks for the exhibit it stands for, in tiles from the middle of its own. */
const NEAR = 2.6;
export const isSign = (def: BuildingId): def is 'exhibit_sign' | 'welcome_arch' => def === 'exhibit_sign' || def === 'welcome_arch';
type Spot = Pick<Building, 'def' | 'x' | 'y' | 'rot'>;

/** The exhibit a sign stands for: the nearest, and between two as near the one it has its back to. */
export function exhibitBeside(s: Sim, b: Spot): Exhibit | undefined {
  const w = s.state.world, [fw, fd] = footprint(BUILDINGS[b.def], b.rot), cx = b.x + fw / 2, cy = b.y + fd / 2, a = b.rot * Math.PI / 2, r = Math.ceil(NEAR);
  let best = 0, least = NEAR;
  for (let y = clamp(Math.floor(cy) - r, 0, w.h - 1); y <= Math.min(w.h - 1, Math.floor(cy) + r); y++) for (let x = clamp(Math.floor(cx) - r, 0, w.w - 1); x <= Math.min(w.w - 1, Math.floor(cx) + r); x++) {
    const id = s.d.exhibitAt[y * w.w + x]; if (!id) continue;
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    // Behind it is where the fence is. The front looks along (-sin a, cos a).
    const back = d ? (dx * Math.sin(a) - dy * Math.cos(a)) / d : 0, far = d - back * 0.35;
    if (far < least - 1e-6) { least = far; best = id; }
  }
  return best ? s.d.byId.exhibit(best) : undefined;
}
/** Whose picture goes beside the words: the one they name, or else the one guests come to see, the favorite among those who live there. An empty exhibit shows whom it is being made ready for. */
function star(s: Sim, e: Exhibit, words: string): SpeciesId | undefined {
  const here = [...new Set(s.d.animalsIn(e.id).map(a => a.species))], said = ` ${words.toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`, named = (id: SpeciesId) => (said.includes(` ${id.replace(/_/g, ' ')}`) ? id.length : 0);
  return here.sort((a, b) => named(b) - named(a) || SPECIES[b].popularity - SPECIES[a].popularity || (a < b ? -1 : 1))[0] ?? e.intended;
}
export interface SignFace { text: string; /** A small line under it. */ under?: string; /** A small line over it. */ over?: string; species?: SpeciesId; exhibit?: number }
export function signFace(s: Sim, b: Spot & Pick<Building, 'words' | 'award'>): SignFace {
  if (isTrophy(b.def)) { const on = awardOn(s.state, b); return on ? { text: on.award.name, under: dayDate(s.state, on.tick) } : { text: '' }; }
  if (b.def === 'welcome_arch') return b.words ? { text: b.words } : { over: 'Welcome to', text: s.state.zooName };
  const e = exhibitBeside(s, b), face: SignFace = { text: b.words || e?.name || s.state.zooName };
  if (e) { face.exhibit = e.id; const species = star(s, e, face.text); if (species) face.species = species; }
  return face;
}
