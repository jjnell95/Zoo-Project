import { planDistrict,reconcileDistricts } from './district.ts';
import { placeOnReef } from './reef-contact.ts';
import { stylePlants } from './garden-style.ts';
import { walks, walkStops, type WalkOrder } from '../core/garden-walk.ts';
import { plantBed, plantingTile, walkSites } from './garden-walk.ts';
import { gardenAccess } from './garden-access.ts';
import { plantForm, mixedForm } from '../core/plant-forms.ts';
import { working, WAIT_FOR_DECK } from '../core/browse-deck.ts';
import { changeDeck, closeDeck } from './feedings.ts';
import { planAviary } from './aviary.ts';
import { birdWalkAt, WALK_BIRDS } from '../core/aviary.ts';
import { planGallery } from './gallery.ts';
import { atPortal, galleryAt } from '../core/gallery.ts';
import { editTrail } from './trail-edit.ts';
import { busy, fixture, floorLocks, preservesAccess, type Furnish } from './furnish.ts';
import { patrolLayout } from './path-patrol.ts';
import { validateDivision, type DivideOrder } from './division.ts';
import { current } from '../core/currents.ts';
import { walkIn } from './staff-nav.ts';
import { doorTile, connected, frontAccess } from './paths.ts';
import { serves } from './guest-services.ts';
import { MAX_FACILITIES } from './guest-sites.ts';
import { redraw, type ResizeOrder } from './resize-exhibit.ts';
import { releaseRaft } from './otter-raft.ts';
import { releaseBrood } from './brood.ts';
import { bookEvents, staffTalk } from './visitor-events.ts';
import { isViewPlan } from '../core/visiting.ts';
import { boundaries, joinLabel } from './shared-fence.ts';
import { MAX_GUEST_LIMIT } from '../core/types.ts';
import { startGrowth } from './park-office.ts';
import { CROWDS } from './admissions.ts';
import { isProgram } from '../core/marine.ts';
import { callShow, canStar, chooseStage, showProblem } from './shows.ts';
import { isMountain, mountainField } from './mountains.ts';
import { prehistoricSite } from './paleontology.ts';
import { diveRequest } from './diving.ts';
import { homeSpecies, pinniped, beachAccess, beachIssue } from './coastal.ts';
// Every Command: what it would do, what it costs, and why not. A plan is worked out without touching anything, so preview and
// apply can never disagree. Applying a plan then runs it.
import type { Animal, Building, Command, Exhibit, LedgerKey, Outcome, Prop, SpeciesDef } from '../core/types.ts';
import { MAX_LINES, lineCost, planError, planOfLine, platformAt, sameRoute } from '../core/transport.ts';
import { recall } from './transport.ts';
import type { Sim, LinePlan, TransitLine } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, DIGS, EDGINGS, EDGING_IDS, PATHS, PATH_IDS, PLACES, PROPS, SPECIES, TERRAIN } from '../content/index.ts';
import { edgeMid, edgeTiles, tileEdges, footprint, idx, inside, tx, ty, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { RECENT, removeAnimal, spawnAnimal, transferValue } from './animals.ts';
import { maskFor, standable } from './animal-nav.ts';
import { arrivalHeading, arrivalSpots, type Landing } from './arrival.ts';
import { arrivalOrder } from './community.ts';
import { newStructure, relocated } from './preview-care.ts';
import { perimeterChoices, type FenceOrder } from './exhibit-fence.ts';
import { feedingSite } from './feeding-spot.ts';
import { planActivity } from './animal-activities.ts';
import { invitation } from './enrichment.ts';
import { signOver, standingChange } from './population.ts';
import { breedingPlan } from './breeding.ts';
import { colorsFor } from '../core/animal-colors.ts';
import { spoken } from './animal-names.ts';
import { LEAD, program } from './feedings.ts';
import { carryOver } from './carry.ts';
import { awardIssue, isTrophy, trophyLock } from './trophies.ts';
import { turnCourse } from '../core/lure.ts';
import { adultGroup, canAdoptFamily, arrivalSex, dependents, familyOrder, groupSize, member, plannedSpecies, setPlan, validGroup } from './adoption.ts';
import { habitatFor, starterGroup } from './habitats.ts';
import { placeFor, placeResearch, reach } from './places.ts';
import { cleanupRun, hireStaff, WAGES } from './staff.ts';
import { canDesign, isFacade } from '../content/architecture.ts';
import { affectsExposure } from '../content/buildings.ts';
import { liveLanes, courseProblem } from './lure-lane.ts';
import { dress, same, finish, planLook } from './paint.ts';
import { buildingTiles, centre, propTile, tileOf } from './derive.ts';
import { strungSays } from './treetops.ts';
import { springWarning } from './spring-access.ts';
import { isPost } from '../core/treetops.ts';
import { answer } from './letters.ts';
import { easeEarth } from './smooth.ts';
import { spotOf } from './redo.ts';
import { planStamp, stampSites } from './stamp.ts';
import { barrierAt, inRange, judge, nameAfterResidents, perimeter, placeFood, rimEdges, scanRegions } from './exhibits.ts';
import { ask, charge, ground, react, sites } from './reactions.ts';
import { clearFallen } from './ruins.ts';
import { begin, commit, putBuilding, putProps, setByte, settle, takeBuildings, takeProps } from './sim-edit.ts';
import { cents, cleanName, type Edit, type SimCore } from './sim-core.ts';
import { putDown } from './trespass.ts';
import { growsOn, plantingError } from '../core/roots.ts';
import { corners, moveEarth, terrainIndex, tilesAt, waterAt, MAX_LEVEL, MAX_STEP, SCULPT } from './world.ts';

const REFUND = 0.5;
const OUTSIDE = 'That tile is outside your land.';

/** `build` plans change the zoo through an Edit and can be undone, and `after` runs once the exhibits have been matched with it. The others act at once. A `quiet` act is no event: undo is as exact after it as before. */
interface Plan extends Outcome { key?: LedgerKey; at?: { x: number; y: number }; build?: (ed: Edit) => number[] | void; after?: () => void; act?: () => number[] | void; quiet?: boolean }
const no = (reason: string, bad: number[] = [], cost = 0): Plan => ({ ok: false, cost, reason, ...(bad.length ? { bad } : {}) });
const lower = (s: string) => s.toLowerCase();
const the = (b: Building) => `the ${lower(BUILDINGS[b.def].name)}`;
const The = (b: Building) => `The ${lower(BUILDINGS[b.def].name)}`;
const real = (...v: number[]) => v.every(Number.isFinite);
/** Look a name up in the catalogue. Words every object answers to, such as "constructor", are not in it. */
const entry = <T extends object, K extends keyof T>(table: T, id: K): T[K] | undefined => (Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined);

/* ------------------------------------------------------------------ what is where */
const onMap = (c: SimCore, t: number) => Number.isInteger(t) && t >= 0 && t < c.state.world.owned.length;
const mine = (c: SimCore, t: number) => onMap(c, t) && (c.free || c.state.world.owned[t] === 1);
const gateTile = (c: SimCore) => idx(c.state.world, c.state.entrance.x, c.state.entrance.y);
const buildingOn = (c: SimCore, t: number): Building | undefined => (c.d.buildingAt[t] ? c.d.byId.building(c.d.buildingAt[t]) : undefined);
/** A building with walls, as opposed to a bench on a path. */
const wallsOn = (c: SimCore, t: number) => { const b = buildingOn(c, t); return b && !BUILDINGS[b.def].onPath ? b : undefined; };
const exhibitOn = (c: SimCore, t: number): Exhibit | undefined => (c.d.exhibitAt[t] ? c.d.byId.exhibit(c.d.exhibitAt[t]) : undefined);
const levels = (c: SimCore, t: number) => corners(c.state.world, t).map(v => c.state.world.heights[v]);
const slope = (c: SimCore, t: number) => { const l = levels(c, t); return Math.max(...l) - Math.min(...l); };

/** The command keeps its own per-site decisions for preview and commit.
 * Undefined means already correct, with neither a charge nor a tint. */
class Sieve {
  good:number[]=[]; bad:number[]=[]; why='';
  issues:NonNullable<Outcome['declined']>=[];
  constructor(ids:number[],test:(id:number)=>string|null|undefined){
    for(const id of new Set(ids)){
      const r=test(id);
      if(r){this.bad.push(id);this.issues.push({at:id,reason:r});this.why||=r;}
      else if(r===null)this.good.push(id);
    }
  }
  denied(other='',cost=0):Plan{
    const p=no(this.why||other,this.bad,cost);
    if(this.issues.length)p.declined=this.issues;
    return p;
  }
  get rest(){
    return this.bad.length?{accepted:this.good,bad:this.bad,reason:this.why,declined:this.issues}:{accepted:this.good};
  }
}

/* ------------------------------------------------------------------ ground */
/** Why a corner of the ground has to stay as it is, or null. */
function heldBy(c: SimCore, v: number, but?: Building): string | null {
  for (const t of tilesAt(c.state.world, v)) {
    if (!mine(c, t)) return 'the edge of your land';
    const b = wallsOn(c, t);
    if (b && b !== but) return the(b);
    if(birdWalkAt(c,t))return 'the guest boardwalk';
    if (waterAt(c.state.world, t)) return 'the water';
  }
  return null;
}
export const heldInPlace = (c: SimCore, but?: Building) => (v: number) => heldBy(c, v, but) !== null;
function layEarth(c: SimCore, ed: Edit, moves: Map<number, number>): void {
  const w = c.state.world;
  for (const [v, l] of moves) { setByte(ed, w.heights, v, l); for (const t of tilesAt(w, v)) ed.touched.ground.add(t); }
}

function planTerrain(c: SimCore, cmd: Extract<Command, { type: 'terrain' }>): Plan {
  const def = entry(TERRAIN, cmd.terrain), w = c.state.world;
  // A mixed plan is one edit and one charge, including when the same
  // tile was brushed several times. Only the final material counts.
  const plan = cmd.soils;
  if (plan !== undefined && (!Array.isArray(plan) || plan.length !== cmd.tiles.length || plan.some(id => !entry(TERRAIN, id)))) return no('Every tile needs a terrain type.');
  const paints = plan && new Map(cmd.tiles.map((t, i) => [t, plan[i]]));
  const surface = (tile: number) => paints?.get(tile) ?? cmd.terrain;
  if (!def) return no('There is no such terrain.');
  const s = new Sieve(cmd.tiles, t => {
    if (!mine(c, t)) return OUTSIDE;
    const soil = surface(t);
    if (w.terrain[t] === terrainIndex(soil)) return undefined;
    if (!TERRAIN[soil].water) return null;
    if(birdWalkAt(c,t))return 'Keep the boardwalk footprint unchanged.';
    const b = wallsOn(c, t);
    if (b && BUILDINGS[b.def].role !== 'enrich') return `${The(b)} stands there.`;
    if (w.path[t] && PATH_IDS[w.path[t] - 1] !== 'boardwalk') return 'A path runs across there.';
    if (exhibitOn(c, t)?.tank) return 'That tank is already full of water.';
    return slope(c, t) ? 'Water needs flat ground.' : null;
  });
  if (!s.good.length) return s.denied(`That is ${lower(def.name)} already.`);
  if (paints && s.bad.length) return s.denied();
  const cost = paints ? s.good.reduce((n, t) => n + TERRAIN[surface(t)].cost, 0) : s.good.length * def.cost;
  const drowned:Prop[]=[];
  for(const t of s.good){
    const plants=c.d.propsAt.get(t);
    if(plants&&!exhibitOn(c,t)?.tank)for(const p of plants){
      if(!growsOn(PROPS[p.def],TERRAIN[surface(t)].water??null))drowned.push(p);
    }
  }
  return { ok: true, cost, ...s.rest, parts:{cleared:drowned.length}, build: ed => {
    for (const t of s.good) {
      setByte(ed, w.terrain, t, terrainIndex(surface(t))); ed.touched.ground.add(t);
    }
    takeProps(c, ed, drowned);
  } };
}

function planSculpt(c: SimCore, cmd: Extract<Command, { type: 'sculpt' }>): Plan {
  if(cmd.op==='mountain'){
    if(!Array.isArray(cmd.tiles)||!isMountain(cmd.shape))return no('Choose a mountain height, profile and ground finish.');
    const w=c.state.world;
    const blocked=(t:number)=>!mine(c,t)||w.path[t]||c.d.buildingAt[t]||waterAt(w,t)||exhibitOn(c,t)?.tank;
    const stroke=new Sieve(cmd.tiles,t=>blocked(t)?'Draw the crest on open, dry land.':null);
    if(!stroke.good.length)return stroke.denied('Choose a spot for a peak.');
    // A range can cross empty ground or run inside a habitat. A stroke
    // outside the fence must never remodel the animal's home by accident.
    const yards=new Set(stroke.good.map(t=>c.d.exhibitAt[t]));
    const pinned=(v:number)=>tilesAt(w,v).some(t=>blocked(t)||!yards.has(c.d.exhibitAt[t]));
    const {moves,steps,soils}=mountainField(w,stroke.good,cmd.shape,c.state.seed,pinned);
    if(!steps)return no('No room to rise. Choose a higher peak or move away from water, paths and buildings.',stroke.good);
    let cost=steps*SCULPT;
    for(const [t,id] of soils)if(w.terrain[t]!==terrainIndex(id))cost+=TERRAIN[id].cost;
    stroke.good.sort((a,b)=>a-b);
    return {ok:true,cost,...stroke.rest,parts:{grading:steps*SCULPT},earth:[...moves],soils,build:ed=>{
      layEarth(c,ed,moves);
      for(const [t,id] of soils)setByte(ed,w.terrain,t,terrainIndex(id));
    }};
  }
  if (cmd.op !== 'raise' && cmd.op !== 'lower' && cmd.op !== 'level' && cmd.op !== 'smooth') return no('Raise it, lower it, level it or smooth it.');
  const w = c.state.world, held = new Map<number, string | null>();
  const holder = (v: number) => { let h = held.get(v); if (h === undefined) held.set(v, h = heldBy(c, v)); return h; };
  const s = new Sieve(cmd.tiles, t => {
    if (!mine(c, t)) return OUTSIDE;
    const by = corners(w, t).map(holder);
    return by.every(Boolean) ? `${by[0]![0].toUpperCase()}${by[0]!.slice(1)} is in the way.` : null;
  });
  if (!s.good.length) return s.denied('Nothing to shape there.');
  if (cmd.op === 'smooth') {
    const { want, rough } = easeEarth(w, s.good.flatMap(t => corners(w, t)), v => holder(v) !== null), job = moveEarth(w, want, v => holder(v) !== null);
    if ('stuck' in job) return no(`Too steep beside ${holder(job.stuck) ?? 'the next slope'}.`, s.good);
    if (!job.steps) return no(`That is as smooth as it gets.${rough.length ? ` ${cap(holder(rough[0])!)} holds the rest in place.` : ''}`, s.bad);
    return { ok: true, cost: job.steps * SCULPT, parts:{grading:job.steps*SCULPT}, ...s.rest, earth:[...job.moves], build: ed => layEarth(c, ed, job.moves) };
  }
  const first = levels(c, s.good[0]), target = clamp(Math.round(cmd.level !== undefined && Number.isFinite(cmd.level) ? cmd.level : (first[0] + first[1] + first[2] + first[3]) / 4), 0, MAX_LEVEL);
  const want = new Map<number, number>();
  for (const t of s.good) for (const v of corners(w, t)) if (!holder(v)) want.set(v, cmd.op === 'level' ? target : clamp(w.heights[v] + (cmd.op === 'raise' ? 1 : -1), 0, MAX_LEVEL));
  const job = moveEarth(w, want, v => holder(v) !== null);
  if ('stuck' in job) return no(`Too steep beside ${heldBy(c, job.stuck) ?? 'the next slope'}.`, s.good);
  if (!job.steps) return no(cmd.op === 'level' ? 'That ground is flat already.' : cmd.op === 'raise' ? 'That is as high as it goes.' : 'That is as deep as it goes.', s.bad);
  return { ok: true, cost: job.steps * SCULPT, parts:{grading:job.steps*SCULPT}, ...s.rest, earth:[...job.moves], build: ed => layEarth(c, ed, job.moves) };
}

/* ------------------------------------------------------------------ paths */
const furnitureOn = (c: SimCore, tiles: number[]) => { const out: Building[] = []; for (const t of tiles) { const b = buildingOn(c, t); if (b && BUILDINGS[b.def].onPath) out.push(b); } return out; };
const worth = (list: { cost: number }[]) => list.reduce((n, d) => n + d.cost, 0) * REFUND;

function planPath(c: SimCore, cmd: Extract<Command, { type: 'path' }>): Plan {
  const w = c.state.world;
  if (cmd.borderOnly && (cmd.path === null || cmd.edging === undefined)) return no('Choose a border for existing paths.');
  if (cmd.path === null) return planBulldoze(c, { type: 'bulldoze', tiles: cmd.tiles, what: 'paths' });
  const def = entry(PATHS, cmd.path), code = PATH_IDS.indexOf(cmd.path) + 1;
  if (!def) return no('There is no such path.');
  const trim = cmd.edging ? entry(EDGINGS, cmd.edging) : null, edge = trim ? EDGING_IDS.indexOf(trim.id) + 1 : 0, had = (t: number) => w.edging?.[t] ?? 0, trims = (t: number) => cmd.edging !== undefined && had(t) !== edge;
  if (trim === undefined) return no('There is no such border.');
  if (cmd.borderOnly) {
    // A single stroke may cross unpaved land or paths of several kinds, including bridges.
    const s = new Sieve(cmd.tiles, t => {
      if (!mine(c, t)) return OUTSIDE;
      return w.path[t] && trims(t) ? null : undefined;
    });
    if (!s.good.length) return s.denied('Draw across existing paths to change their borders.');
    return { ok: true, cost: s.good.length * (trim?.cost ?? 0), ...s.rest, build: ed => {
      w.edging ??= new Uint8Array(w.path.length);
      for (const t of s.good) { setByte(ed, w.edging, t, edge); ed.touched.paths.add(t); }
    } };
  }
  if (!c.unlocked(def)) return no(needs(c, def.research!));
  const s = new Sieve(cmd.tiles, t => {
    if (!mine(c, t)) return OUTSIDE;
    if (w.path[t] === code) return trims(t) ? null : undefined;
    const b = wallsOn(c, t), ex = exhibitOn(c, t);
    if (b) return `${The(b)} is in the way.`;
    if (ex?.tank) return `Select ${ex.name} and build an aquarium passage through the tank.`;
    if (ex) return `Guests cannot walk through ${ex.name}. Keep the path outside the fence.`;
    if (waterAt(w, t) && cmd.path !== 'boardwalk') return 'Only a boardwalk can cross water.';
    return slope(c, t) > MAX_STEP ? 'That is too steep for a path.' : null;
  });
  if (!s.good.length) return s.denied(`That is ${lower(def.name)} already.`);
  const cost = s.good.reduce((n, t) => n + (w.path[t] === code ? 0 : def.cost) + (trim && trims(t) ? trim.cost : 0), 0);
  const cleared=s.good.reduce((n,t)=>n+(c.d.propsAt.get(t)?.length??0),0);
  return { ok: true, cost, ...s.rest, parts:{cleared}, build: ed => {
    if (trim) w.edging ??= new Uint8Array(w.w * w.h);
    for (const t of s.good) { setByte(ed, w.path, t, code); if (trims(t)) setByte(ed, w.edging!, t, edge); ed.touched.paths.add(t); }
    takeProps(c, ed, s.good.flatMap(t => c.d.propsAt.get(t) ?? []));
  } };
}
const needs = (c: SimCore, node: string) => `Research "${c.nodes.get(node)?.name ?? node}" first.`;

/** One order for a whole line, including the paving beneath new stops.
 * Paint and roofs leave the track and the current timetable alone. */
function planTransport(c:SimCore,cmd:Extract<Command,{type:'transport'|'removeLine'}>,partial=false):Plan {
  const state=c.state, w=state.world, lines=state.transport??[], old=lines.find(l=>l.id===cmd.id);
  if ((cmd.id!==undefined || cmd.type==='removeLine') && !old) return no('That line has already gone.');
  if (!old && lines.length>=MAX_LINES) return no('The park already has '+MAX_LINES+' lines.');
  const plan=cmd.type==='transport'?cmd.plan:undefined;
  if(cmd.type==='transport'){
    const why=planError(w,cmd.plan,partial); if(why) return no(why);
  }
  const pave:number[]=[];
  if(plan) for(const {tile:t} of plan.stops) {
    if(!mine(c,t)) return no(OUTSIDE,[t]);
    if(t===gateTile(c)) return no('Leave the entrance clear. Try the next path tile.',[t]);
    const other=platformAt(state,t), b=buildingOn(c,t);
    if(other && other!==old) return no('Another station is here. Put the stops side by side.',[t]);
    if(b) return no(The(b)+' is in the way.',[t]);
    if(!w.path[t]) {
      if(c.d.propsAt.get(t)?.length) return no('Choose a clear spot or lay a path first.',[t]);
      if(waterAt(w,t)) return no('Lay a boardwalk first or put the stop on land.',[t]);
      pave.push(t);
    }
  }
  const pavement=pave.length ? planPath(c,{type:'path',path:'concrete',tiles:pave}) : undefined;
  if(pavement && (!pavement.ok || pavement.bad?.length)) return no(pavement.reason||'Choose a clear place for each stop.',pavement.bad);
  if(!partial && plan && old && JSON.stringify(planOfLine(old))===JSON.stringify(planOfLine(plan))) return no('The line already runs this way.');
  const difference=(plan?lineCost(w,plan):0)-(old?lineCost(w,old):0);
  const cost=(difference<0?Math.ceil(difference*.5):difference)+(pavement?.cost??0);
  const at=centre(w,(plan??old!).stops[0].tile);
  return {ok:true,cost,at,build:ed=>{
    const before=state.transport;
    pavement?.build?.(ed);
    const replace:TransitLine|undefined=plan?{...planOfLine(plan),id:old?.id??c.id(),
      started:old&&sameRoute(old,plan)?old.started:state.tick,riders:old?.riders??0}:undefined;
    const next=lines.filter(l=>l!==old);
    if(replace) next.splice(old?lines.indexOf(old):next.length,0,replace);
    const restart=!old || !replace || !replace.open || !sameRoute(old,replace);
    const restore=restart && old ? recall(c,old.id) : undefined;
    if(next.length) state.transport=next; else delete state.transport;
    ed.log.push(()=>{
      if(restart && replace) recall(c,replace.id);
      if(old && replace) old.riders=replace.riders;
      if(before) state.transport=before; else delete state.transport;
      restore?.();
    });
    return replace&&!old?[replace.id]:undefined;
  }};
}

/** During placement, even the first platform must be buildable. Money and
 * the two-stop minimum are checked when ordering the whole line. */
export function checkStop(s: Sim, plan:LinePlan, id?:number) {
  if(!plan.stops.length) return 'Select a stop.';
  return planTransport(s as SimCore,{type:'transport',plan,id},true).reason;
}

/** Plants and sections of fence that are paid for already. A plan counts on them, and only building it takes them out. */
class Shed {
  private used = new Map<string, number>();
  constructor(private c: SimCore) {}
  take(id: string): boolean {
    const used = this.used.get(id) ?? 0;
    if (this.c.free || used >= (this.c.state.post?.shed[id] ?? 0)) return false;
    this.used.set(id, used + 1);
    return true;
  }
  clear(ed: Edit): void {
    const shed = this.c.state.post?.shed, { used } = this;
    if (!shed || !used.size) return;
    for (const [id, n] of used) { shed[id] -= n; if (shed[id] <= 0) delete shed[id]; }
    ed.log.push(() => { for (const [id, n] of used) shed[id] = (shed[id] ?? 0) + n; });
  }
}

/* ------------------------------------------------------------------ barriers */
function planBarrier(c: SimCore, cmd: Extract<Command, { type: 'barrier' }>): Plan {
  const w = c.state.world, def = cmd.barrier === null ? null : entry(BARRIERS, cmd.barrier), code = cmd.barrier === null ? 0 : BARRIER_IDS.indexOf(cmd.barrier) + 1;
  if (def === undefined) return no('There is no such fence.');
  if (def && !c.free && c.scenario.noBarriers?.includes(def.id)) return no(`This scenario does not allow ${lower(def.name)}.`);
  if (def && !c.unlocked(def)) return no(needs(c, def.research!));
  const wreck = new Set(c.state.fallen?.map(f => f.edge));   // taking away what is left of a fallen section means nobody puts it back
  const s = new Sieve(cmd.edges, e => {
    if (!Number.isInteger(e) || e < 0 || e >= w.barrier.length) return OUTSIDE;
    const [a, b] = edgeTiles(w, e);
    if (a < 0 || b < 0 || !(mine(c, a) || mine(c, b))) return 'That line is outside your land.';
    const left=c.d.exhibitAt[a],right=c.d.exhibitAt[b];
    if(left===right&&left&&def&&!w.barrier[e]&&c.d.byId.exhibit(left)?.aviary)
      return 'Remove the guest boardwalk before dividing the habitat.';
    if(left===right&&left&&def&&!w.barrier[e]&&c.d.byId.exhibit(left)?.gallery)
      return 'Use Divide exhibit or move the aquarium passage first.';
    if(left!==right&&!def?.tank&&[left,right].some(id=>id&&c.d.byId.exhibit(id)?.gallery))
      return 'Remove the aquarium passage before opening this tank.';
    if (!def) return w.barrier[e] || wreck.has(e) ? null : undefined;
    if (w.barrier[e] === code && w.barrierCond[e] >= 100) return undefined;
    const through = wallsOn(c, a);
    return through && wallsOn(c, b) === through ? `A fence cannot run through ${the(through)}.` : null;
  });
  if (!s.good.length) return s.denied(def ? `That is ${lower(def.name)} already.` : 'There is no fence there.');
  const wet = def?.tank ? drowners(c, s.good, code) : null;
  if (wet) return no(`That would flood ${wet.ex.name} with the ${spoken(wet.a.species)[1]} still in it. Move them out first.`, s.good);
  const shed = new Shed(c);
  let cost = 0;
  for (const e of s.good) {
    if (!def) cost -= (barrierAt(w, e)?.cost ?? 0) * REFUND;
    // Drawing over a worn section of the same kind mends it for the share that is gone.
    else cost += w.barrier[e] === code ? def.cost * (1 - w.barrierCond[e] / 100) : shed.take(def.id) ? 0 : def.cost;
  }
  return { ok: true, cost: cents(cost) || 0, ...s.rest, at: edgeMid(w, s.good[s.good.length >> 1]), build: ed => {
    clearFallen(c, s.good); shed.clear(ed);
    for (const e of s.good) {
      ed.touched.edges.add(e);
      setByte(ed, w.barrier, e, code); setByte(ed, w.barrierCond, e, def ? 100 : 0);
    }
  } };
}

function planDivider(c:SimCore,cmd:DivideOrder):Plan{
  const split=validateDivision(c,cmd);
  if(typeof split==='string')return no(split);
  const fence=planBarrier(c,{type:'barrier',edges:split.fence,barrier:cmd.barrier});
  if(!fence.ok)return fence;
  if(fence.bad?.length)return no(fence.reason??'Leave a clear route for the divider.');
  return {...fence,build:ed=>{
    ed.touched.preserve={exhibit:cmd.exhibit,tile:split.keep[0]};
    fence.build!(ed);
  },after:()=>{
    if(!cmd.species||!cmd.adults)return;
    const newRoom=c.d.byId.exhibit(c.d.exhibitAt[split.spare[0]])!;
    setPlan(newRoom,{intended:cmd.species,groups:adultGroup(cmd.species,cmd.adults)});
  }};
}

/** Move both sides at once. Refit worn panels at the normal repair
 * rate and refund only the ones actually leaving the zoo. */
function planResize(c:SimCore,cmd:ResizeOrder):Plan{
  const plan=redraw(c,cmd);
  if(typeof plan==='string')return no(plan);
  const w=c.state.world,shed=new Shed(c),used=new Set(plan.moved.values());
  let cost=0;
  for(const edge of plan.remove)if(!used.has(edge))cost-=barrierAt(w,edge)!.cost*REFUND;
  for(const [edge,id] of plan.build){
    const from=plan.moved.get(edge);
    if(from!==undefined)cost+=BARRIERS[id].cost*(1-w.barrierCond[from]/100);
    else if(!shed.take(id))cost+=BARRIERS[id].cost;
  }
  const lift=plan.shift&&planBulldoze(c,{type:'bulldoze',what:'paths',tiles:plan.shift.take});
  const lay=plan.shift?.pave.length?planPath(c,{type:'path',tiles:plan.shift.pave,path:plan.shift.surface}):undefined;
  for(const work of [lift,lay])if(work){
    if(!work.ok||work.bad?.length)return no(work.reason??'Keep the replacement route clear.');
    cost+=work.cost;
  }
  if(plan.soil)for(const id of plan.soil.values())cost+=TERRAIN[id].cost;
  const edges=[...plan.remove,...plan.build.keys()];
  return {ok:true,cost:cents(cost)||0,at:edgeMid(w,edges[0]),build:ed=>{
    shed.clear(ed);
    lift?.build!(ed);lay?.build!(ed);
    if(plan.soil)for(const [t,id] of plan.soil){
      setByte(ed,w.terrain,t,terrainIndex(id));ed.touched.ground.add(t);
    }
    for(const edge of edges){
      const material=plan.build.get(edge);
      setByte(ed,w.barrier,edge,material?BARRIER_IDS.indexOf(material)+1:0);
      setByte(ed,w.barrierCond,edge,material?100:0);
      ed.touched.edges.add(edge);
    }
  }};
}

/** Replace whole panels in one edit, without opening a gap, changing
 * which tiles belong to an exhibit or leaving half an order applied. */
function planExhibitFence(c:SimCore,cmd:FenceOrder):Plan{
  const ex=c.d.byId.exhibit(cmd.exhibit),w=c.state.world;
  if(!ex)return no('Choose an enclosed exhibit first.');
  const {edges,materials}=cmd;
  if(!Array.isArray(edges)||!Array.isArray(materials)||edges.length!==materials.length||!edges.length||
    edges.length>ex.tiles.length*4||new Set(edges).size!==edges.length)return no('Choose the sections to change.');
  const sections=new Map(perimeterChoices(c,ex).sections.map(q=>[q.edge,q]));
  const shed=new Shed(c);
  let cost=0;
  for(let i=0;i<edges.length;i++){
    const edge=edges[i],section=sections.get(edge),material=materials[i];
    if(!section||!w.barrier[edge])return no('The outline has changed. Choose this exhibit again.');
    if(!section.allowed.includes(material))return no(section.shared?
      'Use a fence that is safe for both exhibits.':'Choose an available fence suitable for all the animals.');
    const [a,b]=edgeTiles(w,edge);
    if(a<0||b<0||!(mine(c,a)||mine(c,b)))return no(OUTSIDE);
    if(material===barrierAt(w,edge)?.id)return no('That section already has this fence.');
    if(!shed.take(material))cost+=BARRIERS[material].cost;
  }
  return {ok:true,cost:cents(cost),at:edgeMid(w,edges[0]),build:ed=>{
    shed.clear(ed);
    edges.forEach((edge,i)=>{
      setByte(ed,w.barrier,edge,BARRIER_IDS.indexOf(materials[i])+1);
      setByte(ed,w.barrierCond,edge,100);
      ed.touched.edges.add(edge);
    });
  }};
}

/** Somebody who lives on land in a yard that these sections would turn into a tank, if there is anybody. */
function drowners(c: SimCore, edges: number[], code: number): { ex: Exhibit; a: Animal } | null {
  const w = c.state.world, closing = new Set(edges), barrier = w.barrier.slice();
  for (const e of edges) if (e >= 0 && e < barrier.length && !barrier[e]) barrier[e] = code;
  const { label, regions } = scanRegions({ ...w, barrier }), walled = new Map<number, boolean>();      // asked once for a yard, not for each of the herd in it
  for (const a of c.state.animals) {
    const t = tileOf(w, a), at = t < 0 ? -1 : label[t], r = regions[at], ex = c.d.byId.exhibit(a.exhibit);
    if (!r || !ex || ex.tank || homeSpecies(a.species,false).water === 'aquatic') continue;
    let all = walled.get(at);
    if (all === undefined) walled.set(at, all = rimEdges(w, r.tiles, i => label[i] === at).every(e => closing.has(e) || barrierAt(w, e)?.tank));
    if (all) return { ex, a };
  }
  return null;
}

/* ------------------------------------------------------------------ plants and rocks */
function rooted(c: SimCore, def: typeof PROPS[keyof typeof PROPS], t: number): string | null {
  const w = c.state.world, b = wallsOn(c, t), e = exhibitOn(c, t);
  if (!mine(c, t)) return OUTSIDE;
  if (b) return `${The(b)} is in the way.`;
  if (birdWalkAt(c,t)) return 'Keep the guest boardwalk clear.';
  if (galleryAt(c,t)) return 'Keep the aquarium passage clear.';
  if (w.path[t]) return 'Nothing grows on a path.';
  return plantingError(def, e?.tank ? e.salinity : waterAt(w, t), !!e?.tank) || null;
}
function planProps(c: SimCore, cmd: Extract<Command, { type: 'prop' }>): Plan {
  const w = c.state.world, plots = new Map<number, number>(), bad = new Set<number>(), found: Omit<Prop, 'id'>[] = [], shed = new Shed(c);
  const declined:NonNullable<Outcome['declined']>=[];
  let why = '', cost = 0;
  const protectedAt=cmd.garden?gardenAccess(c):undefined;
  /** Quarter cells in use, one bit each. */
  const plot = (t: number) => {
    let m = plots.get(t);
    if (m === undefined) { m = 0; for (const p of c.d.propsAt.get(t) ?? []) m |= PROPS[p.def].size === 2 ? 15 : 1 << cell(p.x - Math.floor(p.x), p.y - Math.floor(p.y)); plots.set(t, m); }
    return m;
  };
  for (const it of cmd.items) {
    const def = entry(PROPS, it.def);
    if(it.form!==undefined&&!plantForm(it.form))return no('Choose a form from the scenery palette.');
    if (!def) return no('There is no such plant.');
    if (!c.unlocked(def)) return no(needs(c, def.research!));
    if (def.relic && !c.free) return no('Those are not for sale.');
    const t = real(it.x, it.y) ? tileOf(w, it) : -1;
    let stop = t < 0 ? OUTSIDE : rooted(c, def, t) ?? protectedAt?.(t) ?? null;
    if (!stop) {
      const used = plot(t), x = tx(w, t), y = ty(w, t);
      let k = -1;
      if (def.size === 2) k = used ? -1 : 0;
      else {
        let near = Infinity;
        for (let q = 0; q < 4; q++) if (!(used & (1 << q))) { const d = (it.x - x - 0.25 - 0.5 * (q & 1)) ** 2 + (it.y - y - 0.25 - 0.5 * (q >> 1)) ** 2; if (d < near) { near = d; k = q; } }
      }
      if (k < 0) stop = def.size === 2 ? 'That needs a whole tile to itself.' : 'That tile is full.';
      else {
        plots.set(t, def.size === 2 ? 15 : used | (1 << k));
        const seed = t * 4 + k;
        found.push({
          def: def.id, x: def.size === 2 ? x + 0.5 : x + 0.25 + 0.5 * (k & 1), y: def.size === 2 ? y + 0.5 : y + 0.25 + 0.5 * (k >> 1),
          form:it.form??mixedForm(seed,c.state.seed),
          rot: turned(it.rot) ?? Math.floor(hash2(seed, 1, c.state.seed) * 628) / 100, scale: grown(it.scale) ?? Math.round(85 + hash2(seed, 2, c.state.seed) * 30) / 100,
        });
        cost += shed.take(def.id) ? 0 : def.cost;
      }
    }
    if (stop) { why ||= stop; declined.push({at:t,reason:stop}); if (t >= 0) bad.add(t); }
  }
  if (!found.length) return {...no(why || 'Nothing to put there.', [...bad]),...(why?{declined}:{})};
  return { ok: true, cost, ...(why ? { reason: why, bad: [...bad], declined } : {}), at: found[0], planting: found, build: ed => {
    const made = found.map((p): Prop => ({ id: c.id(), ...p }));
    putProps(c, ed, made); shed.clear(ed);
    return made.map(p => p.id);
  } };
}
/** How the player wants a plant turned and grown, in the same steps as nature's own. Anything that is no number is left to nature.
 *  The sizes stay inside nature's range, so a branch still holds a bird and a trunk still clears its tile. Price, cover and shade go by the kind of plant alone. */
const FULL_TURN = Math.PI * 2;
const turned = (v?: number) => (Number.isFinite(v) ? Math.round((((v! % FULL_TURN) + FULL_TURN) % FULL_TURN) * 100) / 100 : undefined);
const grown = (v?: number) => (Number.isFinite(v) ? Math.round(clamp(v!, 0.85, 1.15) * 100) / 100 : undefined);
const cell = (fx: number, fy: number) => (fx >= 0.5 ? 1 : 0) | (fy >= 0.5 ? 2 : 0);

/* ------------------------------------------------------------------ buildings */
function freshBuilding(c: SimCore, { def, x, y, rot }: Pick<Building, 'def' | 'x' | 'y' | 'rot'>): Building {
  return newStructure(c.id(),{def,x,y,rot});
}
function planBuilding(c: SimCore, cmd: Extract<Command, { type: 'building' }>, old?:Building): Plan {
  const moving = cmd.from !== undefined ? old : undefined, def = entry(BUILDINGS, cmd.def), w = c.state.world, { x, y, rot } = cmd;
  if (!def || ![0, 1, 2, 3].includes(rot)) return no('There is no such building.');
  if(moving&&working(moving))return no(WAIT_FOR_DECK);
  if (def.role === 'entrance') return no('One front gate is enough.');
  if (cmd.facade !== undefined && !(canDesign(cmd.def) && isFacade(cmd.facade))) return no('Check the building design.');
  if (!c.unlocked(def)) return no(needs(c, def.research!));
  if (isTrophy(def.id)) { const issue = !c.free && !old && trophyLock(c.state) || cmd.award !== undefined && awardIssue(c.state, cmd.award, moving?.id); if (issue) return no(issue); }
  if (!Number.isInteger(x) || !Number.isInteger(y)) return no(OUTSIDE);
  const [fw, fd] = footprint(def, rot);
  if (!inside(w, x, y) || !inside(w, x + fw - 1, y + fd - 1)) return no(OUTSIDE);
  const tiles = buildingTiles(w, { def: cmd.def, x, y, rot }), within = new Set(tiles), at = { x: x + fw / 2, y: y + fd / 2 };
  const s = new Sieve(tiles, t => {
    if (!mine(c, t)) return OUTSIDE;
    const b = buildingOn(c, t), ex = exhibitOn(c, t);
    if (birdWalkAt(c,t)) return 'Keep the guest boardwalk clear.';
    if (galleryAt(c,t)) return 'Keep the aquarium passage clear.';
    if (def.onPath && platformAt(c.state,t)) return 'Keep the station platform clear.';
    if (def.onPath) return !w.path[t] ? 'That goes on a path. Build one first.' : b && b !== old ? `${The(b)} is there already.` : t === gateTile(c) ? 'Keep the way in clear.' : null;
    if (b&&b!==old) return `${The(b)} is in the way.`;
    if (w.path[t]) return 'There is a path in the way.';
    if (def.place === 'tank' && !ex?.tank) return 'That only works inside a tank.';
    if (def.place === 'grounds' && ex) return `That goes outside the fence, not in ${ex.name}.`;
    if (def.role !== 'enrich' && def.place!=='tank' && (waterAt(w, t) || ex?.tank)) return 'That needs dry land.';
    return null;
  });
  if (s.bad.length) return s.denied('',def.cost);
  const cut = tiles.filter(t => { const i = tx(w, t), j = ty(w, t); return (within.has(t + 1) && i < w.w - 1 && w.barrier[w.w * (w.h + 1) + j * (w.w + 1) + i + 1]) || (within.has(t + w.w) && w.barrier[t + w.w]); });
  if (cut.length) return no('There is a fence in the way.', cut, def.cost);

  let moves = new Map<number, number>(), steps = 0;
  if (!def.onPath) {
    const feet = [...new Set(tiles.flatMap(t => corners(w, t)))], now = feet.map(v => w.heights[v]), lo = Math.min(...now), hi = Math.max(...now);
    if (hi - lo > 2) return no('Too steep. Flatten the ground first.', tiles, def.cost);
    if (hi > lo) {
      // One level of filling or digging comes with the job. Pick the floor that moves least earth.
      let best: { moves: Map<number, number>; steps: number } | null = null, stuck = -1;
      for (let l = hi - 1; l <= lo + 1; l++) {
        if (l < lo || l > hi) continue;
        const fixed = feet.find(v => w.heights[v] !== l && heldBy(c, v, moving)), job = fixed !== undefined ? { stuck: fixed } : moveEarth(w, new Map(feet.map(v => [v, l])), heldInPlace(c, moving));
        if ('stuck' in job) stuck = job.stuck; else if (!best || job.steps < best.steps) best = job;
      }
      if (!best) return no(`The ground cannot be flattened so close to ${heldBy(c, stuck, moving) ?? 'the slope'}.`, tiles, def.cost);
      ({ moves, steps } = best);
    }
  }
  const access=def.needsPath?frontAccess(c,cmd):null;
  const blocked=!def.onPath&&!walkIn(def.id)&&c.state.exhibits.find(e=>e.gate>=0&&edgeTiles(w,e.gate).some(t=>within.has(t)));
  const reason = blocked?'This would obstruct the '+(blocked.tank?'service ladder':'service gate')+' at '+blocked.name+'. Move it or keep a tile clear.'
    : access&&!access.open?access.reason
    : isPost(def.id) ? strungSays(c, def.id, x, y, rot) : def.id === 'hot_spring' ? springWarning(c, cmd) : undefined;
  const cleared=def.onPath?0:tiles.reduce((n,t)=>n+(c.d.propsAt.get(t)?.length??0),0);
  return { ok: true, cost: def.cost + steps * SCULPT, parts:{grading:steps*SCULPT,cleared}, at, reason, earth:moves.size?[...moves]:undefined, build: ed => {
    layEarth(c, ed, moves);
    if (!def.onPath) takeProps(c, ed, tiles.flatMap(t => c.d.propsAt.get(t) ?? []));
    if(old)takeBuildings(c,ed,[old]);
    const b=old&&!moving&&old.def===cmd.def?relocated(old,cmd):finish(freshBuilding(c,cmd),cmd);
    if (moving) {
      carryOver(c, b, moving);
      ed.movedLinks=new Map([[moving.id,b.id]]);
      if(c.state.districts?.some(d=>d.buildings.includes(moving.id))){
        if(!cmd.paint&&moving.paint)b.paint=[...moving.paint];
        if(!cmd.facade&&moving.facade)b.facade={...moving.facade};
        if(!cmd.words&&moving.words)b.words=moving.words;
      }
      if (moving.course) b.course = turnCourse(moving.course, ((rot - moving.rot + 4) % 4) as Building['rot']);
    }
    putBuilding(c, ed, b);
    return [b.id];
  } };
}
/** Take up a building and put it down somewhere else. Half of its price comes back for the old one, as for any that is cleared away. */
function planMoveBuilding(c: SimCore, cmd: Extract<Command, { type: 'building' }>): Plan {
  const old = c.d.byId.building(cmd.from!), gone = planRemoveBuilding(c, cmd.from!);
  if (!old || !gone.ok) return gone;
  if (old.def !== cmd.def) return no('That building is already gone.');
  if (old.x === cmd.x && old.y === cmd.y && old.rot === cmd.rot) return no('Already here and facing that way.');
  const p = planBuilding(c, cmd, old);
  return p.ok ? { ...p, parts:{...p.parts,relocation:BUILDINGS[old.def].cost,credit:-gone.cost}, cost: cents(p.cost + gone.cost) } : p;
}
/** Turn or move a fixture for the cost of any leveling. On exchange
 * deduct the usual demolition refund. Keep everything in one edit. */
function planFurnish(c:SimCore,cmd:Furnish):Plan{
  const w=c.state.world,e=c.d.byId.exhibit(cmd.exhibit);
  const old=cmd.from===undefined?undefined:c.d.byId.building(cmd.from);
  if(!e||!entry(BUILDINGS,cmd.def)||!fixture(cmd.def,e.tank))
    return no('Choose a shelter or enrichment item for this habitat.');
  if(cmd.from!==undefined){
    if(!old||!fixture(old.def,e.tank)||buildingTiles(w,old).some(t=>c.d.exhibitAt[t]!==e.id))
      return no('Choose an existing item in this exhibit.');
    if(old.x===cmd.x&&old.y===cmd.y&&old.def===cmd.def&&old.rot===cmd.rot)return no('Already here and facing that way.');
    const issue=busy(c,old);
    if(issue)return no(issue);
  }
  const {def,x,y,rot}=cmd;
  const plan=planBuilding(c,{type:'building',def,x,y,rot},old);
  if(!plan.ok)return plan;
  const tiles=buildingTiles(w,cmd),locks=floorLocks(c,e,old);
  for(const t of tiles){
    if(c.d.exhibitAt[t]!==e.id)return no('Keep the entire footprint inside this exhibit.',[t]);
    const why=locks.get(t);
    if(why)return no(why,[t]);
    if(cmd.clear!==true&&c.d.propsAt.get(t)?.length)return no('Choose an open spot or allow clearing under the footprint.',[t]);
    if(!e.tank&&def!=='float_toy'&&waterAt(w,t))return no('Choose dry ground for this item.',[t]);
  }
  const issue=preservesAccess(c,e,cmd,plan,old);
  if(issue)return no(issue,tiles);
  if(old)plan.cost=cents(plan.cost-BUILDINGS[old.def].cost*(old.def===def?1:REFUND));
  if(def==='hot_spring')plan.reason=undefined;
  return plan;
}

/** One purchase, one undo. Each facility must still face a reachable
 * path, without overlapping another order or needing to change levels.
 * That lets us validate every part before the first building goes up. */
function planFacilities(c:SimCore,cmd:Extract<Command,{type:'guestFacilities'}>):Plan{
  const def=entry(BUILDINGS,cmd.def),w=c.state.world;
  if(!def||def.place!=='grounds'||
    (cmd.need==='litter'?def.role!=='bin':!def.serveTicks||!serves(def,cmd.need))||
    !Array.isArray(cmd.spots)||!cmd.spots.length||cmd.spots.length>MAX_FACILITIES)
    return no('Choose one or more guest facilities.');
  const covered=new Set<number>(),doors=new Set<number>(),parts:Plan[]=[];
  for(const pos of cmd.spots){
    if(!pos)return no('Select a site first.');
    const shop={type:'building' as const,def:cmd.def,x:pos.x,y:pos.y,rot:pos.rot};
    const part=planBuilding(c,shop);
    if(!part.ok)return part;
    if(part.earth?.length)return no('Choose level sites. The service plan keeps the ground as it is.');
    const door=doorTile(c,shop);
    if(door<0||!connected(c,door)||part.reason)return no('Every door needs a path to the entrance.');
    if(doors.has(door))return no('Give each service its own doorway.');
    doors.add(door);
    for(const t of buildingTiles(w,shop)){
      if(covered.has(t))return no('Move the overlapping facilities apart.');
      covered.add(t);
      if(!def.onPath&&cmd.clear!==true&&c.d.propsAt.get(t)?.length)
        return no('Move the service to keep the existing planting.');
    }
    parts.push(part);
  }
  return {ok:true,cost:cents(parts.reduce((a,p)=>a+p.cost,0)),at:parts[0].at,
    build:ed=>parts.flatMap(part=>part.build!(ed)??[])};
}

/** Each section is optional, but every chosen item must still fit. Use
 * the regular plans so the shed, ledger, queues and undo agree. */
function planGardenWalk(c:SimCore,cmd:WalkOrder):Plan{
  const w=c.state.world,n=w.path.length;
  if(!Object.prototype.hasOwnProperty.call(walks,cmd.style)||
    [cmd.borders,cmd.stops,cmd.beds,cmd.previous].some(a=>!Array.isArray(a)||a.length>n)||cmd.previous.length!==cmd.borders.length)
    return no('Choose a garden walk.');
  const sites=walkSites(c),parts:Plan[]=[],lots=new Set<number>();
  const changed='The walk has changed. Review the available sections again.';
  if(cmd.borders.length){
    if(new Set(cmd.borders).size!==cmd.borders.length||cmd.borders.some((t,i)=>
      !sites.path(t)||(w.edging?.[t]??0)!==cmd.previous[i]||!sites.border(t,cmd.style)||!connected(c,t)))return no(changed);
    const p=planPath(c,{type:'path',path:'concrete',borderOnly:true,edging:walks[cmd.style].border,tiles:cmd.borders});
    if(!p.ok||p.reason||p.bad?.length)return no(p.reason||changed);
    parts.push(p);
  }
  if(cmd.beds.length){
    for(const b of cmd.beds){
      if(!b||![0,1,2,3].includes(b.side)||!['tree','shrub','border','carpet'].includes(b.layer)||
        !sites.path(b.path)||!connected(c,b.path))return no(changed);
      const t=plantingTile(c,b);
      if(lots.has(t)||!sites.open(t)||b.layer!=='carpet'&&sites.low(t))return no(changed);
      lots.add(t);
    }
    const p=planProps(c,{type:'prop',garden:true,items:cmd.beds.flatMap(b=>plantBed(c,cmd.style,b))});
    if(!p.ok||p.reason||p.declined?.length)return no(p.reason||changed);
    parts.push(p);
  }
  for(const b of cmd.stops){
    if(!b||!walkStops.includes(b.def)||!sites.rest(b.at)||!connected(c,b.at)||lots.has(b.at))return no(changed);
    lots.add(b.at);
    const p=planBuilding(c,{type:'building',def:b.def,x:tx(w,b.at),y:ty(w,b.at),rot:b.rot});
    if(!p.ok||p.reason||p.earth?.length)return no(p.reason||changed);
    parts.push(p);
  }
  if(!parts.length)return no('Select a section of the walk.');
  return {ok:true,cost:cents(parts.reduce((a,p)=>a+p.cost,0)),at:parts[0].at,
    build:ed=>parts.flatMap(part=>part.build!(ed)??[])};
}

function planRemoveBuilding(c: SimCore, id: number): Plan {
  const b = c.d.byId.building(id);
  if (!b) return no('That building is already gone.');
  if (BUILDINGS[b.def].role === 'entrance') return no('The zoo needs its front gate.');
  if(working(b))return no(WAIT_FOR_DECK);
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot);
  return { ok: true, cost: -cents(BUILDINGS[b.def].cost * REFUND), key: 'refunds', at: { x: b.x + fw / 2, y: b.y + fd / 2 }, build: ed => takeBuildings(c, ed, [b]) };
}
function planBulldoze(c: SimCore, cmd: Extract<Command, { type: 'bulldoze' }>): Plan {
  const w = c.state.world, what = cmd.what ?? 'all', props = new Set<Prop>(), buildings = new Set<Building>(), paths: number[] = [];
  const s = new Sieve(cmd.tiles, t => {
    if (!mine(c, t)) return OUTSIDE;
    const b = buildingOn(c, t), plants = c.d.propsAt.get(t);
    if (b && BUILDINGS[b.def].role === 'entrance') return what === 'props' || what === 'paths' ? undefined : 'The zoo needs its front gate.';
    if(b&&working(b)&&(what==='all'||what==='buildings'))return WAIT_FOR_DECK;
    // Reject a protected platform before collecting any contents or refunds.
    if ((what==='all'||what==='paths')&&w.path[t]&&platformAt(c.state,t))
      return 'Move the stop in Transport before clearing its path.';
    let hit = false;
    if (what !== 'buildings' && what !== 'paths' && plants) { for (const p of plants) props.add(p); hit = true; }
    if (b && what !== 'props' && (what !== 'paths' || BUILDINGS[b.def].onPath)) { buildings.add(b); hit = true; }
    if ((what === 'all' || what === 'paths') && w.path[t]) {
      if (t === gateTile(c)) return hit ? null : 'Guests need somewhere to step in from the gate.';
      paths.push(t); hit = true;
    }
    return hit ? null : undefined;
  });
  if (!props.size && !buildings.size && !paths.length) return s.denied(what === 'paths' ? 'No path there.' : 'Nothing to clear there.');
  // Whatever stood here before the zoo did was never paid for.
  const refund = worth([...props].filter(p => !p.wild && p.id >= (c.state.wild ?? 0)).map(p => PROPS[p.def])) + worth([...buildings].map(b => BUILDINGS[b.def])) + worth(paths.map(t => PATHS[PATH_IDS[w.path[t] - 1]])) + worth(paths.filter(t => w.edging?.[t]).map(t => EDGINGS[EDGING_IDS[w.edging![t] - 1]]));
  return { ok: true, cost: -cents(refund) || 0, key: 'refunds', parts:{cleared:props.size+buildings.size+paths.length}, at: centre(w, s.good[0] ?? cmd.tiles[0]), ...s.rest, build: ed => {
    for (const t of paths) { setByte(ed, w.path, t, 0); if (w.edging) setByte(ed, w.edging, t, 0); setByte(ed, w.litter, t, 0); ed.touched.paths.add(t); }
    takeProps(c, ed, props); takeBuildings(c, ed, buildings);
  } };
}
function planCourse(c:SimCore,cmd:Extract<Command,{type:'lureCourse'}>):Plan{
  const b=c.d.byId.building(cmd.building);
  if(!b||b.def!=='lure_reel')return no('Choose a chase lure.');
  if(same(b.course,cmd.course))return no('That course is already set.');
  if(cmd.course!==null&&!liveLanes(c,b).valid(cmd.course))return no(courseProblem(cmd.course));
  if(c.state.animals.some(a=>a.lure&&a.invitedTo===b.id))return no('Wait for the current run to finish.');
  const plan=dress(()=>c.d.byId.building(cmd.building),'course',cmd.course?[...cmd.course]:undefined);
  return {...plan,at:{x:b.x+.5,y:b.y+.5}};
}

function planFeedingSpot(c:SimCore,cmd:Extract<Command,{type:'feedingSpot'}>):Plan{
  const e=c.d.byId.exhibit(cmd.exhibit),tile=cmd.tile;
  if(!e)return no('This exhibit no longer exists.');
  if(tile!==null){
    if(birdWalkAt(c,tile))return no('Choose a feeding spot off the guest boardwalk.');
    const {reason}=feedingSite(c,e,tile);
    if(reason)return no(reason);
  }
  if((e.feedingSpot??null)===tile&&(e.feedingSpot===undefined||e.feedingSpot===e.foodAt))return no('This feeding spot is already selected.');
  return {ok:true,cost:0,build:ed=>{
    const old=e.feedingSpot,at=e.foodAt;
    ed.log.push(()=>{
      const home=c.d.byId.exhibit(e.id);
      if(!home||!home.tiles.includes(at))return;
      if(old===undefined)home.feedingSpot = undefined;else home.feedingSpot=old;
      home.foodAt=at;
    });
    if(tile===null)e.feedingSpot = undefined;else e.feedingSpot=tile;
    placeFood(c,e);ed.touched.gates.add(e.id);
  }};
}

/** Herd sizes. No ground is touched, but it is a step of its own to undo: it decides who may be sent away. */
function planStanding(c: SimCore, cmd: Extract<Command, { type: 'standingPlan' }>): Plan {
  const change = standingChange(c, cmd.herds);
  if (typeof change === 'string') return no(change);
  return { ok: true, cost: 0, build: ed => {
    for (const [id, next] of change) {
      const e = c.d.byId.exhibit(id)!, was = e.standing;
      ed.log.push(() => { const x = c.d.byId.exhibit(id); if (x) x.standing = was; });
      e.standing = next;
    }
  } };
}

function planGate(c: SimCore, cmd: Extract<Command, { type: 'moveGate' }>): Plan {
  const e = c.d.byId.exhibit(cmd.exhibit);
  if (!e) return no('That exhibit is not there any more.');
  if (!perimeter(c, e).includes(cmd.edge)) return no(`A gate has to be in the fence around ${e.name}.`);
  if (edgeTiles(c.state.world,cmd.edge).every(t=>t>=0&&c.d.exhibitAt[t]))return no('Place the exhibit gate on an outside wall.');
  if(atPortal(c,cmd.edge,e.aviary))return no('Keep the guest vestibules separate from the service gate.');
  if(atPortal(c,cmd.edge,e.gallery))return no('Keep the aquarium passage clear.');
  if (cmd.edge === e.gate && e.gateManual) return no('The gate is there already.');
  const block=edgeTiles(c.state.world,cmd.edge).map(t=>wallsOn(c,t)).find(b=>b&&!walkIn(b.def));
  if(block)return no(The(block)+' blocks the '+(e.tank?'service ladder':'service gate')+'. Choose another section or move the building.',[cmd.edge]);
  return { ok: true, cost: 0, at: edgeMid(c.state.world, cmd.edge), build: ed => {
    const { gate, gateManual, foodAt } = e;
    // Undo may come long after, when the exhibit or its old gate is gone. Then there is nothing to go back to.
    ed.log.push(() => { const x = c.d.byId.exhibit(e.id); if (x && x.tiles.includes(foodAt) && perimeter(c, x).includes(gate)) { x.gate = gate; x.gateManual = gateManual; x.foodAt = foodAt; } });
    e.gate = cmd.edge; e.gateManual = true; placeFood(c, e); ed.touched.gates.add(e.id);
  } };
}

/* ------------------------------------------------------------------ habitats */
/** A furnished enclosure is one edit. Check all the ground, even under the future
 * shelters and pond, before taking anything off the map or out of the shed. */
function planHabitat(c: SimCore, cmd: Extract<Command, { type: 'habitat' }>): Plan {
  const w = c.state.world, may = c.canBuy(cmd.species);
  if (!may.ok) return no(may.reason!);
  if (![0, 1, 2, 3].includes(cmd.rot ?? 0) || ![cmd.x, cmd.y, cmd.variation].every(Number.isSafeInteger) || !['box', 'natural', 'reserve'].includes(cmd.style)) return no('Choose a habitat and a spot on the map.');
  if (cmd.boxWidth !== undefined && (cmd.style !== 'box' || !Number.isSafeInteger(cmd.boxWidth) || cmd.boxWidth < 5 || cmd.boxWidth > 24)) return no('Choose a box from 5 to 24 tiles wide.');
  const { fence, ground, hill, plants, structures, filter } = habitatFor(c, cmd);
  if (!fence) return no(SPECIES[cmd.species].water === 'aquatic' ? 'Research aquarium glass before building a tank.' : 'Research a stronger fence for this animal first.');
  const tiles: number[] = [], old: Prop[] = [], broken = new Set(c.state.fallen?.map(f => f.edge));
  const flat = new Set<number>(), vertices = new Set<number>(), tank = BARRIERS[fence].tank;
  const shed = new Shed(c);
  let cost = 0;
  for (const { x, y, soil } of ground) {
    const t = idx(w, x, y);
    if (x <= 0 || y <= 0 || x >= w.w - 1 || y >= w.h - 1 || !mine(c, t)) return no(OUTSIDE);
    if (c.d.buildingAt[t] || w.path[t] || t === gateTile(c)) return no('Find a spot clear of buildings and paths.');
    if (c.d.exhibitAt[t])return no('Line up the fences without overlapping the existing exhibit.');
    if (w.terrain[t] !== terrainIndex(soil)) cost += TERRAIN[soil].cost;
    for (const v of corners(w, t)) { vertices.add(v); if (tank || TERRAIN[soil].water) flat.add(v); }
    tiles.push(t);
    for (const p of c.d.propsAt.get(t) ?? []) {
      if (PROPS[p.def].relic) return no('There is a landmark here. Choose a clear spot.');
      old.push(p);
    }
  }
  if (filter === 'blocked') return no('A filter needs level ground beside the tank. Try another spot or uncheck the water filter.');
  if (typeof filter === 'object') cost += BUILDINGS[filter.def].cost;
  const within = new Set(tiles), edges = rimEdges(w, tiles, t => within.has(t));
  const panels=new Map(edges.map(e=>[e,fence] as const));
  for(const t of tiles)for(const e of tileEdges(w,t%w.w,Math.floor(t/w.w))){
    if(broken.has(e))return no('Repair the broken fence before building here.');
    if(w.barrier[e]&&(!panels.has(e)||!edgeTiles(w,e).some(i=>i>=0&&c.d.exhibitAt[i])))return no('There is a fence in the way.');
  }
  const shared=boundaries(c,panels,within,[cmd.species],!!cmd.join);
  if(shared.problem)return no(shared.problem,shared.bad);
  const keep=new Set(shared.reuse);
  if (c.state.animals.some(a => within.has(tileOf(w, a)))) return no('There is an animal in the way.');
  for (const b of structures) {
    cost += BUILDINGS[b.def].cost;
    for (const t of buildingTiles(w, b)) for (const v of corners(w, t)) flat.add(v);
  }
  // Keep slopes around the pond. Only the pool and foundations have to be level.
  const pinned = (v: number) => !vertices.has(v) || tilesAt(w, v).some(t => !within.has(t) && (!mine(c, t) || w.path[t] || c.d.exhibitAt[t] || c.d.buildingAt[t] || waterAt(w, t)));
  const heights = [...flat].map(v => w.heights[v]).sort((a, b) => a - b);
  const target = heights[heights.length >> 1], steep = 'The ground is too steep here. Level it or try another spot.';
  if (heights.length && heights.at(-1)! - heights[0] > 3) return no(steep);
  const want = new Map<number, number>();
  for (const v of flat) { if (w.heights[v] !== target && pinned(v)) return no(steep); want.set(v, target); }
  for (const { x, y, level } of hill) want.set(y * (w.w + 1) + x, level);
  const job = moveEarth(w, want, pinned);
  if ('stuck' in job) return no(steep);
  cost += job.steps * SCULPT;
  for (const p of plants) if (!shed.take(p.def)) cost += PROPS[p.def].cost;
  for (const edge of edges)if(!keep.has(edge)){
    const key=shared.material.get(edge)??fence;
    if(!shed.take(key))cost+=BARRIERS[key].cost;
  }
  const at = { x: cmd.x + 0.5, y: cmd.y + 0.5 }, reason = [joinLabel(shared),old.length ? 'Replaces plants and rocks inside the outline.' : ''].filter(Boolean).join(' · ')||undefined;
  return { ok: true, cost, at, reason, parts:{grading:job.steps*SCULPT,cleared:old.length}, build: ed => {
    shed.clear(ed);
    layEarth(c, ed, job.moves);
    takeProps(c, ed, old);
    tiles.forEach((t, i) => { setByte(ed, w.terrain, t, terrainIndex(ground[i].soil)); ed.touched.ground.add(t); });
    for (const e of edges) {
      if(keep.has(e))continue;
      const code=BARRIER_IDS.indexOf(shared.material.get(e)??fence)+1;
      setByte(ed, w.barrier, e, code); setByte(ed, w.barrierCond, e, 100); ed.touched.edges.add(e); }
    for (const b of structures) putBuilding(c, ed, freshBuilding(c, b));
    if (typeof filter === 'object') putBuilding(c, ed, freshBuilding(c, filter));
    putProps(c, ed, plants.map(p => ({ ...p, id: c.id() })));
  }, after: () => { const e = exhibitOn(c, tiles[0]); if (e) e.intended = cmd.species; } };
}

/* ------------------------------------------------------------------ ready-made places */
/** Path, beds, seats and a building or two in one edit, by the rules each of them follows on its own. A path the player has already laid where the
 *  place wants one is kept as it is, with whatever stands on it, and costs nothing. So is a pond where the place wants water. */
function planPlace(c: SimCore, cmd: Extract<Command, { type: 'place' }>): Plan {
  const w = c.state.world, def = entry(PLACES, cmd.place);
  if (!def || ![0, 1, 2, 3].includes(cmd.rot)) return no('There is no such place.');
  if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y)) return no(OUTSIDE);
  const locked = placeResearch(def.id).find(research => !c.unlocked({ research }));
  if (locked) return no(needs(c, locked));
  const plan = placeFor(cmd), at = { x: cmd.x + plan.width / 2, y: cmd.y + plan.depth / 2 }, ids = plan.tiles.filter(p => inside(w, p.x, p.y)).map(p => idx(w, p.x, p.y));
  if (ids.length < plan.tiles.length) return no(OUTSIDE, ids);
  const own = new Map(ids.map((t, i) => [t, plan.tiles[i]])), broken = new Set(c.state.fallen?.map(f => f.edge)), old: Prop[] = [];
  const cut = (t: number) => tileEdges(w, tx(w, t), ty(w, t)).some((e, d) => own.has(t + [-w.w, 1, w.w, -1][d]) && (w.barrier[e] || broken.has(e)));
  const s = new Sieve(ids, t => {
    const p = own.get(t)!, b = wallsOn(c, t), ex = exhibitOn(c, t), water = waterAt(w, t);
    if (!mine(c, t)) return OUTSIDE;
    if (b) return `${The(b)} is in the way.`;
    if (ex) return `That goes outside the fence, not in ${ex.name}.`;
    if (cut(t)) return 'There is a fence in the way.';
    if (p.path ? !w.path[t] && water && def.path !== 'boardwalk' : water && (p.built || p.plants.some(q => !growsOn(PROPS[q.def], water)))) return 'That needs dry land.';
    if (!p.path && w.path[t]) return 'There is a path in the way.';
    const here = c.d.propsAt.get(t) ?? [];
    if (here.some(q => PROPS[q.def].relic)) return 'There is a landmark here. Choose a clear spot.';
    old.push(...here);
    return null;
  });
  if (s.bad.length) return s.denied();

  // Foundations and ponds are leveled. Paths and beds follow the ground, which must not rise more than a building would stand.
  const steep = 'The ground is too steep here. Level it or try another spot.', high = (t: number) => corners(w, t).map(v => w.heights[v]), all = ids.flatMap(high).sort((a, b) => a - b), middle = all[all.length >> 1];
  if (all.at(-1)! - all[0] > 2) return no(steep, ids.filter(t => high(t).some(l => l !== middle)));
  const stands = plan.stands.filter(b => { const t = idx(w, b.x, b.y); return !BUILDINGS[b.def].onPath || !(buildingOn(c, t) || t === gateTile(c) || platformAt(c.state,t)); });
  const paths = ids.filter(t => own.get(t)!.path && !w.path[t]), soils = ids.flatMap(t => { const { soil } = own.get(t)!; return soil && !w.path[t] && !waterAt(w, t) && w.terrain[t] !== terrainIndex(soil) ? [{ t, soil }] : []; });
  const flat = [...new Set([...ids.filter(t => own.get(t)!.built), ...soils.filter(q => TERRAIN[q.soil].water).map(q => q.t)].flatMap(t => corners(w, t)))], floor = flat.map(v => w.heights[v]).sort((a, b) => a - b)[flat.length >> 1];
  const pinned = (v: number) => heldBy(c, v) !== null || tilesAt(w, v).some(t => c.d.exhibitAt[t]), held = flat.filter(v => w.heights[v] !== floor && pinned(v));
  const job = moveEarth(w, new Map(flat.map(v => [v, floor])), pinned);
  if (held.length || 'stuck' in job) return no(steep, ids.filter(t => !held.length || corners(w, t).some(v => held.includes(v))));

  const shed = new Shed(c), plants = plan.tiles.flatMap(p => p.plants);
  let cost = paths.length * PATHS[def.path].cost + job.steps * SCULPT;
  for (const { soil } of soils) cost += TERRAIN[soil].cost;
  for (const b of stands) cost += BUILDINGS[b.def].cost;
  for (const p of plants) if (!shed.take(p.def)) cost += PROPS[p.def].cost;
  const way = reach(c, plan), reason = !way.joined ? 'Guests cannot get in yet. Join its path to one of yours.' : !way.open ? 'The path beside it does not lead to the gate yet.' : old.length ? 'Replaces plants and rocks inside the outline.' : undefined;
  return { ok: true, cost, at, reason, parts:{grading:job.steps*SCULPT,cleared:old.length}, build: ed => {
    shed.clear(ed);
    layEarth(c, ed, job.moves);
    takeProps(c, ed, old);
    for (const { t, soil } of soils) { setByte(ed, w.terrain, t, terrainIndex(soil)); ed.touched.ground.add(t); }
    for (const t of paths) { setByte(ed, w.path, t, PATH_IDS.indexOf(def.path) + 1); ed.touched.paths.add(t); }
    for (const b of stands) putBuilding(c, ed, freshBuilding(c, b));
    putProps(c, ed, plants.map(p => ({ ...p, id: c.id() })));
  } };
}

/* ------------------------------------------------------------------ animals */
/** Which exhibit an animal would move into at a point, or why it cannot. */
function home(c: SimCore, def: SpeciesDef, x: number, y: number): { ex: Exhibit; x: number; y: number } | string {
  const w = c.state.world, t = real(x, y) ? tileOf(w, { x, y }) : -1, ex = t < 0 ? undefined : exhibitOn(c, t);
  if (!ex) return 'Put the animal inside an exhibit. A fence all the way around makes one.';
  if(ex.aviary&&!ex.aviary.raised&&!WALK_BIRDS.includes(def.id)&&c.state.guests.some(g=>g.visit?.aviary&&g.goal.id===ex.id))
    return def.name+' is ineligible for a bird walk. Close admissions and let all guests leave first.';
  if (!ex.tank && pinniped(def.id)) {
    const issue=beachIssue(beachAccess(c,ex));
    if(issue)return issue;
  }
  if (homeSpecies(def.id,ex.tank).water === 'aquatic' && !ex.tank) return `${cap(spoken(def.id)[1])} live in water. Make a tank with aquarium glass all the way around.`;
  if (def.water !== 'aquatic' && ex.tank) return `That is a tank. ${cap(spoken(def.id)[1])} need dry land.`;
  const fits = (i: number) => !wallsOn(c, i) && standable(c, i, maskFor(def, ex.tank));
  if (fits(t)) return { ex, x, y };
  let best = -1, bd = Infinity;
  for (const i of ex.tiles) if (fits(i)) { const p = centre(w, i), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i; } }
  return best < 0 ? `There is nowhere to stand in ${ex.name}.` : { ex, ...centre(w, best) };
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Trouble worth mentioning before the animal is let out. */
function caution(c: SimCore, def: SpeciesDef, ex: Exhibit, self = 0): string | undefined {
  if(ex.aviary&&!ex.aviary.raised&&!WALK_BIRDS.includes(def.id))return def.name+' is ineligible for a bird walk. This will suspend admissions.';
  for (const a of c.d.animalsIn(ex.id)) {
    const other = SPECIES[a.species];
    if (a.id === self || !other || other.id === def.id) continue;
    if (def.prey.includes(a.species)) return `Careful! ${cap(spoken(def.id)[1])} hunt ${spoken(other.id)[1]}.`;
    if (other.prey.includes(def.id)) return `Careful! ${cap(spoken(other.id)[1])} hunt ${spoken(def.id)[1]}.`;
  }
  if (ex.tank && def.water === 'aquatic' && !c.state.buildings.some(b => b.open && BUILDINGS[b.def].role === 'filter' && inRange(c.state.world, b, ex))) return 'This tank has no water filter yet.';
  return undefined;
}
/** Settle an animal into its exhibit, whatever the sibling module made of the position. */
function moveIn(c: SimCore, a: Animal, def: SpeciesDef, ex: Exhibit): void {
  // An empty tank is filled to suit whoever arrives first.
  if (ex.tank && def.salinity && ex.salinity !== def.salinity && c.d.animalsIn(ex.id).every(o => o.id === a.id)) ex.salinity = def.salinity;
  a.exhibit = ex.id; a.escaped = false;
  judge(c, ex);
  if (nameAfterResidents(c, ex)) c.emit('exhibits', { ids: [ex.id] });
}
function planBuy(c: SimCore, cmd: Extract<Command, { type: 'buyAnimal' }>, incoming?:Landing[]): Plan {
  const def = SPECIES[cmd.species], may = c.canBuy(cmd.species);
  if (!may.ok) return no(may.reason!);
  if (cmd.sex !== 'm' && cmd.sex !== 'f') return no('Choose a male or a female.');
  if (cmd.color!==undefined && (!Number.isInteger(cmd.color) || !colorsFor(cmd.species)[cmd.color]))
    return no('Choose a color available for this species.');
  if (cmd.family!==undefined && (typeof cmd.family!=='boolean'||cmd.family&&(!cmd.group||!canAdoptFamily(cmd.species))))
    return no('Choose an eligible family group.');
  const g=cmd.composition;
  if(g!==undefined&&(cmd.group||cmd.family||!validGroup(def.id,g)))
    return no('Choose a valid group for this species.');
  const n=g?groupSize(g):cmd.group?starterGroup(def):1;
  const cost=def.cost*n,h=home(c,def,cmd.x,cmd.y);
  if (typeof h === 'string') return no(h, [], cost);
  const at = { x: h.x, y: h.y }, spots = [at];
  if (n > 1 || g || incoming) {
    // Reserve every landing before charging. Leave space between animals and avoid toys,
    // rocks, water and existing residents. The preview uses these exact same positions.
    const herd = c.d.animalsIn(h.ex.id), mask = maskFor(def, h.ex.tank), w = c.state.world;
    const residents = incoming?.length ? [...herd,...incoming] : herd;
    if (residents.filter(a => a.species === def.id).length + n > def.groupMax)
      return no(`This group would exceed ${def.groupMax} ${spoken(def.id)[1]}. Adopt one at a time instead.`, [], cost);
    const occupied = new Set(residents.map(a => tileOf(w, a)));
    const tiles = h.ex.tiles.filter(t => !occupied.has(t) && !wallsOn(c, t) && standable(c, t, mask));
    if (tiles.length < n) return no(`The group needs ${n} open spaces in this exhibit.`, [], cost);
    spots.length=0;
    spots.push(...arrivalSpots(c,h.ex,def,at,tiles,n,residents));
    if(g&&dependents(g)){
      const open=[...spots],mothers:number[]=[];
      for(const part of familyOrder(g)){
        let next=0;
        if(part.young){
          const mother=spots[mothers[part.dam]];
          const distance=(k:number)=>Math.hypot(mother.x-open[k].x,mother.y-open[k].y);
          for(let j=1;j<open.length;j++)if(distance(j)<distance(next))next=j;
        }else if(!part.male)mothers.push(part.index);
        spots[part.index]=open.splice(next,1)[0];
      }
    }else if(cmd.family&&n>2){
      const distance=(k:number)=>Math.hypot(spots[0].x-spots[k].x,spots[0].y-spots[k].y);
      let near=1;
      for(let i=2;i<n;i++)if(distance(i)<distance(near))near=i;
      [spots[near],spots[n-1]]=[spots[n-1],spots[near]];
    }
  }
  return { ok: true, cost, key: 'animals', reason: caution(c, def, h.ex), at, spots: n > 1 || incoming ? spots : undefined,
    act: () => {
      const sires:number[]=[],dams:number[]=[],age=def.maturity*.18;
      return spots.map((p,k)=>{
        const part=g?member(g,k):undefined;
        const young=part?part.young:cmd.family&&k===n-1;
        const sex=part?(part.male?'m':'f'):arrivalSex(k,n,cmd.sex,!!cmd.family,cmd.species);
        const parent=g?dependents(g)>0:cmd.family&&k<2;
        const a=spawnAnimal(c,cmd.species,sex,p.x,p.y,young?
          {sire:sires[part?.sire??0]??0,dam:dams[part?.dam??0],ageYears:age}:
          {color:cmd.color,parentOfAge:parent?age:undefined});
        if(young)a.adoptedYoung=true;
        else (sex==='f'?dams:sires).push(a.id);
        if (!h.ex.tank) a.heading = arrivalHeading(c,a);
        moveIn(c, a, def, h.ex);
        return a.id;
      });
    },
  };
}
/** Validate every planned group before booking a single animal. Earlier
 * groups reserve landings in the same enclosure, including lone animals.
 * Preview leaves the park, the clock and the random sequence untouched. */
function planArrivals(c:SimCore,cmd:Extract<Command,{type:'adoptPlans'}>):Plan {
  const {exhibits}=cmd;
  if(!Array.isArray(exhibits)||!exhibits.length||exhibits.length>c.state.exhibits.length)
    return no('Choose exhibits with groups still to arrive.');
  const seen=new Set<number>(),plans:Plan[]=[],spots:Landing[]=[];
  let cost=0,warning:string|undefined;
  for(const item of exhibits){
    const e=item&&c.d.byId.exhibit(item.id);
    if(!e||seen.has(e.id))return no('Choose each existing exhibit once.');
    seen.add(e.id);
    const species=plannedSpecies(e),incoming:Landing[]=[];
    if(!species.length)return no(e.name+' needs a group plan first.');
    if(item.colors!==undefined&&(!item.colors||typeof item.colors!=='object'||Array.isArray(item.colors)||
      Object.keys(item.colors).some(k=>!species.includes(k as SpeciesDef['id']))))
      return no('Check the coat choices for '+e.name+'.');
    for(const id of species){
      const {count,cmd:order,reason}=arrivalOrder(c,e,id,undefined,undefined,incoming);
      if(count)continue;
      if(!order)return no(e.name+' · '+reason);
      const p=planBuy(c,{...order,color:item.colors?.[id]},incoming);
      if(!p.ok)return no(e.name+' · '+p.reason);
      if(p.reason)warning??=e.name+' · '+p.reason;
      plans.push(p);
      cost+=p.cost;
      for(const point of p.spots!)incoming.push({...point,species:id});
    }
    spots.push(...incoming);
  }
  if(!plans.length)return no('All planned groups have arrived.');
  return {ok:true,cost,key:'animals',at:plans[0].at,reason:warning,
    spots:spots.map(({x,y})=>({x,y})),
    act:()=>plans.flatMap(p=>p.act!()??[])};
}
function planMove(c: SimCore, cmd: Extract<Command, { type: 'moveAnimal' }>): Plan {
  const a = c.d.byId.animal(cmd.id), def = a && SPECIES[a.species];
  if (!a || !def) return no('That animal is no longer here.');
  if (a.escaped) return no(`${a.name} is loose. Your staff have to catch ${a.sex === 'm' ? 'him' : 'her'} first.`);
  const h = home(c, def, cmd.x, cmd.y);
  if (typeof h === 'string') return no(h);
  return { ok: true, cost: 0, reason: caution(c, def, h.ex, a.id), act: () => {
    releaseBrood(c,a);releaseRaft(c,a);
    const far = a.exhibit !== h.ex.id;
    a.x = a.px = a.tx = h.x; a.y = a.py = a.ty = h.y;
    if (a.act === 'fly' || a.act === 'perch' || a.aloft) a.z = a.pz = a.tz = 0;
    a.flight = undefined; a.aloft = undefined; a.invitedTo = undefined; a.lure = undefined; a.ledge = undefined; a.familyWith = undefined; a.displayWith = undefined; a.groomWith = undefined;
    a.gather = undefined; a.pond = undefined; a.trail = undefined; a.fruit = undefined; a.station = undefined; a.haven = undefined; a.biteHeading = undefined; a.current = undefined; a.plan=null;
    if (!h.ex.tank) a.z=a.pz=a.tz=0;
    a.act = !h.ex.tank && def.water==='swim' && waterAt(c.state.world,tileOf(c.state.world,a)) ? 'swim' : 'idle';
    a.actUntil = c.state.tick;
    if (far) a.composure = Math.max(0, a.composure - 15);       // nobody enjoys a crate
    moveIn(c, a, def, h.ex);
    if(h.ex.tank)placeOnReef(c,a);
  } };
}
function planTransfer(c: SimCore, id: number): Plan {
  const a = c.d.byId.animal(id);
  if (!a) return no('That animal is no longer here.');
  if (a.escaped) return no(`${a.name} has to be caught first.`);
  if (a.sick) return no(`${a.name} is sick. Get ${a.sex === 'm' ? 'him' : 'her'} well first.`);
  const { fee, points, sent } = transferValue(c, a);
  const reason = sent >= RECENT ? `Other zoos have had ${sent} ${spoken(a.species)[1]} from you in a year, and pay less for each one more.` : undefined;
  return { ok: true, cost: -cents(fee), key: 'transfers', reason, at: { x: a.x, y: a.y }, act: () => {
    signOver(c, a, points);
    c.say('good', `${a.name} the ${spoken(a.species)[0]} has a new home at another zoo${points > 0 ? `. That earns ${Math.round(points)} conservation point${Math.round(points) === 1 ? '' : 's'}` : ''}.`, { x: a.x, y: a.y });
    removeAnimal(c, a.id);
  } };
}

/* ------------------------------------------------------------------ staff and office */
function planOffice(c: SimCore, cmd: Command): Plan {
  const s = c.state, act = (f: () => number[] | void, reason?: string): Plan => ({ ok: true, cost: 0, reason, act: f });
  switch (cmd.type) {
    case 'dive': {
      const e=c.d.byId.exhibit(cmd.exhibit);
      if(!e)return no('Choose a tank.');
      const who=diveRequest(c,e);
      if(typeof who==='string')return no(who);
      return act(()=>{
        who.diveFor=e.id;
        if(who.state==='idle')who.until=s.tick;
      },who.name+' will dive in '+e.name+'.');
    }
    case 'pathPatrol': {
      const worker=c.d.byId.staff(cmd.staff);
      if(worker?.role!=='groundskeeper')return no('Choose a maintenance worker.');
      if(!Array.isArray(cmd.stops)||cmd.stops.length){
        const plan=patrolLayout(c,cmd.stops,cmd.reach);
        if(typeof plan==='string')return no(plan);
      }
      return act(()=>{
        if(cmd.stops.length)worker.patrol={stops:cmd.stops.slice(),reach:cmd.reach,next:0};
        else delete worker.patrol;
        if(worker.task.type==='patrol'){
          worker.path=[];worker.task={type:'none',id:0,tile:-1};worker.state='idle';
        }
        if(worker.state==='idle')worker.until=s.tick;
      });
    }
    case 'cleanPath': {
      const run=cleanupRun(c,cmd.tile,cmd.job);
      if(typeof run==='string')return no(run);
      return act(run.send,run.worker.name+' is on the way.');
    }
    case 'hire': {
      const t = real(cmd.x, cmd.y) ? tileOf(s.world, cmd) : -1;
      if (!entry(WAGES, cmd.role)) return no('Nobody does that job here.');
      if (t < 0 || !mine(c, t)) return no(OUTSIDE);
      return act(() => [hireStaff(c, cmd.role, cmd.x, cmd.y).id]);
    }
    case 'fire': {
      const i = s.staff.findIndex(p => p.id === cmd.id);
      return i < 0 ? no('They have already left.') : act(() => { s.staff.splice(i, 1); });
    }
    case 'assign': {
      const p = c.d.byId.staff(cmd.staff);
      if (!p) return no('They have already left.');
      const all = [...new Set(cmd.exhibits)].map(id => c.d.byId.exhibit(id)).filter((e): e is Exhibit => !!e);
      const fit = all.filter(e => (p.role === 'keeper' ? !e.tank : p.role === 'aquarist' ? e.tank : p.role === 'paleontologist' ? prehistoricSite(c,e) : true)).map(e => e.id);
      if (all.length && !fit.length && p.role==='paleontologist') return no('Choose a prehistoric exhibit for fieldwork.');
      if (all.length && !fit.length) return no(p.role === 'keeper' ? 'Tanks need a marine biologist.' : 'Marine biologists only work in tanks.');
      return act(() => { p.assigned = fit;if(p.diveFor&&fit.length&&!fit.includes(p.diveFor))delete p.diveFor; }, fit.length < all.length ? (p.role === 'keeper' ? 'The tanks were left out. They need a marine biologist.' : p.role==='paleontologist' ? 'Only prehistoric exhibits were assigned.' : 'Only the tanks were assigned.') : undefined);
    }
    case 'moveStaff': {
      const p = c.d.byId.staff(cmd.id), t = real(cmd.x, cmd.y) ? tileOf(s.world, cmd) : -1;
      if (!p) return no('They have already left.');
      if (t < 0 || !mine(c, t)) return no(OUTSIDE);
      if (wallsOn(c, t)) return no(`${The(wallsOn(c, t)!)} is in the way.`);
      return act(() => { delete p.dive;delete p.diveFor;p.x = p.px = cmd.x; p.y = p.py = cmd.y; p.path = []; p.state = 'idle'; p.until = s.tick; p.task = { type: 'none', id: 0, tile: -1 }; });
    }
    case 'moveGuest': {
      const g = c.d.byId.group(cmd.id), t = real(cmd.x, cmd.y) ? tileOf(s.world, cmd) : -1;
      if (!g) return no('They have already gone home.');
      if (g.state === 'arrive') return no('They have not bought a ticket yet.');
      if (t < 0) return no(OUTSIDE);
      const ex = exhibitOn(c, t), b = wallsOn(c, t);
      if (!ex && !mine(c, t) && !s.world.path[t]) return no(OUTSIDE);
      if (b && !ex) return no(`${The(b)} is in the way.`);
      if (!ex && waterAt(s.world, t) && !s.world.path[t]) return no('That is a pond. They did not bring swimsuits.');
      const fierce = ex && c.d.animalsIn(ex.id).find(a => SPECIES[a.species].danger >= 2);
      return act(() => putDown(c, g, cmd.x, cmd.y, ex), fierce ? `Careful! There are ${spoken(fierce.species)[1]} in there.` : undefined);
    }
    case 'rename': {
      const name = cleanName(cmd.name);
      if (!name) return no('A name needs at least one letter.');
      if (cmd.ref === 'zoo') return act(() => { s.zooName = name; });
      const { type, id } = cmd.ref;
      if (type === 'building') return no('Buildings cannot be renamed.');
      const it = type === 'exhibit' ? c.d.byId.exhibit(id) : type === 'animal' ? c.d.byId.animal(id) : type === 'staff' ? c.d.byId.staff(id) : c.d.byId.group(id);
      return it ? act(() => {
        it.name = name;
        if (type === 'animal') (it as Animal).named = true;
      }) : no('They are not here any more.');
    }
    case 'trail': return editTrail(c,cmd);
    case 'viewPlan': {
      const e=c.d.byId.exhibit(cmd.exhibit);
      if(!e)return no('Choose an exhibit in this zoo.');
      if(!isViewPlan(cmd.plan)||cmd.plan.inside&&!e.gallery)return no('Choose how guests visit this exhibit.');
      const plan={...cmd.plan};
      return act(()=>{
        if(plan.pace==='regular'&&plan.side===undefined&&!plan.inside)e.viewPlan = undefined;
        else e.viewPlan=plan;
      });
    }
    case 'reliefPosts': {
      const {enabled}=cmd;
      if(typeof enabled!=='boolean')return no('Choose how roaming staff wait for work.');
      return act(()=>{
        if(enabled)s.reliefPosts=true;
        else delete s.reliefPosts;
      });
    }
    case 'explorerMaps': {
      const offer=cmd.offer;
      if (offer!=='off' && offer!=='some' && offer!=='many') return no('Choose how often to offer explorer maps.');
      return act(()=>{
        if (offer==='off') delete s.explorerMaps;
        else s.explorerMaps=offer;
      });
    }
    case 'growth': {
      const n = cmd.target;
      if (!Number.isSafeInteger(n) || n < 0 || n > MAX_GUEST_LIMIT) return no('Choose a whole number of guests up to 20,000.');
      return act(() => {
        if (n) s.growth = startGrowth(s, n);
        else delete s.growth;
      });
    }
    case 'guestLimit': {
      const n=cmd.limit;
      if(!Number.isSafeInteger(n)||n<0||n>MAX_GUEST_LIMIT)return no('Choose a whole number of guests up to 20,000. Use zero to lift the limit.');
      return act(()=>{
        delete s.growth;
        if(n)s.guestLimit=n;
        else delete s.guestLimit;
      });
    }
    case 'crowd': {
      const size=cmd.size;
      if(!Object.hasOwn(CROWDS,size))return no('Choose the usual, a busy or a packed zoo.');
      return act(()=>{
        delete s.growth;
        if(size==='usual')delete s.crowd;
        else s.crowd=size;
      });
    }
    case 'setAdmission': return Number.isFinite(cmd.price) ? act(() => { s.admission = cents(clamp(cmd.price, 0, 20)); }) : no('That is not a price.');
    case 'callShow': {
      const b=c.d.byId.building(cmd.building);
      if (!b || b.def!=='show_stadium') return no('Select a show stadium.');
      const why=showProblem(c,b,b.program,true);
      return why ? no(why) : act(()=>callShow(c,b));
    }
    case 'featureEvent': {
      const b=c.d.byId.building(cmd.building);
      if (!b || (b.def!=='encounter'&&b.def!=='show_stadium') || typeof cmd.on!=='boolean') return no('Choose a feeding talk or a show stadium.');
      if (cmd.on===!!b.inGuide) return no('The guide already has this setting.');
      return dress(()=>c.d.byId.building(cmd.building),'inGuide',cmd.on?true:undefined);
    }
    case 'eventDates': {
      const book=bookEvents(c,cmd.dates);
      return typeof book==='string'?no(book):act(book);
    }
    case 'staffTalk': {
      const assign=staffTalk(c,cmd.building,cmd.staff);
      return typeof assign==='string'?no(assign):act(assign);
    }
    case 'browseDeck':{
      const b=c.d.byId.building(cmd.building);
      if(!b||b.def!=='encounter')return no('Choose a feeding talk.');
      const change=changeDeck(c,b,cmd.mode);
      return typeof change==='string'?no(change):act(change);
    }
    case 'talkInterval': {
      const b = c.d.byId.building(cmd.building);
      if (!b || b.def !== 'encounter' || ![7, 14, 30].includes(cmd.days)) return no('Choose a feeding talk and a schedule.');
      return act(() => {
        const f = program(c, b);
        // A date the player booked stays. One that only follows from the last talk is worked out again, with time for a guide to walk over.
        const booked = (f.next - f.last) % (f.days * TICKS_PER_DAY) !== 0;
        f.days = cmd.days;
        if (f.last && !f.until && !f.guide && !booked)
          f.next = Math.max(f.last + f.days * TICKS_PER_DAY, Math.min(f.next, c.state.tick + LEAD));
      });
    }
    case 'setPrice': {
      const b = c.d.byId.building(cmd.building);
      if (!b) return no('That building is already gone.');
      if (BUILDINGS[b.def].price === undefined) return no('Nobody pays for that.');
      return Number.isFinite(cmd.price) ? act(() => { b.price = cents(clamp(cmd.price, 0, 10)); }) : no('That is not a price.');
    }
    // Where people stand to watch, and what that does to the animals, is worked out ahead and kept until something is built. A lookout that shuts is as good as gone.
    case 'setOpen': { const b = c.d.byId.building(cmd.building); return b ? act(() => { b.open = !!cmd.open; if(!b.open&&b.feeding?.deck)closeDeck(c,b); if (affectsExposure(b.def)) c.d.versions.buildings++; }) : no('That building is already gone.'); }
    case 'planGroup': {
      const e=c.d.byId.exhibit(cmd.exhibit), {species,composition}=cmd;
      if(!e || !plannedSpecies(e).includes(species))return no('Choose a species in this plan.');
      if(c.d.animalsIn(e.id).some(a=>a.species===species))return no('This group already lives here.');
      if(!validGroup(species,composition))return no('Choose a valid group.');
      return { ...act(()=>{e.groups={...e.groups,[species]:{...composition}};}), quiet:true };
    }
    case 'planFor': {
      const e = c.d.byId.exhibit(cmd.exhibit), { species } = cmd;
      if (!e) return no('That exhibit is not there any more.');
      if (species !== null && !entry(SPECIES, species)) return no('Nobody has heard of that animal.');
      if (species !== null && c.d.animalsIn(e.id).length) return no(`Animals live in ${e.name} already.`);
      return { ...act(() => { if (!species || species !== e.intended) setPlan(e, { intended: species ?? undefined }); }), quiet: true };
    }
    case 'setSalinity': {
      const e = c.d.byId.exhibit(cmd.exhibit);
      if (!e) return no('That exhibit is no longer there.');
      if (!e.tank) return no('Only a tank can be switched to salt water.');
      if (e.salinity === cmd.salinity) return no(`The water is ${cmd.salinity} already.`);
      // Swapping the water under residents is hard on it.
      return act(() => { e.salinity = cmd.salinity === 'fresh' ? 'fresh' : 'salt'; if (c.d.animalsIn(e.id).length) e.waterQuality = Math.min(e.waterQuality, 60); c.emit('exhibits', { ids: [e.id] }); });
    }
    case 'setMarketing': return [0, 1, 2, 3].includes(cmd.level) ? act(() => { s.marketing = cmd.level; }) : no('There is no such advertising plan.');
    case 'setResearchBudget': return [0, 1, 2, 3].includes(cmd.level) ? act(() => { s.research.budget = cmd.level; }) : no('There is no such budget.');
    case 'research': return planResearch(c, cmd.node);
    case 'loan': {
      if (!Number.isFinite(cmd.amount) || !cmd.amount) return no('Choose an amount.');
      if (cmd.amount > 0) {
        const give = Math.min(Math.floor(cmd.amount), s.loanLimit - s.loan);
        return give > 0 ? act(() => { s.loan = cents(s.loan + give); c.book('loan', give); }) : no('The bank will not lend any more.');
      }
      if (!s.loan) return no('There is no loan to repay.');
      const pay = cents(Math.min(-cmd.amount, s.loan, Math.max(0, s.money)));
      return pay > 0 ? act(() => { s.loan = cents(s.loan - pay); c.book('loan', -pay); }) : no('There is no money to pay it back with.');
    }
    case 'continue': return s.outcome === 'won' || s.outcome === 'lost' ? act(() => { s.outcome = 'continued'; }) : no('The game is still going.');
    default: return no('That cannot be done.');
  }
}
function planResearch(c: SimCore, id: string | null): Plan {
  const r = c.state.research;
  if (id === null) return { ok: true, cost: 0, act: () => { r.active = null; r.queue = []; } };
  const node = c.nodes.get(id);
  if (!node) return no('There is no such research.');
  if (c.hasResearch(id)) return no(`${node.name} is finished already.`);
  const order: string[] = [], add = (n: string) => { if (c.hasResearch(n) || order.includes(n)) return; for (const p of c.nodes.get(n)?.needs ?? []) add(p); order.push(n); };
  add(id);
  // What was under way goes behind the new work rather than being forgotten. Points already earned carry over.
  const rest = [r.active, ...r.queue].filter((n): n is string => !!n && !order.includes(n) && !c.hasResearch(n));
  const reason = order.length > 1 ? `Starts with ${c.nodes.get(order[0])!.name}.` : r.budget ? undefined : 'Set a research budget to get it moving.';
  return { ok: true, cost: 0, reason, act: () => { r.active = order[0]; r.queue = [...order.slice(1), ...rest]; } };
}
function planExpedition(c: SimCore, id: string): Plan {
  const site = DIGS.find(d => d.id === id), s = c.state;
  if (!site) return no('There is no such dig site.');
  if (site.research && !c.unlocked(site)) return no(needs(c, site.research), [], site.cost);
  const labs = s.buildings.filter(b => BUILDINGS[b.def].role === 'paleo' && b.open).length;
  if (!labs) return no('Build a dinosaur lab first. The fossils go there.', [], site.cost);
  if (s.expeditions.some(e => e.site === id)) return no(`A team is already at ${site.name}.`, [], site.cost);
  if (s.expeditions.length >= labs) return no('Your dig team is busy. Each dinosaur lab has one team.', [], site.cost);
  return { ok: true, cost: site.cost, key: 'expeditions', act: () => {
    const e = { id: c.id(), site: id, endsAt: s.tick + site.months * TICKS_PER_MONTH };
    s.expeditions.push(e);
    return [e.id];
  } };
}

/* ------------------------------------------------------------------ the two entry points */
// Blueprints (stamp.ts) are built by the same rules and out of the same parts.
export { Shed, Sieve, freshBuilding, heldBy, layEarth, mine, needs, no, OUTSIDE, SCULPT, REFUND, The, type Plan };
function plan(c: SimCore, cmd: Command): Plan {
  const p = draft(c, cmd);
  if (c.free) {p.cost = 0;if(p.parts)p.parts={cleared:p.parts.cleared};}
  const short = p.ok ? c.shortBy(p.cost) : undefined;
  return short ? { ok: false, cost: p.cost, reason: short, bad: p.bad,declined:p.declined,parts:p.parts } : p;
}
function draft(c: SimCore, cmd: Command): Plan {
  switch (cmd.type) {
    case 'transport': case 'removeLine': return planTransport(c, cmd);
    case 'habitat': return planHabitat(c, cmd);
    case 'place': return planPlace(c, cmd);
    case 'stamp': case 'shift': return planStamp(c, cmd);
    case 'terrain': return planTerrain(c, cmd);
    case 'sculpt': return planSculpt(c, cmd);
    case 'path': return planPath(c, cmd);
    case 'divideExhibit': return planDivider(c,cmd);
    case 'resizeExhibit': return planResize(c,cmd);
    case 'exhibitFence': return planExhibitFence(c,cmd);
    case 'barrier': return planBarrier(c, cmd);
    case 'prop': return planProps(c, cmd);
    case 'stylePlants':return stylePlants(c,cmd);
    case 'furnish': return planFurnish(c,cmd);
    case 'aviary':return planAviary(c,cmd);
    case 'gallery': return planGallery(c,cmd);
    case 'gardenWalk': return planGardenWalk(c,cmd);
    case 'guestFacilities': return planFacilities(c,cmd);
    case 'building': return cmd.from === undefined ? planBuilding(c, cmd) : planMoveBuilding(c, cmd);
    case 'bulldoze': return planBulldoze(c, cmd);
    case 'removeBuilding': return planRemoveBuilding(c, cmd.id);
    case 'feedingSpot': return planFeedingSpot(c,cmd);
    case 'marineProgram': {
      const b=c.d.byId.building(cmd.building), p=cmd.program;
      if (!b || b.def!=='show_stadium') return no('Select a show stadium.');
      if (p!==null) {
        if (!isProgram(p)) return no('Choose a name, a cast and one to six acts.');
        if (p.tank && !chooseStage(c,b,p)) return no('Select a tank within eight tiles.');
        if (p.cast.some(id=>{
          const a=c.d.byId.animal(id);
          return !a || a.exhibit!==p.tank || !canStar(a);
        })) return no('Choose performers from the selected tank.');
      }
      if (same(p,b.program)) return no('This show is already on the schedule.');
      return dress(()=>c.d.byId.building(cmd.building),'program',p?structuredClone(p):undefined);
    }
    case 'turnCurrent': {
      const b=c.d.byId.building(cmd.building);
      if(!b||!current(b.def))return no('Choose a current or kelp thicket in a tank.');
      if(![0,1,2,3].includes(cmd.rot))return no('Choose a direction.');
      if(cmd.rot===b.rot)return no('Already facing that way.');
      if(c.state.animals.some(a=>a.plan==='current'&&a.current?.at===b.id))return no('Wait for this swim to finish.');
      return dress(()=>c.d.byId.building(cmd.building),'rot',cmd.rot);
    }
    case 'lureCourse': return planCourse(c,cmd);
    case 'standingPlan': return planStanding(c, cmd);
    case 'moveGate': return planGate(c, cmd);
    case 'district': return planDistrict(c,cmd);
    case 'paint': case 'zooColors': case 'stain': case 'tankDepth': case 'tankLight': case 'signWords': case 'showAward': case 'renovate': return planLook(c, cmd);
    case 'buyAnimal': return planBuy(c, cmd);
    case 'adoptPlans': return planArrivals(c,cmd);
    case 'moveAnimal': return planMove(c, cmd);
    case 'breeding': {
      const result=breedingPlan(c,cmd);
      return typeof result==='string'?no(result):{ok:true,cost:0,act:result};
    }
    case 'animalActivity': case 'invite': {
      const item=cmd.type==='invite'&&c.d.byId.building(cmd.building);
      const result=cmd.type==='animalActivity'?planActivity(c,cmd.id,cmd.key):
        cmd.activity==='sticks'?item&&item.def==='beaver_lodge'?planActivity(c,cmd.id,'sticks',false,item.id):'Choose a beaver lodge.':
        item&&current(item.def)?planActivity(c,cmd.id,item.def,false,item.id):
        item&&BUILDINGS[item.def].shelter?planActivity(c,cmd.id,'shelter',false,item.id):
        invitation(c,cmd.id,cmd.building);
      return typeof result==='string' ? no(result) : {ok:true,cost:0,act:result};
    }
    case 'transferAnimal': return planTransfer(c, cmd.id);
    case 'expedition': return planExpedition(c, cmd.site);
    case 'answerLetter': { const deal = answer(c, cmd.id, cmd.accept === true); return typeof deal === 'string' ? no(deal) : { ok: true, ...deal }; }
    default: return planOffice(c, cmd);
  }
}
const report = (p: Plan, created?: number[] | void): Outcome => {
  const o: Outcome = { ok: p.ok, cost: p.cost };
  if(p.accepted)o.accepted=p.accepted;
  if(p.declined)o.declined=p.declined;
  if(p.parts)o.parts=p.parts;
  if (p.reason) o.reason = p.reason;
  if (p.bad?.length) o.bad = p.bad;
  if (created) o.created = created;
  if (p.spots) o.spots = p.spots;
  if (p.planting) o.planting = p.planting;
  if (p.earth) o.earth = p.earth;
  if (p.soils) o.soils = p.soils;
  return o;
};
/** The exhibits whose residents will have something to say about a command. */
function affected(c: SimCore, cmd: Command, p:Plan): Set<number> {
  const w = c.state.world;
  switch (cmd.type) {
    case 'terrain': case 'bulldoze': return sites(c, cmd.tiles);
    // Moving a corner moves the ground of the tiles next door as well.
    case 'sculpt': return sites(c,p.earth?.flatMap(([v])=>tilesAt(w,v))??cmd.tiles);
    case 'prop': return sites(c, cmd.items.map(p => (real(p.x, p.y) ? tileOf(w, p) : -1)));
    case 'gardenWalk': return sites(c,[...cmd.borders,...cmd.beds.map(b=>plantingTile(c,b)),...cmd.stops.map(b=>b.at)]);
    case 'guestFacilities': return sites(c,cmd.spots.flatMap(p=>buildingTiles(w,{...p,def:cmd.def})));
    case 'furnish': {
      const old=cmd.from===undefined?undefined:c.d.byId.building(cmd.from);
      return sites(c,[...buildingTiles(w,cmd),...old?buildingTiles(w,old):[],...p.earth?.flatMap(([v])=>tilesAt(w,v))??[]]);
    }
    case 'building': { const old = cmd.from === undefined ? undefined : c.d.byId.building(cmd.from); return sites(c, [...buildingTiles(w, cmd), ...old ? buildingTiles(w, old) : []]); }
    case 'removeBuilding': { const b = c.d.byId.building(cmd.id); return b ? sites(c, buildingTiles(w, b)) : new Set(); }
    case 'divideExhibit':return sites(c,cmd.spare,cmd.spare.flatMap(t=>tileEdges(w,t%w.w,Math.floor(t/w.w))));
    case 'resizeExhibit':{
      const w=c.state.world,tiles=[...cmd.take,...cmd.give];
      return sites(c,tiles,tiles.flatMap(t=>tileEdges(w,t%w.w,Math.floor(t/w.w))));
    }
    case 'exhibitFence': case 'barrier': return sites(c, [], cmd.edges);
    case 'stamp': case 'shift': return sites(c, stampSites(c, cmd));
    default: return new Set();
  }
}
export const preview = (c: SimCore, cmd: Command): Outcome => report(plan(c, cmd));
/** An order as it was given. The lists in it may belong to the caller, who goes on using them. */
const kept = (cmd: Command): Command => cmd.type==='transport' ? {...cmd,plan:planOfLine(cmd.plan)} :
  cmd.type==='district'||cmd.type==='standingPlan'||cmd.type==='stylePlants'||cmd.type==='trail'||cmd.type==='gallery'||cmd.type==='aviary'||(cmd.type==='building' || cmd.type==='renovate') && cmd.facade ? structuredClone(cmd) : Object.fromEntries(Object.entries(cmd).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v])) as unknown as Command;

export function apply(c: SimCore, cmd: Command): Outcome {
  const p = plan(c, cmd);
  if (!p.ok) return report(p);
  const key = p.key ?? (p.cost < 0 ? 'refunds' : 'construction');
  if (!p.build) {
    const made = p.act?.();
    if (!p.quiet) c.rev++;
    c.book(key, -p.cost, p.at?.x, p.at?.y);
    return report(p, made);
  }
  const before = c.free ? [] : ask(c, affected(c, cmd,p)), ed = begin(c), spot = spotOf(c, cmd), made = p.build(ed), was = c.state.money;
  reconcileDistricts(c.state,ed,cmd);
  settle(c, ed.touched, ed); p.after?.();
  c.book(key, -p.cost, p.at?.x, p.at?.y);
  ed.key = key; ed.booked = -p.cost || 0; ed.moved = cents(c.state.money - was);
  if (!c.free) { react(c, before, ed); if (cmd.type !== 'path') ed.charged = charge(c, p.cost, ground(c, ed.touched), ed.touched.edges); }
  ed.cmd = kept(cmd); ed.spot = spot; ed.made = made ?? undefined;
  commit(c, ed);
  return report(p, made);
}
