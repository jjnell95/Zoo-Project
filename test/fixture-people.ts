// A small, sensible zoo built with ordinary commands, for the tests about people.
import { createSim, type SimOptions } from '../src/sim/sim.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { SANDBOX } from '../src/content/index.ts';
import { hEdge, idx, vEdge } from '../src/core/grid.ts';
import type { BarrierId, Building, BuildingId, Command, Exhibit, Rot, Sim, SpeciesId, StaffRole, TerrainId } from '../src/core/types.ts';

export const must = (s: Sim, c: Command) => { const o = s.apply(c); if (!o.ok && !/ already\.$/.test(o.reason ?? '')) throw new Error(`${JSON.stringify(c).slice(0, 160)}: ${o.reason}`); return o; };
export const box = (s: Sim, x: number, y: number, w: number, h: number) => { const out: number[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) out.push(idx(s.state.world, i, j)); return out; };
export const rim = (s: Sim, x: number, y: number, w: number, h: number) => {
  const m = s.state.world, out: number[] = [];
  for (let i = x; i < x + w; i++) out.push(hEdge(m, i, y), hEdge(m, i, y + h));
  for (let j = y; j < y + h; j++) out.push(vEdge(m, x, j), vEdge(m, x + w, j));
  return out;
};
/** Bare flat land: no trees, no hills, nothing but the front gate. */
export function field(o: Partial<SimOptions> = {}): Sim {
  const s = createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Test', money: 1e6, allResearch: true, size: [56, 56], ...o }), w = s.state.world;
  must(s, { type: 'bulldoze', tiles: w.owned.reduce<number[]>((a, v, i) => (v ? (a.push(i), a) : a), []), what: 'props' });
  return s;
}
export const pave = (s: Sim, x: number, y: number, w: number, h: number) => must(s, { type: 'path', tiles: box(s, x, y, w, h), path: 'asphalt' });
export function build(s: Sim, def: BuildingId, x: number, y: number, rot: Rot = 0): Building {
  const o = must(s, { type: 'building', def, x, y, rot });
  return s.d.byId.building(o.created![0])!;
}
export function yard(s: Sim, x: number, y: number, w: number, h: number, b: BarrierId = 'moat', t?: TerrainId): Exhibit {
  if (t) must(s, { type: 'terrain', tiles: box(s, x, y, w, h), terrain: t });
  must(s, { type: 'barrier', edges: rim(s, x, y, w, h), barrier: b });
  return s.d.byId.exhibit(s.d.exhibitAt[idx(s.state.world, x + 1, y + 1)])!;
}
export const herd = (s: Sim, species: SpeciesId, x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => spawnAnimal(s, species, i ? 'f' : 'm', x + (i % 3) * 0.8, y + Math.floor(i / 3) * 0.8));
export const hire = (s: Sim, role: StaffRole, x = s.state.entrance.x, y = s.state.entrance.y) => s.d.byId.staff(must(s, { type: 'hire', role, x, y }).created![0])!;

/** An avenue north from the gate with six yards off it. `services` adds food, drink, benches and the rest. `level` hires staff. */
export function smallZoo(o: { services?: boolean; staff?: boolean; animals?: boolean; opts?: Partial<SimOptions> } = {}): Sim {
  const { services = true, staff = true, animals = true } = o, s = field(o.opts), { x, y } = s.state.entrance;
  pave(s, x - 1, y - 34, 3, 35);
  pave(s, x - 14, y - 12, 29, 2); pave(s, x - 14, y - 24, 29, 2);
  const lots: [number, number, SpeciesId, number, TerrainId][] = [
    [x - 13, y - 10, 'zebra', 4, 'savanna'], [x + 4, y - 10, 'capybara', 4, 'lawn'], [x - 13, y - 21, 'bison', 3, 'prairie'],
    [x + 4, y - 21, 'gray_wolf', 4, 'taiga'], [x - 13, y - 33, 'giraffe', 3, 'savanna'], [x + 4, y - 33, 'lion', 3, 'savanna']];
  for (const [ex, ey, sp, n, t] of lots) { yard(s, ex, ey, 10, 8, 'moat', t); if (animals) herd(s, sp, ex + 4, ey + 3, n); }
  if (services) {
    build(s, 'snack_kiosk', x + 2, y - 5, 1); build(s, 'soda_fountain', x + 2, y - 14, 1); build(s, 'cafeteria', x + 2, y - 27, 1);
    build(s, 'restroom', x - 2, y - 6, 3); build(s, 'restroom', x - 2, y - 16, 3); build(s, 'first_aid', x - 2, y - 9, 3);
    build(s, 'gift_shop', x + 2, y - 8, 1); build(s, 'balloon_cart', x - 2, y - 3, 3); build(s, 'ice_cream_cart', x - 2, y - 20, 3);
    for (const [bx, by] of [[x - 6, y - 12], [x + 7, y - 12], [x - 6, y - 24], [x + 7, y - 24], [x - 1, y - 17], [x + 1, y - 29], [x - 1, y - 2], [x + 11, y - 12], [x - 11, y - 24]]) build(s, 'bench', bx, by);
    for (const [bx, by] of [[x + 1, y - 6], [x + 1, y - 15], [x - 1, y - 21], [x - 4, y - 12], [x + 5, y - 12], [x + 5, y - 24], [x + 1, y - 26], [x + 1, y - 9], [x - 10, y - 12], [x - 5, y - 24]]) build(s, 'bin', bx, by);
    build(s, 'drinking_fountain', x + 1, y - 11);
  }
  if (staff) { for (let i = 0; i < 3; i++) hire(s, 'keeper'); hire(s, 'vet'); hire(s, 'groundskeeper'); hire(s, 'groundskeeper'); hire(s, 'educator'); }
  return s;
}
