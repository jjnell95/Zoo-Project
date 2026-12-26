import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { springUnder } from '../src/sim/animal-habits.ts';
import { buildingTiles } from '../src/sim/derive.ts';
import { layout } from '../src/sim/layout.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { springWarning } from '../src/sim/spring-access.ts';
import { forecast } from '../src/sim/suitability.ts';
import { Inspector } from '../src/ui/inspect.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { box, build, field, herd, must, yard } from './fixture-people.ts';

const pool = { type: 'building', def: 'hot_spring', x: 14, y: 14, rot: 1 } as const;
const sides = [[14, 13], [15, 13], [14, 16], [15, 16], [13, 14], [13, 15], [16, 14], [16, 15]];
const rocks = (s: Sim, sites = sides) => must(s, { type: 'prop', items: sites.map(([x, y]) => ({ def: 'sandstone_slab', x: x + 0.5, y: y + 0.5 })) });
const make = () => {
  const s = field({ seed: 16 }), e = yard(s, 10, 10, 14, 11, 'rampart', 'woodland');
  s.state.startMonth = 0;
  const toys = (id: SpeciesId) => forecast(s, e.id, id).parts.find(p => p.key === 'enrichment')!;
  return { s, e, toys, warning: () => layout(s, e.id).find(f => f.key === 'spring') };
};
/** Watch real choices and routes through a winter without hunger interrupting a soak. */
function watch(s: Sim) {
  const seen = new Set<string>();
  for (let i = 0; i < 1400; i++) {
    for (const a of s.state.animals) {
      a.composure = a.energy = a.hunger = 90; a.sick = null;
      const spring = a.act === 'enrich' && springUnder(s, a);
      if (spring) seen.add(a.species + spring.id);
    }
    s.step();
  }
  return seen;
}

test('a rock ring warns before purchase and in the exhibit. Opening just one side restores access', () => {
  const { s, e, toys, warning } = make();
  rocks(s);
  const before = saveSim(s), p = s.preview(pool);
  assert.ok(p.ok); assert.match(p.reason!, /rocks.*hot spring.*Clear/i);
  assert.equal(saveSim(s), before);
  const result = must(s, pool), spring = s.d.byId.building(result.created![0])!;
  assert.equal(result.reason, p.reason);
  assert.deepEqual(warning(), { key: 'spring', text: p.reason, tiles: buildingTiles(s.state.world, spring) });
  assert.equal(toys('capybara').score, 40);
  assert.equal(toys('japanese_macaque').advice, p.reason);
  const loaded = loadSim(saveSim(s));
  assert.equal(springWarning(loaded, spring), p.reason);
  const tile = idx(s.state.world, 14, 13);
  must(s, { type: 'bulldoze', tiles: [tile], what: 'props' });
  assert.equal(warning(), undefined); assert.equal(toys('japanese_macaque').score, 70);
  assert.ok(s.undo().ok); assert.equal(warning()?.text, p.reason);
  assert.ok(s.redo().ok); assert.equal(warning(), undefined);
  herd(s, 'japanese_macaque', 12, 12, 4);
  assert.ok(watch(s).has('japanese_macaque' + spring.id));
});

test('a capybara swims to an island spring. In a mixed exhibit only the macaques need a dry approach', () => {
  const { s, e, toys, warning } = make();
  const spring = build(s, pool.def, pool.x, pool.y);
  must(s, { type: 'terrain', tiles: box(s, 13, 13, 4, 4), terrain: 'fresh' });
  must(s, { type: 'planFor', exhibit: e.id, species: 'capybara' });
  assert.equal(warning(), undefined);
  must(s, { type: 'planFor', exhibit: e.id, species: 'japanese_macaque' });
  assert.match(warning()!.text, /Water.*macaques.*dry/i);
  herd(s, 'capybara', 12, 12, 4);
  assert.equal(warning(), undefined);
  herd(s, 'japanese_macaque', 17, 17, 4);
  assert.equal(toys('japanese_macaque').score, 40); assert.equal(toys('capybara').score, 70);
  assert.equal(springWarning(s, spring), warning()?.text);
  assert.deepEqual(watch(s), new Set(['capybara' + spring.id]));
  must(s, { type: 'terrain', tiles: [idx(s.state.world, 16, 15)], terrain: 'woodland' });
  assert.equal(warning(), undefined);
  assert.ok(watch(s).has('japanese_macaque' + spring.id));
});

test('a spring behind rocks never hides a usable second spring from the troop', () => {
  const { s, toys, warning } = make();
  build(s, pool.def, pool.x, pool.y);
  const next = build(s, pool.def, 19, 12);
  rocks(s);
  herd(s, 'japanese_macaque', 17, 18, 4);
  assert.ok(warning()); assert.equal(toys('japanese_macaque').score, 70);
  assert.deepEqual(watch(s), new Set(['japanese_macaque' + next.id]));
});

test('blocking the rim during a soak lets the bathers leave without sending them back in', () => {
  const { s, warning } = make();
  build(s, pool.def, pool.x, pool.y);
  const troop = herd(s, 'japanese_macaque', 12, 12, 4);
  const soaking = () => troop.some(a => a.act === 'enrich' && springUnder(s, a));
  for (let i = 0; i < 900 && !soaking(); i++) s.step();
  assert.ok(soaking());
  rocks(s);
  assert.ok(warning());
  watch(s);
  assert.ok(troop.every(a => !springUnder(s, a)));
  assert.equal(watch(s).size, 0);
});

test('a gap filled with water still needs a way to swim in from the shore', () => {
  const { s, e, toys, warning } = make();
  must(s, { type: 'planFor', exhibit: e.id, species: 'capybara' });
  must(s, { type: 'terrain', tiles: [idx(s.state.world, 14, 13)], terrain: 'fresh' });
  rocks(s, [...sides.slice(1), [13, 13], [14, 12]]);
  assert.match(s.preview(pool).reason!, /rocks/i);
  must(s, pool);
  assert.match(warning()!.text, /rocks/i); assert.equal(toys('capybara').score, 40);
  must(s, { type: 'bulldoze', tiles: [idx(s.state.world, 14, 12)], what: 'props' });
  assert.equal(warning(), undefined); assert.equal(toys('capybara').score, 70);
  assert.equal(toys('japanese_macaque').score, 40);
});

test('open land across the fence or diagonally across a corner does not count. Small rocks allow access', () => {
  const { s, warning } = make();
  const spring = build(s, pool.def, 10, 10);
  rocks(s, [[12, 10], [12, 11], [10, 12], [11, 12]]);
  assert.match(warning()!.text, /rocks/i);
  must(s, { type: 'bulldoze', tiles: [idx(s.state.world, 12, 10)], what: 'props' });
  must(s, { type: 'prop', items: [{ def: 'boulder', x: 12.25, y: 10.25 }] });
  assert.equal(springWarning(s, spring), '');
});

test('the cursor, one-time notice and live inspector explain the same obstruction, including edits after placement', () => withPage(() => {
  const { s } = make(), { app, tools, point, said } = desk(s);
  rocks(s);
  tools.set({ kind: 'building', id: 'hot_spring' }); point(15, 15);
  const preview = tools.readout.warn;
  assert.match(preview, /rocks.*Clear/i); assert.ok(tools.commit());
  assert.deepEqual(said, [preview]);
  const inspector = new Inspector(app);
  inspector.open({ type: 'building', id: s.d.buildingAt[idx(s.state.world, 14, 14)] });
  const alarm = (inspector.el as unknown as Fake).all('alarm')[0];
  assert.ok(!alarm.hidden); assert.equal(alarm.textContent, preview);
  must(s, { type: 'bulldoze', tiles: [idx(s.state.world, 14, 13)], what: 'props' });
  inspector.update(); assert.ok(alarm.hidden);
  tools.set({ kind: 'terrain', id: 'fresh' }); tools.setOpts({ brushSet: true, brush: 1 });
  point(14.5, 13.5); assert.ok(tools.commit()); inspector.update();
  assert.ok(!alarm.hidden); assert.match(alarm.textContent, /Water.*macaques/);
  point(13.5, 12.5); assert.ok(tools.commit());
  assert.deepEqual(said, [preview, alarm.textContent]);
}));
