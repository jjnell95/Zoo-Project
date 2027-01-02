import { riverLeg } from './animals-croc-motion.ts';
import type { ClamMeal } from '../core/clams.ts';
import { haulPose, onBeach, probeClam, type Hauler } from './animals-pinnipeds.ts';
import type { Ambush } from '../core/bottom-hunt.ts';
import type { ReefContact } from '../sim/reef-contact.ts';
import type { CurrentPose } from '../core/currents.ts';
import type { ShellMotion, RaftMotion } from '../core/otter.ts';
import type { TwigPose } from './animals-lodge.ts';
import { treadAt } from './animals-tread.ts';
import { pondPose, type PondPose } from './animals-dabble.ts';
import { groundRoll, restOnSlope } from './animals-roll.ts';
import type { Hunt, ReefMotion, StationMotion } from '../core/reef-life.ts';
// The animator: turns what an animal is doing into joint angles. Nothing here is keyframed.
// Two layers. Posture is a handful of numbers (how low, how pitched, where the neck points) that ease from act to act.
// On top run the cycles: footfalls, breathing, ears, tail. Feet are placed on the ground and the legs solved to meet
// them, so a crouch, a slope or a trot needs no poses of its own.
import * as THREE from 'three';
import type { Dust, Wallow } from '../core/wallow.ts';
import type { Bank } from './animals-bank.ts';
import type { Meal } from './animals-meal.ts';
import type { LedgePose } from '../core/ledge.ts';
import type { Tending } from '../core/grooming.ts';
import { tend, tendingHand, type Coat } from './animals-grooming.ts';
import type { Dive } from '../core/dive.ts';
import type { Chase } from '../core/lure.ts';
import type { Fishing } from '../core/fishing.ts';
import type { Foraging } from '../core/enrichment.ts';
import { balance, quadruped } from './animals-balance.ts';
import { weld } from './animals-weld.ts';
import { padJoint, type Binding } from './animals-skin.ts';
import type { Footing } from './animals-contact.ts';
import { aloft, clinging, cupHand, limbsOf, reach, type Hold } from './animals-climbing.ts';
import type { AnimalAct } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { RigBuilder, meshKey, partGeometry, type Leg, type Part, type V2, type V3, type Variant } from './animals-rig.ts';

export type Gait = 'lateral' | 'pacing' | 'diagonal' | 'trot' | 'gallop' | 'bound' | 'amble' | 'biped' | 'sprint' | 'waddle' | 'hop' | 'sprawl';
/** Contact times over one stride for [right fore, left fore, right hind, left hind], share of the stride on the ground, stride in leg lengths, lift in leg lengths, bounce, pitch. */
const GAITS: Record<Gait, { at: [number, number, number, number]; duty: number; stride: number; lift: number; bounce: number; pitch: number }> = {
  lateral: { at: [0.75, 0.25, 0.5, 0], duty: 0.63, stride: 1.35, lift: 0.13, bounce: 0.012, pitch: 0.012 },
  pacing: { at: [0.6, 0.1, 0.5, 0], duty: 0.6, stride: 1.4, lift: 0.12, bounce: 0.014, pitch: 0.02 },      // both legs of a side nearly together
  diagonal: { at: [0.25, 0.75, 0.5, 0], duty: 0.62, stride: 1.4, lift: 0.12, bounce: 0.014, pitch: 0.012 },
  trot: { at: [0, 0.5, 0.5, 0], duty: 0.46, stride: 2.2, lift: 0.22, bounce: 0.045, pitch: 0.01 },
  gallop: { at: [0.5, 0.38, 0.1, 0], duty: 0.29, stride: 3.9, lift: 0.3, bounce: 0.07, pitch: 0.12 },
  bound: { at: [0.52, 0.44, 0.06, 0], duty: 0.27, stride: 4.8, lift: 0.3, bounce: 0.12, pitch: 0.2 },
  amble: { at: [0.75, 0.25, 0.5, 0], duty: 0.5, stride: 1.9, lift: 0.16, bounce: 0.02, pitch: 0.02 },        // elephants never leave the ground
  biped: { at: [0.5, 0, 0.5, 0], duty: 0.6, stride: 1.5, lift: 0.2, bounce: 0.02, pitch: 0 },
  sprint: { at: [0.5, 0, 0.5, 0], duty: 0.38, stride: 2.7, lift: 0.34, bounce: 0.05, pitch: 0 },
  waddle: { at: [0.5, 0, 0.5, 0], duty: 0.58, stride: 0.95, lift: 0.16, bounce: 0.01, pitch: 0 },
  hop: { at: [0, 0, 0, 0], duty: 0.36, stride: 2.6, lift: 0.3, bounce: 0.3, pitch: 0.1 },
  sprawl: { at: [0.06, 0.56, 0.5, 0], duty: 0.6, stride: 1.9, lift: 0.22, bounce: 0.01, pitch: 0 },
};

/** Life in a tank. The animal is drawn stretched out, along y=0, and has no legs to walk on. */
export interface Swim {
  restOnLimbs?:boolean;                     // long arms reach farther down than the belly
  flippers?: boolean;                       // turtle front flippers flex around the wrist
  haul?: Hauler;                             // gait and flipper placement on a natural bank
  axis: 'side' | 'up' | 'none';              // the plane its body waves in: fish sideways, whales up and down
  amp: number;                               // swing of each tail joint at cruising speed, radians
  stride: number;                            // body lengths covered by one stroke
  idle: number;                              // strokes a second when it hangs still
  limber: number;                            // how far it curls into a turn, radians over the whole body
  ride: number | null;                       // where y=0 lies above the surface when it comes up, in drawing metres. null has gills and stays under
  leap: number;                              // rise and fall as it breathes on the move, body lengths
  back?: boolean;                            // turns over at the surface and lives there on its back
}
/** How a species carries itself. Everything has a sensible default, so a new species states only what is unusual. */
export interface Plan {
  inertia?: number;                          // dinosaurs: how much the neck and tail lag the stride
  serpentine?: boolean;                     // a continuous chain from snout to tail, driven by distance on the ground
  walk: Gait; run: Gait;
  stride: number; lift: number;              // multipliers on the gait table
  eat: 'graze' | 'browse' | 'gnaw' | 'hold' | 'peck' | 'filter' | 'trunk' | 'rear';   // rear: stands up on its hind legs to pull branches down
  peck?:[lean:number,crouch:number,neck:number,bill:number]; // bow from the hips and ankles to reach the tray
  drink: 'reach' | 'splay' | 'trunk' | 'peck';
  softTrunk?: boolean;                        // continuous rings across the trunk joints
  sleep: ('sternal' | 'side' | 'curl' | 'stand' | 'tuck' | 'stork' | 'prone' | 'huddle')[];   // one is picked each time it settles. huddle: sitting up with the head on the chest and the hands in the lap, tuck: bill under the wing, stork: the same on one leg
  levelPaws?:boolean;                         // pads flex at the wrist while lying chest down
  flexRun?:number;                            // bend of the waist during a double suspension gallop
  foldHock?: boolean;                          // a sitting canid plants all four paws
  sit: 'sternal' | 'dog' | 'upright' | 'squat' | 'haunch' | 'perch';      // squat: upright with the knees drawn up, as monkeys sit
  neckW: number[];                           // how a bend is shared along the neck, base first
  neckMax: number;                           // furthest the neck will drop, radians
  headDown: number;                          // extra tuck of the head when the mouth is on the ground
  stoop: [number, number];                   // how far fore and hind quarters go down with it, 0..1: warthogs kneel, kangaroos crouch
  walkNeck: number; runNeck: number; browse: number;
  tail: 'swish' | 'sway' | 'counter' | 'still';
  tailRest: number; tailRun: number;         // raise in radians, per whole tail
  tailUp: number;                            // how much it is willing to raise and lower it for show, 0 stiff .. 1 expressive
  bob: number;                               // birds: how far the head is thrown forward each step, radians at the neck
  tilt: number;                              // 0 stays upright on a slope, 1 follows it
  waterline: number;                         // height of the surface on the floating body, 0 belly .. 1 back
  swimPitch: number;
  croc?:boolean;                            // low axial swimmer, independent fore and hind contacts
  bottomWalker?: V3;                         // nostrils of a hippo, in standing coordinates
  wade: boolean;                             // long legs: walks through ponds instead of swimming them
  rear: number;                              // body angle when sitting or feeding upright
  upright: number;                           // body angle when a four-footed walker runs on its hind legs, 0 = it never does
  chest?: V3;                                // knuckle target on the chest for alternating beats
  cane?: V3;                                 // the lower paw on a bamboo shoot, opposite the one by the mouth
  hand: V3 | null;                           // where the right hand goes to feed, in standing coordinates
  look: number;                              // how far the head turns after visitors, radians
  heave: number;                             // side-to-side roll at the walk
  voice: 'roar' | 'howl' | 'drum' | 'stamp' | 'wheeze';           // how it makes itself heard: standing with its mouth open, sitting with its nose to the sky, or upright beating its chest
  gape?: number;                             // how wide it yawns, for the ones that are known for it
  bite?: number;                             // the widest its mouth ever opens, radians, for jaws that only part at the lips
  sentry: number;                            // share of its idle time spent bolt upright on its hind legs, looking out
  oneLeg: number;                            // how readily it takes the weight off one hind leg when standing about, 0..1
  shy: number;                               // 0..1 how low it crouches to hide
  chin: number;                              // how flat it lays its head when asleep on its belly, 0..1
  skin: 'hair' | 'hide' | 'wet';             // hair or feathers, bare skin or scales, and skin that shines
  swimmer: Swim | null;
  stroke: null | ((j: Joints, c: Cue) => void); // runs after the legs are solved: forefeet that row
  display?: 'fan'|'dance'|'bow'|'tread';                  // courtship uses the same easing as the rest of the pose
  airing: boolean;                           // birds: spreads its wings and holds them out to dry
  shutEyed: boolean;                         // dives with its eyes closed
  palm?: V3;                                // from a separate right wrist to the centre of its grip
  grip?: [hand: number, foot: number];       // for those who live on ropes: how far past the last joint a hand and a foot close on what they hold
  erect?: number;                            // how far a four-footed climber stands up against a post, radians
  slung?: number;                            // and when it swings by its hands
  tuck?: number;                             // where a squatting animal sets its feet: ahead of the hip, in lengths of the leg
  squat?: readonly AnimalAct[];              // what it does sitting down, where others would stand
  /** Where a baby rides, on a grown body as drawn, and how it lies there: against the chest, along the back, or belly to belly. */
  carry?: { at: V3; how: 'chest' | 'back' | 'belly'; mine: V3 };
  dress?: (j: Joints, c: Cue) => void;       // runs after a pose on the ropes, for whatever has nothing to hold
  pose: null | ((j: Joints, c: Cue) => void); // runs after the body, neck and tail are set and before the legs are solved: trains, crests, fins
}
// Allocate the optional slots in the same order for every species.
// A mixed herd then keeps a single layout for animated joints.
const PLAN: Plan = {
  inertia: undefined, serpentine: undefined, peck: undefined, softTrunk: undefined, levelPaws: undefined,
  flexRun: undefined, foldHock: undefined, croc: undefined, bottomWalker: undefined, chest: undefined,
  cane: undefined, gape: undefined, bite: undefined, display: undefined, palm: undefined,
  grip: undefined, erect: undefined, slung: undefined, tuck: undefined, squat: undefined,
  carry: undefined, dress: undefined,
  walk: 'lateral', run: 'gallop', stride: 1, lift: 1, eat: 'graze', drink: 'reach', sleep: ['sternal'], sit: 'sternal', neckW: [1], neckMax: 2, headDown: -0.3, stoop: [0, 0],
  walkNeck: -0.06, runNeck: -0.25, browse: 0.35, tail: 'swish', tailRest: 0, tailRun: 0.5, tailUp: 1, bob: 0, tilt: 1, waterline: 0.62, swimPitch: 0.08, wade: false, rear: 1, upright: 0, hand: null, look: 0.9,
  heave: 0.02, voice: 'roar', sentry: 0, oneLeg: 0.25, shy: 0.5, chin: 1, skin: 'hair', swimmer: null, stroke: null, shutEyed: false, airing: false, pose: null,
};

/** Posture. All angles are added to the drawn stance. Written out number by number, because looping over names every frame costs a boxed copy of each. */
export class Pose {
  df = 0; dh = 0;                            // how far fore and hind quarters are lowered: 0 standing, 1 belly on the ground
  dust = 0;
  rear = 0; roll = 0;                        // body pitched up about the hips, laid on its side
  foldF = 0; foldH = 0;                      // legs tucked for lying
  limp = 0; reach = 0;                       // legs trailing with the body; hands at the mouth
  lap = 0;                                   // hands on the knees, for whoever has wrists
  fx = 0; hx = 0; splay = 0;                 // feet placed forward or apart, in leg lengths
  n0 = 0; n1 = 0; n2 = 0; head = 0; tilt = 0; nyaw = 0; hyaw = 0;
  ears = 0; jaw = 0; tail = 0; coil = 0; wing = 0; fan = 0; trunk = 0; curl = 0;
  nest = 0;                                  // tail along the flank, signed by the side the sleeper chose
  flight = 0; perched = 0;                  // wings spread or weight on the branch
  stamp = 0; lame = 0;                       // one forefoot working; one leg drawn up
  paw = 0; lift = 0;                         // both forefeet off the ground and tucked; one of them held up to the mouth
  sat = 0;                                   // on its haunches: knees up beside the belly, forelegs straight under the shoulders
  up = 0;                                    // drawing metres the body is raised so that nothing of it lies in the ground
  still = 0;                                 // damps the small movements of idling
  clear(): this {
    this.dust = this.flight = this.perched = this.nest = this.lap = 0;
    this.df = this.dh = this.rear = this.roll = this.foldF = this.foldH = this.limp = this.reach = this.fx = this.hx = this.splay = this.n0 = this.n1 = this.n2 = this.head = this.tilt = 0;
    this.nyaw = this.hyaw = this.ears = this.jaw = this.tail = this.coil = this.wing = this.fan = this.trunk = this.curl = this.stamp = this.lame = this.still = this.sat = this.up = this.paw = this.lift = 0; return this;
  }
  /** Move a share k of the way to g. Face, hands and trunk are quicker than the body: they go by q. */
  toward(g: Pose, k: number, q: number): void {
    this.dust += (g.dust-this.dust)*k;
    this.nest += (g.nest - this.nest)*k;
    this.lap += (g.lap - this.lap)*k;
    this.flight += (g.flight - this.flight)*q;
    this.perched += (g.perched - this.perched)*k;
    this.df += (g.df - this.df) * k; this.dh += (g.dh - this.dh) * k; this.rear += (g.rear - this.rear) * k; this.roll += (g.roll - this.roll) * k; this.foldF += (g.foldF - this.foldF) * k; this.foldH += (g.foldH - this.foldH) * k; this.limp += (g.limp - this.limp) * k;
    this.fx += (g.fx - this.fx) * k; this.hx += (g.hx - this.hx) * k; this.splay += (g.splay - this.splay) * k; this.n0 += (g.n0 - this.n0) * k; this.n1 += (g.n1 - this.n1) * k; this.n2 += (g.n2 - this.n2) * k; this.head += (g.head - this.head) * k; this.tilt += (g.tilt - this.tilt) * k; this.nyaw += (g.nyaw - this.nyaw) * k;
    this.ears += (g.ears - this.ears) * k; this.tail += (g.tail - this.tail) * k; this.coil += (g.coil - this.coil) * k; this.wing += (g.wing - this.wing) * k; this.fan += (g.fan - this.fan) * k; this.lame += (g.lame - this.lame) * k; this.still += (g.still - this.still) * k; this.sat += (g.sat - this.sat) * k; this.up += (g.up - this.up) * k; this.paw += (g.paw - this.paw) * k; this.lift += (g.lift - this.lift) * k;
    this.reach += (g.reach - this.reach) * q; this.jaw += (g.jaw - this.jaw) * q; this.hyaw += (g.hyaw - this.hyaw) * q; this.curl += (g.curl - this.curl) * q; this.trunk += (g.trunk - this.trunk) * q; this.stamp += (g.stamp - this.stamp) * q;
  }
}
export const newPose = (): Pose => new Pose();

/** What the animator knows about one animal right now. Define even
 * optional fields up front so all species share the same layout when
 * reading and updating their poses in a mixed herd. */
export class Cue {
  footing?: Footing;                                    // close, ground-level views only
  hold?: Hold;                                          // what it holds on to, up on the ropes
  rides?: boolean;                                      // a baby that holds on to its parent
  beam?: number;                                        // 1 when it goes along the top of a rope, one foot before the other
  act: AnimalAct = 'idle'; t = 0; dt = Infinity; seed: number;  // seconds, frame time, 0..1 fixed per animal
  style: number;                                         // 0..1, redrawn each time the act changes
  phase: number; speed = 0; mv = 0; run = 0; reach = 1;  // reach: how far steps are drawn out beyond their natural length when the clock runs fast. stride position 0..1, metres per second at drawn size, how much it is moving, how much it is running
  river?:import('../core/hippos.ts').Crossing;
  sweep?:number;                             // crocodile tail cycle independent of steps
  shore?: Bank;                             // contact and buoyancy along a natural bank
  pondMeal?:PondPose;
  paddle?:boolean;
  twig?:TwigPose;
  carriedBySwan?:number;
  paddling?:boolean;                        // surface swimmer displaying or preening
  branch?:number;                         // blend onto a crossbar
  branchRadius?:number;                   // in the animal's own drawing units
  barrel?:V3;                               // barrel foot, in the animal's current frame
  puzzle?:number;                          // progress through one manipulation of a real toy
  displayPitch?:number;                    // pitch limit set by the space above and below a swimmer
  observing?:number;                       // progress through a short species display
  wallow?:Wallow;
  dust?:Dust;
  reefBite?:ReefMotion;
  reef?:ReefContact;
  jet?:number;
  ambush?:Ambush;
  clams?:ClamMeal&{bed:number;forward:number;side:number};
  current?:CurrentPose;
  shell?:ShellMotion;
  raft?:RaftMotion;
  urchin?:boolean;
  hunt?:Hunt;
  station?:StationMotion;
  dig?:boolean;                              // digging in the soil
  displayTime?:number;                       // seconds since both birds arrived
  waterDrop?: number;                         // pond surface below the feet
  fishing?:Fishing;
  pursuit?:Chase;
  porpoise?:Dive;
  ledge?:LedgePose;
  tend?:Tending&Coat;   // grooming a companion, or being groomed, and where the fur is
  meal?:Meal;
  twigAim?:{x:number;y:number;z:number;weight:number};
  shower?: {lift:number;spray:number};       // final scoop of a drink
  brooding?: boolean;                         // a male seahorse carrying developing young
  flightTime?: number;                           // simulated seconds since takeoff
  hover?:boolean;
  circle?:number;                                 // signed radius of a condor's turn
  crossing?: number;                              // fraction of the current flight
  turn = 0; climb = 0;                                   // turning rate and vertical travel angle
  power?: number;                                       // effort left on a glide
  air = 0; dry = 0;                                      // swimmers: 0..1 at the surface, 0..1 out of the water altogether
  display?: import('../sim/acts.ts').DisplayPose;
  breach?: import('../core/breach.ts').BreachPose;
  over = 0; leaps = 0; spin = 0;                         // performers: 0..1 how far clear of the water, how many leaps so far, and how far turned about its own length
  look = 0; grown = 1; male: boolean;                    // bearing of something interesting, 0 newborn .. 1 adult
  slope = 0; bank = 0;                                   // ground tilt along and across the body that the root has not taken up
  droop = 0;                                             // 0..1 unwell
  forage?: Foraging;                                     // reaching, digging or investigating a scent
  incline?: number;                                      // forward tilt already taken by the root
  scent?: number;                                        // seconds into a bear standing to scent the breeze
  howl?: number;                                         // seconds since drawing breath
  greeting?: number;                                     // muzzle height to meet, or -1 for the young one
  licking?: boolean;
  bite?: number;                                         // height of the leaves it is eating above its feet, in drawing metres
  peek?: number;                                         // 0..1 keeping watch over the edge of a stone
  bath?: number;                                         // 0..1 sitting in a hot spring
  lowRoof?: number;                                      // 0..1 how far a giraffe has ducked into a house
  dive?: number = 0; plunge?: number = 0;                // pond swimmers: 0..1 how far under, and -1..1 how fast it is going down or coming up
  carry?: boolean = false;                               // on its way to the bank with a fish
  peer?: number = 0; beat?: number = -1;                 // 0..1 standing up out of the water for a look, and where it is in a scoop of the bill (animals-dips.ts)
  p = newPose();

  constructor(seed: number, male: boolean) {
    this.seed = seed;
    this.phase = this.style = seed;
    this.male = male;
  }
}

/** Joint state for one rig. Shared scratch: written and read once per animal per frame. */
export class Joints {
  finBend=0; finTwist=0;
  pads=0;
  plantPads=false;    // bend the wrist without folding the hocks for sleep
  arch=0;    // pitch between the shoulders and pelvis during a bound
  spine = 0; // yaw of the shoulders relative to the rump for a curled sleeper
  readonly rx: Float32Array; readonly ry: Float32Array; readonly rz: Float32Array;     // roll, yaw (positive to the animal's left), pitch (positive up)
  readonly ox: Float32Array; readonly oy: Float32Array; readonly oz: Float32Array; readonly grow: Float32Array;  // offset, scale passed on to children
  readonly sx: Float32Array; readonly sy: Float32Array; readonly sz: Float32Array;     // scale of this part alone
  readonly m: Float32Array;                                                             // 12 numbers per part, model space, row major 3x4
  private readonly all: Float32Array;                                                   // the ten arrays above lie end to end in here
  constructor(readonly rig: Rig) {
    const n = rig.parts.length, all = this.all = new Float32Array(n * 10), f = (i: number) => all.subarray(i * n, (i + 1) * n);
    this.rx = f(0); this.ry = f(1); this.rz = f(2); this.ox = f(3); this.oy = f(4); this.oz = f(5); this.grow = f(6); this.sx = f(7); this.sy = f(8); this.sz = f(9); this.m = new Float32Array(n * 12);
  }
  /** Part index by name, -1 when this animal has none. */
  at(name: string): number { return this.rig.byName.get(name) ?? -1; }
  reset(): void { this.finBend=this.finTwist=0; this.pads = 0; this.plantPads=false; this.arch = 0; this.spine = 0; const n = this.rig.parts.length; this.all.fill(0, 0, n * 6); this.all.fill(1, n * 6); }
  /** Keep the pose for later. */
  copy(out?: Float32Array): Float32Array { if (!out || out.length !== this.all.length) return this.all.slice(); out.set(this.all); return out; }
  /** Go a share k of the way back to a pose that was kept. Angles take the short way round. */
  blend(was: Float32Array, k: number): void {
    const a = this.all, n = this.rig.parts.length * 3; if (was.length !== a.length) return;
    for (let i = 0; i < a.length; i++) { let d = was[i] - a[i]; if (i < n) { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; } a[i] += d * k; }
    compose(this, 0); compose(this, 1);
  }
}

export interface RigSpec {
  /** One continuous hull. Every part on the spine shares its rim with
   * its neighbour, including on young animals with relatively large heads. */
  continuous?: boolean;
  /** The base of the neck and top of the chest share a single edge. */
  joinedNeck?: boolean;
  size: number;                              // size cue for breathing, fallback length in tiles for missing species
  len: number;                               // metres in this drawing that SPECIES.size measures
  wingspan?: number;                         // tip to tip, in the same units as len
  young?: number;                            // newborn size against adult, default 0.45
  male?: number;                             // smaller male in a strongly dimorphic species
  female?: number;                           // size of a grown female against a male, default 1. Draw one body and let this scale it
  plan?: Partial<Plan>;
  sitter?: (c: Cue) => void;                 // how it holds itself to have its portrait taken, when standing still is not its best side
  build(b: RigBuilder): void;
}

/** Joint angles that put the mouth at a height, and where it really comes to. `neck` is the pull of the trunk where there is one. */
export interface Aim { neck: number; head: number; rear: number; x: number; y: number }
const NECK_UP = 0.45, TRUNK_CURL = 0.12, TIPTOE = 0.09;   // radians a neck lifts above its drawn angle to feed, and the bend left in a trunk held out to a branch
/** Does it stand on its toes with the ankle well off the ground? */
const tall = (l: Leg, h: number) => l.foot >= 0 && l.ankle[1] > 0.17 * h;
/** How many more corners round it a part has in front of the wildlife camera. */
const CLOSE_UP = 1.7;
const RE = { neck: /^neck/, tail: /^tail/, trunk: /^trunk/, ear: /^ear/, wing: /^wing/, fin: /^fin/ };
/** Estimate the field of color seen from the park camera. A tuft
 * overlaps other tufts and often has a back face too. Counting every
 * layer like a patch of skin made a thick mane darken the whole animal.
 * Before welding we can still distinguish skin from strands and inlays.
 * Give the trunk a little extra weight as the largest unobscured patch. */
function coatBrightness(parts:readonly THREE.BufferGeometry[]){
  let sum=0,total=0;
  for(const [index,g] of parts.entries()){
    const c=g.attributes.color,v=g.attributes.position;
    if(!c)continue;
    const skin=g.userData.solid as [number,number][]|undefined;
    let at=0;
    for(let i=0;i+2<c.count;i+=3){
      const ux=v.getX(i+1)-v.getX(i),uy=v.getY(i+1)-v.getY(i),uz=v.getZ(i+1)-v.getZ(i);
      const wx=v.getX(i+2)-v.getX(i),wy=v.getY(i+2)-v.getY(i),wz=v.getZ(i+2)-v.getZ(i);
      const area=Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx);
      while(skin&&at<skin.length&&skin[at][1]<=i*3)at++;
      const surface=!skin?.length||(at<skin.length&&skin[at][0]<=i*3);
      const weight=area*(surface?1:.19)*(index===0?2.5:1);
      sum+=weight*Math.sqrt(c.getX(i)*.3+c.getY(i)*.6+c.getZ(i)*.1);
      total+=weight;
    }
  }
  return total?sum/total:.5;
}

/** A species as drawn for one sex and age, with everything the animator needs worked out once. */
export class Rig {
  bindings?: Binding[];
  /** A living mammal, bent only at the neck and the root of the tail. */
  supple = false;
  readonly plan: Plan; readonly parts: Part[]; readonly legs: Leg[]; readonly muzzle: V2;
  readonly byName = new Map<string, number>(); readonly keys: string[]; readonly geo: THREE.BufferGeometry[];
  private readonly neckShare: number[];
  readonly neck: number[]; readonly tail: number[]; readonly trunk: number[]; readonly ears: number[]; readonly wings: number[]; readonly fins: number[]; readonly arms: number[]; readonly duos = new Map<string, readonly [number, number]>(); readonly head: number; readonly jaw: number;
  readonly legH: number; readonly hipF: V2; readonly hipH: V2; readonly belly: number; readonly back: number; readonly halfW: number; readonly lieW: number; readonly mid: number;
  readonly box = new THREE.Box3();           // standing, in drawing metres
  readonly sip: { neck:number; head:number; df:number };
  readonly down: { neck: number; head: number; df: number }; readonly rest: { neck: number; head: number };
  readonly foldedTail?: ReturnType<typeof foldTail>;
  private readonly tailLow: Float32Array;    // steepest angle that keeps the tail out of the ground, by height of its root
  readonly swing: number;                   // the longest stride its legs allow, where they work like oars
  readonly squat: number;                   // how much of the way to the ground the body goes when it lies down: a long foot bone keeps it a little off
  readonly float: number;                   // height of the water surface on the swimming body, above its feet
  readonly beds = new Map<string, number>();  // for each way of lying or sitting, how far the drawn body would sink into the ground
  readonly joints: Joints;
  readonly light: number;                   // how light the coat is on the whole, 0 black .. 1 white
  constructor(readonly spec: RigSpec, readonly variant: Variant, geometry: Map<string, THREE.BufferGeometry>) {
    const b = new RigBuilder(variant); spec.build(b);
    this.plan = { ...PLAN, ...spec.plan }; this.parts = b.parts; this.legs = b.legs; this.muzzle = b.muzzle;
    const bends = this.plan.neckW.reduce((a, q) => a + q, 0); this.neckShare = this.plan.neckW.map(q => q / bends);
    this.parts.forEach((p, i) => this.byName.set(p.name, i));
    this.keys = this.parts.map(meshKey);
    this.geo = this.parts.map((p, i) => { let g = geometry.get(this.keys[i]); if (!g) geometry.set(this.keys[i], g = partGeometry(p)); return g; });
    const drawn = this.keys.slice(); this.drawn = this.geo.slice(); this.grown = !this.plan.swimmer && !this.plan.serpentine && !spec.continuous;
    if (this.grown) weld(this.parts, this.geo, this.keys, geometry, i => this.tipOf(i));
    this.near = { keys: drawn, made: geometry, geo: [], done: false }; this.geo.forEach((g, i) => { g.userData.close ??= (until: number) => this.closeUp(until)?.[i] ?? null; });
    const all = (r: RegExp) => this.parts.map((_, i) => i).filter(i => r.test(this.parts[i].name));
    this.neck = all(RE.neck); this.tail = all(RE.tail); this.trunk = all(RE.trunk); this.ears = all(RE.ear); this.wings = all(RE.wing); this.fins = all(RE.fin);
    this.arms = all(/^arm[RL]$/); this.parts.forEach((p, i) => { if (p.side > 0) this.duos.set(p.name.slice(0, -1), [i, this.byName.get(p.name.slice(0, -1) + 'L') ?? -1]); });      // looked up by name every frame, so no names are built then
    this.head = this.byName.get('head') ?? -1; this.jaw = this.byName.get('jaw') ?? -1;
    const t = this.geo[0].boundingBox ?? new THREE.Box3(), at = this.parts[0].at;
    [this.belly, this.back, this.halfW] = (this.geo[0].userData.girth as V3 | undefined) ?? [t.min.y + at[1], t.max.y + at[1], t.max.z]; this.mid = (this.belly + this.back) / 2;
    const f = this.legs.find(l => l.front), h = this.legs.find(l => !l.front) ?? f;
    this.lieW = this.legs.reduce((w, l) => Math.max(w, ...[l.upper, l.lower].map(i => 0.97 * ((this.geo[i].boundingBox?.max.z ?? 0) + this.parts[i].at[2]))), this.halfW);    // lying on its side it rests on whichever is wider, body, thigh or shank
    this.hipH = h ? [h.hip[0], h.hip[1]] : [at[0], at[1]]; this.hipF = f && f !== h ? [f.hip[0], f.hip[1]] : [this.hipH[0] + Math.max(0.3, t.max.x - t.min.x) * 0.5, this.hipH[1]];
    this.legH = h ? (this.hipH[1] + this.hipF[1]) / 2 : this.back - this.belly;
    const q = new THREE.Box3(), off = new THREE.Vector3();
    this.parts.forEach((p, i) => { const g = this.geo[i].boundingBox; if (g && !g.isEmpty()) this.box.union(q.copy(g).translate(off.set(...p.at))); });
    this.down = this.solveReach(this.spec.len * 0.012, this.plan.headDown);
    // The water is lower than the soil. Reach past the ankle line by
    // flexing the neck first, then use the front legs if needed.
    this.sip=this.plan.swimmer||this.plan.drink==='trunk'?this.down:
      this.solveReach(-this.spec.len*.052,this.plan.headDown);
    this.tailLow = this.solveTail();
    for (const l of this.legs) this.measure(l);
    this.squat = this.legs.reduce((q, l) => (l.sprawl ? q : Math.min(q, (l.hip[1] - l.thick * 0.9) / this.belly, tall(l, this.legH) ? (l.hip[1] - l.ankle[1] * 1.25) / this.belly : 1)), 1);
    this.swing = this.legs.reduce((q, l) => (l.sprawl ? Math.min(q, l.lowLen * 1.5 / GAITS.sprawl.duty) : q), Infinity);
    this.rest = this.solveRest();
    if (this.tail.length === 2 && this.plan.sleep.includes('curl')) this.foldedTail = foldTail(this);
    const w = this.plan.waterline; this.float = this.plan.swimPitch < -1 ? this.hipH[1] + (2 * w - 1) * this.halfW : this.belly + (this.back - this.belly) * w;
    this.joints = new Joints(this);
    this.light = coatBrightness(this.drawn);
  }
  /** The parts as they were drawn, before they were joined. */
  readonly drawn: readonly THREE.BufferGeometry[];
  /** Are the parts of it joined into one skin? */
  private readonly grown: boolean; private readonly near: { keys: string[]; made: Map<string, THREE.BufferGeometry>; geo: THREE.BufferGeometry[]; done: boolean };
  /** The drawing with more corners to it, for the wildlife camera, or null while there is still some to do at `until`. A part or so is drawn each time it is asked for. */
  private closeUp(until: number): THREE.BufferGeometry[] | null {
    const n = this.near, keys = n.keys.map(k => '+' + k);
    while (n.geo.length < this.parts.length) {
      const i = n.geo.length, k = keys[i]; let g = n.made.get(k); if (!g) { if (performance.now() > until) return null; n.made.set(k, g = partGeometry(this.parts[i], true, CLOSE_UP)); } n.geo.push(g);
    }
    if (!n.done) { if (performance.now() > until) return null; n.done = true; if (this.grown) weld(this.parts, n.geo, keys, n.made, i => this.tipOf(i), true); }
    return n.geo;
  }
  /** Where a part leads: the next joint along, the sole of a foot, the mouth, or else the far end of what is drawn. */
  private tipOf(i: number): V3 {
    const p = this.parts[i], leg = this.legs.find(l => l.upper === i || l.lower === i || l.foot === i);
    if (leg) return leg.upper === i ? leg.knee : leg.lower === i ? leg.ankle : leg.sole;
    if (p.name === 'head') return [this.muzzle[0], this.muzzle[1], 0];
    const next = this.parts.find(q => q.parent === i && !q.side); if (next) return next.at;
    const b = this.geo[i].boundingBox!, far = (lo: number, hi: number) => (Math.abs(lo) > Math.abs(hi) ? lo : hi); return [p.at[0] + far(b.min.x, b.max.x), p.at[1] + far(b.min.y, b.max.y), p.at[2]];
  }
  /** Lengths and angles the solver needs at every step, and how far the sole runs ahead of and behind the ankle's landing point, so a tilted foot can be lifted clear. */
  private measure(l: Leg): void {
    const ux = l.knee[0] - l.hip[0], uy = l.knee[1] - l.hip[1], vx = l.ankle[0] - l.knee[0], vy = l.ankle[1] - l.knee[1];
    l.upLen = Math.hypot(ux, uy); l.lowLen = Math.hypot(vx, vy); l.upAng = Math.atan2(uy, ux); l.lowAng = Math.atan2(vy, vx); l.out = Math.atan2(l.ankle[2] - l.hip[2], l.hip[1] - l.ankle[1]);
    if (l.sprawl) { l.upLen = Math.hypot(l.knee[0] - l.hip[0], l.knee[2] - l.hip[2]) || 0.1; l.lowLen = Math.hypot(l.sole[0] - l.hip[0], l.sole[2] - l.hip[2]); }     // seen from above: thigh, and hip to sole
    // How thick the thigh is on the side that meets the ground when it is folded, near the hip and near the knee.
    { const q = this.geo[l.upper].attributes.position, o = this.parts[l.upper].at, s = l.bend > 0 ? 1 : -1; if (q) for (let k = 0; k < q.count; k++) { const x = q.getX(k) + o[0] - l.hip[0], y = q.getY(k) + o[1] - l.hip[1], along = (x * ux + y * uy) / (l.upLen * l.upLen), off = (-x * uy + y * ux) / l.upLen * s; if (along > -0.1 && along < 0.5) l.thick = Math.max(l.thick, off); else if (along > 0.75) l.end = Math.max(l.end, off); } }
    const i = l.foot >= 0 ? l.foot : l.lower, at = this.parts[i].at, p = this.geo[i].attributes.position; if (!p) return;
    for (let k = 0; k < p.count; k++) if (p.getY(k) + at[1] < this.legH * 0.03) { const x = p.getX(k) + at[0] - l.sole[0]; l.toe = Math.max(l.toe, x); l.heel = Math.max(l.heel, -x); }
  }
  /** Share of a neck bend taken by joint i. */
  w(i: number): number { return i < this.neckShare.length ? this.neckShare[i] : 0; }
  /** Where the mouth is with the neck bent down by k (shared along its length) and the head turned to `abs` from its drawn angle. */
  private mouth(k: number, abs: number, lower: number, pitch: number): V2 {
    let a = pitch, px = this.hipH[0], py = this.hipH[1], cx = px, cy = py - lower;
    const go = (x: number, y: number) => { const dx = x - px, dy = y - py; cx += dx * Math.cos(a) - dy * Math.sin(a); cy += dx * Math.sin(a) + dy * Math.cos(a); px = x; py = y; };
    this.neck.forEach((n, i) => { go(this.parts[n].at[0], this.parts[n].at[1]); a -= k * this.w(i); });
    if (this.head >= 0) { go(this.parts[this.head].at[0], this.parts[this.head].at[1]); a = abs; }
    go(this.muzzle[0], this.muzzle[1]); return [cx, cy];
  }
  /** Bend the neck until the mouth meets the ground. If the neck is too short, bow the forequarters as well. */
  private solveReach(y: number, abs: number): { neck: number; head: number; df: number } {
    const span = this.hipF[0] - this.hipH[0], [f, h] = this.plan.stoop, most = Math.max(0.85, h + 0.6);
    for (let df = f; df <= most; df += 0.05) {
      const pitch = Math.atan2((h - df) * this.belly, span);
      for (let k = 0; k <= this.plan.neckMax; k += 0.04) if (this.mouth(k, abs + pitch * 0.5, h * this.belly, pitch)[1] <= y) return { neck: -k, head: abs - pitch * 0.5 + k, df };
    }
    return { neck: -this.plan.neckMax, head: abs + this.plan.neckMax, df: most };
  }
  private readonly plates=new Map<number,{neck:number;head:number;df:number}>();
  /** Trays sit a little above the ground. Reuse the same reach solution
   * for animals that are close in size, even as a juvenile grows. */
  plate(y:number){
    const q=clamp(Math.round(100*y/this.spec.len),1,26);
    let p=this.plates.get(q);
    if(!p){p=this.solveReach((q+.48)*this.spec.len/100,this.plan.headDown);this.plates.set(q,p);}
    return p;
  }
  private readonly aims = new Map<number, Aim>();
  /** The bend that brings the mouth, or the tip of a trunk, to leaves at height y. As near as it gets when they are out of reach. Worked out once for each hundredth of its length. */
  aim(y: number): Aim {
    const key = Math.round(y / this.spec.len * 100), known = this.aims.get(key); if (known) return known;
    const L = this.plan, rest = Math.max(0.01, this.muzzle[1]), trunk = L.eat === 'trunk' && this.trunk.length > 0;
    // Down at the grass the nose points down, level with the eye it is held out, and above that it tips up.
    const tip = y < rest ? L.headDown * (1 - y / rest) : Math.min(0.35, (y / rest - 1) * 0.9), out: Aim = { neck: 0, head: tip, rear: 0, x: this.muzzle[0], y: -Infinity };
    const take = (at: V2, neck: number, head: number, rear: number) => { if (Math.abs(at[1] - y) < Math.abs(out.y - y) - 1e-6) { out.x = at[0]; out.y = at[1]; out.neck = neck; out.head = head; out.rear = rear; } };
    if (trunk) for (let q = 0; q <= 3; q += 0.03) take(this.tip(q), -q, 0, 0);
    else for (let k = L.neckMax; k >= -NECK_UP; k -= 0.03) take(this.mouth(k, tip, 0, 0), -k, tip + k, 0);
    // Too high for four feet on the ground: up on two, if it is one of those that feed so.
    if (L.eat === 'rear' && out.y < y - 0.02 * this.spec.len) {
      if (L.hand) for (let q = 0.1; q <= L.rear; q += 0.03) take(this.mouth(0.4 * q, 0.15 * q, 0.1 * this.belly, q), -0.4 * q, -0.45 * q, q);
      // A gerenuk stands bolt upright on its toes whatever the height, and lets the neck do the rest.
      else for (let k = 2.5; k >= 0.5; k -= 0.03) take(this.mouth(k, 0.12, -TIPTOE * this.belly, L.rear), -k, 0.12 - L.rear + k, L.rear);
    }
    this.aims.set(key, out); return out;
  }
  /** Where the end of the trunk is when it is held out by q, curled a little. */
  private tip(q: number): V2 {
    const K = this.trunk.length, last = this.trunk[K - 1], box = this.geo[last].boundingBox!, at = this.parts[last].at; let a = 0, px = 0, py = 0, cx = 0, cy = 0;
    const go = (x: number, y: number) => { const dx = x - px, dy = y - py; cx += dx * Math.cos(a) - dy * Math.sin(a); cy += dx * Math.sin(a) + dy * Math.cos(a); px = x; py = y; };
    this.trunk.forEach((n, i) => { go(this.parts[n].at[0], this.parts[n].at[1]); a += q / K + TRUNK_CURL * (0.25 + 0.5 * i); });
    go(at[0] + (box.min.x + box.max.x) / 2, at[1] + box.min.y); return [cx, cy];
  }
  /** Lowest point of the head and the forward half of the neck as drawn, with the neck bent down by k and the head turned to `abs`: a mane reaches the ground before the chin does. */
  private under(k: number, abs: number, lower: number): number {
    let a = 0, px = this.hipH[0], py = this.hipH[1], cy = py - lower, y = 9; const ahead = this.neck.length && this.head >= 0 ? (this.parts[this.neck[0]].at[0] + this.parts[this.head].at[0]) / 2 : -9;
    const go = (at: V3) => { const dx = at[0] - px, dy = at[1] - py; cy += dx * Math.sin(a) + dy * Math.cos(a); px = at[0]; py = at[1]; };
    const look = (n: number) => { const p = this.geo[n].attributes.position, s = Math.sin(a), c = Math.cos(a); if (p) for (let i = 0; i < p.count; i += 4) if (p.getX(i) + this.parts[n].at[0] > ahead) y = Math.min(y, cy + p.getX(i) * s + p.getY(i) * c); };
    this.neck.forEach((n, i) => { go(this.parts[n].at); a -= k * this.w(i); look(n); }); if (this.head >= 0) { go(this.parts[this.head].at); a = abs; look(this.head); } return y;
  }
  /** Chin on the ground while the body lies on its belly. */
  private solveRest(): { neck: number; head: number } {
    if (this.head < 0) return { neck: 0, head: 0 };
    const h = this.parts[this.head].at, abs = Math.max(-0.5, Math.min(1.2, -0.12 - Math.atan2(this.muzzle[1] - h[1], this.muzzle[0] - h[0]))), low = this.belly * 0.98 * this.squat;
    for (let k = -0.4; k <= 2.2; k += 0.04) if (this.mouth(k, abs, low, 0)[1] <= this.spec.len * 0.03 || this.under(k, abs, low) < -0.004 * this.spec.len) return { neck: -k, head: abs + k };
    // Too stout in the neck for that: hold it easy and tip the head until the nose touches down.
    for (let q = -0.8; q <= 1.2; q += 0.04) if (this.mouth(0.25, q, low, 0)[1] >= this.spec.len * 0.02) return { neck: -0.25, head: q + 0.25 };
    return { neck: 0, head: 0 };
  }
  /** For nine heights of the root, the steepest angle at which no part of the drawn tail goes underground. */
  private solveTail(): Float32Array {
    const out = new Float32Array(9).fill(9); if (!this.tail.length || this.plan.swimmer) return out;
    const root = this.parts[this.tail[0]].at, pts: number[] = [];
    for (const n of this.tail) { const p = this.geo[n].attributes.position, o = this.parts[n].at; if (p) for (let k = 0; k < p.count; k += 2) pts.push(p.getX(k) + o[0] - root[0], p.getY(k) + o[1] - root[1]); }
    const clear = (a: number, h: number) => { const c = Math.cos(a), q = Math.sin(a); for (let k = 0; k < pts.length; k += 2) if (pts[k] * q + pts[k + 1] * c + h < -0.004 * this.spec.len) return false; return true; };
    // From the drawn angle, lift until it is clear, or lower until it touches.
    for (let i = 0; i < 9; i++) { const h = (root[1] * i) / 8; let a = 0; if (clear(0, h)) { while (a < 1.5 && clear(a + 0.04, h)) a += 0.04; } else while (a > -2.4 && !clear(a, h)) a -= 0.04; out[i] = a; }
    return out;
  }
  /** Steepest world angle for the tail when its root is y above the ground. */
  tailLimit(y: number): number {
    const root = Math.max(0.01, this.parts[this.tail[0]].at[1]), q = Math.min(8, Math.max(0, (y / root) * 8)), i = Math.min(7, Math.floor(q));
    return this.tailLow[i] + (this.tailLow[i + 1] - this.tailLow[i]) * (q - i);
  }
}

/** A wolf carries a hanging brush and a cat a much flatter tail. Measure
 * the two links in their own rest pose once, then lay the bend outside
 * the haunch and turn the tip forward along the side, just clear of it. */
function foldTail(r: Rig) {
  const [base, tip] = r.tail, a = r.parts[base].at, b = r.parts[tip].at;
  const v = r.geo[tip].attributes.position;
  if (!v?.count) return;
  let far = 0, x = 0, y = 0;
  for (let i = 0; i < v.count; i++) {
    const d = v.getX(i) ** 2 + v.getY(i) ** 2;
    if (d > far) { far = d; x = -v.getX(i); y = -v.getY(i); }
  }
  const dx = a[0] - b[0], dy = a[1] - b[1], first = Math.hypot(dx, dy), last = Math.sqrt(far);
  if (Math.min(first, last) < .001) return;
  const radius = r.geo[tip].boundingBox!.max.z, height = a[1] - (r.belly - .008 * r.spec.len) * r.squat;
  // A bobtail cannot reach the flank from the rump. Keep its short sweep.
  if (first + last < Math.hypot(height, r.lieW + radius)) return;
  // A bent tip can dip well below its end points. Fit its underside,
  // otherwise the bed correction would lift the whole animal by its tail.
  const tipPitch = -Math.atan2(y, x), sine = Math.sin(tipPitch), cosine = Math.cos(tipPitch);
  let deep = radius;
  for (let i = 0; i < v.count; i++) deep = Math.max(deep, -v.getX(i) * sine - v.getY(i) * cosine);
  // A hanging brush has a short first link. Leave enough reach sideways
  // for the bend to clear the hip before trying to put the brush down.
  const hip = Math.min(.82, (r.lieW + .6 * radius) / first);
  const slope = Math.min(Math.acos(hip), Math.asin(clamp((height - deep) / first, -.45, .92)));
  const pitch = slope - Math.atan2(dy, dx), across = first * Math.cos(slope);
  const yaw = Math.PI - Math.asin(clamp((r.lieW + radius) / across, .83, .995));
  const bend = Math.PI + Math.asin(clamp((across * Math.sin(yaw) - r.halfW - radius) / last, -.27, .36)) - yaw;
  // Undo the downward pitch before turning the tip, so its yaw is around
  // the vertical even when the base was nearly upright in the drawing.
  // Only bow a long waist, clear of both pairs of legs. Short-backed
  // animals already reach their brush by tucking the chin.
  const origin = r.parts[0].at[0];
  const waist = r.legs.length === 4 && r.legs.every(l => l.bend > 0 && l.foot < 0) && r.neck.length === 1 ?
    Math.min(r.hipF[0] - origin, origin - r.hipH[0], r.parts[r.neck[0]].at[0] - origin, origin - a[0]) : 0;
  return {
    waist: waist > .09 * r.spec.len ? waist * .94 : 0,
    pitch, yaw,
    roll: Math.asin(Math.sin(pitch) * Math.sin(bend)),
    turn: Math.atan2(Math.cos(pitch) * Math.sin(bend), Math.cos(bend)),
    tip: tipPitch - Math.atan2(Math.sin(pitch) * Math.cos(bend), Math.cos(pitch)),
  };
}

/* ---- small signals ---- */
const TAU = Math.PI * 2;
const wave = (t: number, s: number) => (Math.sin(t * 0.7 + s * 40) + Math.sin(t * 1.27 + s * 71) * 0.6) / 1.6;
/** A single smooth twitch of length `len` at a random moment in every `every` seconds. */
const pulse = (t: number, every: number, len: number, s: number) => { const q = t / every + s, n = Math.floor(q), a = (q - n) * every - hash2(n, (s * 9973) | 0) * (every - len); return a > 0 && a < len ? Math.sin((a / len) * Math.PI) : 0; };
/** Holds 0 or 1 for stretches of `every` seconds, on for the given share. */
const mood = (t: number, every: number, share: number, s: number) => (hash2(Math.floor(t / every + s), (s * 7919) | 0, 3) < share ? 1 : 0);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => t * t * (3 - 2 * t);

const goal = newPose();
function bend(g: Pose, r: Rig, total: number): void { g.n0 = total * r.w(0); g.n1 = total * r.w(1); g.n2 = total * r.w(2); }

/** Mouth to the ground, by the given share. */
function mouthDown(g: Pose, r: Rig, c: Cue, amt: number): void {
  const L = r.plan,reach=c.waterDrop===undefined?r.down:r.sip;
  bend(g, r, reach.neck * amt * (1 - 0.16 * (1 - c.grown))); g.head = reach.head * amt; g.df = reach.df * amt; g.dh = L.stoop[1] * amt; if (L.stoop[0] > 0.3 && r.legs.length > 2) g.foldF = 0.9 * amt;
}
/** Pick food up, then lift and chew. Heads and beaks stay clear of
 * the rim. A seated animal brings the food up with its forepaws. */
function takeBite(g:Pose,r:Rig,c:Cue,meal:Meal){
  const L=r.plan,{left,lift,grip,swallow}=meal;
  const jaw=Math.sin(c.t*(L.eat==='gnaw'?7:5.21)+c.seed*31);
  const hand=L.eat==='hold'&&L.hand;
  const peck=L.eat==='peck';
  if(hand){
    sit(g,r,c);
    if(meal.pickup!==undefined){
      // Bend down on all fours and cup the fruit before rocking back on
      // the haunches. Keep the wrists free until the fruit is secure.
      const sitting=smooth(clamp((31-left)/14,0,1));
      g.rear*=sitting;g.hx*=sitting;g.foldH*=sitting;g.lap=0;
      if(L.walk==='biped'){
        g.rear=-.277*(1-sitting);
        g.dh=g.df=g.foldH=1;
      }else{
        g.dh=mix(.273,g.dh,sitting);g.df=.491*(1-sitting);
      }
      g.n0*=sitting;g.n1*=sitting;g.n2*=sitting;
      g.reach=smooth(clamp((52-left)/14,0,1))*meal.ready;
    }else g.reach=L.cane?.58+.395*grip+.021*jaw:.47+.36*grip+.041*jaw;
    g.head=(r.neck.length||L.sit!=='squat'?-.22:-.22-.5*L.rear)-.098*grip+.037*jaw;
  }else if(r.trunk.length&&L.eat==='trunk'){
    g.head=mix(-.048,.06,lift);
    g.trunk=mix(-.42,-1,lift);
    g.curl=mix(-.066,-1.9,lift);
    g.tail=.12+.24*lift;
  }else{
    const bow=L.peck;
    const p=r.plate(meal.height);
    const up=left>35?pulse(c.t,peck?1.17:2.66,peck?.74:1.21,c.seed)*(peck?.52:.081):0;
    const reach=(1-lift*(peck?.91:L.eat==='gnaw'?.43:.749))*(1-up)*meal.ready;
    if(bow){
      const [lean,crouch,neck,bill]=bow;
      g.df=g.dh=crouch*reach;
      g.rear=lean*reach;g.wing=.28*reach;
      bend(g,r,-neck*reach);
      g.head=(bill+neck-lean)*reach+.057*jaw+.36*swallow;
    }else{
      bend(g,r,p.neck*reach);
      g.head=p.head*reach+.031*jaw+(peck?.32:.07)*swallow;
      g.df=p.df*reach;g.dh=L.stoop[1]*reach;
    }
    if(L.drink==='splay')g.splay=.293*reach;
    if(L.stoop[0]>.3&&r.legs.length>2)g.foldF=.91*reach;
    g.nyaw=(left>36?.097:.031)*Math.sin(c.t*2.61);
    g.hyaw=(L.eat==='gnaw'?.21:.087)*jaw*lift;
    if(L.eat==='graze')g.stamp=-.13;
  }
  g.jaw=(peck?.079:.126)+(peck?.027:.097)*jaw+.064*swallow;
}
/** At the leaves of a tree or a bush: mouth where they are, a tug now and then, and the head working along the branch. A trunk goes out for them and back to the mouth. */
function nibble(g: Pose, r: Rig, c: Cue, y: number, sway: number): void {
  const a = r.aim(y), t = c.t, tug = pulse(t, 2.3, 0.6, c.seed);
  // A moose lowers its shoulders and spreads its front hooves to nip
  // shoots close to the surface. A neck bend alone leaves an air gap.
  if(r.plan.wade&&r.plan.drink==='splay'&&a.y-y>.005*r.spec.len){
    const at=r.plate(y);
    bend(g,r,at.neck+.018*sway);
    g.head=at.head+.032*Math.sin(t*5)-.06*tug;
    g.df=at.df;g.dh=r.plan.stoop[1];g.splay=.29;g.nyaw=.08*sway;
    g.jaw=.14+.09*Math.sin(t*5);
    return;
  }
  if (r.trunk.length && r.plan.eat === 'trunk') { const q = Math.sin(t * 1.1 + c.seed * 9), out = smooth(clamp(0.5 + 1.1 * q, 0, 1)); g.trunk = mix(0.1, a.neck, out); g.curl = mix(-1.9 * (1 - out), TRUNK_CURL, out); return; }
  bend(g, r, a.neck + 0.03 * sway - 0.05 * tug); g.head = a.head + 0.05 * Math.sin(t * 5) - 0.1 * tug; g.rear = a.rear; if (a.rear) { g.dh = 0.1; g.reach = 0.55 + 0.45 * tug; if (!r.plan.hand) { g.df = g.dh = -TIPTOE; g.paw = Math.min(1, a.rear * 1.3); } }      // hooves bent in front of the chest, one of them on the branch
  g.jaw = 0.1 + 0.08 * Math.sin(t * 5); g.nyaw = 0.12 * sway;
}
function lieDown(g: Pose, r: Rig, chin: number): void { g.df = g.dh = 1; g.foldF = g.foldH = 1; bend(g, r, r.rest.neck * chin); g.head = r.rest.head * chin; }
/** The posture an act asks for. */
function posture(r: Rig, c: Cue): Pose {
  const g = goal.clear(); if (r.plan.swimmer) return afloat(g, r, c);
  if (r.plan.serpentine) {
    // Reuse the usual pose easing for a slow coil or a quick warning.
    g.coil = c.observing!==undefined?Math.min(1,3.25*Math.sin(c.observing*Math.PI)):
      c.act === 'sleep' ? 1 : c.act === 'sit' || c.act === 'hide' ? .86 : 0;
    g.still = c.act === 'sleep' ? 1 : 0;
    g.fan = c.act === 'roar' || c.act === 'rear' || c.act === 'show' ? 1 :
      c.act === 'idle' ? .32 + .68 * pulse(c.t, 8, 3.5, c.seed) : c.act === 'court' ? .65 : 0;
    g.head = c.act === 'drink' || c.act === 'eat' || g.coil ? 0 : 1;
    g.nyaw = clamp(c.look, -.7, .7);
    return g;
  }
  const L = r.plan, t = c.t, s = c.seed, sway = wave(t * 0.5, s), look = clamp(c.look, -L.look, L.look);
  if (c.tend) { sit(g, r, c); tend(g, c.tend, s); return g; }
  if (c.meal?.pickup===undefined&&c.puzzle===undefined&&L.squat?.includes(c.act)) { sit(g, r, c); g.nyaw += look * 0.5 + 0.2 * wave(t * 0.4, s); return g; }
  switch (c.act) {
    case 'walk': bend(g, r, L.walkNeck); g.head = -L.walkNeck * 0.6; g.tail = L.tailRest * 0.5; break;
    case 'run':
      bend(g,r,L.runNeck);g.head=-L.runNeck*.7;g.tail=L.tailRun;g.ears=.45;
      if(c.pursuit){
        bend(g,r,L.runNeck-.09);
        g.ears=.85;g.jaw=.142;g.head-=.109;g.tail+=.136;
      }
      break;
    case 'idle': if (L.sentry && mood(t, 11, L.sentry, s)) { g.rear = L.rear; g.hx = 0.12; g.reach = 0.55; g.dh = 0.04; bend(g, r, -L.rear * 0.45); g.head = -L.rear * 0.5; g.tail = -0.5; g.nyaw = 0.9 * wave(t * 0.7, s) + look * 0.4; g.hyaw = g.nyaw * 0.7; break; }
      bend(g, r, 0.07 * sway); g.head = 0.06 * wave(t * 0.8, s + 0.3); g.nyaw = mix(0.35 * wave(t * 0.35, s + 0.7), look * 0.6, Math.abs(look) > 0.02 ? 1 : 0); g.hyaw = g.nyaw * 0.6; g.lame = mood(t, 9, L.oneLeg, s) * (r.legs.length > 2 ? 0.4 : 1);
      if (L.sit === 'dog') { const k = pulse(t, 17, 2.6, s + 0.4); if (k > 0) { g.df = 0.5 * k; g.fx = 0.24 * k; g.tail = 0.9 * k; g.lame = 0; bend(g, r, 0.2 * k); g.head = 0.25 * k; g.jaw = 0.7 * k; } }       // a long stretch and a yawn
      break;
    case 'eat':
      if (c.meal)takeBite(g,r,c,c.meal);
      else if (c.bite !== undefined && !(L.eat === 'hold' && L.hand)) nibble(g, r, c, c.bite, sway);
      else if (L.eat === 'browse') { bend(g, r, L.browse + 0.05 * sway); g.head = L.browse * 0.7 + 0.08 * Math.sin(t * 5); g.jaw = 0.12 + 0.1 * Math.sin(t * 5); g.nyaw = 0.25 * sway; }
      else if (L.eat === 'hold' && L.hand) { sit(g, r, c); const up = 0.5 + 0.5 * Math.sin(t * 1.5 + s * 9); g.reach = 0.45 + 0.55 * up; g.head = (r.neck.length || L.sit !== 'squat' ? -0.22 : -0.22 - 0.5 * L.rear) - 0.1 * up; g.jaw = 0.1 * Math.abs(Math.sin(t * 6)); }
      else if (L.eat === 'trunk') { const up = smooth(0.5 + 0.5 * Math.sin(t * 1.1 + s * 9)); g.trunk = mix(0.1, -1, up); g.curl = mix(0.25, -1.9, up); g.head = 0.05 * up; }
      else if (L.eat === 'peck') { const k = pulse(t, 1.1, 0.8, s); mouthDown(g, r, c, 0.55 + 0.45 * smooth(k)); }
      else if (L.eat === 'filter') { mouthDown(g, r, c, 1); g.nyaw = 0.4 * Math.sin(t * 1.3 + s * 9); g.fx = 0.05; }
      else if (L.eat === 'gnaw') { mouthDown(g, r, c, 0.97 - 0.1 * pulse(t, 2.6, 0.7, s)); g.dh = Math.max(g.dh, 0.12); g.hyaw = 0.25 * Math.sin(t * 2.6); g.jaw = 0.16 + 0.12 * Math.sin(t * 7); }
      else if (L.eat === 'rear' && L.hand && mood(t, 9, 0.65, s)) { const pull = 0.5 + 0.5 * Math.sin(t * 1.7 + s * 9); g.dh = 0.1; g.rear = L.rear; g.reach = 0.55 + 0.45 * pull; bend(g, r, -L.rear * 0.4); g.head = -L.rear * 0.45 + 0.12 * pull; g.jaw = 0.1 + 0.1 * Math.sin(t * 5); }
      else { const up = mood(t, 5, 0.22, s); mouthDown(g, r, c, up ? 0.45 : 1 + 0.02 * Math.sin(t * 6)); g.nyaw = up ? 0.2 * sway : 0.28 * wave(t * 0.6, s + 0.2); g.jaw = 0.08; if (L.eat === 'graze') g.stamp = -0.25; }
      break;
    case 'fish': {
      const f=c.fishing;
      if(!f)break;
      // Tip back a long bill to swallow. A cat or bear takes a shorter
      // bite after bringing the catch within reach of the jaws.
      mouthDown(g,r,c,f.down);
      g.head+=(f.bird?.46:.23)*f.gulp;
      g.nyaw=f.scan;
      g.hyaw=.45*f.scan;
      g.jaw=f.open*(f.bird?.31:.82)+.29*f.held;
      g.ears=.32*f.reach;
      g.tail=.21*f.reach;
      g.still=.62;
      break;
    }
    case 'drink':
      if (c.shower && L.drink === 'trunk') {
        const k=c.shower.lift;
        g.head=mix(-.12,.19,k);
        g.df=.35*(1-k);
        g.trunk=mix(-.7,-3.03,k);
        g.curl=mix(-.06,.132,k);
        g.hyaw=k*.13*Math.sin(t*3.6+s*9);
        g.ears=k*.56;
        g.tail=.37*k;
      }
      else if (L.drink === 'trunk') {
        const up=smooth(clamp(.41+.72*Math.sin(t*.96+s*9),0,1));
        g.head=-.12*(1-up);g.df=.35*(1-up);
        g.trunk=mix(-.7,-1,up);g.curl=mix(-.06,-1.9,up);
      }
      else if (L.drink === 'peck') { const k = smooth(pulse(t, 2.4, 1.1, s)); mouthDown(g, r, c, 1 - k * 1.05); g.head += 0.5 * k; }   // birds tip the head back to swallow
      else { mouthDown(g, r, c, 1); g.jaw = 0.06 + 0.05 * Math.sin(t * 6); if (L.drink === 'splay') g.splay = 0.32; }
      break;
    case 'sleep': {
      const style = L.sleep[Math.min(L.sleep.length - 1, Math.floor(c.style * L.sleep.length))]; g.still = 0.85;
      if (c.lowRoof) {
        // A giraffe in deep sleep folds its legs and rests its muzzle on
        // its haunch. Roll the face back upright at the end of the arch.
        const side = c.seed > .5 ? 1 : -1;
        lieDown(g, r, 0);
        g.n0 = 1.18; g.n1 = 1.26; g.head = .7; g.ears = .3;
        g.nyaw = -.25 * side; g.hyaw = Math.PI * side;
      }
      else if (style === 'stand') { bend(g, r, -0.3 - 0.12 * smooth(0.5 + 0.5 * Math.sin(t * 0.5))); g.head = -0.12; g.lame = L.oneLeg > 0 && r.legs.length > 2 ? 0.5 : 0; g.ears = 0.35; g.trunk = 0; }
      else if (style === 'side') { lieDown(g, r, 0.2); g.roll = 1.36 * (c.seed > 0.5 ? 1 : -1); g.limp = 1; g.foldF = g.foldH = 0; bend(g, r, -0.25); g.head = 0; }
      else if (style === 'curl') {
        lieDown(g, r, .98);
        const q = c.seed > .5 ? 1 : -1;
        // A short neck already folds the cheek into the shoulder as the
        // chin drops. Long muzzles turn further back, to rest beside a paw.
        const tucked = clamp((-g.n0 - 1.32) / .73, 0, 1);
        g.nyaw = (1.54 - .32 * tucked) * q;
        g.hyaw = (1.36 - .19 * tucked) * q;
        if (r.foldedTail) g.nest = q;
        else g.coil = (r.tail.length > 1 ? 1.96 : 1.45) * q;
        g.ears = .4;
        // Turn around the vertical through the jaw, even when the neck
        // points steeply down. A turn about the tilted neck axis would
        // roll the head sideways and lift the nose up from the ground.
        if (r.neck.length === 1) {
          const n = g.n0, a = g.hyaw;
          g.head += n - Math.atan2(Math.sin(n)*Math.cos(a), Math.cos(n));
          g.tilt = -Math.asin(Math.sin(n)*Math.sin(a));
          g.hyaw = Math.atan2(Math.cos(n)*Math.sin(a), Math.cos(a));
        }
      }
      else if (style === 'huddle') { sit(g, r, c); g.lap = 1; g.still = 0.9; g.head -= r.neck.length ? 0.72 : 0.42; if (r.neck.length) g.n0 -= 0.22; if (r.tail.length > 2) { g.tail = 0.45; g.coil = c.seed > 0.5 ? 0.8 : -0.8; } g.hyaw = 0.22 * (c.seed > 0.5 ? 1 : -1); }
      else if (style === 'tuck' || style === 'stork') {
        if (style === 'tuck') { g.df = g.dh = 1; g.foldH = 1; } else g.lame = 1;
        const q = c.seed > 0.5 ? 1 : -1; if (r.neck.length > 1) { g.n0 = 0.75; g.n1 = 1.55; g.head = 0.75; g.nyaw = 0.3 * q; } else { g.n0 = 0.25; g.hyaw = 2.75 * q; g.head = -0.5; }     // a short neck turns the head right round and lays the bill along the back
      }
      else if (style === 'prone' && L.swimPitch < -1) { g.rear = L.swimPitch; g.limp = 1; bend(g, r, 0.9); g.head = 0.4; }      // penguins toboggan and doze on the belly
      else if (style === 'prone') { g.df = g.dh = 1; g.foldF = g.foldH = 0.6; bend(g, r, r.rest.neck); g.head = r.rest.head; }
      else { lieDown(g, r, L.chin); g.ears = 0.3; g.nyaw = 0.3 * (c.seed - 0.5); }
      break;
    }
    case 'hide': g.df = g.dh = L.shy; bend(g, r, r.down.neck * 0.42); g.head = r.down.head * 0.42 + 0.05; g.ears = 1; g.tail = -0.35; g.still = 0.92; g.fx = 0.06; if (!r.neck.length) g.head = -0.1; if (r.trunk.length) g.curl = 0.3; break;
    case 'fly': {
      const cruise = Math.sin((c.crossing ?? .5)*Math.PI);
      g.flight = 1; g.limp = Math.min(1,cruise*1.65); g.rear = -.36*cruise + .12*clamp(c.climb,-1,1);
      g.roll = -.08*clamp(c.turn,-2,2)*cruise;
      bend(g,r,-.26*cruise); g.head = .48*cruise; g.tail=-.26;
      break;
    }
    case 'perch': {
      g.perched=1;g.rear=.23;g.dh=.09;g.df=.09;g.head=-.14+.035*sway;
      bend(g,r,-.11);g.nyaw=look*.42+.29*wave(t*.6,s);g.hyaw=look*.31+.14*sway;
      g.tilt=.15*wave(t*1.19,s);break;
    }
    case 'pace': bend(g, r, Math.max(-0.6, r.down.neck * 0.42)); g.head = -0.1; g.ears = 0.55; g.tail = -0.15; break;
    case 'swim':
      g.limp=1;g.rear=L.swimPitch;g.tail=.25;g.ears=.2;
      if(L.swimPitch<-1){
        // From upright to horizontal, unfold the neck in the opposite
        // direction. The bill points forward on a dive and clears the
        // water between breaths, even when the bird stops paddling.
        const d=c.porpoise,under=d?.under??0;
        const fall=(d?.pitch??0)-.198*under;
        g.rear=-1.338+fall;
        bend(g,r,.598-.396*under);
        g.head=.847+.427*under+(d?.pitch??0)*.174;
        g.tail=.113;
        g.hyaw=.063*Math.sin(t*2.5+s)*(1-under);
      }else{bend(g,r,.12);g.head=.1;}
      break;
    case 'play': {
      const bow = mood(t, 1.7, 0.4, s) * (1 - c.mv); g.df = 0.5 * bow; g.fx = 0.18 * bow; bend(g, r, 0.18 - 0.25 * bow); g.head = 0.15; g.hyaw = 0.4 * Math.sin(t * 3.1 + s * 9); g.tail = 0.6; g.coil = 0.3 * Math.sin(t * 5); g.wing = 0.35 * bow; g.jaw = 0.12; g.curl = 0.6 + 0.6 * Math.sin(t * 2); g.trunk = -0.3;
      break;
    }
    case 'social':
      if(c.greeting!==undefined){
        const lift=smooth(pulse(t,2.7,1.35,s)),stroke=Math.sin(t*(c.licking?5.8:2.4));
        if(c.greeting<0){
          bend(g,r,.048+.06*lift);g.head=.09+.07*lift;
          g.hyaw=.07*stroke;g.tail=.27+.16*sway;g.ears=.13*stroke;
          if(r.trunk.length){g.trunk=-.45-.18*lift;g.curl=.52+.2*stroke;}
        }else{
          const reach=r.aim(c.greeting);
          if(r.trunk.length){
            g.trunk=reach.neck-.18*lift;g.curl=TRUNK_CURL+.13*stroke;
          }else{
            bend(g,r,reach.neck+.057*lift+(c.licking?.072:.019)*stroke);
            g.head=reach.head+.05*stroke;g.hyaw=.09*sway;
            if(c.licking)g.jaw=.045+.07*Math.max(0,-stroke);
          }
          g.ears=.08*stroke;g.tail=.17;g.nyaw=.032*sway;
        }
        break;
      }
      bend(g, r, -0.2 + 0.14 * sway); g.nyaw = 0.5 * wave(t * 0.6, s) + look * 0.2; g.hyaw = 0.35 * Math.sin(t * 1.1 + s * 9); g.head = 0.1 * Math.sin(t * 1.7); g.tail = 0.15; g.curl = 0.5 + 0.4 * sway; g.trunk = -0.35; break;
    case 'sit': {
      const f=c.ledge;
      if(!f)sit(g,r,c);
      else{
        const {air,ready,cushion,u,rest,descending}=f;
        // Gather over the hind feet, extend, then catch the weight on
        // the forequarters. Once settled, tuck the paws under the body.
        const lean=(descending?-.137:.183)+.385*Math.cos(Math.PI*u);
        g.rear=air*lean;
        g.df=.37*ready+.69*cushion+rest;
        g.dh=.744*ready+.358*cushion+rest;
        g.foldF=g.foldH=rest;
        bend(g,r,.137*ready-.48*g.rear+.125*cushion+.13*rest);
        g.head=-.294*g.rear+.035*rest-(descending?.24:.011)*ready;
        g.tail=.14*rest+.33*ready+.577*air;
        g.ears=.56*air;
      }
      const attention=f?f.rest:1;
      g.nyaw+=(look*.5+.2*wave(t*.4,s))*attention;g.hyaw+=look*.35*attention;
      break;
    }
    case 'enrich': {
      if(c.pondMeal||c.twig)break;
      if (c.bath) { soak(g, r, c); break; }
      if(c.pursuit){
        const {t,age,ready,grab,paw,finish}=c.pursuit;
        if(age<0){
          // Gather low on the hindquarters while the reel twitches.
          const wait=.44+.56*ready,shift=.044*Math.sin(t*.7);
          g.df=wait*(.32+shift);g.dh=wait*(.28-shift);
          g.fx=.16*wait;g.hx=-.055*wait;
          bend(g,r,-.142*wait);g.head=-.135*wait;
          g.hyaw=.077*Math.sin(.81*t);g.ears=.32*wait;g.tail=.19+.116*sway;
        }else{
          // Pounce, hold, then bat the soft knot between the forepaws.
          const pin=grab*(1-finish),tug=paw*Math.sin(age*.61);
          mouthDown(g,r,c,(.752-.11*Math.abs(tug))*pin);
          g.df+=.095*pin;g.dh+=.146*pin;g.fx=.12*pin;
          g.hyaw=.154*tug;g.tail=.33+.18*sway;g.jaw=.18*pin+.14*tug;
          g.head+=.088*paw*Math.cos(age*.61);
        }
        break;
      }
      if(c.puzzle!==undefined){
        const u=c.puzzle,pick=smooth(clamp((u-.154)/.24,0,1)),bite=smooth(clamp((u-.634)/.207,0,1)),
          back=smooth(clamp((u-.903)/.097,0,1)),hold=pick-back;
        sit(g,r,c);
        g.reach=.04+.95*hold;
        g.head=-.47+.24*hold-.082*Math.sin(u*24);
        g.hyaw=.168*Math.sin(u*13.4)*hold;
        g.tilt=.16*Math.cos(u*18)*hold;
        g.jaw=.21*bite*(1-back)*(.57+.43*Math.cos(u*82));
        break;
      }
      if(c.observing!==undefined){
        const watch=Math.sin(Math.PI*c.observing);
        g.hyaw=.104*Math.sin(t*1.3)*watch;
        g.head=-.073*watch;
        break;
      }
      if(c.dig){
        const beat=t*12.6,look=pulse(t,3.5,1.17,s);
        mouthDown(g,r,c,.87-.27*look+.053*Math.cos(beat*2));
        g.nyaw=.1*Math.sin(beat)+.19*look;
        g.head+=.12*Math.cos(beat*2);g.tail=.33+.23*sway;
        g.df+=.15;g.hx=0;g.fx=0;g.jaw=.14*look;
        break;
      }
      if (c.forage === 'browse_rack' && c.bite !== undefined) { nibble(g, r, c, c.bite, sway); break; }
      if (c.forage === 'termite_feeder') {
        const probe = .5 + .5 * Math.sin(t * 5.2 + s * 8);
        mouthDown(g,r,c,.6 + .27 * probe);
        g.nyaw = .088 * Math.sin(t * 2.2);
        g.head += .093 * Math.sin(t * 10);
        g.jaw = .09 + .125 * probe;
        if (L.hand) { g.reach = .46 + .51 * probe; g.df = .37; }
        break;
      }
      if (c.forage === 'scent_log') {
        // Short sniffs, then a low sweep of the cheek along the bark.
        const rub = pulse(t, 4.4, 2.1, s), brush = Math.sin(t * 3.05 + 8 * s);
        mouthDown(g,r,c,.49 + .2 * rub + .036 * Math.sin(t * 11));
        g.nyaw = .24 * brush; g.tilt = .58 * rub;
        g.hyaw = .27 * rub - .21 * brush;
        g.fx = .16 * rub; g.df += .15 * rub; g.ears = .39 * rub;
        g.tail = .4 + .32 * sway; g.jaw = .14 * (1 - rub);
        break;
      }
      const k = smooth(0.5 + 0.5 * Math.sin(t * 1.4 + s * 9));
      if (L.sit === 'dog' && r.legs.length > 2 && mood(t, 4.5, 0.55, s)) { const j = pulse(t, 2.2, 1.1, s); g.dh = 0.35 * (1 - j); g.df = 0.42 * (1 - j); g.rear = 0.55 * j; g.paw = j; g.tail = 0.5; g.coil = 0.4 * Math.sin(t * 4); g.head = -0.25; g.jaw = 0.25 * j; break; }      // crouch, wiggle, pounce
      if (L.hand && r.legs.length > 2) { sit(g, r, c); g.reach = 0.6 + 0.4 * Math.sin(t * 3.1); g.head = -0.35 + 0.15 * k; g.hyaw = 0.3 * Math.sin(t * 1.3); break; } mouthDown(g, r, c, 0.55 + 0.3 * k); g.nyaw = 0.35 * Math.sin(t * 1.9); g.stamp = 1; g.curl = 0.4 + 0.5 * k; g.trunk = -0.1; break; }
    case 'roar': {      // one deep breath, then the voice, again and again
      const u = (t * 0.32 + s) % 1, k = u < 0.18 ? smooth(u / 0.18) : u < 0.72 ? 1 : u < 0.86 ? 1 - smooth((u - 0.72) / 0.14) : 0, shake = k * 0.05 * Math.sin(t * 21);
      if (r.trunk.length) { g.trunk = mix(-0.1, -3.3, k); g.curl = 0.12; g.head = 0.28 * k;       // trunk up like a trumpet
        g.df = -0.03 * k; g.stamp = 0.4 * k; }
      else if (L.voice === 'wheeze') {
        // An open-mouthed wheeze, then a quicker series of short honks.
        const gape=smooth(clamp(Math.min(u/.14,(.46-u)/.17),0,1));
        const honks=smooth(clamp(Math.min((u-.39)/.09,(.88-u)/.09),0,1))*(.5-.5*Math.cos(u*45));
        g.jaw=.053+1.22*gape+.32*honks;
        bend(g,r,.105*gape+.036*honks);
        g.head=-.241*gape-.051*honks;
        g.ears=.15*gape+.16*honks;
        g.df=.063*gape;
        g.nyaw=.121*sway;
      }
      else if (L.voice === 'stamp') { g.stamp = .91 * k; g.head = -.21 * k; g.jaw = .52 * k; g.ears = .71 * k; }
      else if (L.voice==='howl'&&c.howl!==undefined){
        sit(g,r,c);
        const q=c.howl,breath=smooth(clamp(q/.52,0,1));
        const up=smooth(clamp(Math.min((q-.21)/.69,(3.86-q)/.91),0,1));
        const open=smooth(clamp(Math.min((q-.48)/.29,(3.22-q)/.59),0,1));
        const hill=clamp(c.incline??0,-.49,.49);
        bend(g,r,.12+.107*up-hill*.46);
        g.jaw=open*(.41+.052*Math.sin(q*7.5+s)+.023*Math.sin(t*22));
        g.head=-.442+.805*up+.033*open*Math.sin(q*4+s)-hill*.54-.616*g.jaw;
        g.ears=.56*up;
        g.df=-.04*breath*(1-.83*open);
        g.nyaw=.079*Math.sin(q*2.1+s);
      }
      else if (L.voice === 'howl') { sit(g, r, c); bend(g, r, L.foldHock?0.27*k:0.55*k); g.head = mix(-0.3, L.foldHock?.34:.75, k) + shake; g.jaw = 0.42 * k; g.ears = 0.7 * k; }
      else if (L.voice === 'drum') {
        g.rear = L.rear * .4 + .75;
        g.dh = .12;
        bend(g, r, -.3);
        g.head = L.chest ? -.49 + .04*k : -.35 + .1*k;
        g.reach = L.chest ? 1 : .6 + .4*Math.sin(t*17);
        g.jaw = .2*k;
      }
      else { bend(g, r, mix(-0.1, r.legs.length > 2 ? 0.3 : 0.12, k)); g.head = mix(0, 0.12, k) + shake; g.jaw = 0.95 * k; g.fx = 0.05 * k; g.df = -0.02 * k; g.ears = 0.6 * k; g.tail = 0.25 * k; g.wing = 0.35 * k; }
      break;
    }
    case 'roll': {
      if(c.wallow) {
        const {front,back,rub,lean,sweep}=c.wallow, side=s>.5?1:-1;
        // Heavy animals kneel and scrub a flank rather than turning
        // upside down. The nose and ears stay above the mud.
        g.df=front;g.dh=back;g.foldF=front;g.foldH=back;
        g.roll=side*lean*(L.softTrunk?.66:1.17);
        bend(g,r,.19*front+.12*rub*Math.sin(sweep));
        g.head=.096*front;g.hyaw=-side*.187*rub;
        g.ears=.65*rub;g.tail=.37*front;
        break;
      }
      // A dry dust bath, wriggling on the back with legs in the air.
      if (r.legs.length < 4) { sit(g, r, c); g.wing = 0.5 * Math.abs(Math.sin(t * 9)); break; }
      const q=s>.5?1:-1,beat=c.dust?.phase??t*2.35+s*9;
      const swing=.5-.5*Math.cos(beat);
      const {front=1,back=1,rock=1,flank=false}=c.dust??{};
      g.dust=front;g.df=front;g.dh=back;
      g.foldF=front*(flank?1:1-rock);g.foldH=back*(flank?1:1-rock);
      if(flank){
        g.limp=rock;
        g.roll=q*rock*(.61+.48*swing);
        bend(g,r,.164*front+.099*rock*Math.sin(beat));
        g.head=.156*front;g.hyaw=-q*.22*rock;
      }else{
        g.limp=rock;g.roll=q*rock*(1.43+1.34*swing);
        bend(g,r,(-.26-.18*swing)*front);
        g.head=-.14*rock;g.hyaw=-.17*q*rock;g.nyaw=-.24*q*rock;
      }
      g.tail=.23*back;g.coil=.26*Math.sin(beat+.68)*rock;
      g.jaw=.042*rock;g.ears=.71*rock;g.trunk=-.6*front;g.curl=.8*front;
      break;
    }
    case 'groom': {
      const q = s > 0.5 ? 1 : -1, lick = Math.sin(t * 5.2);
      if (L.sleep[0] === 'tuck' || L.sleep[0] === 'stork' || r.legs.length < 4) { bend(g, r, r.neck.length > 1 ? 0.5 : -0.1); g.nyaw = 1.5 * q; g.hyaw = 0.9 * q + 0.12 * lick; g.head = -0.7 + 0.12 * lick; g.wing = 0.4; }      // a bird works through its feathers
      else if (L.hand) { sit(g, r, c); g.reach = 0.55 + 0.25 * Math.sin(t * 3); g.head = -0.4 + 0.1 * lick; g.hyaw = 0.5 * q; g.nyaw = 0.4 * q; }
      else if (L.sit === 'dog') { sit(g, r, c); const wash = mood(t, 5, 0.6, s); g.stamp = 0; g.head = -0.55 + 0.1 * lick * wash; g.nyaw = wash ? 0.25 * q : 0.95 * q; g.hyaw = wash ? 0.3 * q + 0.1 * lick : 0.7 * q; g.jaw = 0.12; g.lift = wash; }       // washes a paw, then its shoulder
      else { bend(g, r, -0.35); g.nyaw = 1.15 * q; g.hyaw = 0.95 * q; g.head = -0.25 + 0.12 * lick; g.trunk = -0.4; g.curl = -1.2; }
      break;
    }
    case 'rear': {      // up on the hind legs, and down again after a good look
      if(c.scent!==undefined){
        const q=c.scent,rise=smooth(clamp(Math.min((q-.61)/1.482,(7.731-q)/1.25),0,1));
        const feel=smooth(clamp(Math.min((q-2.011)/.38,(6.359-q)/.72),0,1));
        const turn=Math.sin(q*1.79+s)*feel,nose=feel*(.5-.5*Math.cos(q*10.19+s*9));
        const hill=clamp(c.incline??0,-.4,.4);
        g.rear=rise*(1.416-hill*.87+.025*turn);
        g.dh=.213*rise;g.df=.253*rise;
        g.paw=rise;g.hx=.045*rise;
        bend(g,r,-rise*(.642+.125*turn));
        g.head=rise*(-.432+.114*turn+.089*nose);
        g.nyaw=turn*.318;g.hyaw=.203*turn;
        g.ears=-.121*rise+.136*nose;
        g.jaw=.045*rise+.063*nose;
        g.tail=.157*rise;
        break;
      }
      const u = L.airing ? 0.3 : (t * 0.2 + s) % 1, k = u < 0.16 ? smooth(u / 0.16) : u < 0.62 ? 1 : u < 0.78 ? 1 - smooth((u - 0.62) / 0.16) : 0, hoof = L.sit === 'sternal' && !L.hand, a = hoof ? 0.72 : 1.05;
      if (r.legs.length < 4) { bend(g, r, 0.35 * k); g.head = 0.1; g.wing = 0.9 * k; g.nyaw = 0.5 * wave(t, s); break; }
      g.rear = a * k; g.dh = 0.1 * k; g.hx = hoof ? 0 : 0.12 * k; g.paw = k; bend(g, r, -a * 0.35 * k); g.head = -a * 0.35 * k; g.nyaw = 0.6 * wave(t * 0.9, s) * k; g.ears = -0.1; g.jaw = 0.12 * k; g.trunk = -2.9 * k; g.tail = 0.3 * k; break;
    }
    case 'court':
      // Upright and still from the shoulders down: the feet do the talking. The neck and wings follow the clock in plan.pose.
      if (L.display === 'tread') { bend(g, r, 0.14); g.head = -0.05; g.tail = 0.55; break; }
      bend(g, r, 0.22 + 0.06 * Math.sin(t * 2)); g.head = -0.12 + 0.1 * Math.sin(t * 2.2); g.tail = 0.7; g.fan = c.male ? 1 : 0; g.wing = c.male ? 0.75 : 0.15; g.jaw = 0.1; g.nyaw = 0.2 * Math.sin(t * 1.3); g.curl = 1.4; g.trunk = -0.8; break;
  }
  if (c.shore && (c.act==='walk'||c.act==='idle'||c.act==='swim')) {
    const {stroke,wet,pitch}=c.shore;
    g.limp=stroke;
    // Hold the nose above the water when the forelegs have already
    // stepped down the bank. A long-legged wader keeps its own neck pose.
    if (!L.wade && L.swimPitch>-1) {
      g.head+=Math.max(0,-pitch)*.72+wet*.064;
      g.rear=L.swimPitch*stroke;
      if (L.softTrunk) {
        // Lift the tip first, then arch the whole trunk as a snorkel.
        const lift=smooth(clamp((wet-.16)/.69,0,1));
        g.trunk=mix(g.trunk,-2.35+.143*Math.sin(t*1.26+s*6),lift);
        g.curl=mix(g.curl,.11+.37*(1-lift),Math.min(1,1.9*lift));
        g.ears+=.52*lift;
      }
    }
  }
  if(c.river){
    const m=c.river;
    // The muzzle leads the way down. Ears fold, then flick water
    // clear as the nostrils break the surface on the upward push.
    const up=1-m.under;
    g.rear=m.tilt+.023*up;
    g.n0=.084*up-.065*m.under+.05*m.push;
    g.head=.107*up+.071*m.push-.052*m.under;
    g.ears=.17+.68*m.under+.53*m.inhale*Math.sin(m.t*1.94);
    g.nyaw=.037*Math.sin(m.t*.089);
    g.jaw=.042*m.inhale;g.tail=.14+.33*m.push;
    g.df=.071*m.settle;g.dh=.09*m.settle;
  }
  if(c.twig){
    const {cut,bite,push,grip}=c.twig;
    const afloat=c.shore?.stroke??(c.act==='swim'?1:0);
    g.nyaw=g.hyaw=0;
    bend(g,r,-.355*cut+.064*bite+.153*grip+.433*push+afloat*.092);
    g.head=-.092*cut-.097*bite-.031*grip+.126*push;
    g.df+=.115*cut;g.fx+=.094*cut+.124*push;
    g.rear+=.337*push;g.dh+=.052*push;g.reach+=.179*push;
    g.ears=.27*cut;
    g.limp=Math.max(g.limp,afloat);
  }
  if(c.paddling){g.limp=1;g.rear=L.swimPitch;g.df=g.dh=g.foldF=g.foldH=0;}
  if(L.display==='fan'&&c.male)g.fan=c.act==='idle'?.1+.84*pulse(t,10.4,4.5,s):c.act==='roar'?1:g.fan;
  if(L.display==='dance'||L.display==='bow'||L.display==='tread')g.fan=c.act==='court'?1:L.display==='dance'&&c.act==='play'?.66:0;
  if (g.df > .5 && r.trunk.length) { g.trunk = -1; g.curl = .9; }
  if (c.wallow && L.softTrunk) {
    g.trunk=-1.32*c.wallow.front;
    g.curl=.44*c.wallow.front+.28*c.wallow.lean;
  }
  if (L.upright && g.df < 0.5) { g.rear += L.upright * c.run; g.reach = Math.max(g.reach, c.run); g.head -= L.upright * 0.5 * c.run; }
  if (c.act !== 'walk' && c.act !== 'run') g.tail *= L.tailUp;
  if (c.droop > 0 && g.df < 0.9) { g.n0 -= 0.28 * c.droop; g.ears = Math.max(g.ears, 0.5 * c.droop); g.still = Math.max(g.still, 0.5 * c.droop); }
  if (c.lowRoof && (c.act === 'walk' || c.act === 'run' || c.act === 'idle')) {
    bend(g, r, mix(g.n0 + g.n1, -1.54, c.lowRoof));
    g.head = mix(g.head, .96, c.lowRoof);
    g.df = g.dh = .12 * c.lowRoof;
  }
  return g;
}
/** What a tank animal wants to do with itself. The strokes come from swimmer() and from its own plan.pose, which read these numbers. */
function afloat(g: Pose, r: Rig, c: Cue): Pose {
  const t = c.t, s = c.seed, look = clamp(c.look, -r.plan.look, r.plan.look);
  switch (c.act) {
    case 'sleep': g.still = 0.9; g.limp = 1; g.ears = 0.6; break;
    case 'sit': g.still = 0.6; g.limp = 0.6; g.reach = 0.5 + 0.5 * mood(t, 6, 0.5, s); g.hyaw = look * 0.5 + 0.2 * wave(t * 0.5, s); break;
    case 'idle': g.still = 0.4; g.hyaw = look * 0.5 + 0.25 * wave(t * 0.5, s); g.head = 0.12 * wave(t * 0.6, s + 0.4); break;
    case 'eat': g.jaw = 0.14 + 0.14 * Math.sin(t * 6); g.head = -0.18 + 0.2 * Math.sin(t * 2.4 + s * 9); g.hyaw = 0.3 * Math.sin(t * 1.3 + s * 5); g.reach = 1; g.curl = 1; break;
    case 'drink': g.jaw = 0.06; break;
    case 'enrich': g.head = 0.28 * Math.sin(t * 2.7 + s * 9); g.hyaw = 0.35 * Math.sin(t * 1.7); g.jaw = 0.1 * mood(t, 2, 0.4, s); g.reach = 0.5 + 0.5 * Math.sin(t * 1.9); g.curl = 0.6; break;
    case 'play': g.hyaw = 0.3 * Math.sin(t * 2.3 + s * 9); g.roll = 0.85 * Math.sin(t * 0.9 + s * 9); g.jaw = 0.12 * mood(t, 2.5, 0.4, s); g.wing = 0.5; break;
    case 'social': g.hyaw = 0.4 * wave(t * 0.7, s); g.roll = 0.35 * wave(t * 0.6, s + 0.3); break;
    case 'court': g.roll = 1.25 * Math.sin(t * 0.7 + s * 9); g.wing = 0.8; g.hyaw = 0.3 * Math.sin(t * 1.3); break;
    case 'hide': g.still = 0.95; g.ears = 1; g.head = -0.1; g.hx = 1; break;
    case 'pace': g.head = -0.08; g.ears = 0.5; break;
    case 'show': g.jaw = 0.3 * c.over; g.wing = 0.9 * c.over; break;
    case 'roar':
      if (r.plan.swimmer!.haul === 'elephant' && c.dry > .15) {
        // Up first, then a long rattling bellow on each breath. The trunk stays half full between them.
        const u = (t * .27 + s) % 1, k = smooth(clamp(Math.min(u / .13, (.8 - u) / .12), 0, 1)), bull = c.male && c.grown > .6;
        g.rear = bull ? 1 : .34; g.trunk = bull ? .45 + .55 * k : 0; g.jaw = k * (bull ? .96 : .42) * (1 + .1 * Math.sin(t * 19)); g.head = .1 * Math.sin(t * .9 + s * 9); break;
      }
      g.jaw = 0.5 * Math.max(0, Math.sin(t * 2.2)); g.head = 0.25; break;
    case 'roll': g.roll = 1.6 * Math.sin(t * 1.1 + s * 9); break;
    case 'groom': g.reach = 1; g.hyaw = 0.5 * wave(t, s); g.curl = 0.6; break;
    default: break;
  }
  const w = r.plan.swimmer!;
  if (w.back && c.air > 0.5 && (c.act === 'sleep' || c.act === 'sit' || c.act === 'eat' || c.act === 'enrich' || c.act === 'idle' || c.act === 'social')) { g.roll = Math.PI; g.head *= 0.5; return g; }
  if (c.act === 'swim' || c.act === 'run' || c.act === 'play' || c.act === 'show') g.fan = 1;
  if (c.droop > 0) { g.still = Math.max(g.still, 0.5 * c.droop); g.roll += 0.28 * c.droop * (s > 0.5 ? 1 : -1); }   // an ailing fish lists
  return g;
}
/** In a hot spring: down on its seat with the water round its chest, hands on its knees, hardly moving. Whoever does not sit upright lies down in it. */
function soak(g: Pose, r: Rig, c: Cue): void {
  const upright = r.plan.sit === 'upright' || r.plan.sit === 'squat', nod = Math.sin(c.t * 0.42 + c.seed * 9); sit(g, r, c); g.still = 0.75;
  if (upright) { g.reach = 0; g.fx = 0.5; g.head += 0.12 + 0.07 * nod; } else { bend(g, r, 0.12 + 0.03 * nod); g.head = 0.06; }
  g.nyaw = 0.22 * wave(c.t * 0.2, c.seed); g.hyaw = 0.2 * wave(c.t * 0.16, c.seed + 0.4); g.jaw = 0;
}
/** Hands that turn on the arm, as those of a monkey do. */
const wrists = (r: Rig): boolean => !!r.plan.hand && r.legs.some(l => l.front && l.foot >= 0);
function sit(g: Pose, r: Rig, c: Cue): void {
  switch (r.plan.sit) {
    case 'dog': if (c.peek) { g.df = g.dh = 0.86; g.foldF = g.foldH = 0.12; bend(g, r, 0.1); g.tail = 0.05; g.still = 0.3; break; }      // flat on its belly with its feet under it
      if (c.act === 'sit' && c.style > 0.42) { g.df = g.dh = 1; g.foldF = g.foldH = 1; bend(g, r, 0.1); g.head = 0.02; g.tail = 0.1; break; }       // stretched out like a sphinx, head up
      g.df = -0.03; g.dh = r.plan.foldHock?1.173:1.08; g.sat = 1; bend(g, r, 0.12); g.head = -0.38; g.tail = 0.2; break;     // the head stays level while the back slopes
    case 'upright': g.dh = 1; g.rear = r.plan.rear; g.foldH = 0; g.hx = 1; g.reach = 0.3; bend(g, r, -r.plan.rear * 0.45); g.head = -r.plan.rear * 0.5; break;
    case 'squat': g.dh = 1; g.rear = r.plan.rear; g.foldH = 1; g.fx = 0.12; bend(g, r, -r.plan.rear * 0.4); g.head = -r.plan.rear * (r.neck.length ? 0.52 : 0.92); if (wrists(r)) { g.lap = 1; g.fx = 0; } break;
    case 'haunch': g.dh = 0.3; g.rear = 0.12; g.reach = 0.2; g.head = -0.05; break;
    case 'perch': g.df = g.dh = 1; g.foldH = 1; break;
    default: g.df = g.dh = 1; g.foldF = g.foldH = 1; bend(g, r, 0.06 * wave(c.t * 0.5, c.seed)); break;
  }
}

/** How far a body at rest has to be raised so that thigh, shoulder or chin lie on the ground and not in it. Tried out once for each way of resting. */
function bed(r: Rig, c: Cue, g: Pose): number {
  const key = `${c.ledge?'ledge':c.bath ? 'bath' : c.peek ? 'peek' : c.act}${c.act === 'sleep' ? c.lowRoof ? 'fold' : Math.floor(c.style * r.plan.sleep.length) : c.style > 0.42}${c.seed > 0.5}`, have = r.beds.get(key); if (have !== undefined) return have;
  const p = newPose(); p.toward(g, 1, 1); const j = animate(r, { ...c, t: 5, phase: 0, speed: 0, mv: 0, run: 0, slope: 0, bank: 0, droop: 0, p }),m=j.m; let low = 0;
  r.geo.forEach((q,i)=>{
    const v=q.attributes.position,o=i*12;
    // Include the shortened span from hip to hock. The ordinary rest
    // mesh would put the knee well beyond its actual folded position.
    const scale=j.pads>0?j.sy[i]:1;
    if(v)for(let k=0;k<v.count;k++)low=Math.min(low,m[o+4]*v.getX(k)+m[o+5]*v.getY(k)*scale+m[o+6]*v.getZ(k)+m[o+7]);
  });
  const up = Math.max(0, -low - 0.004 * r.spec.len); r.beds.set(key, up); return up;
}
/** Ease the animal's posture toward what its act asks for. dt of Infinity snaps. */
export function settle(r: Rig, c: Cue): void {
  const g = posture(r, c); if (c.ledge){
    // A rest begins on a different clock from the air arc. Do not
    // cache a transient launch crouch as the usual sitting height.
    if(c.ledge.rest===1)g.up=bed(r,c,g);
  }else if (!r.plan.swimmer && !r.plan.serpentine && (c.act === 'sleep' || c.act === 'sit' || c.act === 'hide' || c.bath || c.tend || r.plan.squat?.includes(c.act))) g.up = bed(r, c, g);
  const p = c.p, slow = c.dust?7.6:c.ledge?18:c.porpoise?13:c.pursuit?9.6:c.fishing?10.8:c.meal?5.8:c.act === 'sleep' || c.act === 'sit' || g.df > 0.9 || p.df > 0.9 ? 2.2 : c.act === 'eat' || c.act === 'drink' ? 3.2 : 6;
  const k = 1 - Math.exp(-c.dt * slow), q = 1 - Math.exp(-c.dt * Math.max(slow, 7));
  p.toward(g, k, q);
}

/** How much longer than natural a step is drawn before the rest of the way is flown. */
const FULL_REACH = 1.45;
/** Stride length in drawing metres, for turning distance covered into stride position. */
export function strideOf(r: Rig, run: number, speed: number, reach = 1): number {
  if (r.plan.serpentine) return .51 * r.spec.len * reach;
  const a = GAITS[r.plan.walk], b = GAITS[r.plan.run], full = Math.min(mix(a.stride, b.stride, run) * r.legH * r.plan.stride, r.swing);
  return full * clamp(speed / (full * 0.9), 0.45, 1) * reach;   // slow steps are short steps
}

/** Strides a second at a walk before it has to break into a run. At three times the clock a walking herd trots, and at eight it gallops. */
export const hurry = (r: Rig, speed: number): number => clamp((speed / strideOf(r, 0, speed) - 2.3) / 1.7, 0, 1);

/** Fill the joints for one animal. */
export function animate(r: Rig, c: Cue): Joints {
  const J = r.joints, L = r.plan, p = c.p, t = c.t, s = c.seed, A = GAITS[L.walk], B = GAITS[L.run], live = 1 - p.still, h = r.legH, H = c.phase * TAU;
  if (c.rides) return clinging(r, c);
  if (c.hold) return aloft(r, c);
  J.reset();
  if (L.serpentine && L.pose) {
    L.pose(J, c);
    compose(J, 0);
    compose(J, 1);
    return J;
  }
  const bounce = mix(A.bounce, B.bounce, c.run) * c.mv * h, gp = mix(A.pitch, B.pitch, c.run) * c.mv, duty = mix(A.duty, B.duty, c.run) / Math.max(1, c.reach / (r.swing < Infinity ? 1.1 : FULL_REACH));     // beyond the reach of its legs an animal covers ground in the air, and each foot is down for less of the stride

  /* body */
  // Keep the breath continuous when the animal settles. Switching clock
  // rates mid-breath made the ribcage jump at the start and end of sleep.
  const rate = 2.48 - .92*clamp(r.spec.size,0,1) + .26*(s-.5);
  const breath = (Math.sin(t*rate+s*9) + .13*Math.sin(2*t*rate+s*18)) * (.009+.006*p.still);
  if (!r.spec.continuous) { J.sy[0] = 1 + breath; J.sz[0] = 1 + breath * 1.2; }
  const hopping = (L.run === 'hop' ? 1 : 0) * c.mv, air = hopping ? Math.max(0, Math.sin((Math.PI * (c.phase - duty)) / (1 - duty))) * (c.phase > duty ? 1 : 0) : 0;
  const lift = hopping ? bounce * (0.45 + 0.55 * c.run) * air - 0.06 * h * hopping * (1 - air) : bounce * (c.run > 0.5 && (L.run === 'gallop' || L.run === 'bound') ? -Math.cos(H - 0.9) : -Math.cos(2 * H + 0.4));
  const wob = Math.sin(H) * L.heave * c.mv, clear = r.belly - r.spec.len * 0.008;
  const dF = p.df * clear * (p.df > 0 ? r.squat : 1), dH = p.dh * clear * (p.dh > 0 ? mix(r.squat, 1, p.sat) : 1), span = Math.max(0.2, r.hipF[0] - r.hipH[0]);
  // A sitting canid braces its forelegs under the shoulders. Account
  // for foreshortening of the back as the rump drops, so the front
  // paws do not roll back onto the heel.
  const relax=Math.atan2(dH-dF,span),brace=L.foldHock?p.sat:0;
  const sprint=L.flexRun&&r.foldedTail?.waist&&Math.abs(p.nest)<.0001?
    L.flexRun*c.run*c.run*c.mv*(1-p.limp)*(1-p.sat):0;
  const fall=brace?mix(relax,Math.asin(clamp((dH-.006*h)/span,0,.85)),brace):relax, gallop = gp * Math.cos(H - 0.35)*(1-.48*sprint);
  const pitch = fall + p.rear + gallop, at0 = r.parts[0].at, cp = Math.cos(pitch), sp = Math.sin(pitch), bx = at0[0] - r.hipH[0], by = at0[1] - r.hipH[1];
  J.rz[0] = pitch; J.rx[0] = p.roll + wob;
  let ty = r.hipH[1] - dH + lift - Math.sin(gallop) * span * 0.5 + bx * sp + by * cp;
  if (r.legs.length > 2 || L.sit !== 'haunch') ty -= 0.025 * h * c.mv;     // moving legs are never quite straight
  const side = Math.abs(Math.sin(p.roll)), over = Math.abs(p.roll); if (over > 0.25 && !L.swimmer) { const tall = (r.back - r.belly) / 2, cr = Math.cos(p.roll); ty = mix(ty, Math.sqrt((tall * cr) ** 2 + (r.lieW * side) ** 2) + (at0[1] - r.mid) * cr, Math.min(1, (over - 0.25) / 1.1)); }      // however far over, whatever is lowest lies on the ground
  J.ox[0] = r.hipH[0] + bx * cp - by * sp - at0[0]; J.oy[0] = ty + p.up - at0[1]; J.oz[0] = 0;
  if (L.walk === 'waddle') { J.rx[0] += Math.sin(H) * 0.16 * c.mv * (1 - p.limp); J.oz[0] = -Math.sin(H) * 0.05 * h * c.mv; }

  /* neck and head */
  const nod = c.mv * (L.bob ? 0 : 0.035) * Math.sin(2 * H + 0.8), N = r.neck.length, small = live * (1 - c.mv * 0.6);
  // Birds hold the head still in space, then throw it forward: a sawtooth against the walk.
  let bob = 0; if (L.bob) { const q = (c.phase * 2) % 1; bob = L.bob * c.mv * (1 - c.run * 0.6) * (q < 0.7 ? q / 0.7 : 1 - (q - 0.7) / 0.3) - L.bob * 0.5 * c.mv; }
  for (let i = 0; i < N; i++) { const n = r.neck[i]; J.rz[n] = (i === 0 ? p.n0 : i === 1 ? p.n1 : p.n2) + (nod + bob) * r.w(i) - (i === 0 ? gallop * 0.5 : 0); J.ry[n] = -p.nyaw / N; }
  if (r.head >= 0) {
    J.rz[r.head] = p.head - (fall-relax) - bob - nod * 0.5 - gallop * 0.4 + 0.02 * small * wave(t * 1.7, s); J.ry[r.head] = -(p.hyaw + (N ? 0 : p.nyaw)); J.rx[r.head] = p.tilt;
    const g = 1 - c.grown;
    J.grow[r.head] = 1 + (r.spec.continuous ? .18 : .3) * g;
    if (!r.spec.continuous) {
      J.sx[r.head] = 1 - .16 * g;
      if (r.jaw >= 0) J.sx[r.jaw] = 1 - .16 * g;
    }
  }
  if (r.jaw >= 0) { const open = Math.min(L.bite ?? 9, p.jaw + (L.gape ?? 0.55) * pulse(t, L.gape ? 9 : 16, 1.9, s) * live * (!c.river && (c.act === 'idle' || c.act === 'sit' || (L.gape && c.act === 'swim')) ? 1 : 0)); J.rz[r.jaw] = -open; if(r.head>=0)J.rz[r.head] += open * 0.75; }     // big jaws open upward
  for (const e of r.ears) {
    const sd = r.parts[e].side, f = pulse(t, 3.4, 0.22, s + sd * 0.31) * (1 - 0.7 * p.still);
    J.rz[e] = p.ears * 1.05 + f * 0.35; J.ry[e] = sd * (f * 0.5 - 0.12 * small * wave(t * 0.6, s + sd)); J.rx[e] = -sd * p.ears * 0.25;
  }

  if (p.rear > 0.01) { const k = Math.min(1, p.rear * 2.5) * fall; if (N) { J.rz[r.neck[0]] -= k * 0.4; J.rz[r.head] -= k * 0.5; } else if (L.sit === 'squat') J.rz[r.head] -= k * 0.9; }     // sat upright, it still looks straight ahead

  /* tail */
  const T = r.tail.length;
  for (let i = 0; i < T; i++) {
    const n = r.tail[i], lag = i * 0.7;
    let sw = 0, up = p.tail / T;
    if (L.tail === 'swish') sw = live * (0.09 * Math.sin(t * 1.6 + s * 20 - lag) + 0.55 * pulse(t, 4.5, 0.9, s + 0.13) * Math.sin(t * 7 - lag)) + c.mv * 0.1 * Math.sin(H - lag);
    else if (L.tail === 'sway') sw = live * 0.13 * Math.sin(t * 0.9 + s * 20 - lag) * (i + 1) * 0.6 + c.mv * 0.12 * Math.sin(H - lag);
    else if (L.tail === 'counter') { sw = live * 0.03 * Math.sin(t * 0.8 + s * 20 - lag); if (hopping) up += (0.12 + air * 0.35) * hopping / T; else sw -= c.mv * 0.06 * Math.sin(H); }
    J.rz[n] = -up - (i === 0 ? 0 : 0.03 * small * wave(t, s + i)); J.rx[n] = sw; J.ry[n] = sw + p.coil / T * 1.6;
    if (i === 0) J.rz[n] -= pitch * (L.tail === 'counter' ? 1 : 0.7);      // the tail keeps its own angle to the ground
  }
  if (T&&c.paddle){
    const stroke=c.shore?.stroke??p.limp;
    // The paddle steers underwater. On land it slides behind the hips.
    J.ry[r.tail[0]]+=c.mv*(.057+.202*stroke)*Math.sin(H*.5-.84);
    J.rz[r.tail[0]]-=stroke*(.226+.047*Math.cos(H));
  }
  if (T && c.beam) J.rz[r.tail[0]] += 0.35 * c.beam;      // on a rope there is nothing under a tail to lie on
  else if (T && !L.swimmer && p.limp < 0.5 && over < 0.25) {
    const q = r.parts[r.tail[0]].at, y = J.oy[0] + at0[1] + (q[0] - at0[0]) * sp + (q[1] - at0[1]) * cp;
    // The resting correction is computed for the whole pose. Raising
    // the body must not lower the tip again on a long, folded tail.
    J.rz[r.tail[0]] = Math.min(J.rz[r.tail[0]], r.tailLimit(y - p.up) - pitch);
    if (r.foldedTail && Math.abs(p.nest) > .0001) {
      const f = r.foldedTail, a = r.tail[0], b = r.tail[1], w = Math.abs(p.nest);
      J.rx[a] *= 1 - w;
      J.ry[a] = J.ry[a] * (1 - w) + f.yaw * p.nest;
      J.rz[a] = mix(J.rz[a], f.pitch - pitch, w);
      J.rx[b] = J.rx[b] * (1 - w) + f.roll * p.nest;
      J.ry[b] = J.ry[b] * (1 - w) + f.turn * p.nest;
      J.rz[b] = mix(J.rz[b], f.tip, w);
    }
  }

  /* trunk, wings */
  const K = r.trunk.length;
  for (let i = 0; i < K; i++) { J.rz[r.trunk[i]] = -p.trunk / K + p.curl * (p.curl > 0 ? 0.25 + 0.5 * i : 0.4 * i * i * 0.75 + 0.1 * i) + 0.05 * live * wave(t * 0.9 - i * 0.5, s) * (i + 1); J.ry[r.trunk[i]] = 0.1 * live * wave(t * 0.6 - i * 0.6, s + 0.4) * (i + 1); }
  for (const w of r.wings) { const sd = r.parts[w].side; J.rx[w] = -sd * (p.wing * 1.15 + 0.05 * c.mv * c.run * Math.abs(Math.sin(H))); J.ry[w] = sd * p.wing * 0.35; }

  if (L.swimmer) swimmer(r, c, J);
  if (L.walk === 'sprawl') { const y = 0.11 * c.mv * Math.sin(H); J.ry[0] += y; for (const n of r.neck) J.ry[n] -= y / N; if (!N && r.head >= 0) J.ry[r.head] -= y; for (let i = 0; i < T; i++) J.ry[r.tail[i]] += c.mv * 0.2 * Math.sin(H - 1.1 - i * 0.9) + p.limp * 0.32 * Math.sin(t * 2.6 - i * 0.9); }
  if (L.pose) L.pose(J, c);
  if(L.swimmer?.haul && c.dry>0)haulPose(J,c,L.swimmer.haul);
  if(c.carriedBySwan&&r.neck.length===2&&r.head>=0){
    const k=c.carriedBySwan,[base,upper]=r.neck;
    // A tiny passenger settles against the shoulders, the chin tucked
    // clear of its parent's neck even when the pair turn into a bend.
    J.rz[base]+=k*.706;
    J.rz[upper]-=k*1.18;
    J.rz[r.head]+=k*.334;
    J.ry[r.head]+=k*.217*Math.sin(c.t*1.54);
  }
  if(c.pondMeal)pondPose(J,c.pondMeal);
  if(c.station){
    const {working,offer,side,stroke}=c.station;
    J.rz[0]=mix(J.rz[0],working?-.15*stroke:.218,offer);
    J.rx[0]=mix(J.rx[0],side*(working?.13*stroke:-.19),offer);
    if(!working)for(const i of r.fins){
      J.ry[i]*=1-.74*offer;
      J.rx[i]+=offer*r.parts[i].side*.281;
    }
  }
  if(c.hunt){
    J.rz[0]=c.hunt.angle;
    J.rx[0]*=.06;
    J.oy[0]*=.1;
  }
  if(c.current){
    // A somersault traverses a full two pi. Blend out the free swim,
    // never the absolute angle, or the animal would rewind on exit.
    const {pulse,bank,pitch,feed}=c.current;
    J.rz[0]=J.rz[0]*(1-.96*pulse)+pitch;
    J.rx[0]=J.rx[0]*(1-.96*pulse)+bank;
    J.ry[0]*=1-.85*pulse;
    J.oy[0]*=1-.86*pulse;
    if(r.jaw>=0&&feed>0){
      J.rz[r.jaw]=Math.min(J.rz[r.jaw],-.413*feed);
      J.sy[r.jaw]*=1+.12*feed;
    }
    const throat=J.at('throat');
    if(throat>=0)J.sy[throat]=1+feed*5.53;
  }
  if(c.reefBite){
    const {pitch:angle,engage,reach,jaw}=c.reefBite;
    J.rz[0]=mix(J.rz[0],0,engage)-angle;
    J.rx[0]*=1-.8*engage;
    J.oy[0]-=.023*engage*reach*r.spec.len;
    if(r.head>=0){
      J.ry[r.head]*=1-.94*engage;
      J.rz[r.head]-=.116*reach*engage;
    }
    const mouth=J.at('jaw');
    if(mouth>=0)J.rz[mouth]-=.231*jaw;
    const lips=r.duos.get('lip');
    if(lips){
      const scoop=.123*engage*(1-jaw),spread=.105*jaw;
      for(let i=0;i<2;i++){
        J.rz[lips[i]]-=.124*jaw;
        J.ry[lips[i]]+=(i?-1:1)*(scoop-spread);
      }
    }
  }
  // Cranes take turns jumping between bows. Raise the soles with the
  // body along a ballistic arc, then let the knees flex over landing.
  let jump=0;
  if(L.display==='dance'&&c.displayTime!==undefined){
    const phase=(c.displayTime-(c.male?1.55:2.16)+4)%4;
    const v=Math.min(1,phase/.47);
    jump=p.fan*4*v*(1-v);
    const squat=phase>3.68?(phase-3.68)/.32:phase<.63?1-phase/.63:0;
    J.oy[0]+=jump*.27-.07*p.fan*squat*Math.max(0,1-jump*1.9);
  }
  const four = r.legs.length===4 && L.inertia===undefined && !L.swimmer &&
    (L.walk==='lateral' || L.walk==='pacing' || L.walk==='diagonal' || L.walk==='amble');
  if (L.inertia !== undefined) balance(J, c, L.inertia);
  else if (four) quadruped(J,c,A.at[0],A.at[2],A.duty);
  // In a rotary gallop the two airborne phases look quite different.
  // Reach out flat, then arch the waist so the hind feet can overtake
  // the forefeet. Pivot the shoulders before solving either foreleg.
  const gather=sprint*Math.max(0,Math.cos(H+.79)),extend=sprint*Math.max(0,-Math.cos(H+.79));
  if(sprint>.0001){
    const flex=.264*gather-.109*extend;
    J.arch=-2*flex;
    const u=Math.cos(J.arch),v=Math.sin(J.arch);
    J.rz[0]+=flex;
    J.oy[0]+=Math.sin(flex)*span*.5+h*(.055*gather-.031*extend);
    for(let i=1;i<r.parts.length;i++){
      const part=r.parts[i];
      if(part.parent!==0||part.at[0]<=at0[0])continue;
      const x=part.at[0]-at0[0],y=part.at[1]-at0[1];
      J.ox[i]+=x*(u-1)-y*v;
      J.oy[i]+=x*v+y*(u-1);
    }
    // Counter the pitch of the pelvis to keep the eyes on the quarry.
    J.rz[r.neck[0]]-=flex*1.177+.133*sprint+gallop*.55*sprint;
    J.rz[r.head]+=flex*.171+.107*sprint+gallop*.474*sprint;
    J.rz[r.tail[0]]-=flex+(L.tail==='counter'?.466:.27)*sprint;
    J.rz[r.tail[1]]+=sprint*((L.tail==='counter'?1.111:.57)+.145*Math.sin(H));
  }
  compose(J, 0);
  if(L.levelPaws)J.pads=J.plantPads?1:Math.min(p.foldF,p.foldH)*(1-Math.abs(p.nest))*(1-p.limp);
  /* legs: put each foot where it belongs, then bend the leg to meet it */
  const S = strideOf(r, c.run, c.speed, c.reach) * duty * c.mv, up = mix(A.lift, B.lift, c.run) * L.lift * h * c.mv * (c.act === 'pace' ? 0.7 : 1);
  const tread = L.display === 'tread' && p.fan > 0.001 ? treadAt(c) : undefined;
  const knees = p.lap > 0.001;      // hands come to rest on the knees, so those have to be found first
  for (let n = 0; n < r.legs.length; n++) {
    const i = knees ? r.legs.length - 1 - n : n, l = r.legs[i], q = (l.front ? 0 : 2) + (l.side > 0 ? 0 : 1), off = mix(A.at[q], B.at[q], c.run);
    let ph = c.phase - off; ph -= Math.floor(ph);
    let fx: number, fy = 0;
    if (ph < duty) fx = S * (0.5 - ph / duty);
    else if (L.inertia !== undefined || four) {
      // Sweep back just before touchdown to meet the ground at its speed.
      const u = (ph - duty) / (1 - duty), v = Math.min(.88, (1 - duty) / duty);
      fx = S * ((1 + v) * u*u*u * (10 + u * (6*u - 15)) - v*u - .5);
      fy = up * Math.sin(Math.PI*u) * (1 + .19*Math.cos(Math.PI*u));
    } else { const u = (ph - duty) / (1 - duty); fx = S * (smooth(u) - 0.5); fy = up * Math.sin(Math.PI * Math.min(1, u * 1.05)); }
    if(sprint&&ph>duty){
      const free=Math.sin(Math.PI*(ph-duty)/(1-duty));
      // Lift a flexed wrist clear of the hind paw on the return.
      fy+=h*free*((l.front?.232:.092)*gather+.317*extend);
      fx+=h*free*(l.front?1:-1)*(.429*extend-.116*gather);
    }
    if(l.sprawl){
      if(L.croc)riverLeg(J,c,l,i,ph,duty,fx,fy);
      else sprawl(r,l,J,p,fx,fy,t);
      continue;
    }
    if(tread&&l.side===tread.side){fx+=h*.66*tread.lift*p.fan;fy+=h*.62*tread.lift*p.fan;}
    if(jump){fx-=jump*h*(l.side>0?.3:.12);fy+=jump*.27;}
    // A forepaw lifts and reaches ahead, then rakes the ground on the
    // return stroke. Solve the elbow after picking the paw target.
    if(c.fishing&&l.front&&l.side===c.fishing.side){
      // Lift first, reach out and hook the fish back under the chin.
      const f=c.fishing;
      fx=h*.697*f.reach;
      fy=h*(.51*f.paw-.142*f.strike);
    }
    if(c.ledge){
      const {u,air,cushion,ready,descending}=c.ledge;
      const lead=.076*l.side,stretch=clamp(u*1.94-.433+lead,0,1);
      if(l.front){
        fx+=h*(air*(.71+.182*stretch+lead)+.227*cushion-.08*ready);
        fy+=h*air*((descending?.553:.834)-.533*stretch+lead);
      }else{
        fx+=h*(air*(-.656+1.063*stretch-lead)+.192*ready-.11*cushion);
        fy+=h*air*(.118+.466*stretch);
      }
    }
    if(c.pursuit&&c.pursuit.age>=0&&l.front){
      const {age,grab,paw,finish}=c.pursuit;
      const beat=.61*age+(l.side>0?0:Math.PI);
      fx+=h*(.241*grab*(1-finish)+paw*.183*Math.sin(beat));
      fy+=h*(.32*Math.sin(grab*Math.PI)+paw*.29*Math.max(0,Math.cos(beat)));
    }
    if(c.dig&&l.front){
      const beat=c.t*12.6+(l.side>0?0:Math.PI);
      fx=h*(.11+.47*Math.sin(beat));
      fy=h*.41*Math.max(0,Math.cos(beat));
    }
    step[0] = fx; step[1] = fy; step[2] = air * hopping+jump; solve(r, l, J, p, c, i, ph, duty);
  }
  if (L.stroke) L.stroke(J, c);
  if (r.foldedTail?.waist && Math.abs(p.nest) > .0001) {
    // Bow about the waist after solving the legs. The rear half turns
    // with the root. The skin interpolates through the same arc to the
    // rigid shoulders, taking the neck and both forelegs with them.
    const angle = J.spine = -.76 * p.nest, sn = Math.sin(angle), co = Math.cos(angle);
    J.ry[0] -= angle / 2;
    compose(J, 0);
    for (let i = 1; i < r.parts.length; i++) {
      const part = r.parts[i];
      if (part.parent !== 0 || part.at[0] <= at0[0]) continue;
      const x = part.at[0] - at0[0] + J.ox[i], z = part.at[2] - at0[2] + J.oz[i];
      J.ox[i] += x * (co - 1) + z * sn;
      J.oz[i] += z * (co - 1) - x * sn;
      J.ry[i] += angle;
    }
  }
  compose(J, 1);
  if(L.swimmer?.haul && (c.dry>0||c.footing))onBeach(J,c,L.swimmer.haul,compose);
  else if (c.footing) levelFeet(J, c.footing);
  if(c.twigAim)reachBranch(J,c.twigAim);
  if(c.clams?.down)probeClam(J,c,c.clams,compose);
  if(c.meal?.pickup!==undefined&&p.reach>0)cupFruit(J,c.meal,c.meal.pickup,p.reach);
  if(c.puzzle!==undefined){
    // Between the barrel and the mouth, turn the morsel over in both
    // palms. Aim against the live jaw and use the fruit grasp solver.
    const len=r.spec.len,u=c.puzzle, ready=smooth(clamp(Math.min(u/.17,(1-u)/.094),0,1));
    const lift=smooth(clamp((u-.139)/.3,0,1)),bite=smooth(clamp((u-.61)/.201,0,1));
    const turn=Math.sin(u*24)*.031;
    cupFruit(J,{height:(.045+(.292+turn)*lift)*len,left:32-15*bite},
      (.397-.065*lift-.5*turn)*len,ready);
    const kernel=J.at('kernel');
    if(kernel>=0){
      compose(J,kernel,kernel+1);
      // The treat starts below the actual barrel. Roll along the
      // slope to the palms, then travel with the right hand.
      if(c.barrel&&u<.265){
        const [x,y,z]=c.barrel,m=J.m,i=kernel*12;
        const t=clamp(u/.265,0,1),roll=t*(2-t);
        const arc=.133*Math.sin(Math.PI*t)*(1-t);
        m[i+3]=mix(x*.806,m[i+3],roll);
        m[i+7]=mix(y*.806+.046*len,m[i+7],roll)+arc*len;
        m[i+11]=mix(z*.806,m[i+11],roll);
      }
    }
  }
  // However the numbers fall, nobody pushes a nose through the floor.
  if (r.head >= 0 && p.limp < 0.5 && !L.swimmer && !c.pondMeal) {
    const m = J.m, o = r.head * 12, at = r.parts[r.head].at, ux = r.muzzle[0] - at[0], uy = r.muzzle[1] - at[1], dx = m[o] * ux + m[o + 1] * uy, deep = -(m[o + 4] * ux + m[o + 5] * uy + m[o + 7] + c.slope * (dx + m[o + 3]));
    // The usual limit is the ground below the animal. Allow the muzzle
    // past the sloping lip of a pool, down to the surface of the water.
    const under=deep-(c.waterDrop??0);
    if (under > 0) { J.rz[r.head] += Math.sign(dx) * Math.min(0.7, under / Math.max(Math.abs(dx), 0.3 * Math.sqrt(ux * ux + uy * uy))); compose(J, r.head); }
  }
  if(p.dust>.01&&!L.swimmer&&r.legs.length>=4){
    groundRoll(J,smooth(clamp((Math.abs(p.roll)-.51)/.78,0,1)));
    if(c.footing)restOnSlope(J,c.footing,p.dust);
  }
  return J;
}
/** What this leap is: 0 a plain one, 1 with a spin, 2 on its tail. */
/** Solve just the neck chain towards the actual end of the twig.
 * Start with the usual browse pose. Small, bounded adjustments absorb
 * stride, breathing, sex and size variation without sliding the feet. */
function reachBranch(J:Joints,target:NonNullable<Cue['twigAim']>){
  const r=J.rig,h=r.head,[n,m]=r.neck;
  if(h<0||n===undefined||m===undefined||target.weight<=0)return;
  const w=smooth(target.weight),aim=r.aim(target.y);
  const base=[J.rz[n],J.rz[m],J.rz[h],J.ry[n],J.ry[m],J.ry[h]];
  J.rz[n]=aim.neck*r.w(0);J.rz[m]=aim.neck*r.w(1);J.rz[h]=aim.head;
  J.ry[n]=J.ry[m]=J.ry[h]=0;
  const M=J.m,o=h*12,a=r.parts[h].at,u=r.muzzle[0]-a[0],v=r.muzzle[1]-a[1];
  const forward=()=>{
    compose(J,n,n+1);compose(J,m,m+1);compose(J,h,h+1);
  };
  const point=(i:number)=>M[o+i]*u+M[o+i+1]*v+M[o+i+3];
  // Damped least squares in the sagittal plane, with a separate yaw.
  // Enough freedom to give the upper neck a gentle, continuous arc.
  for(let pass=0;pass<6;pass++){
    forward();
    const x=point(0),y=point(4),z=point(8);
    const dx=target.x-x,dy=target.y-y,dz=target.z-z;
    if(dx*dx+dy*dy+dz*dz<.0001)break;
    let xx=.018,xy=0,yy=.018;
    for(const i of [n,m,h]){
      const px=M[i*12+7]-y,py=x-M[i*12+3];
      xx+=px*px;xy+=px*py;yy+=py*py;
    }
    const det=xx*yy-xy*xy,hx=(yy*dx-xy*dy)/det,hy=(xx*dy-xy*dx)/det;
    for(const i of [n,m,h]){
      const d=(M[i*12+7]-y)*hx+(x-M[i*12+3])*hy;
      J.rz[i]=clamp(J.rz[i]+clamp(d,-.204,.204),i===h?-.31:-1.31,i===h?1.21:.33);
    }
    J.ry[n]=clamp(J.ry[n]-dz/Math.max(.85,x-M[n*12+3]),-.35,.35);
  }
  let k=0;
  for(const table of [J.rz,J.ry])for(const i of [n,m,h])table[i]=mix(base[k++],table[i],w);
  compose(J,1);
}

export const trick = (c: Cue): 0 | 1 | 2 => { const q = hash2(c.leaps, (c.seed * 997) | 0, 11); return q < 0.4 ? 0 : q < 0.75 ? 1 : 2; };
/** Tank animals: a travelling wave down the body, nose up to climb and down to dive, and a lean into every turn. */
/** Resolve both palms against the live mouth and the actual picking spot.
 * The body rocks back as the fruit comes up, so neither mark is fixed in
 * the frame of the chest. This also handles the siamang's separate arms. */
function cupFruit(J:Joints,meal:Pick<Meal,'height'|'left'>,spot:number,ready:number){
  const r=J.rig,P=r.parts,m=J.m,o=r.head*12,at=P[r.head].at,root=P[0].at,len=r.spec.len;
  const u=r.muzzle[0]-at[0],v=r.muzzle[1]-at[1];
  const lift=smooth(clamp((32-meal.left)/15,0,1)),curve=Math.sin(lift*Math.PI);
  const x=mix(spot,m[o+3]+m[o]*u+m[o+1]*v+.018*len,lift)+.046*curve*len-m[3];
  const y=mix(meal.height,m[o+7]+m[o+4]*u+m[o+5]*v-.022*len,lift)-m[7];
  for(const l of limbsOf(r)){
    if(!l.front)continue;
    const z=lift*(m[o+11]+m[o+8]*u+m[o+9]*v)+l.side*len*.052-m[11];
    const arm=l.upper,fore=l.lower;
    const ax=J.rx[arm],ay=J.ry[arm],az=J.rz[arm],fx=J.rx[fore],fy=J.ry[fore],fz=J.rz[fore];
    const palm=r.plan.palm,a=P[arm].at;
    const tx=m[0]*x+m[4]*y+m[8]*z+root[0],ty=m[1]*x+m[5]*y+m[9]*z+root[1],tz=m[2]*x+m[6]*y+m[10]*z+root[2];
    const frame=reach(J,palm?{...l,tip:Math.hypot(...palm)}:l,tx,ty,tz,[-.72,-.85,l.side*.63]);
    J.rx[arm]=ax+wrap(J.rx[arm]-ax)*ready;
    J.ry[arm]=ay+wrap(J.ry[arm]-ay)*ready;
    J.rz[arm]=az+wrap(J.rz[arm]-az)*ready;
    J.rx[fore]=fx+wrap(J.rx[fore]-fx)*ready;
    J.ry[fore]=fy+wrap(J.ry[fore]-fy)*ready;
    J.rz[fore]=fz+wrap(J.rz[fore]-fz)*ready;
    if(l.foot>=0){
      const f=l.foot,hx=J.rx[f],hy=J.ry[f],hz=J.rz[f];
      if(palm)cupHand(J,l,frame,[palm[0],palm[1],palm[2]*l.side],[tx-a[0],ty-a[1],tz-a[2]],[.82,.59,0]);
      else J.rx[f]=J.ry[f]=J.rz[f]=0;
      J.rx[f]=hx+wrap(J.rx[f]-hx)*ready;
      J.ry[f]=hy+wrap(J.ry[f]-hy)*ready;
      J.rz[f]=hz+wrap(J.rz[f]-hz)*ready;
    }
    compose(J,arm,arm+1);compose(J,fore,fore+1);
    if(l.foot>=0)compose(J,l.foot,l.foot+1);
  }
}

function swimmer(r: Rig, c: Cue, J: Joints): void {
  const w = r.plan.swimmer!, p = c.p, len = r.spec.len, wet = 1 - c.dry, B = c.phase * TAU, T = r.tail.length, N = r.neck.length;
  const amp = w.amp * (c.power ?? 1) * (0.3 + 0.7 * c.mv + 0.3 * c.run) * (1 - 0.5 * p.still) * (1 - 0.75 * c.dry), turn = clamp(c.turn * 0.6, -1, 1) * wet, surf = c.air * c.mv * w.leap * wet, q = c.t * 2.9 + c.seed * 9;
  J.ox[0] = J.oz[0] = 0; J.oy[0] = (0.012 * Math.sin(c.t * 0.9 + c.seed * 9) * (0.4 + 0.6 * c.air) + surf * Math.sin(q)) * len * wet;
  // A performer follows its leap through, nose first both ways. Every so often it spins as it goes, or stands up out of the water and walks on its tail.
  const steep = 0.8 + 0.5 * c.over, walk = c.display || c.breach || c.spin ? 0 : c.over * (trick(c) === 2 ? 1 : 0);
  J.rz[0] = (mix(clamp(c.climb, -steep, steep), 1.25 + 0.06 * Math.sin(c.t * 9), walk) * (0.25 + 0.75 * c.mv) * Math.cos(p.roll) + surf * 5 * Math.cos(q) * Math.cos(p.roll)) * wet + p.rear;
  if (c.display?.pitch!==undefined) J.rz[0]=c.display.pitch*wet;
  J.rx[0] = (p.roll + turn * (c.display ? .22 : .75) * (1 - Math.min(1, Math.abs(p.roll) / 2))) * wet + c.spin + (c.display?.roll??0);
  if (c.breach) {
    const {pitch,roll,weight}=c.breach;
    J.rz[0]=mix(J.rz[0],pitch*wet,weight);
    J.rx[0]=mix(J.rx[0],roll*wet,weight);
  }
  const a = w.axis === 'side' ? J.ry : J.rz, live = w.axis === 'none' ? 0 : amp;
  const rebound = .2 * live * Math.sin(B - .25);
  a[0] -= rebound;          // the trunk answers the tail
  for (let i = 0; i < T; i++) {
    const n = r.tail[i], u = i / Math.max(1, T - 1);
    J.rx[n] = J.rz[n] = 0; J.ry[n] = turn * w.limber * .6 / T;
    // Stiffer trunk, increasing excursion aft. Long, flexible bodies
    // carry a travelling wave farther along the spine than tunas do.
    const lag = c.power === undefined ? .95*(i+1) : .72 + (.84 + .26*w.limber)*i;
    a[n] += live * (c.power === undefined ? .55 + .45*u : .4 + .71*u) * Math.sin(B - lag);
  }
  for (let i = 0; i < N; i++) { const n = r.neck[i]; J.rz[n] = p.head * 0.4 / N; J.ry[n] = -(turn * w.limber * 0.5 + p.hyaw * 0.5) / N; }
  if (r.head >= 0) { J.ry[r.head] = -(N ? p.hyaw * 0.5 : p.hyaw + turn * w.limber * 0.25); if (w.axis === 'up') J.rz[r.head] += (N ? .5 : 1) * (c.power === undefined ? mix(-a[0], rebound, c.breach?.weight??0) : rebound); }
  for (const n of r.fins) { const s = r.parts[n].side; J.rx[n] = s * (0.1 * Math.sin(B) * c.mv + 0.35 * c.dry + (c.display?.rise??0)*(.49+.19*Math.sin(c.t*7))); }
}

const step = new Float64Array(3);     // where the foot now being solved is in its stride: forward, up, and how far the body is off the ground
const bone = new Float64Array(4);     // for bones(): directions of the upper and the lower segment, which it finds, and the point to reach, which it is given
/** Two bones of length a and b from the origin to the point in `bone`, middle joint toward `bend`. Out of reach, they stretch toward it. */
function bones(l: Leg, bend: number = l.bend, b = l.lowLen): void {
  const a = l.upLen, dx = bone[2], dy = bone[3], D = clamp(Math.sqrt(dx * dx + dy * dy), Math.abs(a - b) + 0.03 * a, (a + b) * 0.9995), dir = Math.atan2(dy, dx);
  const thigh = bone[0] = dir - bend * Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
  bone[1] = Math.atan2(Math.sin(dir) * D - a * Math.sin(thigh), Math.cos(dir) * D - a * Math.cos(thigh));
}
function solve(r: Rig, l: Leg, J: Joints, p: Pose, c: Cue, index: number, ph: number, duty: number): void {
  const fx = step[0], fy = step[1], air = step[2], L = r.plan, h = r.legH, m = J.m, at0 = r.parts[0].at, front = l.front, fold = front ? p.foldF : p.foldH;
  const a = l.upLen, b = l.lowLen;
  /* where the ankle should be, in model space */
  let x = l.ankle[0] + fx + (front ? p.fx : 0) * h, y = l.ankle[1] + fy, z = l.ankle[2] + l.side * p.splay * h * (front ? 1 : 0.2);
  if (front && p.splay > 0) x += p.splay * 0.5 * h;
  if (c.beam) z *= 1 - 0.86 * c.beam;
  const hx=l.hip[0]+J.ox[l.upper],hy=l.hip[1]+J.oy[l.upper];
  const hipY = m[4] * (hx - at0[0]) + m[5] * (hy - at0[1]) + m[6] * l.hip[2] + m[7], hipX = m[0] * (hx - at0[0]) + m[1] * (hy - at0[1]) + m[2] * l.hip[2] + m[3];
  if(L.flexRun&&ph>duty&&c.run>0){
    // The hind pads pass on the outside of the wrists. Begin moving
    // out before the legs overlap and narrow again before touchdown.
    const gather=Math.max(0,Math.sin(Math.PI*2*(c.phase-.526)));
    const swing=Math.sin(Math.PI*(ph-duty)/(1-duty));
    z+=l.side*(front?-.066:.257)*h*c.run*c.run*c.mv*gather*Math.min(1,1.5*swing);
  }
  if (!front && p.hx > 0) x = mix(x, hipX + (a + b) * 0.86, p.hx);
  if (air) y += air * h * 0.22;
  if (fold > 0 && !front && l.bend < 0 && l.toe > 0) {   // flat feet stay flat, knees up beside the belly
    x = mix(x, hipX + (L.tuck ?? (tall(l, h) ? -0.08 : mix(0.3, 0.74, clamp((a + b) / (r.back - r.belly) - 1.2, 0, 1)))) * (a + b), fold); z = mix(z, l.ankle[2] + l.side * r.halfW * 0.22, fold);
  } else if (fold > 0) {   // thigh one way, shank back the other, both along the ground
    const e = Math.max(a * 0.16, l.end * 0.9), d = clamp(hipY - e, -a, a), k = Math.sqrt(a * a - d * d) * 0.96, dir = l.bend > 0 ? -1 : 1, fy2 = l.ankle[1] * 0.5 + Math.max(b * 0.09, 0.8 * (l.bend > 0 ? l.heel : l.toe));
    x = mix(x, hipX + dir * k - dir * b * 0.97, fold); y = mix(y, fy2, fold); z = mix(z, l.ankle[2] + l.side * r.halfW * 0.18, fold);
  }
  const sat = front && p.sat > 0 ? p.sat : l.bend > 0 ? p.sat : 0; if (sat > 0) x = mix(x, hipX + (front ? l.ankle[0] - l.hip[0] : a * 0.74), sat);
  const reach=.426;
  if(sat&&L.foldHock){
    if(front)x-=.044*h*sat;
    else x=mix(x,hipX+a*reach+b*Math.cos(l.lowAng),sat);
  }
  if (front && p.stamp > 0) { const k = smooth(clamp(Math.sin(c.t * 2.8 + c.seed * 9) * 1.4, 0, 1)) * p.stamp * (l.side > 0 === c.seed > 0.5 ? 1 : 0); x += k * 0.3 * h; y += k * 0.16 * h; }
  if (front && p.stamp < 0) x += -p.stamp * 0.35 * h * (l.side > 0 === mood(c.t, 6, 0.5, c.seed) > 0 ? 1 : -0.6);   // grazers stand with one forefoot advanced
  if (p.lame > 0 && l.side > 0 === c.seed > 0.5 && !front) { y += p.lame * (r.legs.length > 2 ? 0.05 : 0.62) * h; x += p.lame * (r.legs.length > 2 ? 0.08 : 0.05) * h; }
  // Clear the surface on the recovery stroke, then let each pair of
  // legs find purchase independently. The forefeet reach out first.
  let limbFloat = p.limp;
  if (c.shore && (c.act==='walk'||c.act==='idle'||c.act==='swim')) {
    const water=c.shore;
    limbFloat=mix(p.limp,front ? water.fore : water.hind,.77);
    if (fy>0) y+=Math.min(fy*1.12,h*.132)*(1-limbFloat)*Math.min(1,water.wet*3);
  }
  if (c.footing) {
    const lock = c.mv * (1 - limbFloat) * (1 - fold) * (1 - p.sat) * (1 - air);
    c.footing.place(index, ph, duty, x, z, h, lock);
    x = c.footing.x; z = c.footing.z;
    y += c.footing.rise * (1 - limbFloat) * (1 - fold);
  } else y += c.slope * x + c.bank * z;
  const soleHeight=y;
  const swing = fy > 0 || air > 0 ? clamp((fy + air * h * 0.3) / (0.3 * h), 0, 1) : 0, loose = (1 - fold) * (1 - p.limp) * (front ? (1 - p.reach) * (1 - p.paw) : 1);
  // A crouching tiger keeps each toe on the ground. Aim the lower limb
  // at the wrist above the sole, where the skin bends the paw level.
  const wrist=J.plantPads&&l.pad?padJoint(l.pad):0;
  if(wrist)y+=wrist;
  else if (loose > 0) {   // how far the foot will tip, so that it rolls over the toe instead of through the ground
    bone[2] = x - hipX; bone[3] = y - hipY; bones(l, !front && sat > 0.5 ? -1 : l.bend);
    const tip = l.foot >= 0 ? -swing * 0.75 : wrap(bone[1] - l.lowAng);
    y += loose * Math.max(0, Math.sin(Math.min(Math.abs(tip), 1.4)) * (tip < 0 ? l.toe : l.heel) - Math.max(0, y - l.ankle[1]));
  }
  /* into the body's frame, where hip and rest angles are known */
  const qx = x - m[3], qy = y - m[7], qz = z - m[11];
  let dx = m[0] * qx + m[4] * qy + m[8] * qz + at0[0] - hx, dy = m[1] * qx + m[5] * qy + m[9] * qz + at0[1] - hy, dz = m[2] * qx + m[6] * qy + m[10] * qz - l.hip[2];
  if(limbFloat>0&&L.bottomWalker&&c.shore){
    // A short, folded recovery between ground contacts. Hind feet
    // trail during the impulse, forefeet reach for the next landing.
    const d=c.river,push=d?.push??0,recover=d?.bound??0,reach=d?.settle??0;
    const tuck=.19+.13*recover+(front?.075:-.17)*push;
    const carry=front?.12+.24*reach-.08*push:-.21-.28*push+.22*recover;
    dx=mix(dx,l.ankle[0]-l.hip[0]+carry*h,limbFloat);
    dy=mix(dy,(l.ankle[1]-l.hip[1])*(1-tuck),limbFloat);
    dz=mix(dz,l.ankle[2]-l.hip[2],limbFloat);
  }else if (limbFloat > 0) {
    const swim = c.paddling?.6:c.act === 'swim' || c.shore && (c.act==='walk'||c.act==='idle') ? 1 : c.act === 'roll' ? 0.55 : 0;
    const w = c.t*4.2 + (l.side > 0 ? 0 : Math.PI) + (front ? 0 : 1.6) + c.seed * 9, k = limbFloat;
    dx = mix(dx, (l.ankle[0] - l.hip[0]) + (swim * 0.34 * Math.cos(w) + (1 - swim) * (front ? 0.3 : -0.12)) * h, k); dy = mix(dy, (l.ankle[1] - l.hip[1]) * (swim ? 0.84 : 0.93) + swim * 0.12 * Math.sin(w) * h, k); dz = mix(dz, l.ankle[2] - l.hip[2] - (1 - swim) * l.side * l.hip[2] * l.side * 0.5, k);
  }
  if(p.dust>.001){
    // Fold the lower leg; extend the upper one in short alternating
    // kicks. The hind hocks extend later than the front knees.
    const cycle=(c.dust?c.dust.phase*2:c.t*4.7)+c.seed*7+(front?0:1.96)+(l.side>0?Math.PI:0);
    const kick=c.dust?.flank?0:(.5+.5*Math.sin(cycle))**2;
    const amount=p.dust*p.limp;
    const swing=c.dust?.flank?.038:.22;
    dx=mix(dx,((front?.17:-.08)+swing*Math.cos(cycle))*(a+b),amount);
    dy=mix(dy,-(.46+.35*kick)*(a+b),amount);
    dz=mix(dz,l.side*.08*(a+b),amount);
  }
  if (p.flight>0) {
    const k=p.flight*p.limp;
    dx=mix(dx,-.46*h,k); dy=mix(dy,-.48*h,k); dz=mix(dz,-l.side*.09*h,k);
  }
  if(front&&p.paw>0&&c.scent!==undefined){
    // The forelegs hang from the shoulder, with slightly bent wrists.
    const breath=Math.sin(c.scent*3.2+c.seed*4+l.side);
    dx=mix(dx,-(a+b)*(.577+.029*breath),p.paw);
    dy=mix(dy,-(a+b)*(.57+.027*breath),p.paw);
    dz+=p.paw*l.side*.12*h;
  }
  else if (front && p.paw > 0) { const beat = 0.08 * Math.sin(c.t * 6 + l.side); dx = mix(dx, (a + b) * (0.34 + beat), p.paw); dy = mix(dy, -(a + b) * (0.5 - beat), p.paw); }
  if (front && p.lift > 0 && l.side > 0 === c.seed > 0.5) { dx = mix(dx, (a + b) * (0.62 + 0.05 * Math.sin(c.t * 5.2)), p.lift); dy = mix(dy, -(a + b) * 0.16, p.lift); dz = mix(dz, -l.side * l.hip[2] * 0.5, p.lift); }
  if (front && p.lap > 0) {
    const n = r.legs.find(q => !q.front && q.side === l.side)!, u = n.upAng + J.rz[n.upper], w = J.rx[n.upper], vy = n.upLen * Math.sin(u), vz = n.knee[2] - n.hip[2], over = 1.15 * n.end;
    dx = mix(dx, n.hip[0] + n.upLen * Math.cos(u) + over * Math.cos(J.rz[0] + 0.5) - l.hip[0], p.lap); dy = mix(dy, n.hip[1] + vy * Math.cos(w) - vz * Math.sin(w) + over * Math.sin(1.1 - J.rz[0]) - l.hip[1], p.lap); dz = mix(dz, n.hip[2] + vy * Math.sin(w) + vz * Math.cos(w) - l.side * 0.02 * h - l.hip[2], p.lap);
  }
  if (front && p.reach > 0 && L.hand) {
    const drum = c.act === 'roar' && L.chest;
    const H = drum || (L.cane&&c.meal&&l.side>0?L.cane:L.hand);
    // Cupped hands rebound alternately while the torso is upright. A
    // shorter contact than recoil gives a distinct tap on the chest.
    const rebound = drum ? 1 - Math.pow(.5 + .5*l.side*Math.sin(c.t*21+c.seed*7),2) : 0;
    dx = mix(dx, H[0] + rebound*.135 - l.hip[0], p.reach);
    dy = mix(dy, H[1] - rebound*.157 - l.hip[1], p.reach);
    dz = mix(dz, (H[2] + rebound*.078)*l.side - l.hip[2], p.reach);
  }
  if (front && c.tend?.grooming && L.hand) {
    // The hands are on somebody else, so they are set in the open and not in the frame of the leaning chest.
    const [gx, gy, gz] = tendingHand(c.tend, l.side), ex = gx - m[3], ey = gy - m[7], ez = gz - m[11], bite = l.side > 0 ? c.tend.taste : 0, k = c.tend.on * (1 - bite);
    let ux = m[0] * ex + m[4] * ey + m[8] * ez + at0[0] - hx, uy = m[1] * ex + m[5] * ey + m[9] * ez + at0[1] - hy, uz = m[2] * ex + m[6] * ey + m[10] * ez - l.hip[2];
    const far = Math.min(1, .95 * (a + b) / Math.hypot(ux, uy, uz)); ux *= far; uy *= far; uz *= far;
    dx = mix(dx, ux, k); dy = mix(dy, uy, k); dz = mix(dz, uz, k);
  }
  /* two-bone solution */
  const abd = Math.atan2(dz, Math.max(-dy, 0.35 * (a + b))) - l.out;
  if (dy < 0) dy = -Math.sqrt(dy * dy + dz * dz) * Math.cos(l.out);
  bone[2] = dx; bone[3] = dy;
  if(wrist){
    const x=l.ankle[0]-l.knee[0],y=l.ankle[1]+wrist-l.knee[1];
    bones(l,l.bend,Math.hypot(x,y));
    bone[1]+=l.lowAng-Math.atan2(y,x);
  }else bones(l);
  // A tucked rear leg turns the knee forward. When standing to
  // investigate a scent the wrists hang beneath the raised elbows.
  const forward=!front?sat:c.scent!==undefined?p.paw:0;
  if(forward>0){
    const u=bone[0],w=bone[1];
    bones(l,-1);
    bone[0]=u+wrap(bone[0]-u)*forward;
    bone[1]=w+wrap(bone[1]-w)*forward;
  }
  J.rz[l.upper] = wrap(bone[0] - l.upAng); J.rx[l.upper] = -abd;
  J.rz[l.lower] = wrap(bone[1] - l.lowAng - J.rz[l.upper]);
  if(c.carriedBySwan){
    // Legs fold along the flanks as the youngster scrambles aboard.
    const fold=c.carriedBySwan;
    const upper=-2.67-l.upAng,lower=-.04-l.lowAng-upper;
    J.rz[l.upper]+=fold*wrap(upper-J.rz[l.upper]);
    J.rz[l.lower]+=fold*wrap(lower-J.rz[l.lower]);
    J.rx[l.upper]*=1-fold;
  }
  if(!front&&l.pad&&J.pads>.001&&!wrist){
    // A lying cat folds the stifle ahead of the hock. Shorten the
    // hip-to-hock span and lay the rear pads beside the belly.
    const fold=J.pads,hock=Math.max(.86*l.pad,.87*l.end),back=a*.318;
    const drop=Math.max(hock+.01,hipY)-hock;
    const size=clamp(Math.hypot(back,drop)/a,.37,1);
    const upper=Math.atan2(-drop,-back)-l.upAng-J.rz[0];
    const lower=Math.asin(clamp((l.pad*.902-hock)/b,-.4,.4))-l.lowAng-upper-J.rz[0];
    J.rz[l.upper]+=fold*wrap(upper-J.rz[l.upper]);
    J.rz[l.lower]+=fold*wrap(lower-J.rz[l.lower]);
    J.sy[l.upper]=mix(1,size,fold);
    J.ox[l.lower]=(l.knee[0]-l.hip[0])*(size-1)*fold;
    J.oy[l.lower]=(l.knee[1]-l.hip[1])*(size-1)*fold;
  }
  if(sat>0&&!front&&L.foldHock){
    // Fold the knee back into the thigh and set the hock just behind
    // the ankle. Keep the soles tucked inside the front paws.
    const drop=clamp((soleHeight+Math.sin(-l.lowAng)*b-hipY)/(a*reach),-.96,.96);
    const upper=Math.asin(drop)-l.upAng-J.rz[0];
    J.rz[l.upper]+=sat*wrap(upper-J.rz[l.upper]);
    J.rz[l.lower]+=sat*wrap(-J.rz[0]-upper-J.rz[l.lower]);
    J.sx[l.upper]=mix(1,.874,sat);
    J.sy[l.upper]=mix(1,reach,sat);
    J.ox[l.lower]=(l.knee[0]-l.hip[0])*(reach-1)*sat;
    J.oy[l.lower]=(l.knee[1]-l.hip[1])*(reach-1)*sat;
  }
  if (fold > 0 && !front && l.bend < 0 && l.toe > 0 && r.legs.length > 2 && !tall(l, h)) {
    // Knees that would stand up over the back of a sleeper lean out beside it.
    const high = a * Math.sin(bone[0] + J.rz[0]), room = Math.max(0.1 * a, 0.2 * (r.back - l.hip[1]));
    if (high > room) J.rx[l.upper] += l.side * fold * Math.min(1.45, Math.acos(room / high));
  }
  if (Math.abs(p.nest) > .0001 && l.bend > 0 && l.foot < 0 && r.legs.length === 4) {
    // Fold the two shanks in plan as well as in elevation. The near paw
    // comes under the cheek. Behind, the hocks lie beside the rump and the
    // paws point the way the nose does, as in any cat that lies down.
    const w = Math.abs(p.nest), near = l.side * p.nest > 0;
    const hip = front ? (near ? -.68 : .18) * l.side * w : (near ? .16 : .3) * l.side * w;
    const turn = front ? (near ? -2.19 : 1.91) * l.side * w - hip : -(near ? .34 : .5) * l.side * w;
    // Cancel the parent's pitch before steering in the horizontal plane.
    const pitch = J.rz[l.upper], tip = pitch + J.rz[l.lower];
    J.rx[l.upper] *= 1 - w;
    J.ry[l.upper] = hip;
    J.rx[l.lower] = Math.asin(Math.sin(pitch) * Math.sin(turn));
    J.ry[l.lower] = Math.atan2(Math.cos(pitch) * Math.sin(turn), Math.cos(turn));
    J.rz[l.lower] = tip - Math.atan2(Math.sin(pitch) * Math.cos(turn), Math.cos(pitch));
  }
  if (l.foot >= 0) { // keep the sole level, heel leading up as it leaves the ground
    const roll = -(J.rz[l.upper] + J.rz[l.lower] + J.rz[0]);
    J.rz[l.foot] = -.8*p.flight*p.limp + roll * (1 - p.limp) - swing * 0.75 - p.lame * 0.2 * (l.side > 0 === c.seed > 0.5 ? 1 : 0);
    if (front && L.hand) J.rz[l.foot] = mix(mix(J.rz[l.foot], -1.75, p.lap * (1 - p.limp)), -0.45, p.reach);      // the hand goes on from the arm, bent over a knee or closed round a fruit
    if (front && c.tend?.grooming) J.rz[l.foot] = mix(J.rz[l.foot], roll - .5, c.tend.on * (1 - (l.side > 0 ? c.tend.taste : 0)));      // fingers down into the fur
  }
}
/** A long metatarsus amplifies even a small change of roll into a lot of
 * toe slip. Express the touchdown orientation in the rotating shank frame
 * (transpose its rotation, multiply by the planted yaw, then extract YXZ). */
function levelFeet(j: Joints, feet: Footing): void {
  const m = j.m, legs = j.rig.legs;
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i], f = l.foot, w = feet.planted[i];
    if (f < 0 || w <= 0) continue;
    const o = l.lower*12, cy = Math.cos(feet.yaw[i]), sy = Math.sin(feet.yaw[i]);
    const x = -Math.asin(clamp(sy*m[o+1] + cy*m[o+9], -1, 1));
    const y = Math.atan2(sy*m[o] + cy*m[o+8], sy*m[o+2] + cy*m[o+10]);
    const z = Math.atan2(cy*m[o+1] - sy*m[o+9], m[o+5]);
    j.rx[f] += w*wrap(x - j.rx[f]);
    j.ry[f] += w*wrap(y - j.ry[f]);
    j.rz[f] += w*wrap(z - j.rz[f]);
    compose(j, f, f+1);
  }
}
const wrap = (a: number) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

/** Reptile leg: thigh swings about the vertical, body height comes from how far it is spread. */
function sprawl(r: Rig, l: Leg, J: Joints, p: Pose, fx: number, fy: number, t: number): void {
  const reach = l.lowLen, thigh = l.upLen, s = l.side, low = (l.front ? p.df : p.dh) * (r.belly * 0.95);
  const lift = Math.asin(clamp((low + fy) / thigh, -0.9, 0.9)), back = l.front ? 1 : -1;
  J.ry[l.upper] = s * Math.asin(clamp((fx - l.hip[2] * Math.sin(J.ry[0])) / reach, -0.85, 0.85)) - J.ry[0] * (1 - p.limp * 0.4) + (p.limp > 0 ? p.limp * -s * 0.9 : 0) + (l.front ? p.foldF : p.foldH) * s * back * 0.35;
  J.rx[l.upper] = -s * lift; J.rx[l.lower] = s * lift * 0.92;
  if (p.limp > 0) { J.rz[l.lower] = p.limp * -0.9; J.ry[l.lower] = p.limp * 0.12 * Math.sin(t * 2 + s); }
}

/** Model-space matrices from part `from` on, parents first. 0 does the body alone, which the legs need before they can be solved. */
export function compose(J: Joints, from: number, to = from ? J.rig.parts.length : 1): void {
  const P = J.rig.parts, m = J.m;
  const collar = J.rig.spec.joinedNeck ? J.rig.neck[0] : -1;
  for (let i = from; i < to; i++) {
    const q = P[i], cx = Math.cos(J.rx[i]), sx = Math.sin(J.rx[i]), cy = Math.cos(J.ry[i]), sy = Math.sin(J.ry[i]), cz = Math.cos(J.rz[i]), sz = Math.sin(J.rz[i]), g = J.grow[i], o = i * 12;
    const a0 = (cy * cz + sy * sx * sz) * g, a1 = (-cy * sz + sy * sx * cz) * g, a2 = sy * cx * g, b0 = cx * sz * g, b1 = cx * cz * g, b2 = -sx * g, c0 = (-sy * cz + cy * sx * sz) * g, c1 = (sy * sz + cy * sx * cz) * g, c2 = cy * cx * g;
    if (q.parent < 0) { m[o] = a0; m[o + 1] = a1; m[o + 2] = a2; m[o + 3] = q.at[0] + J.ox[i]; m[o + 4] = b0; m[o + 5] = b1; m[o + 6] = b2; m[o + 7] = q.at[1] + J.oy[i]; m[o + 8] = c0; m[o + 9] = c1; m[o + 10] = c2; m[o + 11] = q.at[2] + J.oz[i]; continue; }
    const w = q.parent * 12, e = P[q.parent].at, x = q.at[0] - e[0] + J.ox[i], y = q.at[1] - e[1] + J.oy[i], z = q.at[2] - e[2] + J.oz[i];
    // Only a shared collar inherits the chest stretch. Apply it to the
    // parent's basis so it carries the pivot as well as the skin. Feet
    // and flippers still use the original rigid body transform.
    const height = i === collar ? J.sy[0] : 1, width = i === collar ? J.sz[0] : 1;
    for (let k = 0; k < 12; k += 4) { const u = m[w + k], v = m[w + k + 1] * height, n = m[w + k + 2] * width; m[o + k] = u * a0 + v * b0 + n * c0; m[o + k + 1] = u * a1 + v * b1 + n * c1; m[o + k + 2] = u * a2 + v * b2 + n * c2; m[o + k + 3] = u * x + v * y + n * z + m[w + k + 3]; }
  }
}
