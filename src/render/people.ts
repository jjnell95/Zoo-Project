import { depthAt } from '../core/tank-depth.ts';
import { screenedHut } from '../content/buildings.ts';
import { DECK_RISE, RAIL_X, LEAF_Y, RAIL_Z, presenting } from '../core/browse-deck.ts';
import { birdWalkAt, canopyHeight } from '../core/aviary.ts';
import { galleryAt, galleryStride } from '../core/gallery.ts';
import { STAIRS } from '../core/marine.ts';
import { seatApproach } from './models-shows.ts';
import { audiencePose, type OnStage } from './people-show.ts';
import { Divers } from './people-diver.ts';
import { divePose } from '../sim/diving.ts';
// Guests and staff. One mesh per body part for the whole crowd, posed by hand each frame: a walk that keeps pace with the ground,
// something to do with the hands, and a seat for anyone who has earned one. From further off, and for shadows, everybody is a
// single small figure instead (people-figure.ts).
import * as THREE from 'three';
import type { PortraitSight } from './view-camera.ts';
import type { Sim, World, StaffRole, Staff, GuestGroup, GuestMember, Building } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { weather } from '../sim/weather.ts';
import { modelMaterial } from './kit.ts';
import { BODY, PARTS, type PartId } from './people-parts.ts';
import { BARROW, BARROW_BY, JOINT, TOOL, CAMERA, TWIG, umbrellaFor, balloonFor, foodFor, souvenirFor, handbagFor, strollerFor, guestOutfit, hasPoncho, rainwear, staffOutfit, type Outfit, type Piece, type Weather } from './people-looks.ts';
import { DECK_Y } from './models-venues.ts';
import { hub } from './models-midway.ts';
import { BOARD_TOP,PLACES } from '../core/terrace.ts';
import { seatedAt } from '../sim/terrace.ts';
import { isWatch, WATCH_PLACES } from '../core/watch.ts';
import { GLIDER_RAILS } from '../core/gliders.ts';
import { INDOORS, SEATS, type Spot } from './models-seats.ts';
import { SEAT } from './models-works.ts';
import { Figures, tailor } from './people-figure.ts';
import { Crowd } from './people-crowd.ts';
import { F, P, build, reach, rest, sit, walk } from './people-pose.ts';
import type { Shade } from './view-shade.ts';
import type { Blobs } from './view-blobs.ts';
import type { Culler } from './view-batch.ts';
import { buildingSpot } from './view-objects.ts';
import { flowOn } from './view-flow.ts';
import { PATH_RISE } from './view-relief.ts';

/* ------------------------------------------------------------------ who is where */
interface Wear { outfit: Outfit; cut: Float32Array }
interface Body { key: number; x: number; y: number; z: number; ex: number; ey: number; ez: number; kx: number; kz: number; heading: number; phase: number; amp: number; duty: number; fresh: boolean; outfit: Outfit; cut: Float32Array; extra: Piece[]; walkBack: number; walkSide: number; standFwd: number; standSide: number; dry: Wear; wet?: Wear }
const TRAIL = 14, STEP = 0.09, NONE: readonly Piece[] = [];
interface Party { stamp: number; weather: Weather; size: number; carry: string; heading: number; still: number; place: string; slots: number[]; trail: Float32Array; seen: number; bodies: Body[]; rider: number; mount: number; lane: number; pram: boolean; poncho: boolean; since: number }
/** Seconds a crowd takes to get its ponchos on or off, seconds a poncho stays on, how many parties may change in one frame, and ticks a second past which a shower is over before anybody could. */
const DONNING = 1.5, KEEP_ON = 6, CHANGES = 40, HASTE = 50;

const smooth = (t: number) => t * t * (3 - 2 * t), near = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** How people dressed this morning. */
function weatherAt(sim: Sim, tick: number): Weather {
  const s = sim.state, m = (((s.startMonth + tick / TICKS_PER_MONTH) % 12) + 12) % 12, winter = m >= 11 || m < 2, summer = m >= 5 && m < 8;
  if (s.climate === 'tropical') return 'warm';
  if (s.climate === 'arid') return winter ? 'mild' : 'warm';
  return winter ? 'cold' : summer ? 'warm' : 'mild';
}

/** Guests and staff, instanced. */
export class PeopleRenderer {
  parkPass=false;
  get carried(){return this.crowd?.carried;}
  private divers?:Divers;
  private sight?: PortraitSight;
  private crowd: Crowd | null = null; private figures: Figures | null = null; private cull: Culler | null = null; private far = false;
  private readonly parties = new Map<number, Party>(); private readonly crew = new Map<number, { stamp: number; weather: Weather; body: Body }>();
  private readonly taken = new Map<number, Set<number>>();
  onStage?:OnStage;
  /** The rain as the crowd has noticed it, on a clock that stops with the game. */
  private readonly rain = { on: false, clock: 0, from: 0, tick: -1, pace: 0, quiet: 0, left: 0, first: true };
  private stamp = 0; private last = -1; private rideAngle?: (id: number) => number;
  // Where everyone was drawn last, for picking: x, y, z, height, id (negative for staff).
  private marks: Float64Array = new Float64Array(5 * 256); private drawn = 0;
  private readonly at = { x: 0, y: 0, h: 0 };
  /** `footing` gives the height staff stand at, who go where there are no paths. */
  constructor(public scene: THREE.Scene, private shade: Shade | null = null, private footing: ((x: number, y: number) => number) | null = null) {}

  /** `cull` says who is in the picture and whether figures will do. Without it everybody is drawn in full. */
  sync(sim: Sim, alpha: number, time: number, cull: Culler | null = null, rideAngle?: (id: number) => number, sight?: PortraitSight): void {
    const dt = this.last < 0 ? 0 : clamp(time - this.last, 0, 0.1); this.last = time; this.stamp++; this.drawn = 0;
    this.rideAngle = rideAngle;
    this.sight = sight;
    this.watchSky(sim, dt);
    const crowd = this.crowd ??= new Crowd(this.scene, this.shade), figures = this.figures ??= new Figures(this.scene, this.shade);
    this.cull = cull; this.far = !!cull && cull.far; figures.level = this.far ? Math.max(1, cull!.level) : 0; figures.count = 0; crowd.begin(this.parkPass);
    for (const g of sim.state.guests) if (!g.journey || g.journey.car < 0) this.party(sim, g, alpha, time, dt);
    this.divers?.begin();
    for (const s of sim.state.staff) this.worker(sim, s, alpha, time, dt);
    for (const [id, p] of this.parties) if (p.stamp !== this.stamp) { this.leave(p); this.parties.delete(id); }
    for (const [id, c] of this.crew) if (c.stamp !== this.stamp) this.crew.delete(id);
    crowd.end(!cull || cull.close); figures.flush();
  }

  /** Clear a line of sight for photographs without moving staff or
   * changing any of the party's seats, strides or place in the queue. */
  private blocksPhoto(b: Body, y: number) {
    return this.sight && this.sight.opacity(b.x, y, b.z, .24, BODY.top * b.outfit.size + .19) < 1;
  }

  private newBody(key: number, outfit: Outfit): Body { const dry = { outfit, cut: tailor(outfit) }; return { key, x: 0, y: 0, z: 0, ex: 0, ey: 0, ez: 0, kx: 0, kz: 0, heading: 0, phase: hash2(key, 3) * 6.28, amp: 0, duty: 0.5, fresh: true, ...dry, dry, extra: [], walkBack: 0, walkSide: 0, standFwd: 0, standSide: 0 }; }
  private wear(b: Body, w: Wear): void { b.outfit = w.outfit; b.cut = w.cut; }
  private watchSky(sim: Sim, dt: number): void {
    const r = this.rain, on = weather(sim.state) === 'rain', tick = sim.state.tick, went = r.tick < 0 ? 0 : Math.max(0, tick - r.tick); r.tick = tick; r.left = CHANGES;
    r.quiet = went ? 0 : r.quiet + dt; if (r.quiet < 0.35) r.clock += dt; if (dt > 0) r.pace += (went / dt - r.pace) * near(3, dt);
    if (on !== r.on) { r.on = on; r.from = r.clock; }
    if (r.first) { r.first = false; r.from = -DONNING; r.left = Infinity; }      // a park opened in the rain has everybody dressed for it, even while it is paused
  }

  /* ---------------------------------------------------------------- guests */
  private dress(sim: Sim, g: GuestGroup): Party {
    let p = this.parties.get(g.id);
    if (p && p.size === g.members.length) return p;
    if (p) this.leave(p);
    const weather = weatherAt(sim, g.arrived), kids: number[] = [], grown: number[] = []; g.members.forEach((m, i) => (m.kind === 'child' ? kids : grown).push(i));
    const luck = hash2(g.id, 21), small = kids.length > 0 && g.members.some(m => m.kind === 'adult'), lift = small && luck < 0.44, pram = lift && luck < 0.2;      // one child in five rides in a stroller, one in four on somebody's shoulders
    p = { stamp: 0, weather, size: g.members.length, carry: '', heading: g.heading, still: 1, place: '', slots: [], trail: new Float32Array(TRAIL * 2), seen: -1, bodies: g.members.map((m, i) => this.newBody((g.id * 8 + i) | 0, guestOutfit(m, g.id, weather))), rider: lift ? kids[0] : -1, mount: lift ? g.members.findIndex(m => m.kind === 'adult') : -1, lane: (hash2(g.id, 22) - 0.5) * 0.08, pram, poncho: false, since: -KEEP_ON };
    // Two abreast on the move. In front of an exhibit: grown-ups in a row, children ahead of them.
    const afoot = [...grown, ...kids].filter(i => i !== p!.rider), J = (i: number, s: number) => (hash2(g.id * 8 + i, s) - 0.5) * 0.05;
    afoot.forEach((i, k) => { const b = p!.bodies[i], row = k >> 1, alone = k === afoot.length - 1 && k % 2 === 0; b.walkBack = row * 0.25 - 0.03 + J(i, 23); b.walkSide = (alone ? (row ? 0.04 : 0) : (k % 2 ? 1 : -1) * 0.106) + J(i, 24); });
    const line = (who: number[], fwd: number, gap: number) => who.forEach((i, k) => { const b = p!.bodies[i]; b.standFwd = fwd + J(i, 25); b.standSide = (k - (who.length - 1) / 2) * gap + J(i, 26); });
    const front = kids.filter(i => i !== p!.rider); line(grown, front.length ? -0.08 : 0, grown.length > 3 ? 0.18 : 0.21); line(front, 0.12, 0.17);
    if (p.rider >= 0) { const r = p.bodies[p.rider], m = p.bodies[p.mount]; r.walkBack = m.walkBack; r.walkSide = m.walkSide; r.standFwd = m.standFwd; r.standSide = m.standSide; }
    this.parties.set(g.id, p); return p;
  }
  /** Ponchos go on and come off party by party. Whoever sits, or stands under a roof, stays as they are. */
  private shelter(g: GuestGroup, p: Party, sim: Sim, x: number, y: number): void {
    const r = this.rain, here = p.seen >= 0; if (p.poncho === r.on || !r.left || g.state === 'rest' || g.state === 'use') return;
    if (r.on ? r.pace > HASTE : r.clock - p.since < KEEP_ON) return;
    if (here && r.clock - r.from < hash2(g.id, 83) * DONNING) return;
    const w = sim.state.world, t = clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1), b = sim.d.byId.building(sim.d.buildingAt[t]); if (b && !BUILDINGS[b.def].onPath || galleryAt(sim, t)) return;
    p.poncho = r.on; p.since = r.clock; r.left--; this.clothe(g, p);
  }
  /** Who holds an umbrella: a grown-up of the party that bought one, and in a big party now and then a second. */
  private holders(g: GuestGroup, p: Party): [number, number] {
    const grown = (from: number) => g.members.findIndex((m, i) => i >= from && m.kind !== 'child' && i !== p.mount), first = Math.max(0, grown(0));
    return [first, p.size >= 4 && hash2(g.id, 84) < 0.5 ? grown(first + 1) : -1];
  }
  private clothe(g: GuestGroup, p: Party): void {
    const [a, b2] = g.visit?.umbrella ? this.holders(g, p) : [-1, -1];
    p.bodies.forEach((b, i) => {
      const look = g.members[i].look | 0;
      // Nobody can see out from under one with a child on the shoulders, and the child up there holds on with bare hands.
      if (!p.poncho || i === a || i === b2 || i === p.rider || (i === p.mount && !p.pram) || !hasPoncho(look)) return this.wear(b, b.dry);
      if (!b.wet) { const outfit = rainwear(b.dry.outfit, look); b.wet = { outfit, cut: tailor(outfit) }; }
      this.wear(b, b.wet);
    });
  }
  /** What the party has picked up since. */
  private load(g: GuestGroup, p: Party, sim: Sim): void {
    const open = g.visit?.umbrella && g.state !== 'rest' && g.state !== 'use' && weather(sim.state) === 'rain';
    const key = g.carry + (open ? '+rain' : '') + (g.visit?.sunhat ? '+hat' : '');
    if (p.carry === key) return;
    const hatChange = p.carry.endsWith('+hat') !== !!g.visit?.sunhat;
    p.carry = key;
    const [adult, second] = this.holders(g, p);
    const kid = g.members.findIndex(m => m.kind === 'child'), child = kid >= 0 ? kid : 0;
    p.bodies.forEach((b, i) => {
      b.extra = [];
      if (i === adult && hatChange) {
        const outfit = guestOutfit(g.members[i], g.id, p.weather, !!g.visit?.sunhat);
        b.dry = { outfit, cut: tailor(outfit) }; b.wet = undefined; this.wear(b, b.dry);
      }
      if (open && i === adult && i !== p.mount) b.extra.push(umbrellaFor(g.id));
      else if (open && i === second) b.extra.push(umbrellaFor(g.id + 7919));
      else if (g.carry === 'balloon' && i === child) b.extra.push(balloonFor(g.id));
      else if (g.carry === 'food' && (i !== p.mount)) b.extra.push(foodFor(g.members[i].look | 0));
      else if (g.carry === 'souvenir' && i === (p.mount === 0 ? Math.min(1, p.size - 1) : 0)) b.extra.push(souvenirFor(g.id));
      if (p.pram && i === p.mount) { b.extra = [strollerFor(p.bodies[p.rider].outfit, g.id)]; return; }
      if (b.outfit.bag && g.carry !== 'food') b.extra.push(handbagFor(g.members[i].look | 0));
    });
    if (p.poncho) this.clothe(g, p);      // a new hat, or an umbrella, may change who needs one
  }
  /** Free seats for those of the party without one, looked for from a place of their own so that a house fills up all over. */
  private claim(p: Party, party: number, house: number, count: number): void {
    let set = this.taken.get(house); if (!set) this.taken.set(house, set = new Set()); if (set.size >= count) return;
    let k = Math.floor(hash2(party, house, 27) * count);
    for (let tries = 0; p.slots.length < p.size && tries < count; tries++, k = (k + 1) % count) if (!set.has(k)) { set.add(k); p.slots.push(k); }
  }
  private leave(p: Party): void { if (!p.slots.length) return; const set = this.taken.get(Number(p.place.split(':')[1])); if (set) for (const s of p.slots) set.delete(s); p.slots = []; }

  /** Point `back` tiles behind the party along the way it came, with the direction of travel there. */
  private trace(p: Party, x: number, y: number, back: number): void {
    const at = this.at; at.h = p.heading; at.x = x; at.y = y;
    if (back <= 0) { at.x -= Math.cos(p.heading) * back; at.y -= Math.sin(p.heading) * back; return; }
    let left = back, ax = x, ay = y;
    for (let i = 0; i < TRAIL; i++) {
      const k = ((p.seen - i) % TRAIL + TRAIL) % TRAIL, bx = p.trail[k * 2], by = p.trail[k * 2 + 1], d = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
      if (d > 1e-5) { const t = Math.min(1, left / d); if (d > 0.02) at.h = Math.atan2(ay - by, ax - bx); at.x = ax + (bx - ax) * t; at.y = ay + (by - ay) * t; if (d >= left) return; left -= d; }
      ax = bx; ay = by;
    }
  }
  /** Where somebody at (x, y), whose party is on the path at (px, py), is drawn so that nobody stands in the kerb or the flowers beside it. */
  private aside(w: World, px: number, py: number, x: number, y: number): [number, number] {
    const tx = Math.floor(x), ty = Math.floor(y), f = flowOn(w); if (f?.near[ty * w.w + tx]) return f.clear(x, y, 0.14);
    return w.path[ty * w.w + tx] ? [x, y] : [clamp(x, Math.floor(px) + 0.12, Math.floor(px) + 0.88), clamp(y, Math.floor(py) + 0.12, Math.floor(py) + 0.88)];
  }
  private level(sim: Sim, x: number, y: number): number { const w = sim.state.world, cx = clamp(Math.floor(x), 0, w.w - 1), cy = clamp(Math.floor(y), 0, w.h - 1); if(galleryAt(sim,cy*w.w+cx)||birdWalkAt(sim,cy*w.w+cx))return groundY(w,x,y)+PATH_RISE; const f = flowOn(w); return groundY(w, x, y) + ((f?.near[cy * w.w + cx] ? f.covers(x, y) : w.path[cy * w.w + cx]) ? PATH_RISE : 0); }

  private party(sim: Sim, g: GuestGroup, alpha: number, time: number, dt: number): void {
    const p = this.dress(sim, g), w = sim.state.world, n = p.size; if (!n) return; p.stamp = this.stamp;
    const x = g.px + (g.x - g.px) * alpha, y = g.py + (g.y - g.py) * alpha, afoot = Math.abs(g.x - g.px) + Math.abs(g.y - g.py) > 1e-4;
    const aisle=g.visit?.aisle;
    const venue=aisle&&(g.state==='use'||g.state==='wander')?sim.d.byId.building(aisle.venue):undefined;
    const theatre=venue?.def==='show_stadium'?venue:undefined;
    const inAudience=theatre&&theatre.id===this.sight?.audience;
    const clock=sim.state.tick-1+alpha;
    const onSteps=aisle?(aisle.leaving===undefined?clock-aisle.entered:
      Math.min(STAIRS,aisle.leaving-aisle.entered)-(clock-aisle.leaving)):STAIRS;
    // Those at the top of the big wheel are still in the picture when its foot is not, so whoever is in a building is looked for up to its roof.
    const roof = g.state === 'use' && g.goal.type === 'building' ? sim.d.byId.building(g.goal.id) : undefined, up = roof ? BUILDINGS[roof.def].height / 2 + 0.4 : 0;
    if (!inAudience && this.cull && !this.cull.sees(x, groundY(w, x, y) + up, y, this.cull.figureMargin + up)) {      // out of the picture: give up the seat and start afresh on the way back in
      if (p.place) { this.leave(p); p.place = ''; p.seen = -1; p.still = afoot ? 0 : 1; for (const b of p.bodies) b.fresh = true; } return;
    }
    this.shelter(g, p, sim, x, y); this.load(g, p, sim);
    // The trail lets the ones behind go round corners instead of across them.
    const k0 = ((p.seen % TRAIL) + TRAIL) % TRAIL, gone = p.seen < 0 ? 9 : Math.sqrt((x - p.trail[k0 * 2]) ** 2 + (y - p.trail[k0 * 2 + 1]) ** 2);
    if (gone > 1.6) { p.heading = g.heading; p.seen = TRAIL - 1; for (let i = 0; i < TRAIL; i++) { const b = (TRAIL - 1 - i) * STEP; p.trail[i * 2] = x - Math.cos(g.heading) * b; p.trail[i * 2 + 1] = y - Math.sin(g.heading) * b; } for (const b of p.bodies) b.fresh = true; }
    else if (gone > STEP) { p.seen++; if (p.seen > 1e6) p.seen = TRAIL + (p.seen % TRAIL); const k = p.seen % TRAIL; p.trail[k * 2] = x; p.trail[k * 2 + 1] = y; }
    p.heading += angDiff(p.heading, g.heading) * near(9, dt); p.still = clamp(p.still + (afoot ? -dt * 4 : dt * 3), 0, 1); const still = smooth(p.still);

    // Under a roof, on a deck, in a seat.
    let house: Building | undefined, seats: Spot[] | undefined, mode: 'open' | 'bench' | 'seat' | 'deck' | 'floor' = 'open', hidden = false;
    if(theatre){house=theatre;seats=SEATS.show_stadium;mode='seat';}
    else if (g.state === 'rest' && g.goal.type === 'building') { const b = sim.d.byId.building(g.goal.id); if (b?.def === 'bench') { house = b; mode = 'bench'; } else if (b && SEATS[b.def]) { house = b; seats = SEATS[b.def]; mode = 'seat'; } }
    else if (g.state === 'use' || g.state === 'view') {
      const id = sim.d.buildingAt[clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1)], b = id ? sim.d.byId.building(id) : undefined;
      if (b && !BUILDINGS[b.def].onPath) { house = b; seats = SEATS[b.def]; mode = seats ? 'seat' : BUILDINGS[b.def].role === 'view' && !screenedHut(b.def) ? 'deck' : 'floor'; hidden = !seats && INDOORS.has(b.def); }
    }
    if(house?.def==='cedar_terrace'&&!seatedAt(house,g)){seats=undefined;mode='floor';}
    const deck=house?.feeding?.deck,queue=deck?.queue.indexOf(g.id)??-1;
    const leader=deck?g.members.findIndex(m=>m.kind!=='child'):-1;
    const offering=queue===0&&deck?presenting(deck,clock):0;
    const place = house ? `${mode}:${house.id}` : 'open', changed = place !== p.place;
    // The simulation hands out the seats of these itself. Everywhere else it is first come, first served.
    const booked = !!house && (house.def === 'cedar_terrace' || !!theatre || !!g.visit && (isWatch(house.def) ||
      house.def === 'manta_gliders' && g.goal.id === house.id && g.visit.gliders?.length === n));
    if (changed) {
      this.leave(p); p.place = place;
      if(house?.def==='cedar_terrace'&&seats&&g.visit){
        // Party slots are saved by the queue, independent of culling or draw order.
        for(let k=0;k<Math.min(PLACES,n);k++)p.slots.push(g.visit.slot*PLACES+k);
      }
      else if(house&&isWatch(house.def)&&seats&&g.visit){
        for(let k=0;k<Math.min(WATCH_PLACES,n);k++)p.slots.push(g.visit.slot*WATCH_PLACES+k);
      }
      else if(house?.def==='manta_gliders'&&g.goal.id===house.id&&g.visit?.gliders?.length===n)
        p.slots=[...g.visit.gliders];
      else if(theatre&&aisle?.seats?.length===n) p.slots=[...aisle.seats];
      else if (theatre && seats) this.claim(p, g.id, theatre.id, seats.length);
    }
    // Whoever finds it full stands about inside, and looks again until a seat is free.
    const had = p.slots.length; if (house && seats && !booked && had < n) this.claim(p, g.id, house.id, seats.length);
    const D = house && BUILDINGS[house.def], spot = house && buildingSpot(sim, house.def, house.x, house.y, house.rot), a = spot ? spot.turn : 0, ca = Math.cos(a), sa = Math.sin(a), dirX = Math.cos(p.heading), dirZ = Math.sin(p.heading), paved = !house && w.path[clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1)] > 0;

    for (let q = 0; q < n; q++) {
      // The one on somebody's shoulders goes last, once there are shoulders to sit on.
      const i = p.rider < 0 ? q : q === n - 1 ? p.rider : q < p.rider ? q : q + 1, b = p.bodies[i], stands = mode === 'seat' && !booked && i >= p.slots.length;
      const riding = !deck && i === p.rider && (mode === 'seat' ? stands && p.mount >= p.slots.length : mode !== 'bench');
      let tx = x + dirX * b.standFwd - dirZ * b.standSide, tz = y + dirZ * b.standFwd + dirX * b.standSide, ty = 0, face = p.heading, seated = false;
      if (!house || !spot || !D) {
        if (still < 1) { this.trace(p, x, y, b.walkBack); const side = b.walkSide + p.lane, h = this.at.h, wx = this.at.x - Math.sin(h) * side, wz = this.at.y + Math.cos(h) * side; tx = wx + (tx - wx) * still; tz = wz + (tz - wz) * still; if (still < 0.5) face = h; }
        // Where the tiles of a path step to the side, the kerb cuts the corner, and so does everybody on it.
        if (paved) { const [kx, kz] = this.aside(w, x, y, tx, tz), e = b.fresh ? 1 : near(9, dt); b.kx += (kx - tx - b.kx) * e; b.kz += (kz - tz - b.kz) * e; tx += b.kx; tz += b.kz; }
        // Keep each member of a family inside the curved shell, even
        // as the leader turns at the doorway or faces a passing fish.
        const tube=(g.visit?.aviary?sim.d.byId.exhibit(g.goal.id)?.aviary:undefined)??galleryAt(sim,Math.floor(y)*w.w+Math.floor(x))??galleryAt(sim,Math.floor(tz)*w.w+Math.floor(tx));
        if(tube){
          if(galleryStride(w.w,tube)===1){
            const row=Math.floor(tube.from/w.w);
            tz=clamp(tz,row+.235,row+.765);
          }else{
            const col=tube.from%w.w;
            tx=clamp(tx,col+.235,col+.765);
          }
        }
        ty = this.level(sim, tx, tz);
        const walk=g.visit?.aviary&&sim.d.byId.exhibit(g.goal.id)?.aviary;
        if(walk?.raised)ty+=canopyHeight(w.w,walk,tx,tz);
      } else {
        let lx = 0, ly = 0, lz = 0, lh = 0; const beside = stands && D.w * D.d === 1;
        if(deck&&queue>=0){
          // Split the audience along the rail. Leave space at the stair
          // head and keep the adult with the branch in front.
          const seat=i===leader?0:i<leader?i+1:i;
          const ranks=queue?[-.545,-.784,-.117,-.348,-.658,-.777]:[.45,.764,.167,.803,.094,.51];
          lx=seat===0&&!queue?RAIL_X-(BODY.half-.002)*b.outfit.girth*b.outfit.size:ranks[seat%ranks.length];
          lz=seat<3?RAIL_Z:seat===5&&queue?.31:.031;
          const walk=clamp((sa*(x-spot.x)+ca*(y-spot.z)-.085)/.437,0,1);
          if(walk>0){lx=lx*(1-walk)+.345*walk;lz=.085+.438*walk;}
          ly=DECK_RISE*(1-walk)+.044*walk;
          lh=-Math.PI/2+(queue?.55:seat===0?0:lx>.49?-.2:.18);
        }else if (mode === 'bench') {
          const m = Math.min(3, n); seated = i < 3; lh = Math.PI / 2;
          if (seated) { lx = (i - (m - 1) / 2) * 0.262; ly = SEAT.y + 0.04; lz = SEAT.z - 0.01; } else { lx = i % 2 ? 0.52 : -0.52; lz = 0.12; }
        } else if (mode === 'seat' && !stands) {
          const slot=p.slots[i], waiting=house.def==='manta_gliders'&&slot<0;
          const seat=waiting?GLIDER_RAILS[-1-slot]:seats![slot];
          if(!seat)continue;
          const walking=theatre&&seatApproach(slot,onSteps,i,aisle?.leaving!==undefined);
          if(walking)({x:lx,y:ly,z:lz,heading:lh}=walking);
          else {
            ({ x: lx, y: ly, z: lz, heading: lh, sit: seated }=seat);
            if(seated)ly+=.036;
          }
          const spin = this.rideAngle?.(house.id) ?? 0;
          if ((house.def === 'manta_gliders'&&!waiting) || house.def === 'carousel' || house.def === 'turtle_twirl' || house.def === 'wildlife_express' || house.def === 'swan_lake' || house.def === 'bee_flight' || house.def === 'balloon_safari') {
            const c = Math.cos(spin), v = Math.sin(spin), ox = lx;
            lx = c * ox + v * lz; lz = -v * ox + c * lz; lh -= spin;
          } else if (house.def === 'ferris_wheel') {
            const car = p.slots[i] >> 1, [x, y] = hub(car, spin), [x0, y0] = hub(car, 0);
            lx += x - x0; ly += y - y0;
          }
        } else {
          // There is no room to stand on the tile of a picnic table. Those left over wait in front of it, where the party came up.
          const dx = tx - spot.x, dz = tz - spot.z, deck = mode === 'deck', ex = D.w / 2 - (beside ? 0 : 0.2); lx = clamp(ca * dx - sa * dz, -ex, ex); lz = clamp(sa * dx + ca * dz, -D.d / 2 + 0.2, deck ? 0.34 : D.d / 2 + (beside ? 0.5 : -0.2)); ly = deck ? DECK_Y : house.def==='cedar_terrace'?BOARD_TOP:0.036; lh = p.heading + a;
        }
        tx = spot.x + ca * lx + sa * lz; tz = spot.z - sa * lx + ca * lz; ty = spot.y + ly; face = lh - a;
        if (beside || mode === 'bench' && !seated) ty = this.level(sim, tx, tz);
      }
      if (seated) ty -= BODY.hip * b.outfit.size;
      // A time jump can skip the entire walk up the steps. Never blend a
      // reserved party from the path through the floor during a handoff.
      if(deck&&changed&&offering>0)b.fresh=true;
      if (b.fresh||theatre&&changed) { b.heading = face; b.ex = b.ey = b.ez = 0; } else if (changed || seats && !booked && i >= had && !stands) { b.ex = b.x - tx; b.ey = b.y - ty; b.ez = b.z - tz; }
      const settle = Math.exp(-dt * 4.5); b.ex *= settle; b.ey *= settle; b.ez *= settle;
      const nx = tx + b.ex, ny = ty + b.ey, nz = tz + b.ez, v = dt > 0 && !b.fresh ? Math.min(24, Math.sqrt((nx - b.x) ** 2 + (nz - b.z) ** 2) / dt) : 0;
      b.y = b.fresh ? ny : b.y + (ny - b.y) * near(16, dt); b.x = nx; b.z = nz; b.fresh = false;
      b.heading += angDiff(b.heading, face) * near(8, dt);
      if (hidden || (riding && p.pram)) continue;      // whoever is in the stroller is drawn with it
      this.stride(b, seated || riding ? 0 : v, dt);
      if (this.far) {
        if (riding && p.pram) continue; const m = p.bodies[p.mount], top = riding ? (BODY.hip + BODY.shoulder + 0.022) * m.outfit.size - BODY.hip * b.outfit.size : 0; if (riding) { b.x = m.x; b.z = m.z; b.y = m.y; b.heading = m.heading; }
        this.figure(b, b.y + top, seated ? 1.5 : riding ? 1.2 : 0, g.state === 'flee' ? 2.4 : 0); this.mark(b.x, b.y + top, b.z, BODY.top * b.outfit.size, g.id); continue;
      }
      rest(); if (b.amp > 0.01) walk(b.phase, b.amp, b.duty);
      const o = b.outfit; let y0 = b.y, tool: Piece | null = null;
      if (riding) {
        const m = p.bodies[p.mount], mo = m.outfit; b.x = m.x - Math.cos(m.heading) * 0.02; b.z = m.z - Math.sin(m.heading) * 0.02; b.heading = m.heading; b.y = m.y; y0 = m.y + (BODY.hip + BODY.shoulder + 0.022) * mo.size - BODY.hip * o.size;
        P.legL = P.legR = 1.2; P.kneeL = P.kneeR = 1.05; P.spread = 0.16; P.skirt = 0.6; const wave = g.state === 'view' && hash2(b.key, Math.floor(time / 3)) < 0.4; reach(P.L, 1, 1.05, 0, 0.35, true); reach(P.R, 1, wave ? 2.5 + Math.sin(time * 9) * 0.25 : 1.05, wave ? 0.2 : 0, wave ? 0 : -0.35, !wave); P.look = Math.sin(time * 0.6 + b.phase) * 0.3;
      } else if (seated) {
        sit(); P.look = Math.sin(time * 0.45 + b.key) * 0.5; P.nod = -0.06;
        if(house?.show?.until)audiencePose(sim,house.show,b,b.y+BODY.top*o.size*.89,!b.extra.length,alpha,this.onStage);
      }
      else if(deck&&queue>=0){
        P.nod=.14+.07*Math.cos(time*.82+i);
        if(i===leader&&offering>0){
          // Fit the hand to the common feeding height for different adult
          // statures. The right-hand joint then carries the actual twig.
          const dy=(LEAF_Y-DECK_RISE)/o.size-(BODY.hip+BODY.shoulder-.006)-.009;
          const swing=Math.acos(clamp(-dy/.121,-.98,.98));
          P.lean=-o.stoop;
          reach(P.R,1,.87+offering*(swing-.87),0,0,false);
          reach(P.L,1,.51+.47*offering,.08,0,true);
          P.nod=.018;
          if(deck.phase==='offering'||clock<deck.since)tool=TWIG;
        }
      }else tool = this.linger(g, p, b, i, time);
      const extra = deck || p.pram && i === p.mount && (seated || mode === 'seat' && !booked && p.rider < p.slots.length) ? NONE : b.extra; this.hold(b, time, extra);
      if (!inAudience&&this.blocksPhoto(b, y0)) continue;
      this.crowd!.add(o, b.x, y0, b.z, b.heading, extra, tool); this.shadow(b, y0); this.mark(b.x, y0, b.z, BODY.top * o.size, g.id);
    }
  }

  /** Steps from the ground actually covered. Up to a point people walk faster by longer and quicker steps. Past it they run: each foot is down only for as long as the leg can reach, and the rest of the way is flown. */
  private stride(b: Body, v: number, dt: number): void {
    const want = v < 0.05 ? 0 : clamp(0.27 + v * 0.22, 0, 0.62); b.amp += (want - b.amp) * near(10, dt); if (v < 0.05) return;
    const reach = 2 * BODY.hip * b.outfit.size * Math.sin(Math.max(0.3, b.amp)), beat = Math.min(v / (reach * 2), (1.9 + 0.45 * Math.min(2.5, v) + 0.02 * Math.min(20, v)) / Math.sqrt(b.outfit.size));
    b.duty = Math.min(0.5, (beat * reach) / v); b.phase = (b.phase + beat * Math.PI * 2 * dt) % (Math.PI * 2);
  }
  /** What people do with themselves while standing about. */
  private linger(g: GuestGroup, p: Party, b: Body, i: number, time: number): Piece | null {
    const calm = 1 - clamp(b.amp * 4, 0, 1), k = b.key, child = g.members[i].kind === 'child';
    if (g.state === 'flee') { reach(P.L, 1, 2.5 + Math.sin(time * 11 + k) * 0.3, 0.35, 0, false); reach(P.R, 1, 2.5 + Math.cos(time * 12 + k) * 0.3, 0.35, 0, false); P.lean = 0.16; return null; }
    P.look = Math.sin(time * 0.5 + b.phase * 3 + k) * 0.32 * calm; P.lean += Math.sin(time * 0.8 + k) * 0.015 * calm;
    if (i === p.mount) { if (p.pram) { reach(P.L, 1, 0.42, -0.04, 0, true); reach(P.R, 1, 0.42, -0.04, 0, true); P.lean += 0.05; } else { reach(P.L, 1, 0.95, -0.05, 0.25, true); reach(P.R, 1, 0.95, -0.05, -0.25, true); } return null; }
    const free = !b.extra.some(e => e.joint === JOINT.handR);
    if(free&&i===0&&g.visit?.bottle&&g.state!=='view'){
      const sip=calm*Math.max(0,Math.sin(time*1.6+b.key));
      reach(P.R,1,.42+1.25*sip,0,.08+.38*sip,true);P.tipR=-1.28*sip;P.nod=-.16*sip;
      return TOOL.bottle;
    }
    if (calm < 0.5) { if (child && g.thoughtTone > 0 && hash2(k, Math.floor(time / 2), 35) < 0.3) { P.drop -= Math.abs(Math.sin(time * 9)) * 0.03; if (free) reach(P.R, 1, 2.3, 0.4, 0, false); } return null; }      // a skip and a hop on a good day
    // Turns of four and a half seconds, eased in and out: point it out, take the picture, wave, cheer, jump up and down.
    const t = time / 4.5 + hash2(k, 29), turn = Math.floor(t), f = t - turn, w = smooth(clamp(Math.min(f, 1 - f) * 7, 0, 1)) * calm, roll = hash2(k, turn, 30), glad = g.thoughtTone > 0;
    if (g.state !== 'view') { if (hash2(k, 28) < 0.25) reach(P.L, calm, -0.25, 0.5, -1.1, true); else if (free && roll < 0.12) { reach(P.R, w, 2.5 + Math.sin(time * 8) * 0.28, 0.25, 0, false); P.look *= 1 - w; } return null; }   // hand on hip, or a wave to somebody
    if (free && roll < 0.24) { reach(P.R, w, 1.62 + Math.sin(time * 2.2) * 0.05, -0.1, 0, false); P.look *= 1 - w; P.lean += 0.05 * w; }
    else if (free && b.outfit.camera && roll < 0.6) { reach(P.R, w, 1.72, 0, 0.5, true); reach(P.L, w, 1.72, 0, -0.5, true); P.look *= 1 - w; P.nod = 0; return w > 0.6 ? CAMERA : null; }
    else if (child && g.thoughtTone >= 0 && roll > 0.5) { P.drop = -Math.abs(Math.sin(time * 7)) * 0.075 * w; reach(P.L, w, 1.9, 0.5, 0, false); if (free) reach(P.R, w, 1.9, 0.5, 0, false); }
    else if (!child && glad && roll > 0.8) { const up = 2.55 + Math.sin(time * 9 + k) * 0.22; P.drop = -Math.abs(Math.sin(time * 6)) * 0.03 * w; reach(P.L, w, up, 0.35, 0, false); if (free) reach(P.R, w, up, 0.35, 0, false); }      // hooray
    else if (free && roll > 0.68 && roll < 0.8) { reach(P.R, w, 2.5 + Math.sin(time * 8) * 0.28, 0.25, 0, false); P.look *= 1 - w; }
    else if (!child && roll > 0.9) { reach(P.L, w, 0.55, 0, 0.7, true); if (free) reach(P.R, w, 0.55, 0, -0.7, true); }        // arms folded
    return null;
  }
  /** Arms adjust to whatever is in the hand. */
  private hold(b: Body, time: number, extra: readonly Piece[] = b.extra): void {
    for (const e of extra) {
      if (e.part === 'umbrella') { reach(P.R, 1, 1.04, 0.05, 0, false); P.tipR = 0.14; }
      else if (e.part === 'balloon') { reach(P.R, 1, 0.85, 0.1, 0, false); P.tipR = b.amp * 0.5 + Math.sin(time * 1.3 + b.key) * 0.09; }
      else if (e.part === 'food' || e.part === 'cup') { const bite = hash2(b.key, Math.floor(time / 2.4), 33) < 0.35 ? smooth(clamp(Math.sin((time / 2.4 % 1) * Math.PI) * 1.6, 0, 1)) : 0; reach(P.R, 1, 0.45 + bite * 0.95, 0, 0.25 + bite * 0.35, true); }
      else if (e.part === 'plush') reach(P.R, 1, 0.62, -0.02, 0.35, true);
      else if (e.joint === JOINT.ground) continue;
      else if (e.joint === JOINT.handL && P.legL < 1.4) { reach(P.L, 1, 0.12, 0.12, 0, true); }
      else P.R.swing *= 0.4;
    }
  }

  /* ---------------------------------------------------------------- staff */
  private worker(sim: Sim, s: Staff, alpha: number, time: number, dt: number): void {
    const weather = weatherAt(sim, sim.state.tick); let c = this.crew.get(s.id);
    if (!c) this.crew.set(s.id, c = { stamp: 0, weather, body: this.newBody(s.id * 8 + 7, staffOutfit(s.role, s.id, weather)) });
    if (c.weather !== weather) { c.weather = weather; c.body.outfit = staffOutfit(s.role, s.id, weather); c.body.cut = tailor(c.body.outfit); }
    c.stamp = this.stamp;
    if(s.dive&&s.dive.tiles.length){
      const b=c.body,d=divePose(sim.state.world,s.dive,sim.state.tick-1+alpha,depthAt(sim,s.dive.tiles[0]));
      b.heading=b.fresh?s.heading:b.heading+angDiff(b.heading,s.heading)*near(11,dt);
      b.x=d.x;b.z=d.y;b.y=groundY(sim.state.world,b.x,b.z)+d.depth-.23;b.fresh=false;
      if(this.cull&&!this.cull.sees(b.x,b.y,b.z,1))return;
      if(this.blocksPhoto(b,b.y))return;
      (this.divers??=new Divers(this.scene)).show(sim,s,b.heading,alpha);
      this.mark(b.x,b.y,b.z,.5,-s.id);
      return;
    }
    const u = s.px + (s.x - s.px) * alpha, f = s.py + (s.y - s.py) * alpha;
    const [x, z] = flowOn(sim.state.world)?.fences?.at(u, f) ?? [u, f];
    const b = c.body, y = this.footing ? this.footing(x, z) : this.level(sim, x, z), v = dt > 0 && !b.fresh ? Math.min(24, Math.hypot(x - b.x, z - b.z) / dt) : 0;
    b.y = b.fresh ? y : b.y + (y - b.y) * near(16, dt); if (b.fresh) b.heading = s.heading; b.x = x; b.z = z; b.fresh = false; b.heading += angDiff(b.heading, s.heading) * near(9, dt);
    this.stride(b, v, dt); if (this.cull && !this.cull.sees(b.x, b.y, b.z, this.cull.figureMargin)) { b.fresh = true; return; }
    if (this.blocksPhoto(b,b.y)) return;
    if (this.far) { this.figure(b, b.y, 0, s.state === 'work' ? 0.7 : 0); this.mark(b.x, b.y, b.z, BODY.top * b.outfit.size, -s.id); return; }
    rest(); if (b.amp > 0.01) walk(b.phase, b.amp, b.duty); if (b.amp < 0.05) { P.look = Math.sin(time * 0.6 + b.key) * 0.35; P.lean += Math.sin(time * 0.8 + b.key) * 0.012; }
    const tool = this.labour(s, time);
    const mucking = s.role === 'keeper' && s.task.type === 'clean' && !s.duty?.ladder;
    this.crowd!.add(b.outfit, b.x, b.y, b.z, b.heading, mucking ? (s.state === 'work' ? BARROW_BY : BARROW) : b.extra, tool); this.shadow(b, b.y); this.mark(b.x, b.y, b.z, BODY.top * b.outfit.size, -s.id);
  }
  private labour(s: Staff, time: number): Piece | null {
    const job = s.state === 'work' ? s.task.type : 'none', beat = Math.sin(time * 5 + s.id), stoopDown = (w: number) => { P.drop = 0.08 * w; P.legL = P.legR = 1.1 * w; P.kneeL = P.kneeR = 1.9 * w; P.legR -= 0.5 * w; P.lean = 0.42 * w; P.skirt = 0.35 * w; };
    const sweep = () => { P.lean = 0.2; P.twist = beat * 0.18; reach(P.R, 1, 0.35, 0, 0.35, true); reach(P.L, 1, 0.75, 0, -0.75, true); P.tipR = 0.5 + beat * 0.16; P.itemSpin = beat * 0.3; return TOOL.broom; };
    if(s.role==='paleontologist'){
      if(job==='prepare'||job==='observe'){
        const write=job==='prepare'||Math.sin(time*1.7+s.id)>.09;
        P.lean=write?.22:.035;P.look=write?.05:.21*Math.sin(time*1.9+s.id);
        reach(P.R,1,.89,0,.04,true);
        if(write)reach(P.L,1,.96+.09*beat,0,-.69+beat*.12,true);
        P.tipR=.14;
      }else reach(P.R,1,.52,0,.16,true);
      return TOOL.notes;
    }
    if (s.role === 'keeper' && s.task.type === 'clean') {
      if (job !== 'clean') { reach(P.L, 1, 0.8, 0, -0.1, true); reach(P.R, 1, 0.8, 0, 0.1, true); P.lean = 0.1; return null; }      // both hands on the barrow
      // Down into the heap, up, and over to the side.
      const dig = Math.sin(time * 4 + s.id), up = Math.max(0, dig); P.lean = 0.42 - up * 0.26; P.twist = -0.75 * up; P.kneeL = P.kneeR = 0.35 - up * 0.2; P.legL = P.legR = 0.18; P.drop = 0.012; reach(P.R, 1, 0.55 + up * 0.35, 0, 0.3, true); reach(P.L, 1, 0.95 + up * 0.25, 0, -0.55, true); P.tipR = 0.72 + up * 0.5; return TOOL.shovel;
    }
    if (job === 'sweep' || job === 'clean') return sweep();
    let tool = s.role === 'groundskeeper' ? TOOL.broom : s.role === 'vet' ? TOOL.case : s.role === 'educator' ? TOOL.flag : s.role === 'aquarist' ? TOOL.pail : TOOL.bucket;
    if (job === 'feed') { P.lean = 0.24; reach(P.R, 1, 1.15 + beat * 0.12, 0, 0.1, false); reach(P.L, 1, 0.9, 0, -0.4, true); P.tipR = -0.95 + beat * 0.2; }
    else if (job === 'heal') { stoopDown(1); reach(P.L, 1, 0.75 + beat * 0.12, 0, -0.2, true); reach(P.R, 1, 0.55, 0, 0.2, true); }
    else if (job === 'repair') { stoopDown(0.6); reach(P.R, 1, 1.35 + beat * 0.55, 0, 0.1, false); reach(P.L, 1, 1.0, 0, -0.2, true); P.tipR = -0.9; tool = TOOL.hammer; }
    else if (job === 'talk') { reach(P.R, 1, 1.25, 0.1, 0.2, true); P.tipR = -0.1 + Math.sin(time * 2.4 + s.id) * 0.12; reach(P.L, 1, 1.25 + Math.sin(time * 1.7 + s.id) * 0.45, 0.35, 0, false); P.look = Math.sin(time * 0.7) * 0.3; }
    else if (job === 'capture') { P.lean = 0.12; reach(P.L, 1, 1.4, 0.1, 0, false); reach(P.R, 1, 1.4, 0.1, 0, false); }
    else if (job === 'filter' || job === 'empty') { P.lean = 0.34; reach(P.L, 1, 0.95 + beat * 0.2, 0, -0.15, true); reach(P.R, 1, 0.95 - beat * 0.2, 0, 0.15, true); if (s.role === 'groundskeeper') tool = TOOL.bucket; }
    else if (s.role === 'groundskeeper') { reach(P.R, 1, 0.3, 0.2, -0.6, true); P.tipR = 0.06; }
    else if (s.role === 'educator') { reach(P.R, 1, 0.95, 0, 0.15, true); P.tipR = Math.sin(time * 1.6 + s.id) * 0.06; }
    else P.R.swing *= 0.35;
    return tool;
  }

  /* ---------------------------------------------------------------- output */
  /** The whole person in one piece. A balloon is worth drawing at any distance. */
  private figure(b: Body, y: number, seat: number, raise: number): void {
    this.figures!.add(b.x, y, b.z, b.heading, seat ? 0 : Math.sin(b.phase) * b.amp, seat, raise, b.outfit.size, b.cut);
    if (b.extra.some(e => e.part === 'balloon' || e.part === 'stroller' || e.part === 'umbrella')) { rest(); P.R.swing = 0.85; P.R.out = 0.1; this.crowd!.add(b.outfit, b.x, y, b.z, b.heading, b.extra, null, false); }
  }
  /** What a jointed person throws on the ground, read back from the pose. */
  private shadow(b: Body, y: number): void { this.figures!.add(b.x, y - P.drop * b.outfit.size, b.z, b.heading, (P.legR - P.legL) / 2, Math.min(P.legL, P.legR) > 0.9 ? 1.4 : 0, P.R.swing > 1.2 ? P.R.swing * 0.5 : 0, b.outfit.size, b.cut); }
  private mark(x: number, y: number, z: number, h: number, id: number): void {
    if ((this.drawn + 1) * 5 > this.marks.length) { const m = new Float64Array(this.marks.length * 2); m.set(this.marks); this.marks = m; }
    const i = this.drawn++ * 5, m = this.marks; m[i] = x; m[i + 1] = y; m[i + 2] = z; m[i + 3] = h; m[i + 4] = id;
  }
  /** A dark patch under everybody drawn, for the picture without shadows. */
  ground(out: Blobs, dark: number): void { for (let k = 0; k < this.drawn; k++) { const i = k * 5, m = this.marks, r = m[i + 3] * 0.26; out.add(m[i], m[i + 1], m[i + 2], 0, r, r, dark); } }
  /** Nearest person to a ray, or null. */
  pick(ray: THREE.Ray): { type: 'guest' | 'staff'; id: number; distance: number } | null {
    const lo = new THREE.Vector3(), hi = new THREE.Vector3(), on = new THREE.Vector3(), m = this.marks, R = 0.115; let best: { type: 'guest' | 'staff'; id: number; distance: number } | null = null;
    for (let k = 0; k < this.drawn; k++) {
      const i = k * 5; lo.set(m[i], m[i + 1] + 0.05, m[i + 2]); hi.set(m[i], m[i + 1] + m[i + 3] - 0.05, m[i + 2]);
      if (ray.distanceSqToSegment(lo, hi, on) > R * R) continue;
      const d = Math.max(0, on.distanceTo(ray.origin) - R); if (!best || d < best.distance) best = { type: m[i + 4] < 0 ? 'staff' : 'guest', id: Math.abs(m[i + 4]), distance: d };
    }
    return best;
  }
  /** One person standing on y=0 facing roughly +x, tools in hand, as a plain mesh with its colours baked in. */
  portraitModel(role: StaffRole | 'guest', who: GuestMember = { kind: 'adult', look: 41 }, party = 3): THREE.Object3D {
    const guest = role === 'guest', o = guest ? guestOutfit(who, party, 'warm') : staffOutfit(role, { keeper: 3, aquarist: 8, paleontologist: 17, vet: 21, groundskeeper: 14, educator: 5 }[role], 'warm');
    rest(); P.look = 0.12; P.legL = 0.08; P.legR = -0.06; let tool: Piece | null = null;
    if (guest) reach(P.R, 1, 0.5, 0.1, 0, false);
    else tool = this.labour({ role, id: 1, state: 'idle', task: { type: 'none', id: 0, tile: -1 } } as unknown as Staff, 0);
    build(o, 0, 0, 0, 0.5);
    const pos: number[] = [], col: number[] = [], bare = new Map<PartId, THREE.BufferGeometry>();
    for (const e of [...o.pieces, ...(tool ? [tool] : [])]) {
      const id: PartId = e.part === 'arm' && (e.joint === JOINT.armL ? P.L.bent : P.R.bent) ? 'armBent' : e.part; let g = bare.get(id); if (!g) bare.set(id, g = PARTS[id]());
      const q = g.attributes.position, c = g.attributes.color, m = g.attributes.aMask, f = e.joint * 12;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), y = q.getY(i), z = q.getZ(i); for (let j = 0; j < 3; j++) pos.push(F[f + 9 + j] + F[f + j] * x + F[f + 3 + j] * y + F[f + 6 + j] * z);
        const slot = m.getX(i) ? 0 : m.getY(i) ? 3 : m.getZ(i) ? 6 : -1; for (let j = 0; j < 3; j++) col.push(c.getComponent(i, j) * (slot < 0 ? 1 : e.dye[slot + j]));
      }
    }
    for (const g of bare.values()) g.dispose();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.paper ??= modelMaterial()), group = new THREE.Group(); mesh.castShadow = true; group.add(mesh); return group;
  }
  private paper: THREE.Material | null = null;
  dispose(): void { this.divers?.dispose();this.divers=undefined;this.crowd?.dispose(); this.crowd = null; this.figures?.dispose(); this.figures = null; this.paper?.dispose(); this.paper = null; this.parties.clear(); this.crew.clear(); this.taken.clear(); this.drawn = 0; }
}
