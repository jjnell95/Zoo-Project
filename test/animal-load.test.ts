import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { pressureAt, flightOf, tickExposure } from '../src/sim/exposure.ts';
import { dailySuitability, suitability } from '../src/sim/suitability.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { tankBed } from '../src/sim/tank-bed.ts';

test('crowd pressure in a large zoo matches the full guest list across strip boundaries and after visitors move', () => {
  const s = new Bench();
  s.yard(4, 4, 30, 30, 'split_rail');
  for (let i = 0; i < 55; i++) spawnAnimal(s, 'okapi', 'f', 5 + i % 11 * 2, i < 30 ? 14 : 27.999);
  for (let i = 0; i < 45; i++) s.group(6 + i % 11 * 2, [13.99, 14, 7, 28, 27.99][i % 5], 1 + i % 4);
  for (let tick = 0; tick < 10; tick++) {
    s.state.tick = tick;
    if (tick === 5) for (const g of s.state.guests) g.y = 36;
    const expected = s.state.animals.map(a => {
      if ((tick + a.id) % 5) return a.exposure;
      const v = a.exposure + (pressureAt(s, a.x, a.y, flightOf(a)) - a.exposure) / 3;
      return v < .01 ? 0 : v;
    });
    tickExposure(s);
    assert.deepEqual(s.state.animals.map(a => a.exposure), expected);
  }
});

test('daily scores and advice stay current as company, water, season and exhibit contents change', () => {
  const s = new Bench(), e = s.yard(4, 4, 12, 12, 'split_rail');
  const a = spawnAnimal(s, 'zebra', 'm', 7, 8);
  const check = () => assert.deepEqual(dailySuitability(s, a, e), suitability(s, a));
  check(); check();
  spawnAnimal(s, 'zebra', 'f', 10, 9);
  check();
  s.state.tick += 4200;
  spawnAnimal(s, 'lion', 'm', 12, 12);
  check();
  s.paint(e.tiles, 'savanna');
  s.prop('boulder', 8, 8);
  s.rebuild();
  check();
  const tank = s.yard(20, 4, 12, 12, 'tank_glass', 'sand');
  const fish = spawnAnimal(s, 'yellow_tang', 'f', 23, 7);
  for (const quality of [100, 35, 76]) {
    tank.waterQuality = quality;
    assert.deepEqual(dailySuitability(s, fish, tank), suitability(s, fish));
  }
});

test('swimmers notice newly planted and removed coral without a change of position', () => {
  const s = new Bench();
  s.yard(5, 5, 12, 12, 'tank_glass', 'sand');
  const a = spawnAnimal(s, 'yellow_tang', 'm', 10.5, 10.5);
  const probe = () => tankBed(s, a, bodyFor(s, a), 0).floor;
  assert.equal(probe(), 0);
  s.prop('brain_coral', a.x, a.y);
  s.rebuild();
  assert.ok(probe() > 0);
  s.state.props.length = 0;
  s.rebuild();
  assert.equal(probe(), 0);
});
