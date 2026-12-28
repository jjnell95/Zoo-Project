import { patrolFor } from './path-patrol.ts';
import { fieldSpot, labBench, prehistoricSite } from './paleontology.ts';
import { beachAccess, beachIssue, pinniped } from './coastal.ts';
// The work list: what needs doing, how badly, and who may do it.
import type { Animal, Building, Exhibit, GuestGroup, Sim, Staff, StaffRole } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { dist, edgeMid, edgeTiles, footprint, tx, ty } from '../core/grid.ts';
import { barrierDef, stepOpen, viewSpotInfo } from './paths.ts';
import { type Fallen, gaps, onTheMend, priceOf } from './ruins.ts';
import { type Dropping, lies } from './waste.ts';
import { gateTiles } from './staff-nav.ts';
import { due, stations } from './feedings.ts';
import { forecast } from './suitability.ts';

export type Task = Staff['task']['type'];
/** x,y is where the trouble is, for judging distance. */
export interface Job { type: Task; id: number; tile: number; score: number; x: number; y: number }

const PER_TILE = 1.4;               // urgency given up for each tile of walking
export const MEND_BELOW = 72;       // barrier condition, 0..100
const ASK_AGAIN = 60;               // ticks before looking again for an exhibit to suit a homeless animal
const CHECK_UP = 200;               // ticks before a vet looks again at an animal that is frail rather than ill
const EMPTY_ABOVE = 50, CLEAN_ABOVE = 26, WATER_BELOW = 80;
// Allow time to swim to the work site and back before dirt affects animal care.
const TANK_CLEAN_ABOVE = 18;

/** Everything about the zoo's animals that staff care about, gathered once a tick at most. */
interface Rounds {
  tick: number; edits: number;
  herd: Map<number, { n: number; hunger: number; hungriest: number; force: number }>;
  loose: Animal[]; ill: Animal[];
  waste?: Dropping[]; dirty?: Set<number>;
  litter: number[] | null; worn: number[] | null; down: Fallen[] | null;
  bins?: Building[]; crowd?: Map<number, GuestGroup[]>;
}
const cache = new WeakMap<Sim, Rounds>();
export function rounds(s: Sim): Rounds {
  let r = cache.get(s);
  if (r && r.tick === s.state.tick && r.edits === s.edits) return r;
  r = { tick: s.state.tick, edits: s.edits, herd: new Map(), loose: [], ill: [], litter: null, worn: null, down: null };
  for (const a of s.state.animals) {
    if (!a.exhibit) { r.loose.push(a); continue; }
    if (a.sick || (a.health < 45 && s.state.tick - (a.treated ?? -CHECK_UP) >= CHECK_UP)) r.ill.push(a);
    const h = r.herd.get(a.exhibit);
    const force = SPECIES[a.species].force;
    if (h) {
      h.n++; h.hunger += a.hunger;
      h.hungriest = Math.min(h.hungriest, a.hunger);
      h.force = Math.max(h.force, force);
    } else r.herd.set(a.exhibit, { n: 1, hunger: a.hunger, hungriest: a.hunger, force });
  }
  cache.set(s, r);
  return r;
}

const MARGIN = 4;                   // points of condition to keep in hand over what a resident could push through
/** Condition at which the strongest animal behind a section could break it, 0 when it never could or always can. */
function givesAt(s: Sim, edge: number): number {
  const w = s.state.world, herd = rounds(s).herd, push = Math.max(...edgeTiles(w, edge).map(t => (t < 0 ? 0 : herd.get(s.d.exhibitAt[t])?.force ?? 0)));
  const at = (100 * push) / (barrierDef(w.barrier[edge])?.strength ?? 100);
  return at < 100 ? at : 0;
}
/** Condition below which a section is due for mending. */
export const mendBelow = (s: Sim, edge: number): number => Math.min(99, Math.max(MEND_BELOW, givesAt(s, edge) + MARGIN));

/** Meals a keeper likes to leave on hand: enough for everybody and some for tomorrow. */
export const larder = (n: number) => 1 + n * 2.4;

const refillAt = (n: number) => n * 1.15;
// Even one dropping needs a visit. Shovelling replaces the waste list,
// so refresh the index after each pickup, including within the same tick.
function needsCleaning(s: Sim, e: Exhibit): boolean {
  if (e.tank) return e.dirt > TANK_CLEAN_ABOVE;
  if (e.dirt > CLEAN_ABOVE) return true;
  const waste = s.state.waste;
  if (!waste?.length) return false;
  const r = rounds(s);
  if (!r.dirty || r.waste !== waste) {
    r.waste = waste;
    r.dirty = new Set(waste.map(p => lies(s, p)));
  }
  return r.dirty.has(e.id);
}

/** Working from the gate or inside it. Tanks are served from the rim. */
export function workTile(s: Sim, e: Exhibit, inner: number): number {
  const g = gateTiles(s, e);
  return e.tank ? g.out : inner >= 0 ? inner : g.in;
}
const mid = (s: Sim, tile: number) => ({ x: tx(s.state.world, tile) + 0.5, y: ty(s.state.world, tile) + 0.5 });

/** Jobs open to this person, most pressing first. Work somebody else has taken is left out. */
export function jobsFor(s: Sim, p: Staff): Job[] {
  const st = s.state, w = st.world, r = rounds(s), out: Job[] = [], taken: Partial<Record<Task, Set<number>>> = {}, sweeping: number[] = [], mending: { x: number; y: number }[] = [];
  // Recheck reservations on each dispatch. A colleague may have claimed a job this tick.
  for (const o of st.staff) {
    const { type, tile, id } = o.task;
    if (o === p || o.dive?.served || type === 'none' || type === 'patrol' || (o.role !== p.role && type !== 'capture')) continue;
    (taken[type] ??= new Set()).add(id);
    if (type === 'sweep' || type === 'empty') sweeping.push(tile);
    if (type === 'repair') mending.push(edgeMid(w, id));
  }
  const assigned = p.assigned.map(id => s.d.byId.exhibit(id)).filter((e): e is Exhibit => !!e), roams = assigned.length === 0;
  const mine = (id: number) => roams || p.assigned.includes(id);
  const add = (type: Task, id: number, tile: number, urgency: number, at: { x: number; y: number }, travelCap = Infinity) => {
    if (tile < 0 || taken[type]?.has(id)) return;
    out.push({ type, id, tile, score: urgency - Math.min(travelCap, PER_TILE * dist(p.x, p.y, at.x, at.y)), x: at.x, y: at.y });
  };
  const near = (x: number, y: number) => roams || assigned.some(e => e.tiles.some(t => Math.abs(tx(w, t) - x) < 7 && Math.abs(ty(w, t) - y) < 7));

  if (p.role === 'keeper' || p.role === 'aquarist') {
    for (const e of st.exhibits) {
      if (e.tank !== (p.role === 'aquarist') || !mine(e.id)) continue;
      const h = r.herd.get(e.id), door = gateTiles(s, e), at = mid(s, door.out >= 0 ? door.out : e.tiles[0]), from = door.out >= 0 ? door.out : e.tiles[0];
      // Limit the travel penalty so a remote empty trough stays ahead
      // of routine top-ups. Check individuals when food is scarce.
      if (h && e.food < refillAt(h.n)) {
        const tile = workTile(s, e, e.foodAt);
        const fullness = e.food < 1 ? h.hungriest : h.hunger / h.n;
        const urgency = 52 + 60 * (1 - e.food / refillAt(h.n)) + Math.max(0, 60 - fullness) * 1.2;
        add('feed', e.id, tile >= 0 ? tile : from, urgency, at, 30);
      }
      if (needsCleaning(s, e)) {
        const tile = workTile(s, e, door.in);
        add('clean', e.id, tile >= 0 ? tile : from, e.dirt * (h ? 0.85 : 0.35), at, 30);
      }
      if (e.tank && e.waterQuality < WATER_BELOW) add('filter', e.id, from, (100 - e.waterQuality) * (h ? 1.1 : 0.4), at, 30);
    }
  }
  if (p.role === 'keeper' || p.role === 'aquarist' || p.role === 'vet') for (const a of r.loose) {
    const { danger, water } = SPECIES[a.species];
    if (p.role !== 'vet' && danger > 0 || p.role === 'aquarist' && water !== 'aquatic') continue;
    // An animal with nowhere to go still has to be put to sleep if it bites. After that it can wait.
    if (!homeFor(s, a) && (danger < 1 || a.sedated > st.tick)) continue;
    // A stray can keep walking away faster than a keeper finishes the rounds. Even across a
    // large park, bring it back ahead of routine refills. An unfed, starving herd still comes first.
    const priority = 145 + 35 * danger + (p.role === 'vet' ? 15 : 0);
    add('capture', a.id, tileUnder(s, a), priority, a, 30);
  }
  if (p.role === 'vet') for (const a of r.ill) if (mine(a.exhibit) && (a.sick || a.treated !== st.tick)) add('heal', a.id, tileUnder(s, a), 70 + (100 - a.health) * 0.4 + (a.sick ? 10 : 0), a);
  if (p.role === 'groundskeeper') {
    const area=patrolFor(s,p)?.zone;
    r.bins ??= st.buildings.filter(b => BUILDINGS[b.def].role === 'bin');
    // One visit takes care of a bin and the litter on the same tile.
    for (const b of r.bins) {
      const tile = b.y * w.w + b.x;
      if (b.litterLoad > EMPTY_ABOVE && !sweeping.includes(tile) && (area ? area.has(tile) : near(b.x,b.y)))
        add('empty', b.id, tile, b.litterLoad * 0.75, { x: b.x + 0.5, y: b.y + 0.5 });
    }
    // Even one wrapper appears in Cleanliness. Leave light litter on
    // the work list, behind spills, busy cans and urgent repairs.
    if (!r.litter) {
      r.litter = [];
      for (let i = 0; i < w.litter.length; i++) if (w.litter[i] && w.path[i]) r.litter.push(i);
    }
    for (const i of r.litter) {
      if (!w.litter[i]) continue; // Already swept since the list was made.
      const at = mid(s, i);
      if (!(area ? area.has(i) : near(at.x, at.y))) continue;
      if (sweeping.some(o => o === i || stepOpen(s,o,i))) continue;
      add('sweep', i, i, 26 + w.litter[i] * 0.22, at);
    }
    // A gap in the line comes before everything. Whoever is nearest goes, whatever they are assigned to.
    r.down ??= gaps(s);
    for (const f of r.down) {
      if (w.barrier[f.edge] || !(st.freeBuild || st.money >= priceOf(f))) continue;
      const [a, b] = edgeTiles(w, f.edge), m = edgeMid(w, f.edge), within = st.ruins?.some(q => q.exhibit.tiles.includes(a));
      if (!mending.some(o => apart(o, m) < 3)) add('repair', f.edge, within && b >= 0 ? b : a >= 0 ? a : b, 160, m);
    }
    if (!r.worn) { r.worn = []; for (let e = 0; e < w.barrier.length; e++) if (w.barrier[e] && w.barrierCond[e] < 99 && w.barrierCond[e] < mendBelow(s, e)) r.worn.push(e); }
    for (const e of r.worn) {
      if (w.barrierCond[e] >= mendBelow(s, e)) continue;
      const m = edgeMid(w, e), gives = givesAt(s, e), [a, b] = edgeTiles(w, e), ea = a < 0 ? 0 : s.d.exhibitAt[a], eb = b < 0 ? 0 : s.d.exhibitAt[b];
      if (!roams && !(p.assigned.includes(ea) || p.assigned.includes(eb))) continue;
      if (mending.some(o => apart(o, m) < 3)) continue;      // one pair of hands does the whole stretch
      // Stand on the guests' side where there is one.
      add('repair', e, a >= 0 && !ea ? a : b >= 0 && !eb ? b : Math.max(a, b), Math.max((100 - w.barrierCond[e]) * 0.8 + (r.herd.has(ea) || r.herd.has(eb) ? 14 : 0), !gives ? 0 : w.barrierCond[e] <= gives + 1 ? 120 : w.barrierCond[e] < gives + MARGIN ? 70 : 0), m);
    }
  }
  if (p.role === 'paleontologist') {
    const inUse = new Set(st.staff.filter(q => q !== p && q.task.type === 'prepare').map(q => q.task.tile));
    for (const dig of st.expeditions) if (!dig.preparedBy) {
      for (const lab of st.buildings) {
        const t = labBench(s,lab);
        if (t >= 0 && !inUse.has(t)) add('prepare',dig.id,t,155,mid(s,t),60);
      }
    }
    for (const e of st.exhibits) {
      if (!mine(e.id) || !r.herd.has(e.id) || taken.observe?.has(e.id) || !prehistoricSite(s,e)) continue;
      const v = fieldSpot(s,e);
      if (v) add('observe',e.id,v.tile,e.fieldNote ? 28 : 43,v,24);
    }
  }
  if (p.role === 'educator') {
    for (const b of stations(s)) {
      const f = b.feeding;
      if (b.open && f?.exhibit && f.tile >= 0 && due(s, f) && mine(f.exhibit) && r.herd.has(f.exhibit))
        add('talk', f.exhibit, f.tile, 230, mid(s, f.tile));
    }
    if (!r.crowd) {
      r.crowd = new Map();
      for (const g of st.guests) if (g.state === 'view') { const l = r.crowd.get(g.goal.id); if (l) l.push(g); else r.crowd.set(g.goal.id, [g]); }
    }
    const crowd = r.crowd;
    for (const e of st.exhibits) {
      const there = crowd.get(e.id), n = there?.length ?? 0;
      if (!there || n < 2 || !mine(e.id) || !r.herd.has(e.id) || taken.talk?.has(e.id)) continue;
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
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const tileUnder = (s: Sim, a: Animal) => { const w = s.state.world; return Math.min(w.h - 1, Math.max(0, Math.floor(a.y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(a.x))); };

/** The exhibit an animal belongs in: the one it came from, else one that holds its kind, else the best one that is empty or has company it likes. */
export function homeFor(s: Sim, a: Animal, note = true): Exhibit | null {
  const def = SPECIES[a.species], fits = (e: Exhibit) => e.tank === (def.water === 'aquatic') ||
    !e.tank&&pinniped(a.species)&&!beachIssue(beachAccess(s,e));
  const safe = (e: Exhibit) => s.state.animals.every(o => o.exhibit !== e.id || o.species === a.species || !(def.prey.includes(o.species) || SPECIES[o.species].prey.includes(a.species)));
  const old = a.home ? s.d.byId.exhibit(a.home) : undefined;
  if (old && fits(old) && safe(old)) return old;
  if (!old && onTheMend(s, a)) return null;           // its own exhibit will be whole again before the day is out
  const kin = s.state.exhibits.find(e => fits(e) && safe(e) && s.state.animals.some(o => o.exhibit === e.id && o.species === a.species));
  if (kin) return kin;
  // Judging every exhibit takes a while, so a fruitless search is not repeated at once.
  if (a.homeless !== undefined && s.state.tick - a.homeless < ASK_AGAIN) return null;
  // Strangers are only put in with animals they are known to get along with. Failing that an empty exhibit has to do.
  const welcome = (e: Exhibit) => s.d.animalsIn(e.id).every(o => def.mixes.includes(o.species) || SPECIES[o.species].mixes.includes(a.species));
  let best: Exhibit | null = null, top = 34;
  for (const e of s.state.exhibits) {
    if (!fits(e) || !welcome(e)) continue;
    const v = forecast(s, e.id, a.species, 1).score;
    if (v > top) { top = v; best = e; }
  }
  if (!note) return best;                              // somebody only asking: the animal is left as it was
  if (best) delete a.homeless; else a.homeless = s.state.tick;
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

/* ------------------------------------------------------------------ is anybody coming? */
export type Need = 'feed' | 'clean' | 'filter' | 'heal' | 'capture';
/** How one piece of work stands, read from the staff as they are this tick. `role` is whose work it is.
 *  none: nobody with that job works here. working, coming: `who` has taken it. unassigned: they are all kept to other exhibits.
 *  done: it is not on the work list. nowhere: a loose animal with no exhibit to be taken to. blocked: `who` found no way there.
 *  soon: `who` is free and will see it at the next look round. busy: `who` has other work to finish first. */
export interface Help { state: 'none' | 'working' | 'coming' | 'unassigned' | 'done' | 'nowhere' | 'blocked' | 'soon' | 'busy'; role: StaffRole; who?: Staff }
/** Does this person look after that exhibit? Somebody with no exhibits of their own goes wherever they are needed. */
export const serves = (p: Staff, exhibit: number) => !p.assigned.length || p.assigned.includes(exhibit);
/** Whether help is coming, by the same rules jobsFor() hands out the work. It only reads, so anybody may ask at any time.
 *  `id` is the exhibit for feed, clean and filter, and the animal for heal and capture. */
export function helpFor(s: Sim, need: Need, id: number): Help {
  const st = s.state, now = st.tick, a = need === 'heal' || need === 'capture' ? s.d.byId.animal(id) : undefined, sp = a && SPECIES[a.species];
  const e = s.d.byId.exhibit(a ? a.exhibit : need === 'heal' || need === 'capture' ? 0 : id);
  const role: StaffRole = need === 'heal' ? 'vet' : need === 'capture' ? (sp && sp.danger > 0 ? 'vet' : 'keeper') : e?.tank ? 'aquarist' : 'keeper';
  const can = (p: Staff) => need === 'capture' ? p.role === 'vet' || (!!sp && !(sp.danger > 0) && (p.role === 'keeper' || (p.role === 'aquarist' && sp.water === 'aquatic'))) : p.role === role;
  const able = st.staff.filter(can);
  if (!able.length) return { state: 'none', role };
  const on = able.find(p => p.task.type === need && p.task.id === id && !p.dive?.served);
  if (on) return { state: on.state === 'work' || (need === 'capture' && on.duty?.carry === id) ? 'working' : 'coming', role, who: on };
  const mine = need === 'capture' || !e ? able : able.filter(p => serves(p, e.id));
  if (!mine.length) return { state: 'unassigned', role };
  let open = false;
  if (need === 'capture') open = !!a && !a.exhibit && (!!homeFor(s, a, false) || (sp!.danger >= 1 && a.sedated <= now));
  else if (need === 'heal') open = !!a && !!e && (!!a.sick || (a.health < 45 && now - (a.treated ?? -CHECK_UP) >= CHECK_UP));
  else if (e) { const n = s.d.animalsIn(e.id).length; open = need === 'feed' ? n > 0 && e.food < refillAt(n) : need === 'clean' ? needsCleaning(s, e) : e.tank && e.waterQuality < WATER_BELOW; }
  if (!open) return { state: need === 'capture' && a && !a.exhibit ? 'nowhere' : 'done', role };
  const key = `${need}:${id}`, free = mine.filter(p => !(p.duty && now < p.duty.skipTo && p.duty.skip.includes(key)));
  if (!free.length) return { state: 'blocked', role, who: mine[0] };
  // "Soon" is a promise: make it only when this is the very job a free person would set out for next, not just one on their list.
  const next = (p: Staff) => jobsFor(s, p).find(j => !(p.duty && now < p.duty.skipTo && p.duty.skip.includes(`${j.type}:${j.id}`)) && !(j.type === 'talk' && j.score < 0));
  const idle = free.find(p => { if (p.task.type !== 'none' && p.task.type !== 'patrol') return false; const j = next(p); return !!j && j.type === need && j.id === id; });
  return idle ? { state: 'soon', role, who: idle } : { state: 'busy', role, who: free[0] };
}
/** Each job in plain words, for a sentence. */
export const JOB: Record<StaffRole, string> = { keeper: 'zookeeper', aquarist: 'marine biologist', paleontologist: 'paleontologist', vet: 'veterinarian', groundskeeper: 'maintenance worker', educator: 'tour guide' };
/** The same in words, to follow the sentence that names the trouble: who is seeing to it, or what the player has to do. '' when there is nothing to add.
 *  `them` stands for whoever is hungry when the need is an exhibit's. `brief` leaves out what a button beside the words already says: hire, assign. */
export function helpSays(s: Sim, need: Need, id: number, them = 'them', h: Help = helpFor(s, need, id), brief = false): string {
  const a = need === 'heal' || need === 'capture' ? s.d.byId.animal(id) : undefined, e = s.d.byId.exhibit(a ? a.exhibit : id), job = JOB[h.role], who = h.who?.name ?? `Your ${job}`;
  const obj = a ? (a.sex === 'm' ? 'him' : 'her') : them, place = need === 'capture' ? a?.name : e?.name;
  switch (h.state) {
    case 'none': return brief ? '' : need === 'feed' ? `Hire a ${job} to feed ${obj}.` : need !== 'capture' ? `Hire a ${job}.` : h.role === 'vet' ? 'Hire a veterinarian, quick!' : `Hire a ${job} to bring ${obj} back.`;
    case 'unassigned': return `No ${job} looks after ${e?.name ?? 'this exhibit'}.${brief ? '' : ' Assign one to it.'}`;
    case 'nowhere': return a && onTheMend(s, a) ? `${a.sex === 'm' ? 'His' : 'Her'} exhibit is being fixed first.` : `There is no exhibit for ${obj} to go to.`;
    case 'done': return need === 'feed' && e && e.food > 0.05 ? `There is food in ${e.name} now.` : '';
    case 'blocked': return `${who} cannot find a way to ${place ?? 'get there'}.`;
    case 'busy': return need === 'heal' || need === 'capture' ? `${who} is busy and will come after that.` : `${who} is busy with other work. Hire another ${job} to help.`;
    case 'soon': return need === 'feed' ? `${who} will bring food soon.` : need === 'clean' ? `${who} will clean it soon.` : need === 'filter' ? `${who} will clear the water soon.` : need === 'heal' ? `${who} will come soon.` : `${who} will come for ${obj} soon.`;
    case 'coming': return need === 'feed' ? `${who} is on the way with food.` : need === 'clean' ? `${who} is on the way to clean it.` : need === 'filter' ? `${who} is on the way to clear the water.` : `${who} is on the way.`;
    case 'working': return need === 'feed' ? `${who} is putting out food now.` : need === 'clean' ? `${who} is cleaning it now.` : need === 'filter' ? `${who} is clearing the water now.` : need === 'heal' ? `${who} is treating ${obj} now.` : `${who} is bringing ${obj} back now.`;
  }
}
