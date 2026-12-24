import test from 'node:test';
import assert from 'node:assert/strict';
import { build, field, pave } from './fixture-people.ts';
import { decide, spawnGroup } from '../src/sim/guests.ts';
import { weather, SPELL, type Weather } from '../src/sim/weather.ts';
import { hash2 } from '../src/core/rng.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';

function street(sky: Weather) {
  const s = field(), st = s.state, { x, y } = st.entrance;
  pave(s, x - 1, y - 15, 3, 16);
  st.startMonth = 5;
  st.tick = SPELL * 2;
  for (st.seed = 4; st.seed < 400 && weather(st) !== sky; st.seed++);
  assert.equal(weather(st), sky);
  return { s, st, x, y };
}

test('local forecasts agree with the calendar and do not consume random events', () => {
  const { s, st } = street('rain');
  const rng = st.rng;
  for (const climate of ['continental', 'coastal', 'temperate', 'arid', 'tropical'] as const) {
    st.climate = climate;
    const year = Array.from({ length: 60 }, (_, i) => weather(st, i));
    assert.equal(year.includes('snow'), climate !== 'tropical' && climate !== 'arid');
    assert.ok(year.includes('rain'));
    assert.ok(year.includes('hot'));
    assert.equal(year[1], weather({ ...st, tick: st.tick + SPELL }));
  }
  assert.equal(st.rng, rng);
  assert.equal(weather(loadSim(saveSim(s)).state), weather(st));
});

for (const mode of ['rain', 'hot'] as const) test('families can buy weather protection in ' + mode + ' and keep it across a save', () => {
  const { s, x, y } = street(mode);
  const b = build(s, mode === 'rain' ? 'umbrella_cart' : 'safari_hats', x + 2, y - 2, 1);
  const item = mode === 'rain' ? 'umbrella' : 'sunhat';
  let g = spawnGroup(s)!;
  while (hash2(g.id, 86) >= 0.55) g = spawnGroup(s)!;
  Object.assign(g, { state: 'walk', hunger: 90, energy: 90, thirst: 90, bladder: 90, mood: 90, money: 9 });
  decide(s, g, g.visit!);
  assert.equal(g.goal.id, b.id);
  for (let i = 0; i < 60 && !g.visit?.[item]; i++) s.step();
  assert.equal(g.visit?.[item], true);
  assert.equal(g.spent, b.price);
  const loaded = loadSim(saveSim(s));
  assert.equal(loaded.d.byId.group(g.id)?.visit?.[item], true);
  assert.equal(weather(loaded.state), mode);
});

test('a party with takeout uses a slightly farther covered pavilion in a shower', () => {
  for (const mode of ['clear', 'rain'] as const) {
    const { s, x, y, st } = street(mode);
    const patio = build(s, 'picnic_table', x - 2, y - 3, 3);
    const roof = build(s, 'picnic_pavilion', x + 2, y - 6, 1);
    const guest = spawnGroup(s)!, v = guest.visit!;
    v.meal = true; v.snack = st.tick + 77;
    decide(s, guest, v);
    assert.equal(guest.goal.id, mode === 'rain' ? roof.id : patio.id);
  }
});
