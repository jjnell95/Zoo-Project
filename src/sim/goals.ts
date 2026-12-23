// What the scenario asks for, how close the zoo is, and what happens at the end of it.
import type { Goal, Sim } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_MONTH } from '../core/types.ts';
import { booksOf, dollars } from './sim-core.ts';

declare module '../core/types.ts' { interface GameState { held?: number[] } }   // days each goal has held, for the ones that must last
/** Averages move about, so reaching one for an afternoon proves nothing. These have to hold for a whole month. */
const LASTING = new Set<Goal['kind']>(['composure', 'animal_happiness', 'guest_happiness', 'education', 'exhibit_quality']);
const PATIENCE = 2000;                     // how far into debt the bank does not mind
const SLIP = 1;                            // points under the mark that stop the count without starting it again

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Where a goal stands. `value` is on the same scale as `target`, so the two can be drawn as one bar.
 *  `held` is there for goals that have to last: days in a row so far, out of DAYS_PER_MONTH. */
export function goalProgress(s: Sim, g: Goal): { value: number; done: boolean; held?: number } {
  const now = measure(s, g);
  if (!LASTING.has(g.kind)) return now;
  const held = s.state.held?.[s.scenario.goals.indexOf(g)] ?? 0;
  return { value: now.value, held, done: now.done && held >= DAYS_PER_MONTH };
}
function measure(s: Sim, g: Goal): { value: number; done: boolean } {
  const st = s.state, housed = () => st.animals.filter(a => a.exhibit !== 0), at = (value: number, target = g.target) => ({ value, done: value >= target });
  switch (g.kind) {
    case 'guests_month': return at(Math.max(st.counters.guestsThisMonth, st.counters.guestsLastMonth));
    case 'rating': return at(st.rating);
    case 'species_count': return at(new Set(housed().map(a => a.species)).size);
    case 'have_species': return at(housed().filter(a => a.species === g.species).length, g.count ?? Math.max(1, g.target));
    case 'animal_happiness': {                        // of one kind, when the goal names it, and then `count` of them have to be there
      const herd = g.species ? housed().filter(a => a.species === g.species) : st.animals;
      return at(herd.length < (g.species ? g.count ?? 1 : 0) ? 0 : mean(herd.map(a => a.happiness)));
    }
    case 'guest_happiness': return at(st.guests.length || st.history.length ? booksOf(st).mood : 0);
    case 'money': return at(st.money);
    case 'births': return at(g.species ? st.animals.filter(a => a.species === g.species && a.dam !== 0).length : st.counters.births);
    case 'exhibit_quality': {
      // Every occupied exhibit has to reach the mark, or the best `count` of them when a number is given.
      const q = st.exhibits.filter(e => s.d.animalsIn(e.id).length).map(e => e.quality).sort((a, b) => b - a);
      return at(q[(g.count ?? Math.max(1, q.length)) - 1] ?? 0);
    }
    case 'conservation': return at(st.conservation);
    case 'no_loan': return { value: st.loan > 0 ? 0 : g.target, done: st.loan <= 0 };
    case 'composure': return at(mean(st.animals.map(a => a.composure)));
    case 'education': return at(booksOf(st).learning);
  }
}

/** Once a day. Goals can slip again until all of them hold at the same time. */
export function checkGoals(s: Sim): void {
  const st = s.state, goals = s.scenario.goals;
  if (st.sandbox || !goals.length || st.outcome === 'lost') return;
  const told = booksOf(st).announced, days = (st.held ??= []);
  for (const [i, g] of goals.entries()) {
    if (LASTING.has(g.kind)) {
      const now = measure(s, g);
      days[i] = now.done ? Math.min(DAYS_PER_MONTH, (days[i] ?? 0) + 1) : now.value >= g.target - SLIP ? days[i] ?? 0 : 0;
    } else days[i] = 0;
    const done = goalProgress(s, g).done;
    if (done && !st.goalsDone[i] && !told[i]) { told[i] = true; s.say('good', `Goal finished: ${g.label}.`); s.emit('goal', { index: i }); }
    st.goalsDone[i] = done;
  }
  if (st.outcome === 'playing' && st.goalsDone.every(Boolean)) {
    st.outcome = 'won';
    const months = Math.max(1, Math.ceil(st.tick / TICKS_PER_MONTH));
    s.say('good', `You did it! Every goal is finished, in ${months} ${months === 1 ? 'month' : 'months'}. You can keep playing as long as you like.`);
    s.emit('outcome', { outcome: 'won' });
  }
}
/** At month end: the deadline and the bank. */
export function checkRuin(s: Sim): void {
  const st = s.state, k = booksOf(st), broke = st.money < -PATIENCE && !st.freeBuild;
  // Credit that would not cover the hole is no credit at all, or a zoo could sit in debt for ever by not asking.
  k.overdrawn = broke && st.money + Math.max(0, st.loanLimit - st.loan) < -PATIENCE ? k.overdrawn + 1 : 0;
  if (st.sandbox || st.outcome !== 'playing') {
    if (broke) s.say('bad', `The zoo is more than ${dollars(PATIENCE)} in debt. Sell or close something.`);
    return;
  }
  const lose = (why: string) => { st.outcome = 'lost'; s.say('bad', why); s.emit('outcome', { outcome: 'lost' }); };
  if (k.overdrawn >= 2) return lose('The zoo was in debt for two months in a row, and the bank has closed it.');
  if (s.scenario.deadlineMonths !== null && st.tick >= s.scenario.deadlineMonths * TICKS_PER_MONTH) return lose('Time is up, and the goals are not finished. Try again!');
  if (k.overdrawn === 1) s.say('bad', 'The zoo is deeper in debt than the bank will lend. One more month like this and the bank will close it!');
  else if (broke) s.say('bad', `The zoo is more than ${dollars(PATIENCE)} in debt. Take a loan, or spend less.`);
}
