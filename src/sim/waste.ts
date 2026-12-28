// What the animals leave behind. An exhibit has always had a measure of how dirty it is. This is the part of it that lies on the ground:
// it falls where an animal stands, a keeper walks from one heap to the next with a shovel, and each one taken away leaves the place that much cleaner.
import type { Animal, Exhibit, Sim } from '../core/types.ts';
import { SPECIES } from '../content/species.ts';
import { hash2 } from '../core/rng.ts';
import { waterAt } from './world.ts';

/** x and y in tiles. size: length of the animal it came from, in tiles, grown or not. */
export interface Dropping { x: number; y: number; size: number; meat?: true }
declare module '../core/types.ts' { interface GameState { /** Oldest first. Absent in a zoo that never had any. */ waste?: Dropping[] } }

/** Dirt that one heap stands for, and the most there can be in a zoo. An exhibit is due for cleaning at two. */
const DIRT_EACH = 14;
export const MOST_WASTE = 900;
const SPREAD = 2;                    // heaps more than there is dirt for, before the rain has taken one

const tile = (s: Sim, p: { x: number; y: number }) => { const { w, h } = s.state.world, x = Math.floor(p.x), y = Math.floor(p.y); return x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1; };
/** Dry, open ground in an exhibit. Somebody may have built, dug or paved there since. */
export function lies(s: Sim, p: { x: number; y: number }): number {
  const t = tile(s, p), e = t < 0 ? 0 : s.d.exhibitAt[t];
  return e && !s.d.buildingAt[t] && !s.state.world.path[t] && !waterAt(s.state.world, t) && !s.d.byId.exhibit(e)?.tank ? e : 0;
}
export const wasteIn = (s: Sim, exhibit: number): Dropping[] => (s.state.waste ?? []).filter(p => lies(s, p) === exhibit);

/** Behind the animal, if that is still in here. */
function spot(s: Sim, a: Animal, e: Exhibit): { x: number; y: number } | undefined {
  if (a.act === 'fly' || a.act === 'perch' || a.act === 'climb' || a.act === 'swing' || a.act === 'swim' || a.flight || a.z > 0.05) return;
  const back = 0.42 * (SPECIES[a.species]?.size ?? 0.5), round = (v: number) => Math.round(v * 100) / 100;
  for (const d of [back, 0]) { const p = { x: round(a.x - Math.cos(a.heading) * d), y: round(a.y - Math.sin(a.heading) * d) }; if (lies(s, p) === e.id) return p; }
}
/** Once a day, after the dirt has been worked out. The choice hangs on the day and the exhibit, and draws nothing from the dice everybody else throws. */
export function dayOfWaste(s: Sim): void {
  const st = s.state, here = new Map<number, Dropping[]>(), kept: Dropping[] = [], gone = new Set<Dropping>();
  for (const p of st.waste ?? []) { const e = lies(s, p); if (!e) continue; kept.push(p); (here.get(e) ?? here.set(e, []).get(e)!).push(p); }
  const fresh: Dropping[] = [];
  for (const e of st.exhibits) {
    if (e.tank) continue;
    const heaps = here.get(e.id) ?? [], due = Math.round(e.dirt / DIRT_EACH);
    // Empty exhibits eventually wash clean. No keeper will be sent to collect these last heaps.
    const limit = e.dirt > 0 ? due + SPREAD : 0;
    for (const p of heaps.slice(0, Math.max(0, heaps.length - limit))) gone.add(p);
    if (heaps.length >= due) continue;
    const herd = s.d.animalsIn(e.id), from = Math.floor(hash2(st.tick, e.id, 53) * herd.length);
    for (let i = 0; i < herd.length; i++) {
      const a = herd[(from + i) % herd.length], at = spot(s, a, e); if (!at) continue;
      const sp = SPECIES[a.species], young = Math.min(1, 0.4 + 0.6 * (st.tick - a.born) / Math.max(1, sp.maturity * 7200));
      fresh.push({ ...at, size: Math.round(sp.size * young * 100) / 100, ...(sp.diet === 'carnivore' || sp.diet === 'piscivore' || sp.diet === 'insectivore' ? { meat: true as const } : {}) }); break;
    }
  }
  const next = [...kept.filter(p => !gone.has(p)), ...fresh].slice(-MOST_WASTE);
  if (next.length || st.waste) st.waste = next;
}

/** The heap to go to next from here, or none. */
export function nearestWaste(s: Sim, e: Exhibit, from: { x: number; y: number }): Dropping | undefined {
  let best: Dropping | undefined, far = Infinity;
  for (const p of e.tank ? [] : wasteIn(s, e.id)) { const d = Math.hypot(p.x - from.x, p.y - from.y); if (d < far) { far = d; best = p; } }
  return best;
}
export const REACH = 1.5;            // tiles a shovel covers from where its owner stands
/** Take up what is in reach. Returns the dirt that went with it. */
export function shovel(s: Sim, e: Exhibit, at: { x: number; y: number }): number {
  const all = wasteIn(s, e.id), mine = new Set(all.filter(p => Math.hypot(p.x - at.x, p.y - at.y) <= REACH)); if (!mine.size) return 0;
  s.state.waste = s.state.waste!.filter(p => !mine.has(p));
  const lifted = e.dirt * mine.size / all.length; e.dirt = Math.max(0, e.dirt - lifted); return lifted;
}
/** All of it at once: from over the fence with a hose and a long rake, where nobody can get in. */
export function clearWaste(s: Sim, e: Exhibit): void { if (s.state.waste?.length) { const all = new Set(wasteIn(s, e.id)); if (all.size) s.state.waste = s.state.waste.filter(p => !all.has(p)); } }
