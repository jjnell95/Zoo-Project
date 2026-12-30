// How busy a team was, from the work log the staff already keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { teamLoad } from '../src/core/work-log.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { teamLoadSays } from '../src/ui/text.ts';
import { field, hire } from './fixture-people.ts';

test('a team that mostly waits is called light, with what it costs, and a full one stretched', () => {
  const s = field(), st = s.state;
  const vets = Array.from({ length: 28 }, () => hire(s, 'vet')), keepers = Array.from({ length: 4 }, () => hire(s, 'keeper'));
  assert.equal(teamLoad(st, 'vet'), undefined, 'nothing recorded yet');
  // The figures of a played park: 28 vets, four treatments in a month.
  st.workLog = { month: {}, last: { vet: { heal: { walk: 130, work: 109, done: 5 } }, keeper: { clean: { walk: 1500, work: 400, done: 60 }, feed: { walk: 100, work: 100, done: 9 } } } };
  const quiet = teamLoad(st, 'vet')!;
  assert.equal(quiet.people, 28);
  assert.ok(Math.abs(quiet.share - 239 / (28 * TICKS_PER_MONTH)) < 1e-12);
  assert.equal(quiet.load, 'light');
  assert.equal(quiet.wages, vets.reduce((n, p) => n + p.wage, 0));
  assert.match(teamLoadSays(quiet), /^On a call 1% of last month: fewer than 1 of 28 at a time\. Most of this team is waiting\. Wages are \$[\d,]+ a month\.$/);
  const full = teamLoad(st, 'keeper')!;
  assert.equal(full.load, 'stretched');
  assert.ok(full.share > .85 && full.share <= 1);
  assert.match(teamLoadSays(full), /about 4 of 4 at a time\. Hardly anybody is free/);
  assert.equal(teamLoad(st, 'aquarist'), undefined, 'nobody on that team');
  // A small team with time to spare is no cause for comment: somebody has to be there.
  for (const p of keepers.slice(2)) s.apply({ type: 'fire', id: p.id });
  st.workLog.last.keeper = { feed: { walk: 60, work: 60, done: 4 } };
  assert.equal(teamLoad(st, 'keeper')!.load, 'steady');
  assert.match(teamLoadSays(teamLoad(st, 'keeper')!), /A steady load\.$/);
});

test('this month is read only once enough of it has passed, and a first month has no last month', () => {
  const s = field(), st = s.state;
  hire(s, 'groundskeeper');
  st.workLog = { month: { groundskeeper: { sweep: { walk: 40, work: 10, done: 5 } } }, last: {} };
  assert.equal(teamLoad(st, 'groundskeeper'), undefined);
  st.tick = TICKS_PER_MONTH * 3 + 20;
  assert.equal(teamLoad(st, 'groundskeeper', false), undefined, 'twenty ticks say nothing');
  st.tick = TICKS_PER_MONTH * 3 + 200;
  const now = teamLoad(st, 'groundskeeper', false)!;
  assert.equal(now.share, 50 / 200);
  assert.match(teamLoadSays(now, false), /^On a call 25% of this month so far: fewer than 1 of 1 at a time\. A steady load\.$/);
});
