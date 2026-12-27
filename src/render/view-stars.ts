// A show is played in the performers' own tank, and that is where the simulation has them. The guests sit at the stadium, so the first few of the
// cast are drawn in its pool instead, going the same round and leaping at the same moment. Everybody else leaps along in the tank.
import type { Sim } from '../core/types.ts';
import { duration, arena } from '../sim/shows.ts';
import type { Turn } from './animals.ts';
import { POOL } from './models-shows.ts';
import { buildingSpot, facing } from './view-objects.ts';

/** The pool holds no more. */
const STARRING = 3;
const RING = { x: POOL.x, z: POOL.z, rx: POOL.rx * 0.585, rz: POOL.rz * 0.521 };
/** Fill `out` with who is on just now, by animal. */
export function billing(sim: Sim, out: Map<number, Turn>): void {
  out.clear(); const now = sim.state.tick;
  for (const b of sim.state.buildings) {
    const w = b.show; if (!w?.until || w.bill?.stage === 'tank' || !w.performers.length || now < w.until - duration(w) + 6 || now >= w.until - 1) continue; const ex = sim.d.byId.exhibit(w.tank); if (!ex) continue;
    const at = buildingSpot(sim, b.def, b.x, b.y, b.rot), own = arena(sim, b, ex); for (const id of w.performers.slice(0, STARRING)) out.set(id, { x: at.x, z: at.z, turn: facing(b.rot), water: at.y + POOL.y, cx: own.x, cy: own.y, ring: RING });
  }
}
