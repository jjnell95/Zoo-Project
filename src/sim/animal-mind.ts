// What a land animal decides to do, and how it goes about it. Movement itself is in animal-nav.ts, swimmers are in animal-swim.ts.
//
// An animal is either going somewhere (a plan plus a moving act) or busy where it stands (any other act, until actUntil).
// While it is busy, tx and ty hold the point it is facing. When time runs out it decides again.
import type { Sim, Animal, AnimalAct, Building, SpeciesDef } from '../core/types.ts';
import { BUILDINGS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { clamp, footprint } from '../core/grid.ts';
import { chance, hash2, pick, rand, randInt } from '../core/rng.ts';
import { grown, yearsOld, type Plan } from './animal-memory.ts';
import { advance, depthAt, face, maskFor, standable, tileAt, walkTo, wetAt, type Gait, type Region } from './animal-nav.ts';
import { flightOf, pressureAt } from './exposure.ts';
import { likedToys } from './suitability.ts';
import { season } from './economy.ts';

export const HIDE_BELOW = 55, PACE_BELOW = 35, SETTLED_AT = 68, REFUGE = 0.4;
const MOVING = new Set<AnimalAct>(['walk', 'run', 'pace', 'swim', 'play']);

/** Share of adult size, for collisions. */
export const growth = (s: Sim, a: Animal) => clamp(0.45 + 0.55 * yearsOld(s, a) / SPECIES[a.species].maturity, 0.45, 1);
export const girth = (b: Animal) => Math.min(0.42, SPECIES[b.species].size * 0.22);
const centre = (s: Sim, t: number) => { const w = s.state.world.w; return { x: (t % w) + 0.5, y: ((t / w) | 0) + 0.5 }; };

/* ------------------------------------------------------------------ setting out and settling down */
export function settle(s: Sim, a: Animal, act: AnimalAct, lo: number, hi: number, fx = a.x, fy = a.y): void {
  a.act = act; a.actUntil = s.state.tick + randInt(s.state, lo, hi); a.tx = fx; a.ty = fy;
  if (act === 'swim') a.plan = null;   // floating looks the same as swimming somewhere, so drop the plan to say it has arrived
}
/** Start towards a point. False if there is no way there. */
export function setOut(s: Sim, a: Animal, sp: SpeciesDef, plan: Plan, x: number, y: number, act: AnimalAct = 'walk'): boolean {
  const steps = walkTo(s, tileAt(s, a.x, a.y), tileAt(s, x, y), maskFor(sp, false));
  if (steps === Infinity) return false;
  a.plan = plan; a.tx = x; a.ty = y; a.act = act;
  const pace = sp.speed / 10 * (act === 'run' || act === 'play' ? 2.2 : 1);
  a.actUntil = s.state.tick + 40 + Math.ceil((steps + 1) / pace * 1.7);
  return true;
}

/* ------------------------------------------------------------------ choosing a spot */
interface Threat { x: number; y: number }
/** Visitors close enough to matter when picking where to go next. */
function crowd(s: Sim, a: Animal, reach: number): Threat[] {
  const out: Threat[] = [];
  for (const g of s.state.guests) if (Math.abs(g.x - a.x) < reach && Math.abs(g.y - a.y) < reach) out.push(g);
  return out;
}
const WARY = 2.5;                       // how much more a quiet corner is worth than a good one near the rail
interface Wish { list: readonly number[]; near?: number; kin?: number; shy?: number; tries?: number }
/** Sample some tiles and take the one that suits best: near enough, with the herd, clear of others, off the rail, away from people. */
function spot(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], wish: Wish): { x: number; y: number } | null {
  if (!wish.list.length) return null;
  const w = s.state.world.w, people = crowd(s, a, 16), flight = flightOf(a), half = Math.min(sp.size * 0.5, r.deepest + 0.5), nervous = (wish.shy ?? 1) * WARY * Math.max(0.15, 1.15 - a.composure / 100);
  const patch = haunt(s, a, sp, r), herd = herdCentre(s, a, sp, peers), loose = 1.2 + Math.sqrt(herd.n) * (0.5 + sp.size * 0.6);
  let best = -1, top = -Infinity;
  for (let i = wish.tries ?? 12; i > 0; i--) {
    const t = pick(s.state, wish.list), x = (t % w) + 0.5, y = ((t / w) | 0) + 0.5, d = Math.hypot(x - a.x, y - a.y);
    let v = rand(s.state) * 0.6 - (wish.near === undefined ? d * 0.02 : Math.abs(d - wish.near) * 0.25);
    v -= Math.max(0, half - depthAt(s, t) - 0.5) * 2 + 0.16 * (wish.kin ?? 1) * Math.max(0, Math.hypot(x - patch.x, y - patch.y) - 2);
    if (herd.n) v -= (wish.kin ?? 1) * 0.22 * Math.max(0, Math.hypot(x - herd.x, y - herd.y) - loose);
    for (const g of people) { const p = 1 - Math.hypot(g.x - x, g.y - y) / flight; if (p > 0) v -= nervous * p * (1 - 0.8 * s.d.cover[t]); }
    for (const b of peers) if (b !== a) { const reach = (sp.size + SPECIES[b.species].size) * 0.4 + 0.15; if (Math.abs(b.x - x) < reach && Math.abs(b.y - y) < reach) v -= 1.2; }
    if (v > top) { top = v; best = t; }
  }
  const c = centre(s, best), wobble = 0.32;
  return { x: c.x + (rand(s.state) - 0.5) * 2 * wobble, y: c.y + (rand(s.state) - 0.5) * 2 * wobble };
}
const SEASONING = 1500;                 // ticks a herd favours one part of the yard before it drifts to another
/** The part of the yard this herd is using at the moment. Worked out from the clock, so there is nothing to remember and all of them agree.
 *  Loners each have their own. */
function haunt(s: Sim, a: Animal, sp: SpeciesDef, r: Region): { x: number; y: number } {
  const who = sp.groupMin > 1 ? SPECIES_IDS.indexOf(a.species) + r.id * 64 : a.id, list = r.dry.length ? r.dry : r.wet;
  if (!list.length) return a;
  return centre(s, list[Math.floor(hash2(Math.floor((s.state.tick + who * 211) / SEASONING), who, s.state.seed) * list.length)]);
}
/** Where its own kind is. The young keep to their mother instead. */
function herdCentre(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[]): { x: number; y: number; n: number } {
  if (!grown(s, a)) { const dam = peers.find(b => b.id === a.dam); if (dam) return { x: dam.x, y: dam.y, n: 1 }; }
  let x = 0, y = 0, n = 0;
  if (sp.groupMin > 1) for (const b of peers) if (b !== a && b.species === a.species) { x += b.x; y += b.y; n++; }
  return n ? { x: x / n, y: y / n, n } : { x: a.x, y: a.y, n: 0 };
}

/* ------------------------------------------------------------------ frightened */
/** Will this animal go into that building? */
export function fitsIn(b: Building, sp: SpeciesDef): boolean {
  const def = BUILDINGS[b.def];
  if (b.def === 'hide_box') return sp.size <= 0.65;
  if (b.def === 'climbing_frame') return sp.climbs && sp.size <= 0.7;
  if (def.shelter) return sp.shelter.includes(def.shelter) || (def.shelter === 'nest' ? sp.size < 0.35 : def.shelter === 'great' || sp.size < 0.9);
  return true;
}
/** Go to the best cover away from people. Without any: pace the back fence when badly frightened, otherwise give ground. */
function seekCalm(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  const here = tileAt(s, a.x, a.y), flight = flightOf(a), mask = maskFor(sp, false), least = a.composure < PACE_BELOW ? REFUGE : 0.25;
  let best = -1, top = -Infinity, still = 100;
  const weigh = (t: number) => {
    const cover = s.d.cover[t];
    if (cover < least || (mask & 2 && wetAt(s, t))) return;
    const b = s.d.buildingAt[t] ? s.d.byId.building(s.d.buildingAt[t]) : undefined;
    if (b && !fitsIn(b, sp)) return;
    const c = centre(s, t), away = Math.hypot(c.x - a.x, c.y - a.y);
    const pressed = pressureAt(s, c.x, c.y, flight);
    let v = 0.6 * cover - pressed / 80 - Math.min(0.5, away * 0.025) + (t === here ? 0.12 : 0);
    for (const o of peers) if (o !== a && o.act === 'hide' && Math.abs(o.x - c.x) < 0.5 && Math.abs(o.y - c.y) < 0.5) v -= sp.size * 0.5;
    if (v > top) { top = v; best = t; still = pressed; }
  };
  for (let i = 0; i < Math.min(8, r.cover.length); i++) weigh(r.cover[i]);
  for (let i = 0; i < 6 && r.cover.length > 8; i++) weigh(pick(s.state, r.cover));
  const hurry: AnimalAct = a.exposure > 50 && a.composure < 50 ? 'run' : 'walk', now = pressureAt(s, a.x, a.y, flight);
  /** Off to open ground with less pressure on it than this, if it can find any. */
  const giveGround = (than: number): boolean => {
    let to = -1;
    for (let i = 0; i < 10 && r.dry.length; i++) { const t = pick(s.state, r.dry), c = centre(s, t), p = pressureAt(s, c.x, c.y, flight); if (p < than) { than = p; to = t; } }
    if (to < 0) return false;
    const c = centre(s, to);
    return setOut(s, a, sp, 'retreat', c.x, c.y, hurry);
  };
  if (best >= 0) {
    // A roof with the whole crowd in front of it is worse than an empty corner.
    if (still > 25 && best !== here && now < still - 20 && now < 25) { watch(s, a); return; }
    if (still > 25 && giveGround(still - 20)) return;
    if (best === here) { a.plan = 'hide'; settle(s, a, 'hide', 60, 120); return; }
    const c = centre(s, best);
    if (setOut(s, a, sp, 'hide', c.x + (rand(s.state) - 0.5) * 0.4, c.y + (rand(s.state) - 0.5) * 0.4, hurry)) return;
  }
  if (a.composure < PACE_BELOW && pace(s, a, sp, r)) return;
  // Not frantic yet. Move off if anywhere is better, otherwise stand and watch them.
  if (!giveGround(now - 10)) watch(s, a);
}
/** Stand and stare at the nearest people. */
function watch(s: Sim, a: Animal): void {
  let near: Threat | null = null, d = Infinity;
  for (const g of crowd(s, a, 10)) { const e = Math.hypot(g.x - a.x, g.y - a.y); if (e < d) { d = e; near = g; } }
  a.plan = null;
  settle(s, a, 'idle', 25, 55, near?.x, near?.y);
}
/** Up and down the stretch of fence with the fewest people behind it. */
export function pace(s: Sim, a: Animal, sp: SpeciesDef, r: Region, tank = false): boolean {
  const w = s.state.world.w, mask = maskFor(sp, tank), reach = flightOf(a) + 3, people = crowd(s, a, 18), here = tileAt(s, a.x, a.y);
  let back = -1, least = Infinity;
  for (let i = 0; i < r.fence.length; i++) {
    const f = r.fence[i];
    if (!standable(s, f.tile, mask)) continue;
    const c = centre(s, f.tile);
    let v = Math.hypot(c.x - a.x, c.y - a.y) * 0.04 - (a.plan === 'pace' && f.tile === here ? 0.6 : 0);
    for (const g of people) v += Math.max(0, 1 - Math.hypot(g.x - c.x, g.y - c.y) / reach);
    if (v < least) { least = v; back = i; }
  }
  if (back < 0) return false;
  const f = r.fence[back], along = f.dx ? w : 1, has = (t: number) => standable(s, t, mask) && r.fence.some(q => q.tile === t && q.dx === f.dx && q.dy === f.dy);
  let lo = f.tile, hi = f.tile;
  for (let k = 0; k < 3; k++) { if (has(lo - along)) lo -= along; if (has(hi + along)) hi += along; }
  const inset = 0.5 - clamp(0.14 + sp.size * 0.3, 0.2, 0.45), end = (t: number, dir: number) => { const c = centre(s, t); return { x: c.x + f.dx * inset + (f.dy ? dir * 0.2 : 0), y: c.y + f.dy * inset + (f.dx ? dir * 0.2 : 0) }; };
  const p = end(lo, -1), q = end(hi, 1), to = Math.hypot(p.x - a.x, p.y - a.y) > Math.hypot(q.x - a.x, q.y - a.y) ? p : q;
  if (tank) { a.plan = 'pace'; a.act = 'pace'; a.tx = to.x; a.ty = to.y; a.actUntil = s.state.tick + 120; return true; }
  return setOut(s, a, sp, 'pace', to.x, to.y, 'pace');
}

/* ------------------------------------------------------------------ at ease */
/** A place to stand beside a building, or in it if it is that sort of building. */
function beside(s: Sim, a: Animal, sp: SpeciesDef, b: Building): { x: number; y: number } | null {
  const w = s.state.world, def = BUILDINGS[b.def], [fw, fd] = footprint(def, b.rot), mask = maskFor(sp, false);
  if (def.shelter || b.def === 'mud_wallow' || b.def === 'hide_box' || b.def === 'climbing_frame') return { x: b.x + 0.35 + rand(s.state) * (fw - 0.7), y: b.y + 0.35 + rand(s.state) * (fd - 0.7) };
  const mx = b.x + fw / 2, my = b.y + fd / 2, spots: { x: number; y: number }[] = [];
  for (let y = b.y - 1; y <= b.y + fd; y++) for (let x = b.x - 1; x <= b.x + fw; x++) {
    if (x < 0 || y < 0 || x >= w.w || y >= w.h || (x >= b.x && x < b.x + fw && y >= b.y && y < b.y + fd)) continue;
    if (s.d.exhibitAt[y * w.w + x] !== a.exhibit || !standable(s, y * w.w + x, mask)) continue;
    const dx = mx - (x + 0.5), dy = my - (y + 0.5), d = Math.hypot(dx, dy), pull = clamp(0.3 - sp.size * 0.2, 0, 0.25);
    spots.push({ x: x + 0.5 + dx / d * pull, y: y + 0.5 + dy / d * pull });
  }
  return spots.length ? pick(s.state, spots) : null;
}
const middleOf = (b: Building) => { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); return { x: b.x + fw / 2, y: b.y + fd / 2 }; };

export const HUNGRY = 58, STARVED = 42;   // below the first it eats when it is free to, below the second it eats whatever else is going on
/** Is there anything to eat in its exhibit? */
export const served = (s: Sim, a: Animal) => { const ex = s.d.byId.exhibit(a.exhibit); return !!ex && ex.food > 0.05 && s.d.exhibitAt[ex.foodAt] === a.exhibit; };
/** Set out for the food. False if there is none, or no way to it. */
function toTable(s: Sim, a: Animal, sp: SpeciesDef): boolean {
  if (!served(s, a)) return false;
  const p = atTable(s, a, sp, s.d.byId.exhibit(a.exhibit)!.foodAt);
  return setOut(s, a, sp, 'feed', p.x, p.y, a.hunger < 25 ? 'run' : 'walk');
}
/** A place at the food pile. Each has its own angle, and the big ones take the side with room for them. */
function atTable(s: Sim, a: Animal, sp: SpeciesDef, food: number): { x: number; y: number } {
  const c = centre(s, food), out = 0.22 + Math.min(0.75, sp.size * 0.35), mask = maskFor(sp, false), first = Math.floor(hash2(a.id, 3) * 8), half = sp.size * 0.45;
  let best = c, top = -Infinity;
  for (let i = 0; i < 8; i++) {
    const turn = ((first + i) % 8) / 8 * Math.PI * 2, x = c.x + Math.cos(turn) * out, y = c.y + Math.sin(turn) * out, t = tileAt(s, x, y);
    if (s.d.exhibitAt[t] !== a.exhibit || !standable(s, t, mask)) continue;
    const v = -Math.max(0, half - depthAt(s, t) - 0.5) - i * 0.04;
    if (v > top) { top = v; best = { x, y }; }
  }
  return best;
}

/** Habits by diet: relative appetite for grazing, browsing, lying about, walking the bounds. */
const HABITS = {
  grazer: { graze: 6, browse: 0.6, rest: 1, roam: 0.7 }, browser: { graze: 1.2, browse: 5, rest: 1, roam: 0.8 },
  omnivore: { graze: 2, browse: 2, rest: 1.4, roam: 1.4 }, insectivore: { graze: 2.4, browse: 2, rest: 1.6, roam: 1.4 },
  carnivore: { graze: 0, browse: 0, rest: 4.2, roam: 2.2 }, piscivore: { graze: 0, browse: 0, rest: 2, roam: 1.4 }, filter: { graze: 3, browse: 0, rest: 1.4, roam: 0.8 },
} as const;
/** Cold-blooded or simply unhurried: they lie where they are most of the day. */
const SLOW = new Set(['crocodile', 'komodo_dragon', 'giant_tortoise', 'megatherium', 'ankylosaurus', 'stegosaurus', 'giant_panda']);
const dozesStanding = (sp: SpeciesDef) => sp.group === 'prehistoric' ? sp.size > 1.2 : sp.diet === 'grazer' || sp.diet === 'browser' ? sp.size > 0.8 && !SLOW.has(sp.id) : sp.id === 'ostrich' || sp.id === 'flamingo';

function decide(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  const st = s.state;
  if (a.hunger < STARVED && toTable(s, a, sp)) return;
  if (a.composure < HIDE_BELOW || (a.plan === 'hide' && a.composure < SETTLED_AT)) { seekCalm(s, a, sp, r, peers); return; }
  a.plan = null;
  if (a.hunger < HUNGRY && toTable(s, a, sp)) return;
  const h = HABITS[sp.diet], young = !grown(s, a), old = yearsOld(s, a) > sp.lifespan * 0.8, now = season(s), slow = SLOW.has(sp.id), sick = !!a.sick;
  const cold = now === 'winter' && !sp.coldHardy && st.climate !== 'tropical', hot = (now === 'summer' && !sp.heatHardy) || (st.climate === 'arid' && now === 'summer');
  const herd = herdCentre(s, a, sp, peers), astray = herd.n ? Math.max(0, Math.hypot(herd.x - a.x, herd.y - a.y) - 2 - Math.sqrt(herd.n) * (0.5 + sp.size * 0.5)) : 0;
  const dens = r.dens.filter(b => fitsIn(b, sp)), toys = r.toys.filter(b => likedToys(sp.id).includes(b.def));
  const mate = !young && a.happiness > 65 ? peers.find(b => b.species === a.species && b.sex !== a.sex && b.happiness > 65 && !b.pregnant && !a.pregnant && grown(s, b)) : undefined;
  const lively = (young ? 3.2 : a.happiness > 60 ? 0.35 : 0.05) * (sick || old || slow ? 0.2 : 1);
  const swims = sp.water === 'swim' && r.wet.length > 0;
  const options: [number, () => boolean][] = [
    [r.grass.length ? h.graze : 0, () => go('graze', { list: r.grass, near: 0.6 + rand(st) * 3.4 })],
    [r.plants.length ? h.browse : 0, () => go('browse', { list: r.plants, near: 1.5 + rand(st) * 3 })],
    [h.rest * (hot ? 2 : 1) * (slow ? 2.5 : 1) + (sick ? 6 : 0), () => go('rest', { list: r.shade.length && (hot || chance(st, 0.75)) ? r.shade : r.dry, near: 2, tries: 10 })],
    [Math.max(0, 70 - a.energy) / 11 + (cold && dens.length ? 6 : 0) + (sick ? 2 : 0), () => bed(dens)],
    [toys.length ? Math.max(0, 85 - a.stimulation) / 20 : 0, () => { const b = pick(st, toys), p = beside(s, a, sp, b); return !!p && setOut(s, a, sp, 'toy', p.x, p.y); }],
    [astray * (young ? 3 : 1.6), () => { const list = r.dry.filter(t => { const c = centre(s, t); return Math.hypot(c.x - herd.x, c.y - herd.y) < 2.5; }); return go('herd', { list: list.length ? list : r.dry, kin: 2 }, astray > 4 && chance(st, 0.4) ? 'run' : 'walk'); }],
    [sp.groupMin > 1 && herd.n ? 0.9 : 0, () => { const b = pick(st, peers.filter(q => q !== a && q.species === a.species)); return !!b && approach(b, 'social'); }],
    [lively, () => go('play', { list: r.dry, near: 2.5, kin: 0.4 }, 'play')],
    [mate ? (now === 'spring' ? 0.7 : 0.25) : 0, () => approach(mate!, 'court')],
    [r.shore.length && sp.water !== 'none' ? 0.6 + (hot ? 0.6 : 0) : 0, () => go('drink', { list: r.shore })],
    [swims ? (sp.id === 'penguin' || sp.id === 'hippo' || sp.id === 'crocodile' ? 5 : 1.4) * (hot ? 1.6 : 1) : 0, () => go('dip', { list: r.wet, near: 2.5 })],
    [h.roam * (slow ? 0.4 : 1) * (old ? 0.6 : 1), () => go('roam', { list: r.dry, near: 5, kin: 0.7 }, sp.speed >= 0.55 && !old && chance(st, 0.08) ? 'run' : 'walk')],
    [1, () => { settle(s, a, 'idle', 25, slow ? 160 : 70, a.x + rand(st) - 0.5, a.y + rand(st) - 0.5); return true; }],
  ];
  let sum = 0;
  for (const o of options) sum += o[0];
  for (let attempt = 0; attempt < 3; attempt++) {
    let roll = rand(st) * sum;
    const o = options.find(q => (roll -= q[0]) < 0) ?? options[options.length - 1];
    if (o[1]()) return;
  }
  a.plan = null;
  settle(s, a, 'idle', 15, 40);

  function go(plan: Plan, wish: Wish, act: AnimalAct = 'walk'): boolean {
    const p = spot(s, a, sp, r, peers, wish);
    return !!p && setOut(s, a, sp, plan, p.x, p.y, act);
  }
  function bed(list: Building[]): boolean {
    const b = list.length ? pick(st, list) : undefined, p = b && beside(s, a, sp, b);
    if (p && setOut(s, a, sp, 'shelter', p.x, p.y)) return true;
    return go('shelter', { list: r.shade.length ? r.shade : r.dry, shy: 2 });
  }
  function approach(b: Animal, plan: 'social' | 'court'): boolean {
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, gap = girth(a) + girth(b) + 0.12, x = b.x + (a.x - b.x) / d * gap, y = b.y + (a.y - b.y) / d * gap, t = tileAt(s, x, y);
    if (d > 9 || s.d.exhibitAt[t] !== a.exhibit || !standable(s, t, maskFor(sp, false)) || !setOut(s, a, sp, plan, x, y)) return false;
    if (plan === 'court' && b.act === 'idle') settle(s, b, 'court', 60, 90, a.x, a.y);
    return true;
  }
}

/** It got where it was going. Get on with it. */
function arrive(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  const st = s.state, t = tileAt(s, a.x, a.y), slow = SLOW.has(sp.id) || sp.diet === 'carnivore' ? 1.8 : 1;
  switch (a.plan) {
    case 'graze': settle(s, a, 'eat', 90, 240); break;
    case 'browse': { const p = s.d.propsAt.get(t)?.[0]; settle(s, a, 'eat', 90, 220, p?.x, p?.y); break; }
    case 'feed': {
      const ex = s.d.byId.exhibit(a.exhibit)!, bite = Math.min(1, ex.food), c = centre(s, ex.foodAt);
      ex.food -= bite; a.hunger = Math.min(100, a.hunger + 50 * bite);
      settle(s, a, 'eat', 45, 80, c.x, c.y); break;
    }
    case 'drink': { const f = nextToWater(s, t); settle(s, a, 'drink', 25, 50, f?.x, f?.y); break; }
    case 'dip': settle(s, a, wetAt(s, t) ? 'swim' : 'idle', 60, 200); break;
    case 'rest': settle(s, a, dozesStanding(sp) ? 'idle' : 'sit', Math.round(110 * slow), Math.round(260 * slow)); break;
    case 'shelter': settle(s, a, 'sleep', 180, 380); break;
    case 'toy': {
      const b = r.toys.filter(q => likedToys(sp.id).includes(q.def)).map(middleOf).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
      settle(s, a, 'enrich', 70, 150, b?.x, b?.y); break;
    }
    case 'social': case 'court': {
      const b = peers.filter(q => q !== a && q.species === a.species).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
      settle(s, a, b && Math.hypot(b.x - a.x, b.y - a.y) < 1.2 + sp.size ? a.plan : 'idle', 45, 95, b?.x, b?.y); break;
    }
    case 'play': {
      if (chance(st, 0.6)) { const p = spot(s, a, sp, r, peers, { list: r.dry, near: 1.8, tries: 6 }); if (p && setOut(s, a, sp, 'play', p.x, p.y, 'play')) return; }
      a.plan = null; settle(s, a, 'idle', 12, 30); break;
    }
    case 'hide': settle(s, a, 'hide', 60, 120); break;
    case 'pace': if (a.composure < PACE_BELOW + 6 && pace(s, a, sp, r)) return; decide(s, a, sp, r, peers); return;
    case 'retreat': watch(s, a); break;
    case 'leave': a.act = 'idle'; a.actUntil = st.tick + 1; break;   // at the fence. animal-escape.ts takes it from here
    default: settle(s, a, 'idle', 20, 60);
  }
}
function nextToWater(s: Sim, t: number): { x: number; y: number } | null {
  const w = s.state.world.w;
  for (const q of [t - w, t + 1, t + w, t - 1]) if (q >= 0 && q < s.state.world.terrain.length && Math.abs((q % w) - (t % w)) <= 1 && wetAt(s, q)) return centre(s, q);
  return null;
}

/* ------------------------------------------------------------------ the tick */
/** What a tick of each act does to energy and interest. */
export function live(s: Sim, a: Animal, sheltered: boolean): void {
  const act = a.act;
  a.energy = clamp(a.energy + (act === 'sleep' ? (sheltered ? 0.26 : 0.17) : act === 'sit' ? 0.05 : act === 'run' || act === 'play' ? -0.12 : act === 'pace' ? -0.09 : -0.045), 0, 100);
  a.stimulation = clamp(a.stimulation + (act === 'enrich' ? 0.32 : act === 'play' ? 0.2 : act === 'court' || act === 'social' ? 0.08 : act === 'eat' || act === 'swim' ? 0.012 : act === 'pace' ? -0.03 : 0), 0, 100);
}
export function gaitFor(s: Sim, a: Animal, sp: SpeciesDef, mask: number): Gait {
  const grow = growth(s, a), tired = (a.sick ? 0.7 : 1) * (0.92 + 0.16 * hash2(a.id, 9)) * (yearsOld(s, a) > sp.lifespan * 0.85 ? 0.75 : 1);
  const wet = mask !== 0 && wetAt(s, tileAt(s, a.x, a.y)), quick = a.act === 'run' ? 3 : a.act === 'play' ? 2.1 : a.plan === 'pace' ? 1.3 : wet && sp.id === 'penguin' ? 2.4 : 1;
  return { mask, speed: sp.speed / 10 * quick * tired, stop: 0.1 + sp.size * 0.08, turn: (0.15 / (0.35 + sp.size * 0.6)) * (quick > 1.5 ? 1.4 : 1), glide: 0.3, direct: a.act === 'run' || a.plan === 'pace' || a.plan === 'hide', clear: Math.max(0.16, Math.min(1.5, sp.size * 0.45 * grow)), girth: Math.min(0.3, sp.size * 0.2 * grow) };
}
/** One tick of a land animal in its exhibit. */
export function behave(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], was: number): void {
  const tick = s.state.tick, here = tileAt(s, a.x, a.y);
  a.z = 0;
  live(s, a, a.act === 'sleep' && s.d.cover[here] > 0.55);
  if (a.actUntil <= tick) {
    // Jostled short of where it was going, but near enough to get on with it.
    if (a.plan && a.plan !== 'pace' && MOVING.has(a.act) && Math.hypot(a.tx - a.x, a.ty - a.y) < 0.6 + sp.size * 0.35) arrive(s, a, sp, r, peers);
    else decide(s, a, sp, r, peers);
  }
  // Hunger ends any rest, and drives even a frightened animal out to eat.
  else if ((tick + a.id) % 8 === 4 && a.hunger < STARVED && a.act !== 'eat' && a.plan !== 'feed' && a.plan !== 'leave' && toTable(s, a, sp)) { /* on its way */ }
  // Nerves break into whatever it was doing.
  else if ((tick + a.id) % 8 === 0 && a.composure < HIDE_BELOW && a.plan !== 'hide' && a.plan !== 'pace' && a.plan !== 'retreat' && a.plan !== 'leave' && a.plan !== 'feed' && !(a.act === 'idle' && a.plan === null)) decide(s, a, sp, r, peers);
  if (a.plan && MOVING.has(a.act)) {
    // Somebody rebuilt the yard, or the animal was moved: the old target means nothing now.
    if (s.d.exhibitAt[tileAt(s, a.tx, a.ty)] !== a.exhibit) { a.plan = null; settle(s, a, 'idle', 5, 20); return; }
    const intent = a.act, g = gaitFor(s, a, sp, maskFor(sp, false)), got = advance(s, a, a.tx, a.ty, g, was, peers, girth);
    if (got === 'there') arrive(s, a, sp, r, peers);
    else if (got === 'lost') { a.plan = null; settle(s, a, 'idle', 10, 25); }
    else if (wetAt(s, tileAt(s, a.x, a.y))) a.act = 'swim';
    else if (intent === 'swim') a.act = a.plan === 'pace' ? 'pace' : 'walk';
  } else if (a.act !== 'sleep' && a.act !== 'hide' && a.act !== 'sit' && a.act !== 'swim') face(a, a.tx, a.ty, 0.09 / (0.5 + sp.size * 0.6));
}

/* ------------------------------------------------------------------ on the loose */
/** Out on open ground: keep away from people, stop to graze or sniff, never through a building or a barrier. */
export function wander(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[], was: number): void {
  const st = s.state, w = st.world, mask = maskFor(sp, false);
  a.z = 0;
  live(s, a, false);
  if (a.actUntil <= st.tick) {
    const x0 = Math.floor(a.x), y0 = Math.floor(a.y), span = 8, people = crowd(s, a, 9);
    let best = -1, top = -Infinity;
    for (let i = 0; i < 12; i++) {
      const x = x0 + randInt(st, -span, span), y = y0 + randInt(st, -span, span);
      if (x < 1 || y < 1 || x >= w.w - 1 || y >= w.h - 1) continue;
      const t = y * w.w + x;
      if (s.d.exhibitAt[t] || !standable(s, t, mask)) continue;
      let v = rand(st) + (w.path[t] ? -0.5 : 0) + s.d.cover[t] * 0.6;
      for (const g of people) v -= Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / 5) * (sp.danger >= 2 ? 0.3 : 1);
      if (v > top && walkTo(s, tileAt(s, a.x, a.y), t, mask) < span * 3) { top = v; best = t; }
    }
    if (best >= 0 && chance(st, 0.65)) { const c = centre(s, best); setOut(s, a, sp, a.exposure > 45 ? 'bolt' : 'roam', c.x, c.y, a.exposure > 45 ? 'run' : 'walk'); }
    else { a.plan = null; settle(s, a, HABITS[sp.diet].graze > 1 && chance(st, 0.6) ? 'eat' : 'idle', 30, 90); }
  }
  if (!a.plan || !MOVING.has(a.act)) return;
  const got = advance(s, a, a.tx, a.ty, gaitFor(s, a, sp, mask), was, peers, girth);
  if (got !== 'going') { a.plan = null; settle(s, a, 'idle', 15, 50); }
}
