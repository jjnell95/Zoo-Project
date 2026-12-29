// Prizes for doing well, the same in every game. Looked at once a day, handed out one at a time so that each gets its moment.
import type { GameState } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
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
const kinds = (s: GameState) => new Set(s.animals.filter(a => a.exhibit).map(a => a.species));
const all = (s: GameState, ...ids: string[]) => { const have = kinds(s) as Set<string>; return ids.every(id => have.has(id)); };

const TEST: Record<string, (c: SimCore) => boolean> = {
  opening: c => c.state.counters.guestsTotal >= 100,
  first_baby: c => c.state.counters.births > 0,
  species_10: c => kinds(c.state).size >= 10,
  species_25: c => kinds(c.state).size >= 25,
  five_stars: c => c.state.exhibits.some(e => (e.stars ?? 0) >= 5 && e.viewersLast > 0),
  happy_animals: c => { const l = c.state.history.slice(-YEAR); return l.length === YEAR && l.every(m => m.animalHappiness >= HAPPY); },
  happy_guests: c => { const m = c.state.history.at(-1); return !!m && m.guests >= BUSY && m.guestHappiness >= 80; },
  crowd: c => Math.max(c.state.counters.guestsThisMonth, c.state.counters.guestsLastMonth) >= 1000,
  ten_thousand: c => c.state.counters.guestsTotal >= 10000,
  clean: c => (c.state.clean ?? 0) >= 3,
  safari: c => all(c.state, 'lion', 'zebra', 'giraffe', 'elephant'),
  big_cats: c => all(c.state, 'lion', 'tiger', 'jaguar', 'cheetah', 'snow_leopard'),
  ocean: c => [...kinds(c.state)].filter(id => SPECIES[id].group === 'marine').length >= 4,
  showtime: c => (c.state.shows ?? 0) >= 10,
  dinosaur: c => c.state.animals.some(a => a.exhibit && a.id >= (c.state.wild ?? 0) && SPECIES[a.species].group === 'prehistoric'),   // not the ones a scenario opens with
  tyrant: c => all(c.state, 'tyrannosaurus') && c.state.animals.filter(a => a.exhibit && SPECIES[a.species].group === 'prehistoric').length >= 4,
  endangered: c => (c.state.rareBirths ?? 0) > 0,
  conservation: c => c.state.conservation >= 250,
  best_zoo: c => c.state.rating >= 80,
  steppe: c => all(c.state, ...PATAGONIA_ANIMALS),
  rangers: c => (c.state.counters.rangerPins ?? 0) >= 100,
  high_season: c => inGrounds(c.state) >= 10000 && (visitorMood(c.state.guests) ?? 0) >= 80,
};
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
  const a = awardsLeft(st).find(q => TEST[q.id]?.(c));
  if (!a) return;
  won.push({ id: a.id, tick: now });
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
