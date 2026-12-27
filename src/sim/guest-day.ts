// What really happened to a party on its visit, a line at a time, for the panel that shows their day so far. Every line is written when the thing happens
// and never worked out afterwards. Nothing in the sim reads it back, and writing it draws no random numbers, so a zoo runs the same with it and without.
import type { Building, BuildingDef, GuestGroup, Sim } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import type { Visit } from './guest-memory.ts';

/** How interesting each kind of thing is once there is no room for all of them. Failures come out on top: they are what the player can cure. */
const WORTH = {
  bench: 0, table: 0, drink: 1, food: 2, gift: 3, visit: 3, saw: 3, ride: 4, show: 4, talk: 4, feeding: 4, badge: 6, passport: 7,
  nosee: 9, line: 9, need: 9, scare: 9,
} as const;
export type Did = keyof typeof WORTH;
export const failed = (did: Did): boolean => WORTH[did] === 9;
const WHY: Partial<Record<Did, readonly string[]>> = { nosee: ['far', 'plants', 'building', 'fence', 'hiding', 'empty', 'path'], need: ['none', 'line', 'price', 'far', ''], feeding: ['fed', ''] };
const NEEDS = ['hunger', 'thirst', 'bladder', 'energy'];

/** `id` is the exhibit or the building, 0 for neither. `of` is the species, the kind of building or the need it was about. `n` counts how often,
 *  and for `saw` how many kinds of animals. A list and not an object, because hundreds of parties are saved with a dozen of these each. */
export type Moment = [did: Did, tick: number, id: number, of: string, n: number, why: string];
declare module './guest-memory.ts' { interface Visit { day?: Moment[] } }   // oldest first

export const MOST = 12;
/** Things that happen at an exhibit are told apart by the exhibit. The rest by their kind: two benches are one line, and two hot dog stands as well. */
const PLACED: readonly Did[] = ['saw', 'nosee', 'talk', 'feeding'], SEAT: readonly Did[] = ['bench', 'table'];
const same = (m: Moment, did: Did, id: number, of: string) => m[0] === did && (PLACED.includes(did) ? m[2] === id : SEAT.includes(did) || m[3] === of);

export function note(s: Sim, g: GuestGroup, v: Visit, did: Did, id = 0, of = '', why = ''): void {
  const day = v.day ??= [], old = day.findIndex(m => same(m, did, id, of)), n = old < 0 ? 1 : Math.min(99, day[old][4] + 1);
  if (old >= 0) day.splice(old, 1);
  day.push([did, s.state.tick, id, of, n, why]);
  if (day.length > MOST) day.splice(leastOf(g, day), 1);
}
/** The oldest of the least interesting lines. The newest is let off, unless everything before it is a failure. */
function leastOf(g: GuestGroup, day: Moment[]): number {
  const worth = (m: Moment) => (m[0] === 'saw' && (g.loves as string[]).includes(m[3]) ? 5 : WORTH[m[0]]);
  let least = 0;
  for (let i = 1; i < day.length - 1; i++) if (worth(day[i]) < worth(day[least])) least = i;
  return failed(day[least][0]) && !failed(day[day.length - 1][0]) ? day.length - 1 : least;
}
/** Animals noticed at a stop. One line an exhibit, named for a favorite if there is one. Seeing the same kind there again is no news. */
export function saw(s: Sim, g: GuestGroup, v: Visit, exhibit: number, species: string, first: boolean): void {
  const had = v.day?.find(m => same(m, 'saw', exhibit, species));
  if (!had) note(s, g, v, 'saw', exhibit, species);
  else if (first) { had[4]++; if ((g.loves as string[]).includes(species)) had[3] = species; }
}
/** A guide's talk. It is heard a sentence at a time, and is one line however long they listen. */
export function heard(s: Sim, g: GuestGroup, v: Visit, exhibit: number, species = ''): void {
  if (!v.day?.some(m => same(m, 'talk', exhibit, species))) note(s, g, v, 'talk', exhibit, species);
}
const DOES: Partial<Record<BuildingDef['role'], Did>> = { food: 'food', drink: 'drink', shop: 'gift', ride: 'ride', show: 'show', house: 'visit', teach: 'visit' };
/** A visit to a building that went as it should, once it is over. */
export function used(s: Sim, g: GuestGroup, v: Visit, b: Building, def: BuildingDef): void {
  const did = b.def==='trail_lodge'?'visit':def.role === 'rest' ? def.dining === 'table' ? 'table' : 'bench' : DOES[def.role];
  if (did) note(s, g, v, did, b.id, b.def);
}

/** From a save. Lines that make no sense are left out, and so is a list that is not one. */
export function mendDay(v: Visit | undefined): void {
  if (!v || v.day === undefined) return;
  const whole = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi, own = (o: object, k: unknown) => typeof k === 'string' && Object.hasOwn(o, k);
  const sound = (m: unknown): boolean => {
    if (!Array.isArray(m) || m.length !== 6 || !own(WORTH, m[0]) || !whole(m[1], -1e10, 1e10) || !whole(m[2], 0, 2e9) || !whole(m[4], 1, 1000)) return false;
    const did = m[0] as Did, of = m[3];
    if (!(WHY[did] ?? ['']).includes(m[5])) return false;
    return did === 'need' ? NEEDS.includes(of) : did === 'badge' || did === 'passport' ? of === '' : did === 'saw' || did === 'scare' ? own(SPECIES, of) : PLACED.includes(did) ? of === '' || own(SPECIES, of) : own(BUILDINGS, of);
  };
  const day = Array.isArray(v.day) ? v.day.filter(sound).slice(-MOST) : [];
  if (day.length) v.day = day; else delete v.day;
}
