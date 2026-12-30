import { patrolFor } from './path-patrol.ts';
import { fieldSpot, labBench, prehistoricSite } from './paleontology.ts';
import { beachAccess, beachIssue, pinniped } from './coastal.ts';
// The work list: what needs doing, how badly, and who may do it.
import type { Animal, Building, Exhibit, GuestGroup, Sim, Staff, StaffRole } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { dist, edgeInfo, edgeMid, edgeTiles, footprint, tx, ty } from '../core/grid.ts';
import { barrierDef, stepOpen, viewSpotInfo } from './paths.ts';
import { type Fallen, gaps, onTheMend, priceOf } from './ruins.ts';
import { type Dropping, lies } from './waste.ts';
import { gateTiles, standable } from './staff-nav.ts';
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
  tick: number; edits: number; barriers: number;
  herd: Map<number, { n: number; hunger: number; hungriest: number; force: number }>;
  loose: Animal[];
  crew?:{count:number;byRole:Partial<Record<StaffRole,Staff[]>>};
  land?:Exhibit[]; tanks?:Exhibit[];
  waste?: Dropping[]; dirty?: Set<number>;
  litter: number[] | null; worn: WornPanel[] | null; down: Fallen[] | null;
  bins?: Building[]; crowd?: Map<number, GuestGroup[]>;
}
const cache = new WeakMap<Sim, Rounds>();
export function rounds(s: Sim): Rounds {
  let r = cache.get(s);
  if (r && r.tick === s.state.tick && r.edits === s.edits && r.barriers === s.d.versions.barriers) return r;
  r = { tick: s.state.tick, edits: s.edits, barriers: s.d.versions.barriers, herd: new Map(), loose: [], litter: null, worn: null, down: null };
  for (const a of s.state.animals) {
    if (!a.exhibit) { r.loose.push(a); continue; }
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

/** Index only the stable role membership. Task, assignment, route and
 * patient data must remain live when colleagues take work in this tick. */
export function coworkers(s:Sim,role:StaffRole,r=rounds(s)):readonly Staff[] {
  const staff=s.state.staff;
  if(!r.crew || r.crew.count!==staff.length) {
    const byRole:Partial<Record<StaffRole,Staff[]>>={};
    for(const p of staff) (byRole[p.role]??=[]).push(p);
    r.crew={count:staff.length,byRole};
  }
  return r.crew.byRole[role]??[];
}

// Even across a large park, a breach outranks an imminent failure (120),
// and an imminent failure outranks the highest routine score (82).
const URGENT_TRAVEL = 35;
// One animal impact can remove four points. Call for preventive
// work before a single hit can reach the one-point danger band.
const IMPACT = 4, MARGIN = IMPACT + 2;
/** The panel still has its four-point safety reserve. Let the crew get
 * ahead of wear without showing this as an overdue repair. */
export function isPreventiveRepair(w:Sim['state']['world'],p:WornPanel){
  return w.barrierCond[p.edge]>=Math.max(MEND_BELOW,p.gives+IMPACT);
}
/** Condition at which the strongest animal behind a section could break it, 0 when it never could or always can. */
function givesAt(s: Sim, edge: number): number {
  const w = s.state.world, herd = rounds(s).herd, push = Math.max(...edgeTiles(w, edge).map(t => (t < 0 ? 0 : herd.get(s.d.exhibitAt[t])?.force ?? 0)));
  const at = (100 * push) / (barrierDef(w.barrier[edge])?.strength ?? 100);
  // At equal strength a sound panel holds, but the very first wear matters.
  return at <= 100 ? at : 0;
}
/** Condition below which a section is due for mending. */
export const mendBelow = (s: Sim, edge: number): number => Math.min(100, Math.max(MEND_BELOW, givesAt(s, edge) + MARGIN));

/** A single visit reaches two contiguous panels along the same line in either direction. */
export function repairRun(s: Sim, edge: number): number[] {
  const w = s.state.world, i = edgeInfo(w, edge), step = i.horizontal ? 1 : w.w + 1;
  const last = i.horizontal ? w.w - 1 : w.h - 1, at = i.horizontal ? i.x : i.y, run: number[] = [];
  for (let k = -2; k <= 2; k++) {
    const e = edge + k * step;
    if (at + k < 0 || at + k > last || !w.barrier[e]) continue;
    if (Math.abs(k) === 2 && !w.barrier[edge + Math.sign(k) * step]) continue;
    run.push(e);
  }
  return run;
}

// Keep the layout between rounds, but always read live wear and litter. An
// expansion or a new save has new arrays, even if version numbers match.
const layouts = new WeakMap<Uint8Array, { revision: number; indices: number[] }>();
function occupied(layer: Uint8Array, revision: number): number[] {
  const layout = layouts.get(layer);
  if (layout?.revision === revision) return layout.indices;
  const indices: number[] = [];
  for (let i = 0; i < layer.length; i++) if (layer[i]) indices.push(i);
  layouts.set(layer, { revision, indices });
  return indices;
}

// The repair threshold depends on the fence and the strongest animal
// on either side. Re-evaluate it after a layout change or a change of herd.
export interface WornPanel {
  edge: number; limit: number; gives: number; tile: number;
  ea: number; eb: number; at: { x: number; y: number };
}
const fences = new WeakMap<Sim, { edges: number[]; exhibits: number; force: Map<number, number>; limits: number[]; feeble: number[] }>();
function wornEdges(s: Sim, r: Rounds): WornPanel[] {
  const { barrier, barrierCond } = s.state.world, { barriers, exhibits } = s.d.versions;
  const edges = occupied(barrier, barriers);
  let plan = fences.get(s);
  if (plan && plan.edges === edges && plan.exhibits === exhibits && plan.force.size === r.herd.size) {
    for (const [id, h] of r.herd) if (plan.force.get(id) !== h.force) { plan = undefined; break; }
  } else plan = undefined;
  if (!plan) {
    const force = new Map<number, number>();
    for (const [id, h] of r.herd) force.set(id, h.force);
    plan = { edges, exhibits, force, limits: edges.map(e => mendBelow(s, e)), feeble: feebleRooms(s, edges, force) };
    fences.set(s, plan);
  }
  // Every worker uses the same locations and thresholds. Only task
  // reservations and the actual condition can change between dispatches.
  const worn: WornPanel[] = [];
  const w = s.state.world;
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i], limit = plan.limits[i];
    if (barrierCond[edge] >= limit) continue;
    const [a,b] = edgeTiles(w,edge);
    const ea = a < 0 ? 0 : s.d.exhibitAt[a], eb = b < 0 ? 0 : s.d.exhibitAt[b];
    const tile = a >= 0 && !ea ? a : b >= 0 && !eb ? b : Math.max(a,b);
    worn.push({ edge, limit, gives: givesAt(s,edge), ea, eb, tile, at: edgeMid(w,edge) });
  }
  return worn;
}

/** Exhibits with a section that could not hold their strongest animal even when new. Mending does not help there. Tanks are kept in by water. */
function feebleRooms(s: Sim, edges: readonly number[], force: Map<number, number>): number[] {
  const w = s.state.world, out = new Set<number>();
  for (const e of edges) {
    const [a, b] = edgeTiles(w, e).map(t => (t < 0 ? 0 : s.d.exhibitAt[t])), id = a || b; if (!id || a && b) continue;
    if ((force.get(id) ?? 0) > (barrierDef(w.barrier[e])?.strength ?? 100) && !s.d.byId.exhibit(id)?.tank) out.add(id);
  }
  return [...out];
}
/** So far gone that it could give way at any time. The crew drops routine work for it. */
const failing = (condition: number, gives: number) => condition <= Math.max(4, gives + 1);
export function urgentPanel(s:Sim,edge:number) {
  const w=s.state.world;
  return !w.barrier[edge]||failing(w.barrierCond[edge],givesAt(s,edge));
}
/** Count routine work separately from fences in danger of failing. */
export function dueRepairs(s: Sim): WornPanel[] {
  const r = rounds(s), { barrierCond } = s.state.world;
  return (r.worn ??= wornEdges(s, r)).filter(p => barrierCond[p.edge] < p.limit);
}
/** Every section like that, for a list of what is wrong. It only reads. */
export function failingFences(s: Sim): WornPanel[] {
  const r = rounds(s), { barrierCond } = s.state.world;
  return (r.worn ??= wornEdges(s, r)).filter(p => barrierCond[p.edge] < p.limit && failing(barrierCond[p.edge], p.gives));
}
/** Exhibits whose animals can push through the fence whatever is done to it. Known since the last look at the fences. */
export function feebleFences(s: Sim): number[] {
  const r = rounds(s); r.worn ??= wornEdges(s, r); return fences.get(s)?.feeble ?? [];
}

/** Meals a keeper likes to leave on hand: enough for everybody and some for tomorrow. */
export const larder = (n: number) => 1 + n * 2.4;

const refillAt = (n: number) => n * 1.15;
// Even one dropping needs a visit. Shovelling replaces the waste list,
// so refresh the index after each pickup, including within the same tick.
function needsCleaning(s: Sim, e: Exhibit, bookings?:Rounds): boolean {
  if (e.tank) return e.dirt > TANK_CLEAN_ABOVE;
  if (e.dirt > CLEAN_ABOVE) return true;
  const waste = s.state.waste;
  if (!waste?.length) return false;
  const r = bookings??rounds(s);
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

// Search the small patch around each spill, even for assignments
// that cover thousands of tiles. Bin coordinates are integers, litter
// uses tile centres. Both must stay strictly within seven tiles.
function nearAssignment(s: Sim, p: Staff, x: number, y: number) {
  const w = s.state.world;
  const right = Math.min(w.w - 1, Math.ceil(x) + 6), bottom = Math.min(w.h - 1, Math.ceil(y) + 6);
  for (let row = Math.max(0, Math.floor(y) - 6); row <= bottom; row++) {
    for (let col = Math.max(0, Math.floor(x) - 6); col <= right; col++) {
      const id = s.d.exhibitAt[row * w.w + col];
      if (id && p.assigned.includes(id)) return true;
    }
  }
  return false;
}

/** A worker may collect a stray wrapper on the paving stone they are
 * crossing, even while travelling to a fence. Use their usual zone. */
export function canPickUp(s: Sim, p: Staff, tile: number, bin = false) {
  const zone = patrolFor(s,p)?.zone;
  if (zone) return zone.has(tile);
  if (!p.assigned.some(id => s.d.byId.exhibit(id))) return true;
  const {x,y} = mid(s,tile);
  return nearAssignment(s, p, bin ? x - .5 : x, bin ? y - .5 : y);
}

const needsVet = (a: Animal, tick: number) => !!a.sick || (a.health < 45 && tick - (a.treated ?? -CHECK_UP) >= CHECK_UP);

/** Jobs open to this person, most pressing first. Work somebody else has taken is left out. */
export function jobsFor(s: Sim, p: Staff, request?: 1 | 2 | 'breach', note = true): Job[] {
  const limit = request === 'breach' ? 1 : request;
  const st = s.state, w = st.world, r = rounds(s), out: Job[] = [], taken: Partial<Record<Task, Set<number>>> = {}, sweeping: number[] = [], rebuilding: { x: number; y: number }[] = [];
  let repairing = 0;
  // Recheck reservations on each dispatch. A colleague may have claimed a job this tick.
  // Escape capture is the only assignment shared across professions.
  const captures=r.loose.length && (p.role==='keeper'||p.role==='vet'||p.role==='aquarist');
  for (const o of captures?st.staff:coworkers(s,p.role,r)) {
    const { type, tile, id } = o.task;
    if (o === p || o.dive?.served || type === 'none' || type === 'patrol' || (o.role !== p.role && type !== 'capture')) continue;
    if(request==='breach' && (type!=='repair'||w.barrier[id]))continue;
    (taken[type] ??= new Set()).add(id);
    if (type === 'sweep' || type === 'empty') sweeping.push(tile);
    if (type === 'repair') {
      repairing++;
      if (w.barrier[id]) for (const e of repairRun(s, id)) taken.repair!.add(e);
      else rebuilding.push(edgeMid(w, id));
    }
  }
  // A paleontologist whose exhibits hold no prehistoric animals now looks after the others until some come back.
  const roams = !p.assigned.length || !p.assigned.some(id=>{
    const e=s.d.byId.exhibit(id);
    return e && (p.role!=='paleontologist'||prehistoricSite(s,e));
  });
  const mine = (id: number) => roams || p.assigned.includes(id);
  const add = (type: Task, id: number, tile: number, urgency: number, at: { x: number; y: number }, travelCap = Infinity) => {
    if (tile < 0 || taken[type]?.has(id)) return;
    const score = urgency - Math.min(travelCap, PER_TILE * dist(p.x, p.y, at.x, at.y));
    // Dispatch needs at most two routes and a hand-off needs one. On busy
    // paths keep just those choices, in the same stable order as the full list.
    if (limit) {
      let i = 0;
      while (i < out.length && (out[i].score > score || (out[i].score === score && out[i].id <= id))) i++;
      if (i === limit) return;
      if (!i && limit === 2 && out.length) out[1] = out[0];
      out[i] = { type, id, tile, score, x: at.x, y: at.y };
    } else out.push({ type, id, tile, score, x: at.x, y: at.y });
  };

  if (p.role === 'keeper' || p.role === 'aquarist') {
    const sites=p.role==='aquarist' ? (r.tanks??=st.exhibits.filter(e=>e.tank)) :
        (r.land??=st.exhibits.filter(e=>!e.tank));
    for (const e of sites) {
      if (!mine(e.id)) continue;
      const h = r.herd.get(e.id), clean = needsCleaning(s, e, r), filter = e.tank && e.waterQuality < WATER_BELOW;
      if (!clean && !filter && (!h || e.food >= refillAt(h.n))) continue;
      const door = gateTiles(s, e), from = door.out >= 0 ? door.out : e.tiles[0], at = mid(s, from);
      // Limit the travel penalty so a remote empty trough stays ahead
      // of routine top-ups. Check individuals when food is scarce.
      if (h && e.food < refillAt(h.n)) {
        const tile = workTile(s, e, e.foodAt);
        const fullness = e.food < 1 ? h.hungriest : h.hunger / h.n;
        const urgency = 52 + 60 * (1 - e.food / refillAt(h.n)) + Math.max(0, 60 - fullness) * 1.2;
        add('feed', e.id, tile >= 0 ? tile : from, urgency, at, 30);
      }
      if (clean) {
        const tile = workTile(s, e, door.in);
        // Filth accelerates sickness. Leave routine meal top-ups for
        // later once a lived-in exhibit is in serious trouble.
        const urgency = h ? e.dirt * .85 + Math.max(0, e.dirt - 45) * .88 : e.dirt * .35;
        add('clean', e.id, tile >= 0 ? tile : from, urgency, at, 30);
      }
      if (filter) add('filter', e.id, from, (100 - e.waterQuality) * (h ? 1.1 : 0.4), at, 30);
    }
  }
  if (p.role === 'keeper' || p.role === 'aquarist' || p.role === 'vet') for (const a of r.loose) {
    const { danger, water } = SPECIES[a.species];
    if (p.role !== 'vet' && danger > 0 || p.role === 'aquarist' && water !== 'aquatic') continue;
    // An animal with nowhere to go still has to be put to sleep if it bites. After that it can wait.
    if (!homeFor(s, a, note) && (danger < 1 || a.sedated > st.tick)) continue;
    // A stray can keep walking away faster than a keeper finishes the rounds. Even across a
    // large park, bring it back ahead of routine refills. An unfed, starving herd still comes first.
    const priority = 145 + 35 * danger + (p.role === 'vet' ? 15 : 0);
    add('capture', a.id, tileUnder(s, a), priority, a, 30);
  }
  // A patient can get sick or recover after another worker has already
  // checked the herd this tick. Read current symptoms on a vet's turn.
  if (p.role === 'vet') for (const a of st.animals) {
    if (!a.exhibit || !needsVet(a,st.tick) || !mine(a.exhibit) || taken.heal?.has(a.id)) continue;
    const tile = treatmentTile(s, a);
    // Critical patients outrank nearby routine visits, even in a large park.
    // A dangerous escape still takes precedence over any visit.
    const urgency = 70 + (100 - a.health) * 0.4 + (a.sick ? 15 : 0) + Math.max(0, 40 - a.health);
    add('heal', a.id, tile, urgency, tile === tileUnder(s, a) ? a : mid(s, tile), 20);
  }
  if (p.role === 'groundskeeper') {
    // A gap in the line comes before everything. Whoever is nearest goes, whatever they are assigned to.
    r.down ??= gaps(s);
    for (const f of r.down) {
      if (w.barrier[f.edge] || !(st.freeBuild || st.money >= priceOf(f))) continue;
      const [a, b] = edgeTiles(w, f.edge), m = edgeMid(w, f.edge), within = st.ruins?.some(q => q.exhibit.tiles.includes(a));
      // A worker patching boards nearby won't be replacing missing panels.
      if (!rebuilding.some(o => apart(o, m) < 3)) add('repair', f.edge, within && b >= 0 ? b : a >= 0 ? a : b, 160, m, URGENT_TRAVEL);
    }
    // A worker checking for emergencies mid-trip can skip both routine
    // queues, even in a zoo with hundreds of dirty paths.
    if (request === 'breach' || (limit === 1 && out.length)) return out;
    const area=patrolFor(s,p)?.zone;
    // Nudge free workers toward the less staffed queue when one has
    // more than twice the crew. A breach or imminent failure still wins.
    const paths = sweeping.length;
    const cleanupBonus = repairing > paths * 2 ? 18 : 0;
    const fenceBonus = paths > repairing * 2 ? 18 : 0;
    const routine = (base: number, bonus: number) => Math.min(82, base + bonus);
    r.bins ??= st.buildings.filter(b => BUILDINGS[b.def].role === 'bin');
    // One visit takes care of a bin and the litter on the same tile.
    for (const b of r.bins) {
      const tile = b.y * w.w + b.x;
      if (b.litterLoad > EMPTY_ABOVE && !sweeping.includes(tile) && (area ? area.has(tile) : roams || nearAssignment(s,p,b.x,b.y)))
        add('empty', b.id, tile, routine(b.litterLoad * .9,cleanupBonus),
          { x: b.x + 0.5, y: b.y + 0.5 },b.litterLoad>=80?URGENT_TRAVEL:Infinity);
    }
    // Even one wrapper appears in Cleanliness. Leave light litter on
    // the work list, behind spills, busy cans and urgent repairs.
    if (!r.litter) {
      r.litter = [];
      for (const i of occupied(w.path, s.d.versions.paths)) if (w.litter[i]) r.litter.push(i);
    }
    // A sweep also clears neighbouring tiles connected by an open step.
    // Index those once per dispatch instead of testing every worker at every spill.
    const covered = new Set<number>();
    if (r.litter.length) for (const t of sweeping) {
      covered.add(t);
      for (const n of [t - w.w, t + 1, t + w.w, t - 1]) if (stepOpen(s, t, n)) covered.add(n);
    }
    for (const i of r.litter) {
      if (!w.litter[i] || covered.has(i)) continue;
      const at = mid(s, i);
      if (!(area ? area.has(i) : roams || nearAssignment(s,p,at.x,at.y))) continue;
      add('sweep', i, i, routine(42 + w.litter[i] * .155,cleanupBonus), at);
    }
    r.worn ??= wornEdges(s, r);
    for (const {edge, ea, eb, limit, gives, tile, at} of r.worn) {
      const condition = w.barrierCond[edge];
      if (taken.repair?.has(edge) || condition >= limit) continue;
      if (!roams && !p.assigned.includes(ea) && !p.assigned.includes(eb)) continue;
      const urgent = failing(condition, gives);
      const wear = (100 - condition) * .8 + (r.herd.has(ea) || r.herd.has(eb) ? 14 : 0);
      const priority = urgent ? 120 : routine(Math.max(wear, condition < gives + MARGIN ? 70 : 0), fenceBonus);
      add('repair', edge, tile, priority, at, urgent ? URGENT_TRAVEL : Infinity);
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
  return limit ? out : out.sort((a, b) => b.score - a.score || a.id - b.id);
}
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// A sleeping animal can be inside a solid den. Choose a place the vet
// can actually reach before comparing trips or reserving the call.
export function treatmentTile(s: Sim, a: Animal): number {
  const site = s.d.byId.exhibit(a.exhibit), tile = tileUnder(s, a);
  if (!site) return tile;
  if (!site.tank && s.d.exhibitAt[tile] === site.id) {
    const near = standable(s, tile, 1);
    if (near >= 0) return near;
  }
  const gate = gateTiles(s, site).out;
  return gate >= 0 ? gate : tile;
}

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
    // Advice can ask which worker is coming, which in turn inspects this
    // job list. Only score the habitat when looking for a new home.
    const v = forecast(s, e.id, a.species, 1, false, 'live', 0).score;
    if (v > top) { top = v; best = e; }
  }
  if (!note) return best;                              // somebody only asking: the animal is left as it was
  if (best) a.homeless = undefined; else a.homeless = s.state.tick;
  return best;
}

// Asked at every step a keeper takes, so a big zoo is not searched for them each time.
type Helper = 'keeper_station' | 'vet_hospital';
const helperCache = new WeakMap<Sim, { version: number; from: Building[]; count: number; found: Record<Helper, Building[]> }>();
function helpers(s: Sim): Record<Helper, Building[]> {
  const from = s.state.buildings, version = s.d.versions.buildings, have = helperCache.get(s);
  if (have && have.version === version && have.from === from && have.count === from.length) return have.found;
  const found = { keeper_station: from.filter(b => b.def === 'keeper_station'), vet_hospital: from.filter(b => b.def === 'vet_hospital') };
  helperCache.set(s, { version, from, count: from.length, found });
  return found;
}
/** Is there a working building of this kind, near a point if it has a radius? */
export function served(s: Sim, def: 'keeper_station' | 'vet_hospital', x: number, y: number): boolean {
  const d = BUILDINGS[def];
  for (const b of helpers(s)[def]) {
    if (!b.open) continue;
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
 *  `id` is the exhibit for feed, clean and filter, and the animal for heal and capture. `from` is the next tick the staff
 *  take their turn: this one when asked earlier in a step than they move, as the animals do. */
export function helpFor(s: Sim, need: Need, id: number, from = s.state.tick + 1): Help {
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
  else if (need === 'heal') open = !!a && !!e && needsVet(a,now);
  else if (e) { const n = s.d.animalsIn(e.id).length; open = need === 'feed' ? n > 0 && e.food < refillAt(n) : need === 'clean' ? needsCleaning(s, e) : e.tank && e.waterQuality < WATER_BELOW; }
  if (!open) return { state: need === 'capture' && a && !a.exhibit ? 'nowhere' : 'done', role };
  const key = `${need}:${id}`, free = mine.filter(p => !(p.duty && now < p.duty.skipTo && p.duty.skip.includes(key)));
  if (!free.length) return { state: 'blocked', role, who: mine[0] };
  // "Soon" is a promise: make it only when this is the very job a free person would set out for next, not just one on their list.
  const next = (p: Staff) => jobsFor(s, p, undefined, false).find(j => !(p.duty && now < p.duty.skipTo && p.duty.skip.includes(`${j.type}:${j.id}`)) && !(j.type === 'talk' && j.score < 0));
  const wants = (p: Staff) => { const j = next(p); return j && j.type === need && j.id === id ? j : undefined; };
  // Name whoever will really set out. In a large team every free colleague has this job next, so the first on the
  // payroll is seldom the one: the work goes to whoever looks at the list first, who passes a distant call to a nearer colleague.
  let job: Job | undefined;
  const idle = free.filter(p => p.task.type === 'none' || p.task.type === 'patrol').map(p => ({ p, at: nextLook(p, from) })).sort((a, b) => a.at - b.at).find(v => job = wants(v.p))?.p;
  if (!idle || !job) return { state: 'busy', role, who: free[0] };
  const nearer = need === 'capture' ? undefined : handOff(s, idle, job)?.nearby.find(q => q === idle || !!wants(q));
  return { state: 'soon', role, who: nearer ?? idle };
}
/** Ticks between looks at the work list by somebody on patrol or resting between rounds. */
export const LOOK_ROUND = 12;
/** The first tick from `from` on which a free person reads the work list, by the timetable tickStaff() keeps. */
export function nextLook(p: Staff, from: number): number {
  const round = (t: number, every: number) => t + (every - (t + p.id) % every) % every;
  if (p.state === 'walk' || from >= p.until) return round(from, p.state === 'walk' ? LOOK_ROUND : 4);
  const early = round(from, LOOK_ROUND);
  return early < p.until ? early : round(p.until, 4);
}
/** Free colleagues close enough to take a call its finder is a long walk from, nearest first, and the longest walk worth it.
 *  Nothing when the finder is near enough to go. The hand-off and what the player is told both read this list. */
export function handOff(s: Sim, p: Staff, job: Pick<Job, 'type' | 'id' | 'x' | 'y'>): { nearby: Staff[]; within: number; far: boolean } | undefined {
  const distance = (q: Staff) => dist(q.x, q.y, job.x, job.y), away = distance(p);
  if (away <= 6) return;
  // A medium walk through a busy plaza can take longer than several
  // litter calls. Let the nearer colleague try even on the next block.
  const grounds = p.role === 'groundskeeper', far = away > 32;
  const radius = grounds ? away * .74 : Math.min(far ? Infinity : 16, away / 2);
  const care = job.type === 'feed' || job.type === 'clean' || job.type === 'filter', key = `${job.type}:${job.id}`;
  const nearby: Staff[] = [];
  for (const q of coworkers(s,p.role)) {
    if (q.role !== p.role || q.diveFor || (q.task.type !== 'none' && q.task.type !== 'patrol')) continue;
    if ((care && !serves(q, job.id)) || distance(q) > radius) continue;
    if (q.duty && q.duty.skipTo > s.state.tick && q.duty.skip.includes(key)) continue;
    nearby.push(q);
  }
  return { nearby: nearby.sort((a, b) => distance(a) - distance(b)), within: grounds ? Math.max(5, away * .82) : away, far: far || grounds };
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
