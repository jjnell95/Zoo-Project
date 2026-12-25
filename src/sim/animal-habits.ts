// What three animals are known for, beyond what everybody does: a macaque soaks in a hot spring, a Pallas's cat keeps watch from behind a stone,
// and a porcupine turns its back on whoever comes too close and rattles. The gerenuk's trick, eating on its hind legs, is in animal-browse.ts and Rig.aim.
import type { Animal, Building, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { PROPS } from '../content/index.ts';
import { chance, hash2, pick, rand, randInt } from '../core/rng.ts';
import { springSeats } from '../core/springs.ts';
import { bodyFor, setOut, settle } from './animal-mind.ts';
import { maskFor, standable, tileAt, type Region } from './animal-nav.ts';
import { season } from './economy.ts';
import { likedToys } from './suitability.ts';

type Option = [weight: number, go: () => boolean];

/* ------------------------------------------------------------------ the hot spring */
/** The spring it is sitting in, if any. */
export function springUnder(s: Sim, a: Animal): Building | undefined { const id = s.d.buildingAt[tileAt(s, a.x, a.y)], b = id ? s.d.byId.building(id) : undefined; return b?.def === 'hot_spring' ? b : undefined; }
/** An empty place along the edge, with a little of its own in where exactly. Null when the pool is full. */
export function seatIn(s: Sim, a: Animal, b: Building): { x: number; y: number } | null {
  const x = b.x + 1, y = b.y + 1, others = s.d.animalsIn(a.exhibit).filter(q => q !== a && q.plan === 'toy');
  const free = springSeats(b.rot).filter(([u, v]) => !others.some(q => Math.hypot(q.tx - x - u, q.ty - y - v) < 0.2 || Math.hypot(q.x - x - u, q.y - y - v) < 0.3));
  if (!free.length) return null; const [u, v] = pick(s.state, free); return { x: x + u, y: y + v };
}
/** Settle down to a soak: long in the cold, a dip in July. Two in three look in across the water, the rest lean on the edge and look out at the guests. */
export function soak(s: Sim, a: Animal, b: Building): void {
  const cold = season(s) === 'winter', x = b.x + 1, y = b.y + 1, out = hash2(a.id, 23) < 0.34 ? 2 : 0;
  settle(s, a, 'enrich', cold ? 260 : 110, cold ? 520 : 220, x + (a.x - x) * out, y + (a.y - y) * out);
}

/** What to call it when an animal is at one of these, or undefined for anything else. */
export const habitWord = (s: Sim, a: Animal): string | undefined => a.act === 'enrich' && springUnder(s, a) ? 'Soaking in the hot spring' : a.act === 'sit' && a.plan === 'peer' ? 'Keeping watch from behind a rock' : undefined;

/** Jostled on the way in, it slides over to the nearest place along the edge. */
export function settleIn(a: Animal, b: Building): void {
  const seats = springSeats(b.rot); let best = seats[0], d = Infinity; for (const q of seats) { const e = Math.hypot(b.x + 1 + q[0] - a.x, b.y + 1 + q[1] - a.y); if (e < d) { d = e; best = q; } }
  if (d < 0.02) return; const k = Math.min(1, 0.035 / d); a.x += (b.x + 1 + best[0] - a.x) * k; a.y += (b.y + 1 + best[1] - a.y) * k;
}

/* ------------------------------------------------------------------ what else it might do now */
const NONE: Option[] = [];
/** Added to the choices in decide(). Nothing for most species, and no numbers are drawn for them, so that every other animal goes on as it always did. */
export function habits(s: Sim, a: Animal, sp: SpeciesDef, r: Region): Option[] {
  if (sp.id === 'pallas_cat') return [[a.sick ? 0 : 3.4, () => peer(s, a, sp, r)]];
  const spring = r.toys.length && likedToys(sp.id).includes('hot_spring') ? r.toys.find(b => b.def === 'hot_spring') : undefined; if (!spring || a.sick) return NONE;
  const now = season(s), keen = s.state.climate === 'tropical' ? 0.6 : now === 'winter' ? 13 : now === 'summer' ? 0.6 : 2.6;
  return [[keen, () => { const p = seatIn(s, a, spring); return !!p && setOut(s, a, sp, 'toy', p.x, p.y); }]];
}

/** Where people are, or somewhere near, so that there is always something to keep an eye on. */
function company(s: Sim, a: Animal): { x: number; y: number } {
  let x = 0, y = 0, n = 0; for (const g of s.state.guests) if (Math.abs(g.x - a.x) < 9 && Math.abs(g.y - a.y) < 9) { x += g.x; y += g.y; n++; }
  if (n) return { x: x / n, y: y / n }; const t = rand(s.state) * Math.PI * 2; return { x: a.x + Math.cos(t) * 6, y: a.y + Math.sin(t) * 6 };
}
/** Slip round to the far side of a stone and look over it. */
function peer(s: Sim, a: Animal, sp: SpeciesDef, r: Region): boolean {
  const w = s.state.world, rocks: { x: number; y: number; r: number }[] = [], ex = s.d.byId.exhibit(a.exhibit); if (!ex) return false;
  for (const t of ex.tiles) for (const p of s.d.propsAt.get(t) ?? []) { const d = PROPS[p.def]; if (d.kind === 'rock' && d.height * p.scale > 0.16) rocks.push({ x: p.x, y: p.y, r: (d.size === 2 ? 0.46 : 0.28) * p.scale }); }
  for (const b of r.dens) if (b.def === 'rock_den') rocks.push({ x: b.x + 1, y: b.y + 1, r: 1.02 });
  if (!rocks.length) return false;
  const eyes = company(s, a), stone = pick(s.state, rocks), away = Math.atan2(stone.y - eyes.y, stone.x - eyes.x), long = bodyFor(s, a).fore, mask = maskFor(sp, false);
  for (const turn of [0, 0.5, -0.5, 1, -1]) {
    const x = stone.x + Math.cos(away + turn) * (stone.r + long * 0.95), y = stone.y + Math.sin(away + turn) * (stone.r + long * 0.95), t = tileAt(s, x, y);
    if (x > 0 && y > 0 && x < w.w && y < w.h && s.d.exhibitAt[t] === a.exhibit && standable(s, t, mask)) return setOut(s, a, sp, 'peer', x, y);
  }
  return false;
}
/** It has got there: down on its belly, facing the way the people are. */
export function keepWatch(s: Sim, a: Animal): void { const e = company(s, a); settle(s, a, 'sit', 150, 330, e.x, e.y); }

/* ------------------------------------------------------------------ quills */
const SPELL = 260, TOO_CLOSE = 1.25;           // ticks between two warnings, and tiles
const BUSY = new Set<Animal['act']>(['roar', 'sleep', 'hide', 'run', 'pace']);
/** Somebody is too close for a porcupine: guests pressing up, or a neighbor of another kind. It stops, turns its back and rattles. True when it does. */
export function warned(s: Sim, a: Animal, id: SpeciesId, peers: readonly Animal[]): boolean {
  if (id !== 'crested_porcupine' || (s.state.tick + a.id * 37) % SPELL >= 48 || (s.state.tick + a.id) % 8 !== 2 || BUSY.has(a.act) || a.plan === 'feed' || a.plan === 'leave' || a.sick) return false;
  let from: { x: number; y: number } | undefined, d = TOO_CLOSE;
  for (const b of peers) if (b.species !== id) { const e = Math.hypot(b.x - a.x, b.y - a.y); if (e < d) { d = e; from = b; } }
  if (!from && a.exposure > 12 && chance(s.state, 0.4 + a.exposure / 100)) { let near = Infinity; for (const g of s.state.guests) { const e = Math.hypot(g.x - a.x, g.y - a.y); if (e < near && e < 6) { near = e; from = g; } } }
  if (!from) return false;
  a.plan = null; settle(s, a, 'roar', 55, 55 + randInt(s.state, 10, 45), 2 * a.x - from.x, 2 * a.y - from.y); return true;
}
