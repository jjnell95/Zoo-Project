import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, SCENARIOS } from '../src/content/index.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { dice } from './core-util.ts';
import { anyCommand, audit, unexplained } from './robust-util.ts';

// ROBUST_ROUNDS=20 npm test -- robust-fuzz    for a long run
const ROUNDS = Number(process.env.ROBUST_ROUNDS ?? 1), OPS = 130;
const BUILDS = new Set(['terrain', 'sculpt', 'path', 'barrier', 'prop', 'building', 'bulldoze', 'removeBuilding', 'moveGate']);

for (const [k, scenario] of [...SCENARIOS, SANDBOX].entries()) test(`${scenario.name}: anything anybody might press, in any order`, () => {
  for (let round = 0; round < ROUNDS; round++) {
    const r = dice(round * 7919 + k * 101 + 11), rich = (round + k) % 3 !== 2; let s = createSim({ scenario, zooName: 'Fuzz', ...(rich ? { money: 3e5, allResearch: true } : {}) });
    const books = unexplained(s), step = (n: number) => { for (let i = 0; i < n; i++) s.step(); };
    for (let i = 0; i < OPS; i++) {
      const roll = r.next(), c = anyCommand(s, r); let what = `${scenario.id} round ${round} op ${i}: ${JSON.stringify(c).slice(0, 220)}`;
      if (roll < 0.66) {
        const before = i % 7 ? '' : saveSim(s), p = s.preview(c); if (before) assert.equal(saveSim(s), before, `preview changed something, ${what}`);
        const o = s.apply(c); assert.deepEqual([o.ok, o.cost, o.reason], [p.ok, p.cost, p.reason], what); assert.ok(o.ok || o.reason, `refused without a word, ${what}`); assert.ok(Number.isFinite(o.cost), what);
      } else if (roll < 0.71 && BUILDS.has(c.type)) {
        const before = saveSim(s); if (s.apply(c).ok) { const u = s.undo(); if (u.ok) assert.equal(saveSim(s), before, `undo is not exact, ${what}`); else assert.match(u.reason!, /refund/, what); }
      } else if (roll < 0.76) { what = `${scenario.id} round ${round} op ${i}: undo`; s.undo(); }
      else if (roll < 0.79) {
        what = `${scenario.id} round ${round} op ${i}: load`; const text = saveSim(s), t = loadSim(text); assert.equal(saveSim(t), text, `not the game that was saved, ${what}`);
        step(30); for (let j = 0; j < 30; j++) t.step(); assert.equal(saveSim(t), saveSim(s), `plays on differently, ${what}`); if (i % 2) s = t;
      } else { const n = roll < 0.98 ? 1 + r.int(40) : 650; what = `${scenario.id} round ${round} op ${i}: ${n} ticks`; step(n); }
      assert.deepEqual(audit(s).slice(0, 3), [], what); assert.ok(Math.abs(unexplained(s) - books) < 0.05, `the ledgers miss ${unexplained(s) - books}, ${what}`);
    }
  }
});
