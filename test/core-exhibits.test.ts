import test from 'node:test'; import assert from 'node:assert/strict';
import { land, rect, box, ok, fence, body, hash } from './core-util.ts';
import { hEdge, vEdge, idx, edgeTiles } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { collapse, tickExhibits } from '../src/sim/exhibits.ts';
import { loadSim } from '../src/sim/sim.ts';
import type { SimCore } from '../src/sim/sim-core.ts';
import { settle } from '../src/sim/sim-edit.ts';

/** One pass of the exhibit clock without the rest of the zoo. */
const wearOneTick = (s: ReturnType<typeof land>) => { const c = s as SimCore; c.state.tick++; c.rev++; const b = tickExhibits(c); if (b.length) settle(c, collapse(c, b), null); };

test('a closed loop becomes an exhibit with a gate and a place for food', () => {
  const s = land(); fence(s, 10, 10, 5, 4);
  assert.equal(s.state.exhibits.length, 1);
  const e = s.state.exhibits[0];
  assert.equal(e.tiles.length, 20); assert.equal(e.name, 'Exhibit 1'); assert.equal(e.tank, false);
  assert.ok(rect(s, 10, 10, 5, 4).includes(e.gate)); assert.ok(e.tiles.includes(e.foodAt));
  for (const t of e.tiles) assert.equal(s.d.exhibitAt[t], e.id);
});
test('an irregular shape is filled exactly, and a hole in the middle stays outside it', () => {
  const s = land(), w = s.state.world, inside = new Set<number>();
  // An L with a bite out of it and a sealed courtyard of nine tiles.
  for (const t of [...box(s, 10, 10, 9, 9), ...box(s, 19, 15, 6, 4)]) inside.add(t);
  for (const t of [...box(s, 13, 13, 3, 3), ...box(s, 10, 10, 2, 2)]) inside.delete(t);
  const edges: number[] = [];
  for (let e = 0; e < w.barrier.length; e++) { const [a, b] = edgeTiles(w, e); if (a >= 0 && b >= 0 && inside.has(a) !== inside.has(b)) edges.push(e); }
  ok(s, { type: 'barrier', edges, barrier: 'chain_link' });
  assert.equal(s.state.exhibits.length, 2);
  const big = s.state.exhibits.find(e => e.tiles.length > 9)!;
  assert.deepEqual(new Set(big.tiles), inside);
  assert.equal(s.state.exhibits.find(e => e !== big)!.tiles.length, 9);
});
test('three tiles are too few, a loop round a path is not an exhibit, and an open loop is nothing', () => {
  const s = land(); fence(s, 10, 10, 3, 1); assert.equal(s.state.exhibits.length, 0);
  ok(s, { type: 'path', tiles: [idx(s.state.world, 22, 22)], path: 'gravel' }); fence(s, 20, 20, 5, 5); assert.equal(s.state.exhibits.length, 0);
  ok(s, { type: 'path', tiles: [idx(s.state.world, 22, 22)], path: null }); assert.equal(s.state.exhibits.length, 1, 'lifting the path makes it one');
  ok(s, { type: 'barrier', edges: rect(s, 30, 30, 4, 4).slice(1), barrier: 'hedge' }); assert.equal(s.state.exhibits.length, 1);
});
test('no paths inside an exhibit', () => {
  const s = land(); fence(s, 10, 10, 5, 5);
  const o = s.apply({ type: 'path', tiles: [idx(s.state.world, 12, 12), idx(s.state.world, 9, 12)], path: 'gravel' });
  assert.ok(o.ok); assert.deepEqual(o.bad, [idx(s.state.world, 12, 12)]); assert.match(o.reason!, /Guests cannot walk through/);
});
test('splitting keeps the bigger part, its name and its share of the food', () => {
  const s = land(), w = s.state.world; fence(s, 10, 10, 9, 4);
  const e = s.state.exhibits[0]; e.food = 36; e.dirt = 40; s.apply({ type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'The Paddock' });
  const left = body(s, 'zebra', 11.5, 11.5), right = body(s, 'zebra', 17.5, 11.5);
  ok(s, { type: 'barrier', edges: [10, 11, 12, 13].map(y => vEdge(w, 16, y)), barrier: 'split_rail' });
  assert.equal(s.state.exhibits.length, 2);
  const kept = s.d.byId.exhibit(e.id)!, other = s.state.exhibits.find(x => x.id !== e.id)!;
  assert.equal(kept.name, 'The Paddock'); assert.equal(kept.tiles.length, 24); assert.equal(other.tiles.length, 12); assert.equal(other.dirt, 40);
  assert.ok(Math.abs(kept.food + other.food - 36) < 1e-9 && Math.abs(other.food - 12) < 1e-9);
  assert.equal(left.exhibit, kept.id); assert.equal(right.exhibit, other.id); assert.equal(right.escaped, false);
});
test('merging keeps the bigger one, pools the stores and moves staff assignments over', () => {
  const s = land(), w = s.state.world; fence(s, 10, 10, 6, 4); fence(s, 16, 10, 3, 4);
  const [a, b] = s.state.exhibits; a.food = 10; b.food = 4;
  s.state.staff.push({ id: s.id(), role: 'keeper', name: 'K', wage: 140, hired: 0, skill: 0, x: 1, y: 1, px: 1, py: 1, heading: 0, assigned: [b.id, a.id], task: { type: 'none', id: 0, tile: -1 }, state: 'idle', until: 0, path: [], done: 0 });
  ok(s, { type: 'barrier', edges: [10, 11, 12, 13].map(y => vEdge(w, 16, y)), barrier: null });
  assert.deepEqual(s.state.exhibits.map(e => e.id), [a.id]); assert.equal(a.tiles.length, 36); assert.equal(a.food, 14);
  assert.deepEqual(s.state.staff[0].assigned, [a.id]);
});
test('opening the fence dissolves the exhibit and lets everyone out', () => {
  const s = land(); fence(s, 10, 10, 5, 4); const a = body(s, 'zebra', 12.5, 12.5), b = body(s, 'zebra', 13.5, 12.5), out: number[] = [];
  s.on('escape', e => out.push(e.animal));
  const o = ok(s, { type: 'barrier', edges: [hEdge(s.state.world, 12, 10)], barrier: null });
  assert.equal(o.cost, -2); assert.equal(s.state.exhibits.length, 0);
  assert.deepEqual([a.exhibit, a.escaped, b.exhibit, b.escaped], [0, true, 0, true]); assert.deepEqual(out, [a.id, b.id]); assert.equal(s.state.counters.escapes, 2);
  assert.match(s.state.messages.at(-1)!.text, /2 animals are out/);
  ok(s, { type: 'barrier', edges: [hEdge(s.state.world, 12, 10)], barrier: 'split_rail' });
  assert.equal(a.exhibit, s.state.exhibits[0].id); assert.equal(a.escaped, false);
});
test('a loop of tank wall is a tank, floods, and one foreign section spoils it', () => {
  const s = land(), w = s.state.world;
  ok(s, { type: 'prop', items: [{ def: 'oak', x: 12, y: 12 }, { def: 'boulder', x: 13.2, y: 13.2 }] });
  fence(s, 10, 10, 6, 6, 'tank_glass');
  const e = s.state.exhibits[0]; assert.equal(e.tank, true); assert.equal(e.name, 'Tank 1');
  assert.deepEqual([...s.d.propsAt.entries()].filter(([t]) => s.d.exhibitAt[t] === e.id).flatMap(([, l]) => l.map(p => p.def)), ['boulder'], 'the oak drowned');
  ok(s, { type: 'barrier', edges: [hEdge(w, 12, 10)], barrier: 'glass_wall' }); assert.equal(e.tank, false); assert.equal(e.name, 'Exhibit 1');
  ok(s, { type: 'barrier', edges: [hEdge(w, 12, 10)], barrier: 'tank_glass' }); assert.equal(e.tank, true);
  // A stub of ordinary fence standing inside does not matter: only the perimeter holds water.
  ok(s, { type: 'barrier', edges: [vEdge(w, 13, 12)], barrier: 'split_rail' }); assert.equal(e.tank, true); assert.equal(e.tiles.length, 36);
});
test('names come from the first animals and never overwrite the player', () => {
  const s = land(); fence(s, 10, 10, 5, 4); fence(s, 20, 10, 5, 4); fence(s, 30, 10, 5, 4);
  assert.deepEqual(s.state.exhibits.map(e => e.name), ['Exhibit 1', 'Exhibit 2', 'Exhibit 3']);
  s.apply({ type: 'rename', ref: { type: 'exhibit', id: s.state.exhibits[2].id }, name: '  Corner   lot ' });
  for (const x of [12.5, 22.5, 32.5]) body(s, 'zebra', x, 12.5);
  for (let i = 0; i < TICKS_PER_DAY; i++) wearOneTick(s);
  assert.deepEqual(s.state.exhibits.map(e => e.name), ['Zebra Exhibit', 'Zebra Exhibit 2', 'Corner lot']);
});
test('the gate goes to the side nearest the path, and stays where the player puts it', () => {
  const s = land(), w = s.state.world, { x, y } = s.state.entrance; fence(s, x - 2, y - 14, 5, 5);
  const e = s.state.exhibits[0], side = (g: number) => edgeTiles(w, g).find(t => s.d.exhibitAt[t] !== e.id)!;
  ok(s, { type: 'path', tiles: box(s, x, y - 9, 1, 9), path: 'gravel' });
  assert.ok(w.path[side(e.gate)], 'gate opens onto the path');
  const far = hEdge(w, x, y - 14); ok(s, { type: 'moveGate', exhibit: e.id, edge: far });
  ok(s, { type: 'path', tiles: box(s, x - 3, y - 9, 6, 1), path: 'gravel' }); assert.equal(e.gate, far);
  assert.ok(Math.abs(Math.floor(e.foodAt / w.w) - (y - 14)) <= 2);
  assert.equal(s.apply({ type: 'moveGate', exhibit: e.id, edge: hEdge(w, 3, 3) }).ok, false);
});
test('barriers weather by the month, warn once, fail, and let animals out', () => {
  const s = land(); fence(s, 10, 10, 5, 5); body(s, 'zebra', 12.5, 12.5); const edges = rect(s, 10, 10, 5, 5), w = s.state.world;
  for (let i = 0; i < 600; i++) wearOneTick(s);
  const mean = edges.reduce((n, e) => n + 100 - w.barrierCond[e], 0) / edges.length;
  assert.ok(mean >= 1 && mean <= 2, `split rail should lose about 1.6 a month, lost ${mean}`);
  for (const e of edges) w.barrierCond[e] = 36; s.state.messages.length = 0;
  for (let i = 0; i < 600; i++) wearOneTick(s);
  assert.equal(s.state.messages.filter(m => /is wearing out/.test(m.text)).length, 1);
  w.barrierCond[edges[0]] = 0; wearOneTick(s);
  assert.equal(w.barrier[edges[0]], 0); assert.equal(s.state.exhibits.length, 0); assert.ok(s.state.animals[0].escaped);
  assert.ok(s.state.messages.some(m => /has fallen down/.test(m.text)));
});
test('tanks foul without a filtration plant and hold with one', () => {
  const run = (plant: boolean) => { const s = land(); fence(s, 10, 10, 8, 6, 'tank_glass'); if (plant) ok(s, { type: 'building', def: 'filtration_plant', x: 20, y: 12, rot: 0 }); body(s, 'sea_lion', 13, 13); body(s, 'sea_lion', 14, 13); for (let i = 0; i < 1200; i++) wearOneTick(s); return s.state.exhibits[0].waterQuality; };
  assert.ok(run(false) < 40); assert.ok(run(true) > 58);
});
test('an exhibit cut down to a corner keeps its animal instead of trapping it outside', () => {
  const s = land(), w = s.state.world; fence(s, 10, 10, 6, 4); const a = body(s, 'zebra', 10.5, 10.5);
  ok(s, { type: 'barrier', edges: [vEdge(w, 11, 10), hEdge(w, 10, 11)], barrier: 'split_rail' });
  assert.equal(s.state.exhibits.length, 1); assert.equal(a.exhibit, s.state.exhibits[0].id); assert.equal(a.escaped, false);
  assert.notEqual(Math.floor(a.x) * 100 + Math.floor(a.y), 1010);
});
test('nothing about an exhibit changes when nothing about the fences does', () => {
  const s = land(); fence(s, 10, 10, 6, 4); ok(s, { type: 'barrier', edges: rect(s, 30, 30, 3, 3).slice(2), barrier: 'hedge' }); const before = JSON.stringify(s.state.exhibits);
  ok(s, { type: 'barrier', edges: [hEdge(s.state.world, 40, 40)], barrier: 'hedge' }); assert.equal(JSON.stringify(s.state.exhibits), before); assert.ok(hash(s));
});
test('planting that is fenced in counts for less as scenery at once, and in full again when the fence goes', () => {
  for (const allResearch of [false, true]) {
    const s = land({ allResearch }), w = s.state.world; s.apply({ type: 'bulldoze', tiles: box(s, 8, 8, 12, 12), what: 'props' }); ok(s, { type: 'prop', items: box(s, 10, 10, 6, 4).map(t => ({ def: 'oak' as const, x: t % w.w + 0.5, y: Math.floor(t / w.w) + 0.5 })) });
    const at = 11 * w.w + 12, open = s.d.scenery[at], sound = () => assert.deepEqual([...s.d.scenery], [...loadSim(hash(s)).d.scenery]);
    fence(s, 10, 10, 6, 4); if (allResearch) assert.equal(s.d.scenery[at], open); else assert.ok(s.d.scenery[at] < open * 0.6, `${s.d.scenery[at]} of ${open}`); sound();
    ok(s, { type: 'barrier', edges: rect(s, 10, 10, 6, 4), barrier: null }); assert.equal(s.d.scenery[at], open); sound();
  }
});
