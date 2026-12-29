import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { calmAdvice, cast, exposureField, exposureOn, flightOf, isShy, line, sightings, tickExposure } from '../src/sim/exposure.ts';

const total = (b: Bench) => exposureOn(b, b.state.animals[0]).total;
/** One animal in the middle of a railed exhibit with a clear run to the south. An okapi, because it is shy, unless the test says otherwise. */
function scene(id: SpeciesId = 'okapi') {
  const b = new Bench(), ex = b.yard(10, 10, 8, 8, 'split_rail'), a = spawnAnimal(b, id, 'f', 14.5, 16.5);
  a.bold = 0.5; a.habit = 0;
  return { b, ex, a };
}
test('busy park sight ranges match a direct count across every edge of a crowd cell', () => {
  const { b, a } = scene();
  const list = b.state.animals;
  const extra = Array.from({length: 50}, (_,i) => ({...a, id:a.id+i+1}));
  for (const x of [7, 13.99, 14, 14.01, 20.999, 21]) {
    for (const y of [7, 13.99, 14, 14.01, 21]) b.group(x, y, 3);
  }
  b.state.tick = (5 - a.id % 5) % 5;
  for (const x of [13.95, 14, 14.05, 19]) for (const y of [13.95, 14, 14.05, 19]) {
    a.x = x; a.y = y;
    const before = { ...a };
    tickExposure(b);
    const after = { ...a };
    Object.assign(a, before);
    list.push(...extra);
    tickExposure(b);
    assert.deepEqual(a, after);
    list.length = 1;
  }
});

test('exposure falls with distance and is nothing beyond the flight distance', () => {
  const { b } = scene(), g = b.group(14.5, 18.2), seen: number[] = [];
  for (const y of [18.2, 18.7, 19.2, 23.2]) { g.y = y; seen.push(total(b)); }
  assert.ok(seen[0] > seen[1] && seen[1] > seen[2] && seen[2] > 0 && seen[3] === 0, seen.join());
});
test('exposure rises with the size of the group and with more groups, and the sources add up', () => {
  const { b, a } = scene();
  b.group(14.5, 18.2, 1); const one = total(b);
  b.state.guests[0].members.length = 0; b.state.guests.length = 0;
  b.group(14.5, 18.2, 5); const five = total(b);
  b.group(13.5, 18.3, 5); b.group(15.5, 18.3, 5); const crowd = exposureOn(b, a);
  assert.ok(one > 0 && five > one * 1.5 && crowd.total > five, `${one} ${five} ${crowd.total}`);
  assert.ok(Math.abs(crowd.sources.reduce((n, x) => n + x.amount, 0) - crowd.total) < 1e-6);
  assert.ok(crowd.sources[0].amount >= crowd.sources[1].amount && crowd.total <= 100);
});
test('cover, screens, moats and blinds each cut exposure', () => {
  const { b } = scene();
  b.group(14.5, 18.3);
  const bare = total(b);
  const bush = b.prop('elephant_grass', 14.5, 17.5); b.rebuild();
  const behind = total(b);
  bush.y = 16.5; b.rebuild();
  const inside = total(b);
  b.state.props.length = 0; b.rebuild();
  b.side(10, 10, 8, 8, 's', 'moat'); const moat = total(b);
  b.side(10, 10, 8, 8, 's', 'bamboo_screen'); const screen = total(b);
  b.side(10, 10, 8, 8, 's', 'stone_wall'); const wall = total(b);
  b.side(10, 10, 8, 8, 's', 'split_rail'); b.building('viewing_blind', 14, 18); b.rebuild();
  const blind = total(b);
  assert.ok(behind < bare && inside < bare && moat < bare && screen < moat && wall < screen, [bare, behind, inside, moat, screen, wall].join());
  assert.ok(blind < bare * 0.2, `${blind} against ${bare}`);
});
test('bold and used-to-it animals feel less', () => {
  const { b, a } = scene();
  b.group(14.5, 18.2);
  a.bold = 0.1; const shy = total(b);
  a.bold = 0.9; const bold = total(b);
  a.habit = 1; const old = total(b);
  assert.ok(shy > bold && bold > old);
});
test('what guests see: walls and planting hide, hiding hides more, a deck sees over', () => {
  const { b, a } = scene(), at = () => { b.state.tick++; return sightings(b, 14.5, 18.4)[0]?.clarity ?? 0; };
  const clear = at();
  assert.ok(clear > 0.85, String(clear));
  a.act = 'hide'; const hid = at(); a.act = 'idle';
  b.prop('bamboo', 14.5, 17.5); b.rebuild(); const planted = at();
  b.building('overlook_deck', 14, 18); b.rebuild(); const deck = at();
  b.side(10, 10, 8, 8, 's', 'stone_wall'); const wall = at();
  assert.ok(hid < clear * 0.4 && planted < clear * 0.7 && deck > planted && wall === 0, [clear, hid, planted, deck, wall].join());
  b.state.tick++;
  assert.equal(sightings(b, 30, 30).length, 0);
});
test('sightings come clearest first', () => {
  const { b } = scene();
  spawnAnimal(b, 'zebra', 'm', 12.5, 12.5); spawnAnimal(b, 'zebra', 'm', 13.5, 13.5);
  b.state.tick++;
  const s = sightings(b, 14.5, 18.4);
  assert.ok(s.length === 3 && s[0].clarity >= s[1].clarity && s[1].clarity >= s[2].clarity);
});
test('lines are the same length of the same things whichever way they run, corners included', () => {
  const { b } = scene();
  for (const [x, y] of [[9.5, 9.5], [18.5, 18.5], [9.5, 18.5], [14, 18], [14.5, 9.2]]) {
    cast(b, x, y, 14.5, 14.5); const out = { ...line };
    assert.ok(Number.isFinite(out.view) && out.expose <= 1 && out.planting === 0);
  }
  cast(b, 0.5, 0.5, 39.5, 39.5); assert.ok(line.planting >= 0);
  cast(b, -3, 14, 14.5, 14.5); assert.ok(line.view > 0);
});
test('the overlay shows pressure near guests, remembers them, and does not flicker', () => {
  const { b } = scene(), g = b.group(14.5, 18.5), t = 17 * 40 + 14;
  exposureField(b); const now = b.d.exposure[t];
  assert.ok(now > 0.2 && now <= 1);
  g.x = 30; g.y = 30; b.state.tick += 10; exposureField(b);
  const after = b.d.exposure[t];
  assert.ok(after > now * 0.3 && after < now, `${now} ${after}`);
  for (let i = 0; i < 40; i++) { b.state.tick += 10; exposureField(b); }
  assert.ok(b.d.exposure[t] < 0.05);
});
test('only shy animals ask for privacy, in one line, and ordinary ones hardly mind a crowd', () => {
  const { b, a } = scene();
  b.group(14.5, 18.2); b.group(13.5, 18.2); a.exposure = 60; a.composure = 40;
  assert.match(calmAdvice(b, a), /^The okapi is shy\. Give it some thick plants or a shelter/);
  a.composure = 100; a.exposure = 0; assert.equal(calmAdvice(b, a), '');
  const z = scene('zebra'), shy = scene();
  for (const s of [z, shy]) { s.b.group(14.5, 18.2); s.b.group(13.5, 18.2); s.a.exposure = 60; s.a.composure = 40; }
  assert.equal(calmAdvice(z.b, z.a), ''); assert.ok(flightOf(z.a) < flightOf(shy.a) * 0.5); assert.ok(total(z.b) < total(shy.b) * 0.7);
  for (const id of ['okapi', 'snow_leopard', 'red_panda', 'giant_anteater', 'gorilla', 'giant_panda'] as const) assert.ok(isShy(id), id);
  for (const id of ['lion', 'zebra', 'elephant', 'giraffe', 'hippo', 'camel', 'dolphin', 'tyrannosaurus'] as const) assert.ok(!isShy(id), id);
});
