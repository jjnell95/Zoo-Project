// Life on the ropes. An animal that lives in the treetops climbs a post, sits on its deck, and travels along the ropes to other
// posts. Where it is follows from `aloft` alone (core/treetops.ts), and every tick asks again whether the post and the rope are
// still there. If they are not it comes down to the ground softly, so nobody is ever left hanging in the air.
import type { Animal, Sim, SpeciesDef } from '../core/types.ts';
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { chance, pick, rand } from '../core/rng.ts';
import { climbAt, climbOf, freeAt, isTreetop, KNACKS, ropeAt, seatAt, sagOf, type Aloft, type Knack } from '../core/treetops.ts';
import { grown, yearsOld } from './animal-memory.ts';
import { growth, haul, hungry, HUNGRY, PACE_BELOW, served, setOut, settle, starved, HIDE_BELOW, SETTLED_AT } from './animal-mind.ts';
import { maskFor, straight, tileAt, walkTo, type Region } from './animal-nav.ts';
import { season } from './economy.ts';
import { feet, treetops, type Net, type Rope, type Stop } from './treetops.ts';

const PECKISH = 50;                     // up here it leaves the walk down for its dinner until it is hungrier than this
const GAP = 0.8;                        // tiles between two on the same rope
const far = (x: number, y: number) => Math.sqrt(x * x + y * y);
const knack = (sp: SpeciesDef): Knack | null => (isTreetop(sp.id) ? KNACKS[sp.id] : null);
const others = (peers: readonly Animal[], a: Animal) => peers.filter(b => b !== a && b.aloft && b.aloft.way !== 'ride');
const ropeOf = (net: Net, a: number, b: number): Rope | undefined => net.ropes.find(r => (r.a.id === a && r.b.id === b) || (r.a.id === b && r.b.id === a));

/* ------------------------------------------------------------------ getting on */
/** Room on the deck for one more, counting those who are on their way there. */
function room(net: Net, stop: Stop, k: Knack, on: readonly Animal[]): boolean {
  let used = 0;
  const arc = (seat: number) => 2 * Math.asin(Math.min(1, seat / seatAt(stop.rim, k)));
  for (const b of on) { const q = b.aloft!, there = q.way === 'rope' ? q.to === stop.id && b.act === 'swing' : q.way === 'down' ? false : q.at === stop.id && !(q.way === 'deck' && q.to && net.stops.has(q.to)); if (there || (q.way === 'deck' && q.to === stop.id)) used += arc(KNACKS[b.species as keyof typeof KNACKS].seat); }
  return used + arc(k.seat) <= Math.PI * 2 + 1e-6;
}
/** Set out for a post to climb. The ones with most rope are worth a longer walk. False when there is none, or none with room. */
export function toTreetops(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], hurry = false): boolean {
  const k = knack(sp), net = treetops(s); if (!k || !net.stops.size) return false;
  const on = others(peers, a), mask = maskFor(sp, false), here = tileAt(s, a.x, a.y); let best: { x: number; y: number } | null = null, top = -Infinity;
  for (const stop of net.stops.values()) {
    if (stop.exhibit !== a.exhibit || (stop.tree && !stop.to.length) || !room(net, stop, k, on)) continue;
    for (const f of feet(s, stop, r)) {
      const way = walkTo(s, here, tileAt(s, f.x, f.y), mask), v = Math.min(4, stop.to.length) * 1.2 - way * (hurry ? 1.6 : 0.6) - far(f.x - a.x, f.y - a.y) * 0.05;
      if (v > top) { top = v; best = f; }
    }
  }
  return !!best && setOut(s, a, sp, 'climb', best.x, best.y, hurry ? 'run' : 'walk');
}
/** At the foot of a post: up it goes. */
export function mount(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[]): boolean {
  const k = knack(sp), net = treetops(s); if (!k) return false;
  let best: Stop | null = null, near = 1.35;
  for (const p of net.stops.values()) { const d = far(p.x - a.x, p.y - a.y) - (p.tree ? 0 : Math.max(0, Math.round(p.rim) - 0.5)); if (p.exhibit === a.exhibit && d < near) { near = d; best = p; } }
  if (!best || !room(net, best, k, others(peers, a)) || !straight(s, a.x, a.y, best.x, best.y, 0, 0)) return false;
  a.aloft = { way: 'up', at: best.id, to: 0, d: 0, turn: Math.atan2(a.y - best.y, a.x - best.x), goal: 0, halt: 0 };
  a.plan = null; a.act = 'climb'; a.actUntil = s.state.tick + 9999; a.tx = a.x; a.ty = a.y;
  return true;
}
/** Let go of everything. Height is lost a little at a time by behave(), and it does nothing else until it is down. */
export function letGo(s: Sim, a: Animal): void { a.aloft = undefined; a.plan = null; a.tz = 0; settle(s, a, 'idle', 13, 20); }

/* ------------------------------------------------------------------ carried */
const CARRIED = 0.42;                   // share of the way to being grown for which a baby rides
/** A baby rides on one of its parents, up on the ropes and down on the ground, and is fed there. Fathers do the carrying among tamarins.
 *  True while it rides, when there is nothing else for it to decide. */
export function ride(s: Sim, a: Animal, sp: SpeciesDef, all: readonly Animal[]): boolean {
  const p = a.aloft, on = p?.way === 'ride' ? p.at : 0, age = yearsOld(s, a); if (!isTreetop(sp.id) || (!on && (age >= sp.maturity * CARRIED || a.sick || (p && p.way !== 'deck')))) return false;
  const fit = (b: Animal | undefined) => !!b && b.species === a.species && b.exhibit === a.exhibit && !b.sick && b.sedated <= s.state.tick && b.aloft?.way !== 'ride' && grown(s, b);
  const near = (b: Animal) => far(b.x - a.x, b.y - a.y) < 0.95 && (Math.abs(b.pz - a.pz) < 0.35 || age < 0.03);
  const who = sp.id === 'golden_lion_tamarin' ? [a.sire, a.dam] : [a.dam];
  const b = on ? all.find(q => q.id === on) : who.map(id => all.find(q => q.id === id)).find(q => fit(q) && near(q!));
  if (!b || !fit(b) || (on && (age >= sp.maturity * CARRIED || a.sick) && b.aloft?.way !== 'rope')) {
    if (on) { if (b?.aloft && b.aloft.way === 'deck' && fit(b)) { a.aloft = { ...b.aloft, to: 0, goal: 0, halt: 0 }; settle(s, a, 'idle', 8, 20); a.plan = null; } else letGo(s, a); return !!a.aloft; }
    return false;
  }
  if (!on) { a.aloft = { way: 'ride', at: b.id, to: 0, d: 0, turn: 0, goal: 0, halt: 0 }; a.plan = null; settle(s, a, 'sit', 40, 120); }
  else if (a.actUntil <= s.state.tick) settle(s, a, chance(s.state, 0.45) ? 'sleep' : 'sit', 60, 200);
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, step = Math.min(1, 0.2 / Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz)));      // it scrambles over, and then it is where its parent is
  a.x += dx * step; a.y += dy * step; a.z += dz * step; a.heading = b.heading; a.hunger = Math.max(a.hunger, 60); return true;
}

/* ------------------------------------------------------------------ where that is */
/** The climb between a deck and the place on the ground it goes to or came from. */
export const wayUp = (s: Sim, a: Animal, k: Knack, at: Stop) => climbOf(far(a.tx - at.x, a.ty - at.y), at.deck - groundY(s.state.world, a.tx, a.ty), at, k, growth(s, a));
/** Put the animal where its place on the ropes says it is. */
function seat(s: Sim, a: Animal, p: Aloft, k: Knack, at: Stop, to: Stop | undefined): void {
  const w = s.state.world, ground = () => groundY(w, a.x, a.y), size = growth(s, a), rs = seatAt(at.rim, k);
  let facing = a.heading;
  if (p.way === 'up' || p.way === 'down') {
    const t = Math.atan2(a.ty - at.y, a.tx - at.x), c = climbAt(wayUp(s, a, k, at), p.d);
    a.x = at.x + Math.cos(t) * c.out; a.y = at.y + Math.sin(t) * c.out; p.turn = t; a.z = Math.max(0, groundY(w, a.tx, a.ty) + c.up - ground());
    facing = c.part === 'walk' && p.way === 'down' ? t : t + Math.PI;
  } else if (p.way === 'deck') {
    a.x = at.x + Math.cos(p.turn) * rs; a.y = at.y + Math.sin(p.turn) * rs; a.z = Math.max(0, at.deck - ground()); facing = k.style === 'crawl' ? p.turn + Math.PI : p.turn;      // a sloth sits with its arms round the post
  } else if (to) {
    const len = far(to.x - at.x, to.y - at.y), u = p.d / len, free = freeAt(p.d, len, rs, seatAt(to.rim, k)), deck = p.d < len / 2 ? at.deck : to.deck;
    a.x = at.x + (to.x - at.x) * u; a.y = at.y + (to.y - at.y) * u;
    const rope = ropeAt({ x0: at.x, y0: at.y, h0: at.tie, x1: to.x, y1: to.y, h1: to.tie }, u, sagOf(len));
    // A crossing starts and ends at deck height, even for an animal that walks on top.
    a.z = Math.max(0.02, deck + (rope - k.hang * size - deck) * free - ground()); facing = Math.atan2(to.y - at.y, to.x - at.x);
  }
  a.heading = angDiff(0, a.heading + clamp(angDiff(a.heading, facing), -0.4, 0.4));
}

/* ------------------------------------------------------------------ getting about */
/** The next post on the shortest way to another, 0 when no ropes lead there. */
function onward(from: Stop, goal: number): Stop | null {
  if (from.id === goal) return null;
  const via = new Map<Stop, Stop | null>([[from, null]]), list = [from];
  for (const p of list) for (const q of p.to) if (!via.has(q)) { via.set(q, p); list.push(q); if (q.id === goal) { let x = q; while (via.get(x) !== from) x = via.get(x)!; return x; } }
  return null;
}
/** How far it is over the ropes, in tiles. */
function miles(from: Stop, to: Stop): number { let n = 0; for (let p: Stop | null = from; p && p !== to;) { const q: Stop | null = onward(p, to.id); if (!q) return 999; n += far(q.x - p.x, q.y - p.y); p = q; } return n; }
const reachable = (from: Stop): Stop[] => { const seen = new Set([from]), list = [from]; for (const p of list) for (const q of p.to) if (!seen.has(q)) { seen.add(q); list.push(q); } return list.slice(1); };
/** May it take this rope now? Not towards somebody coming, or behind somebody who hangs there. */
function clearRope(net: Net, a: Animal, from: Stop, to: Stop, k: Knack, on: readonly Animal[]): boolean {
  for (const b of on) {
    const q = b.aloft!; if (q.way !== 'rope' && !(q.way === 'deck' && q.to)) continue;
    if (q.at === to.id && q.to === from.id) return false;
    if (q.at === from.id && q.to === to.id && (q.way === 'deck' || b.act !== 'swing' || q.d < GAP + 0.3)) return false;
  }
  return room(net, to, k, on);
}
function depart(s: Sim, a: Animal, net: Net, from: Stop, goal: number, k: Knack, on: readonly Animal[], halt = 0): boolean {
  const to = onward(from, goal); if (!to || !clearRope(net, a, from, to, k, on)) return false;
  Object.assign(a.aloft!, { way: 'deck', to: to.id, goal, halt }); a.plan = a.plan === 'down' || a.plan === 'feed' ? a.plan : null; a.act = 'swing'; a.actUntil = s.state.tick + 9999; return true;
}
/** From a deck to the ground, on the side nearest to where it wants to be. False when there is nowhere to stand below. */
function descend(s: Sim, a: Animal, sp: SpeciesDef, r: Region, at: Stop): boolean {
  const all = feet(s, at, r); if (!all.length) return false;
  const food = served(s, a) ? s.d.byId.exhibit(a.exhibit)!.foodAt : -1, mask = maskFor(sp, false);
  const cost = (f: { x: number; y: number }) => (food >= 0 ? Math.min(99, walkTo(s, tileAt(s, f.x, f.y), food, mask)) : 0) + Math.abs(angDiff(a.aloft!.turn, Math.atan2(f.y - at.y, f.x - at.x))) * 0.3;
  const f = all.reduce((p, q) => (cost(q) < cost(p) ? q : p));
  Object.assign(a.aloft!, { way: 'deck', to: 0, d: 1, goal: 0, halt: 0 }); a.act = 'climb'; a.actUntil = s.state.tick + 9999; a.tx = f.x; a.ty = f.y; return true;
}

/** One tick of an animal that is up on the ropes. `r` is its exhibit. */
export function treetop(s: Sim, a: Animal, sp: SpeciesDef, r: Region, all: readonly Animal[]): void {
  const k = knack(sp), p = a.aloft!, tick = s.state.tick, net = treetops(s), at = net.stops.get(p.at), to = p.to ? net.stops.get(p.to) : undefined;
  if (!k || !at || at.exhibit !== a.exhibit || (p.to && (!to || !at.to.includes(to)))) { letGo(s, a); return; }
  // Somebody put a fence between the post and the place on the ground it climbs from or to.
  if ((p.way === 'up' || p.way === 'down' || a.act === 'climb') && (s.d.exhibitAt[tileAt(s, a.tx, a.ty)] !== a.exhibit || !straight(s, at.x, at.y, a.tx, a.ty, 0, 0))) { letGo(s, a); return; }
  const on = others(all, a), pace = (a.sick ? 0.7 : 1) * (yearsOld(s, a) > sp.lifespan * 0.85 ? 0.75 : 1) * (0.94 + 0.12 * ((a.id * 0.618) % 1));
  // A sloth may rest midway across a rope for a long time. A youngster
  // ready to leave needs a stable perch first. Finish the crossing
  // without a rest stop and let it dismount at the next deck.
  if(p.way==='rope'&&to&&all.some(b=>b.aloft?.way==='ride'&&b.aloft.at===a.id&&
      (yearsOld(s,b)>=sp.maturity*CARRIED||b.sick))){
    p.halt=0;p.goal=p.to;
    if(a.act!=='swing'){a.act='swing';a.actUntil=tick+9999;}
  }
  if (p.way === 'up' || p.way === 'down') {
    const step = pace / wayUp(s, a, k, at).ticks;
    p.d = clamp(p.d + (p.way === 'up' ? step : -step), 0, 1); seat(s, a, p, k, at, to);
    if (p.way === 'up' && p.d >= 1) { p.way = 'deck'; settle(s, a, 'idle', 8, 30); }
    else if (p.way === 'down' && p.d <= 0) { a.x = a.tx; a.y = a.ty; a.z = 0; letGo(s, a); a.actUntil = tick + 2; }
    return;
  }
  if (p.way === 'deck') {
    if (to || a.act === 'climb') {      // round the post to where the rope begins, or to the side it climbs down
      const want = to ? Math.atan2(to.y - at.y, to.x - at.x) : Math.atan2(a.ty - at.y, a.tx - at.x), off = angDiff(p.turn, want), most = Math.min(0.34, k.pace * pace * 3.2 / Math.max(0.2, seatAt(at.rim, k)));
      p.turn = angDiff(0, p.turn + clamp(off, -most, most));
      if (Math.abs(off) <= most + 1e-6) { p.way = to ? 'rope' : 'down'; p.d = to ? seatAt(at.rim, k) : 1; return; }
    } else jostle(a, p, k, at, on);
    seat(s, a, p, k, at, to);
  } else if (to) {
    const len = far(to.x - at.x, to.y - at.y), end = len - seatAt(to.rim, k);
    if (a.act === 'swing') {
      let ahead = Infinity;
      for (const b of on) { const q = b.aloft!; if (q.way === 'rope' && q.at === p.at && q.to === p.to && q.d > p.d) ahead = Math.min(ahead, q.d - p.d); }
      // Macaques leap onto the destination deck. A binturong takes its time on both transfers.
      const quick = k.style === 'balance' ? .56 + .44 * freeAt(p.d, len, seatAt(at.rim, k), len - end)
        : k.style === 'run' && end - p.d < 0.7 ? 1.5 : 1;
      p.d += k.pace * pace * quick * clamp((ahead - GAP * 0.6) / (GAP * 0.4), 0, 1);
      if (p.halt && p.d >= p.halt && !on.some(b => b.aloft!.way === 'rope' && ropeOf(net, b.aloft!.at, b.aloft!.to) === ropeOf(net, p.at, p.to))) { p.d = p.halt; p.halt = p.goal = 0; dangle(s, a, k); }
      if (p.d >= end) { arrive(s, a, sp, k, r, net, to, at, on); return; }
    }
    seat(s, a, p, k, at, to);
  }
  // What it was doing is over, or it is called away from it.
  const called = (tick + a.id) % 8 === 4 && a.plan !== 'down' && a.plan !== 'feed' && a.act !== 'swing' && starved(s, a) && served(s, a);
  if (a.actUntil <= tick || called) ponder(s, a, sp, k, r, net, at, to, on);
}
/** Two on a deck make room for each other, and nobody sits with a rope in its face. */
function jostle(a: Animal, p: Aloft, k: Knack, at: Stop, on: readonly Animal[]): void {
  for (const b of on) {
    const q = b.aloft!; if (q.at !== at.id || q.way === 'rope') continue;
    const need = 2 * Math.asin(Math.min(1, (k.seat + KNACKS[b.species as keyof typeof KNACKS].seat) / 2 / seatAt(at.rim, k))), off = angDiff(q.turn, p.turn);
    if (Math.abs(off) < need) p.turn = angDiff(0, p.turn + (off > 0 || (off === 0 && a.id > b.id) ? 1 : -1) * Math.min(0.09, (need - Math.abs(off)) / 2 + 0.004));
  }
  if (!at.to.length) return;
  const clear = 0.35 + 2 * k.seat, ropes = at.to.map(q => Math.atan2(q.y - at.y, q.x - at.x)).sort((m, n) => m - n); if (ropes.every(r => Math.abs(angDiff(r, p.turn)) >= clear)) return;
  // The nearest gap between two ropes that is wide enough, or else the middle of the widest.
  let to = p.turn, least = Infinity;
  for (let i = 0; i < ropes.length; i++) {
    const lo = ropes[i], wide = i + 1 < ropes.length ? ropes[i + 1] - lo : ropes[0] + Math.PI * 2 - lo, half = wide / 2, mid = lo + half, slack = Math.max(0, half - clear), off = angDiff(mid, p.turn), spot = mid + clamp(off, -slack, slack), cost = Math.abs(angDiff(p.turn, spot)) + Math.max(0, clear - half) * 20;
    if (cost < least) { least = cost; to = spot; }
  }
  p.turn = angDiff(0, p.turn + clamp(angDiff(p.turn, to), -0.05, 0.05));
}
function arrive(s: Sim, a: Animal, sp: SpeciesDef, k: Knack, r: Region, net: Net, here: Stop, from: Stop, on: readonly Animal[]): void {
  const p = a.aloft!, goal = p.goal;
  Object.assign(p, { way: 'deck', at: here.id, to: 0, d: 0, turn: Math.atan2(from.y - here.y, from.x - here.x), goal: 0, halt: 0 });
  seat(s, a, p, k, here, undefined);
  const called = a.plan !== 'feed' && a.plan !== 'down' && starved(s, a) && served(s, a);      // a long trip is cut short for dinner
  if (goal && goal !== here.id && !called && depart(s, a, net, here, goal, k, on)) return;
  if (a.plan === 'down' && descend(s, a, sp, r, here)) return;
  const brief = called || a.plan === 'feed'; settle(s, a, 'idle', brief ? 2 : 10, brief ? 5 : 34);
}
/** Hang about on a rope. */
function dangle(s: Sim, a: Animal, k: Knack): void {
  const st = s.state, sleepy = k.style === 'crawl' ? Math.max(0, 100 - a.energy) / 8 : Math.max(0, 62 - a.energy) / 24, roll = rand(st) * (4 + sleepy), slow = k.style === 'crawl' ? 2.4 : 1;
  if (roll > 4) settle(s, a, 'sleep', 180, 380);
  else if (roll < 1.7) settle(s, a, 'eat', 60 * slow, 130 * slow);
  else if (roll < 2.7) settle(s, a, 'sit', 50 * slow, 120 * slow);
  else if (roll < 3.2) settle(s, a, 'groom', 40 * slow, 80 * slow);
  else settle(s, a, 'idle', 30 * slow, 80 * slow);
}

/** What next? On a rope: stay, or go on to one of its ends. On a deck: anywhere the ropes lead, a rest, a song, or down. */
function ponder(s: Sim, a: Animal, sp: SpeciesDef, k: Knack, r: Region, net: Net, at: Stop, to: Stop | undefined, on: readonly Animal[]): void {
  const st = s.state, p = a.aloft!, young = !grown(s, a), old = yearsOld(s, a) > sp.lifespan * 0.8, scared = a.composure < HIDE_BELOW || (a.plan === 'hide' && a.composure < SETTLED_AT);
  const cold = season(s) === 'winter' && st.climate !== 'tropical' && !sp.coldHardy && r.dens.length > 0 && a.energy < 80;
  const eats = served(s, a) && (starved(s, a) || (!scared && (a.hunger < Math.max(PECKISH, 35 + haul(s, a)) || (a.hunger > HUNGRY && hungry(s, a)))));
  // There is dinner in the basket of a tower, for those whose ropes lead to one. The others have to go down for theirs.
  const table = eats && !a.sick && !cold ? [at, ...reachable(at)].filter(q => q.table && (q === at || a.hunger >= 25)).sort((m, n) => miles(at, m) - miles(at, n) || m.id - n.id)[0] : undefined;
  if (table) a.plan = 'feed'; else if (a.sick || cold || eats) a.plan = 'down'; else if (a.plan === 'feed') a.plan = null;
  if (p.way === 'rope' && to) {
    if (a.plan !== 'down' && !table && !scared && chance(st, k.style === 'crawl' ? 0.6 : 0.4)) { dangle(s, a, k); return; }
    // On to one end or the other. Nobody else is on this rope, or it would not have stopped here.
    const len = far(to.x - at.x, to.y - at.y), back = table ? p.d + miles(at, table) < len - p.d + miles(to, table) : a.plan === 'down' ? p.d < len / 2 : chance(st, 0.35);
    if (back) { Object.assign(p, { at: to.id, to: at.id, d: len - p.d }); a.heading = angDiff(0, a.heading); }
    p.goal = table?.id ?? p.to; p.halt = 0; a.act = 'swing'; a.actUntil = st.tick + 9999; return;
  }
  if (table === at) {
    const ex = s.d.byId.exhibit(a.exhibit)!, bite = Math.min(1, ex.food); ex.food -= bite; a.hunger = Math.min(100, a.hunger + 50 * bite); settle(s, a, 'eat', 45, 80); return;
  }
  if (table) { if (!depart(s, a, net, at, table.id, k, on)) settle(s, a, 'idle', 8, 20); a.plan = 'feed'; return; }
  if (a.plan === 'down') {
    // With somewhere better to climb down, and time, it goes there first.
    if (!cold && a.hunger >= 30 && !a.sick) { const near = nearestTable(s, a, sp, r, net, at); if (near !== at.id && depart(s, a, net, at, near, k, on)) return; }
    if (descend(s, a, sp, r, at)) return;
    const ways = reachable(at).filter(q => feet(s, q, r).length); for (const q of ways) if (depart(s, a, net, at, q.id, k, on)) return;
    // Water or rocks all round every post: it drops down where it is, rather than starve up there.
    if (!ways.length && !feet(s, at, r).length) { letGo(s, a); return; }
    settle(s, a, 'idle', 10, 24); a.plan = 'down'; return;
  }
  const places = reachable(at), kin = on.filter(b => b.species === a.species), beside = kin.filter(b => b.aloft!.way === 'deck' && b.aloft!.at === at.id && !b.aloft!.to && b.act !== 'sleep');
  if (scared) {        // off to the far end of the ropes, and very still when it is there
    const quiet = [at, ...places].map(q => ({ q, v: Math.min(...s.state.guests.map(g => far(g.x - q.x, g.y - q.y)), 40) })).sort((m, n) => n.v - m.v || m.q.id - n.q.id)[0].q;
    a.plan = 'hide'; if (quiet !== at && depart(s, a, net, at, quiet.id, k, on)) { a.plan = 'hide'; return; }
    settle(s, a, a.composure < PACE_BELOW ? 'hide' : 'idle', 40, 90); a.plan = 'hide'; return;
  }
  a.plan = null;
  const lively = (young ? 1.6 : 1) * (old ? 0.5 : 1) * (a.happiness > 45 ? 1 : 0.6) * (k.style === 'crawl' ? 0.55 : 1), voice = young ? 0 : sp.id==='black_howler' ? 1.8 : sp.id === 'siamang' ? 1.5 : sp.id === 'two_toed_sloth' ? 0 : 0.45;
  const free = at.to.filter(q => clearRope(net, a, at, q, k, on) && !on.some(b => b.aloft!.way === 'rope' && ropeOf(net, b.aloft!.at, b.aloft!.to) === ropeOf(net, at.id, q.id)));
  const options: [number, () => boolean][] = [
    // The more there is to reach, the more they travel. A family keeps together.
    [places.length ? (2.4 + 0.8 * Math.min(6, places.length)) * lively : 0, () => {
      const lead = sp.groupMin > 1 && kin.length && chance(st, 0.6) ? pick(st, kin).aloft! : null, want = lead ? lead.goal || lead.to || lead.at : 0;
      return (!!want && want !== at.id && depart(s, a, net, at, want, k, on)) || depart(s, a, net, at, pick(st, places).id, k, on);
    }],
    [free.length ? k.dangle * (young ? 1.3 : 1) : 0, () => { const q = pick(st, free), len = far(q.x - at.x, q.y - at.y), lo = at.rim + 0.5, hi = len - q.rim - 0.5; return hi > lo && depart(s, a, net, at, q.id, k, on, lo + rand(st) * (hi - lo)); }],
    [sp.id==='black_howler'?4.2:1.5, () => { settle(s, a, 'sit', 70, sp.id==='black_howler'?320:190); return true; }],
    [1.3, () => { settle(s, a, 'eat', 60, 130); return true; }],
    [1.1, () => { settle(s, a, 'groom', 50, 120); return true; }],
    [0.7, () => { settle(s, a, 'idle', 25, 70); return true; }],
    [voice, () => { sing(s, a, kin); return true; }],
    [beside.length ? 1.2 : 0, () => { const b = pick(st, beside); settle(s, a, 'social', 50, 110, b.x, b.y); if (b.act === 'idle' || b.act === 'sit') settle(s, b, chance(st, 0.6) ? 'groom' : 'social', 50, 100, a.x, a.y); return true; }],
    [Math.max(0, (k.style === 'crawl' ? 90 : 66) - a.energy) / 7, () => { settle(s, a, 'sleep', 180, 380); return true; }],
    [(places.length ? 0.22 : 0.9) + (r.toys.length > 1 ? 0.15 : 0) + (r.shore.length && sp.water === 'drink' ? 0.3 : 0), () => { a.plan = 'down'; return descend(s, a, sp, r, at); }],
  ];
  const sum = options.reduce((n, o) => n + o[0], 0);
  for (let i = 0; i < 3; i++) { let roll = rand(st) * sum; const o = options.find(q => (roll -= q[0]) < 0) ?? options[2]; if (o[1]()) return; }
  a.plan = null; settle(s, a, 'idle', 15, 40);
}
/** A pair sings together: whoever is resting within earshot joins in. */
function sing(s: Sim, a: Animal, kin: readonly Animal[]): void {
  settle(s, a, 'roar', 70, 130);
  for (const b of kin) if ((b.act === 'idle' || b.act === 'sit' || b.act === 'groom') && b.plan !== 'down' && grown(s, b) && chance(s.state, a.species === 'siamang' ? 0.85 : a.species==='black_howler'?.72:0.4)) settle(s, b, 'roar', 60, 120, a.x, a.y);
}
/** The post from which the way to the food is shortest, counting the ropes to it as half a walk. */
function nearestTable(s: Sim, a: Animal, sp: SpeciesDef, r: Region, net: Net, at: Stop): number {
  if (!served(s, a)) return at.id;
  const food = s.d.byId.exhibit(a.exhibit)!.foodAt, mask = maskFor(sp, false), walk = (q: Stop) => Math.min(...feet(s, q, r).map(f => walkTo(s, tileAt(s, f.x, f.y), food, mask)), 999);
  let best = at, least = walk(at) - 1.5;
  for (const q of reachable(at)) { const v = walk(q) + 0.5 * far(q.x - at.x, q.y - at.y); if (v < least) { least = v; best = q; } }
  return best.id;
}
