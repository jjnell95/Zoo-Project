import { depthOf, tankDepth } from '../core/tank-depth.ts';
import { EVENT_LEAD } from '../core/events.ts';
import { maxCast, runTime, type MarineProgram, type ShowRun } from '../core/marine.ts';
import { displayPose, swimCircuit } from './acts.ts';
// The show stadium. Every few days the dolphins, orcas, sea lions or belugas of a tank nearby put on a show: the doors open, guests buy a ticket and
// sit down, and the performers leap in time. Tired, hungry, sick or unhappy animals stay out of it, and with none of them fit there is no show.
import type { Animal, Building, Exhibit, Sim, SpeciesDef } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { angDiff, clamp, footprint } from '../core/grid.ts';
import { APPETITE, yearsOld } from './animal-memory.ts';
import { depthAt, showWaypoint } from './animal-nav.ts';
import { spoken } from './animal-names.ts';
import { centre } from './derive.ts';
import { doorTile, entranceTile, FAR, field } from './paths.ts';

declare module '../core/types.ts' {
  interface Animal { showRest?: number }
  interface GameState { shows?: number }            // shows given since the zoo opened
  interface Building { toldShow?: number }          // tick of the last word about a show that was called off
}
/** Who performs. Kept as words, so a species can be listed before it is in the catalog. */
const STARS = new Set<string>(['spinner_dolphin', 'risso', 'fur_seal', 'commerson', 'pacific_dolphin', 'harbor_seal', 'dolphin', 'orca', 'sea_lion', 'south_american_sea_lion', 'beluga']);
export const REACH = 8;                             // tiles from the stadium to the nearest water of its tank
export const LENGTH = 90;                           // ticks a show runs
export const EVERY = 10 * TICKS_PER_DAY;
const GATHER = EVENT_LEAD, LATE = 30, AGAIN = 2 * TICKS_PER_DAY;   // from the start of one to the next, doors open before it, latecomers let in, and before trying again
const CAST = 6;
const SHOW_COST = 3;                                // extra hunger spent on a performance

const isStadium = (b: Building) => BUILDINGS[b.def].role === 'show';
interface Bill { stamp: number; count: number; list: Building[] }
const bills = new WeakMap<Sim, Bill>();
export function stadiums(s: Sim): Building[] {
  let k = bills.get(s);
  if (!k || k.stamp !== s.d.versions.buildings || k.count !== s.state.buildings.length) bills.set(s, k = { stamp: s.d.versions.buildings, count: s.state.buildings.length, list: s.state.buildings.filter(isStadium) });
  return k.list;
}
const middle = (b: Building) => { const [w, d] = footprint(BUILDINGS[b.def], b.rot); return { x: b.x + w / 2, y: b.y + d / 2 }; };
/** The player can leave casting to the keepers or pick individual residents. */
export const canStar = (a: Animal) => STARS.has(a.species);
export function resting(s: Sim, a: Animal, venue?:Building, program=venue?.program): string {
  if (!canStar(a)) return 'Does not take part';
  if (a.escaped || a.sedated > s.state.tick) return 'In care';
  if (a.sick) return 'Sick';
  if (a.health <= 55) return 'Recovering';
  // Long programmes can run for nearly two weeks. Leave enough for the
  // trip back to the feeding spot before the low-food warning at 14.
  const days = Math.ceil((program ? runTime(program) : LENGTH) / TICKS_PER_DAY);
  if (a.hunger <= Math.max(30, 14 + SHOW_COST + (days + 2) * APPETITE)) return 'Hungry';
  if (a.energy <= 42) return 'Tired';
  if (a.composure <= 40) return 'Needs quiet';
  if (a.happiness <= 50) return 'Not happy enough';
  if (yearsOld(s,a) < SPECIES[a.species].maturity*.5) return 'Too young';
  if ((a.showRest ?? 0) > s.state.tick) return 'Resting after a show';
  if (stadiums(s).some(b=>b!==venue && b.show?.performers.includes(a.id))) return 'At another show';
  return '';
}
export function stageDistance(s: Sim, b: Building, e: Exhibit): number {
  const m=middle(b), [w,d]=footprint(BUILDINGS[b.def],b.rot);
  let far=Infinity;
  for (const t of e.tiles) {
    const c=centre(s.state.world,t);
    far=Math.min(far,Math.hypot(Math.max(0,Math.abs(c.x-m.x)-w/2), Math.max(0,Math.abs(c.y-m.y)-d/2)));
  }
  return far;
}
export function showTanks(s:Sim,b:Building) {
  return s.state.exhibits.filter(e=>e.tank).map(tank=>({tank,distance:stageDistance(s,b,tank)}))
    .filter(r=>r.distance<=REACH).sort((a,b)=>a.distance-b.distance);
}
export function chooseStage(s: Sim, b: Building, p?: MarineProgram): Exhibit | null {
  if (p?.tank) {
    const e=s.d.byId.exhibit(p.tank);
    return e?.tank && stageDistance(s,b,e)<=REACH ? e : null;
  }
  return showTanks(s,b).find(({tank})=>s.d.animalsIn(tank.id).some(canStar))?.tank ?? null;
}
export function stageFor(s: Sim, b: Building): Exhibit | null {
  const e=b.show?.tank?s.d.byId.exhibit(b.show.tank):chooseStage(s,b,b.program);
  return e?.tank && s.d.animalsIn(e.id).some(a=>canStar(a)&&(!b.program?.cast.length||b.show?.tank||b.program.cast.includes(a.id))) ? e : null;
}
/** A numbered cast is a promise. If someone cannot take part, leave that place open. */
export function casting(s:Sim,b:Building,tank:number,p?:MarineProgram):Animal[] {
  const ready=s.d.animalsIn(tank).filter(a=>!resting(s,a,b,p));
  if (p?.cast.length) return p.cast.flatMap(id=>ready.filter(a=>a.id===id));
  return ready.sort((a,b)=>b.energy-a.energy||a.id-b.id).slice(0,p?maxCast(p.stage):CAST);
}
export function showProblem(s:Sim,b:Building,p?:MarineProgram,live=false) {
  if (live) {
    if (s.state.planning) return 'Open the zoo first. You can rehearse while building.';
    if (!b.open) return 'Open the stadium first.';
    if (b.show?.tank) return b.show.until?'A show is running.':'The audience is gathering.';
    if (b.show?.ended && s.state.tick < b.show.ended+TICKS_PER_DAY) return 'Give the performers a day off.';
    const door=doorTile(s,b);
    if (door<0 || field(s,entranceTile(s))[door]>=FAR) return 'Connect the front of the stadium to the entrance with a path.';
  }
  const tank=chooseStage(s,b,p);
  if (!tank) return p?.tank?'Choose another tank within eight tiles.':'Build a tank within eight tiles and adopt show animals.';
  const options=s.d.animalsIn(tank.id).filter(a=>canStar(a)&&(!p?.cast.length||p.cast.includes(a.id)));
  if (!options.length) return p?.cast.length?'Choose performers who still live here.':'This tank needs show animals.';
  if (!casting(s,b,tank.id,p).length) return 'Nobody is ready yet. '+options[0].name+' · '+resting(s,options[0],b,p)+'.';
  return '';
}
export const duration = (w: ShowRun) => w.bill ? runTime(w.bill) : LENGTH;
/** Start-to-start cadence for a monthly program. Even six long acts
 * leave more than eight days of rest. An extra performance may use up a
 * regular date, but never shifts the calendar. */
export function monthlySlot(start:number,end:number,reserved=start+TICKS_PER_MONTH) {
  const rest=end+8*TICKS_PER_DAY;
  return reserved+TICKS_PER_MONTH*Math.max(0,Math.ceil((rest-reserved)/TICKS_PER_MONTH));
}
export function nextShow(s:Sim,b:Building): number {
  const w=b.show;
  if (w?.tank || w?.called) return w.next;
  const gap=b.program?.days;
  if (gap===0) return 0;
  if (!w&&b.eventDelay)return s.state.tick+b.eventDelay;
  if (w && w.gap===gap) return w.next;
  const now=s.state.tick;
  if (gap==='monthly') {
    if (w?.next && w.next>=now+GATHER) return w.next;
    return w?.ended ? Math.max(now+GATHER,monthlySlot(w.last??w.ended,w.ended)) : now+GATHER+AGAIN;
  }
  return w?.ended && gap ? Math.max(now+GATHER,w.ended+gap*TICKS_PER_DAY) : now+GATHER+AGAIN;
}
export function moveShow(b:Building,next:number) {
  const w=b.show??=emptyShow(next);
  w.next=next;pace(b,w);
}
function emptyShow(next:number): ShowRun { return {next,until:0,tank:0,performers:[]}; }
export function callShow(s:Sim,b:Building):void {
  const regular=b.program?.days==='monthly'?nextShow(s,b):0;
  const w=b.show??=emptyShow(0);
  if(regular)w.reserved=regular;
  w.called=true; w.next=s.state.tick+GATHER;
  openDoors(s,b,w,chooseStage(s,b,b.program)!);
}
function openDoors(s: Sim,b: Building,w: ShowRun,tank: Exhibit) {
  w.tank=tank.id;
  if (b.program) w.bill=structuredClone(b.program);
  else delete w.bill;
}
/** Can people get in just now? */
export const boarding = (s: Sim, b: Building): boolean => { const w = b.show, now = s.state.tick; return !!w && w.tank !== 0 && b.open && now >= w.next - GATHER && now < w.next + LATE && (w.until === 0 || w.until > now); };
/** When the doors close: a little way into the show. Whoever cannot be there by then need not set out. */
export const lastCall = (b: Building): number => (b.show ? b.show.next + LATE : 0);
/** When the show that is boarding or running is over. */
export const curtain = (b: Building): number => (b.show ? b.show.until || b.show.next + duration(b.show) : 0);
/** Does this stadium put on shows people can get to? It counts as something to see. */
export const inBusiness = (s: Sim, b: Building): boolean => b.open && (b.program?.days!==0 || !!b.show?.tank) && !!stageFor(s, b) && field(s, entranceTile(s))[doorTile(s, b)] < FAR;

export function tickShows(s: Sim): void {
  const now=s.state.tick;
  for (const b of stadiums(s)) {
    if(!b.show&&b.eventDelay){
      b.show=emptyShow(now+b.eventDelay);pace(b,b.show);
    }
    const w=b.show??=emptyShow(now+GATHER+AGAIN);
    if (w.until) {
      // Undoing a sale can bring a stadium back long after its show was due to end. That show never finished.
      if (now>=w.until || !b.open) { finish(s,b,now===w.until); continue; }
      // Stop for a sick or moved animal even after the show has begun.
      const tank=s.d.byId.exhibit(w.tank);
      const out=w.performers.some(id=>{
        const a=s.d.byId.animal(id);
        return !a || a.exhibit!==w.tank || a.escaped || a.sick || a.sedated>now || a.energy<18 || a.health<45;
      });
      // The cast went home when the stadium was sold, and an undo does not call them back.
      const gone=!w.performers.some(id=>s.d.byId.animal(id)?.act==='show');
      if (out || gone || !tank?.tank || stageDistance(s,b,tank)>REACH) finish(s,b,false);
      continue;
    }
    if (!w.tank) {
      w.next=nextShow(s,b);
      pace(b,w);
      if (!w.next || now<w.next-GATHER) continue;
      const tank=b.open && doorTile(s,b)>=0 ? chooseStage(s,b,b.program) : null;
      if (!tank || !casting(s,b,tank.id,b.program).length) {
        w.next=b.program?.days==='monthly'?w.next+TICKS_PER_MONTH:now+GATHER+AGAIN;
        const a=tank && s.d.animalsIn(tank.id).find(o=>canStar(o)&&(!b.program?.cast.length||b.program.cast.includes(o.id)));
        if (a) sorry(s,b,a);
        else if (tank && b.program?.cast.length) recast(s,b);
        continue;
      }
      openDoors(s,b,w,tank);
    }
    const tank=s.d.byId.exhibit(w.tank);
    if (!b.open || !tank?.tank || stageDistance(s,b,tank)>REACH || doorTile(s,b)<0) { finish(s,b,false); continue; }
    if (now<w.next) continue;
    const cast=casting(s,b,w.tank,w.bill);
    if (!cast.length) { finish(s,b,false); continue; }
    startShow(s,b,w,cast);
  }
}
function pace(b:Building,w:ShowRun) {
  if (b.program) w.gap=b.program.days; else delete w.gap;
}
export function startShow(s:Sim,b:Building,w:ShowRun,cast:Animal[]) {
  w.performers=cast.map(a=>a.id);
  w.until=w.next+duration(w);
  for (const a of cast) { a.act='show'; a.actUntil=w.until; a.plan='show'; }
  const name=w.bill?.title;
  if (!s.state.shows || w.called) s.say('good', name ? name+' is starting!' :
    `The ${s.state.shows?'':'first '}${spoken(cast[0].species)[0]} show is starting!`,middle(b),{type:'building',id:b.id});
}
function finish(s: Sim, b: Building, complete:boolean): void {
  const w=b.show!, now=s.state.tick;
  for (const id of w.performers) {
    const a=s.d.byId.animal(id);
    if (a && a.act==='show') {
      a.act='swim'; a.plan=null; a.actUntil=now; a.hunger=Math.max(0,a.hunger-SHOW_COST);
      // Give a performer a break even when a second stadium is in range.
      if (w.bill) a.showRest=now+2*TICKS_PER_DAY;
    }
  }
  if (complete) {
    s.state.shows=(s.state.shows??0)+1;
    w.sessions=(w.sessions??0)+1; w.last=w.next; w.ended=now;
  } else if (w.bill) s.say('info',w.bill.title+' was called off. Guests will keep their ticket money.',middle(b),{type:'building',id:b.id});
  w.performers=[]; w.until=0; w.tank=0;
  w.next=b.program?.days==='monthly' ? monthlySlot(w.next,now,w.reserved) :
    !complete ? now+GATHER+AGAIN : b.program ? now+b.program.days*TICKS_PER_DAY : Math.max(now+GATHER+1,w.next+EVERY);
  delete w.reserved; delete w.called; delete w.bill;
  pace(b,w);
  if (w.gap===0) w.next=0;
}
/** Word of a missed show goes out once every two months at most. */
function quiet(s: Sim, b: Building): boolean {
  if (b.toldShow !== undefined && s.state.tick - b.toldShow < 2 * TICKS_PER_MONTH) return true;
  b.toldShow = s.state.tick;
  return false;
}
/** Everybody the player picked has left the tank. */
function recast(s: Sim, b: Building): void {
  if (!quiet(s,b)) s.say('info', `${b.program!.title} has no performers left. Choose a new cast.`, middle(b), { type: 'building', id: b.id });
}
function sorry(s: Sim, b: Building, a: Animal): void {
  if (quiet(s,b)) return;
  const [one, many] = spoken(a.species), several = s.d.animalsIn(a.exhibit).filter(o => o.species === a.species).length > 1, why = resting(s,a,b).toLowerCase().replace(/^needs quiet$/, 'in need of quiet') || 'resting';
  s.say('info', `No show today. The ${several ? many : one} ${several ? 'are' : 'is'} ${why}.`, middle(b), { type: 'building', id: b.id });
}

/* ------------------------------------------------------------------ what the performers do */
const LEAP = 30, UNDER = 0.45, WARM_UP = 16;        // ticks from one leap to the next, the part of it spent under water, and ticks to find their places
/** Fractional time keeps the trunk and flippers turning between simulation ticks. */
export function performancePose(s: Sim, a: Animal, alpha:number) {
  const w=stadiums(s).find(b=>b.show?.performers.includes(a.id))?.show;
  if (!w?.bill || !w.until) return;
  return displayPose(w.bill,a.species,s.state.tick-w.next-1+alpha,w.performers.indexOf(a.id),w.performers.length,depthOf(s,a.exhibit));
}
/** Is the show this animal is in still on? Selling the stadium ends it with nobody left to send the cast home. */
export const onBill = (s: Sim, a: Animal): boolean => stadiums(s).some(b => b.show?.performers.includes(a.id));
/** One tick of a performer. They go round in a ring at the deepest part of the tank, near the seats, and come out of the water by turns, and all at once at the end. */
export function perform(s: Sim, a: Animal, sp: SpeciesDef): boolean {
  const b = stadiums(s).find(q => q.show?.performers.includes(a.id)), w = b?.show, ex = s.d.byId.exhibit(a.exhibit);
  if (!b || !w || !w.until || !ex?.tank) return false;
  const n = w.performers.length, i = w.performers.indexOf(a.id), t = duration(w) - (w.until - s.state.tick), c = arena(s, b, ex), size = sp.size;
  const pose=w.bill?displayPose(w.bill,a.species,t,i,n,tankDepth(ex)):null;
  const turn = pose ? Math.min(.086,.161/c.r) : Math.min(.35,(.15+size*.04)/c.r);
  const lap=swimCircuit((pose?.travel??t)*turn + i*2*Math.PI/n,turn,pose?.flight);
  const px=c.x+lap.x*c.r,py=c.y+lap.z*c.r;
  const target = showWaypoint(s, a, px, py);
  if (!target) return false;
  const dx = target.x - a.x, dy = target.y - a.y, d = Math.hypot(dx, dy), step = Math.min(d, 0.3);
  const placed = d < 0.7 && target.x === px && target.y === py;
  if (d > 1e-4) { a.x += dx / d * step; a.y += dy / d * step; }
  const along = placed ? Math.atan2(lap.dz,lap.dx) : Math.atan2(dy, dx);
  a.heading += clamp(angDiff(a.heading, along), -0.35, 0.35);
  // Odd and even take turns until the last leap, which is everybody's.
  const last = t >= LENGTH - LEAP, k = t - WARM_UP - (!last && i % 2 ? LEAP / 2 : 0), phase = k < 0 ? 0 : last ? (t - (LENGTH - LEAP)) / LEAP : (k % LEAP) / LEAP, top = tankDepth(ex) * 0.9;
  const deep = top - tankDepth(ex) * 0.5 * Math.sin(Math.PI * Math.min(1, phase / UNDER)), high = top + (0.8 + size * 0.7) * Math.sin(Math.PI * Math.max(0, (phase - UNDER) / (1 - UNDER)));
  const z = pose ? (placed ? pose.z : tankDepth(ex)*.63) : !placed || k < 0 && !last ? tankDepth(ex) * 0.6 : phase < UNDER ? deep : high;
  a.pz = a.z; a.z += clamp(z - a.z, -0.35, 0.35); a.tz = a.z; a.tx = px; a.ty = py;
  a.energy = clamp(a.energy - (pose?12/duration(w):0.1), 0, 100); a.stimulation = clamp(a.stimulation + 0.2, 0, 100);
  return true;
}
/** The ring: as deep in the tank as there is room for, and as near the seats. */
export function arena(s: Sim, b: Building, ex: Exhibit): { x: number; y: number; r: number } {
  const m = middle(b);
  let best = ex.tiles[0], top = -Infinity, r = 0;
  for (const t of ex.tiles) {
    const c = centre(s.state.world, t);
    // Depth counts Manhattan steps to a wall tile. A diagonal cut in the
    // glass can be much closer. Inscribe the ring in the clear diamond,
    // leaving room to turn even in a one-tile channel.
    const room = clamp(depthAt(s, t) * Math.SQRT1_2 - 0.1, 0.35, 1.6);
    const score = room * 5 - Math.hypot(c.x - m.x, c.y - m.y) * 0.4;
    if (score > top + 1e-9) { top = score; best = t; r = room; }
  }
  return { ...centre(s.state.world, best), r };
}
