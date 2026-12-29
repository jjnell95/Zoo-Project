import { galleryAt } from '../core/gallery.ts';
// Guests where guests should not be. Pick up a party and put it down anywhere: on a path they shrug and walk on, among the lions they run for the fence.
// Nobody is ever hurt. A hat may be lost, and the zoo hears about it.
import type { Animal, Exhibit, GuestGroup, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { clamp, dist, idx, inside, tx, ty } from '../core/grid.ts';
import { chance, pick } from '../core/rng.ts';
import { grown } from './animal-memory.ts';
import { setOut, settle } from './animal-mind.ts';
import { spoken } from './animal-names.ts';
import { note } from './guest-day.ts';
import { feel, remark, type Visit } from './guest-memory.ts';
import { aimless, decide, leaveCross, stepAlong, visitOf } from './guests.ts';
import { entranceTile, nearestPath, pathDistance, walkable } from './paths.ts';
import { gateTiles, groundRoute, standable } from './staff-nav.ts';

/** A party on the wrong side of a fence. `laps`: how many more times it runs for another corner before it finds the way over. */
export interface Trespass { exhibit: number; since: number; laps: number; who: SpeciesId | ''; chased: boolean; hat: boolean }
declare module './guest-memory.ts' { interface Visit { yard?: Trespass } }

const LAPS = 3, NEVER_MIND = 260;       // corners run to when somebody is after them, and ticks after which they are out however it is done
const REACH = 0.95;                     // tiles from which a paw can take a hat
const CHASERS = 3;
const REPUTATION = 2;                   // points off what guests think of the zoo. It gets about
const under = (s: Sim, p: { x: number; y: number }) => { const w = s.state.world; return idx(w, clamp(Math.floor(p.x), 0, w.w - 1), clamp(Math.floor(p.y), 0, w.h - 1)); };
const fierce = (s: Sim, a: Animal) => SPECIES[a.species].danger >= 2 && grown(s, a) && !a.sick && a.sedated <= s.state.tick;

/** Put a party down. `ex` is the exhibit under it, if there is one. */
export function putDown(s: Sim, g: GuestGroup, x: number, y: number, ex: Exhibit | undefined): void {
  const v = visitOf(s, g), now = s.state.tick, going = g.state === 'leave';
  aimless(s, g, v);
  v.yard = undefined;
  v.aviary=undefined;
  v.passage = undefined;
  v.passageAt = undefined;
  const tile=under(s,{x,y});
  if(ex?.tank&&galleryAt(s,tile)&&pathDistance(s,tile,entranceTile(s))!==Infinity){
    place(s,g,tx(s.state.world,tile)+.5,ty(s.state.world,tile)+.5);
    resume(s,g,v,going);
    return;
  }
  if (ex?.tank) {
    // Splash, and out again at the nearest edge.
    const out = gateTiles(s, ex).out, to = nearestPath(s, x, y, 12), at = to >= 0 ? to : out >= 0 ? out : entranceTile(s), who = s.d.animalsIn(ex.id)[0]?.species;
    place(s, g, tx(s.state.world, at) + 0.5, ty(s.state.world, at) + 0.5);
    feel(g, -22, 'danger'); g.carry = 'none';
    remark(s, g, v, 'splash', { species: who, exhibit: ex.id }, 12, true);
    resume(s, g, v, going);
    return;
  }
  if (!ex) {
    place(s, g, x, y);
    feel(g, -2, 'danger');
    remark(s, g, v, 'lifted', {}, 0, true);
    resume(s, g, v, going);
    return;
  }
  const spot = standable(s, under(s, { x, y }), 4), dry = spot >= 0 && spot !== under(s, { x, y }) ? { x: tx(s.state.world, spot) + 0.5, y: ty(s.state.world, spot) + 0.5 } : { x, y };
  place(s, g, dry.x, dry.y);
  const herd = s.d.animalsIn(ex.id), hunters = herd.filter(a => fierce(s, a)), who = (hunters[0] ?? herd[0])?.species ?? '';
  v.yard = { exhibit: ex.id, since: now, laps: hunters.length ? LAPS : 0, who, chased: false, hat: false };
  g.state = 'flee'; g.until = now + 6; v.scared = now;
  feel(g, hunters.length ? -25 : -8, 'danger');
  if (hunters.length) note(s, g, v, 'scare', ex.id, who);
  for (const a of herd) { a.composure = Math.max(0, a.composure - 12); if (hunters.includes(a) && a.act === 'sleep') { a.plan = null; a.actUntil = now + 8; } }
  if (who) remark(s, g, v, hunters.length ? 'dropped' : 'mingled', { species: who, exhibit: ex.id }, hunters.length ? 20 : 0, true); else remark(s, g, v, 'lifted', {}, 0, true);
}
function place(s: Sim, g: GuestGroup, x: number, y: number): void { const w = s.state.world; g.x = g.px = clamp(x, 0.1, w.w - 0.1); g.y = g.py = clamp(y, 0.1, w.h - 0.1); }
/** Back to whatever they were about. */
function resume(s: Sim, g: GuestGroup, v: Visit, going: boolean): void {
  const at = under(s, g);
  if (walkable(s, at)) { v.at = at; g.state = going ? 'leave' : 'wander'; g.until = s.state.tick + 8; } else { g.state = going ? 'leave' : 'wander'; leaveCross(s, g, v); }
}

/** One tick inside the fence. */
export function trespass(s: Sim, g: GuestGroup, v: Visit): void {
  const y = v.yard!, now = s.state.tick, here = under(s, g), ex = s.d.byId.exhibit(y.exhibit), hunters = ex ? s.d.animalsIn(ex.id).filter(a => fierce(s, a)) : [];
  if (s.d.exhibitAt[here] !== y.exhibit || !ex) {
    // Over the fence. Once there is path underfoot it is over.
    if (walkable(s, here)) { v.at = here; safe(s, g, v, y); return; }
  } else if (hunters.length) hunt(s, g, v, y, hunters);
  if (now - y.since > NEVER_MIND) { const t = entranceTile(s); place(s, g, tx(s.state.world, t) + 0.5, ty(s.state.world, t) + 0.5); v.at = t; safe(s, g, v, y); return; }
  if (g.until > now) return;             // too surprised to move
  if (g.path.length && stepAlong(s, g, v, hunters.length ? 1.75 : 1.1) === 'going') return;
  g.path = run(s, here, y, ex, hunters);
  if (!g.path.length) g.until = now + 5;
}
/** Where to now: another corner while there are laps left, and then the shortest way out. */
function run(s: Sim, here: number, y: Trespass, ex: Exhibit | undefined, hunters: Animal[]): number[] {
  const w = s.state.world;
  if (ex && y.laps > 0 && s.d.exhibitAt[here] === ex.id) {
    y.laps--;
    let best = -1, top = -Infinity;
    for (let k = 0; k < 10; k++) {
      const t = pick(s.state, ex.tiles), px = tx(w, t) + 0.5, py = ty(w, t) + 0.5;
      if (standable(s, t, 0) !== t) continue;
      let far = 9;
      for (const a of hunters) far = Math.min(far, dist(a.x, a.y, px, py));
      const v = far + Math.min(3, dist(tx(w, here) + 0.5, ty(w, here) + 0.5, px, py)) * 0.5;
      if (v > top) { top = v; best = t; }
    }
    const way = best >= 0 ? groundRoute(s, here, best, false) : null;
    if (way?.length) return way;
  }
  const near = nearestPath(s, tx(w, here) + 0.5, ty(w, here) + 0.5, 14), to = near >= 0 && pathDistance(s, near, entranceTile(s)) < Infinity ? near : entranceTile(s);
  return groundRoute(s, here, to, false, true) ?? [];
}
/** They take an interest. */
function hunt(s: Sim, g: GuestGroup, v: Visit, y: Trespass, hunters: Animal[]): void {
  const now = s.state.tick, close = [...hunters].sort((a, b) => dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y) || a.id - b.id).slice(0, CHASERS);
  for (const a of close) {
    if (a.plan !== 'chase' && now - y.since > 4 && (now + a.id) % 4 === 0 || a.plan === 'chase' && (now + a.id) % 6 === 0) {
      if (setOut(s, a, SPECIES[a.species], 'chase', g.x, g.y, 'run')) y.chased = true;
    }
    if (a.plan !== 'chase' || dist(a.x, a.y, g.x, g.y) > REACH + SPECIES[a.species].size * 0.3) continue;
    // Close enough. It gets the hat and is very pleased with it, and the party is suddenly much faster over the fence.
    a.plan = null; a.stimulation = Math.min(100, a.stimulation + 12); a.composure = Math.min(100, a.composure + 12);
    settle(s, a, 'enrich', 40, 70, g.x, g.y);
    y.laps = 0; g.path = [];
    if (!y.hat) { y.hat = true; v.sunhat = undefined; feel(g, -20, 'danger'); g.carry = 'none'; remark(s, g, v, 'hat', { species: a.species, exhibit: y.exhibit }, 20, true); }
  }
}
/** Out again, and what they make of it. */
function safe(s: Sim, g: GuestGroup, v: Visit, y: Trespass): void {
  const st = s.state, about = { species: y.who || undefined, exhibit: y.exhibit };
  v.yard = undefined; v.off = false; g.path = [];
  if (y.chased || y.hat) {
    // The rest of the visit is off, and they want their money back.
    g.mood = Math.min(g.mood, 10); g.energy = Math.max(5, g.energy - 25);
    st.ratingParts.guests = Math.max(0, st.ratingParts.guests - REPUTATION);
    s.book('admissions', -Math.min(st.admission * g.members.length * v.parties, 60), g.x, g.y);
    s.say('bad', `${g.name} had a close call with the ${y.who ? spoken(y.who)[1] : 'animals'}!${y.hat ? ' Nobody is hurt, but one hat is gone.' : ' Nobody is hurt.'} They want their money back.`, { x: g.x, y: g.y }, { type: 'guest', id: g.id });
    remark(s, g, v, 'dropped', about, 30);
    g.state = 'leave'; g.until = st.tick;
    return;
  }
  g.state = 'wander'; g.until = st.tick + 10;
  if (y.who && chance(st, 0.5)) feel(g, 6);     // now that is something to tell people about
  if (inside(st.world, Math.floor(g.x), Math.floor(g.y)) && walkable(s, v.at)) decide(s, g, v);
}
