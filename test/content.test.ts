import test from 'node:test'; import assert from 'node:assert/strict';
import { TERRAIN_IDS, BARRIERS, BUILDINGS, PROPS, PATHS, TERRAIN, RESEARCH, DIGS, SPECIES, SPECIES_IDS, BUILDING_IDS, PROP_IDS, BARRIER_IDS } from '../src/content/index.ts';
const nodes = new Map(RESEARCH.map(r => [r.id, r]));
test('every research reference exists', () => { for (const t of [BARRIERS, BUILDINGS, PROPS, PATHS, SPECIES]) for (const d of Object.values(t) as { id: string; research?: string }[]) if (d.research) assert.ok(nodes.has(d.research), `${d.id} -> ${d.research}`); for (const d of DIGS) if (d.research) assert.ok(nodes.has(d.research), d.id); });
test('research tree has no cycles and needs exist', () => { const seen = new Set<string>(); const go = (id: string, trail: string[]) => { assert.ok(nodes.has(id), id); assert.ok(!trail.includes(id), trail.join('>')); if (seen.has(id)) return; for (const x of nodes.get(id)!.needs) go(x, [...trail, id]); seen.add(id); }; for (const r of RESEARCH) go(r.id, []); });
test('ids match keys and all are defined', () => { for (const [ids, t] of [[BUILDING_IDS, BUILDINGS], [PROP_IDS, PROPS], [BARRIER_IDS, BARRIERS]] as const) for (const id of ids) assert.equal((t as Record<string, { id: string }>)[id]?.id, id); assert.equal(TERRAIN_IDS.length, 32); assert.deepEqual(Object.keys(TERRAIN), [...TERRAIN_IDS]); });
test('enrichment is liked by real species and digs yield real species', () => { const S = new Set<string>(SPECIES_IDS); for (const b of Object.values(BUILDINGS)) if (Array.isArray(b.likes)) for (const s of b.likes) assert.ok(S.has(s), s); for (const d of DIGS) for (const s of Object.keys(d.yields)) assert.ok(S.has(s)); });

/* What the land is like before anybody builds. */
import { RELIC_IDS, SCENARIOS, SANDBOX } from '../src/content/index.ts'; import { createSim, loadSim, saveSim } from '../src/sim/sim.ts'; import { propModel } from '../src/render/models.ts'; import type { PropId, ScenarioDef } from '../src/core/types.ts';
const opened = (sc: ScenarioDef, o = {}) => createSim({ scenario: sc, zooName: 'T', ...o });
test('relics are on nobody\'s price list', () => {
  assert.deepEqual(new Set(Object.keys(PROPS)), new Set([...PROP_IDS, ...RELIC_IDS]));
  for (const id of PROP_IDS) assert.ok(!PROPS[id].relic && PROPS[id].cost > 0, id); for (const id of RELIC_IDS) { const d = PROPS[id]; assert.ok(d.relic && d.cost === 0 && !d.research && d.biomes.length, id); }
});
test('relic models match their height, stay on their plot, keep to a budget and come in more than one shape', () => {
  for (const id of RELIC_IDS) { const seen = new Set<number>(); for (const v of [0, 1, 2]) for (const s of ['winter', 'spring', 'summer', 'autumn'] as const) {
    const g = propModel(id, v, s), b = g.boundingBox!, p = g.attributes.position, n = p.count / 3, reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), name = `${id} ${v} ${s}`;
    assert.ok((p.array as Float32Array).every(Number.isFinite) && g.attributes.color, name); assert.ok(Math.abs(b.max.y - PROPS[id].height) < 1e-4 && b.min.y > -0.08, `${name} from ${b.min.y} to ${b.max.y}`);
    assert.ok(reach <= (PROPS[id].kind === 'tree' ? 0.69 : PROPS[id].size === 2 ? 0.601 : 0.461), `${name} reaches ${reach}`); assert.ok(n >= 24 && n <= 700, `${name} has ${n} triangles`); if (s === 'summer') seen.add(Math.round([...p.array, ...g.attributes.color.array].reduce((a, q, i) => a + q * (1 + (i % 7)), 0) * 1e3));
  } assert.ok(seen.size >= 2, id); }
  // Walls and track have to meet at the edge of the tile.
  for (const id of ['fallen_wall', 'town_house', 'garden_wall', 'boxcar'] as const) { const b = propModel(id, 0, 'summer').boundingBox!; assert.ok(b.min.x < -0.46 && b.max.x > 0.44, `${id} ${b.min.x} ${b.max.x}`); }
});
test('nobody can put a relic up again, or hear that it is for sale', () => {
  const s = opened(SANDBOX), { x, y } = s.state.entrance; for (const id of RELIC_IDS) { const o = s.apply({ type: 'prop', items: [{ def: id, x: x + 4.5, y: y - 3.5 }] }); assert.equal(o.ok, false, id); assert.match(o.reason!, /not for sale/); }
});
test('a zoo saved before there were relics still opens', () => {
  const s = opened({ ...SCENARIOS[0], setup: z => z.path(z.entrance.x, z.entrance.y - 10, z.entrance.x, z.entrance.y, 'gravel', 2) }), text = saveSim(s); assert.ok(s.state.props.length && s.state.props.every(p => (PROP_IDS as readonly PropId[]).includes(p.def)));
  const t = loadSim(text); assert.equal(t.scenario, SCENARIOS[0]); assert.equal(t.state.props.length, s.state.props.length); assert.deepEqual([...t.state.world.terrain], [...s.state.world.terrain], 'the land stays as it was saved'); for (let i = 0; i < 40; i++) t.step();
});
test('a save that holds things the land no longer comes with keeps them, as what they have become', () => {
  // Hay bales, a farm gate and a boxcar, saved by name long ago. They are crates, a road barrier and an old cage now.
  const s = opened({ ...SCENARIOS[0], setup: z => { z.path(z.entrance.x, z.entrance.y - 10, z.entrance.x, z.entrance.y, 'gravel', 2); z.clear(20, 20, 12, 12); for (const [k, id] of (['hay_bale', 'field_gate', 'orchard_tree', 'rail_track', 'boxcar', 'water_tank', 'salt_pump', 'salt_heap', 'dike_post'] as const).entries()) z.prop(id, 21.5 + k, 24.5); } }), t = loadSim(saveSim(s));
  const names = t.state.props.filter(p => Math.floor(p.y) === 24 && p.x > 21 && p.x < 31).sort((a, b) => a.x - b.x).map(p => PROPS[p.def].name); assert.deepEqual(names, ['Animal crates', 'Road barrier', 'Cherry tree', 'Broken paving', 'Empty old cage', 'Boarded-up stand', 'Faded zoo sign', 'Pile of rubble', 'Pier post']); for (let i = 0; i < 40; i++) t.step();
});
