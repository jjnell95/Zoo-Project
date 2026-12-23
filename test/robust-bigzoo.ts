// The busiest zoo the game is meant to carry: 64 by 64 tiles, sixteen exhibits, a hundred animals, 25 staff, and room for the grounds to fill.
import { spawnAnimal } from '../src/sim/animals.ts';
import type { Sim, SpeciesId, TerrainId } from '../src/core/types.ts';
import { build, field, herd, hire, pave, yard } from './fixture-people.ts';

const LOTS: [SpeciesId, TerrainId | 'tank'][] = [
  ['zebra', 'savanna'], ['bison', 'prairie'], ['ostrich', 'savanna'], ['warthog', 'savanna'], ['kangaroo', 'redearth'], ['gray_wolf', 'taiga'], ['capybara', 'lawn'], ['pronghorn', 'prairie'],
  ['camel', 'sand'], ['moose', 'taiga'], ['lion', 'savanna'], ['giraffe', 'savanna'], ['peafowl', 'lawn'], ['lemur', 'jungle'], ['sea_lion', 'tank'], ['dolphin', 'tank']];
const PLANTS = ['oak', 'boulder', 'thorn_scrub', 'elephant_grass'] as const;
export function bigZoo(): Sim {
  const s = field({ size: [64, 64], money: 1e6 }), { x, y } = s.state.entrance, rows = [52, 40, 28, 16];
  pave(s, x, 16, 2, y - 15);
  for (const r of rows) pave(s, 4, r, 56, 2);
  for (const [i, [species, ground]] of LOTS.entries()) {
    const ex = [5, 17, 36, 48][i % 4], ey = rows[i >> 2] - 8;
    yard(s, ex, ey, 10, 8, ground === 'tank' ? 'tank_glass' : 'moat', ground === 'tank' ? undefined : ground);
    herd(s, species, ex + 4, ey + 3, 6 + (i % 3 === 0 ? 1 : 0));
    if (ground === 'tank') continue;
    build(s, 'lean_to', ex + 1, ey + 1);
    s.apply({ type: 'prop', items: Array.from({ length: 24 }, (_, k) => ({ def: PLANTS[k % 4], x: ex + ((k * 7) % 10) + 0.3, y: ey + ((k * 5) % 8) + 0.6 })) });
  }
  while (s.state.animals.length < 100) spawnAnimal(s, 'peafowl', 'f', 9, 12);
  for (const [k, r] of rows.entries()) {
    build(s, 'snack_kiosk', 27, r - 1); build(s, 'soda_fountain', 28, r - 1); build(s, 'restroom', 29, r - 1); build(s, 'ice_cream_cart', 31, r - 1); build(s, 'gift_shop', 34, r - 2);
    build(s, k % 2 ? 'carousel' : 'cafeteria', 28, r + 2, 2); build(s, 'balloon_cart', 27, r + 2, 2);
    for (let i = 0; i < 8; i++) { build(s, 'bench', 6 + i * 7, r); build(s, 'bin', 8 + i * 7, r + 1); }
  }
  build(s, 'filtration_plant', 46, 5); build(s, 'keeper_station', 46, 32);
  for (const [role, n] of [['keeper', 9], ['aquarist', 2], ['vet', 2], ['groundskeeper', 8], ['educator', 4]] as const) for (let i = 0; i < n; i++) hire(s, role);
  return s;
}
