import test from 'node:test'; import assert from 'node:assert/strict'; import { loadSim, saveSim } from '../src/sim/sim.ts'; import { CROWDS, mostParties } from '../src/sim/admissions.ts'; import { park } from './robust-stroll.ts';

test('a park can take a bigger crowd, keeps the choice in its save and goes back to the usual one', () => {
  const s = park('glen'); delete s.state.planning;
  assert.equal(mostParties(s.state), CROWDS.usual); assert.ok(!s.apply({ type: 'crowd', size: 'huge' as never }).ok); assert.ok(!s.apply({ type: 'crowd', size: 'toString' as never }).ok);
  assert.ok(s.apply({ type: 'crowd', size: 'packed' }).ok); assert.equal(mostParties(s.state), 800);
  assert.equal(loadSim(saveSim(s)).state.crowd, 'packed');
  const bad = saveSim(s).replace('"crowd":"packed"', '"crowd":"endless"'); assert.ok(bad.includes('endless')); assert.equal(loadSim(bad).state.crowd, undefined);
  assert.ok(s.apply({ type: 'crowd', size: 'usual' }).ok); assert.ok(!('crowd' in s.state));
});

test('no more families come than the crowd allows, and a bigger crowd is one', () => {
  const most = (size: 'usual' | 'busy') => {
    const s = park('glen'); delete s.state.planning; s.state.rating = 95; s.state.marketing = 3; assert.ok(s.apply({ type: 'crowd', size }).ok); let top = 0;
    for (let i = 0; i < 1500; i++) { s.state.arrivals = 40; s.step(); top = Math.max(top, s.state.guests.length); assert.ok(s.state.guests.length <= CROWDS[size]); }
    return top;
  };
  const usual = most('usual'), busy = most('busy'); assert.equal(usual, CROWDS.usual); assert.ok(busy > usual * 1.5, `${busy} against ${usual}`);
});
