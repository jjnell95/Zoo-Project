import test from 'node:test'; import assert from 'node:assert/strict';
import { BARRIERS, BUILDINGS, PROPS, PATHS, TERRAIN, RESEARCH, DIGS, SPECIES, SPECIES_IDS, BUILDING_IDS, PROP_IDS, BARRIER_IDS } from '../src/content/index.ts';
const nodes = new Map(RESEARCH.map(r => [r.id, r]));
test('every research reference exists', () => { for (const t of [BARRIERS, BUILDINGS, PROPS, PATHS, SPECIES]) for (const d of Object.values(t) as { id: string; research?: string }[]) if (d.research) assert.ok(nodes.has(d.research), `${d.id} -> ${d.research}`); for (const d of DIGS) if (d.research) assert.ok(nodes.has(d.research), d.id); });
test('research tree has no cycles and needs exist', () => { const seen = new Set<string>(); const go = (id: string, trail: string[]) => { assert.ok(nodes.has(id), id); assert.ok(!trail.includes(id), trail.join('>')); if (seen.has(id)) return; for (const x of nodes.get(id)!.needs) go(x, [...trail, id]); seen.add(id); }; for (const r of RESEARCH) go(r.id, []); });
test('ids match keys and all are defined', () => { for (const [ids, t] of [[BUILDING_IDS, BUILDINGS], [PROP_IDS, PROPS], [BARRIER_IDS, BARRIERS]] as const) for (const id of ids) assert.equal((t as Record<string, { id: string }>)[id]?.id, id); assert.ok(Object.keys(TERRAIN).length === 14); });
test('enrichment is liked by real species and digs yield real species', () => { const S = new Set<string>(SPECIES_IDS); for (const b of Object.values(BUILDINGS)) if (Array.isArray(b.likes)) for (const s of b.likes) assert.ok(S.has(s), s); for (const d of DIGS) for (const s of Object.keys(d.yields)) assert.ok(S.has(s)); });

/* What the land is like before anybody builds. */
import { RELIC_IDS, SCENARIOS, SANDBOX, TERRAIN_IDS } from '../src/content/index.ts'; import { createSim, loadSim, saveSim } from '../src/sim/sim.ts'; import { fairPrice } from '../src/sim/economy.ts'; import { setupIssues } from '../src/sim/setup.ts'; import { propModel } from '../src/render/models.ts'; import type { PropId, ScenarioDef } from '../src/core/types.ts';
const opened = (sc: ScenarioDef, o = {}) => createSim({ scenario: sc, zooName: 'T', ...o }), relic = new Set<string>(RELIC_IDS);
test('relics are on nobody\'s price list', () => {
  assert.deepEqual(new Set(Object.keys(PROPS)), new Set([...PROP_IDS, ...RELIC_IDS]));
  for (const id of PROP_IDS) assert.ok(!PROPS[id].relic && PROPS[id].cost > 0, id); for (const id of RELIC_IDS) { const d = PROPS[id]; assert.ok(d.relic && d.cost === 0 && !d.research && d.biomes.length, id); }
});
test('relic models match their height, stay on their plot, keep to a budget and come in more than one shape', () => {
  for (const id of RELIC_IDS) { const seen = new Set<number>(); for (const v of [0, 1, 2]) for (const s of ['winter', 'spring', 'summer', 'autumn'] as const) {
    const g = propModel(id, v, s), b = g.boundingBox!, p = g.attributes.position, n = p.count / 3, reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), name = `${id} ${v} ${s}`;
    assert.ok((p.array as Float32Array).every(Number.isFinite) && g.attributes.color, name); assert.ok(Math.abs(b.max.y - PROPS[id].height) < 1e-4 && b.min.y > -0.08, `${name} from ${b.min.y} to ${b.max.y}`);
    assert.ok(reach <= (PROPS[id].size === 2 ? 0.601 : 0.461), `${name} reaches ${reach}`); assert.ok(n >= 24 && n <= 700, `${name} has ${n} triangles`); if (s === 'summer') seen.add(Math.round([...p.array, ...g.attributes.color.array].reduce((a, q, i) => a + q * (1 + (i % 7)), 0) * 1e3));
  } assert.ok(seen.size >= 2, id); }
  // Walls and track have to meet at the edge of the tile.
  for (const id of ['fallen_wall', 'rail_track', 'garden_wall', 'boxcar'] as const) { const b = propModel(id, 0, 'summer').boundingBox!; assert.ok(b.min.x < -0.46 && b.max.x > 0.44, `${id} ${b.min.x} ${b.max.x}`); }
});
test('every posting opens on a place of its own', () => {
  const looks = SCENARIOS.map(sc => {
    const s = opened(sc), w = s.state.world, v = sc.view!, { x, y } = s.state.entrance; assert.ok(v && v.span >= 18 && v.span <= 26, sc.id);
    // On a wide screen the way in is in the picture. Right on the screen is south-east, up is north-east.
    const right = (x - v.x + y - v.y) * 0.707, down = -(x - v.x - y + v.y) * 0.707; assert.ok(Math.abs(right) < v.span / 2 - 1 && down > 0 && down < v.span * 0.54, `${sc.id}: gate at ${right.toFixed(1)}, ${down.toFixed(1)}`);
    const near = s.state.props.filter(p => Math.hypot(p.x - v.x, p.y - v.y) < v.span / 2), kinds = new Set<string>(near.map(p => p.def).filter(d => relic.has(d))); assert.ok(kinds.size >= (sc.id === 'the_pit' ? 1 : 2) || s.state.buildings.length > 6, `${sc.id}: ${[...kinds]}`);
    const ground = new Array<number>(TERRAIN_IDS.length).fill(0); let n = 0; for (let j = v.y - 8; j < v.y + 8; j++) for (let i = v.x - 8; i < v.x + 8; i++) { ground[w.terrain[j * w.w + i]]++; n++; }
    return { id: sc.id, ground: ground.map(q => q / n), kinds };
  });
  for (const a of looks) for (const b of looks) if (a.id < b.id) { const other = a.ground.reduce((q, v, i) => q + Math.abs(v - b.ground[i]), 0) / 2, all = new Set([...a.kinds, ...b.kinds]), shared = [...a.kinds].filter(k => b.kinds.has(k)).length; assert.ok(other > 0.3 || shared / Math.max(1, all.size) < 0.4, `${a.id} and ${b.id} look alike`); }
});
test('what came with the land is cleared for nothing, and stays cleared through a save', () => {
  for (const sc of SCENARIOS) {
    const s = opened(sc), w = s.state.world, mine = s.state.props.filter(p => relic.has(p.def) && w.owned[Math.floor(p.y) * w.w + Math.floor(p.x)]), was = s.state.money; assert.ok(mine.length || sc.id === 'red_ink', sc.id);
    const o = s.apply({ type: 'bulldoze', tiles: [...new Set(mine.map(p => Math.floor(p.y) * w.w + Math.floor(p.x)))], what: 'props' }); if (mine.length) assert.ok(o.ok && Math.abs(o.cost) === 0, `${sc.id} ${o.reason} ${o.cost}`);
    assert.equal(s.state.money, was, sc.id); const t = loadSim(saveSim(s)); assert.equal(t.state.props.length, s.state.props.length); assert.equal(t.state.props.filter(p => relic.has(p.def) && w.owned[Math.floor(p.y) * w.w + Math.floor(p.x)]).length, 0, sc.id);
  }
});
test('nobody can put a relic up again, or hear that it is for sale', () => {
  const s = opened(SANDBOX), { x, y } = s.state.entrance; for (const id of RELIC_IDS) { const o = s.apply({ type: 'prop', items: [{ def: id, x: x + 4.5, y: y - 3.5 }] }); assert.equal(o.ok, false, id); assert.match(o.reason!, /Nobody sells/); }
});
test('Red Ink opens with the payroll and the gate price its brief complains of', () => { const s = opened(SCENARIOS.find(x => x.id === 'red_ink')!); assert.equal(s.state.staff.length, 9); assert.ok(s.state.admission > fairPrice(s) * 1.5); assert.equal(s.state.buildings.filter(b => b.def === 'restroom').length, 1); });
test('a zoo saved before there were relics still opens', () => {
  const s = opened({ ...SCENARIOS[0], setup: z => z.path(z.entrance.x, z.entrance.y - 10, z.entrance.x, z.entrance.y, 'gravel', 2) }), text = saveSim(s); assert.ok(s.state.props.length && s.state.props.every(p => (PROP_IDS as readonly PropId[]).includes(p.def)));
  const t = loadSim(text); assert.equal(t.scenario, SCENARIOS[0]); assert.equal(t.state.props.length, s.state.props.length); assert.deepEqual([...t.state.world.terrain], [...s.state.world.terrain], 'the land stays as it was saved'); for (let i = 0; i < 40; i++) t.step();
});
test('free play has room to build at the gate whatever the size and climate', () => {
  for (const size of [24, 40, 56, 96]) for (const climate of ['temperate', 'continental', 'arid', 'tropical', 'coastal'] as const) {
    const s = opened(SANDBOX, { size: [size, size], climate, seed: size }), w = s.state.world, { x, y } = s.state.entrance; assert.deepEqual(setupIssues(s), [], `${size} ${climate}`);
    let clear = 0, all = 0; for (let j = Math.max(3, y - 16); j < y; j++) for (let i = Math.max(3, x - 10); i < Math.min(w.w - 3, x + 10); i++) { all++; if (!s.d.propsAt.get(j * w.w + i)?.length && !/fresh|salt/.test(TERRAIN_IDS[w.terrain[j * w.w + i]])) clear++; } assert.ok(clear > all * 0.85, `${size} ${climate}: ${clear} of ${all}`);
  }
});
test('whatever state the fences are in, nobody has walked out by the time the new director has looked round', () => {
  for (const sc of SCENARIOS) { const s = opened(sc); if (!s.state.animals.length) continue; let out = 0; s.on('escape', () => out++); for (let i = 0; i < 1200; i++) s.step(); assert.equal(out, 0, sc.id); }
});
