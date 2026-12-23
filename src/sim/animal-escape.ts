// Getting out. Fences are tested by strength, by jumping and by climbing, far more often by animals with a reason to leave.
import type { Sim, Animal, BarrierDef, SpeciesDef, SpeciesId } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, SPECIES } from '../content/index.ts';
import { clamp, edgeBetween } from '../core/grid.ts';
import { chance, pick } from '../core/rng.ts';
import { spoken, withA } from './animal-names.ts';
import { growth, setOut, settle } from './animal-mind.ts';
import { maskFor, region, standable, tileAt } from './animal-nav.ts';
import { sideOf } from './exposure.ts';

export type Means = 'force' | 'jump' | 'climb';
export interface WayOut { edge: number; tile: number; out: number; how: Means; barrier: BarrierDef; dx: number; dy: number }
const CLIMB_LIMIT = 4;                  // metres. Nothing climbs a taller fence than this

/** Every stretch of an exhibit's fence this species could get past today. `size` is 0..1 for the not yet grown. */
export function waysOut(s: Sim, exhibit: number, sp: SpeciesDef, size = 1): WayOut[] {
  const r = region(s, exhibit), w = s.state.world, out: WayOut[] = [];
  if (!r || s.d.byId.exhibit(exhibit)?.tank) return out;
  for (const f of r.fence) {
    const x = f.tile % w.w + f.dx, y = ((f.tile / w.w) | 0) + f.dy, to = y * w.w + x;
    if (x < 0 || y < 0 || x >= w.w || y >= w.h || s.d.exhibitAt[to] || !standable(s, to, maskFor(sp, false))) continue;
    const edge = edgeBetween(w, f.tile, to), id = w.barrier[edge];
    if (!id) continue;
    const b = BARRIERS[BARRIER_IDS[id - 1]], cond = w.barrierCond[edge];
    const how: Means | null = sp.jump * size > b.height ? 'jump' : sp.climbs && b.climbable && b.height < CLIMB_LIMIT ? 'climb' : sp.force * size > b.strength * cond / 100 ? 'force' : null;
    if (how) out.push({ edge, tile: f.tile, out: to, how, barrier: b, dx: f.dx, dy: f.dy });
  }
  return out;
}
/** Would this fence hold this species? For the purchase dialog and the exhibit panel. */
export function holds(s: Sim, exhibit: number, species: SpeciesId): { ok: boolean; reason: string } {
  const all = waysOut(s, exhibit, SPECIES[species]);
  if (!all.length) return { ok: true, reason: '' };
  const w = all[0], name = w.barrier.name.toLowerCase(), one = withA(spoken(species)[0]);
  const text = w.how === 'jump' ? `${one} can jump over the ${name}.` : w.how === 'climb' ? `${one} can climb over the ${name}.` : `${one} can push through the ${name}${w.barrier.strength < SPECIES[species].force ? '' : ', now that it is worn out'}.`;
  return { ok: false, reason: text[0].toUpperCase() + text.slice(1) };
}

const WAY: Record<Means, (fence: string, side: string) => string> = {
  force: (f, d) => `broke through the ${f} on the ${d} side`,
  jump: (f, d) => `jumped over the ${f} on the ${d} side`,
  climb: (f, d) => `climbed over the ${f} on the ${d} side`,
};
/** Mark an animal as out, tell the world, and send it running. */
export function setLoose(s: Sim, a: Animal, how: string): void {
  const sp = SPECIES[a.species], st = s.state;
  a.exhibit = 0; a.escaped = true; a.plan = null;
  settle(s, a, 'idle', 4, 14);
  st.counters.escapes++;
  // When a whole herd follows one leader through a gap, one alarm is enough.
  const told = st.animals.some(b => b !== a && b.escaped && b.species === a.species && st.tick - (b.said?.escape ?? -9999) < 300);
  if (!told) {
    (a.said ??= {}).escape = st.tick;
    s.say('bad', `The ${spoken(a.species)[0]} has escaped! ${a.name} ${how}. ${st.staff.some(p => p.role === 'vet' || (p.role === 'keeper' && sp.danger < 1)) ? 'Your staff are on the way.' : sp.danger >= 1 ? 'Hire a veterinarian, quick!' : `Hire a zookeeper to bring ${a.sex === 'm' ? 'him' : 'her'} back.`}`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
  }
  s.emit('escape', { animal: a.id });
}

/** Once a day: does it try the fence? If there is a weak place it runs for it, in full view, and breach() does the rest. */
export function tryFence(s: Sim, a: Animal, sp: SpeciesDef): void {
  const st = s.state, w = st.world, size = growth(s, a);
  if (a.sedated > st.tick || a.sick || s.d.byId.exhibit(a.exhibit)?.tank) return;
  const grim = Math.max(0, 60 - a.happiness) / 60, odds = (0.002 + 0.09 * grim * grim + (a.composure < 35 ? 0.008 : 0)) * (size < 0.8 ? 0.3 : 1);
  if (!chance(st, odds)) return;
  const all = waysOut(s, a.exhibit, sp, size);
  if (!all.length) { lean(s, a, sp, size); return; }
  const tries = [pick(st, all), pick(st, all), pick(st, all)].sort((p, q) => far(s, a, p.tile) - far(s, a, q.tile));
  for (const go of tries) if (setOut(s, a, sp, 'leave', go.tile % w.w + 0.5 + go.dx * 0.25, ((go.tile / w.w) | 0) + 0.5 + go.dy * 0.25, 'run')) return;
}
const far = (s: Sim, a: Animal, t: number) => Math.hypot(t % s.state.world.w + 0.5 - a.x, ((t / s.state.world.w) | 0) + 0.5 - a.y);
/** It has reached the fence. Over, through, or back to the others if somebody mended it in the meantime. */
export function breach(s: Sim, a: Animal, sp: SpeciesDef): void {
  const w = s.state.world, here = tileAt(s, a.x, a.y), all = waysOut(s, a.exhibit, sp, growth(s, a)), go = all.filter(x => x.tile === here).sort((p, q) => away(a, p, w.w) - away(a, q, w.w))[0];
  a.plan = null;
  if (!go) return;
  // Strength is a contest: a fence that is only just too weak usually holds, and pays for it in condition.
  // A contented animal leans on it. An unhappy one means it.
  if (go.how === 'force') {
    const hold = go.barrier.strength * w.barrierCond[go.edge] / 100, margin = sp.force * growth(s, a) / Math.max(1, hold) - 1;
    if (!chance(s.state, (0.15 + margin * 3) * (a.happiness > 60 ? 0.25 : 1))) { knock(s, go.edge, sp.force * growth(s, a) / go.barrier.strength); return; }
  }
  const x = go.out % w.w + 0.5, y = ((go.out / w.w) | 0) + 0.5;
  // A section with no condition left is down. The fence module clears it away and counts who follows.
  if (go.how === 'force') { w.barrierCond[go.edge] = 0; s.emit('barriers', { edges: [go.edge] }); }
  a.x = x; a.y = y; a.z = 0; a.heading = Math.atan2(go.dy, go.dx);
  setLoose(s, a, WAY[go.how](go.barrier.name.toLowerCase(), sideOf(go.dx, go.dy)));
}
/** Distance from the animal to the middle of that stretch of fence. */
const away = (a: Animal, g: WayOut, w: number) => Math.hypot(g.tile % w + 0.5 + g.dx * 0.5 - a.x, ((g.tile / w) | 0) + 0.5 + g.dy * 0.5 - a.y);
/** It failed, but the fence took a knock. Heavy, unhappy animals wear their fences out. */
function lean(s: Sim, a: Animal, sp: SpeciesDef, size: number): void {
  const w = s.state.world, r = region(s, a.exhibit);
  if (!r?.fence.length || sp.force < 20) return;
  const f = pick(s.state, r.fence), x = f.tile % w.w + f.dx, y = ((f.tile / w.w) | 0) + f.dy;
  if (x < 0 || y < 0 || x >= w.w || y >= w.h) return;
  const e = edgeBetween(w, f.tile, y * w.w + x), id = w.barrier[e];
  if (!id) return;
  if (chance(s.state, 0.5)) knock(s, e, sp.force * size / BARRIERS[BARRIER_IDS[id - 1]].strength);
}
/** Damage from one shove, by how the animal's strength compares with the fence when new. It never brings a section down by itself. */
function knock(s: Sim, e: number, ratio: number): void {
  const w = s.state.world, loss = Math.round(4 * clamp(ratio, 0, 1));
  if (loss < 1) return;
  w.barrierCond[e] = Math.max(1, w.barrierCond[e] - loss);
  s.emit('barriers', { edges: [e] });
}
