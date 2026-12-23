import { SANDBOX } from '../src/content/index.ts';
import { createSim, type SimOptions } from '../src/sim/sim.ts';
import type { BarrierId, PropId, Sim, SpeciesId, TerrainId } from '../src/core/types.ts';
import { box, ok, rect } from './core-util.ts';

/** A small working zoo on an avenue: three yards, food, drink, a restroom, two staff and a line of research. */
export function smallZoo(o: Partial<SimOptions> = {}): Sim {
  const s = createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Smoke', money: 25000, ...o }), { x, y } = s.state.entrance, w = s.state.world;
  s.apply({ type: 'bulldoze', tiles: box(s, x - 12, y - 20, 26, 20), what: 'props' }); ok(s, { type: 'path', tiles: [...box(s, x, y - 8, 2, 8), ...box(s, x, y - 20, 1, 12)], path: 'gravel' });
  const yard = (px: number, py: number, bw: number, bh: number, t: TerrainId, plants: PropId[], b: BarrierId, species: SpeciesId, m: number, f: number) => {
    ok(s, { type: 'terrain', tiles: box(s, px, py, bw, bh), terrain: t }); ok(s, { type: 'barrier', edges: rect(s, px, py, bw, bh), barrier: b });
    ok(s, { type: 'prop', items: box(s, px, py, bw, bh).filter((_, i) => i % 4 === 1).map((q, i) => ({ def: plants[i % plants.length], x: q % w.w + 0.3, y: Math.floor(q / w.w) + 0.3 })) });
    ok(s, { type: 'building', def: 'lean_to', x: px + 1, y: py + 1, rot: 0 });
    for (let i = 0; i < m + f; i++) ok(s, { type: 'buyAnimal', species, sex: i < m ? 'm' : 'f', x: px + 2.5 + i, y: py + bh / 2 });
  };
  yard(x - 10, y - 18, 9, 7, 'savanna', ['elephant_grass', 'acacia', 'thorn_scrub'], 'split_rail', 'zebra', 1, 3);
  yard(x + 2, y - 18, 8, 6, 'savanna', ['elephant_grass', 'thorn_scrub'], 'split_rail', 'ostrich', 1, 2);
  yard(x - 9, y - 9, 8, 6, 'redearth', ['spinifex', 'eucalyptus'], 'chain_link', 'kangaroo', 1, 3);
  ok(s, { type: 'building', def: 'snack_kiosk', x: x + 1, y: y - 10, rot: 1 }); ok(s, { type: 'building', def: 'soda_fountain', x: x + 2, y: y - 7, rot: 1 }); ok(s, { type: 'building', def: 'restroom', x: x + 2, y: y - 5, rot: 1 });
  for (const k of [4, 9, 14]) { ok(s, { type: 'building', def: 'bench', x, y: y - k, rot: 0 }); ok(s, { type: 'building', def: 'bin', x, y: y - k - 1, rot: 0 }); }
  ok(s, { type: 'hire', role: 'keeper', x: x + 0.5, y: y - 3 }); ok(s, { type: 'hire', role: 'groundskeeper', x: x + 0.5, y: y - 3 });
  s.apply({ type: 'setResearchBudget', level: 1 }); s.apply({ type: 'research', node: 'souvenirs' });   // refused when everything is known already
  return s;
}
