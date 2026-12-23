// The openings: every one a zoo at first sight, laid out without a slip, with animals that are (nearly all) well housed, and words a ten-year-old can read.
import test from 'node:test'; import assert from 'node:assert/strict';
import { DIFFICULTY, FORMER, FREE_MAPS, freeMap, PROPS, RELIC_IDS, SANDBOX, SCENARIOS, SPECIES, TERRAIN_IDS } from '../src/content/index.ts';
import { DOLLARS, TICKS_PER_DAY, type ScenarioDef, type Sim } from '../src/core/types.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { suitability } from '../src/sim/suitability.ts';
import { fairPrice, goalProgress } from '../src/sim/economy.ts';

const opened = (sc: ScenarioDef, o = {}) => createSim({ scenario: sc, zooName: 'T', ...o }), relic = new Set<string>(RELIC_IDS);
/** Where a place on the map stands on a wide screen, in tiles from the middle: right is south-east, up is north-east. */
const screen = (v: { x: number; y: number }, x: number, y: number) => ({ right: (x - v.x + y - v.y) * 0.707, up: (x - v.x - y + v.y) * 0.408 });
/** In the picture at 1280 by 800, clear of the buttons on the left and the bar below. */
const seen = (v: { x: number; y: number; span: number }, x: number, y: number) => { const p = screen(v, x, y); return p.right > -v.span * 0.42 && p.right < v.span * 0.5 && p.up < v.span * 0.31 && p.up > -v.span * 0.27; };
const people = (s: Sim) => s.state.guests.reduce((n, g) => n + g.members.length, 0);

test('names, briefs and goals are plain words, and say what the goals ask', () => {
  const words = [...SCENARIOS, SANDBOX].flatMap(s => [s.name, s.place, s.brief, s.lesson, ...s.goals.map(g => g.label)]).concat(FREE_MAPS.flatMap(m => [m.name, m.blurb]), RELIC_IDS.map(id => PROPS[id].name), Object.values(FORMER).flatMap(f => f.goals.map(g => g.label)));
  for (const t of words) { assert.doesNotMatch(t, /\b(yards?|walks?|visitors?|public|posting|composure|menagerie|farm|barn|hay|bales?|orchard|windmill|scarecrow|railroad|boxcar|salt works|estate|county|mayor|19\d\d|20\d\d)\b/i, t); assert.doesNotMatch(t, /[\u2014\u2013;\u{1F300}-\u{1FAFF}]|\b[A-Z]{3,}\b/u, t); }
  for (const s of SCENARIOS) {
    const n = s.brief.split(/[.?!](?:\s|$)/).filter(Boolean).length; assert.ok(n >= 2 && n <= 4 && s.brief.length < 260, `${s.id}: ${n} sentences, ${s.brief.length} characters`); assert.match(s.brief, /\b[Yy]our?\b|\b(Give|Add|Fill|Use|Make|Turn|Choose|Find|Keep|Dig)\b/, s.id);
    assert.ok(s.goals.length >= 3 && s.goals.length <= 5 && DIFFICULTY[s.difficulty], s.id); assert.ok(s.startYear === 1 && s.money * DOLLARS >= 30000 && s.money * DOLLARS <= 440000, s.id); assert.equal(s.needs, undefined);
    for (const g of s.goals) {
      assert.ok(!['composure', 'education'].includes(g.kind), `${s.id} asks for ${g.kind}`);
      const said = g.label.match(/[\d,]+/)?.[0].replace(/,/g, ''), shown = g.kind === 'money' ? g.target * DOLLARS : g.kind === 'no_loan' ? s.loan * DOLLARS : g.count && g.kind === 'have_species' ? g.count : g.target;
      if (said) assert.equal(Number(said), shown, g.label); else assert.equal(shown, 1, g.label);
      if (g.species) assert.match(g.label.toLowerCase(), new RegExp(SPECIES[g.species].name.toLowerCase().split(' ').at(-1)!.slice(0, 3)), g.label);
    }
  }
  assert.deepEqual(SCENARIOS.map(s => s.difficulty), [...SCENARIOS.map(s => s.difficulty)].sort((a, b) => a - b), 'easiest first'); assert.equal(new Set([...SCENARIOS, ...FREE_MAPS].map(s => s.name)).size, SCENARIOS.length + FREE_MAPS.length);
});
test('every scenario opens on a living zoo: the gate, animals, paths, stands and guests, all in the first picture', () => {
  for (const sc of SCENARIOS) {
    const s = opened(sc), v = sc.view!, { x, y } = s.state.entrance, w = s.state.world; assert.deepEqual(setupIssues(s), [], sc.id); assert.ok(v.span >= 18 && v.span <= 26, sc.id);
    assert.ok(seen(v, x, y + 1), `${sc.id}: the gate is out of the picture`); const herd = s.state.animals.filter(a => seen(v, a.x, a.y)); assert.ok(herd.length >= 1 && s.state.animals.length <= 40, `${sc.id}: ${herd.length} animals in view`);
    let paved = 0; for (let t = 0; t < w.path.length; t++) if (w.path[t] && seen(v, t % w.w, Math.floor(t / w.w))) paved++; assert.ok(paved >= 60, `${sc.id}: ${paved} tiles of path`);
    const stands = s.state.buildings.filter(b => seen(v, b.x, b.y)).map(b => b.def); for (const def of ['entrance', 'snack_kiosk', 'bench'] as const) assert.ok(stands.includes(def), `${sc.id} has no ${def} in view`); assert.ok(s.state.buildings.some(b => b.def === 'restroom'), sc.id);
    assert.ok(people(s) >= (sc.id === 'the_pit' ? 3 : 14) && people(s) <= 130, `${sc.id}: ${people(s)} guests`); assert.ok(s.state.guests.every(g => w.path[Math.floor(g.y) * w.w + Math.floor(g.x)]), sc.id); assert.ok(s.state.staff.length, sc.id);
    // Well housed, but for the bears and the zoo that has no money.
    const fit = s.state.animals.map(a => suitability(s, a).score); if (sc.id === 'the_pit') assert.ok(Math.max(...fit) < 40); else if (sc.id !== 'red_ink') assert.ok(Math.min(...fit) >= 78, `${sc.id}: ${fit.map(Math.round)}`);
  }
});
test('no two zoos look alike', () => {
  const looks = SCENARIOS.map(sc => { const s = opened(sc), w = s.state.world, v = sc.view!, ground = new Array<number>(TERRAIN_IDS.length).fill(0); let n = 0; for (let j = v.y - 8; j < v.y + 8; j++) for (let i = v.x - 8; i < v.x + 8; i++) { ground[w.terrain[j * w.w + i]]++; n++; } return { id: sc.id, ground: ground.map(q => q / n), who: [...new Set(s.state.animals.map(a => a.species))] }; });
  for (const a of looks) for (const b of looks) if (a.id < b.id) { const shared = a.who.filter(q => b.who.includes(q)).length / new Set([...a.who, ...b.who]).size; assert.ok(a.ground.reduce((q, v, i) => q + Math.abs(v - b.ground[i]), 0) / 2 > 0.3 || shared < 0.34, `${a.id} and ${b.id} look alike`); }
});
test('the first zoo leaves a flat, empty lot by the path next to the lions', () => {
  const s = opened(SCENARIOS[0]), { x, y } = s.state.entrance, w = s.state.world; let touches = 0; assert.ok(s.state.animals.length >= 4 && s.state.animals.every(a => a.species === 'lion') && s.state.animals.some(a => a.dam), 'a family');
  for (let j = y - 13; j < y - 3; j++) for (let i = x + 5; i < x + 18; i++) { const t = j * w.w + i, v = t + j; assert.ok(!w.path[t] && !s.d.buildingAt[t] && !s.d.exhibitAt[t] && !s.d.propsAt.get(t)?.length && w.owned[t] && TERRAIN_IDS[w.terrain[t]] === 'lawn', `${i},${j}`); for (const q of [v, v + 1, v + w.w + 1, v + w.w + 2]) assert.equal(w.heights[q], 2); if (w.path[t - 1] || w.path[t - w.w]) touches++; }
  assert.ok(touches >= 20, 'path on two sides'); for (const id of ['animal_happiness', 'species_count', 'guests_month'] as const) assert.ok(!goalProgress(s, s.scenario.goals.find(g => g.kind === id)!).done);
});
test('nobody opens with the work done, and nobody has walked out by the time the player has looked around', () => {
  for (const sc of SCENARIOS) { const s = opened(sc); let out = 0; s.on('escape', () => out++); for (let i = 0; i < 1200; i++) { s.step(); if (i === 2 * TICKS_PER_DAY) assert.deepEqual(sc.goals.filter((_, k) => s.state.goalsDone[k]).map(g => g.label), [], sc.id); } assert.equal(out, 0, sc.id); assert.equal(s.state.counters.deaths, 0, sc.id); assert.ok(s.state.counters.guestsThisMonth + s.state.counters.guestsLastMonth > 40, sc.id); }
});
test('the zoo in debt opens with the payroll and the ticket price its brief complains of', () => { const s = opened(SCENARIOS.find(x => x.id === 'red_ink')!); assert.equal(s.state.staff.length, 9); assert.ok(s.state.admission > fairPrice(s) * 1.4); assert.equal(s.state.buildings.filter(b => b.def === 'restroom').length, 1); assert.ok(s.state.buildings.filter(b => !b.open).length >= 4); });
test('every map of freeform is a gate, a plaza and room to build, with a pair of animals only when asked', () => {
  assert.ok(FREE_MAPS.length >= 6 && FREE_MAPS.length <= 8);
  for (const m of FREE_MAPS) for (const pair of [false, true]) {
    const sc = freeMap(m, pair), s = opened(sc), { x, y } = s.state.entrance, w = s.state.world, v = sc.view!; assert.deepEqual(setupIssues(s), [], m.id); assert.equal(w.w, m.size[0]); assert.equal(s.state.climate, m.climate); assert.ok(s.state.sandbox && s.state.scenario === 'sandbox');
    assert.ok(seen(v, x, y + 1), m.id); assert.deepEqual([...new Set(s.state.animals.map(a => a.species))], pair ? [m.starters] : [], m.id); assert.equal(s.state.staff.length, pair ? 1 : 0); if (pair) assert.ok(s.state.animals.every(a => suitability(s, a).score > 60), `${m.id}: ${s.state.animals.map(a => suitability(s, a).score.toFixed(0))}`);
    if (!pair) { const free = (i: number, j: number) => { const t = j * w.w + i; return !w.path[t] && !s.d.buildingAt[t] && !s.d.propsAt.get(t)?.length; }; for (let j = y - 17; j < y - 8; j++) for (let i = x - 4; i < x + 6; i++) assert.ok(free(i, j), `${m.id} ${i},${j}`); let owned = 0; for (let t = 0; t < w.owned.length; t++) if (w.owned[t] && !/fresh|salt/.test(TERRAIN_IDS[w.terrain[t]])) owned++; assert.ok(owned > 900, `${m.id}: ${owned} tiles to build on`); }
    const t = loadSim(saveSim(s)); assert.equal(t.scenario.id, 'sandbox'); assert.equal(t.state.animals.length, s.state.animals.length);
  }
});
test('freeform keeps its shape at any size and in any climate', () => {
  for (const size of [24, 40, 56, 96]) for (const m of FREE_MAPS) { const s = opened(freeMap(m), { size: [size, size], seed: size }); assert.deepEqual(setupIssues(s), [], `${size} ${m.id}`); }
  for (const climate of ['temperate', 'continental', 'arid', 'tropical', 'coastal'] as const) assert.deepEqual(setupIssues(opened(SANDBOX, { climate })), [], climate);
});
test('what an older zoo left behind is cleared for nothing, and stays cleared through a save', () => {
  let any = 0;
  for (const sc of SCENARIOS) {
    const s = opened(sc), w = s.state.world, own = (z: Sim) => z.state.props.filter(p => relic.has(p.def) && w.owned[Math.floor(p.y) * w.w + Math.floor(p.x)]), mine = own(s), was = s.state.money; any += mine.length; if (!mine.length) continue;
    const o = s.apply({ type: 'bulldoze', tiles: [...new Set(mine.map(p => Math.floor(p.y) * w.w + Math.floor(p.x)))], what: 'props' }); assert.ok(o.ok && Math.abs(o.cost) === 0, `${sc.id} ${o.reason} ${o.cost}`); assert.equal(s.state.money, was, sc.id); assert.equal(own(loadSim(saveSim(s))).length, 0, sc.id);
  }
  assert.ok(any > 60);
});
