// What the board wants, how close the zoo is, and what happens at the end of it.
import type { Goal, Sim } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { booksOf } from './sim-core.ts';

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Where a goal stands. `value` is on the same scale as `target`, so the two can be drawn as one bar. */
export function goalProgress(s: Sim, g: Goal): { value: number; done: boolean } {
  const st = s.state, housed = () => st.animals.filter(a => a.exhibit !== 0), at = (value: number, target = g.target) => ({ value, done: value >= target });
  switch (g.kind) {
    case 'guests_month': return at(Math.max(st.counters.guestsThisMonth, st.counters.guestsLastMonth));
    case 'rating': return at(st.rating);
    case 'species_count': return at(new Set(housed().map(a => a.species)).size);
    case 'have_species': return at(housed().filter(a => a.species === g.species).length, g.count ?? Math.max(1, g.target));
    case 'animal_happiness': return at(mean(st.animals.map(a => a.happiness)));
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
  const told = booksOf(st).announced;
  for (const [i, g] of goals.entries()) {
    const done = goalProgress(s, g).done;
    if (done && !st.goalsDone[i] && !told[i]) { told[i] = true; s.say('good', `Goal met: ${g.label}.`); s.emit('goal', { index: i }); }
    st.goalsDone[i] = done;
  }
  if (st.outcome === 'playing' && st.goalsDone.every(Boolean)) {
    st.outcome = 'won';
    const months = Math.max(1, Math.ceil(st.tick / TICKS_PER_MONTH));
    s.say('good', `Everything the board asked for, in ${months} ${months === 1 ? 'month' : 'months'}. They would like you to stay on.`);
    s.emit('outcome', { outcome: 'won' });
  }
}
/** At month end: the deadline and the bank. */
export function checkRuin(s: Sim): void {
  const st = s.state, k = booksOf(st), broke = st.money < -2000 && !st.freeBuild;
  // Credit that would not cover the hole is no credit at all, or a zoo could sit in debt for ever by not asking.
  k.overdrawn = broke && st.money + Math.max(0, st.loanLimit - st.loan) < -2000 ? k.overdrawn + 1 : 0;
  if (st.sandbox || st.outcome !== 'playing') {
    if (broke) s.say('bad', 'The account is overdrawn past $2,000. Something has to be sold or closed.');
    return;
  }
  const lose = (why: string) => { st.outcome = 'lost'; s.say('bad', why); s.emit('outcome', { outcome: 'lost' }); };
  if (k.overdrawn >= 2) return lose('Two months overdrawn, and past what the bank will lend. The locks have been changed.');
  if (s.scenario.deadlineMonths !== null && st.tick >= s.scenario.deadlineMonths * TICKS_PER_MONTH) return lose('Time is up and the list is not finished. The board has hired somebody else.');
  if (k.overdrawn === 1) s.say('bad', 'Overdrawn past $2,000, and deeper than the bank will lend. One more month end like this and it closes the zoo.');
  else if (broke) s.say('bad', 'Overdrawn past $2,000. The bank will still lend. Use that, or cut something.');
}
