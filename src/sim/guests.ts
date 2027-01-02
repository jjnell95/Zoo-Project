import { gardenSeat, glasshouseBonus, shoreMatches } from './garden-visits.ts';
import { recordExit, recordLoss } from './guest-feedback.ts';
import { screenedHut } from '../content/buildings.ts';
import { vacateGlass } from './gallery-safety.ts';
import { earnPin, finishPrint, printSubject } from './field-club.ts';
import { galleryAt, galleryStride } from '../core/gallery.ts';
import { atTrailStop, endTrail, followTrail, markTrail, offerTrail } from './guest-trails.ts';
import { fromTable,seatedAt } from './terrace.ts';
import { aislePoint } from '../core/terrace.ts';
import { STOP, WALK } from './trail-planner.ts';
import { closingTime, longWalk } from './park-reach.ts';
import { binAhead,canFor } from './bin-reach.ts';
import { allocateSeats, roomInStands } from './show-seats.ts';
import { STAIRS } from '../core/marine.ts';
import { guidePick, listings, stillGoing } from './park-guide.ts';
import { walkSpan } from '../core/aviary.ts';
import { admitBirds, birdDoors, birdStatus, openVestibules } from './aviary.ts';
import { enterSpan, leaveSpan, throughGlass, viewArrival, viewOutcome, viewingSide } from './visiting.ts';
import type { Missed } from '../core/visiting.ts';
import { available, lineOutcome, mostParties, people } from './admissions.ts';
import { shapedGroup, shapedVisit } from './shapes.ts';
import { published } from './paleontology.ts';
// Guests. Each party walks, looks, eats, tires and talks with one mind.
import { springUnder } from './animal-habits.ts';
import type { Animal, Building, Exhibit, GuestGroup, GuestKind, GuestMember, LedgerKey, Sim, SpeciesId } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BUILDINGS, PATH_IDS, PATHS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { angDiff, clamp, dist, footprint, idx, inside, tx, ty } from '../core/grid.ts';
import { chance, hash2, pick, rand, randInt } from '../core/rng.ts';
import { weather, type Weather } from './weather.ts';
import { isAdult } from './animals.ts';
import { arrivalRate, fairPrice, lookOf, season } from './economy.ts';
import { cast, line, sightings, worse } from './exposure.ts';
import { isWatch, watchSubject } from '../core/watch.ts';
import { watchVisit, watchViews } from './watch.ts';
import { openSeats, seatFamily } from '../core/gliders.ts';
import { heard, note, saw, used } from './guest-day.ts';
import { ACT_ON, attractionStamp, stamp, feel, FOR_GOOD, forgetOpinions, freshVisit, outing, remark, shun, shuns, tallied, type Visit } from './guest-memory.ts';
import { groupName } from './guest-names.ts';
import { SERVICE_REACH as FAR_ENOUGH, TABLE_REACH, serves, goInside, linePoint, lineLimit, openNeighbour, type Service, servePoint, services } from './guest-services.ts';
import type { Cause } from './guest-thoughts.ts';
import { deckLimit, joinDeck } from './browse-deck.ts';
import { FEEDING_LENGTH, feedingLength, inviting, stations } from './feedings.ts';
import { boarding, curtain, lastCall } from './shows.ts';
import { trespass } from './trespass.ts';
import { boarding as boardTransit, platformTime, ride, takeSeats, type Seats, type Transfer } from './transport.ts';
import { transfer, entranceTile, FAR, field, lookoutOpen, nearestPath, NOTICE, pathDistance, pathRevision, route, sightThrough, stepOpen, type ViewSpot, viewSpotInfo, walkable, worth } from './paths.ts';
import { groundRoute } from './staff-nav.ts';

/** A busy zoo is shown by a sample. Once more parties come than the walks hold in comfort, each one on them stands for several like it:
 *  they pay, eat and count, but one is drawn, and one is what an animal has to put up with. More people still look like more people. */
const PER_TILE = 0.5, OVERRUN = 130, MAX_PARTIES = 12;      // parties to a tile of path, and ticks by which visits run past the plan
function standsFor(s: Sim, rate: number): number {
  const load = rate * (outing(draws(s).size) + longWalk(s) + OVERRUN) / TICKS_PER_DAY / Math.min(mostParties(s.state), 4 + PER_TILE * allPaths(s).length);
  return load > 1 ? load ** 0.85 : 1;
}
const ARRIVAL_EVERY = 5;                       // ticks between looks at the turnstile
const LOOK_EVERY = 11;
const DETOUR = 7;                              // extra tiles to see something new on the way to something better
const PILGRIM = 22;                            // extra draw of a favourite: people cross the whole zoo for the one they came to see
const LINE_REST = 160;                         // ticks before trying a building with a long line again
const PER_SPOT = 5;                            // parties that fit on one tile at the rail
const CUT_SHORT = 70;                          // ticks off the visit each time a need goes unmet
const TOO_LONG = 2600;                         // and after which a stranded party is walked out by a keeper
const NEEDS = ['bladder', 'thirst', 'hunger', 'energy'] as const;
type Need = typeof NEEDS[number];
const UNMET: Record<Need, Cause> = { bladder: 'restroom', thirst: 'thirsty', hunger: 'hungry', energy: 'nobench' };
const PATH_SPEED = [1, ...PATH_IDS.map(p => PATHS[p].speed)];
const BESIDE = 4, SIT = 70;                    // steps to a bench that are no detour, and energy below which people take one that is right there
const cents = (v: number) => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ this tick */
interface Draw { appeal: number; species: SpeciesId[] }
/** Tallies of who is where, rebuilt each tick, and lookups that only change when something is built. */
interface Day {
  tick: number; draws: Map<number, Draw> | null; bound: Map<number, number>; inbound: Set<GuestGroup>; spot: Map<number, number>; loose: Animal[];
  summer: boolean; winter: boolean; weather: Weather; detours: number; out: Set<GuestGroup>;
  rev: number; walks: number[];
  guide?:ReturnType<typeof listings>;
  seats?: Seats;
}
const days = new WeakMap<Sim, Day>();
function today(s: Sim): Day {
  let d = days.get(s);
  if (!d) days.set(s, d = { tick: -1, draws: null, bound: new Map(), inbound: new Set(), spot: new Map(), loose: [], summer: false, winter: false, weather: 'clear', detours: 0, out: new Set(), rev: -1, walks: [] });
  if (d.tick === s.state.tick) return d;
  d.tick = s.state.tick; d.guide=undefined; d.draws = null; d.detours = 0; d.out.clear();
  d.bound.clear(); d.inbound.clear(); d.spot.clear(); d.loose.length = 0;
  for (const a of s.state.animals) if (!a.exhibit && a.escaped && a.sedated <= d.tick && SPECIES[a.species].danger >= 1) d.loose.push(a);
  for (const g of s.state.guests) tally(d, g, 1);
  const now = season(s);
  d.weather = weather(s.state);
  d.summer = now === 'summer'; d.winter = now === 'winter';
  return d;
}
/** `bound` counts everyone headed for or already at an exhibit, and everyone still on the way to a building. */
function tally(d: Day, g: GuestGroup, by: 1 | -1): void {
  if (g.goal.type === 'building') {
    if (by > 0 ? g.state !== 'walk' || d.inbound.has(g) : !d.inbound.delete(g)) return;
    if (by > 0) d.inbound.add(g);
  } else if (g.goal.type !== 'exhibit') return;
  d.bound.set(g.goal.id, (d.bound.get(g.goal.id) ?? 0) + by);
  if (g.goal.type === 'exhibit') d.spot.set(g.goal.tile, (d.spot.get(g.goal.tile) ?? 0) + by);
}
function aim(s: Sim, g: GuestGroup, type: GuestGroup['goal']['type'], id: number, tile: number): void {
  const d = today(s);
  tally(d, g, -1);
  if(g.visit?.mapStop)g.visit.mapStop = undefined;
  if(g.visit?.appointment)g.visit.appointment = undefined;
  if(g.visit?.aisle)g.visit.aisle = undefined;
  if(g.visit?.railUsers)g.visit.railUsers = undefined;
  if(g.visit?.gliders)g.visit.gliders = undefined;
  if(g.visit?.along)g.visit.along = undefined;
  g.goal = { type, id, tile };
  tally(d, g, 1);
}
/** What each exhibit has to offer, from the outside. */
function draws(s: Sim): Map<number, Draw> {
  const d = today(s);
  if (d.draws) return d.draws;
  const m = d.draws = new Map<number, Draw>();
  for (const a of s.state.animals) {
    if (!a.exhibit) continue;
    let r = m.get(a.exhibit);
    if (!r) m.set(a.exhibit, r = { appeal: 0, species: [] });
    const def = SPECIES[a.species], young = !isAdult(s, a), pull = Math.min(120, def.popularity * (young ? 1 + (def.babyAppeal - 1) * 0.5 : 1));
    if (!r.species.includes(a.species)) { r.species.push(a.species); r.appeal = Math.max(r.appeal, pull) + 0.22 * Math.min(r.appeal, pull); }
    else if (pull > r.appeal) r.appeal = pull;
  }
  return m;
}
const spots = viewSpotInfo;
/** On the way to a lookout, or in it, and it has shut. */
const shutOut = (s: Sim, v: Visit) => v.via !== 0 && !s.d.byId.building(v.via)?.open;

/* ------------------------------------------------------------------ arriving */
/** Middle of the front gate, where parties appear and vanish. */
function gatePoint(s: Sim): { x: number; y: number } {
  const e = s.state.entrance, b = s.state.buildings.find(x => BUILDINGS[x.def].role === 'entrance');
  if (b) {
    const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), x = b.x + fw / 2, y = b.y + fd / 2;
    if (dist(x, y, e.x + 0.5, e.y + 0.5) < 5) return { x, y };
  }
  return { x: Math.floor(e.x) + 0.5, y: Math.floor(e.y) + 0.5 };
}
function party(s: Sim): GuestMember[] {
  const r = s.state, roll = rand(r), out: GuestKind[] = [];
  const add = (k: GuestKind, n: number) => { for (let i = 0; i < n; i++) out.push(k); };
  if (roll < 0.1) add('adult', 1);
  else if (roll < 0.33) add('adult', 2);
  else if (roll < 0.44) add('senior', randInt(r, 1, 2));
  else if (roll < 0.79) { add('adult', chance(r, 0.7) ? 2 : 1); add('child', randInt(r, 1, 3)); }
  else if (roll < 0.91) { add('senior', randInt(r, 1, 2)); add('child', randInt(r, 1, 3)); }
  else add('adult', randInt(r, 3, 5));
  return out.map(kind => ({ kind, look: Math.floor(rand(r) * 1e9) }));
}
const FIRST = 252;
// A party can come looking for a legend they know lives here.
// Don't ask for one at a zoo that hasn't added folklore exhibits.
const wildlife=SPECIES_IDS.filter(id=>SPECIES[id].group!=='cryptid');
/** Any species at all, each as likely as the next. Those that joined the game after the first 252 take their share from a sliver of every
 *  draw, so that the same luck still brings the same favorites to a zoo as before they were added. */
function anySpecies(s: Sim): SpeciesId {
  const more = wildlife.length - FIRST, u = rand(s.state) * FIRST, i = Math.floor(u), share = more / wildlife.length, left = u - i - (1 - share);
  return more > 0 && left >= 0 ? wildlife[FIRST + Math.min(more - 1, Math.floor(left / share * more))] : wildlife[i];
}
/** Two favourites. Half the time the zoo's own animals are the reason they came. */
function favourites(s: Sim): SpeciesId[] {
  const out: SpeciesId[] = [], a = s.state.animals;
  while (out.length < 2) {
    let best: SpeciesId = a.length && chance(s.state, 0.5) ? pick(s.state, a).species : anySpecies(s);
    const other = anySpecies(s);
    if (!a.length && SPECIES[other].popularity > SPECIES[best].popularity) best = other;
    if (!out.includes(best)) out.push(best);
    else if (chance(s.state, 0.4)) break;
  }
  return out;
}

export function spawnGroup(s: Sim,room=available(s.state)): GuestGroup | null {
  const st = s.state, gate = entranceTile(s);
  if (room < 1 || st.guests.length >= mostParties(st) || !walkable(s, gate)) return null;
  const members=party(s);
  if(members.length>room)return null;
  const from = gatePoint(s), x = from.x + (rand(st) - 0.5) * 0.7, y = from.y;
  // They have heard roughly what the gate costs, and bring some more to spend.
  let money = members.length * fairPrice(s);
  for (const m of members) money += m.kind === 'child' ? 0.3 + rand(st) * 0.9 : m.kind === 'senior' ? 1.2 + rand(st) * 3 : 1.5 + rand(st) * 4;
  const g = shapedGroup({
    id: s.id(), name: groupName(st, members), members, x, y, px: x, py: y, heading: Math.atan2(st.entrance.y + 0.5 - y, st.entrance.x + 0.5 - x),
    state: 'arrive', until: 0, goal: { type: 'none', id: 0, tile: gate }, path: [gate],
    hunger: 48 + rand(st) * 50, thirst: 48 + rand(st) * 50, bladder: 52 + rand(st) * 46, energy: 80 + rand(st) * 20, mood: 56 + rand(st) * 14, learning: rand(st) * 8,
    money: cents(money), spent: 0, loves: favourites(s), seen: [], visited: [], thought: '', thoughtTone: 0, carry: 'none', arrived: st.tick,
  });
  g.visit = shapedVisit(freshVisit(s, g, gate, draws(s).size, longWalk(s)));
  st.guests.push(g);
  return g;
}

/** Turnstile arithmetic: fractions of a party accumulate, and nobody is lost when the grounds are full. */
function arrivals(s: Sim): void {
  const st = s.state;
  if (st.tick % ARRIVAL_EVERY) return;
  const rate = arrivalRate(s);
  let room=available(st);
  // Keep the parties already approaching the gate together. A closed
  // or full gate should not store up unbounded demand for reopening.
  if(rate<=0||!room){st.arrivals=0;return;}
  const each = standsFor(s, rate);
  let due = Math.min(40, (st.arrivals ?? 0) + rate * ARRIVAL_EVERY / TICKS_PER_DAY);
  while (due > 0 && chance(st, Math.min(1, due))) {
    const g = spawnGroup(s,room);
    // A zoo that only has its paths full of parties keeps the demand, limit or
    // not. The next party in stands for everybody who was waiting.
    if(!g){if(room!==Infinity&&st.guests.length<mostParties(st))due=0;break;}
    g.visit!.parties = Math.min(Math.floor(room/g.members.length),MAX_PARTIES, st.guests.length >= mostParties(st) ? Math.max(1, Math.round(due)) : Math.floor(each + rand(st)));
    room-=g.members.length*g.visit!.parties;
    due -= g.visit!.parties;
    if(!room){due=0;break;}
  }
  st.arrivals = due;
}

/** At the turnstile: pay, grumble and pay, or go home. */
function atGate(s: Sim, g: GuestGroup, v: Visit): void {
  const st = s.state, price = st.admission, fair = Math.max(0.25, fairPrice(s)), ratio = price / fair, bill = cents(price * g.members.length);
  // Attendance already falls as the price climbs. These are the ones who come to see for themselves.
  if (ratio > 1.3 + 1.4 * hash2(g.id, 3) || bill > g.money * 0.92) {
    v.refused=true;
    recordLoss(g,'ticket',g.mood-34);
    g.mood = Math.min(g.mood, 34);
    st.refused = (st.refused ?? 0) + g.members.length * v.parties;
    remark(s, g, v, 'gate_no', { price }, 0, true);
    goHome(s, g, v);
    return;
  }
  const w = v.parties;
  g.money = cents(g.money - bill); g.spent = cents(g.spent + bill);
  s.book('admissions', bill * w, g.x, g.y);
  st.counters.guestsTotal += g.members.length * w; st.counters.guestsThisMonth += g.members.length * w;
  if (ratio > 1.12) { feel(g, -16 * Math.min(1.5, ratio - 1), 'ticket'); if (chance(st, 0.6)) remark(s, g, v, 'gate_dear', { price }, 4); }
  else if (ratio < 0.62) { feel(g, 5); if (chance(st, 0.35)) remark(s, g, v, 'gate_fair', { price }); }
  // A clear view beside the gate can draw a party straight to the
  // instruments. Leave room for scheduled walks and ordinary sightseers.
  if(hash2(g.id,2731,st.seed)<.22&&st.buildings.some(b=>isWatch(b.def)&&b.open)){
    const d=today(s);
    for(const c of services(s).list){
      const {b,door}=c;
      if(!isWatch(b.def)||!b.open||door<0||b.price*g.members.length>g.money||
          c.serving.length+c.waiting.length+(d.bound.get(b.id)??0)>=(c.def.capacity??1)||
          pathDistance(s,v.at,door)>12||!watchViews(s,b).length)continue;
      if(visitService(s,g,v,c))return;
    }
  }
  if(st.trails?.length)offerTrail(s,g,v,today(s).bound,pace(g));
  if (st.explorerMaps && !g.trail && offerMap(s,g,v,st.explorerMaps)) return;
  decide(s, g, v);
}

/* ------------------------------------------------------------------ walking */
/** Point to walk through on a tile: a little right of centre, so two parties can pass. */
function lane(s: Sim, g: GuestGroup, v: Visit, tile: number, next: number): [number, number] {
  const w = s.state.world.w, x = tile % w, y = (tile / w) | 0;
  if (v.off) return [x + 0.5, y + 0.5];
  const off = galleryAt(s,tile) ? .056+.06*hash2(g.id,17) : 0.03 + 0.29 * hash2(g.id, 17);
  let ox = 0, oy = 0;
  const dx = x - v.at % w, dy = y - ((v.at / w) | 0);
  if (Math.abs(dx) + Math.abs(dy) === 1) { ox -= dy * off; oy += dx * off; }
  if (next >= 0) {
    const nx = next % w - x, ny = ((next / w) | 0) - y;
    if (Math.abs(nx)+Math.abs(ny)===1 && (nx !== dx || ny !== dy)) { ox -= ny * off; oy += nx * off; }
  }
  return [x + 0.5 + clamp(ox, -0.36, 0.36), y + 0.5 + clamp(oy, -0.36, 0.36)];
}
// Families stay together for their whole visit. Read the roster once for
// walking speed, fatigue and which attractions appeal to children.
interface Family { pace: number; load: number; children: number }
const families = new WeakMap<GuestGroup['members'], Family>();
function family(g: GuestGroup): Family {
  const known = families.get(g.members);
  if (known) return known;
  let senior = false, children = 0;
  for (const m of g.members) {
    if (m.kind === 'senior') senior = true;
    if (m.kind === 'child') children++;
  }
  const f = { pace: senior ? .8 : children ? .92 : 1, load: senior ? 1.25 : children ? 1.12 : 1, children };
  families.set(g.members, f);
  return f;
}
const pace = (g: GuestGroup) => family(g).pace * (0.92 + 0.16 * hash2(g.id, 29));
function face(g: GuestGroup, x: number, y: number, rate = 0.4): void {
  const dx = x - g.x, dy = y - g.y;
  if (dx * dx + dy * dy < 1e-6) return;
  g.heading += angDiff(g.heading, Math.atan2(dy, dx)) * rate;
  if (g.heading > Math.PI) g.heading -= Math.PI * 2; else if (g.heading < -Math.PI) g.heading += Math.PI * 2;
}
/** Take this tick's steps. 'there' once nothing is left to walk, 'cut' when the path ahead has gone. */
function advance(s: Sim, g: GuestGroup, v: Visit, speed: number): 'going' | 'there' | 'cut' {
  let left = speed;
  for (let hops = 0; hops < 6; hops++) {
    let x: number, y: number, tile = -1;
    if (g.path.length) {
      tile = g.path[0];
      if (!v.off && tile !== v.at && !stepOpen(s, v.at, tile)) {
        const service=transfer(s,v.at,tile);
        if(!service || g.state==='flee') return 'cut';
        boardTransit(s,g,v,service,today(s).seats);
        return 'going';
      }
      const w = s.state.world.w, last = g.path.length === 1 && v.sx >= 0 && Math.floor(v.sx) === tile % w && Math.floor(v.sy) === ((tile / w) | 0);
      if (last) { x = v.sx; y = v.sy; } else [x, y] = lane(s, g, v, tile, g.path.length > 1 ? g.path[1] : -1);
    } else if (v.sx >= 0) { x = v.sx; y = v.sy; } else return 'there';
    const dx = x - g.x, dy = y - g.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > left) { face(g, x, y); g.x += dx / d * left; g.y += dy / d * left; return 'going'; }
    g.x = x; g.y = y; left -= d;
    if (tile >= 0) { g.path.shift(); onTile(s, g, v, tile); }
    else return 'there';
    if (!g.path.length && v.sx < 0) return 'there';
  }
  return 'going';
}
/** What a new tile brings: scenery, litter, a bin for the wrapper. */
function onTile(s: Sim, g: GuestGroup, v: Visit, tile: number): void {
  const w = s.state.world;
  if(v.aviary)v.at=tile;
  else if(v.passage||s.d.exhibitAt[tile])throughGlass(s,g,tile);
  if (w.path[tile]||walkable(s,tile)) v.at = tile;
  if(s.d.buildingAt[tile]&&(v.cooledUntil??0)<=s.state.tick&&today(s).weather==='hot'){
    const arch=s.d.byId.building(s.d.buildingAt[tile]);
    if(arch?.def==='mist_arch'&&arch.open){
      // No queue or ticket. Repeated trips under the same arch cannot
      // compound the benefit while the group is still cool.
      v.cooledUntil=s.state.tick+105;
      feel(g,3);arch.used+=g.members.length*v.parties;
      note(s,g,v,'visit',arch.id,arch.def);
    }
  }
  const pretty = s.d.scenery[tile], mess = w.litter[tile];
  if (pretty > 3) {
    feel(g, Math.min(0.3, pretty * 0.02)); v.plain = 0;
    if (pretty > 6 && chance(s.state, 0.02)) { remark(s, g, v, 'scenery'); v.pause = s.state.tick + randInt(s.state, 6, 14); }
  } else if (pretty < 0.6 && !mess && ++v.plain > 34) { v.plain = 0; feel(g, -1.5, 'scenery'); if (chance(s.state, 0.3)) remark(s, g, v, 'bare', {}, 2); }
  if (mess > 45) { feel(g, -0.5 * mess / 255, 'litter'); if (mess > 90 && chance(s.state, 0.05)) remark(s, g, v, 'litter', {}, 5); }
  if (v.snack && s.state.tick >= v.snack) tidy(s, g, v, tile);
}
/** Done eating. Into a bin if one is near and has room, otherwise some people hold on to it and some do not. */
function tidy(s: Sim, g: GuestGroup, v: Visit, tile: number): void {
  const w=s.state.world,b=canFor(s,tile);
  if(b&&b!=='full'){
    b.litterLoad = Math.min(100, b.litterLoad + 1.1 * g.members.length * Math.min(2, v.parties));
    b.used += g.members.length * v.parties;
    done();
    return;
  }
  if (b==='full' && chance(s.state, 0.3)) remark(s, g, v, 'fullbin', {}, 3);
  // On a glass passage or a detour, keep the wrapper until a bin or pavement comes within reach.
  if (!w.path[tile]) return;
  if (s.state.tick < v.snack + 90 && (!chance(s.state, 0.07) || binAhead(s,tile,g.path))) return;
  w.litter[tile] = Math.min(255, w.litter[tile] + 12 + 9 * g.members.length * Math.min(2, v.parties));
  done();
  function done() { v.snack = 0; if (g.carry === 'food') g.carry = 'none'; }
}

/** Set out along the path. False when there is no way there. */
function walkTo(s: Sim, g: GuestGroup, v: Visit, tile: number, state: 'walk' | 'wander' | 'leave' | 'flee'): boolean {
  const way = route(s, v.at, tile);
  if (!way) return false;
  // Step back out of whatever they are standing in before following the path.
  if (Math.floor(g.x) !== tx(s.state.world, v.at) || Math.floor(g.y) !== ty(s.state.world, v.at)) way.unshift(v.at);
  g.path = way; g.state = state; g.until = 0;
  v.off = false; v.sx = v.sy = -1;
  return true;
}
/** The path underfoot is gone. Cross the grass to the nearest piece that leads somewhere. */
function crossGrass(s: Sim, g: GuestGroup, v: Visit): void {
  const w = s.state.world, d = today(s), gate = entranceTile(s), home = g.state === 'leave';
  aim(s, g, 'none', 0, v.at); v.sx = v.sy = -1; v.via = 0; v.line = 0; g.path = [];
  g.state = home ? 'leave' : 'wander'; g.until = d.tick + randInt(s.state, 20, 45);
  // Long looks across open ground are dear, so only a couple of parties work it out each tick. The rest stand and wait.
  if (d.detours >= 2) { g.until = d.tick + 1; return; }
  d.detours++;
  const here = idx(w, clamp(Math.floor(g.x), 0, w.w - 1), clamp(Math.floor(g.y), 0, w.h - 1));
  const near = nearestPath(s, g.x, g.y, 12), to = near >= 0 && pathDistance(s, near, gate) < Infinity ? near : walkable(s, gate) ? gate : -1;
  // Fenced in by a new yard? A keeper opens the gate for them, or holds the ladder.
  const inYard = s.d.exhibitAt[here] !== 0, way = to < 0 ? null : groundRoute(s, here, to, inYard) ?? groundRoute(s, here, to, inYard, true);
  if (!way) return;
  v.off = true; g.path = way.length ? way : [to];
  if (to === gate && way.length > 3) remark(s, g, v, 'stranded', {}, 6);
}

/* ------------------------------------------------------------------ making up their mind */
const kids = (g: GuestGroup) => family(g).children;

const packed = (s: Sim) => s.state.guests.length > mostParties(s.state) * 0.85;

export function decide(s: Sim, g: GuestGroup, v: Visit): void {
  const st = s.state, now = st.tick;
  v.via = 0; v.line = 0; v.feeding = undefined;
  if (v.headingOut) {
    v.headingOut=undefined;
    // The break is over, even if the facility closed in the meantime.
    v.meal=false;
    goHome(s,g,v);
    return;
  }
  if (!walkable(s, v.at) || pathDistance(s, v.at, entranceTile(s)) === Infinity) { crossGrass(s, g, v); return; }
  aim(s, g, 'none', 0, v.at);
  if (g.mood < 15) { farewell(s, g, v, 'bye_bad'); return; }
  if (now - g.arrived > closingTime(s)) { farewell(s, g, v, 'bye_done'); return; }

  const home = pathDistance(s, v.at, entranceTile(s)) / WALK + (packed(s) ? 80 : 0), late = () => now + home > v.plan;
  // A meal from a counter is carried to a table. A very urgent need comes first.
  if (v.meal) {
    if (g.bladder >= 15 && g.thirst >= 12 && now < v.snack && tableForLunch(s, g, v)) return;
    v.meal = false;
    feel(g, -2.75, 'table');
    remark(s, g, v, 'standing', {}, 3, true);
  }
  // Bodies first, the most pressing need before the others. On the way home most things can wait.
  const wants = NEEDS.filter(n => g[n] < ACT_ON[n] * (late() ? 0.7 : 1)).sort((a, b) => g[a] / ACT_ON[a] - g[b] / ACT_ON[b]);
  let desperate = false, unmet = false;
  for (const n of wants) {
    const found = findService(s, g, v, n);
    if (found && visitService(s, g, v, found)) return;
    if (!found) {
      // Annoying at once, and worse every time it comes up again. It takes something off the day as well.
      feel(g, -(n === 'bladder' ? 14 : 10) * (1.5 - g[n] / ACT_ON[n]), n);
      unserved(s, g, v, n);
      unmet = true; v.plan -= CUT_SHORT;
      if (g[n] < 9) desperate = true;
    }
  }
  if (g.energy < 14) { farewell(s, g, v, 'bye_tired'); return; }
  if (desperate && chance(st, 0.5)) { endTrail(s,g,'needs'); farewell(s, g, v, 'bye_bad'); return; }
  if (g.money < 0.15 * g.members.length && Math.min(g.hunger, g.thirst) < 32) { farewell(s, g, v, 'bye_broke'); return; }

  const over = late();
  if (!over && weatherStop(s, g, v)) return;
  if (over && unmet) { endTrail(s,g,'needs'); feel(g, -15, v.missed?.need??'energy'); farewell(s, g, v, 'bye_bad'); return; }       // that is what they will tell the neighbors
  // One last treat on the way out, not a crawl round every counter in the place.
  if ((over ? now < v.plan : g.visited.length > 1) && chance(st, over ? 0.6 : 0.3) && treat(s, g, v)) return;
  // Nobody walks far for a seat this late, but one right here is welcome before the way home. It is what the benches beside an exhibit are for, and it takes no time from anything they still
  // meant to see. In a packed park they make room for the next party, as fewer would get in if everybody stayed longer.
  const seat = over && g.energy < SIT && !packed(s) ? seatBeside(s, v) : undefined;
  if (seat && visitService(s, g, v, seat)) return;
  if (over) { if (!lastBite(s, g, v)) farewell(s, g, v, g.mood > 60 ? 'bye_good' : g.mood < 34 ? 'bye_bad' : 'bye_done'); return; }
  const d=today(s),guide=d.guide??=listings(s);
  if(guide.length){
    const event=guidePick(s,g,v,guide,d.bound,WALK*pace(g),closingTime(s));
    if(event&&visitService(s,g,v,event.c)){
      v.appointment=event.next;
      v.plan=event.plan;
      return;
    }
  }
  if (attendTalk(s, g, v)) return;
  if (g.trail?.state==='active'&&followTrail(s,g,d.bound,(e,tile)=>takeSpot(s,g,v,e,tile)))return;
  if (seeSights(s, g, v) || pickExhibit(s, g, v)) return;

  // Nothing new left to see.
  const stock = s.state.animals.length;
  if (stock && !g.seen.length && !st.exhibits.some(e => draws(s).has(e.id) && spots(s, e.id).some(p => pathDistance(s, v.at, p.tile) < Infinity))) {
    // They paid, and no walk leads to an animal.
    const e = st.exhibits.find(q => draws(s).has(q.id));
    feel(g, -30, 'view'); remark(s, g, v, e ? 'cutoff' : 'noanimals', { exhibit: e?.id }, 9);
    if (e) note(s, g, v, 'nosee', e.id, draws(s).get(e.id)!.species[0], 'path');
    farewell(s, g, v, 'bye_bad');
    return;
  }
  if (!stock) { feel(g, -7, 'variety'); remark(s, g, v, 'noanimals', {}, 9); }
  if (now - g.arrived > 90 || !stock && now - g.arrived > 60) {
    if (stock && (chance(st, 0.5) && treat(s, g, v) || lastBite(s, g, v))) return;
    if (stock && g.seen.length < 4 && now - g.arrived < 330) { feel(g, -5, 'variety'); remark(s, g, v, 'small', {}, 5); }
    farewell(s, g, v, g.mood > 60 ? 'bye_good' : g.mood < 30 ? 'bye_bad' : 'bye_done');
    return;
  }
  stroll(s, g, v);
}

/** Seen it all. A sandwich or a soda for the road, if they could manage one, and then home. */
function lastBite(s: Sim, g: GuestGroup, v: Visit): boolean {
  if (v.fed) return false;
  v.fed = true;
  const want = g.hunger < 74 ? 'hunger' : g.thirst < 74 ? 'thirst' : null, found = want && findService(s, g, v, want);
  // The walk home lowers the threshold for an urgent detour. Record
  // a real failed search at the usual need threshold even then. A
  // casual preference for a snack is not a complaint or a mood cost.
  if(want&&!found&&g[want]<ACT_ON[want]&&v.missed?.tick!==s.state.tick)
    unserved(s,g,v,want,true);
  return !!found && visitService(s, g, v, found);
}
/** Say why a need goes unmet: nothing of the kind within reach, too dear, or too long a line. */
function unserved(s: Sim, g: GuestGroup, v: Visit, need: Need, ending=false): void {
  v.missed = { need, tick: s.state.tick };
  const steps = field(s, v.at);
  let near: Service | null = null, bd = FAR_ENOUGH;
  for (const c of services(s).list) {
    if (c.door < 0 || !c.b.open || !serves(c.def,need)) continue;
    const far = steps[c.door];
    if (far < bd) { bd = far; near = c; }
  }
  const heavy = need === 'bladder' ? 9 : 7;
  // They stay away for a while after a long line, and for good from a counter where they chose not to buy.
  const until = near ? v.shun.find(e => e[0] === near.b.id && e[1] > s.state.tick)?.[1] ?? 0 : 0, spurned = until >= FOR_GOOD;
  const full = !!near && (until > 0 && !spurned || near.serving.length + near.waiting.length + (today(s).bound.get(near.b.id) ?? 0) >= (near.def.capacity ?? 1) + lineLimit(near));
  // A steep price keeps them from setting out at all, so it counts even if they never stood at the counter. One reason, for what they say and for their day so far.
  const why = !near ? 'none' : near.b.price > g.money || near.b.price > (near.def.price ?? 0) * 1.15 && !full ? 'price' : full ? 'line' : spurned ? '' : 'far';
  note(s, g, v, 'need', near?.b.id, need, why);
  const mode=ending?'report':false;
  if (near && why === 'price') remark(s, g, v, 'pricey', { building: near.b.def, price: near.b.price }, heavy,mode);
  else if (near && why === 'line' && near.def.role !== 'rest') remark(s, g, v, 'line', { building: near.b.def }, heavy,mode);
  else remark(s, g, v, UNMET[need], {}, heavy,mode);
}
/** A family can stop at a nearby cart on the way to another exhibit.
 * Keep the detour short and only make it while the weather calls for it. */
function weatherStop(s: Sim, g: GuestGroup, v: Visit) {
  const d = today(s);
  const match = d.weather === 'rain' && !v.umbrella ? 'umbrella_cart'
    : d.weather === 'hot' && !v.sunhat ? 'safari_hats' : undefined;
  if (!match || hash2(g.id, 86) > (d.weather === 'rain' ? 0.81 : 0.59)) return false;
  let nearest: Service | undefined, distance = 9;
  for (const c of services(s).outfitters) {
    if (match !== c.b.def || c.door < 0 || !c.b.open || g.money < c.b.price || shuns(s, v, c.b.id)) continue;
    if (c.waiting.length + c.serving.length + (d.bound.get(c.b.id) ?? 0) >= (c.def.capacity ?? 1) + 1) continue;
    const walk = pathDistance(s, v.at, c.door);
    if (walk < distance) { nearest = c; distance = walk; }
  }
  return !!nearest && visitService(s, g, v, nearest);
}

/** Consider the walk by path, not straight-line distance through an exhibit.
 * Inbound parties already reserve a place, and nobody queues with a hot meal. */
function tableForLunch(s: Sim, g: GuestGroup, v: Visit): boolean {
  const d = today(s), steps = field(s, v.at);
  const limit = Math.min(TABLE_REACH+1, Math.ceil((v.snack - s.state.tick) * WALK * pace(g)));
  let best: Service | undefined, distance = limit;
  for (const c of services(s).list) {
    if (c.def.dining !== 'table' || c.door < 0 || !c.b.open || shuns(s, v, c.b.id)) continue;
    const shade = (c.b.def === 'picnic_pavilion' || c.b.def==='forest_table') && (d.weather === 'rain' || d.weather === 'hot' || d.weather === 'snow');
    const effort = steps[c.door] - (shade ? 4 : 0);
    if (steps[c.door] >= limit || effort >= distance || c.serving.length + (d.bound.get(c.b.id) ?? 0) >= (c.def.capacity ?? 1)) continue;
    distance = effort;
    best = c;
  }
  return !!best && visitService(s, g, v, best);
}

/** Stop only at a free seat we can actually reach before heading home.
 * A quiet garden is worth one extra step for its greater relief. Leave
 * full places alone so there is no new late queue for either kind. */
function seatBeside(s: Sim, v: Visit): Service | undefined {
  const d=today(s),steps=field(s,v.at);
  let near:Service|undefined,far=BESIDE+1;
  for(const c of services(s).list){
    const garden=gardenSeat(c.b.def);
    if((!garden&&c.b.def!=='bench')||c.door<0||!c.b.open||c.b.price>0)continue;
    const walk=steps[c.door]-(garden?1:0);
    if(walk>far||walk===far&&(!garden||!near||gardenSeat(near.b.def)))continue;
    if(c.serving.length+c.waiting.length+(d.bound.get(c.b.id)??0)>=(c.def.capacity??1)||shuns(s,v,c.b.id))continue;
    near=c;far=walk;
  }
  return near;
}
/** Best place to deal with a need, or null when there is none worth walking to. */
function findService(s: Sim, g: GuestGroup, v: Visit, need: Need): Service | null {
  const d = today(s), steps = field(s, v.at), urgency = 1 - g[need] / 100;
  let best: Service | null = null, top = 0;
  for (const c of services(s).list) {
    const gives = c.def.relief?.[need] ?? 0;
    if (!serves(c.def,need) || c.door < 0 || !c.b.open || shuns(s, v, c.b.id)) continue;
    // Others with the same idea count as if they were already there, apart from those who will be done by then.
    const cap = c.def.capacity ?? 1, ahead = c.serving.length + c.waiting.length + (d.bound.get(c.b.id) ?? 0);
    if (ahead >= cap + lineLimit(c)) continue;
    const far = steps[c.door];
    if (far > FAR_ENOUGH) continue;
    const base = c.def.price ?? 0, price = c.b.price;
    if (price > 0 && price > g.money) continue;
    let score = Math.min(gives, 100 - g[need]) * (0.6 + urgency) + 45 - far * 1.5 - Math.max(0, ahead - cap + 1) * 7 - (base > 0 ? Math.max(0, price / base - 1) * 24 : 0);
    if (d.weather === 'rain' || d.weather === 'snow') {
      if (c.def.dining === 'restaurant' || (c.b.def === 'picnic_pavilion' || c.b.def==='forest_table')) score += 14;
    }
    if (d.weather === 'hot' && (c.b.def === 'coconut_cafe' || c.b.def === 'smoothie' || c.b.def === 'lemonade')) score += 9;
    if (c.b.def === 'fish_chips' && g.seen.some(id => SPECIES[id].group === 'marine')) score += 15;
    if (c.b.def === 'ice_cream_cart') score += d.summer ? 18 : d.winter ? -40 : 0;
    if (c.b.def === 'coffee') score += d.winter ? 22 : d.summer ? -10 : 4;
    if (c.b.def === 'lemonade') score += d.summer ? 18 : d.winter ? -14 : 0;
    if ((c.b.def === 'family_room' || c.b.def==='trail_lodge'||c.b.def==='spring_washrooms') && kids(g)) score += 14;
    if ((c.b.def==='refill_station'||c.b.def==='spring_washrooms'&&need==='thirst') && !v.bottle) score+=d.weather==='hot'?20:9;
    if (gardenSeat(c.b.def) && g.mood<60) score+=20;
    if (c.b.def === 'panda_buns' && (g.seen.includes('giant_panda') || g.seen.includes('red_panda'))) score += 17;
    if (c.b.def === 'firefly_glade' && kids(g)) score += 13;
    if (c.b.def==='orchard_cart' && d.weather==='hot') score+=11;
    score += rand(s.state) * 8;
    if (score > top) { top = score; best = c; }
  }
  return best;
}
function trackBonus(g: GuestGroup): number {
  return Math.min(4, g.seen.filter(id => SPECIES[id].group === 'land').length) * 4;
}
/** Things nobody needs and everybody wants: rides, shops, lessons. */
function treat(s: Sim, g: GuestGroup, v: Visit): boolean {
  const n = kids(g), d = today(s), steps = field(s, v.at);
  let best: Service | null = null, top = 14;
  for (const c of services(s).list) {
    const { def, b } = c;
    if (c.door < 0 || !b.open || shuns(s, v, b.id)) continue;
    const cap = def.capacity ?? 1, ahead = c.serving.length + c.waiting.length + (d.bound.get(b.id) ?? 0);
    if (ahead >= cap + lineLimit(c)) continue;
    let want = 0;
    if (b.def === 'encounter' || b.def === 'umbrella_cart' || b.def === 'safari_hats') continue; // handled separately
    if (b.def === 'swan_lake') want = d.winter ? 12 : (g.members.length === 2 ? 81 : 48);
    else if (b.def === 'bee_flight') want = n ? 76 : 23;
    else if (b.def === 'nursery') want = s.state.animals.some(a => a.born >= 0 && !isAdult(s, a)) ? 75 : n ? 47 : 31;
    else if (b.def==='coral_nursery') want=g.seen.some(id=>SPECIES[id].group==='marine')?74:34;
    else if (b.def==='fossil_gallery') want=g.seen.some(id=>SPECIES[id].group==='prehistoric')?79:38;
    else if (isWatch(b.def)) want = g.loves.some(id=>watchSubject(b.def,id)) ? 93 : (n ? 68 : 54);
    else if (b.def === 'manta_gliders') want = (n ? 72 : 43) + (g.seen.some(id=>SPECIES[id].group==='marine') ? 18 : 0);
    else if (b.def === 'balloon_safari') want = n ? 73 : 49;
    else if (b.def==='tide_lab') want=(n?49:33)+9*shoreMatches(g);
    else if (b.def==='cloud_glasshouse') want=(d.weather==='rain'||d.weather==='snow'?73:51);
    else if (b.def === 'track_lab') want = (n ? 55 : 30) + trackBonus(g);
    else if (b.def === 'pan_mine') want = n ? 59 : 22;
    else if (b.def === 'touch_pool') want = (n ? 57 : 38) + (g.seen.some(id => SPECIES[id].group === 'marine') ? 19 : 0);
    else if (b.def === 'sponsor') want = beneficiary(s, g) ? g.mood * 0.75 : 0;
    else if (b.def === 'splash_pad') want = d.winter ? 0 : (n ? 52 : 18) + (d.summer ? 24 : 0);
    else if (b.def === 'playground' || b.def === 'face_paint') want = n ? 54 : 0;
    else if (b.def === 'wildlife_express') want = n ? 72 : 42;
    else if (b.def === 'petting_farm') want = n ? 65 : 34;
    else if (b.def === 'cotton_candy') want = n ? 30 : 0;
    else if (b.def === 'fossil_store') want = g.seen.some(id => SPECIES[id].group === 'prehistoric') ? 66 : 16;
    else if (b.def === 'ferris_wheel') want = n ? 68 : 50;
    else if (b.def === 'fossil_pit') want = n ? 63 : 24;
    else if (b.def === 'wildlife_studio') {
      if (v.portrait || !g.seen.length) continue;
      want = (g.loves.some(id=>g.seen.includes(id)) ? 86 : 56) * g.mood / 70;
    }
    else if (b.def === 'ranger_club') {
      if (v.ranger) continue;
      want = (n ? 53 : 24) + (g.seen.length >= 3 ? 30 : 0);
    }
    else if (b.def === 'photo_booth') want = (g.members.length > 1 ? 45 : 20) * g.mood / 70;
    else if (def.role === 'ride') want = n ? 60 : 24;
    else if (def.role === 'house') want = 50;
    else if (def.role === 'show') want = inTime(s, c, steps) && roomInStands(s,b.id,g.members.length) ? 90 : 0;
    else if (b.def === 'balloon_cart') want = n && g.carry !== 'balloon' ? 46 : 0;
    else if (def.role === 'shop') want = (g.visited.length > 1 ? 48 : 18) * g.mood / 70;
    else if (b.def === 'info_booth') want = g.visited.length < 3 ? 38 : 8;
    else if (b.def === 'amphitheater') want = s.state.staff.some(p => p.role === 'educator') ? 52 : 6;
    else if (def.role === 'teach') want = 40;
    else if (b.def === 'ice_cream_cart') want = d.summer ? 44 : d.winter ? 0 : 24;
    if (d.weather === 'rain' || d.weather === 'snow') {
      if (def.role === 'house') want += 16;
      if (def.role === 'ride' && b.def !== 'bat_cave') want *= 0.55;
    }
    if (want <= 0 || b.price > g.money) continue;
    // A party collecting stamps will walk a little farther for a new experience.
    const mark = attractionStamp(def);
    if (mark && v.stamps?.length && !v.stamps.some(e => e.mark === mark)) want += 5;
    const score = want - steps[c.door] * 1.1 - Math.max(0, ahead - cap + 1) * 6 + rand(s.state) * 12;
    if (score > top) { top = score; best = c; }
  }
  return !!best && visitService(s, g, v, best);
}
/** A scheduled talk is only worth the detour while seats remain and
 * the guide is there. Account for other families still on their way. */
function attendTalk(s: Sim, g: GuestGroup, v: Visit, passing = false) {
  const c = talkFor(s, g, v, passing);
  if (!c || !visitService(s, g, v, c)) return false;
  v.via = 0;
  return true;
}
function talkFor(s: Sim, g: GuestGroup, v: Visit, passing: boolean): Service | undefined {
  let nearest: Service | undefined, best = passing ? 10 : Infinity;
  for (const b of stations(s)) {
    if (!b.feeding?.guide || shuns(s, v, b.id)) continue;
    if (passing && Math.abs(g.x - b.x) + Math.abs(g.y - b.y) > 13) continue;
    if (passing) {
      // A guide calling across the fence is easiest to hear when the
      // guest is already watching that particular group of animals.
      const here=g.goal.type==='exhibit'&&g.goal.id===b.feeding.exhibit;
      const keen=here&&g.state==='view'?.89:here?.64:.42;
      if(hash2(g.id,b.id,71)>=keen)continue;
    }
    const c = services(s).byId.get(b.id);
    if (!c || c.door < 0 || c.serving.length + (today(s).bound.get(b.id) ?? 0) >= deckLimit(b,c.def.capacity??1)) continue;
    const steps = pathDistance(s, v.at, c.door);
    if (steps >= best) continue;
    const arrival = s.state.tick + steps / (WALK * pace(g));
    if (inviting(s, b, arrival)) { nearest = c; best = steps; }
  }
  return nearest;
}
/** Some families in reach of a guide like a live talk, whether they pass by or are at the fence already. They look round for one now and then. */
const listens = (s: Sim, g: GuestGroup) => (s.state.tick + g.id) % (g.state==='view'?8:12) === 0;

/** Support a favorite they met, or the last animal they visited. */
function beneficiary(s: Sim, g: GuestGroup) {
  let last: Animal | undefined;
  for (let i = g.visited.length - 1; i >= 0; i--) {
    const ex = g.visited[i];
    if (!s.d.byId.exhibit(ex)) continue;
    for (const a of s.d.animalsIn(ex)) {
      if (!g.seen.includes(a.species) || a.escaped) continue;
      if (g.loves.includes(a.species)) return a;
      last ??= a;
    }
  }
  return last;
}

/** Will they be at the stadium before the doors close? */
const inTime = (s: Sim, c: Service, steps: Uint16Array): boolean => boarding(s, c.b) && s.state.tick + steps[c.door] / WALK < lastCall(c.b);
/** A show that is about to start, or a house nobody in the party has been through yet. They count for as much as an exhibit does. */
function seeSights(s: Sim, g: GuestGroup, v: Visit): boolean {
  const all = services(s).list.filter(c => (c.def.role === 'show' || c.def.role === 'house') && c.b.open && c.door >= 0 && !shuns(s, v, c.b.id) && c.b.price * g.members.length <= g.money);
  if (!all.length) return false;
  const steps = field(s, v.at), d = today(s), roomy = (c: Service) => c.serving.length + c.waiting.length + (d.bound.get(c.b.id) ?? 0) < (c.def.capacity ?? 1);
  const show = all.find(c => c.def.role === 'show' && steps[c.door] < FAR_ENOUGH && inTime(s, c, steps) && roomy(c) && roomInStands(s,c.b.id,g.members.length));
  if (show && chance(s.state, 0.75) && visitService(s, g, v, show)) return true;
  const houses = all.filter(c => c.def.role === 'house' && steps[c.door] < FAR_ENOUGH && roomy(c));
  if (!houses.length) return false;
  const fresh = s.state.exhibits.filter(e => draws(s).has(e.id) && !g.visited.includes(e.id)).length;
  if (!chance(s.state, 0.75 * houses.length / (houses.length + fresh))) return false;
  const near = houses.reduce((a, b) => (steps[b.door] + 8 * hash2(g.id, b.b.id) < steps[a.door] + 8 * hash2(g.id, a.b.id) ? b : a));
  return visitService(s, g, v, near);
}
function visitService(s: Sim, g: GuestGroup, v: Visit, c: Service): boolean {
  if (!walkTo(s, g, v, c.door, 'walk')) return false;
  aim(s, g, 'building', c.b.id, c.door);
  return true;
}

/** A printed tip at the gate, after the party has chosen whether to
 * follow a named trail. Reserve an ordinary viewing space. The animal
 * still has to be in sight and the party has to get there on the paths. */
function offerMap(s:Sim, g:GuestGroup, v:Visit, offer:'some'|'many') {
  if (hash2(g.id,369) >= (offer==='some' ? .28 : .68)) return false;
  const d=today(s), have=draws(s), steps=field(s,v.at);
  const speed=WALK*pace(g), load=family(g).load;
  // Don't send a tired party out to an exhibit it can't enjoy. Leave
  // enough of the visit to sit down and find refreshments on the way back.
  const maxWalk=Math.min(810, (g.energy-7)/(.105*load), (g.hunger-9)/.06,
    (g.thirst-8)/(.073*(d.summer?1.35:1)), (g.bladder-10)/.05);
  let best:Exhibit|undefined, score=-Infinity;
  for (const e of s.state.exhibits) {
    const pace=e.viewPlan?.pace, draw=have.get(e.id);
    if (!draw || pace==='quiet' || pace==='pause') continue;
    const list=spots(s,e.id), bound=d.bound.get(e.id)??0;
    if (bound>=Math.min(6,list.length*2)) continue;
    let cost=FAR;
    for (const p of list) {
      if (steps[p.tile]<cost && (d.spot.get(p.tile)??0)<2 && worth(s,p)>.03) cost=steps[p.tile];
    }
    if (cost>maxWalk*speed) continue;
    const favorite=draw.species.some(id=>g.loves.includes(id));
    // One incoming party already counts, even before it has arrived.
    // Otherwise every new group in a big park gets the same tip.
    const recent=(e.watchingLast?.saw??0)+2*(e.watching?.saw??0)+
      2*(e.watching?.packed??0)+bound*24;
    const value=hash2(g.id,e.id,27)*1.45+(favorite?.95:0)+(pace==='featured'?.65:0)
      +draw.appeal/270-Math.log1p(recent/9);
    if (value>score) {score=value;best=e;}
  }
  if (!best || !takeSpot(s,g,v,best,undefined,maxWalk*speed)) return false;
  v.mapStop=best.id;
  const there=pathDistance(s,v.at,g.goal.tile)/speed;
  v.plan=Math.max(v.plan,s.state.tick+Math.min(1900,Math.ceil(there*2+STOP+205)));
  return true;
}

/** Choose an exhibit by draw, novelty, favourites, distance and how many others had the same idea. Few people walk
 *  past something new to see something better, so anything worth a stop on the way there usually comes first. */
function pickExhibit(s: Sim, g: GuestGroup, v: Visit): boolean {
  const d = today(s), have = draws(s), childish = kids(g) > 0, helped = nearBooth(s, g.x, g.y), blur = helped ? 9 : 24, steps = field(s, v.at);
  const open: { e: Exhibit; tile: number; far: number; fresh: boolean; roomy: boolean }[] = [];
  let best = -1, top = 7, unreachable: Exhibit | null = null;
  for (const e of s.state.exhibits) {
    const pace=e.viewPlan?.pace;
    if(pace==='pause'||pace==='quiet'&&d.bound.get(e.id))continue;
    const r = have.get(e.id), seen = g.visited.includes(e.id), list = spots(s, e.id);
    let tile = -1, far = FAR;
    for (const p of list) if (steps[p.tile] < far) { far = steps[p.tile]; tile = p.tile; }
    if (tile < 0) { if (r && !seen) unreachable = e; continue; }
    let u = r ? r.appeal : 9;
    if (r) {
      if (r.species.some(x => g.loves.includes(x))) {
        // A family with a full day left will cross a large park to see its favorite.
        const time = v.plan - s.state.tick - STOP;
        const trip = far + pathDistance(s, tile, entranceTile(s));
        const detour = time * WALK >= trip && !seen ? Math.max(0, far - 26) * 0.7 : 0;
        u = u * (childish ? 1.5 : 1.3) + PILGRIM + detour;
      }
      if (r.species.every(x => g.seen.includes(x))) u *= 0.6;
      else if (!seen && have.size > 4 && g.visited.length) {
        // Some visitors explore the quiet side of a path after their
        // first stop. On a long avenue this gives a small exhibit a
        // chance even when a headliner faces it across the path.
        const browse = hash2(g.id, 97);
        const nearby = clamp((22-far)/14,0,1);
        const quiet = 1/(1+(d.bound.get(e.id)??0)*.46);
        u += nearby*quiet*browse*Math.max(0,86-r.appeal);
      }
    }
    if (seen) u *= g.visited[g.visited.length - 1] === e.id ? 0 : 0.14;
    const room = list.length * 2, over = Math.max(0, (d.bound.get(e.id) ?? 0) - room * 0.4) / Math.max(2, room * 0.4);
    // A featured stop appeals to new parties. As the rail fills the
    // map recommendation fades, so it cannot bypass crowd pressure.
    if(pace==='featured'&&r&&!seen)u+=(37+.31*r.appeal)*Math.max(0,1-over);
    u /= 1 + over;
    open.push({ e, tile, far, fresh: !!r && !seen && u > 18, roomy: over < 1 });
    u += rand(s.state) * blur - far * 0.8;
    if (u > top) { top = u; best = open.length - 1; }
  }
  if (unreachable && chance(s.state, 0.12)) {
    // A path runs alongside but shows nothing, or no path comes near: different complaints, different cures.
    const e = unreachable, w = s.state.world;
    const close = e.tiles.some(t => nearestPath(s, tx(w, t) + 0.5, ty(w, t) + 0.5, 2.5) >= 0);
    feel(g, -1.5, 'view');
    remark(s, g, v, close ? 'blocked' : 'cutoff', { exhibit: e.id, species: have.get(e.id)?.species[0] }, 4);
  }
  if (best < 0) return false;
  const goal = open[best], onward = field(s, goal.tile), passed = open.filter(o => o !== goal && o.fresh && o.roomy && o.far < goal.far && o.far + onward[o.tile] <= goal.far + DETOUR);
  // Something on the way tempts most parties once, if the day has room for it. Not every time, or it is spent just inside the gate and nobody sees the lions.
  const spare = v.plan - s.state.tick - (goal.far + pathDistance(s, goal.tile, entranceTile(s))) / WALK, halt = 1 - (1 - clamp(0.3 * spare / STOP, 0.1, 0.75)) ** (1 / Math.max(1, passed.length));
  let stop = goal;
  for (const o of passed) if (o.far < stop.far && chance(s.state, halt)) stop = o;
  return takeSpot(s, g, v, stop.e) || (stop !== goal && takeSpot(s, g, v, goal.e));
}
/** Pick a place at the rail: good view, few people, not too far along, and close to where the animals are just now. */
function takeSpot(s: Sim, g: GuestGroup, v: Visit, e: Exhibit, rail?:number, maxCost=FAR): boolean {
  const d = today(s), steps = field(s, v.at), herd = s.d.animalsIn(e.id);
  // An ordinary public path brings a party only as far as a vestibule.
  // Capacity and actual residents are checked again at that door.
  if(e.aviary&&(rail===undefined||e.aviary.raised&&g.trail?.state==='active')&&admitBirds(s,e,g)){
    const [a,b]=birdDoors(s,e);
    const tile=steps[a]<=steps[b]?a:b;
    if(steps[tile]!==FAR&&steps[tile]<=maxCost&&(d.spot.get(tile)??0)<3&&walkTo(s,g,v,tile,'walk')){
      aim(s,g,'exhibit',e.id,tile);
      v.sx=tx(s.state.world,tile)+.5;v.sy=ty(s.state.world,tile)+.5;
      v.slot=0;v.via=0;
      return true;
    }
  }
  let best: ViewSpot | null = null, top = -Infinity;
  const side=e.viewPlan?.side,where=side===undefined?undefined:viewingSide(s.state.world,e);
  for (const p of spots(s, e.id)) {
    const q = worth(s, p), n = d.spot.get(p.tile) ?? 0, far = steps[p.tile];
    if (q <= 0.03 || far === FAR || far>maxCost || n >= (s.d.exhibitAt[p.tile]===e.id ? 2 : PER_SPOT + 2)) continue;
    let gap = herd.length ? Infinity : 0;
    for (const a of herd) gap = Math.min(gap, dist(a.x, a.y, p.x, p.y));
    const chosen=s.d.exhibitAt[p.tile]===e.id?e.viewPlan?.inside:where&&where(p.tile)===side;
    const invite=chosen?Math.min(43,q*105)*Math.max(0,1-n*.25):0;
    const marked=rail===p.tile?Math.max(0,24-n*8):0;
    const u = invite + marked + q * 46 - n * 11 - far * 0.8 - Math.min(40, Math.max(0, gap - 4) * 8) + rand(s.state) * 9;
    if (u > top) { top = u; best = p; }
  }
  if (!best || !walkTo(s, g, v, best.tile, 'walk')) return false;
  holdSpot(s, g, v, e, best);
  return true;
}
/** Take a place at the rail, beside whoever is there already. */
function holdSpot(s: Sim, g: GuestGroup, v: Visit, e: Exhibit, best: ViewSpot): void {
  const d = today(s);
  aim(s, g, 'exhibit', e.id, best.tile);
  v.via = lookoutOpen(s, best) ? best.via : 0;
  v.slot = 0;
  // aim has already counted us. Only look for a free slot if we have company.
  if ((d.spot.get(best.tile) ?? 0) > 1) {
    const taken = new Set<number>();
    for (const o of s.state.guests) if (o !== g && o.goal.type === 'exhibit' && o.goal.tile === best.tile && o.visit) taken.add(o.visit.slot);
    while (taken.has(v.slot)) v.slot++;
  }
  [v.sx, v.sy] = standAt(s, best, v);
}
const ALONG = 30, TRIES = 2;           // steps along the rail a party will go to find the animals, about halfway round a big enclosure, and how often in one stop
/** Nobody shows from here. People do not turn round and go home at that: they walk along the fence to the nearest place from which somebody
 *  can be made out. It is still the same stop, so it is counted once, by how it ends. */
function alongRail(s: Sim, g: GuestGroup, v: Visit): boolean {
  const e = s.d.byId.exhibit(g.goal.id), tries = v.along ?? 0;
  if (!e || tries >= TRIES || e.viewPlan?.pace === 'pause' || s.state.tick - g.arrived > closingTime(s) || !s.d.animalsIn(e.id).length) return false;
  const d = today(s), steps = field(s, v.at, true), near = spots(s, e.id).filter(p => steps[p.tile] > 0 && steps[p.tile] <= ALONG).sort((p, q) => steps[p.tile] - steps[q.tile] || p.tile - q.tile);
  for (const p of near) {
    if (worth(s, p) <= 0.03 || (d.spot.get(p.tile) ?? 0) >= (s.d.exhibitAt[p.tile] === e.id ? 2 : PER_SPOT)) continue;
    const up = lookoutOpen(s, p), x = up ? p.x : tx(s.state.world, p.tile) + 0.5, y = up ? p.y : ty(s.state.world, p.tile) + 0.5;
    // A little clearer than it need be, for they will not stand on the very spot and the animal will not wait for them.
    if (!sightings(s, x, y).some(q => q.animal.exhibit === e.id && q.clarity >= NOTICE * 1.3)) continue;
    if (!walkTo(s, g, v, p.tile, 'walk')) continue;
    holdSpot(s, g, v, e, p); v.along = tries + 1;
    return true;
  }
  return false;
}
const ROW: [number, number][] = [[0, 0.2], [-0.31, 0.24], [0.31, 0.24], [-0.17, -0.16], [0.18, -0.18], [0.02, -0.34], [-0.36, -0.1]];   // [sideways, forward]
function standAt(s: Sim, p: ViewSpot, v: Visit): [number, number] {
  const cx = v.via ? p.x : tx(s.state.world, p.tile) + 0.5, cy = v.via ? p.y : ty(s.state.world, p.tile) + 0.5;
  const tube=galleryAt(s,p.tile);
  if(tube){
    const sign=v.slot%2?1:-1;
    return galleryStride(s.state.world.w,tube)===1?[cx+.12*sign,cy+.229*sign]:[cx+.229*sign,cy+.12*sign];
  }
  const dx = p.lookX - cx, dy = p.lookY - cy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, [side, fwd] = ROW[v.slot % ROW.length];
  return [clamp(cx - uy * side + ux * fwd, Math.floor(cx) + 0.1, Math.floor(cx) + 0.9), clamp(cy + ux * side + uy * fwd, Math.floor(cy) + 0.1, Math.floor(cy) + 0.9)];
}
function nearBooth(s: Sim, x: number, y: number): boolean {
  for (const c of services(s).booths) if (c.b.open && dist(c.b.x + 0.5, c.b.y + 0.5, x, y) <= (c.def.radius ?? 10)) return true;
  return false;
}
function allPaths(s: Sim): number[] {
  const d = today(s), rev = pathRevision(s);
  if (d.rev !== rev) { d.rev = rev; d.walks = []; for (let i = 0; i < s.state.world.path.length; i++) if (walkable(s, i)) d.walks.push(i); }
  return d.walks;
}
/** A turn around the grounds with nothing in mind. Prefers somewhere pleasant. */
function stroll(s: Sim, g: GuestGroup, v: Visit): void {
  const walks = allPaths(s);
  let best = -1, top = -Infinity;
  for (let k = 0; k < 4 && walks.length; k++) {
    const t = pick(s.state, walks), far = pathDistance(s, v.at, t);
    if (far > 24 || far < 2) continue;
    const u = s.d.scenery[t] - far * 0.2;
    if (u > top) { top = u; best = t; }
  }
  if (best < 0) best = openNeighbour(s, v.at, randInt(s.state, 0, 3));
  if (best < 0 || !walkTo(s, g, v, best, 'wander')) { g.state = 'wander'; g.path = []; v.sx = v.sy = -1; g.until = s.state.tick + 12; return; }
  aim(s, g, 'none', 0, best);
}

/** Only a successful admission can begin an off-path boardwalk visit.
 * The ordinary guest, path, trail, sightings, exposure and monthly viewing
 * records remain the source of truth. No second visitor is created. */
function enterBirdWalk(s:Sim,g:GuestGroup,v:Visit){
  const e=s.d.byId.exhibit(g.goal.id);
  if(!e?.aviary)return false;
  const door=birdDoors(s,e).indexOf(v.at);
  if(door<0||!admitBirds(s,e,g))return false;
  const line=walkSpan(s.state.world.w,e.aviary,door===1);
  let stop=1+g.id%(line.length-2);
  if(e.aviary.raised){
    // Pick an interior bay close to a resident. Spread parties along the
    // rail, and keep the two lift cabins clear of viewing stops.
    const w=s.state.world,herd=s.d.animalsIn(e.id),a=herd[g.id%herd.length];
    if(a)stop=clamp(line[1]-line[0]===1||line[0]-line[1]===1?
      Math.abs(Math.floor(a.x)-tx(w,line[0])):Math.abs(Math.floor(a.y)-ty(w,line[0])),1,line.length-2);
  }
  aim(s,g,'exhibit',e.id,line[stop]);
  enterSpan(s,e,g,door===1);
  v.aviary='enter';v.off=true;v.sx=v.sy=-1;v.via=0;v.slot=0;
  g.path=line.slice(0,stop+1);g.state='walk';
  return true;
}
function birdWalk(s:Sim,g:GuestGroup,v:Visit){
  const e=s.d.byId.exhibit(g.goal.id);
  if(!e?.aviary){
    leaveSpan(s,g,false);v.aviary=undefined;v.off=false;
    g.path=[];leaveCross(s,g,v);return;
  }
  const reverse=v.passage!<0,doors=birdDoors(s,e),out=reverse?0:1;
  const open=openVestibules(s,e),now=s.state.tick;
  if(!open.some(Boolean)){vacateGlass(s);return;}
  const exit=(back:boolean)=>{
    const route=walkSpan(s.state.world.w,e.aviary!,back?!reverse:reverse);
    const end=doors[back?1-out:out];
    const i=route.indexOf(v.at);
    // On a reversal retrace the unfinished stride before walking out.
    g.path=i>=0?[...route.slice(i),end]:v.at===end?[end]:[...route,end];
    v.aviary=back?'return':'exit';g.state='walk';v.pause=0;
  };
  if(v.aviary==='enter'||v.aviary==='watch'){
    if(birdStatus(s,e))exit(!open[out]);
    else if(v.aviary==='watch'){
      if(v.looked+LOOK_EVERY<=now)look(s,g,v);
      if(now>=g.until||(v.best<NOTICE&&now>g.until-18)){
        lookedAt(s,g,v);
        exit(false);
      }
      return;
    }
  }else if(!open[v.aviary==='exit'?out:1-out])exit(!open[out]);
  if(advance(s,g,v,WALK*pace(g)*.885)==='going')return;
  if(v.aviary==='enter'){
    v.aviary='watch';v.pause=0;
    beginView(s,g,v);return;
  }
  leaveSpan(s,g,v.aviary==='exit'&&v.at===doors[out]);
  v.aviary=undefined;v.off=false;v.sx=v.sy=-1;v.pause=0;
  decide(s,g,v);
}

/* ------------------------------------------------------------------ watching animals */
function beginView(s: Sim, g: GuestGroup, v: Visit): void {
  const e = s.d.byId.exhibit(g.goal.id);
  if (!e) { decide(s, g, v); return; }
  const r = draws(s).get(e.id), d = today(s);
  g.state = 'view'; v.best = v.shown = v.looks = 0; v.seen = []; v.looked = s.state.tick - LOOK_EVERY + 2;
  const love = r?.species.some(x => g.loves.includes(x)) ? 18 : 0;
  g.until = s.state.tick + (r ? 24 + Math.round(Math.min(26, r.appeal * 0.24)) + love + randInt(s.state, 0, 12) : 16);
  const lookout = v.via && s.d.byId.building(v.via); if (lookout) lookout.used += people(g);
  const packed=!v.along&&(d.spot.get(g.goal.tile)??0)>4;
  if(!v.along){
    viewArrival(s.state.world,e,g,packed);
    if(g.trail)atTrailStop(s,g,e.id);
  }
  if (packed) { feel(g, -2, 'crowd'); remark(s, g, v, 'packed', { exhibit: e.id }, 4); }
  const p = spots(s, e.id).find(q => q.tile === g.goal.tile);
  if (p) face(g, p.lookX, p.lookY, 0.8);
}
/** What fear does to a sight. An animal at its ease is worth all of it, one looking for a way out about a third. */
const poise = (a: Animal) => clamp(0.2 + 0.8 * (a.composure - 45) / 30, 0.2, 1);
const UNEASY = 0.55;           // poise below which anybody can see that it is frightened
const FAIR_LOOK = 0.28;        // and how good a look people feel they have paid for
const lineOf = (a: Animal): Cause | null => (a.act === 'eat' ? 'dinner' : a.act === 'play' || a.act === 'enrich' ? 'play' : a.act === 'swim' || a.act === 'show' ? 'swim' : a.act === 'sleep' ? 'asleep' : a.act === 'roar' ? 'loud' : null);

/** One good look. New faces lift the mood, unhappy ones do the opposite. */
function look(s: Sim, g: GuestGroup, v: Visit): void {
  v.looked = s.state.tick;
  const above=!!v.aviary&&!!s.d.byId.exhibit(g.goal.id)?.aviary?.raised;
  const list = sightings(s, g.x, g.y,above), e = g.goal.id, helped = nearBooth(s, g.x, g.y) ? 1.3 : 1;
  // One steady animal does not make up for three with their backs to the fence, so a herd is judged by all of it that shows.
  const nerve = new Map<SpeciesId, { sum: number; n: number }>(), calm = (id: SpeciesId) => { const h = nerve.get(id)!; return h.sum / h.n; };
  let faced = false, now = 0;
  for (const { animal: a, clarity } of list) if (clarity >= NOTICE) { const h = nerve.get(a.species) ?? { sum: 0, n: 0 }; h.sum += poise(a); h.n++; nerve.set(a.species, h); }
  for (const { animal: a, clarity } of list) {
    if (a.exhibit === e) v.best = Math.max(v.best, clarity);
    if (clarity < NOTICE) continue;
    if (a.exhibit === e) now = Math.max(now, clarity * calm(a.species));
    if (!faced && a.exhibit === e) { faced = true; face(g, a.x, a.y, 0.6); }
    if (v.seen.includes(a.species)) continue;
    v.seen.push(a.species);
    const def = SPECIES[a.species], first = !g.seen.includes(a.species), love = g.loves.includes(a.species), young = !isAdult(s, a), about = { animal: a.id, species: a.species, exhibit: a.exhibit };
    if (first) {
      g.seen.push(a.species);
      stamp(s, g, v, def.group==='cryptid'?'discovery':def.group, a.species);
    }
    saw(s, g, v, a.exhibit, a.species, first);
    if (v.via) {
      const view = s.d.byId.building(v.via);
      if (view) stamp(s, g, v, 'discovery', view.def);
    }
    g.learning = Math.min(100, g.learning + (first ? 2.5 + 2.5 * clarity : 0.5) * helped);
    if(first&&def.group==='prehistoric'){
      const exhibit=s.d.byId.exhibit(a.exhibit);
      if(exhibit?.fieldNote?.species===a.species&&published(s,exhibit))g.learning=Math.min(100,g.learning+8);
    }
    if (a.act === 'pace') { feel(g, -5, 'care'); remark(s, g, v, 'pacing', about, 8); continue; }
    if (a.sick) { feel(g, -3, 'care'); remark(s, g, v, 'sick', about, 7); continue; }
    if (calm(a.species) < UNEASY) { feel(g, -3, 'care'); remark(s, g, v, 'uneasy', about, 6); continue; }
    feel(g, (2 + 7.5 * def.popularity / 100) * Math.min(1, 0.25 + clarity) * calm(a.species) * (first ? 1 : 0.2) * (love ? 1.7 : 1) * (young ? 1 + 0.5 * (def.babyAppeal - 1) : 1));
    if (!first && !love) continue;
    const doing = springUnder(s, a) ? null : lineOf(a), many = g.seen.length;
    if (love && first) remark(s, g, v, 'favourite', about, 0, true);
    else if (young && chance(s.state, 0.6)) remark(s, g, v, 'baby', about);
    else if (v.via && chance(s.state, 0.6)) remark(s, g, v, screenedHut(s.d.byId.building(v.via)?.def) ? 'blind' : 'deck', about);
    else if (first && many >= 6 && many % 3 === 0) remark(s, g, v, 'many', { n: many });
    else if (doing && chance(s.state, 0.5)) remark(s, g, v, doing, about);
    else if (/^(EN|CR|EW|VU)$/.test(def.status) && chance(s.state, 0.2)) remark(s, g, v, 'rare', about);
    else if (def.group === 'prehistoric' && first) remark(s, g, v, 'marvel', about);
    else if (chance(s.state, 0.5)) remark(s, g, v, 'saw', about);
  }
  v.shown += (now - v.shown) / ++v.looks;
}
function endView(s: Sim, g: GuestGroup, v: Visit): void { lookedAt(s, g, v); decide(s, g, v); }
/** What the stop was worth, once it is over. */
function lookedAt(s: Sim, g: GuestGroup, v: Visit): void {
  const st = s.state, e = s.d.byId.exhibit(g.goal.id), r = draws(s).get(g.goal.id);
  if (e) {
    const about = { exhibit: e.id, species: r?.species[0] };
    if(g.trail)markTrail(s,g,e.id,!!r&&v.best>=NOTICE);
    if (!g.visited.includes(e.id)) g.visited.push(e.id); else g.visited.push(...g.visited.splice(g.visited.indexOf(e.id), 1));
    if (r) e.look = lookOf(e) + (100 * v.shown - lookOf(e)) * Math.min(0.25, 0.06 * v.parties);
    if (!r) { viewOutcome(e,g,'empty',s.state.world); feel(g, -3, 'view'); remark(s, g, v, 'empty', about, 5); note(s, g, v, 'nosee', e.id, '', 'empty'); }
    else if (v.best < NOTICE) {
      feel(g, -2 - 3 * Math.min(1, r.appeal / 70), 'view');
      const [cause, why] = whyUnseen(s, g, e);
      viewOutcome(e,g,why,s.state.world);
      remark(s, g, v, cause, about, 7);
      note(s, g, v, 'nosee', e.id, about.species, why);
    } else {
      viewOutcome(e,g,'saw',s.state.world);
      feel(g, clamp(26 * (v.shown - FAIR_LOOK), -7, 5) * (0.5 + Math.min(1, r.appeal / 100)), 'view');
      if (e.quality > 0 && e.quality < 42) { feel(g, -2.5, 'care'); if (chance(st, 0.45)) remark(s, g, v, 'cramped', about, 5); }
      else if (e.quality > 78) { feel(g, 1.5); if (chance(st, 0.2)) remark(s, g, v, 'home', about); }
      if (g.mood > 52 && chance(st, 0.12 + 0.6 * v.shown + (g.learning > 40 ? 0.1 : 0))) donate(s, g, v, e, about);
    }
    if (e.dirt > 58) { feel(g, -2.5 * e.dirt / 100, 'care'); if (chance(st, 0.5)) remark(s, g, v, 'dirty', about, 5); }
  }
}
/** Nobody saw anything. Was it cover, the fence, or plain distance? Each has a different cure. The second word is for their day so far, which tells planting from the fence. */
function whyUnseen(s: Sim, g: GuestGroup, e: Exhibit): [Cause, Missed] {
  const w = s.state.world;
  let near: Animal | null = null, bd = Infinity;
  for (const a of s.state.animals) if (a.exhibit === e.id) {
    if (a.act === 'hide') return ['hiding', 'hiding'];
    const d = dist(a.x, a.y, g.x, g.y);
    if (d < bd) { bd = d; near = a; }
  }
  if (!near) return ['empty', 'empty'];
  if (s.d.cover[idx(w, clamp(Math.floor(near.x), 0, w.w - 1), clamp(Math.floor(near.y), 0, w.h - 1))] > 0.55) return ['hiding', 'hiding'];
  if (sightThrough(s, g.x, g.y, near.x, near.y) >= 0.35) return ['distant', 'far'];
  cast(s, g.x, g.y, near.x, near.y);
  if (worse(line.planting, 1 - line.view) === 'fence') return ['blocked', 'fence'];
  // A shop on the line hides as much as a tree does.
  const past = (roofs: boolean) => 1 - sightThrough(s, g.x, g.y, near.x, near.y, 0, false, roofs);
  return ['blocked', past(false) >= past(true) / 2 ? 'plants' : 'building'];
}
/** Coins in the box by the rail. */
function donate(s: Sim, g: GuestGroup, v: Visit, e: Exhibit, about: { exhibit: number; species?: SpeciesId }): void {
  const amount = Math.min(cents(pick(s.state, [0.25, 0.5, 0.5, 0.5, 1, 1]) * (g.mood > 80 ? 2 : 1)), cents(g.money * 0.4));
  if (amount < 0.05) return;
  const all = cents(amount * v.parties);
  g.money = cents(g.money - amount); g.spent = cents(g.spent + amount);
  e.donations = cents(e.donations + all); s.state.counters.donations = cents(s.state.counters.donations + all);
  s.book('donations', all, g.x, g.y);
  if (chance(s.state, 0.4)) remark(s, g, v, 'gave', about);
}
/** An educator is talking within earshot. Called while the talk goes on. */
export function hearTalk(s: Sim, g: GuestGroup, staff: string, exhibit: number, skill: number): void {
  const v = visitOf(s, g);
  g.learning = Math.min(100, g.learning + 2.6 + 2.4 * skill);
  feel(g, 0.7 + 0.5 * skill);
  g.until = Math.max(g.until, s.state.tick + 14);
  const species = draws(s).get(exhibit)?.species[0];
  heard(s, g, v, exhibit, species);
  if (species && chance(s.state, 0.12)) remark(s, g, v, 'talk', { staff, species, exhibit });
}

/* ------------------------------------------------------------------ buying, resting, washing hands */
const LEDGER: Partial<Record<string, LedgerKey>> = { food: 'food', drink: 'food', ride: 'rides', house: 'rides', show: 'rides' };

/** How many in the party will pay this price for this. */
function buyers(s: Sim, g: GuestGroup, c: Service, riders?:number[]): number {
  const { def, b } = c, base = def.price ?? 0;
  if (b.price <= 0||b.feeding?.deck){
    if(riders)for(let i=0;i<g.members.length;i++)riders.push(i);
    return g.members.length;
  }
  // Up to the usual price almost everybody buys. At double, hardly anybody does.
  const ratio = base > 0 ? b.price / base : 1 + b.price * 4, will = clamp(1.95 - ratio * 0.95 + (g.mood - 60) / 250, 0, 1);
  if (b.def === 'umbrella_cart' || b.def === 'safari_hats') {
    const sky = today(s).weather, buying = b.def === 'umbrella_cart' ? sky === 'rain' && !g.visit?.umbrella : sky === 'hot' && !g.visit?.sunhat;
    return buying && b.price <= g.money && chance(s.state, will) ? 1 : 0;
  }
  let n = 0;
  for (let i=0;i<g.members.length;i++) {
    const m=g.members[i], child = m.kind === 'child';
    let want = 0.95;
    if (b.def === 'ferris_wheel') want = 0.85;
    else if (b.def === 'face_paint') want = child ? 0.95 : 0.07;
    else if (def.role === 'ride') want = child ? 0.95 : m.kind === 'senior' ? 0.2 : 0.4;
    else if (b.def === 'balloon_cart') want = child ? 0.85 : 0.04;
    else if (def.role === 'shop') want = (child ? 0.55 : 0.32) * clamp(g.mood / 65, 0.2, 1.3);
    if (chance(s.state, want * will)) { riders?.push(i); n++; }
  }
  return Math.min(n, Math.floor(g.money / b.price + 1e-6));
}
// The gliders have room for four parties, subject to the twelve seats.
function canServe(c:Service){
  return c.serving.length < (c.def.capacity ?? 1) &&
    (c.b.def!=='manta_gliders'||openSeats(c.serving,0).length>0);
}
function reachService(s: Sim, g: GuestGroup, v: Visit): void {
  const c = services(s).byId.get(g.goal.id);
  if(v.appointment){
    const now=s.state.tick;
    // Early arrivals can wait by the stand for a guide, or outside the
    // stadium if they have caught a faster connection than expected.
    if(c&&now<v.appointment&&(c.b.def==='encounter'?!c.b.feeding?.guide:!boarding(s,c.b))){
      v.pause=Math.min(v.appointment,now+5);
      return;
    }
    v.appointment = undefined;
  }
  tally(today(s), g, -1);                                  // here now, so no longer on the way
  if (c?.b.def === 'encounter' && (!inviting(s, c.b, s.state.tick, true) || c.serving.length >= deckLimit(c.b,c.def.capacity??1))) {
    shun(s, v, c.b.id, 90); decide(s, g, v); return;
  }
  if (!c || !c.b.open || (c.def.role === 'show' && !boarding(s, c.b))) { decide(s, g, v); return; }
  if (!c.waiting.length && canServe(c)) { serve(s, g, v, c); return; }
  if (c.waiting.length >= lineLimit(c)) {
    lineOutcome(c.b,g,s.state.tick,'full');
    // Somebody else has the bench: try another. A full line is worth a remark.
    if (c.def.role !== 'rest') { feel(g, -2.5, 'line'); remark(s, g, v, 'line', { building: c.b.def }, 5); note(s, g, v, 'line', c.b.id, c.b.def); }
    shun(s, v, c.b.id, LINE_REST);
    decide(s, g, v);
    return;
  }
  g.state = 'use'; v.line = s.state.tick; c.waiting.push(g);
  g.until = s.state.tick + 110 + Math.floor(hash2(g.id, 5) * 90);
  [v.sx, v.sy] = linePoint(s, c, c.waiting.length - 1);
}
function serve(s: Sim, g: GuestGroup, v: Visit, c: Service): void {
  const { b, def } = c, price = b.feeding?.deck?0:b.price, gift = b.def === 'sponsor' ? beneficiary(s, g) : undefined;
  const seats=def.role==='show'?allocateSeats(s,b.id,g):undefined;
  if(seats&&!seats.length){
    lineOutcome(b,g,s.state.tick,'full');
    shun(s,v,b.id,90);decide(s,g,v);return;
  }
  if (b.def==='wildlife_studio' && (v.portrait || !printSubject(g)) || b.def==='ranger_club' && v.ranger) {
    v.line=0;shun(s,v,b.id,FOR_GOOD);decide(s,g,v);return;
  }
  const rays=b.def==='manta_gliders'?openSeats(c.serving,Math.floor(b.used/2)):undefined;
  const riders:number[]|undefined=rays?[]:undefined;
  const wanted=b.def === 'sponsor' && !gift ? 0 : buyers(s,g,c,riders);
  const n=rays?Math.min(wanted,rays.length):wanted;
  const declined=!n&&price>0&&(b.def!=='sponsor'||gift);
  lineOutcome(b,g,s.state.tick,declined?'price':'served');
  v.line = 0;
  if (!n) {
    shun(s, v, b.id, FOR_GOOD);
    const base = def.price ?? 0;
    if (price > base * 1.15 && price > 0) { feel(g, -3, 'price'); remark(s, g, v, 'pricey', { building: b.def, price }, 5); }
    decide(s, g, v);
    return;
  }
  if(b.feeding?.deck&&!joinDeck(b,g)){shun(s,v,b.id,90);decide(s,g,v);return;}
  if(seats)v.aisle={venue:b.id,entered:s.state.tick,seats};
  // A show is paid for when it ends, so one that is called off earns nothing.
  const reserved = def.role==='show' && b.show;
  if (reserved) v.ticket={ start:reserved.next, count:n, price };
  else v.ticket = undefined;
  if (!reserved && price > 0) {
    const bill = cents(price * n), take = cents(bill * (def.margin ?? 1) * v.parties);
    g.money = cents(g.money - bill); g.spent = cents(g.spent + bill);
    b.income = cents(b.income + take);
    if (gift) {
      const e = s.d.byId.exhibit(gift.exhibit)!;
      e.donations = cents(e.donations + take); s.state.counters.donations = cents(s.state.counters.donations + take);
      s.book('donations', take, g.x, g.y);
      remark(s, g, v, 'sponsor', { species: gift.species, animal: gift.id, exhibit: e.id }, 0, true);
    } else s.book(LEDGER[def.role] ?? 'shops', take, g.x, g.y);
  }
  if (price > 0) {
    const ratio = def.price ? price / def.price : 1;
    if (ratio > 1.25) { feel(g, -4 * Math.min(1, ratio - 1), 'price'); if (chance(s.state, 0.3)) remark(s, g, v, 'pricey', { building: b.def, price }, 3); }
    else if (ratio < 0.72 && chance(s.state, 0.25)) remark(s, g, v, 'bargain', { building: b.def, price });
  }
  if (!reserved && b.def !== 'encounter') b.used += n * v.parties;
  if(b.def==='manta_gliders'){
    const counts=s.state.counters;
    counts.gliderRides=(counts.gliderRides??0)+n*v.parties;
  }
  v.slot = 0;
  while (c.serving.some(o => o.visit!.slot === v.slot)) v.slot++;
  if(rays&&riders)v.gliders=seatFamily(g.members.length,v.slot,rays,riders,n);
  c.serving.push(g);
  g.state = def.role === 'rest' ? 'rest' : 'use';
  // A show lets everybody out together.
  g.until = def.role === 'show' ? curtain(b) + 1 + (g.id % 5) : s.state.tick + Math.round((def.serveTicks ?? 10) * (0.85 + 0.3 * rand(s.state)));
  if (b.def === 'encounter' && b.feeding) {
    v.feeding = b.feeding.next;
    g.until = b.feeding.until || b.feeding.next + feedingLength(b);
  }
  if (v.meal && def.dining === 'table') {
    v.meal = false;
    v.snack = g.until;
    feel(g, 3);
    remark(s, g, v, 'seated', {}, 0, true);
  }
  if(b.def==='cedar_terrace'||isWatch(b.def)){
    v.railUsers=isWatch(b.def)&&n<g.members.length?n:undefined;
    v.seen=[];v.looked=s.state.tick;v.best=0;
  }
  [v.sx, v.sy] = servePoint(s, c, g, v.slot);
}
function verandaStep(g:GuestGroup,v:Visit,b:Building,out:boolean){
  const p=aislePoint(b,v.slot,g.x,g.y,out),dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy);
  if(d<.001)return true;
  const m=Math.min(d,WALK*.85);
  face(g,p.x,p.y);
  g.x+=dx/d*m;g.y+=dy/d*m;
  return false;
}
/** Sit with the party and look out once per normal viewing interval.
 * At most one sighting per meal. It belongs on the passport and in the
 * journal. There is no extra sale, trail mark, donation or mood award. */
function terraceMeal(s:Sim,g:GuestGroup,v:Visit,b:Building){
  if(!seatedAt(b,g)){
    verandaStep(g,v,b,false);
    return;
  }
  if(!b.open||v.seen.length||v.looked+LOOK_EVERY>s.state.tick)return;
  v.looked=s.state.tick;
  const seen=fromTable(s,b,v.slot)[0];
  if(!seen)return;
  const a=seen.animal,first=!g.seen.includes(a.species);
  v.seen=[a.species];v.best=seen.clarity;face(g,a.x,a.y);
  if(first){
    const {group}=SPECIES[a.species];
    g.seen.push(a.species);
    stamp(s,g,v,group==='cryptid'?'discovery':group,a.species);
  }
  saw(s,g,v,a.exhibit,a.species,first);
  g.thought='We can see '+a.name+' from our table!';
  g.thoughtTone=1;
}
/** Walk the aisle in reverse before picking another destination. In a
 * cancellation turn around wherever the party got to on the stairs. */
function leaveStadium(s:Sim,g:GuestGroup,v:Visit) {
  const a=v.aisle;
  if(!a){decide(s,g,v);return;}
  const now=s.state.tick;
  aim(s,g,'none',0,v.at);
  a.leaving=now; v.aisle=a;
  g.state='wander';g.path=[];v.sx=v.sy=-1;
  g.until=now+Math.max(1,Math.min(STAIRS,now-a.entered));
}
function finishService(s: Sim, g: GuestGroup, v: Visit): void {
  const c = services(s).byId.get(g.goal.id), st = s.state;
  if (c) {
    const { b, def } = c, r = def.relief ?? {}, about = { building: b.def };
    if (def.role==='show' && v.ticket) {
      const {start,count,price}=v.ticket;
      v.ticket = undefined;
      if (b.show?.last!==start) { shun(s,v,b.id,90); leaveStadium(s,g,v); return; }
      b.used+=count*v.parties;
      if (price>0) {
        const bill=cents(price*count), take=cents(bill*(def.margin??1)*v.parties);
        g.money=cents(g.money-bill); g.spent=cents(g.spent+bill);
        b.income=cents(b.income+take); s.book('rides',take,g.x,g.y);
      }
    }
    if (b.def === 'encounter') {
      const f = b.feeding;
      if (!f || !v.feeding || f.last !== v.feeding) { shun(s, v, b.id, 120); decide(s, g, v); return; }
      b.used += g.members.length * v.parties;
      const a = s.d.byId.animal(f.watched);
      if (a && a.exhibit === f.exhibit && (a.ateAt ?? -1) >= f.last) {
        remark(s, g, v, 'feeding', { animal: a.id, exhibit: f.exhibit, species: a.species }, 0, true);
        if(f.deck&&a.browsedAt!==undefined&&a.browsedAt>=f.last)
          g.thought=v.slot===0?'The giraffe took a leafy branch right from our hands!':'We saw a giraffe take a branch from the feeding deck.';
      } else remark(s, g, v, 'taught', about, 0, true);
      note(s, g, v, 'feeding', f.exhibit, a?.species, a && (a.ateAt ?? -1) >= f.last ? 'fed' : '');
    } else used(s, g, v, b, def);
    // The talk is only as good as whoever gives it.
    const strength = b.def === 'amphitheater' && !st.staff.some(p => p.role === 'educator') ? 0.35 : 1;
    for (const n of ['hunger', 'thirst', 'bladder', 'energy', 'learning'] as const) g[n] = clamp(g[n] + (r[n] ?? 0) * strength, 0, 100);
    feel(g, (r.mood ?? 0) * strength);
    if (b.def === 'wildlife_studio') finishPrint(b,g,v,st.tick);
    if (b.def === 'ranger_club') earnPin(s,b,g,v);
    if (b.def==='steppe_kitchen'||b.def==='valley_market'||b.def==='spring_washrooms') v.bottle=32;
    if (b.def==='tide_lab') g.learning=Math.min(100,g.learning+5*shoreMatches(g));
    if (b.def==='cloud_glasshouse'){
      const bonus=glasshouseBonus(s,b);
      g.learning=Math.min(100,g.learning+bonus*2);
      if(bonus)feel(g,bonus);
    }
    if (b.def==='coconut_cafe'&&today(s).weather==='hot'){
      v.cooledUntil=Math.max(v.cooledUntil??0,st.tick+135);
      feel(g,4);
    }
    if (b.def === 'track_lab') g.learning = Math.min(100, g.learning + trackBonus(g));
    if(b.def==='coral_nursery'||b.def==='fossil_gallery'){
      const centerX=b.x+(b.rot%2?def.d:def.w)/2,centerY=b.y+(b.rot%2?def.w:def.d)/2;
      const expert=st.staff.find(p=>p.state==='work'&&dist(p.x,p.y,centerX,centerY)<=8&&
        (b.def==='coral_nursery'?p.role==='aquarist'&&!!p.dive:p.role==='paleontologist'));
      if(expert){g.learning=Math.min(100,g.learning+10);feel(g,4);}
    }
    const mark = attractionStamp(def);
    if (mark) stamp(s, g, v, mark, b.def);
    if (def.role === 'food' || def.role === 'drink' && !def.onPath) {
      if (def.dining !== 'restaurant') {
        v.snack = st.tick + randInt(st, 45, 80);
        v.meal = def.dining === 'takeout';
        if (g.carry === 'none') g.carry = 'food';
      }
      if ((!v.meal || b.def === 'panda_buns') && chance(st, 0.35)) remark(s, g, v, def.role === 'food' ? 'meal' : 'drink', about);
    } else if (b.def==='refill_station'){
      v.bottle=32;
      if(chance(st,.4))remark(s,g,v,'drink',about);
    } else if (def.role === 'drink') { if (chance(st, 0.12)) remark(s, g, v, 'water'); }
    else if (def.role === 'restroom') { if (chance(st, 0.2)) remark(s, g, v, 'relief', about); }
    else if (def.role === 'rest') {
      if (def.dining === 'table' && v.snack && st.tick >= v.snack) tidy(s, g, v, v.at);
      if ((b.def === 'bench'||gardenSeat(b.def)||b.def==='forest_table'||b.def==='firefly_glade') && chance(st, 0.25)) remark(s, g, v, 'bench', about);
    }
    else if (def.role === 'firstaid') { if (chance(st, 0.5)) remark(s, g, v, 'aid'); }
    else {
      shun(s, v, b.id, FOR_GOOD);
      if (b.def === 'encounter' || b.def === 'sponsor') { /* linked feedback above */ }
      else if (b.def === 'umbrella_cart') { v.umbrella = true; remark(s, g, v, 'raincoat', about, 0, true); }
      else if (b.def === 'safari_hats') { v.sunhat = true; remark(s, g, v, 'sunhat', about, 0, true); }
      else if (b.def === 'balloon_cart') { g.carry = 'balloon'; if (chance(st, 0.6)) remark(s, g, v, 'balloon', about); }
      else if (def.role === 'shop') { if (g.carry !== 'balloon') g.carry = 'souvenir'; if (chance(st, 0.6)) remark(s, g, v, 'souvenir', about); }
      else if (def.role === 'show') { if (chance(st, 0.8)) remark(s, g, v, 'show', about); }
      else if (def.role === 'house') { if (chance(st, 0.6)) remark(s, g, v, 'house', about); }
      else if (def.role === 'ride') { if (chance(st, 0.6)) remark(s, g, v, 'ride', about); }
      else if (chance(st, 0.5) && strength === 1) remark(s, g, v, b.def === 'info_booth' ? 'directions' : b.def === 'amphitheater' ? 'theater' : 'taught', about);
    }
  }
  if(c?.def.role==='show')leaveStadium(s,g,v);
  else decide(s, g, v);
}
/** Move lines up and put the head of each into a free place. */
function moveLines(s: Sim): void {
  for (const c of services(s).list) {
    if (c.b.queue || c.waiting.length) {
      c.waiting.sort((a, b) => a.visit!.line - b.visit!.line || a.id - b.id);
      while (c.waiting.length && c.b.open && canServe(c)) { const g = c.waiting.shift()!; serve(s, g, g.visit!, c); }
      for (let i = 0; i < c.waiting.length; i++) [c.waiting[i].visit!.sx, c.waiting[i].visit!.sy] = linePoint(s, c, i);
      c.b.queue = c.waiting.reduce((n, g) => n + people(g), 0);   // in people, as everywhere guests are counted
    }
  }
}

/* ------------------------------------------------------------------ going home, in good order or otherwise */
function farewell(s: Sim, g: GuestGroup, v: Visit, cause: Cause): void {
  if(g.trail?.state==='active'){
    const why=cause==='bye_tired'?'tired':cause==='bye_broke'?'money':cause==='bye_bad'?'upset':'time';
    endTrail(s,g,why);
  }
  // A last look at the shop, if the day was good.
  const c = cause === 'bye_bad' && !v.gripe ? 'bye_done' : cause;
  remark(s, g, v, c, c === 'bye_bad' ? { gripe: v.gripe } : {}, 0, c === 'bye_good' || c === 'bye_bad' ? true : chance(s.state, 0.5));
  goHome(s, g, v);
}
/** A family crossing a large park can pause at a free counter, tap or
 * bench on the way out. A small local search avoids creating a full
 * distance field for each passer-by. No cross-fence or vehicle detours. */
function homeBreak(s:Sim,g:GuestGroup,v:Visit,d:Day){
  if (v.off || v.refused || (v.breaks??0)>=3 || d.tick-g.arrived>TOO_LONG-275 ||
      (d.tick+g.id)%19 || g.goal.type!=='exit' || g.path.length<7 && !transfer(s,v.at,g.path[0])) return false;
  if (g.energy>=29 && g.thirst>=25 && g.hunger>=21 && g.bladder>=24) return false;
  const book=services(s), w=s.state.world.w, found=new Set([v.at]);
  let best:Service|undefined, high=0;
  let wave=[v.at];
  for (let step=0; step<=6 && wave.length; step++) {
    const next:number[]=[];
    for (const t of wave) {
      const here=book.doors.get(t);
      if(here)for(const c of here){
        const {b,def}=c;
        if (!b.open || b.price*g.members.length>g.money || (def.serveTicks??0)>80 ||
            c.serving.length+c.waiting.length+(d.bound.get(b.id)??0)>=(def.capacity??1) ||
            shuns(s,v,b.id) || !['food','drink','rest','restroom'].includes(def.role)) continue;
        let help=0;
        for(const need of NEEDS){
          const amount=def.relief?.[need]??0;
          if (amount>0 && g[need]<(need==='energy'?29:need==='hunger'?21:25))
            help+=Math.min(amount,50)*(1-g[need]/35);
        }
        const score=help-step*1.8;
        if(score>high){high=score;best=c;}
      }
      if(step<6)for(const u of [t-w,t+1,t+w,t-1]){
        if(!found.has(u) && stepOpen(s,t,u)){next.push(u);found.add(u);}
      }
    }
    wave=next;
  }
  if(!best || !visitService(s,g,v,best))return false;
  v.headingOut=true;v.breaks=(v.breaks??0)+1;
  return true;
}
function goHome(s: Sim, g: GuestGroup, v: Visit): void {
  if(g.trail)endTrail(s,g,'left');
  const gate = entranceTile(s);
  v.via = 0; v.line = 0;
  if (!walkTo(s, g, v, gate, 'leave')) { g.state = 'leave'; crossGrass(s, g, v); return; }
  aim(s, g, 'exit', 0, gate);
  const p = gatePoint(s);
  v.sx = p.x + (hash2(g.id, 41) - 0.5) * 0.7; v.sy = p.y;
}
const ALARM = 6.5, SAFE = 10;
/** Is a dangerous animal close enough to run from? */
function threat(s: Sim, g: GuestGroup, within: number): Animal | null {
  let near: Animal | null = null, bd = within;
  for (const a of today(s).loose) { const d = dist(a.x, a.y, g.x, g.y); if (d < bd) { bd = d; near = a; } }
  return near;
}
function flee(s: Sim, g: GuestGroup, v: Visit, a: Animal): void {
  const w = s.state.world, fresh = g.state !== 'flee';
  if (fresh) {
    feel(g, -9 * SPECIES[a.species].danger, 'danger'); g.energy = Math.max(0, g.energy - 4);
    v.scared = s.state.tick; v.line = 0; v.via = 0;
    note(s, g, v, 'scare', 0, a.species);
    remark(s, g, v, 'scare', { species: a.species }, 20, v.scared - v.spoke > 12);
  }
  if (!walkable(s, v.at)) { crossGrass(s, g, v); g.state = 'flee'; return; }
  // Try the gate and a few places at random. Take the one that ends farthest away without running past the animal first.
  let best = -1, top = -Infinity;
  const walks = allPaths(s), here = dist(a.x, a.y, g.x, g.y);
  const tries = [entranceTile(s)];
  for (let k = 0; k < 8 && walks.length; k++) tries.push(pick(s.state, walks));
  for (const t of tries) {
    if (t < 0 || t >= w.path.length || t === v.at) continue;
    const way = route(s, v.at, t);
    if (!way || way.length > 45) continue;
    let close = Infinity;
    for (let i = 0; i < way.length; i++) close = Math.min(close, dist(tx(w, way[i]) + 0.5, ty(w, way[i]) + 0.5, a.x, a.y));
    const u = Math.min(16, dist(tx(w, t), ty(w, t), a.x, a.y)) - (close < Math.min(5, here - 1) ? 14 : 0) - way.length * 0.05;
    if (u > top) { top = u; best = t; }
  }
  if (best < 0) best = openNeighbour(s, v.at, randInt(s.state, 0, 3));
  if (best >= 0 && walkTo(s, g, v, best, 'flee')) aim(s, g, 'none', 0, best);
  else { g.state = 'flee'; g.path = []; v.sx = v.sy = -1; aim(s, g, 'none', 0, v.at); }
}

/* ------------------------------------------------------------------ every tick */
export function visitOf(s: Sim, g: GuestGroup): Visit {
  if (g.visit) return g.visit;
  const w = s.state.world, x = Math.floor(g.x), y = Math.floor(g.y);
  return (g.visit = shapedVisit(freshVisit(s, g, inside(w, x, y) ? idx(w, x, y) : entranceTile(s), draws(s).size, longWalk(s))));
}
function drain(g: GuestGroup, d: Day): void {
  const walking = g.state === 'walk' || g.state === 'wander' || g.state === 'flee' || g.state === 'leave', hot = d.summer ? 1.35 : d.winter ? 0.8 : 1;
  let load = family(g).load;
  g.hunger = Math.max(0, g.hunger - 0.06);
  const outside = walking || g.state === 'view';
  const cooled=d.weather==='hot'&&outside&&(g.visit?.cooledUntil??0)>d.tick;
  const heat = cooled?.67:d.weather === 'hot' && outside ? g.visit?.sunhat ? 0.92 : 1.14 : 1;
  if(cooled)load*=.65;
  if (outside && d.weather === 'rain' && !g.visit?.umbrella) load *= 1.12;
  g.thirst = Math.max(0, g.thirst - 0.073 * hot * heat);
  if(g.visit?.bottle&&g.thirst<62){
    const sip=Math.min(g.visit.bottle,8);
    g.visit.bottle-=sip;g.thirst+=sip;
    if(!g.visit.bottle)g.visit.bottle = undefined;
  }
  g.bladder = Math.max(0, g.bladder - 0.05);
  g.energy = Math.max(0, g.energy - (walking ? 0.105 : g.state === 'rest' ? 0 : 0.05) * load);
  if (g.hunger < 14) feel(g, -0.05, 'hunger');
  if (g.thirst < 14) feel(g, -0.05, 'thirst');
  if (g.bladder < 14) feel(g, -0.05, 'bladder');
  if (g.energy < 14) feel(g, -0.05, 'energy');
}
/** If the queue is the bottleneck, keep the original stop and onward
 * journey. Walk every step, including the approach to the far platform. */
function tryWalking(s: Sim, g: GuestGroup, link: Transfer) {
  const {from, to, since} = g.journey!, waited = s.state.tick - since;
  if (waited !== 1 && waited % 23 !== 0) return;
  const speed = WALK * pace(g) * (g.state === 'leave' ? 1.1 : g.energy < 25 ? .82 : 1);
  const budget = platformTime(s, g, link) - 5; // allow time to rejoin the path
  const steps = route(s, from, to, true);
  if (!steps) return;
  let cost = 0, tile = from;
  for (const next of steps) {
    cost += 1 / (speed * PATH_SPEED[s.state.world.path[tile]]);
    if (cost > budget) return;
    tile = next;
  }
  g.journey = undefined;
  g.path = steps.concat(g.path.slice(1));
}

function act(s: Sim, g: GuestGroup, v: Visit, d: Day): void {
  const now = s.state.tick;
  if(v.aviary){birdWalk(s,g,v);return;}
  if (g.journey) {
    const link=transfer(s,v.at,g.path[0]), r=ride(s,g,v,link,d.seats);
    if (r==='waiting' && link) tryWalking(s,g,link);
    if(r==='cut') {
      if(g.state==='leave') goHome(s,g,v); else decide(s,g,v);
      return;
    }
    if(r!=='there') return;
    onTile(s,g,v,v.at);
  }
  if (v.yard) { trespass(s, g, v); return; }
  if (d.loose.length && g.state !== 'flee' && g.state !== 'arrive') { const a = threat(s, g, ALARM); if (a) flee(s, g, v, a); }
  switch (g.state) {
    case 'arrive': if (advance(s, g, v, WALK * pace(g)) !== 'going') atGate(s, g, v); return;
    case 'view':
      if (!s.d.byId.exhibit(g.goal.id) || !walkable(s, v.at) || shutOut(s, v)) { decide(s, g, v); return; }
      if (v.looked + LOOK_EVERY <= now) look(s, g, v);
      if (now >= g.until || (v.best < NOTICE && now > g.until - 18)) { if (v.best >= NOTICE || !alongRail(s, g, v)) endView(s, g, v); }
      // The talk beside them is about the animals they are watching, so it is worth being home a little later for.
      else if (v.best >= NOTICE && listens(s, g) && talkFor(s, g, v, true)) { lookedAt(s, g, v); if (!attendTalk(s, g, v, true)) decide(s, g, v); }
      return;
    case 'use': case 'rest': {
      const c = services(s).byId.get(g.goal.id);
      if (!c) { decide(s, g, v); return; }
      if (c.def.role==='show' && !v.line && v.ticket && c.b.show?.last!==v.ticket.start &&
          (!c.b.open || !c.b.show?.tank || c.b.show.next!==v.ticket.start)) {
        v.ticket = undefined; shun(s,v,c.b.id,90); leaveStadium(s,g,v); return;
      }
      if (c.b.def === 'encounter' && (!c.b.open || !v.feeding || (v.feeding !== c.b.feeding?.next && v.feeding !== c.b.feeding?.last))) {
        if(c.b.feeding?.deck){
          g.thought='The guide called off this feeding. We’ll try another time.';g.thoughtTone=0;
        }
        shun(s, v, c.b.id, 90); decide(s, g, v); return;
      }
      if (v.line) {
        feel(g, -0.012, 'line');
        if (now >= g.until || !c.b.open) {
          if(c.b.open)lineOutcome(c.b,g,now,'left');
          if (c.b.open) { feel(g, -5, 'line'); remark(s, g, v, 'line', { building: c.b.def }, 6); note(s, g, v, 'line', c.b.id, c.b.def); }
          c.waiting = c.waiting.filter(o => o !== g); shun(s, v, c.b.id, LINE_REST);
          decide(s, g, v); return;
        }
      } else if (now >= g.until) {
        if(c.b.def==='cedar_terrace'&&!verandaStep(g,v,c.b,true))return;
        finishService(s, g, v); return;
      }
      if(!v.line&&isWatch(c.b.def))watchVisit(s,c.b,g,v);
      if(!v.line&&c.b.def==='cedar_terrace'){terraceMeal(s,g,v,c.b);return;}
      if ((c.b.def === 'carousel' || c.b.def === 'turtle_twirl' || c.b.def === 'manta_gliders') && !v.line) {
        const [fw, fd] = footprint(c.def, c.b.rot), t = hash2(g.id, c.b.id) * Math.PI * 2 + now * 0.05;
        v.sx = c.b.x + fw / 2 + Math.cos(t) * 0.95; v.sy = c.b.y + fd / 2 + Math.sin(t) * 0.95;
      }
      const dx = v.sx - g.x, dy = v.sy - g.y, d = Math.hypot(dx, dy);
      if (d > 0.02) { const m = Math.min(d, WALK * 0.7); g.x += dx / d * m; g.y += dy / d * m; face(g, v.sx, v.sy); }
      else if (!goInside(c.def) && !c.def.onPath) face(g, g.x - c.ox, g.y - c.oy);
      return;
    }
    case 'flee': {
      const r = advance(s, g, v, WALK * 1.9);
      if (r === 'going') return;
      const a = threat(s, g, SAFE);
      if (a) { flee(s, g, v, a); return; }
      if (now - v.scared < 26) return;                      // catch their breath
      if (g.mood < 34 || chance(s.state, 0.3)) { farewell(s, g, v, 'bye_bad'); return; }
      decide(s, g, v); return;
    }
    case 'leave': {
      if (!g.path.length && g.goal.type !== 'exit') {       // still looking for a way back to the path
        if (now >= g.until) goHome(s, g, v);
        return;
      }
      if(homeBreak(s,g,v,d))return;
      const r = advance(s, g, v, WALK * pace(g) * 1.1 * PATH_SPEED[s.state.world.path[v.at]]);
      if (r === 'cut' || (r === 'there' && v.off)) { v.off = false; goHome(s, g, v); return; }
      if (r === 'there') d.out.add(g);
      return;
    }
    default: {                                               // 'walk' and 'wander'
      if (v.appointment&&!stillGoing(s,g,v.appointment)) { v.pause=0; decide(s,g,v); return; }
      if (v.pause > now) return;
      if (shutOut(s, v)) { decide(s, g, v); return; }
      // Some families passing a guide on their way to an exhibit stop
      // for a live talk. Never interrupt a meal, a queue or a walk home.
      if (g.goal.type === 'exhibit' && !v.mapStop && !v.off && now + FEEDING_LENGTH < v.plan && listens(s, g) && attendTalk(s, g, v, true)) return;
      if (!g.path.length && g.state === 'wander' && v.sx < 0) { if (now >= g.until) decide(s, g, v); return; }
      const r = advance(s, g, v, WALK * pace(g) * PATH_SPEED[s.state.world.path[v.at]] * (g.energy < 25 ? 0.82 : 1));
      if (r === 'going') return;
      if (r === 'cut' || v.off) { v.off = false; decide(s, g, v); return; }
      if (g.goal.type === 'exhibit') { v.pause = 0; if(!enterBirdWalk(s,g,v))beginView(s, g, v); }
      else if (g.goal.type === 'building') reachService(s, g, v);
      else g.until = now + randInt(s.state, 10, 26);
    }
  }
}

/* For trespass.ts: a party that has been picked up and put down somewhere. */
/** Forget where they were going and what they were in line for. */
export function aimless(s: Sim, g: GuestGroup, v: Visit): void { g.journey = undefined; aim(s, g, 'none', 0, v.at); g.path = []; v.sx = v.sy = -1; v.via = 0; v.line = 0; v.off = false; v.pause = 0; }
export const leaveCross = (s: Sim, g: GuestGroup, v: Visit): void => crossGrass(s, g, v);
/** A tick's steps over open ground, at this many times a walk. */
export function stepAlong(s: Sim, g: GuestGroup, v: Visit, pace: number): 'going' | 'there' | 'cut' { v.off = true; return advance(s, g, v, WALK * pace); }

export function tickGuests(s: Sim): void {
  const st = s.state, list = st.guests, book = services(s);
  arrivals(s);
  const d = today(s);
  // Count occupied seats along with service queues. Keep this table
  // only for this pass, including departures and new boardings in order.
  const seats = d.seats = st.transport?.length ? new Map<number, number[]>() : undefined;
  for (const c of book.list) { c.serving.length = 0; c.waiting.length = 0; }
  for (const g of list) {
    const j = g.journey;
    if (seats && j && j.car >= 0 && j.arrive > st.tick) takeSeats(seats, j.line, j.car, g.members.length);
    if (g.state !== 'use' && g.state !== 'rest') continue;
    const c = book.byId.get(g.goal.id);
    if (c) { if (visitOf(s, g).line) c.waiting.push(g); else c.serving.push(g); }
  }
  moveLines(s);
  for (const g of list) {
    const v = visitOf(s, g);
    g.px = g.x; g.py = g.y;
    drain(g, d);
    act(s, g, v, d);
    // Whatever happened to the paths, nobody lives here.
    if (!v.aviary&&st.tick - g.arrived > TOO_LONG) d.out.add(g);
  }
  d.seats = undefined;
  if (d.out.size) {
    let k = 0;
    for (const g of list) {
      if (!d.out.has(g)) list[k++] = g;
      else {
        if(g.trail)endTrail(s,g,'left');
        recordExit(st,g);
      }
    }
    list.length = k;
  }
  if (st.tick % (5 * TICKS_PER_DAY) === 0) {
    forgetOpinions(s);
    warnOfShortage(s);
  }
}

const SHORTAGES: Record<Need, string> = {
  hunger: 'Hungry guests are going without food. Check food stands, queues and prices.',
  thirst: 'Thirsty guests need a drink. Add a fountain or a drink stand near a busy path.',
  bladder: 'Guests are having trouble finding a restroom. Check the paths and queues.',
  energy: 'Tired guests need a place to rest. Add benches along the longer paths.',
};
/** An isolated complaint belongs in the guest panel. A shortage affecting
 * multiple groups merits a banner. Report at most one at a time. */
export function warnOfShortage(s: Sim): void {
  const { guests, messages, tick } = s.state;
  const count: Record<Need, number> = { hunger: 0, thirst: 0, bladder: 0, energy: 0 };
  let visiting = 0;
  for (const g of guests) {
    if (g.state === 'arrive' || g.state === 'leave' || g.state === 'flee') continue;
    visiting++;
    const m = g.visit?.missed;
    if (m && tick - m.tick <= 7 * TICKS_PER_DAY && g[m.need] < ACT_ON[m.need]) count[m.need]++;
  }
  const minimum = Math.max(4, Math.ceil(visiting * 0.145));
  let worst: Need | undefined;
  for (const need of NEEDS) {
    if (count[need] < minimum || worst && count[worst] >= count[need]) continue;
    if (messages.some(m => m.need === need && tick - m.tick < 30 * TICKS_PER_DAY)) continue;
    worst = need;
  }
  if (worst) s.say('bad', SHORTAGES[worst], undefined, undefined, worst);
}

/** Most common current complaints and praises, for the reports panel. */
export function opinion(s: Sim): { text: string; tone: -1 | 0 | 1; count: number }[] { return tallied(s); }
