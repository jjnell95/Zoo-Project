// Animals may stand hard against any barrier, and a moat's ditch is dug on their side of it. So that nobody treads on
// air, animals beside a ditch are drawn a step back from it. The sim is not touched: the animal renderer is handed a
// stand-in that differs from the real one only in those few positions.
import type { Animal, Sim } from '../core/types.ts';
import { edgeInfo, lerp, tileEdges } from '../core/grid.ts';
import { BARRIER_IDS } from '../content/ids.ts';
import { moatSides, type Relief } from './view-relief.ts';

const MOAT = BARRIER_IDS.indexOf('moat') + 1, BACK = 0.55;
interface Step { a: Animal; x: number; y: number; seen: number }
/** How far to move a point inside its own tile so that it clears every ditch along the tile's sides. */
export function stepBack(r: Relief, x: number, y: number): [number, number] {
  const w = r.world, tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= w.w || ty >= w.h) return [0, 0];
  const dug = tileEdges(w, tx, ty).map((e, k) => w.barrier[e] === MOAT && moatSides(r, e)[edgeInfo(w, e).horizontal ? (k === 0 ? 1 : 0) : (k === 3 ? 1 : 0)]);
  // Between two ditches there is only the middle. Otherwise the whole tile is squeezed into its dry part.
  const fit = (f: number, lo: boolean, hi: boolean) => (lo && hi ? 0.5 : lo ? BACK + f * (1 - BACK) : hi ? f * (1 - BACK) : f), u = x - tx, v = y - ty;
  return [fit(u, dug[3], dug[1]) - u, fit(v, dug[0], dug[2]) - v];
}
export class Brink {
  private readonly steps = new Map<number, Step>(); private stamp = 0; private readonly animals: Animal[] = []; private stand: Sim | null = null;
  constructor(private real: Sim, private relief: () => Relief) {}
  /** The sim to draw animals from this frame. */
  update(alpha: number, dt: number): Sim {
    const st = this.real.state, r = this.relief(); if (!r.world.barrier.includes(MOAT)) { this.steps.clear(); return this.real; }
    this.stamp++; this.animals.length = 0; const k = 1 - Math.exp(-dt * 6); let any = false;
    for (const a of st.animals) {
      const [gx, gy] = a.exhibit ? stepBack(r, lerp(a.px, a.x, alpha), lerp(a.py, a.y, alpha)) : [0, 0]; let s = this.steps.get(a.id);
      if (!s && !gx && !gy) { this.animals.push(a); continue; }
      if (!s) this.steps.set(a.id, s = { a: Object.create(a) as Animal, x: gx, y: gy, seen: 0 }); else if (Object.getPrototypeOf(s.a) !== a) s.a = Object.create(a) as Animal;
      s.x += (gx - s.x) * k; s.y += (gy - s.y) * k; s.seen = this.stamp;
      if (!gx && !gy && Math.abs(s.x) + Math.abs(s.y) < 0.004) { this.steps.delete(a.id); this.animals.push(a); continue; }
      s.a.x = a.x + s.x; s.a.px = a.px + s.x; s.a.y = a.y + s.y; s.a.py = a.py + s.y; this.animals.push(s.a); any = true;
    }
    for (const [id, s] of this.steps) if (s.seen !== this.stamp) this.steps.delete(id);
    if (!any) return this.real;
    if (!this.stand || Object.getPrototypeOf(this.stand.state) !== st) { const state = Object.create(st) as Sim['state']; Object.defineProperty(state, 'animals', { value: this.animals }); this.stand = Object.create(this.real) as Sim; Object.defineProperty(this.stand, 'state', { value: state }); }
    return this.stand;
  }
  /** Where an animal is drawn. */
  at(a: Animal, alpha: number): [number, number] { const s = this.steps.get(a.id); return [lerp(a.px, a.x, alpha) + (s ? s.x : 0), lerp(a.py, a.y, alpha) + (s ? s.y : 0)]; }
}
