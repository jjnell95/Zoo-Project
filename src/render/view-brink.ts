// Animals may stand hard against any barrier, and a moat's ditch is dug on their side of it. So that nobody treads on
// air, animals beside a ditch are drawn a step back from it. The sim is not touched: the animal renderer is handed a
// stand-in that differs from the real one only in those few positions. A bird on its eggs in a tree platform goes up to them the same way.
import type { Animal, Sim } from '../core/types.ts';
import { BOUGHS } from '../core/canopy.ts';
import { clamp, groundY, edgeInfo, lerp, tileEdges } from '../core/grid.ts';
import { BARRIER_IDS } from '../content/ids.ts';
import { moatSides, reliefY, nearWater, ditches, type Relief } from './view-relief.ts';

const MOAT = BARRIER_IDS.indexOf('moat') + 1,
  BACK = 0.55;
interface Step {
  a: Animal;
  x: number;
  y: number;
  up: number;
  high: boolean;
  seen: number;
}

// The simulation uses the height of the land. A shoreline or ditch
// lowers the rendered tree. Tie the bird to that same surface without
// moving the tree or modifying the saved animal position.
function branchDrop(r: Relief, s: Sim, x: number, y: number): number {
  const tx = Math.floor(x),
    ty = Math.floor(y);
  const p = s.d.propsAt.get(ty * r.world.w + tx)?.find((q) => BOUGHS[q.def]);
  if (!p) return 0;
  return reliefY(r, p.x, p.y, ditches(r, tx, ty), nearWater(r, tx, ty)) - groundY(r.world, p.x, p.y);
}

function canopyDrop(r: Relief, s: Sim, a: Animal, alpha: number): number {
  if (a.act === 'perch') return branchDrop(r, s, a.x, a.y);
  const q = a.flight;
  if (!q) return 0;
  const t = clamp((s.state.tick - 1 + alpha - q.start) / Math.max(1, a.actUntil - q.start), 0, 1);
  return lerp(q.z > 0 ? branchDrop(r, s, q.x, q.y) : 0, q.tree ? branchDrop(r, s, a.tx, a.ty) : 0, t * t * (3 - 2 * t));
}
/** How far to move a point inside its own tile so that it clears every ditch along the tile's sides. */
export function stepBack(r: Relief, x: number, y: number): [number, number] {
  const w = r.world,
    tx = Math.floor(x),
    ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= w.w || ty >= w.h) return [0, 0];
  const dug = tileEdges(w, tx, ty).map(
    (e, k) => w.barrier[e] === MOAT && moatSides(r, e)[edgeInfo(w, e).horizontal ? (k === 0 ? 1 : 0) : k === 3 ? 1 : 0],
  );
  // Between two ditches there is only the middle. Otherwise the whole tile is squeezed into its dry part.
  const fit = (f: number, lo: boolean, hi: boolean) => (lo && hi ? 0.5 : lo ? BACK + f * (1 - BACK) : hi ? f * (1 - BACK) : f),
    u = x - tx,
    v = y - ty;
  return [fit(u, dug[3], dug[1]) - u, fit(v, dug[0], dug[2]) - v];
}
export class Brink {
  private readonly steps = new Map<number, Step>();
  private stamp = 0;
  /** Somebody is up on a platform, or on the way down from one. */
  private high = false;
  private readonly animals: Animal[] = [];
  private stand: Sim | null = null;
  constructor(
    private real: Sim,
    private relief: () => Relief,
    private roost: (a: Animal) => { x: number; y: number; up: number } | null = () => null,
  ) {}
  /** The sim to draw animals from this frame. */
  update(alpha: number, dt: number): Sim {
    const st = this.real.state,
      r = this.relief(),
      moats = r.world.barrier.includes(MOAT);
    if (!moats && !r.flow?.fences?.moved.length && !st.animals.some((a) => a.act === 'fly' || a.act === 'perch' || this.roost(a)) && !this.high) {
      this.steps.clear();
      return this.real;
    }
    this.stamp++;
    this.animals.length = 0;
    this.high = false;
    const k = 1 - Math.exp(-dt * 6);
    let any = false;
    for (const a of st.animals) {
      const flying = a.act === 'fly' || a.act === 'perch';
      const roost = flying ? null : this.roost(a);
      const up = flying ? canopyDrop(r, this.real, a, alpha) : (roost?.up ?? 0);
      const onGround = !flying && !a.aloft && a.exhibit;
      const x = lerp(a.px, a.x, alpha), y = lerp(a.py, a.y, alpha);
      const [bx, by] = onGround && moats ? stepBack(r, x, y) : [0, 0];
      // Carry the landing spot with its bank, keeping swimmers on the wet side of the glass too.
      const lines = onGround && r.flow?.fences;
      const [px, py] = lines ? lines.at(x + bx, y + by) : [x + bx, y + by];
      const gx = (roost?.x ?? px) - x, gy = (roost?.y ?? py) - y;
      let s = this.steps.get(a.id);
      if (!s && !gx && !gy && !up) {
        this.animals.push(a);
        continue;
      }
      if (!s) this.steps.set(a.id, (s = { a: Object.create(a) as Animal, x: roost ? 0 : gx, y: roost ? 0 : gy, up: roost ? 0 : up, high: !!roost, seen: 0 }));
      else if (Object.getPrototypeOf(s.a) !== a) s.a = Object.create(a) as Animal;
      const snap = flying || (lines && lines.near[Math.floor(y) * r.world.w + Math.floor(x)]);
      s.x += (gx - s.x) * (snap ? 1 : k);
      s.y += (gy - s.y) * (snap ? 1 : k);
      s.seen = this.stamp;
      if (roost) s.high = true;
      else if (flying || s.up < 0.02) s.high = false;
      if (s.high) this.high = true;
      s.up = s.high ? s.up + (up - s.up) * k : up;
      s.a.z = a.z + s.up;
      s.a.pz = a.pz + s.up;
      if (!up && !s.high && !gx && !gy && Math.abs(s.x) + Math.abs(s.y) < 0.004) {
        this.steps.delete(a.id);
        this.animals.push(a);
        continue;
      }
      s.a.x = a.x + s.x;
      s.a.px = a.px + s.x;
      s.a.y = a.y + s.y;
      s.a.py = a.py + s.y;
      this.animals.push(s.a);
      any = true;
    }
    for (const [id, s] of this.steps) if (s.seen !== this.stamp) this.steps.delete(id);
    if (!any) return this.real;
    if (!this.stand || Object.getPrototypeOf(this.stand.state) !== st) {
      const state = Object.create(st) as Sim['state'];
      Object.defineProperty(state, 'animals', { value: this.animals });
      this.stand = Object.create(this.real) as Sim;
      Object.defineProperty(this.stand, 'state', { value: state });
    }
    return this.stand;
  }
  height(a: Animal, alpha: number): number {
    return lerp(a.pz, a.z, alpha) + (this.steps.get(a.id)?.up ?? 0);
  }
  /** Where an animal is drawn. */
  at(a: Animal, alpha: number): [number, number] {
    const s = this.steps.get(a.id);
    return [lerp(a.px, a.x, alpha) + (s ? s.x : 0), lerp(a.py, a.y, alpha) + (s ? s.y : 0)];
  }
}
