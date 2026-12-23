import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import type { Sim } from '../src/core/types.ts';
import { box, build, field, herd, hire, must, pave, rim, yard } from './fixture-people.ts';
import { audit } from './robust-util.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const said = (s: Sim, r: RegExp) => s.state.messages.filter(m => r.test(m.text));
/** One yard off a walk, with a keeper, a vet and a groundskeeper. */
function oneYard(species: 'zebra' | 'lion' | 'sea_lion' = 'zebra', b: 'stockade' | 'tank_glass' = 'stockade') {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14);
  const e = yard(s, x + 1, y - 13, 9, 7, b); herd(s, species, x + 4, y - 10, 3); run(s, 2);
  must(s, { type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'Long Meadow' });
  const keeper = hire(s, species === 'sea_lion' ? 'aquarist' : 'keeper'), vet = hire(s, 'vet'), hand = hire(s, 'groundskeeper');
  if (species === 'sea_lion') build(s, 'filtration_plant', x - 4, y - 10);
  must(s, { type: 'assign', staff: keeper.id, exhibits: [e.id] }); run(s, 40);
  return { s, e, id: e.id, keeper, vet, hand, gap: hEdge(s.state.world, x + 5, y - 13) };
}
/** Bring a section down the way weather does. */
const fell = (s: Sim, edge: number) => { s.state.world.barrierCond[edge] = 0; s.step(); assert.equal(s.state.world.barrier[edge], 0); };

test('a section that came down by itself is put back, and the yard is the yard it was', () => {
  for (const reload of [false, true]) {
    let { s, id, gap, keeper } = oneYard(), code = s.state.world.barrier[gap];
    fell(s, gap); assert.equal(s.state.exhibits.length, 0); assert.equal(said(s, /at Long Meadow has fallen down/).length, 1);
    if (reload) s = loadSim(saveSim(s));
    const spent = s.state.ledger.construction ?? 0;
    let t = 0; while (!s.state.exhibits.length && t++ < 300) s.step();
    assert.ok(t < 300, 'nobody mended it'); assert.equal(s.state.world.barrier[gap], code); assert.equal(s.state.world.barrierCond[gap], 100);
    assert.deepEqual(s.state.exhibits.map(e => [e.id, e.name]), [[id, 'Long Meadow']]); assert.deepEqual(s.d.byId.staff(keeper.id)!.assigned, [id]);
    assert.equal(Math.round((s.state.ledger.construction ?? 0) - spent), -8, 'at the price of one section');
    run(s, 900); assert.ok(s.state.animals.every(a => a.exhibit === id), 'everybody is home'); assert.deepEqual(audit(s), []);
  }
});
test('a broken tank is closed again before its residents are lost', () => {
  const { s, id, gap } = oneYard('sea_lion', 'tank_glass'); fell(s, gap); run(s, 500);
  assert.equal(s.state.animals.length, 3); assert.ok(s.state.animals.every(a => a.exhibit === id && !a.escaped)); assert.ok(s.d.byId.exhibit(id)!.tank); assert.ok(s.d.byId.exhibit(id)!.waterQuality > 60);
});
test('nobody rebuilds a section the player took out, paved over or cannot pay for', () => {
  const out = oneYard(); must(out.s, { type: 'barrier', edges: [out.gap], barrier: null }); run(out.s, 400); assert.equal(out.s.state.exhibits.length, 0);
  const cleared = oneYard(); fell(cleared.s, cleared.gap); must(cleared.s, { type: 'barrier', edges: [cleared.gap], barrier: null }); run(cleared.s, 400); assert.equal(cleared.s.state.exhibits.length, 0, 'clearing the wreck says leave it');
  const paved = oneYard(), w = paved.s.state.world, t = paved.gap; fell(paved.s, t); must(paved.s, { type: 'path', tiles: [t - w.w, t], path: 'gravel' }); run(paved.s, 400); assert.equal(w.barrier[t], 0);
  const poor = oneYard(); poor.s.state.buildings[0].open = false; poor.s.state.guests.length = 0; poor.s.state.money = 3; fell(poor.s, poor.gap); poor.s.state.animals.length = 0; run(poor.s, 200); assert.equal(poor.s.state.exhibits.length, 0); poor.s.state.money = 500; run(poor.s, 200); assert.equal(poor.s.state.exhibits.length, 1);
});
test('a fence the player opens and closes again keeps its name, its gate and its keeper', () => {
  const { s, id, gap, keeper, e } = oneYard(), gate = e.gate; must(s, { type: 'moveGate', exhibit: id, edge: rim(s, s.state.entrance.x + 1, s.state.entrance.y - 13, 9, 7).find(x => x !== gate && x !== gap)! }); const mine = s.d.byId.exhibit(id)!.gate;
  must(s, { type: 'barrier', edges: [gap], barrier: null }); assert.equal(s.state.exhibits.length, 0); assert.deepEqual(keeper.assigned, []); run(s, 30);
  must(s, { type: 'barrier', edges: [gap], barrier: 'hedge' });
  const now = s.state.exhibits[0]; assert.deepEqual([now.id, now.name, now.gate, now.gateManual], [id, 'Long Meadow', mine, true]); assert.deepEqual(keeper.assigned, [id]);
  assert.ok(s.undo().ok); assert.equal(s.state.exhibits.length, 0); assert.deepEqual(keeper.assigned, []); assert.ok(s.undo().ok); assert.equal(s.state.exhibits[0].id, id); assert.deepEqual(audit(s), []);
});
test('fences are mended before the residents can break them', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 18, 1, 18); yard(s, x + 1, y - 18, 16, 14, 'rampart'); herd(s, 'tyrannosaurus', x + 8, y - 11, 1);
  hire(s, 'groundskeeper'); const edges = rim(s, x + 1, y - 18, 16, 14), w = s.state.world, litter = box(s, x, y - 17, 1, 16);
  for (const [i, e] of edges.entries()) if (i % 9 === 0) w.barrierCond[e] = 94;
  run(s, 1200, () => { if (s.state.tick % 60 === 0) for (const t of litter) w.litter[t] = Math.max(w.litter[t], 60); });   // there is always something to sweep
  assert.ok(edges.every(e => w.barrierCond[e] > 95), `weakest ${Math.min(...edges.map(e => w.barrierCond[e]))}`);
});
test('a gang of groundskeepers spreads out along a worn fence', () => {
  const { s } = oneYard(), { x, y } = s.state.entrance, w = s.state.world; for (let i = 0; i < 4; i++) hire(s, 'groundskeeper');
  const edges = rim(s, x + 1, y - 13, 9, 7); for (const e of edges) w.barrierCond[e] = 40;
  let crowded = 0, t = 0; while (t++ < 700 && edges.some(e => w.barrierCond[e] <= 70)) run(s, 1, () => { const at = s.state.staff.filter(p => p.task.type === 'repair').map(p => p.task.tile); for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) if (Math.abs(a % w.w - b % w.w) + Math.abs(Math.floor(a / w.w) - Math.floor(b / w.w)) < 2) crowded++; });
  assert.equal(crowded, 0); assert.ok(t < 600, `${t} ticks for 32 sections`);
});
test('a pride with nowhere to go is one piece of news, not five', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14); herd(s, 'lion', x - 5, y - 10, 5); for (const a of s.state.animals) a.escaped = true;
  hire(s, 'vet'); hire(s, 'vet'); run(s, 700);
  const told = said(s, /is asleep and has no exhibit/); assert.equal(told.length, 1, told.map(m => m.text).join('\n')); assert.ok(s.state.animals.every(a => a.sedated > 0));
  const e = yard(s, x + 2, y - 14, 10, 8, 'steel_mesh', 'savanna'); run(s, 900); assert.ok(s.state.animals.every(a => a.exhibit === e.id), 'and they are all brought in once there is');
});
test('staff who are fenced in with no gate find their way out', () => {
  const s = field(), { x, y } = s.state.entrance, w = s.state.world; pave(s, x, y - 14, 1, 14); const p = hire(s, 'groundskeeper', x - 6, y - 6), t = idx(w, x, y - 10);
  // A path inside keeps it from being an exhibit, so it has no gate.
  must(s, { type: 'path', tiles: [idx(w, x - 6, y - 7)], path: 'gravel' }); must(s, { type: 'barrier', edges: rim(s, x - 8, y - 8, 5, 5), barrier: 'stone_wall' }); assert.equal(s.state.exhibits.length, 0);
  w.litter[t] = 220; run(s, 700); assert.equal(w.litter[t], 0, `${p.name} is still at ${p.x},${p.y}`);
});
test('twelve exhibits, four keepers: everybody eats and the yards stay clean', () => {
  const s = field({ size: [64, 64] }), { x, y } = s.state.entrance; pave(s, x, y - 52, 2, 52);
  const kinds = ['zebra', 'bison', 'ostrich', 'warthog', 'kangaroo', 'gray_wolf', 'capybara', 'pronghorn', 'camel', 'moose', 'lion', 'giraffe'] as const;
  for (const [i, sp] of kinds.entries()) { const ex = i % 2 ? x + 3 : x - 11, ey = y - 10 - Math.floor(i / 2) * 8; yard(s, ex, ey, 10, 7, 'moat'); herd(s, sp, ex + 4, ey + 3, 4); }
  assert.equal(s.state.exhibits.length, 12); for (let i = 0; i < 4; i++) hire(s, 'keeper'); let starved = 0; s.on('death', d => { if (d.cause === 'hunger') starved++; });
  let worst = 100, dirt = 0, n = 0; run(s, 600);
  run(s, 1800, () => { for (const a of s.state.animals) worst = Math.min(worst, a.hunger); if (s.state.tick % 20 === 0) for (const e of s.state.exhibits) { dirt += e.dirt; n++; } });
  assert.ok(worst > 14, `hungriest ${worst.toFixed(0)}`); assert.ok(dirt / n < 44, `mean dirt ${(dirt / n).toFixed(0)}`); assert.equal(starved, 0);
  assert.ok(s.state.staff.every(p => p.skill > 0.2), 'and all four of them worked');
});
