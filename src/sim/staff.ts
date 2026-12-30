import { jobDone,workTick } from '../core/work-log.ts';
import { nextPost, roaming } from './relief-posts.ts';
import { placeOnReef } from './reef-contact.ts';
import { patrolFor, pathWalk } from './path-patrol.ts';
import { fieldSubject, study } from './paleontology.ts';
import { diveIntact, diveIssue, diveRoute, divePose, diveTime, workAt } from './diving.ts';
// The people who do the work. Each one picks the most pressing job nobody else has, walks there, does it, and gets a little better at it.
import type { Animal, Exhibit, Sim, Staff, StaffRole } from '../core/types.ts';
import { TANK_DEPTH, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, PATH_IDS, PATHS, SPECIES } from '../content/index.ts';
import { angDiff, clamp, dist, edgeMid, edgeTiles, inside, tx, ty } from '../core/grid.ts';
import { hash2, rand, randInt } from '../core/rng.ts';
import { fullName } from './guest-names.ts';
import { hosting, stations, LEAD, setupLead } from './feedings.ts';
import { hearTalk } from './guests.ts';
import { barrierDef, stepOpen, viewSpotInfo, walkable } from './paths.ts';
import { charge } from './reactions.ts';
import { clearFallen, gapAt, gaps, onTheMend, priceOf } from './ruins.ts';
import { nothingTouched, type SimCore } from './sim-core.ts';
import { settle } from './sim-edit.ts';
import { joins } from './population.ts';
import { canPickUp, homeFor, type Job, jobsFor, larder, MEND_BELOW, mendBelow, mendCost, repairRun, rounds, served, serves, type Task, treatmentTile, workTile } from './staff-jobs.ts';
import { clearWaste, nearestWaste, REACH, shovel, wasteIn } from './waste.ts';
import { footing, gateTiles, groundRoute, overTheFence, standable, stepClear } from './staff-nav.ts';

export const routineDive=(e:Exhibit)=>e.waterQuality>=60&&e.dirt<35;

export const WAGES: Record<StaffRole, number> = { keeper: 140, aquarist: 160, paleontologist: 200, vet: 220, groundskeeper: 110, educator: 130 };

/** Working memory beyond the core contract. Saved with the rest. */
export interface Duty {
  carry: number;               // animal being brought home, 0 for none
  tries: number;               // times this job has slipped away
  sx: number; sy: number;      // where to stand at the end of the walk, -1 for the middle of the tile
  last: number;                // exhibit of the last talk
  skip: string[]; skipTo: number;  // jobs there was no way to reach, and when to look again
  manualCleanup?: boolean;     // the player can send a worker outside their normal area or to a partly filled can
  ladder?: boolean;            // this walk goes over a fence, because there is no other way
}
declare module '../core/types.ts' {
  interface Staff { duty?: Duty }
  interface Exhibit { fedAt?: number }              // tick of the last feeding, so feed is billed for the days it covers
  interface Animal {
    home?: number;                                  // last exhibit lived in
    homeless?: number;                              // tick of the last search for an exhibit that found none
    unhoused?: number;                              // tick of the last complaint that there is nowhere to put it
    treated?: number;                               // tick a vet last saw it
  }
}

const STRIDE = 0.22;                                // tiles per tick on level ground
const DART = 3.4, ARM = 0.9;                        // tiles: range of the dart pistol, and of two hands
const LOOK_ROUND = 12;                              // ticks between looks at the work list
const EFFORT: Record<Exclude<Task, 'none' | 'patrol'>, number> = { feed: 26, clean: 36, filter: 32, dive: 56, prepare: 88, observe: 54, empty: 8, sweep: 8, repair: 28, heal: 44, talk: 72, capture: 16 };
const A_HEAP = 5;                                   // ticks to shovel up one, at the least. One that stands for a lot of dirt takes as long as that dirt always did
const PRESSING = 95;                                // urgency of a meal that will not wait for the shovel
const PATH_SPEED = [1, ...PATH_IDS.map(p => PATHS[p].speed)];
const NOTHING: Staff['task'] = { type: 'none', id: 0, tile: -1 };

const dutyOf = (p: Staff): Duty => (p.duty ??= { carry: 0, tries: 0, sx: -1, sy: -1, last: 0, skip: [], skipTo: 0 });
const under = (s: Sim, x: number, y: number) => { const w = s.state.world; return clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1); };
const mid = (s: Sim, tile: number) => ({ x: tx(s.state.world, tile) + 0.5, y: ty(s.state.world, tile) + 0.5 });
function face(p: Staff, x: number, y: number, rate = 0.45): void {
  if (Math.abs(x - p.x) + Math.abs(y - p.y) > 1e-3) p.heading += angDiff(p.heading, Math.atan2(y - p.y, x - p.x)) * rate;
  if (p.heading > Math.PI) p.heading -= Math.PI * 2; else if (p.heading < -Math.PI) p.heading += Math.PI * 2;
}

export function hireStaff(s: Sim, role: StaffRole, x: number, y: number): Staff {
  const st = s.state, w = st.world, snap = (v: number, n: number) => clamp(Number.isInteger(v) ? v + 0.5 : v, 0.1, n - 0.1);
  let px = snap(x, w.w), py = snap(y, w.h);
  const ok = standable(s, under(s, px, py));
  if (ok >= 0 && ok !== under(s, px, py)) ({ x: px, y: py } = mid(s, ok));
  let name = fullName(st);
  for (let k = 0; k < 5 && st.staff.some(o => o.name === name); k++) name = fullName(st);
  const p: Staff = {
    id: s.id(), role, name, wage: WAGES[role], hired: st.tick, skill: 0.12 + rand(st) * 0.25, x: px, y: py, px, py, heading: Math.PI / 2,
    assigned: [], task: { ...NOTHING }, state: 'idle', until: st.tick + randInt(st, 2, 10), path: [], done: 0,
  };
  st.staff.push(p);
  return p;
}

/* ------------------------------------------------------------------ choosing work */
function drop(s: Sim, p: Staff, rest = 4): void {
  const d = dutyOf(p);
  delete p.dive;
  d.carry = 0; d.tries = 0; d.sx = d.sy = -1; delete d.ladder; delete d.manualCleanup;
  p.task = { ...NOTHING }; p.state = 'idle'; p.path = []; p.until = s.state.tick + rest;
}
const animalOf = (s: Sim, p: Staff) => s.d.byId.animal(p.task.id);
/** Exhibit a job belongs to, for the jobs that can be done over the fence. */
function siteOf(s: Sim, type: Task, id: number): Exhibit | undefined {
  if (type === 'feed' || type === 'clean' || type === 'filter'|| type==='dive') return s.d.byId.exhibit(id);
  if (type === 'heal') { const a = s.d.byId.animal(id); return a && s.d.byId.exhibit(a.exhibit); }
  return undefined;
}
/** Read-only route decision used by a real assignment and a paused
 * dispatch check. Does not reserve, change priority or consume RNG. */
export function workRoute(s: Sim, p: Staff, job: Pick<Job, 'type' | 'id' | 'tile'>, within?: number) {
  const here = under(s, p.x, p.y), site = siteOf(s, job.type, job.id);
  // Which heap to start with matters only to whoever has taken the job.
  const heap = job.type === 'clean' && site ? nearestWaste(s, site, p) : undefined, goal = heap ? under(s, heap.x, heap.y) : job.tile;
  let tile = goal;
  const inTank = site?.tank && s.d.exhibitAt[tile] === site.id;
  const approach = (ladder = false) => {
    tile = goal;
    const path = groundRoute(s, here, tile, true, ladder, within);
    if (path || job.type !== 'repair') return path;
    // A shop or shelter may block one side of a damaged fence. Try the opposite side.
    const [a, b] = edgeTiles(s.state.world, job.id);
    tile = goal === a ? b : a;
    return groundRoute(s, here, tile, true, ladder, within);
  };
  let way = inTank ? null : approach();
  // A hand-off only pays off when the actual walk is short. Check
  // before changing a colleague's existing patrol, and reuse the route.
  if (within !== undefined && !way) return;
  // No way in, or a tank: work from outside the fence.
  if (!way && site) {
    tile = gateTiles(s, site).out;
    way = tile >= 0 ? groundRoute(s, here, tile, true) : null;
    if (!way) { tile = overTheFence(s, site, here); way = tile >= 0 ? groundRoute(s, here, tile, true) : null; }
  }
  let climbed = false;
  // Shut in, or shut out, with no gate anywhere: over the top. Nobody spends the season behind a fence somebody else put up.
  if (!way && !inTank) { way = approach(true); if (way) climbed = true; }
  if (!way) return;
  return {tile, way, climbed, heap, goal};
}
function setOut(s: Sim, p: Staff, job: Pick<Job, 'type' | 'id' | 'tile'>, within?: number): boolean {
  const walk = workRoute(s,p,job,within);
  if (!walk) return false;
  const {tile,way,climbed,heap,goal}=walk;
  const d = dutyOf(p);
  if (job !== p.task) delete d.manualCleanup; // Keep a direct order when rerouting the same walk.
  if (climbed) d.ladder = true; else delete d.ladder;
  p.task = { type: job.type, id: job.id, tile }; p.path = way; p.state = 'walk'; p.until = 0;
  const off = 0.3 * (hash2(p.id, tile) - 0.5);
  d.sx = tx(s.state.world, tile) + 0.5 + off; d.sy = ty(s.state.world, tile) + 0.5 - off;
  if (heap && goal === tile) { d.sx = heap.x + (mid(s, tile).x >= heap.x ? 0.27 : -0.27); d.sy = heap.y; }
  if (job.type === 'repair') { const m = edgeMid(s.state.world, job.id), c = mid(s, tile); d.sx = m.x + (c.x - m.x) * 0.55; d.sy = m.y + (c.y - m.y) * 0.55; }
  return true;
}
function binAt(s: Sim, tile: number) {
  const bin = s.d.byId.building(s.d.buildingAt[tile]);
  return bin && BUILDINGS[bin.def].role === 'bin' ? bin : undefined;
}

/** Prioritise one real cleanup. A one-off call can take someone off
 * patrol without changing their regular assignments or cancelling a job.
 * Preview computes the walk only. Dispatch goes through ordinary work. */
export function cleanupRun(s:Sim,tile:number,job:'empty'|'sweep'){
  const w=s.state.world;
  if(!Number.isInteger(tile)||!walkable(s,tile))return 'Choose a path to clean.';
  const can=binAt(s,tile);
  if(job==='empty'){
    if(!can)return 'Choose a trash can.';
    if(!can.litterLoad)return 'This can is empty.';
  }else if(job!=='sweep'||!w.litter[tile])return 'This path is clean.';
  const workers=s.state.staff.filter(p=>p.role==='groundskeeper');
  if(!workers.length)return 'Hire a maintenance worker to tend the paths.';
  const id=job==='empty'?can!.id:tile;
  const onIt=workers.find(p=>(p.task.type==='empty'||p.task.type==='sweep')&&p.task.tile===tile);
  if(onIt)return onIt.name+(onIt.state==='work'?' is cleaning here.':' is on the way.');
  const free=workers.filter(p=>p.task.type==='patrol'||p.task.type==='none');
  if(!free.length)return 'All maintenance workers are busy.';
  const pos=mid(s,tile);
  const distance=(p:Staff)=>dist(p.x,p.y,pos.x,pos.y);
  free.sort((a,b)=>distance(a)-distance(b)||a.id-b.id);
  let best:{worker:Staff;route:number[]}|undefined;
  for(const p of free){
    if(best&&distance(p)>2+best.route.length*Math.SQRT2)break;
    const route=groundRoute(s,under(s,p.x,p.y),tile,true);
    if(route&&(!best||route.length<best.route.length))best={worker:p,route};
  }
  if(!best)return 'No free maintenance worker can reach this path.';
  const {worker,route}=best;
  return {worker,route,send(){
    if (setOut(s,worker,{type:job,id,tile})) dutyOf(worker).manualCleanup = true;
  }};
}

// Staff check at different times. If a colleague is already near the
// job, avoid sending a worker across the park just for checking first.
function sendNearby(s: Sim, p: Staff, job: Job): boolean {
  const distance = (q: Staff) => dist(q.x, q.y, job.x, job.y);
  const away = distance(p);
  if (away <= 6) return false;
  // A medium walk through a busy plaza can take longer than several
  // litter calls. Let the nearer colleague try even on the next block.
  // Always compare a real, bounded route before changing anyone's task.
  const grounds = p.role==='groundskeeper';
  const longWalk = away > 32;
  const radius = grounds ? away*.74 : Math.min(longWalk ? Infinity : 16, away/2);
  const within = grounds ? Math.max(5,away*.82) : away;
  const care = job.type === 'feed' || job.type === 'clean' || job.type === 'filter';
  const nearby: Staff[] = [];
  for (const q of s.state.staff) {
    if (q.role !== p.role || q.diveFor || (q.task.type !== 'none' && q.task.type !== 'patrol')) continue;
    if ((care && !serves(q, job.id)) || distance(q) > radius) continue;
    if (q.duty && q.duty.skipTo > s.state.tick && q.duty.skip.includes(`${job.type}:${job.id}`)) continue;
    nearby.push(q);
  }
  // Ask in distance order so only the first willing, reachable colleague
  // needs a route. Keep their assignments and higher-priority jobs intact.
  let attempts = 0;
  for (const q of nearby.sort((a, b) => distance(a) - distance(b))) {
    const first = jobsFor(s, q, 1)[0];
    if (first?.type !== job.type || first.id !== job.id) continue;
    if (setOut(s, q, first, within)) {
      dutyOf(q).tries = 0;
      return true;
    }
    // A blocked destination can otherwise trigger a route search for
    // every idle worker in a large team. The caller still gets a try.
    if ((longWalk || grounds) && ++attempts === 2) break;
  }
  return false;
}

function careSite(s:Sim,{type,id}:Staff['task']){
  return type==='feed'||type==='clean'||type==='filter'?s.d.byId.exhibit(id):undefined;
}
function urgentCare(site:Exhibit|undefined,type:Task){
  return !!site && (type==='feed'?site.food<1:type==='clean'?site.dirt>=55:site.waterQuality<60);
}

/** A colleague may have been busy when the call came in. With no
 * unclaimed work, take over a long approach if the new route cuts at
 * least half the remaining steps. Test the route before releasing anyone. */
function relieve(s: Sim, p: Staff): boolean {
  if (p.role !== 'keeper' && p.role !== 'aquarist' && p.role !== 'groundskeeper' && p.role !== 'vet') return false;
  const localCrew=p.role==='groundskeeper' && s.state.reliefPosts;
  const w = s.state.world, longCalls = p.role === 'groundskeeper' || p.role === 'vet';
  let best: Staff | undefined, saving = 0;
  for (const q of s.state.staff) {
    if (p===q || p.role!==q.role || q.state!=='walk' || q.path.length<8 || q.duty?.manualCleanup) continue;
    // A worker finishing a delivery at the rim can save several days of
    // waiting even when a second worker is only a dozen tiles away.
    if (p.role==='groundskeeper' ? q.path.length<12 : q.path.length<24 && !urgentCare(careSite(s,q.task),q.task.type)) continue;
    const { type, id, tile } = q.task;
    if (type !== 'sweep' && type !== 'empty' && type !== 'repair' && type !== 'heal' &&
        type !== 'feed' && type !== 'clean' && type !== 'filter') continue;
    const distance = dist(p.x, p.y, tx(w,tile)+.5, ty(w,tile)+.5);
    if (distance > (longCalls ? 40 : 16) || distance * (localCrew?1.5:2) > q.path.length) continue;
    // A wrapper is more noticeable than routine wear on the fence.
    const benefit = q.path.length - distance + (type === 'sweep' ? 12 : 0);
    if (benefit <= saving) continue;
    if (type === 'repair') {
      if (p.assigned.length && w.barrier[id]) {
        const [a,b] = edgeTiles(w,id);
        if (!p.assigned.includes(s.d.exhibitAt[a]) && !p.assigned.includes(s.d.exhibitAt[b])) continue;
      }
    } else if (type === 'sweep' || type === 'empty') {
      if (!canPickUp(s,p,tile,type === 'empty')) continue;
    } else {
      const e = siteOf(s,type,id);
      if (!e || !serves(p,e.id)) continue;
    }
    if (p.duty?.skip.includes(`${type}:${id}`)) continue;
    best = q;
    saving = benefit;
  }
  if (!best || !setOut(s, p, best.task, Math.min(longCalls ? 54 : 22, best.path.length / (localCrew?1.5:2)))) return false;
  dutyOf(p).tries = 0;
  drop(s, best, 0);
  return true;
}

function findWork(s: Sim, p: Staff): boolean {
  const d = dutyOf(p), now = s.state.tick;
  if (d.skip.length && now >= d.skipTo) d.skip = [];
  if(p.role==='aquarist'&&p.diveFor){
    const e=s.d.byId.exhibit(p.diveFor);
    delete p.diveFor;
    if(e&&(!p.assigned.length||p.assigned.includes(e.id))&&!diveIssue(s,e)&&
       setOut(s,p,{type:'dive',id:e.id,tile:gateTiles(s,e).out}))return true;
  }
  let routes = 0, checked = false;
  for (const j of jobsFor(s, p, d.skip.length ? undefined : 2)) {
    const key = `${j.type}:${j.id}`;
    if (d.skip.includes(key) || (j.type === 'talk' && j.score < 0)) continue;
    // Before setting out for routine work across the park, let this
    // worker take a nearby call and free its distant owner to try again.
    if (!checked && p.role === 'groundskeeper' && j.score < 0) {
      if (relieve(s, p)) return true;
      checked = true;
    }
    if (j.type === 'sweep' || j.type === 'empty' || j.type === 'feed' || j.type === 'clean' || j.type === 'filter' || j.type === 'heal' || j.type === 'repair') {
      if (sendNearby(s, p, j)) return true;
    }
    d.tries = 0;
    if (setOut(s, p, j)) return true;
    if (!d.skip.length) d.skipTo = now + 240;
    d.skip.push(key);
    if (++routes >= 2) break;                 // look at the rest next time round
  }
  return !routes && !checked && relieve(s, p);
}
/** Nothing to do: a turn along the walks, near the exhibits they look after. */
function patrol(s: Sim, p: Staff): void {
  const st = s.state, w = st.world, own = p.assigned.map(id => s.d.byId.exhibit(id)).filter((e): e is Exhibit => !!e);
  const round=p.patrol,layout=patrolFor(s,p);
  if(round&&layout){
    const n=round.stops.length,next=round.next%n,tile=round.stops[next];
    const from=under(s,p.x,p.y),before=round.stops[(next+n-1)%n];
    const route=before===from?layout.legs[next].slice():pathWalk(s,from,tile);
    if(route){
      const d=dutyOf(p);
      delete d.ladder;d.tries=0;d.sx=d.sy=-1;
      p.task={type:'patrol',id:0,tile};p.path=route;p.state='walk';p.until=0;
      return;
    }
    // A new hire may start off the public network.
    if(setOut(s,p,{type:'patrol',id:0,tile}))return;
  }
  const post=st.reliefPosts&&nextPost(s,p);
  if(post){
    const start=under(s,p.x,p.y);
    if(start===post.tile){drop(s,p,25);return;}
    // Move between calls on a real staff route, with no ladders
    // just for standing by. Finding work interrupts the walk as usual.
    if(setOut(s,p,{type:'patrol',id:0,tile:post.tile},w.w+w.h))return;
  }
  const exhibit=own.length?own[randInt(st,0,own.length-1)]:undefined;
  // A guide assigned to a large aquarium should patrol the public side
  // of the glass. The first enclosure tile may be a long way around.
  const stage=exhibit&&p.role==='educator'?stations(s).find(b=>b.inGuide&&b.open&&b.feeding?.exhibit===exhibit.id&&b.feeding.tile>=0):undefined;
  const from=stage?.feeding?mid(s,stage.feeding.tile):exhibit?mid(s,exhibit.tiles[0]):p;
  for (let k = 0; k < 8; k++) {
    const x = Math.floor(from.x) + randInt(st, -8, 8), y = Math.floor(from.y) + randInt(st, -8, 8);
    if (!inside(w, x, y) || !walkable(s, y * w.w + x)) continue;
    if (setOut(s, p, { type: 'patrol', id: 0, tile: y * w.w + x })) return;
    break;
  }
  drop(s, p, randInt(st, 20, 50));
}

/* ------------------------------------------------------------------ walking */
function stride(s: Sim, p: Staff): number {
  const tile = under(s, p.x, p.y), ground = footing(s, tile);
  // An assigned trip can become urgent on the way across a large park.
  // Match a vet's brisk pace until the emergency is resolved.
  const task = p.task.type;
  const site=careSite(s,p.task), rush=urgentCare(site,task);
  const urgent = p.task.type === 'heal' ? ((animalOf(s, p)?.health ?? 100) < 30 ? 2.5 : 1.55)
    : p.task.type === 'capture' || (p.task.type === 'repair' && !s.state.world.barrier[p.task.id]) ? 1.55
    : p.task.type === 'patrol' ? (s.state.reliefPosts && roaming(p) ? 1.5 : 0.62)
    : p.task.type === 'clean' && s.d.exhibitAt[tile] === p.task.id ? 2.5 : rush ? 1.55 : 1; // Brisk from heap to heap.
  // Vets and maintenance can jog on a clear path. Keep the slower footing
  // off the path, and never multiply the emergency pace twice.
  const running = task === 'sweep' || task === 'empty' || task === 'repair' || task === 'heal';
  const nearbyStation = (p.role === 'keeper' || p.role === 'aquarist') && served(s, 'keeper_station', p.x, p.y);
  const pace = running ? (ground <= 10 ? 2.15 : 1.6)
    : site ? (rush ? 2 : ground <= 10 ? 1.65 : 1.3) : urgent;
  const speed = Math.max(urgent, pace) * (nearbyStation ? 1.25 : 1);
  return STRIDE * speed * (ground <= 10 ? PATH_SPEED[s.state.world.path[tile]] : ground < 50 ? 0.85 : 0.5);
}
/** Walk on. 'there' at the end of the route, 'cut' when something now stands in the way. */
function advance(s: Sim, p: Staff): 'going' | 'there' | 'cut' {
  const d = dutyOf(p), w = s.state.world;
  let left = stride(s, p);
  for (let hops = 0; hops < 5; hops++) {
    let x = d.sx, y = d.sy;
    if (p.path.length) {
      const t = p.path[0];
      if (!stepClear(s, under(s, p.x, p.y), t, d.ladder)) return 'cut';
      if (p.path.length > 1 || d.sx < 0) { x = tx(w, t) + 0.5 + 0.2 * (hash2(p.id, 1) - 0.5); y = ty(w, t) + 0.5 + 0.2 * (hash2(p.id, 2) - 0.5); }
    } else if (d.sx < 0) return 'there';
    const dx = x - p.x, dy = y - p.y, far = Math.sqrt(dx * dx + dy * dy);
    if (far > left) { face(p, x, y); p.x += dx / far * left; p.y += dy / far * left; return 'going'; }
    p.x = x; p.y = y; left -= far;
    const crossed = p.path.shift();
    if (!p.path.length) return 'there';
    // A litter picker reaches one step across an open path. Still
    // stop for the assigned call, larger spills and bin collections.
    if (p.role === 'groundskeeper' && crossed !== undefined && w.path[crossed]) {
      for (const i of [crossed, crossed - 1, crossed + 1, crossed - w.w, crossed + w.w]) {
        const dirt = w.litter[i];
        if (dirt > 0 && dirt <= 90 && i !== p.task.tile && (i === crossed || stepOpen(s, crossed, i)) &&
            canPickUp(s, p, i)) w.litter[i] = 0;
      }
    }
  }
  return 'going';
}
/** A player can move the feeding spot even while a keeper is unloading.
 * A delivery from the rim has no interior destination to follow. */
function followFeedingSpot(s: Sim, p: Staff): boolean {
  const t = p.task, home = s.d.byId.exhibit(t.id);
  if (!home || home.tank || home.foodAt === t.tile || s.d.exhibitAt[t.tile] !== t.id) return false;
  if (!setOut(s, p, { ...t, tile: home.foodAt })) drop(s, p, 0);
  return true;
}
function walk(s: Sim, p: Staff): void {
  const now = s.state.tick, d = dutyOf(p), t = p.task;
  if (t.type === 'capture' && !d.carry && chase(s, p)) return;
  if (t.type === 'heal') {
    // The patient can meet the vet along the way to its old position.
    const a = animalOf(s, p), here = under(s, p.x, p.y);
    if (a && s.d.exhibitAt[t.tile] === a.exhibit && s.d.exhibitAt[here] === a.exhibit && dist(a.x, a.y, p.x, p.y) <= 1.3) {
      t.tile = here;
      startWork(s, p);
      return;
    }
  }
  // A breach can open during a long trip. Only divert a worker
  // who is still walking, and only after securing a real route.
  if (p.role === 'groundskeeper' && !d.manualCleanup && s.state.fallen?.length && (now + p.id) % LOOK_ROUND === 0 &&
      (t.type === 'empty' || t.type === 'sweep' || (t.type === 'repair' && s.state.world.barrier[t.id]))) {
    const breach = jobsFor(s, p, 'breach')[0];
    if (breach && !(d.skipTo > now && d.skip.includes('repair:' + breach.id)) && !sendNearby(s, p, breach)) {
      if (setOut(s, p, breach)) {
        d.tries = 0;
        return;
      }
      if (now >= d.skipTo) { d.skip = []; d.skipTo = now + 240; }
      d.skip.push('repair:' + breach.id);
    }
  }
  if (t.type === 'feed' && followFeedingSpot(s, p)) return;
  if(t.type==='patrol'&&p.patrol&&p.path.length&&d.sx<0){
    const here=under(s,p.x,p.y);
    if(t.tile===p.patrol.stops[p.patrol.next%p.patrol.stops.length]&&
      (!patrolFor(s,p)||here!==p.path[0]&&!stepOpen(s,here,p.path[0]))){
      drop(s,p);return;
    }
  }
  if (t.type === 'patrol' && (now + p.id) % LOOK_ROUND === 0 && findWork(s, p)) return;
  if (siteOf(s, t.type, t.id) === undefined && (t.type === 'feed' || t.type === 'clean' || t.type === 'filter' || t.type==='dive' || t.type === 'heal')) { drop(s, p); return; }
  const r = advance(s, p);
  if (d.carry && !haul(s, p)) return;
  if (r === 'going') return;
  if (r === 'cut') { if (++d.tries > 6 || !setOut(s, p, t)) { if (d.carry) bringHome(s, p); else drop(s, p, 10); } return; }
  arrive(s, p);
}
function arrive(s: Sim, p: Staff): void {
  const d = dutyOf(p), t = p.task;
  if(t.type==='patrol'&&p.patrol&&p.patrol.stops.length&&t.tile===p.patrol.stops[p.patrol.next%p.patrol.stops.length]){
    p.patrol.next=(p.patrol.next+1)%p.patrol.stops.length;
    drop(s,p,p.patrol.stops.length===1?14:5);
    return;
  }
  if (t.type === 'patrol' || t.type === 'none') { drop(s, p, randInt(s.state, 25, 70)); return; }
  if (t.type === 'capture') { if (d.carry) deliver(s, p); return; }
  if (t.type === 'heal' && followPatient(s, p)) return;
  startWork(s, p);
}

/** Only follow patients inside their exhibit. A vet working from the rim
 * is already in position and cannot follow a fish around its tank. */
function followPatient(s: Sim, p: Staff): boolean {
  const a = animalOf(s, p), d = dutyOf(p);
  if (!a || s.d.exhibitAt[p.task.tile] !== a.exhibit || d.tries >= 5 || dist(a.x, a.y, p.x, p.y) <= 1.3) return false;
  const tile = treatmentTile(s, a);
  if (tile === p.task.tile) return false; // Already beside the shelter.
  d.tries++;
  return setOut(s, p, { type: 'heal', id: a.id, tile });
}

/* ------------------------------------------------------------------ doing it */
function startWork(s: Sim, p: Staff): void {
  const t = p.task, now = s.state.tick;
  if (t.type === 'none' || t.type === 'patrol') return;
  let ticks = EFFORT[t.type] * (t.type === 'talk' ? 1 : 1.25 - 0.5 * p.skill);
  if ((p.role === 'keeper' || p.role === 'aquarist') && served(s, 'keeper_station', p.x, p.y)) ticks *= 0.7;
  if (t.type === 'heal' && served(s, 'vet_hospital', p.x, p.y)) ticks *= 0.5;
  p.state = 'work'; p.until = now + Math.max(4, Math.round(ticks)); p.path = [];
  if (t.type === 'heal') { const a = animalOf(s, p)!; if (!s.d.byId.exhibit(a.exhibit)?.tank) a.sedated = Math.max(a.sedated, p.until + 8); face(p, a.x, a.y, 1); }
  if (t.type === 'repair') { const m = edgeMid(s.state.world, t.id); face(p, m.x, m.y, 1); }
  if (t.type === 'clean' && s.d.exhibitAt[under(s, p.x, p.y)] === t.id) {
    const e = s.d.byId.exhibit(t.id), heap = e && nearestWaste(s, e, p);
    if (e && heap) {
      // Construction or rain may have removed this heap during the walk.
      if (dist(heap.x, heap.y, p.x, p.y) > REACH) {
        if (setOut(s, p, t)) return;
      } else {
        face(p, heap.x, heap.y, 1);
        const share = e.dirt / wasteIn(s, e.id).length / 100;
        p.until = now + Math.max(4, Math.round(ticks * clamp(share, A_HEAP / EFFORT.clean, 1)));
      }
    }
  }
  if (t.type === 'talk') dutyOf(p).last = t.id;
  if(p.role==='aquarist'&&(t.type==='feed'||t.type==='clean'||t.type==='dive')){
    const e=s.d.byId.exhibit(t.id);
    // Work from the rim when the tank cannot wait for a round trip.
    // Explicit dive requests still use the full route.
    const routine = e && routineDive(e);
    if(e&&(t.type==='dive'||routine)&&t.tile===gateTiles(s,e).out&&!diveIssue(s,e)&&
       !s.state.staff.some(q=>q!==p&&q.dive&&q.task.id===t.id)){
      const trip=diveRoute(s,e,p.until-now,t.type==='feed');
      if(trip){
        p.dive=trip;p.until=now+diveTime(trip);
        if(p.diveFor===e.id)delete p.diveFor;
      }
    }
    if(!p.dive&&t.type==='dive'){
      // Wait for a colleague who got there first. The player asked for this dive.
      if(e&&s.state.staff.some(q=>q!==p&&q.dive&&q.task.id===t.id))p.diveFor=e.id;
      drop(s,p);
    }
  }
}
function work(s: Sim, p: Staff): void {
  const st = s.state, t = p.task;
  if (t.type === 'heal' && followPatient(s, p)) return;
  if (t.type === 'feed' && followFeedingSpot(s, p)) return;
  if(p.dive){
    const d=p.dive;
    if(!diveIntact(s,p,d)){
      // The player might edit or drain a tank in the middle of a dive.
      if(d.outside>=0&&d.outside<st.world.w*st.world.h){
        const exit=mid(s,d.outside);p.x=p.px=exit.x;p.y=p.py=exit.y;
      }
      drop(s,p);return;
    }
    const here=divePose(st.world,d,st.tick);
    p.x=here.x;p.y=here.y;
    const next=divePose(st.world,d,st.tick+3);
    if(Math.hypot(next.x-p.x,next.y-p.y)>.001)face(p,next.x,next.y,.42);
    else if(here.still)face(p,mid(s,d.tiles[d.tiles.length-2]??d.outside).x,mid(s,d.tiles[d.tiles.length-2]??d.outside).y,.083);
    if(!d.served&&st.tick>=workAt(d)){
      complete(s,p);d.served=true;
    }
    if(st.tick>=p.until)drop(s,p);
    return;
  }
  if (t.type === 'observe') {
    const e=s.d.byId.exhibit(t.id),a=e&&fieldSubject(s,e,t.tile);
    if(a)face(p,a.x,a.y,.22);
  }
  if (t.type === 'talk') talk(s, p);
  if (st.tick < p.until) return;
  if (t.type === 'capture') { load(s, p); return; }
  if (t.type === 'clean' && muckOut(s, p)) return;
  complete(s,p);drop(s,p);
}
/** One heap after another. True while there is more to do, or when something more pressing calls the keeper away from the rest. */
function muckOut(s: Sim, p: Staff): boolean {
  const e = s.d.byId.exhibit(p.task.id); if (!e || e.tank || s.d.exhibitAt[under(s, p.x, p.y)] !== e.id) return false;
  const lifted = shovel(s, e, p); if (lifted) compost(s, e, p, lifted);
  const next = nearestWaste(s, e, p); if (!next) return false;
  // Only interrupt this round if the urgent job can actually be reached.
  const [first] = jobsFor(s, p, 1), duty = dutyOf(p);
  if ((first?.type === 'feed' && first.score > PRESSING || first?.type === 'capture') &&
      !(s.state.tick < duty.skipTo && duty.skip.includes(`${first.type}:${first.id}`)) &&
      setOut(s, p, first)) {
    duty.tries = 0;
    return true;
  }
  return !!groundRoute(s, under(s, p.x, p.y), under(s, next.x, next.y), true) && setOut(s, p, { type: 'clean', id: e.id, tile: under(s, next.x, next.y) });
}
function complete(s:Sim,p:Staff){
  const st=s.state;
  if (finish(s, p)) {
    jobDone(s.state,p); p.done++;
    // Each job teaches a little less than the one before.
    p.skill = Math.min(1, p.skill + (1 - p.skill) * 0.011 * (st.research.done.includes('keeper_training') ? 2 : 1));
  }
}
/** Apply the result. False when the job had vanished by the time it was done. */
function finish(s: Sim, p: Staff): boolean {
  const st = s.state, w = st.world, { type, id } = p.task, e = type === 'feed' || type === 'clean' || type === 'filter'|| type==='dive' ? s.d.byId.exhibit(id) : undefined;
  switch (type) {
    case 'prepare': case 'observe': return study(s,p);
    case 'feed': {
      const n = e && rounds(s).herd.get(e.id)?.n;
      if (!e || !n) return false;
      // Billed by the days since the last delivery, so a month of feed costs a month of feed however often it is brought.
      const days = Math.min(1, (st.tick - (e.fedAt ?? st.tick - TICKS_PER_MONTH / 10)) / TICKS_PER_MONTH);
      let cost = 0;
      for (const a of st.animals) if (a.exhibit === e.id) cost += SPECIES[a.species].foodCost;
      e.food = Math.max(e.food, larder(n)); e.fedAt = st.tick;
      s.book('feed', -cost * days * (served(s, 'keeper_station', p.x, p.y) ? 0.9 : 1), p.x, p.y);
      return true;
    }
    case 'clean': {
      if (!e) return false;
      const lifted = Math.min(e.dirt, 70 + 30 * p.skill);
      compost(s, e, p, lifted); clearWaste(s, e); e.dirt -= lifted;
      return true;
    }
    case 'dive':
      if(!e?.tank||!p.dive)return false;
      e.waterQuality=Math.min(100,e.waterQuality+10+10*p.skill);
      e.dirt=Math.max(0,e.dirt-16-12*p.skill);
      return true;
    case 'filter': if (!e) return false; e.waterQuality = Math.min(100, e.waterQuality + 20 + 25 * p.skill); return true;
    case 'heal': {
      const a = animalOf(s, p);
      if (!a) return false;
      const was = a.sick;
      a.sick = null; a.treated = st.tick; a.health = Math.min(100, a.health + 28 + 25 * p.skill);
      if (was) s.say('good', `${p.name} has treated ${a.name}, who will feel better soon.`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
      return true;
    }
    case 'empty': case 'sweep': {
      const tile = p.task.tile, bin = binAt(s, tile);
      if (bin) bin.litterLoad = 0;
      w.litter[tile] = 0;
      // Only sweep as far as the next connected paving stone. A fence
      // or a change of level may separate two adjacent path tiles.
      for (const n of [tile - 1, tile + 1, tile - w.w, tile + w.w])
        if (w.litter[n] && stepOpen(s, tile, n)) w.litter[n] = 0;
      return true;
    }
    case 'repair': return mend(s, p, id);
    case 'talk': return true;
    default: return false;
  }
}
// A repair can turn into a rebuild on the way. A replacement by the
// player, a cleared site or a new crossing cancels the trip instead.
function repairNeeded(s: Sim, edge: number): boolean {
  const { world, freeBuild, money } = s.state;
  if (world.barrier[edge]) return world.barrierCond[edge] < 100;
  const gap = gapAt(s, edge);
  return !!gap && (freeBuild || money >= priceOf(gap));
}
/** Mend a section: the worn edge and its worn neighbours along the same line. */
function mend(s: Sim, p: Staff, edge: number): boolean {
  const w = s.state.world;
  if (!w.barrier[edge]) return rebuild(s, p, edge);
  let cost = 0;
  for (const e of repairRun(s, edge)) {
    if (e !== edge && w.barrierCond[e] >= Math.max(MEND_BELOW + 12, mendBelow(s, e))) continue;
    const price = mendCost(w.barrier[e], w.barrierCond[e]);
    cost += price;
    charge(s as SimCore, price, [], [e]);
    w.barrierCond[e] = 100;
  }
  if (cost > 0) s.book('upkeep', -cost, p.x, p.y);
  return true;
}
/** Put back a section that came down by itself, and any that fell beside it, for what they cost. */
function rebuild(s: Sim, p: Staff, edge: number): boolean {
  const st = s.state, w = st.world, at = edgeMid(w, edge), touched = nothingTouched();
  let left = st.freeBuild ? Infinity : st.money, cost = 0, what = '';
  for (const f of gaps(s).sort((a, b) => (a.edge === edge ? -1 : b.edge === edge ? 1 : a.edge - b.edge))) {
    const m = edgeMid(w, f.edge), price = priceOf(f);
    if (Math.abs(m.x - at.x) + Math.abs(m.y - at.y) > 2 || price > left) continue;
    left -= price; cost += price; what ||= barrierDef(f.barrier)?.name.toLowerCase() ?? 'fence';
    w.barrier[f.edge] = f.barrier; w.barrierCond[f.edge] = 100; touched.edges.add(f.edge);
  }
  if (!touched.edges.size) return false;
  clearFallen(s, touched.edges);
  s.book('construction', -cost, at.x, at.y);
  settle(s as SimCore, touched, null);
  const e = edgeTiles(w, edge).map(t => (t < 0 ? undefined : s.d.byId.exhibit(s.d.exhibitAt[t]))).find(Boolean);
  // A closed loop restores its exhibits during settle. Attribute each
  // panel after that, splitting shared walls in the same way as building.
  for (const panel of touched.edges) charge(s as SimCore, barrierDef(w.barrier[panel])!.cost, [], [panel]);
  s.say('good', `${p.name} has fixed the ${what}${e ? ` at ${e.name}` : ''}.`, at, e && { type: 'exhibit', id: e.id });
  return true;
}
/** What a zookeeper carries out of an exhibit is worth a little to a zoo with somewhere to rot it down. */
function compost(s: Sim, e: Exhibit, p: Staff, dirt: number): void {
  if (!s.state.buildings.some(b => b.def === 'compost' && b.open)) return;
  const heads = s.d.animalsIn(e.id), bulk = heads.reduce((n, a) => n + 0.4 + SPECIES[a.species].size, 0);
  if (bulk > 0) s.book('shops', Math.round((2 + 1.6 * bulk) * dirt / 60 * 100) / 100, p.x, p.y);
}
function talk(s: Sim, p: Staff): void {
  const st = s.state, id = p.task.id;
  const stage = hosting(s, p);
  if (stage) {
    p.until = st.tick + 2;
    face(p, stage.x + 0.5, stage.y + 0.5, 0.2);
    return;
  }
  let cx = 0, cy = 0, n = 0;
  for (const g of st.guests) if (g.state === 'view' && g.goal.id === id && dist(g.x, g.y, p.x, p.y) < 3.8) {
    n++; cx += g.x; cy += g.y;
    if ((st.tick + g.id) % 12 === 0) hearTalk(s, g, p.name, id, p.skill);
  }
  if (n) face(p, cx / n, cy / n, 0.2);
  else { const v = viewSpotInfo(s, id).find(q => q.tile === p.task.tile); if (v) face(p, v.lookX, v.lookY, 0.2); if (p.until - st.tick > 12) p.until = st.tick + 12; }
}

/* ------------------------------------------------------------------ animals on the wrong side of the fence */
/** Close in on a loose animal. True when this tick is used up. */
function chase(s: Sim, p: Staff): boolean {
  const st = s.state, now = st.tick, d = dutyOf(p), a = animalOf(s, p);
  if (!a || a.exhibit) { drop(s, p); return true; }
  const far = dist(a.x, a.y, p.x, p.y);
  if (p.role === 'vet' && a.sedated <= now && far < DART) {
    a.sedated = now + 500;
    if (!homeFor(s, a)) {
      // One piece of news for all of them, and none at all while their own exhibit is being mended.
      const wet = (o: Animal) => SPECIES[o.species].water === 'aquatic', others = st.animals.filter(o => o !== a && !o.exhibit && wet(o) === wet(a)), lately = (o: Animal) => o.unhoused !== undefined && now - o.unhoused <= 2 * TICKS_PER_MONTH;
      if (!lately(a) && !others.some(lately) && !onTheMend(s, a)) {
        a.unhoused = now;
        s.say('bad', `${a.name} is asleep and has no exhibit to go to${others.length ? `, and ${others.length === 1 ? 'one more animal is' : `${others.length} more animals are`} out` : ''}. Build one and ${p.name} will do the rest.`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
      }
      jobDone(s.state,p); p.done++; drop(s, p); return true;
    }
  }
  if (far < ARM) {
    a.sedated = Math.max(a.sedated, now + 60);          // danger 0 animals are simply held
    p.path = []; d.sx = d.sy = -1; face(p, a.x, a.y, 1);
    startWork(s, p);
    return true;
  }
  if (!p.path.length || ((now + p.id) % 8 === 0 && under(s, a.x, a.y) !== p.task.tile)) {
    const tile = standable(s, under(s, a.x, a.y), 2);
    if (tile < 0 || !setOut(s, p, { type: 'capture', id: a.id, tile })) {
      if (++d.tries > 5) { a.sedated = Math.max(a.sedated, now + 60); d.carry = a.id; bringHome(s, p); }  // wedged somewhere nobody can walk to
      else p.until = now + 6;
      return !p.path.length;
    }
    if (p.path.length === 0) { d.sx = a.x; d.sy = a.y; }
  }
  return false;
}
/** The animal is on the trolley. Head for its exhibit. */
function load(s: Sim, p: Staff): void {
  const d = dutyOf(p), a = animalOf(s, p), e = a && !a.exhibit ? homeFor(s, a) : null;
  if (!a || !e) { drop(s, p); return; }
  d.carry = a.id; d.tries = 0;
  const tile = workTile(s, e, e.foodAt), direct = tile >= 0 && setOut(s, p, { type: 'capture', id: a.id, tile });
  if (direct) return;
  const rim = overTheFence(s, e, under(s, p.x, p.y));
  if (rim < 0 || !setOut(s, p, { type: 'capture', id: a.id, tile: rim })) bringHome(s, p);
}
/** Keep the animal with its carrier. False when it is no longer theirs to carry. */
function haul(s: Sim, p: Staff): boolean {
  const a = s.d.byId.animal(dutyOf(p).carry), at = s.d.exhibitAt, here = at[under(s, p.x, p.y)];
  // Once through the gate it counts as a resident, and the walk to a quiet corner goes on.
  if (!a || (a.exhibit && a.exhibit !== here)) { drop(s, p); return false; }
  a.px = a.x; a.py = a.y;
  let x = p.x - Math.cos(p.heading) * 0.55, y = p.y - Math.sin(p.heading) * 0.55;
  // It lives wherever it is standing, so it must not swing over somebody else's fence on a corner.
  const behind = at[under(s, x, y)];
  if (behind && behind !== here) { x = p.x; y = p.y; }
  const inside = at[under(s, x, y)]; if (inside && inside !== a.exhibit) joins(s, a, inside);
  a.x = a.tx = x; a.y = a.ty = y; a.exhibit = inside; a.escaped = !a.exhibit;
  a.heading = p.heading; a.sedated = Math.max(a.sedated, s.state.tick + 20);
  return true;
}
function deliver(s: Sim, p: Staff): void {
  const a = s.d.byId.animal(dutyOf(p).carry), here = under(s, p.x, p.y), e = a && homeFor(s, a);
  if (!a || !e) { drop(s, p); return; }
  const g = gateTiles(s, e), at = mid(s, p.task.tile), close = s.d.exhibitAt[here] === e.id ? here : g.in;
  // The exhibit may have been redrawn on the way. If this is not its fence, set out again.
  if (s.d.exhibitAt[here] !== e.id && dist(at.x, at.y, ...nearestPoint(s, e, at)) > 1.6 && ++dutyOf(p).tries < 4) { load(s, p); return; }
  settleIn(s, p, a, e, close);
}
function nearestPoint(s: Sim, e: Exhibit, at: { x: number; y: number }): [number, number] {
  let best = mid(s, e.tiles[0]);
  for (const t of e.tiles) { const c = mid(s, t); if (dist(c.x, c.y, at.x, at.y) < dist(best.x, best.y, at.x, at.y)) best = c; }
  return [best.x, best.y];
}
/** Last resort when no walk will do: lift it straight in. */
function bringHome(s: Sim, p: Staff): void {
  const a = s.d.byId.animal(dutyOf(p).carry), e = a && homeFor(s, a);
  if (a && e) settleIn(s, p, a, e, gateTiles(s, e).in); else drop(s, p);
}
function settleIn(s: Sim, p: Staff, a: Animal, e: Exhibit, tile: number): void {
  const now = s.state.tick, spot = standable(s, tile >= 0 ? tile : e.tiles[0]), c = mid(s, spot >= 0 && s.d.exhibitAt[spot] === e.id ? spot : e.tiles[0]);
  joins(s, a, e.id); a.exhibit = a.home = e.id; a.escaped = false; a.sedated = now + 30; a.groomWith = undefined;
  a.x = a.px = a.tx = c.x; a.y = a.py = a.ty = c.y;
  a.z = a.pz = a.tz = e.tank ? TANK_DEPTH / 2 : 0;
  if(e.tank)placeOnReef(s,a);
  a.act = 'idle'; a.actUntil = now + 30;
  s.say('good', `${p.name} has brought ${a.name} safely back to ${e.name}.`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
  jobDone(s.state,p); p.done++;
  p.skill = Math.min(1, p.skill + (1 - p.skill) * 0.03);
  drop(s, p, 10);
}

/** Pick a guide for an advertised talk before dispatching casual talks
 * at a viewing rail. An assigned guide can leave a patrol, take an open
 * path and set up in time. A live audience never loses its guide. */
function dispatchGuides(s:Sim){
  const now=s.state.tick;
  const due=stations(s).flatMap(b=>{
    const f=b.feeding;
    if(!b.open||!f?.exhibit||f.tile<0||f.guide||f.until)return [];
    const left=f.next-now;
    if(left>LEAD)return left<=setupLead(b)&&(left-LEAD)%20===0?[f]:[];
    return left>0&&(left%10===0||left===LEAD-1)?[f]:[];
  });
  if(!due.length)return;
  const guides=s.state.staff.filter(p=>p.role==='educator');
  const free=guides.filter(p=>p.task.type!=='talk'||!hosting(s,p));
  const pending=due.map(f=>({
    f,team:free.filter(p=>!p.assigned.length||p.assigned.includes(f.exhibit)),
  })).sort((a,b)=>a.f.next-b.f.next||a.team.length-b.team.length);
  const sent=new Set<Staff>();
  for(const {f,team} of pending){
    if(guides.some(p=>p.task.type==='talk'&&p.task.id===f.exhibit&&p.task.tile===f.tile))continue;
    const target=mid(s,f.tile);
    const distance=(p:Staff)=>dist(p.x,p.y,target.x,target.y);
    let best:Staff|undefined,score=Infinity,travel=0;
    // Check routes for the nearest candidates. A fence or lake can turn
    // the shortest straight line into a long walk round the exhibit.
    const options=team.filter(p=>!sent.has(p)).sort((a,b)=>distance(a)-distance(b));
    for(const p of options.slice(0,6)){
      const from=under(s,p.x,p.y);
      const route=groundRoute(s,from,f.tile,true);
      if(!route)continue;
      let time=0,last:{x:number;y:number}=p;
      for(const t of route){
        const to=mid(s,t),ground=footing(s,t);
        const speed=ground<=10?PATH_SPEED[s.state.world.path[t]]:ground<50?.85:.5;
        time+=dist(last.x,last.y,to.x,to.y)/(STRIDE*speed);
        last=to;
      }
      // Keep local staff close to home when two guides can be there
      // in good time. Do not send a distant guide past someone free.
      const cost=time+(p.assigned.length?0:12)+(p.task.type==='talk'&&p.state==='work'?8:0);
      if(cost<score){score=cost;best=p;travel=time;}
    }
    // Leave a nearby guide at the rail until setup is actually due.
    if(f.next-now>LEAD && travel+46<f.next-now)continue;
    if(best&&setOut(s,best,{type:'talk',id:f.exhibit,tile:f.tile})){
      dutyOf(best).tries=0;sent.add(best);
    }
  }
}

/** A moved patient needs another visit. Tank and over-the-fence treatments use the outside rim. */
function visitStillValid(s: Sim, p: Staff): boolean {
  const a = animalOf(s, p), id = a?.exhibit;
  if (!a || !id || (p.assigned.length && !p.assigned.includes(id))) return false;
  if (p.state === 'walk' && !a.sick && a.health >= 45) return false;
  const t = p.task.tile, at = s.d.exhibitAt, width = s.state.world.w;
  if (at[t] === id) return true;
  if (at[t]) {
    // An entirely enclosed habitat can have a service gate into its neighbour.
    const e = s.d.byId.exhibit(id);
    return !!e && gateTiles(s, e).out === t;
  }
  return at[t - width] === id || at[t + width] === id ||
    (t % width > 0 && at[t - 1] === id) || ((t + 1) % width > 0 && at[t + 1] === id);
}

/* ------------------------------------------------------------------ every tick */
export function tickStaff(s: Sim): void {
  const st = s.state, now = st.tick;
  dispatchGuides(s);
  // Remember where everybody lives, for the day somebody is found outside.
  if (now % 20 === 3) for (const a of st.animals) if (a.exhibit) a.home = a.exhibit;
  for (const p of st.staff) {
    p.px = p.x; p.py = p.y;
    const { type, tile } = p.task;
    if (type === 'heal' && !visitStillValid(s, p)) { drop(s, p, 0); continue; }
    if (type === 'repair' && !repairNeeded(s, p.task.id)) { drop(s, p, 0); continue; }
    // Demolition and a colleague's nearby sweep can make a trip obsolete.
    if ((type === 'empty' || type === 'sweep') && !st.world.litter[tile] && !binAt(s, tile)?.litterLoad) {
      drop(s, p, 0);
      continue;
    }
    workTick(st,p);
    if (p.state === 'walk') walk(s, p);
    else if (p.state === 'work') work(s, p);
    else if (now >= p.until) {
      const d = dutyOf(p);
      d.carry = 0;                                       // the player may have picked them up in mid-errand
      if ((now + p.id) % 4 === 0 && !findWork(s, p)) patrol(s, p);
    } else if ((p.role === 'groundskeeper' || p.role === 'keeper' || p.role === 'aquarist' || p.role === 'vet') && (now + p.id) % LOOK_ROUND === 0) {
      // Notice new work during the idle interval between patrols, too.
      findWork(s, p);
    }
  }
}
