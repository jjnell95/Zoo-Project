import test from 'node:test';
import assert from 'node:assert/strict';
import { box, field, herd, must, yard } from './fixture-people.ts';
import { hash2 } from '../src/core/rng.ts';
import { BOUGHS } from '../src/core/canopy.ts';
import type { Command, PropId, Sim } from '../src/core/types.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { PLANT_SIZES, poseable, type Tool, type ToolOpts } from '../src/ui/tools.ts';

const one = (def: PropId, x: number, y: number, pose: { rot?: number; scale?: number } = {}): Extract<Command, { type: 'prop' }> => ({ type: 'prop', items: [{ def, x, y, ...pose }] });
const planted = (s: Sim, cmd: Command) => { const see = s.preview(cmd), made = must(s, cmd); assert.deepEqual(made.planting, see.planting); const p = s.state.props.find(q => q.id === made.created![0])!; const { id, ...rest } = p; assert.deepEqual(rest, see.planting![0]); return p; };

test('a plant without a pose stands exactly as nature had it before there was a choice', () => {
  const s = field({ seed: 77 }), w = s.state.world;
  for (const [def, x, y, k] of [['oak', 10.5, 12.5, 0], ['agave', 14.75, 12.25, 1], ['clipped_hedge', 15.25, 12.75, 2]] as const) {
    const seed = (Math.floor(y) * w.w + Math.floor(x)) * 4 + k, p = planted(s, one(def, x, y));
    assert.deepEqual([p.rot, p.scale], [Math.floor(hash2(seed, 1, 77) * 628) / 100, Math.round(85 + hash2(seed, 2, 77) * 30) / 100]);
  }
  // Nothing that is not a number gets through, wherever it came from.
  const natural = s.preview(one('oak', 20.5, 20.5)).planting;
  for (const v of [NaN, Infinity, -Infinity, null, '1', {}, undefined]) assert.deepEqual(s.preview(one('oak', 20.5, 20.5, { rot: v as number, scale: v as number })).planting, natural);
});

test('a chosen turn and size are kept through save, load and undo, and stay within bounds', () => {
  const s = field({ seed: 77 });
  const p = planted(s, one('acacia', 10.5, 10.5, { rot: 1.15, scale: PLANT_SIZES.large })); assert.deepEqual([p.rot, p.scale], [1.15, 1.15]);
  assert.deepEqual(loadSim(saveSim(s)).state.props.find(q => q.id === p.id), p);
  assert.ok(s.undo().ok); assert.ok(!s.state.props.some(q => q.id === p.id));
  const pose = (rot?: number, scale?: number) => { const q = s.preview(one('acacia', 10.5, 10.5, { rot, scale })).planting![0]; return [q.rot, q.scale]; };
  assert.deepEqual(pose(-Math.PI / 2, 9), [4.71, 1.15]); assert.deepEqual(pose(1 + 20 * Math.PI, -3), [1, 0.85]); assert.deepEqual(pose(0, 0), [0, 0.85]);
  for (const r of [1e300, -1e300, -1e-9, 2 * Math.PI]) { const [v] = pose(r, 1); assert.ok(v >= 0 && v <= 6.28); }
  // Each has its own, and one can be fixed while the other is left to nature.
  const both = s.preview({ type: 'prop', items: [{ def: 'agave', x: 20.25, y: 20.25, rot: 2 }, { def: 'agave', x: 22.25, y: 20.25, scale: 1 }] }).planting!, wild = s.preview({ type: 'prop', items: [{ def: 'agave', x: 20.25, y: 20.25 }, { def: 'agave', x: 22.25, y: 20.25 }] }).planting!;
  assert.deepEqual([both[0].rot, both[0].scale, both[1].rot, both[1].scale], [2, wild[0].scale, wild[1].rot, 1]);
});

test('size is only for show: price, room, cover, shade and what animals think do not change', () => {
  const build = (scale: number) => {
    const s = field({ seed: 12 }), e = yard(s, 10, 10, 9, 8, 'moat', 'savanna'); herd(s, 'zebra', 13, 13, 3);
    const cmd: Command = { type: 'prop', items: box(s, 10, 10, 9, 1).map((_, i) => ({ def: i % 2 ? 'baobab' as const : 'acacia' as const, x: 10.5 + i, y: 10.5, scale })) }, cost = must(s, cmd).cost;
    assert.ok(!s.preview(one('oak', 12.5, 10.5, { scale: 0.85 })).ok, 'a small tree still takes its whole tile');
    return { cost, cover: [...s.d.cover], tall: [...s.d.tall], fit: s.d.animalsIn(e.id).map(a => suitability(s, a)) };
  };
  assert.deepEqual(build(PLANT_SIZES.small), build(PLANT_SIZES.large));
  // A branch is where the drawing has it, and every size leaves it high enough for a bird to land on.
  for (const h of Object.values(BOUGHS)) assert.ok(h! * PLANT_SIZES.small - 0.012 > 0.25);
});

test('a pose is for single plants and rocks. Hedges, scatter and mixes are left alone', () => {
  const o = (v: Partial<ToolOpts>) => v as ToolOpts, oak: Tool = { kind: 'prop', id: 'oak' };
  assert.ok(poseable(oak, o({ scatter: false }))); assert.ok(!poseable(oak, o({ scatter: true, mix: true }))); assert.ok(!poseable({ kind: 'prop', id: 'clipped_hedge' }, o({}))); assert.ok(!poseable({ kind: 'building', id: 'bench' }, o({}))); assert.ok(!poseable(null, o({})));
});
