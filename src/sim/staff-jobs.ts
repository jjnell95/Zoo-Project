// The work list: what needs doing, how badly, and who may do it.
import type { Animal, Exhibit, GuestGroup, Sim, Staff } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { dist, edgeMid, edgeTiles, footprint, tx, ty } from '../core/grid.ts';
import { barrierDef, viewSpotInfo } from './paths.ts';
import { gateTiles } from './staff-nav.ts';
import { forecast } from './suitability.ts';

export type Task = Staff['task']['type'];
/** x,y is where the trouble is, for judging distance. */
export interface Job { type: Task; id: number; tile: number; score: number; x: number; y: number }

const PER_TILE = 1.4;               // urgency given up for each tile of walking
export const MEND_BELOW = 72;       // barrier condition, 0..100
const ASK_AGAIN = 60;               // ticks before looking again for an exhibit to suit a homeless animal
const CHECK_UP = 200;               // ticks before a vet looks again at an animal that is frail rather than ill
const SWEEP_ABOVE = 34, EMPTY_ABOVE = 50, CLEAN_ABOVE = 26, WATER_BELOW = 80;

/** Everything about the zoo's animals that staff care about, gathered once a tick at most. */
interface Rounds { tick: number; herd: Map<number, { n: number; hunger: number }>; loose: Animal[]; ill: Animal[]; litter: number[] | null; worn: number[] | null }
const cache = new WeakMap<Sim, Rounds>();
export function rounds(s: Sim): Rounds {
  let r = cache.get(s);
  if (r && r.tick === s.state.tick) return r;
  r = { tick: s.state.tick, herd: new Map(), loose: [], ill: [], litter: null, worn: null };
  for (const a of s.state.animals) {
    if (!a.exhibit) { r.loose.push(a); continue; }
    if (a.sick || (a.health < 45 && s.state.tick - (a.treated ?? -CHECK_UP) >= CHECK_UP)) r.ill.push(a);
    const h = r.herd.get(a.exhibit);
    if (h) { h.n++; h.hunger += a.hunger; } else r.herd.set(a.exhibit, { n: 1, hunger: a.hunger });
  }
  cache.set(s, r);
  return r;
}

/** Meals a keeper likes to leave on hand: enough for everybody and some for tomorrow. */
export const larder = (n: number) => 1 + n * 2.4;

/** Working from the gate or inside it. Tanks are served from the rim. */
export function workTile(s: Sim, e: Exhibit, inner: number): number {
  const g = gateTiles(s, e);
  return e.tank ? g.out : inner >= 0 ? inner : g.in;
}
const mid = (s: Sim, tile: number) => ({ x: tx(s.state.world, tile) + 0.5, y: ty(s.state.world, tile) + 0.5 });

/** Jobs open to this person, most pressing first. Work somebody else has taken is left out. */
export function jobsFor(s: Sim, p: Staff): Job[] {
  const st = s.state, w = st.world, r = rounds(s), out: Job[] = [], taken = new Set<string>(), sweeping: number[] = [];
  for (const o of st.staff) if (o !== p && o.task.type !== 'none' && o.task.type !== 'patrol') { taken.add(`${o.task.type}:${o.task.id}`); if (o.task.type === 'sweep') sweeping.push(o.task.tile); }
  const assigned = p.assigned.map(id => s.d.byId.exhibit(id)).filter((e): e is Exhibit => !!e), roams = assigned.length === 0;
  const mine = (id: number) => roams || p.assigned.includes(id);
  const add = (type: Task, id: number, tile: number, urgency: number, at: { x: number; y: number }) => {
    if (tile < 0 || taken.has(`${type}:${id}`)) return;
    out.push({ type, id, tile, score: urgency - PER_TILE * dist(p.x, p.y, at.x, at.y), x: at.x, y: at.y });
  };
  const near = (x: number, y: number) => roams || assigned.some(e => e.tiles.some(t => Math.abs(tx(w, t) - x) < 7 && Math.abs(ty(w, t) - y) < 7));

  if (p.role === 'keeper' || p.role === 'aquarist') {
    for (const e of st.exhibits) {
      if (e.tank !== (p.role === 'aquarist') || !mine(e.id)) continue;
      const h = r.herd.get(e.id), door = gateTiles(s, e), at = mid(s, door.out >= 0 ? door.out : e.tiles[0]), from = door.out >= 0 ? door.out : e.tiles[0];
      if (h && e.food < h.n * 1.15) add('feed', e.id, workTile(s, e, e.foodAt) >= 0 ? workTile(s, e, e.foodAt) : from, 52 + 60 * (1 - e.food / (h.n * 1.15)) + Math.max(0, 60 - h.hunger / h.n) * 1.2, at);
      if (e.dirt > CLEAN_ABOVE) add('clean', e.id, workTile(s, e, door.in) >= 0 ? workTile(s, e, door.in) : from, e.dirt * (h ? 0.85 : 0.35), at);
      if (e.tank && e.waterQuality < WATER_BELOW) add('filter', e.id, from, (100 - e.waterQuality) * (h ? 1.1 : 0.4), at);
    }
  }
  if (p.role === 'keeper' || p.role === 'vet') for (const a of r.loose) {
    const danger = SPECIES[a.species].danger;
    if (p.role === 'keeper' && danger > 0) continue;
    // An animal with nowhere to go still has to be put to sleep if it bites. After that it can wait.
    if (!homeFor(s, a) && (danger < 1 || a.sedated > st.tick)) continue;
    add('capture', a.id, tileUnder(s, a), 120 + 35 * danger - (p.role === 'vet' ? 0 : 25), a);
  }
  if (p.role === 'vet') for (const a of r.ill) if (mine(a.exhibit) && (a.sick || a.treated !== st.tick)) add('heal', a.id, tileUnder(s, a), 70 + (100 - a.health) * 0.4 + (a.sick ? 10 : 0), a);
  if (p.role === 'groundskeeper') {
    for (const b of st.buildings) if (BUILDINGS[b.def].role === 'bin' && b.litterLoad > EMPTY_ABOVE && near(b.x, b.y)) add('empty', b.id, b.y * w.w + b.x, b.litterLoad * 0.75, { x: b.x + 0.5, y: b.y + 0.5 });
    if (!r.litter) { r.litter = []; for (let i = 0; i < w.litter.length; i++) if (w.litter[i] > SWEEP_ABOVE) r.litter.push(i); }
    for (const i of r.litter) {
      if (w.litter[i] <= SWEEP_ABOVE) continue;                // swept since the list was made
      const at = mid(s, i);
      if (sweeping.some(o => Math.abs(tx(w, o) - tx(w, i)) + Math.abs(ty(w, o) - ty(w, i)) < 3) || !near(at.x, at.y)) continue;
      add('sweep', i, i, 26 + w.litter[i] * 0.22, at);
    }
    if (!r.worn) { r.worn = []; for (let e = 0; e < w.barrier.length; e++) if (w.barrier[e] && w.barrierCond[e] < MEND_BELOW) r.worn.push(e); }
    for (const e of r.worn) {
      if (w.barrierCond[e] >= MEND_BELOW) continue;
      const m = edgeMid(w, e), [a, b] = edgeTiles(w, e), ea = a < 0 ? 0 : s.d.exhibitAt[a], eb = b < 0 ? 0 : s.d.exhibitAt[b];
      if (!roams && !(p.assigned.includes(ea) || p.assigned.includes(eb))) continue;
      // Stand on the visitors' side where there is one.
      add('repair', e, a >= 0 && !ea ? a : b >= 0 && !eb ? b : Math.max(a, b), (100 - w.barrierCond[e]) * 0.8 + (r.herd.has(ea) || r.herd.has(eb) ? 14 : 0), m);
    }
  }
  if (p.role === 'educator') {
    const crowd = new Map<number, GuestGroup[]>();
    for (const g of st.guests) if (g.state === 'view') { const l = crowd.get(g.goal.id); if (l) l.push(g); else crowd.set(g.goal.id, [g]); }
    for (const e of st.exhibits) {
      const there = crowd.get(e.id), n = there?.length ?? 0;
      if (!there || n < 2 || !mine(e.id) || !r.herd.has(e.id) || taken.has(`talk:${e.id}`)) continue;
      let spot = -1, top = 0;
      for (const v of viewSpotInfo(s, e.id)) {
        let here = 0.1 * v.quality;
        for (const g of there) if (dist(g.x, g.y, v.x, v.y) < 3) here++;
        if (here > top) { top = here; spot = v.tile; }
      }
      // Go where the crowd is, but not straight back to the last one.
      if (spot >= 0) add('talk', e.id, spot, 24 + 9 * n - (p.duty?.last === e.id ? 45 : 0), mid(s, spot));
    }
  }
  return out.sort((a, b) => b.score - a.score || a.id - b.id);
}
const tileUnder = (s: Sim, a: Animal) => { const w = s.state.world; return Math.min(w.h - 1, Math.max(0, Math.floor(a.y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(a.x))); };

/** The exhibit an animal belongs in: the one it came from, else one that holds its kind, else the best empty or friendly one. */
export function homeFor(s: Sim, a: Animal): Exhibit | null {
  const def = SPECIES[a.species], fits = (e: Exhibit) => e.tank === (def.water === 'aquatic');
  const safe = (e: Exhibit) => s.state.animals.every(o => o.exhibit !== e.id || o.species === a.species || !(def.prey.includes(o.species) || SPECIES[o.species].prey.includes(a.species)));
  const old = a.home ? s.d.byId.exhibit(a.home) : undefined;
  if (old && fits(old) && safe(old)) return old;
  const kin = s.state.exhibits.find(e => fits(e) && safe(e) && s.state.animals.some(o => o.exhibit === e.id && o.species === a.species));
  if (kin) return kin;
  // Judging every exhibit takes a while, so a fruitless search is not repeated at once.
  if (a.homeless !== undefined && s.state.tick - a.homeless < ASK_AGAIN) return null;
  let best: Exhibit | null = null, top = 34;
  for (const e of s.state.exhibits) {
    if (!fits(e) || !safe(e)) continue;
    const v = forecast(s, e.id, a.species, 1).score;
    if (v > top) { top = v; best = e; }
  }
  a.homeless = best ? undefined : s.state.tick;
  return best;
}

/** Is there a working building of this kind, near a point if it has a radius? */
export function served(s: Sim, def: 'keeper_station' | 'vet_hospital', x: number, y: number): boolean {
  const d = BUILDINGS[def];
  for (const b of s.state.buildings) {
    if (b.def !== def || !b.open) continue;
    const [fw, fd] = footprint(d, b.rot);
    if (!d.radius || dist(b.x + fw / 2, b.y + fd / 2, x, y) <= d.radius) return true;
  }
  return false;
}
export const mendCost = (value: number, cond: number) => (barrierDef(value)?.cost ?? 0) * (1 - cond / 100) * 0.5;
