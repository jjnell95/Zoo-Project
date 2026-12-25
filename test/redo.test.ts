// Redo: what undo took back can be put there again, exactly while nothing has happened since, and by today's rules once something has.
import test from 'node:test';
import assert from 'node:assert/strict';
import { body, box, dice, fence, hash, land, ok, rect } from './core-util.ts';
import { anyCommand, audit, lookCommand, unexplained } from './robust-util.ts';
import { BUILDINGS, PATHS, SCENARIOS } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { hEdge } from '../src/core/grid.ts';

test('redo steps through random building in both directions, and every stop is the very same zoo', () => {
  let redone = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const s = land({ seed, money: 4e5 }), r = dice(seed * 7919); fence(s, 12, 12, 9, 7); fence(s, 30, 14, 8, 8, 'tank_glass'); for (let i = 0; i < 4; i++) body(s, 'zebra', 13.5 + i, 14.5);
    const stops = [hash(s)]; let left = 0;
    for (let i = 0; i < 200 && left < 50; i++) { const cmd = i % 3 ? anyCommand(s, r) : lookCommand(s, r), had = (s as unknown as { undos: unknown[] }).undos.length; if (!['terrain', 'sculpt', 'path', 'barrier', 'prop', 'building', 'bulldoze', 'removeBuilding', 'moveGate', 'paint', 'zooColors', 'stain', 'signWords'].includes(cmd.type)) continue; s.apply(cmd); if ((s as unknown as { undos: unknown[] }).undos.length > had) { stops.push(hash(s)); left++; } }
    let at = stops.length - 1;
    // Wander to and fro, then all the way back and all the way on.
    const walk = [...Array.from({ length: 60 }, () => (r.next() < 0.6 ? -1 : 1)), ...Array(110).fill(-1), ...Array(110).fill(1)];
    for (const d of walk) {
      const can = d < 0 ? s.canUndo() && at > 0 : s.canRedo(); if (!can) continue;
      const o = d < 0 ? s.undo() : s.redo(); assert.ok(o.ok, o.reason); at += d; if (d > 0) redone++;
      assert.ok(hash(s) === stops[at], `seed ${seed}, stop ${at}`); if (at % 7 === 0) assert.deepEqual(audit(s).filter(x => !/Body/.test(x)), [], `seed ${seed}, stop ${at}`);
    }
    assert.equal(at, stops.length - 1); assert.equal(s.canRedo(), false); assert.match(s.redo().reason!, /Nothing to redo/);
  }
  assert.ok(redone > 300, `only ${redone} were done again`);
});

test('undone long after it was built and done again at once, a kiosk has its takings, its price and its place in the list', () => {
  const s = land({ size: [48, 48] }), { x, y } = s.state.entrance; ok(s, { type: 'path', tiles: box(s, x, y - 12, 1, 12), path: 'brick' });
  const id = ok(s, { type: 'building', def: 'snack_kiosk', x: x + 1, y: y - 6, rot: 1 }).created![0]; ok(s, { type: 'setPrice', building: id, price: 3 }); ok(s, { type: 'prop', items: [{ def: 'oak', x: x - 1, y: y - 5 }] });
  for (let i = 0; i < 500; i++) s.step(); s.d.byId.building(id)!.income = 41;
  const before = hash(s), rev = JSON.stringify(s.state.ledger); assert.ok(s.undo().ok && s.undo().ok); assert.equal(s.d.byId.building(id), undefined); assert.notEqual(hash(s), before);
  assert.equal(s.redo().cost, BUILDINGS.snack_kiosk.cost); assert.ok(s.redo().ok); assert.ok(hash(s) === before); assert.equal(JSON.stringify(s.state.ledger), rev); assert.equal(s.d.byId.building(id)!.price, 3); assert.deepEqual(audit(s), []);
  assert.ok(s.undo().ok); assert.ok(s.redo().ok); assert.ok(hash(s) === before, 'as often as you like');
});

test('something new forgets what was undone, and refusals, plans and other business do not', () => {
  const s = land(), oak = { type: 'prop', items: [{ def: 'oak', x: 15, y: 15 }] } as const; ok(s, { ...oak, items: [...oak.items] }); assert.equal(s.canRedo(), false); s.undo(); assert.equal(s.canRedo(), true);
  assert.equal(s.apply({ type: 'path', tiles: [0], path: 'brick' }).ok, false); s.preview({ type: 'path', tiles: [900], path: 'brick' }); ok(s, { type: 'setAdmission', price: 2 }); assert.equal(s.canRedo(), true);
  ok(s, { type: 'path', tiles: [900], path: 'brick' }); assert.equal(s.canRedo(), false); assert.equal(s.redo().ok, false);
});

test('once time has passed it is built again at today\'s price, by today\'s rules, and says so when it cannot be', () => {
  const s = land(), w = s.state.world, tiles = box(s, 20, 20, 5, 1); ok(s, { type: 'path', tiles, path: 'brick' }); s.undo(); for (let i = 0; i < 25; i++) s.step();
  const cash = s.state.money, o = s.redo(); assert.ok(o.ok); assert.equal(o.cost, 5 * PATHS.brick.cost); assert.equal(s.state.money, cash - o.cost); assert.ok(tiles.every(t => w.path[t])); assert.equal(s.canRedo(), false); assert.deepEqual(audit(s), []);
  s.undo(); s.step(); s.state.money = 0; const broke = s.redo(); assert.equal(broke.ok, false); assert.match(broke.reason!, /Needs .* more/); assert.equal(s.canRedo(), true, 'it can be tried again'); s.state.money = 1e5; assert.ok(s.redo().ok);
  // The gate of an exhibit that was undone with it, and a building that was sold and comes back under another number.
  const z = land(); fence(z, 10, 10, 6, 6); const e = z.state.exhibits[0], to = rect(z, 10, 10, 6, 6).find(q => q !== e.gate)!; ok(z, { type: 'moveGate', exhibit: e.id, edge: to }); const kiosk = ok(z, { type: 'building', def: 'snack_kiosk', x: 30, y: 30, rot: 0 }).created![0]; ok(z, { type: 'removeBuilding', id: kiosk });
  while (z.undo().ok); z.step(); while (z.canRedo()) { const q = z.redo(); assert.ok(q.ok, q.reason); }
  assert.equal(z.state.exhibits[0].gate, to); assert.equal(z.state.buildings.length, 1); assert.deepEqual(audit(z), []);
});

test('whom an exhibit is for stays as the player last said, also through a redo', () => {
  const s = land(); fence(s, 10, 10, 6, 6); const id = s.state.exhibits[0].id; ok(s, { type: 'prop', items: [{ def: 'oak', x: 12.5, y: 12.5 }] }); s.undo(); ok(s, { type: 'planFor', exhibit: id, species: 'lion' }); assert.ok(s.redo().ok);
  assert.equal(s.d.byId.exhibit(id)!.intended, 'lion'); assert.equal(s.state.props.filter(p => p.def === 'oak' && p.x === 12.5 && p.y === 12.5).length, 1);
});

test('a fence taken down and put back by undo while animals live there: redo lets them out again only as it did the first time', () => {
  const s = land(); fence(s, 10, 10, 8, 8); for (let i = 0; i < 3; i++) ok(s, { type: 'buyAnimal', species: 'zebra', sex: 'f', x: 12.5 + i, y: 12.5 });
  ok(s, { type: 'barrier', edges: [hEdge(s.state.world, 12, 10)], barrier: null }); assert.equal(s.state.counters.escapes, 3); const out = hash(s); s.undo(); assert.equal(s.state.counters.escapes, 0); assert.ok(s.redo().ok); assert.ok(hash(s) === out); assert.deepEqual(audit(s), []);
});

test('a busy zoo with undo and redo mixed in stays sound, and the books add up', () => {
  for (const scenario of [SCENARIOS[1], SCENARIOS[4]]) {
    const s = createSim({ scenario, zooName: 'T', money: 5e5, allResearch: true }), r = dice(77), base = unexplained(s); let n = 0;
    for (let i = 0; i < 700; i++) {
      const roll = r.next(); if (roll < 0.35) s.apply(anyCommand(s, r)); else if (roll < 0.6) s.undo(); else if (roll < 0.85) n += Number(s.redo().ok); else for (let k = 0; k < 5; k++) s.step();
      if (i % 20 === 0) { assert.deepEqual(audit(s), [], `${scenario.id} step ${i}`); assert.ok(Math.abs(unexplained(s) - base) < 0.05, `${scenario.id} step ${i}: ${unexplained(s) - base}`); }
    }
    assert.ok(n > 60, `only ${n} redone`);
  }
});
