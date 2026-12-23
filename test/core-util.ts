import { createSim, saveSim, type SimOptions } from '../src/sim/sim.ts';
import { SANDBOX } from '../src/content/index.ts';
import { hEdge, vEdge, idx } from '../src/core/grid.ts';
import type { Animal, Command, Sim, SpeciesId } from '../src/core/types.ts';

export const land = (o: Partial<SimOptions> = {}): Sim => createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Test', money: 1e6, allResearch: true, ...o });
export const rect = (s: Sim, x: number, y: number, w: number, h: number) => {
  const m = s.state.world, out: number[] = [];
  for (let i = x; i < x + w; i++) out.push(hEdge(m, i, y), hEdge(m, i, y + h));
  for (let j = y; j < y + h; j++) out.push(vEdge(m, x, j), vEdge(m, x + w, j));
  return out;
};
export const box = (s: Sim, x: number, y: number, w: number, h: number) => { const out: number[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) out.push(idx(s.state.world, i, j)); return out; };
export const ok = (s: Sim, c: Command) => { const o = s.apply(c); if (!o.ok) throw new Error(`${c.type}: ${o.reason}`); return o; };
export const fence = (s: Sim, x: number, y: number, w: number, h: number, b: 'split_rail' | 'tank_glass' | 'chain_link' | 'moat' = 'split_rail') => ok(s, { type: 'barrier', edges: rect(s, x, y, w, h), barrier: b });
/** Whole state as one string. Two equal strings are two equal games. */
export const hash = (s: Sim) => saveSim(s);
/** An animal without going through the animal module, for tests that only need a body in a yard. */
export const body = (s: Sim, species: SpeciesId, x: number, y: number, over: Partial<Animal> = {}): Animal => {
  const a: Animal = {
    id: s.id(), species, name: `Body ${s.state.nextId}`, sex: 'f', born: 0, sire: 0, dam: 0, inbreeding: 0, bold: 0.5, habit: 0, exhibit: s.d.exhibitAt[idx(s.state.world, Math.floor(x), Math.floor(y))],
    x, y, z: 0, px: x, py: y, pz: 0, heading: 0, act: 'idle', actUntil: 1e9, tx: x, ty: y, tz: 0, hunger: 90, energy: 90, composure: 80, social: 80, stimulation: 80, health: 100, happiness: 80,
    suitability: 80, exposure: 0, sick: null, pregnant: 0, sireOfYoung: 0, escaped: false, sedated: 0, welfareLog: [], ...over,
  };
  s.state.animals.push(a);
  return a;
};
/** Small repeatable generator for tests, separate from the one in the game. */
export const dice = (seed: number) => { let v = seed >>> 0; const next = () => { v = (Math.imul(v, 1664525) + 1013904223) >>> 0; return v / 4294967296; }; return { next, int: (n: number) => Math.floor(next() * n), of: <T>(a: readonly T[]) => a[Math.floor(next() * a.length)] }; };
