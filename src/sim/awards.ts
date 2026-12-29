// Prizes for doing well, the same in every game. Looked at once a day, handed out one at a time so that each gets its moment.
import type { GameState, SpeciesId } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { BEARS, GREAT_APES, PENGUINS } from '../core/wildlife.ts';
import { PATAGONIA_ANIMALS } from '../content/ids.ts';
import { inGrounds, visitorMood } from './admissions.ts';
import { AWARDS, type AwardDef } from '../content/awards.ts';
import { booksOf, dollars, type SimCore } from './sim-core.ts';

declare module '../core/types.ts' {
  interface GameState { clean?: number; rareBirths?: number }      // spotless months in a row, and young of endangered kinds born here
}
const APART = 3 * TICKS_PER_DAY;        // between two prizes
const HOUR = 11;                        // tick of the day, away from the accounts
const YEAR = 12, HAPPY = 75, BUSY = 200;
/** The zoo as the tests see it: the kinds are gathered once for all of them. */
export interface Look { s: GameState; kinds: Set<SpeciesId> }
export const lookAt = (s: GameState): Look => ({ s, kinds: new Set(s.animals.filter(a => a.exhibit).map(a => a.species)) });
/** How far along an award is. It is won when `value` reaches `target`, and in no other way. */
export interface Progress {
  value: number; target: number;
  unit?: string;                         // when something else than usual is being counted
  from?: readonly SpeciesId[];           // the animals that count towards it
  whole?: true;                          // all of a group that grows with the catalog
}
const yes = (done: boolean): Progress => ({ value: done ? 1 : 0, target: 1 });
const some = (z: Look, target: number, from: readonly SpeciesId[]): Progress => ({ value: from.reduce((n, id) => n + Number(z.kinds.has(id)), 0), target, from });
const every = (z: Look, ...ids: SpeciesId[]): Progress => some(z, ids.length, ids);
const whole = (z: Look, group: ReadonlySet<SpeciesId>): Progress => ({ ...every(z, ...group), whole: true });
const of = (group: string) => SPECIES_IDS.filter(id => SPECIES[id].group === group);
const month = (z: Look) => Math.max(z.s.counters.guestsThisMonth, z.s.counters.guestsLastMonth);
const starry = (z: Look) => z.s.exhibits.filter(e => (e.stars ?? 0) >= 5 && e.viewersLast > 0).length;
const ancient = (z: Look) => z.s.animals.filter(a => a.exhibit && SPECIES[a.species].group === 'prehistoric');

const TEST: Record<string, (z: Look) => Progress> = {
  opening: z => ({ value: z.s.counters.guestsTotal, target: 100 }),
  first_baby: z => yes(z.s.counters.births > 0),
  species_10: z => some(z, 10, SPECIES_IDS),
  species_25: z => some(z, 25, SPECIES_IDS),
  species_50: z => some(z, 50, SPECIES_IDS),
  species_100: z => some(z, 100, SPECIES_IDS),
  species_200: z => some(z, 200, SPECIES_IDS),
  five_stars: z => ({ value: starry(z), target: 1 }),
  five_stars_10: z => ({ value: starry(z), target: 10 }),
  happy_animals: z => { const l = z.s.history; let n = 0; while (n < YEAR && n < l.length && l[l.length - 1 - n].animalHappiness >= HAPPY) n++; return { value: n, target: YEAR }; },
  happy_guests: z => { const m = z.s.history.at(-1); return m && m.guests >= BUSY ? { value: m.guestHappiness, target: 80 } : { value: m?.guests ?? 0, target: BUSY, unit: 'Guests last month' }; },   // the crowd comes first
  crowd: z => ({ value: month(z), target: 1000 }),
  crowd_2500: z => ({ value: month(z), target: 2500 }),
  crowd_5000: z => ({ value: month(z), target: 5000 }),
  ten_thousand: z => ({ value: z.s.counters.guestsTotal, target: 10000 }),
  hundred_thousand: z => ({ value: z.s.counters.guestsTotal, target: 100000 }),
  clean: z => ({ value: z.s.clean ?? 0, target: 3 }),
  safari: z => every(z, 'lion', 'zebra', 'giraffe', 'elephant'),
  big_cats: z => every(z, 'lion', z.kinds.has('amur_tiger') ? 'amur_tiger' : 'tiger', 'jaguar', 'cheetah', 'snow_leopard'),
  bears: z => whole(z, BEARS),
  apes: z => whole(z, GREAT_APES),
  penguins: z => whole(z, PENGUINS),
  ocean: z => some(z, 4, of('marine')),
  showtime: z => ({ value: z.s.shows ?? 0, target: 10 }),
  dinosaur: z => ({ ...yes(ancient(z).some(a => a.id >= (z.s.wild ?? 0))), from: of('prehistoric') }),   // not the ones a scenario opens with
  tyrant: z => { const king = z.kinds.has('tyrannosaurus'); return { value: Number(king) + Math.min(3, ancient(z).length - Number(king)), target: 4, from: king ? of('prehistoric') : ['tyrannosaurus'] }; },
  endangered: z => yes((z.s.rareBirths ?? 0) > 0),
  births_100: z => ({ value: z.s.counters.births, target: 100 }),
  conservation: z => ({ value: z.s.conservation, target: 250 }),
  best_zoo: z => ({ value: z.s.rating, target: 80 }),
  steppe: z => every(z, ...PATAGONIA_ANIMALS),
  rangers: z => ({ value: z.s.counters.rangerPins ?? 0, target: 100 }),
  high_season: z => {
    const here = inGrounds(z.s);
    return here < 10000 ? { value: here, target: 10000 }
      : { value: visitorMood(z.s.guests) ?? 0, target: 80, unit: 'Guest happiness' };
  },
};
export const progressOf = (z: Look, id: string): Progress => TEST[id](z);
export const reached = (p: Progress): boolean => p.value >= p.target;
/** The animals that would bring an award closer and do not live here yet. */
export const missingFor = (z: Look, id: string): SpeciesId[] => (TEST[id]?.(z).from ?? []).filter(k => !z.kinds.has(k));
/** Is there a test for every award? For the tests of the tests. */
export const tested = (id: string): boolean => Object.prototype.hasOwnProperty.call(TEST, id);
export const hasAward = (s: GameState, id: string): boolean => !!s.awards?.some(a => a.id === id);
/** The ones still to be won, in the order of the list. */
export const awardsLeft = (s: GameState): AwardDef[] => AWARDS.filter(a => !hasAward(s, a.id));

export function tickAwards(c: SimCore): void {
  const st = c.state, now = st.tick;
  if (now % TICKS_PER_DAY !== HOUR || st.outcome === 'lost') return;
  if (now % TICKS_PER_MONTH === HOUR) inspect(c);
  const won = (st.awards ??= []);
  if (won.length && now - won[won.length - 1].tick < APART) return;
  const z = lookAt(st), due = awardsLeft(st).filter(q => reached(progressOf(z, q.id))), a = due.find(q => !q.big) ?? due[0];
  if (!a) return;
  const p = progressOf(z, a.id);
  won.push({ id: a.id, tick: now, ...(p.whole ? { size: p.target } : {}) });
  const { x, y } = st.entrance;
  c.book('grants', a.cash, x + 0.5, y + 0.5);
  if (a.rating) { st.ratingParts.guests = Math.min(100, st.ratingParts.guests + a.rating * 2); booksOf(st).mood = Math.min(100, booksOf(st).mood + a.rating); }
  c.say('good', `Your zoo won an award: ${a.name}! The prize is ${dollars(a.cash)}.`);
  c.emit('award', { id: a.id });
}
/** The first of the month: does a zoo that had people in it look as if it had not? */
function inspect(c: SimCore): void {
  const st = c.state, w = st.world;
  let filthy = 0;
  for (let t = 0; t < w.litter.length; t++) if (w.path[t] && w.litter[t] > 60) filthy++;
  const clean = filthy === 0 && st.counters.guestsLastMonth >= BUSY && st.exhibits.every(e => e.dirt < 55) && st.buildings.every(b => BUILDINGS[b.def].role !== 'bin' || b.litterLoad < 100);
  if (clean) st.clean = (st.clean ?? 0) + 1; else delete st.clean;
}
