import { hippoKind } from '../core/hippos.ts';
import { riverGait, riverHere, seekRiver, startCrossing, stillUnder } from './hippos.ts';
import { clamFood } from '../core/clams.ts';
import { reefMenu, reefVisit, visitPlant } from './reef-life.ts';
import { arriveWithSticks, gather, hasBranches, tendLodge } from './lodge.ts';
import { waterfowl } from '../core/waterfowl.ts';
import { familySwim, paddleTogether } from './brood.ts';
import { atBed, pondFood, seekBed, tendBed } from './dabbling.ts';
import { WATERFOWL_IDS } from '../content/ids.ts';
import { fruitHere, fruitSource, pickFruit, reachFruit } from './orchard.ts';
import { fitsOpening, shelterFor } from '../core/shelter.ts';
import { SEADEVIL_MALE, SEAL_COW } from '../core/bodies.ts';
import { DUST_TICKS, WALLOW_TICKS } from '../core/wallow.ts';
import { grazingPlaces, swimmingPlaces, BATHERS, ROLLERS, dustRoom, footingRoom } from './animal-ground.ts';
import { followTrail, continueTrail } from './animal-trails.ts';
import { pinniped } from './coastal.ts';
// What a land animal decides to do, and how it goes about it. Movement itself is in animal-nav.ts, swimmers are in animal-swim.ts.
//
// An animal is either going somewhere (a plan plus a moving act) or busy where it stands (any other act, until actUntil).
// While it is busy, tx and ty hold the point it is facing. When time runs out it decides again.
import type { Sim, Animal, AnimalAct, Building, SpeciesDef, SpeciesId } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { HOWL_TICKS, packCall } from '../core/chorus.ts';
import { penguin } from '../core/dive.ts';
import { launch, poolReach, diveGait } from './penguins.ts';
import { checkRun, lineUp, prepareRun, reserveReel, runGait } from './lure-run.ts';
import { dish, seatDistance } from './meals.ts';
import { LEAPERS } from '../core/ledge.ts';
import {canScaleCave, hasRoof, keepLedge, startLeap, seekLedge } from './ledges.ts';
import { BRANCH_CLIMBERS, BRANCH_TICKS, BEARS, FIELD_ACTIONS, WATCH_TICKS, SCENT_TICKS, ROCK_BASKERS } from '../core/wildlife.ts';
import { SHORES_REPTILES,HERPS_ANIMALS } from '../content/ids.ts';
import { BUILDINGS, PROPS, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { angDiff, clamp, footprint } from '../core/grid.ts';
import { chance, hash2, pick, rand, randInt } from '../core/rng.ts';
import { approachMother, familyMeeting, greet, greets, keepGreeting } from './animal-family.ts';
import { dig, diggingWeight, scratch } from './digging.ts';
import { canPair, colonyPair } from './breeding.ts';
import { checkGroom, groomsOthers, groomTogether, joinGroom } from './animal-grooming.ts';
import { dancers, dance, checkDisplay, joinDisplay } from './animal-display.ts';
import { APPETITE, grown, yearsOld, type Plan, TICKS_PER_YEAR } from './animal-memory.ts';
import { advance, bodyOf, face, fits, keepIn, keepOff, nudge, maskFor, region, roomAt, standable, tileAt, walkTo, wetAt, WATER, type Body, type Crag, type Gait, type Region } from './animal-nav.ts';
import { CANOPY_BIRDS } from '../core/canopy.ts';
import { browse, larder, mealAt, scraps, shareOf, shuffle, stance } from './animal-browse.ts';
import { fly, takeWing } from './animal-flight.ts';
import { fledged, haulOut, fishTogether, goAshore, landed, shoreLife } from './animal-shore.ts';
import { mount, ride, toTreetops, treetop } from './animal-treetop.ts';
import { isTreetop } from '../core/treetops.ts';
import { flightOf, pressureAt } from './exposure.ts';
import { nestFor } from './nests.ts';
import { nestingOf } from '../core/nests.ts';
import { habits, keepWatch, seatIn, settleIn, soak, springUnder, warned } from './animal-habits.ts';
import { atBank, bankHunter, FISHING_TICKS } from '../core/fishing.ts';
import { isElephant } from '../core/elephants.ts';
import { drinkingEdge, drinkingPlaces, drinkingWeight } from './waterhole.ts';
import { foraging, PUZZLE_TICKS } from '../core/enrichment.ts';
import { likedToys } from './suitability.ts';
import { canBathe, springAccess } from './spring-access.ts';
import { season } from './economy.ts';

export const HIDE_BELOW = 55, PACE_BELOW = 35, SETTLED_AT = 68, REFUGE = 0.4;
/** What a species is known for, and how often it feels like it against the other things it could do. Everybody does everything now and then. */
type Fondness = Partial<Record<SpeciesId, number>>;
const VOICES: Fondness = {
  huemul:.37,kodkod:.19,southern_viscacha:.43,chilean_flamingo:.61,darwins_fox:.59,
  red_crowned_crane:.73,sika_deer:.38,golden_pheasant:.68,tanuki:.34,golden_takin:.37,golden_snub_nosed_monkey:1.14,
  bobcat:.24, jackrabbit:.13, ringtail:.33, gambels_quail:.86,
  quokka:.42, numbat:.23, tree_kangaroo:.46, proboscis_monkey:1.26, crowned_pigeon:.79, bali_myna:1.31,
  sumatran_tiger:.64, harpy_eagle:.51, fossa:.38,
  humboldt_penguin:.55,lowland_tapir:.29,tufted_capuchin:.47,black_howler:1.37,quetzalcoatlus:.42,
  javan_rhino:.37,sumatran_rhino:.42,amur_leopard:.39,crab_raccoon:.55,raccoon:.51,mole_rat:.37,
  cape_porcupine:.19,brush_tailed_porcupine:.17,scottish_wildcat:.22,sand_cat:.16,canada_lynx:.24,
  great_grey_owl:.63,roadrunner:.37,binturong:.31,fallow_deer:.28,addax:.21,
  bairds_tapir:.38,sable:.21,european_badger:.26,
  gaur:.52,nilgai:.29,chital:.34,blackbuck:.28,sloth_bear:.37,fishing_cat:.23,painted_stork:.34,lion_tailed_macaque:.83,
  irish_elk:.61,elasmotherium:.29,
  bighorn:.31,elk:.67,whitetail:.22,coyote:.87,sandhill_crane:.69,wild_turkey:.62,american_badger:.28,trumpeter_swan:.53,
  ...Object.fromEntries(WATERFOWL_IDS.map(id=>[id,.55])),
  eland:.22,waterbuck:.18,wild_ass:.56,guineafowl:.72,honey_badger:.35,amur_tiger:.42,aardwolf:.34,
  crested_porcupine: .2, japanese_macaque: .3,
  river_otter: .4, blue_footed_booby:.44,elephant_seal:.86,hamadryas_baboon:.52,pelican: .16,brown_pelican:.25,australian_pelican:.19,
  siamang: .7, spider_monkey: .3, golden_lion_tamarin: .3,
  red_river_hog: .29, dromedary: .36, dhole: .82, bat_eared_fox: .24, wolverine: .25, skunk: .34, coati: .31,
  gaboon_viper:.63,emerald_boa:.4,spectacled_caiman:.59,saltwater_crocodile:.65,
  king_cobra: .85, rattlesnake: .65, frilled_lizard: .83, green_iguana: .34, blue_tongue: .53,
  lion: 0.9, tiger: 0.4, leopard: 0.3, jaguar: 0.35, smilodon: 0.7, elephant: 0.7, mammoth: 0.6, gray_wolf: 0.9, hyena: 0.8, gorilla: 0.6, chimpanzee: 0.9, mandrill: 0.4, tyrannosaurus: 1.1, spinosaurus: 0.9, velociraptor: 0.6, parasaurolophus: 1, triceratops: 0.5, brachiosaurus: 0.6, diplodocus: 0.35, stegosaurus: 0.3, ankylosaurus: 0.3, moose: 0.4, bison: 0.35, hippo: 0.6, peafowl: 0.6, penguin: 0.7, emperor_penguin: 0.7, flamingo: 0.4, brown_bear: 0.35, black_bear: 0.25, polar_bear: 0.25, zebra: 0.35, wildebeest: 0.4, camel: 0.35, white_rhino: 0.2, woolly_rhino: 0.35, megatherium: 0.35, thylacine: 0.4, lemur: 0.4, orangutan: 0.3, ostrich: 0.2 };
const TIDY: Fondness = { red_crowned_crane:.88,sika_deer:.51,golden_pheasant:.69,tanuki:.83,golden_snub_nosed_monkey:1.06,bobcat:1.04, ringtail:.82, gambels_quail:.66, quokka:.82, tree_kangaroo:.84, proboscis_monkey:1.11, crowned_pigeon:.84, bali_myna:1.19, sumatran_tiger:1.21, fossa:.88, tufted_capuchin:1.5,black_howler:.78,humboldt_penguin:1.18,lowland_tapir:.48, crab_raccoon:1.14,amur_leopard:1.21,chital:.56,fishing_cat:1.25,painted_stork:1.17,lion_tailed_macaque:1.41,whitetail:.62,coyote:.6,trumpeter_swan:.94,...Object.fromEntries(WATERFOWL_IDS.map(id=>[id,1.12])),sandhill_crane:.77,wild_turkey:.73, japanese_macaque: 1.3, hamadryas_baboon:1.6, pallas_cat: .9, gerenuk: .3, blue_footed_booby:1.12,pelican: 1.1,brown_pelican:.96,australian_pelican:1.3,kiwi:.57,american_kestrel:1,kestrel:1.05,andean_condor:.91,california_condor:.96, platypus: .5, river_otter: .7, siamang: 1, spider_monkey: .9, golden_lion_tamarin: 1.1, two_toed_sloth: .3, ...Object.fromEntries([...SHORES_REPTILES,...HERPS_ANIMALS].map(id => [id, 0])), coati: .76, bat_eared_fox: .73, skunk: .44,
  lion: 0.8, tiger: 0.8, leopard: 0.9, black_panther: 0.9, jaguar: 0.8, snow_leopard: 0.9, cheetah: 0.8, smilodon: 0.7, meerkat: 0.9, lemur: 1.1, gorilla: 0.9, chimpanzee: 1.2, orangutan: 0.9, mandrill: 1.1, red_panda: 0.9, chilean_flamingo: 1.46, kodkod:1.2, darwins_fox:.62, flamingo: 1.3, penguin: 1.1, emperor_penguin: 1, peafowl: 1, ostrich: 0.7, dodo: 0.9, kangaroo: 0.7, giraffe: 0.3, velociraptor: 0.8, crocodile: 0, komodo_dragon: 0, giant_tortoise: 0 };
const TALL: Fondness = { sun_bear:.84,spectacled_bear:.8,sloth_bear:1.1,lion_tailed_macaque:.31,bighorn:.6,whitetail:.38, gerenuk: .35, japanese_macaque: .3, hamadryas_baboon:.27, blue_footed_booby:.28,pelican: .3,brown_pelican:.37,australian_pelican:.35, mountain_goat: .7, coati: .62, brown_bear: 0.9, black_bear: 1, polar_bear: 0.7, giant_panda: 0.3, ibex: 0.9, zebra: 0.35, gemsbok: 0.35, wildebeest: 0.2, elephant: 0.3, giant_anteater: 0.7, megatherium: 0.8, gorilla: 0.4, chimpanzee: 0.6, orangutan: 0.4, lemur: 0.5, red_panda: 0.9, gazelle: 0.3, parasaurolophus: 0.7, moose: 0.1 };
/** Always up for a game, grown or not. */
const PLAYFUL = new Set<SpeciesId>(['tanuki','golden_snub_nosed_monkey','bobcat','ringtail','quokka','proboscis_monkey','sumatran_tiger','fossa','tufted_capuchin','hamadryas_baboon','crab_raccoon','amur_leopard','blackbuck','sloth_bear','lion_tailed_macaque','coyote','wild_ass','honey_badger','japanese_macaque','river_otter', 'siamang', 'spider_monkey', 'golden_lion_tamarin', 'dhole','bat_eared_fox','coati','chimpanzee', 'gorilla', 'lemur', 'mandrill', 'meerkat', 'gray_wolf', 'lion', 'elephant', 'black_bear', 'brown_bear', 'polar_bear', 'red_panda', 'giant_panda', 'penguin', 'emperor_penguin', 'cheetah', 'hyena', 'ibex', 'gazelle', 'velociraptor', 'kangaroo', 'snow_leopard', 'thylacine', 'smilodon', 'warthog']);
/** Likes to lie on top of a flat rock, where it can see and be seen. */
const MOVING = new Set<AnimalAct>(['walk', 'run', 'pace', 'swim', 'play']);

/** Share of adult size, for collisions. */
export const growth = (s: Sim, a: Animal) => clamp(0.45 + 0.55 * yearsOld(s, a) / SPECIES[a.species].maturity, 0.45, 1);
/** The ground an animal covers as it is drawn, for its age. */
export const bodyFor = (s: Sim, a: Animal): Body => {
  let k = KINDS.get(a.species); if (!k) { const sp = SPECIES[a.species]; KINDS.set(a.species, k = { body: bodyOf(a.species, sp.size), ripe: sp.maturity }); }
  const b = k.body, age = (s.state.tick - a.born) / TICKS_PER_YEAR; const dwarf=a.species==='anglerfish'&&a.sex==='m', cow=a.species==='elephant_seal'&&a.sex==='f';
  if (age >= k.ripe&&!dwarf&&!cow) return b;
  // Both sexes grow alike at first. A bull goes on growing long after a cow has stopped.
  const g = cow?Math.min(SEAL_COW,growth(s, a)):growth(s, a)*(dwarf?SEADEVIL_MALE:1); return { fore: b.fore * g, aft: b.aft * g, half: b.half * g };
};
const KINDS = new Map<SpeciesId, { body: Body; ripe: number }>();   // asked for every pair of neighbors, every tick
const lengthOf = (b: Body) => b.fore + b.aft;
/** From the middle of an animal to its outline in the direction (ux, uy). */
const reachOf = (b: Animal, o: Body, ux: number, uy: number) => { const c = ux * Math.cos(b.heading) + uy * Math.sin(b.heading), q = Math.abs(uy * Math.cos(b.heading) - ux * Math.sin(b.heading)); return Math.min(o.half / Math.max(q, 1e-3), (c > 0 ? o.fore * 0.92 : o.aft * 0.8) / Math.max(Math.abs(c), 1e-3)); };
const centre = (s: Sim, t: number) => { const w = s.state.world.w; return { x: (t % w) + 0.5, y: ((t / w) | 0) + 0.5 }; };

/* ------------------------------------------------------------------ setting out and settling down */
export function settle(s: Sim, a: Animal, act: AnimalAct, lo: number, hi: number, fx = a.x, fy = a.y): void {
  a.act = act; a.actUntil = s.state.tick + randInt(s.state, lo, hi); a.tx = fx; a.ty = fy;
  if (act === 'swim') a.plan = null;   // floating looks the same as swimming somewhere, so drop the plan to say it has arrived
}
/** A stalking animal needs its feet on dry land and a clear reach
 * over fresh water. Use the same legal banks as a drinking animal. */
export function goFishing(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  if(!bankHunter(a.species)||!r.shore.length)return false;
  const sp=SPECIES[a.species];
  const sites=drinkingPlaces(s,a,sp,r,peers,bodyFor(s,a),(x,y)=>
    -Math.hypot(x-a.x,y-a.y)*.71+s.d.cover[tileAt(s,x,y)]*.38);
  return sites.some(q=>setOut(s,a,sp,'bank',q.x,q.y));
}
/** Animals are drawn at about twice their true size, and step out to match. */
export const STRIDE = 1.35;
/** Start towards a point. False if there is no way there. */
export function setOut(s: Sim, a: Animal, sp: SpeciesDef, plan: Plan, x: number, y: number, act: AnimalAct = 'walk'): boolean {
  const steps = walkTo(s, tileAt(s, a.x, a.y), tileAt(s, x, y), maskFor(sp, false));
  if (steps === Infinity) return false;
  if(a.gather&&plan!=='sticks')a.gather = undefined;
  if(a.pond&&plan!=='dabble')a.pond = undefined;
  if(a.fruit&&plan!=='fruit')a.fruit = undefined;
  if(plan!=='trail'&&a.trail)a.trail = undefined;
  a.plan = plan; a.tx = x; a.ty = y; a.act = act;
  const pace = STRIDE * sp.speed / 10 * (act === 'run' || act === 'play' ? 2.2 : 1);
  a.actUntil = s.state.tick + 40 + Math.ceil((steps + 1) / pace * 1.7);
  return true;
}

/* ------------------------------------------------------------------ choosing a spot */
interface Threat { x: number; y: number }
/** Visitors close enough to matter when picking where to go next. */
function crowd(s: Sim, a: Animal, reach: number): Threat[] {
  const out: Threat[] = [];
  for (const g of s.state.guests) if (Math.abs(g.x - a.x) < reach && Math.abs(g.y - a.y) < reach) out.push(g);
  return out;
}
const WARY = 2.5;                       // how much more a quiet corner is worth than a good one near the rail
interface Wish { list: readonly number[]; middle?:boolean; near?: number; kin?: number; shy?: number; tries?: number }
/** Sample some tiles and take the one that suits best: near enough, with the herd, clear of others, off the rail, away from people. */
function spot(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], wish: Wish): { x: number; y: number } | null {
  if (!wish.list.length) return null;
  const w = s.state.world.w, worth = taste(s, a, sp, r, peers, wish);
  let best = -1, top = -Infinity;
  for (let i = wish.tries ?? 12; i > 0; i--) {
    const t = pick(s.state, wish.list), v = rand(s.state) * 0.6 + worth((t % w) + 0.5, ((t / w) | 0) + 0.5);
    const score=v+(wish.list===r.sites.dust?dustRoom(s.state.world,t,a,peers):wish.middle?footingRoom(s.state.world,t)*.63:0);
    if (score > top) { top = score; best = t; }
  }
  const c = centre(s, best), wobble = wish.list===r.sites.dust?.094:.32;
  return { x: c.x + (rand(s.state) - 0.5) * 2 * wobble, y: c.y + (rand(s.state) - 0.5) * 2 * wobble };
}
/** What it thinks of a place to go to. */
function taste(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], wish: Omit<Wish, 'list'>): (x: number, y: number) => number {
  const people = crowd(s, a, 16), flight = flightOf(a), body = bodyFor(s, a), long = lengthOf(body), half = Math.min(Math.max(body.fore, body.aft), r.roomiest), nervous = (wish.shy ?? 1) * WARY * Math.max(0.15, 1.15 - a.composure / 100);
  const patch = haunt(s, a, sp, r), herd = herdCentre(s, a, sp, peers), loose = 1.2 + Math.sqrt(herd.n) * (0.4 + long * 0.55);
  return (x, y) => {
    const t = tileAt(s, x, y), d = Math.hypot(x - a.x, y - a.y);
    let v = -(wish.near === undefined ? d * 0.02 : Math.abs(d - wish.near) * 0.25);
    v -= Math.max(0, half - roomAt(s, t)) * 2 + 0.16 * (wish.kin ?? 1) * Math.max(0, Math.hypot(x - patch.x, y - patch.y) - 2);
    if (herd.n) v -= (wish.kin ?? 1) * 0.22 * Math.max(0, Math.hypot(x - herd.x, y - herd.y) - loose);
    for (const g of people) { const p = 1 - Math.hypot(g.x - x, g.y - y) / flight; if (p > 0) v -= nervous * p * (1 - 0.8 * s.d.cover[t]); }
    for (const b of peers) if (b !== a) { const reach = (long + lengthOf(bodyFor(s, b))) * 0.42 + 0.1, e = Math.hypot(b.x - x, b.y - y); if (e < reach) v -= 1.6 * (1.3 - e / reach); }
    return v;
  };
}
const BROOD = 3;                        // how much a parent wants to be with its eggs, against all the other things it could do taken together
const REPOSE = 0.08, EARLY = 7;         // energy a tick on the nest, and how much sooner it sets out for a meal it has farther to walk to
const DROWSY = 52;                      // and below this much energy it sleeps there. Sitting tight must leave it as well fed and rested as any other
const SEASONING = 1500;                 // ticks a herd favours one part of the yard before it drifts to another
/** The part of the yard this herd is using at the moment. Worked out from the clock, so there is nothing to remember and all of them agree.
 *  Loners each have their own, and a parent with eggs stays near them. */
function haunt(s: Sim, a: Animal, sp: SpeciesDef, r: Region): { x: number; y: number } {
  const who = sp.groupMin > 1 ? SPECIES_IDS.indexOf(a.species) + r.id * 64 : a.id, list = r.dry.length ? r.dry : r.wet;
  if (!list.length) return a;
  const nest = nestFor(s, a); if (nest) return centre(s, nest.tile);
  return centre(s, list[Math.floor(hash2(Math.floor((s.state.tick + who * 211) / SEASONING), who, s.state.seed) * list.length)]);
}
/** Where its own kind is. The young keep to their mother instead. */
function restingYoung(s:Sim,a:Animal,peers:readonly Animal[]){
  if(a.sex!=='f'||!greets(a.species))return;
  return peers.find(b=>b.dam===a.id&&(b.act==='sleep'||b.act==='eat'||b.plan==='feed'||b.plan==='shelter')&&!grown(s,b));
}
function herdCentre(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[]): { x: number; y: number; n: number } {
  if (!grown(s, a)) { const dam = peers.find(b => b.id === a.dam); if (dam) return { x: dam.x, y: dam.y, n: 1 }; }
  const baby=restingYoung(s,a,peers);
  if(baby)return {x:baby.x,y:baby.y,n:1};
  let x = 0, y = 0, n = 0;
  if (sp.groupMin > 1) for (const b of peers) if (b !== a && b.species === a.species) { x += b.x; y += b.y; n++; }
  return n ? { x: x / n, y: y / n, n } : { x: a.x, y: a.y, n: 0 };
}

/* ------------------------------------------------------------------ frightened */
/** Will this animal go into that building? */
export function fitsIn(b: Building, sp: SpeciesDef): boolean {
  const def = BUILDINGS[b.def];
  if (b.def === 'hide_box') return sp.size <= 0.65;
  if (b.def === 'climbing_frame') return sp.climbs && sp.size <= 0.7;
  if (def.shelter) return shelterFor(sp,def) || (def.shelter!=='reef'&&def.id!=='reed_rookery'&&def.id!=='beaver_lodge'&&def.id!=='otter_holt'&&fitsOpening(sp,def)&&
    (def.shelter === 'nest' ? sp.size < 0.35 : def.shelter === 'great' || sp.size < 0.9));
  return true;
}
/** Go to the best cover away from people. Without any: pace the back fence when badly frightened, otherwise give ground. */
function seekCalm(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  const here = tileAt(s, a.x, a.y), flight = flightOf(a), mask = maskFor(sp, false), least = a.composure < PACE_BELOW ? REFUGE : 0.25;
  let best = -1, top = -Infinity, still = 100;
  const weigh = (t: number) => {
    const cover = s.d.cover[t];
    if (cover < least || (mask & 2 && wetAt(s, t))) return;
    const b = s.d.buildingAt[t] ? s.d.byId.building(s.d.buildingAt[t]) : undefined;
    if (b && !fitsIn(b, sp)) return;
    const c = centre(s, t), away = Math.hypot(c.x - a.x, c.y - a.y);
    const pressed = pressureAt(s, c.x, c.y, flight);
    let v = 0.6 * cover - pressed / 80 - Math.min(0.5, away * 0.025) + (t === here ? 0.12 : 0);
    for (const o of peers) if (o !== a && o.act === 'hide' && Math.abs(o.x - c.x) < 0.5 && Math.abs(o.y - c.y) < 0.5) v -= sp.size * 0.5;
    if (v > top) { top = v; best = t; still = pressed; }
  };
  for (let i = 0; i < Math.min(8, r.cover.length); i++) weigh(r.cover[i]);
  for (let i = 0; i < 6 && r.cover.length > 8; i++) weigh(pick(s.state, r.cover));
  const hurry: AnimalAct = a.exposure > 50 && a.composure < 50 ? 'run' : 'walk', now = pressureAt(s, a.x, a.y, flight);
  /** Off to open ground with less pressure on it than this, if it can find any. */
  const giveGround = (than: number): boolean => {
    let to = -1;
    for (let i = 0; i < 10 && r.dry.length; i++) { const t = pick(s.state, r.dry), c = centre(s, t), p = pressureAt(s, c.x, c.y, flight); if (p < than) { than = p; to = t; } }
    if (to < 0) return false;
    const c = centre(s, to);
    return setOut(s, a, sp, 'retreat', c.x, c.y, hurry);
  };
  if (best >= 0) {
    // A roof with the whole crowd in front of it is worse than an empty corner.
    if (still > 25 && best !== here && now < still - 20 && now < 25) { watch(s, a); return; }
    if (still > 25 && giveGround(still - 20)) return;
    if (best === here) { a.plan = 'hide'; settle(s, a, 'hide', 60, 120); return; }
    const c = centre(s, best);
    if (setOut(s, a, sp, 'hide', c.x + (rand(s.state) - 0.5) * 0.4, c.y + (rand(s.state) - 0.5) * 0.4, hurry)) return;
  }
  if (a.composure < PACE_BELOW && pace(s, a, sp, r)) return;
  // Not frantic yet. Move off if anywhere is better, otherwise stand and watch them.
  if (!giveGround(now - 10)) watch(s, a);
}
/** Stand and stare at the nearest people. */
function watch(s: Sim, a: Animal): void {
  let near: Threat | null = null, d = Infinity;
  for (const g of crowd(s, a, 10)) { const e = Math.hypot(g.x - a.x, g.y - a.y); if (e < d) { d = e; near = g; } }
  a.plan = null;
  settle(s, a, 'idle', 25, 55, near?.x, near?.y);
}
/** Up and down the stretch of fence with the fewest people behind it. */
export function pace(s: Sim, a: Animal, sp: SpeciesDef, r: Region, tank = false): boolean {
  const w = s.state.world.w, mask = maskFor(sp, tank), reach = flightOf(a) + 3, people = crowd(s, a, 18), here = tileAt(s, a.x, a.y);
  let back = -1, least = Infinity;
  for (let i = 0; i < r.fence.length; i++) {
    const f = r.fence[i];
    if (!standable(s, f.tile, mask)) continue;
    const c = centre(s, f.tile);
    let v = Math.hypot(c.x - a.x, c.y - a.y) * 0.04 - (a.plan === 'pace' && f.tile === here ? 0.6 : 0);
    for (const g of people) v += Math.max(0, 1 - Math.hypot(g.x - c.x, g.y - c.y) / reach);
    if (v < least) { least = v; back = i; }
  }
  if (back < 0) return false;
  const f = r.fence[back], along = f.dx ? w : 1, has = (t: number) => standable(s, t, mask) && r.fence.some(q => q.tile === t && q.dx === f.dx && q.dy === f.dy);
  let lo = f.tile, hi = f.tile;
  for (let k = 0; k < 3; k++) { if (has(lo - along)) lo -= along; if (has(hi + along)) hi += along; }
  const inset = 0.5 - clamp(0.14 + bodyFor(s, a).half, 0.2, 0.95), end = (t: number, dir: number) => { const c = centre(s, t); return { x: c.x + f.dx * inset + (f.dy ? dir * 0.2 : 0), y: c.y + f.dy * inset + (f.dx ? dir * 0.2 : 0) }; };
  const p = end(lo, -1), q = end(hi, 1), to = Math.hypot(p.x - a.x, p.y - a.y) > Math.hypot(q.x - a.x, q.y - a.y) ? p : q;
  if (tank) { a.plan = 'pace'; a.act = 'pace'; a.tx = to.x; a.ty = to.y; a.actUntil = s.state.tick + 120; return true; }
  return setOut(s, a, sp, 'pace', to.x, to.y, 'pace');
}

/* ------------------------------------------------------------------ at ease */
/** A place to stand beside a building, or in it if it is that sort of building. */
function beside(s: Sim, a: Animal, sp: SpeciesDef, b: Building): { x: number; y: number } | null {
  const def = BUILDINGS[b.def], [fw, fd] = footprint(def, b.rot);
  if (def.shelter) return berth(s, a, b);
  if (b.def === 'hot_spring') return seatIn(s, a, b);
  if (b.def === 'mud_wallow' || b.def === 'hide_box' || b.def === 'climbing_frame') return { x: b.x + 0.35 + rand(s.state) * (fw - 0.7), y: b.y + 0.35 + rand(s.state) * (fd - 0.7) };
  const spots = approaches(s,a,sp,b);
  return spots.length ? pick(s.state, spots) : null;
}

/** Reuse the same legal standing positions for a spontaneous visit and
 * for an invitation. Looking up a route must not take a random draw. */
export function approaches(s: Sim, a: Animal, sp: SpeciesDef, b: Building) {
  const w=s.state.world, [fw,fd]=footprint(BUILDINGS[b.def], b.rot), mask=maskFor(sp,false);
  const mx = b.x + fw / 2, my = b.y + fd / 2, spots: { x: number; y: number }[] = [];
  for (let y = b.y - 1; y <= b.y + fd; y++) for (let x = b.x - 1; x <= b.x + fw; x++) {
    if (x < 0 || y < 0 || x >= w.w || y >= w.h || (x >= b.x && x < b.x + fw && y >= b.y && y < b.y + fd)) continue;
    if (s.d.exhibitAt[y * w.w + x] !== a.exhibit || !standable(s, y * w.w + x, mask)) continue;
    const dx = mx - (x + 0.5), dy = my - (y + 0.5), d = Math.hypot(dx, dy), pull = clamp(0.52 - bodyFor(s, a).fore, -0.45, 0.3);
    if(sp.id==='tufted_capuchin'&&b.def==='puzzle_feeder'){
      // Stand by the fruit scattered just below the drum. Prefer open edges.
      if(d===1)spots.push({x:x+.5+dx*.416,y:y+.5+dy*.416});
    }else if(foraging(b.def)){
      // Stand nose-to-bark, leaving the corner approaches for animals
      // that have no room directly in front of a feeding port.
      const fore = bodyFor(s,a).fore;
      const reach = b.def === 'scent_log' ? .27 : .372;
      const step = clamp(d - reach - fore, -.43, .42);
      const p = {x:x + .5 + dx/d*step, y:y + .5 + dy/d*step};
      if (!spots.length || d <= 1) spots.push(p);
    } else spots.push({ x: x + 0.5 + dx / d * pull, y: y + 0.5 + dy / d * pull });
  }
  return spots;
}
/** Which way a building faces, as a step. */
const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]] as const;
/** A place to lie in a shelter: tail to the back wall and head to the door, side by side. Null when it is full. The longest animals keep their heads outside. */
function berth(s: Sim, a: Animal, b: Building, nearest=false, by=-1): { x: number; y: number } | null {
  const def=BUILDINGS[b.def],[fw,fd]=footprint(def,b.rot),[ox,oy]=FRONT[b.rot];
  const deep=def.d, pad=b.def==='reed_rookery'?.161:b.def==='canopy_nest'?.47:
    def.opening?(def.shelter==='den'||b.def==='earth_lodge'?.22:.16)*def.w:
    b.def==='dune_hall'?.53:0;
  const wide=def.w-2*pad,body=bodyFor(s,a),lane=body.half*2+.12;
  const lanes=b.def==='reed_rookery'?2:Math.max(1,Math.floor((wide-.1)/lane)),taken=new Set<number>();
  const in0=Math.min(Math.max(body.aft+.12,pad?deep*(b.def==='canopy_nest'?.414:.564):0),deep-.25);
  const back=ox?(ox>0?b.x:b.x+fw):oy>0?b.y:b.y+fd,side=(ox?b.y:b.x)+pad;
  for (const q of s.d.animalsIn(a.exhibit)) { if (q.id === a.id || q.plan !== 'shelter' && q.plan !== 'nest') continue; const x = MOVING.has(q.act) ? q.tx : q.x, y = MOVING.has(q.act) ? q.ty : q.y; if (x < b.x || y < b.y || x > b.x + fw || y > b.y + fd) continue; const w = bodyFor(s, q).half, m = (ox ? y : x) - side; for (let i = 0; i < lanes; i++) if (Math.abs((i + 0.5) * (wide / lanes) - m) < w + body.half) taken.add(i); }
  const free = Array.from({ length: lanes }, (_, i) => i).filter(i => !taken.has(i)); if (!free.length) return null;
  // With eggs in it, the lane nearest to them.
  const mid=(by<0?wide/2:(ox?Math.floor(by/s.state.world.w):by%s.state.world.w)+.5-side)*lanes/wide;
  const slot=nearest?free.sort((a,b)=>Math.abs(a+.5-mid)-Math.abs(b+.5-mid))[0]:pick(s.state,free);
  const across = side + (slot + 0.5) * (wide / lanes), along = back + (ox || oy) * in0; return ox ? { x: along, y: across } : { x: across, y: along };
}
/** Invitations use a deterministic free place. Merely viewing the menu
 * or previewing the command must never draw a random number. */
export function seekShelter(s:Sim,a:Animal,sp:SpeciesDef,r:Region,site?:number){
  const choices=r.dens.filter(b=>(site===undefined||b.id===site)&&b.open&&b.condition>0&&shelterFor(sp,BUILDINGS[b.def]))
    .map(b=>berth(s,a,b,true)).filter((p):p is {x:number;y:number}=>!!p)
    .sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y));
  return choices.some(p=>setOut(s,a,sp,'shelter',p.x,p.y));
}

/** Where a parent settles down with its eggs: on them, beside them, or in the shelter they lie in. No random number is drawn. */
function byNest(s: Sim, a: Animal, sp: SpeciesDef, tile: number): { x: number; y: number } | null {
  const b = s.d.byId.building(s.d.buildingAt[tile]), c = centre(s, tile);
  if (b) return berth(s, a, b, true, tile);
  if (nestingOf(sp.id)?.sits) return c;
  const body = bodyFor(s, a), out = 0.5 + body.half, mask = maskFor(sp, false), l: { x: number; y: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const x = c.x + Math.cos(i * Math.PI / 4) * out, y = c.y + Math.sin(i * Math.PI / 4) * out, t = tileAt(s, x, y);
    if (s.d.exhibitAt[t] === a.exhibit && standable(s, t, mask) && !wetAt(s, t)) l.push({ x, y });
  }
  return l.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0] ?? null;
}
/** Rise along the ramp, including on the return trip, in any rotation. */
export function sleepFloor(s:Sim,a:Animal){
  if(a.aloft||a.flight||a.ledge)return;
  const id=s.d.buildingAt[tileAt(s,a.x,a.y)];
  if(!id)return;
  const b=s.d.byId.building(id);
  if(b?.def==='canopy_nest'){
    const [dx,dy]=FRONT[b.rot],u=(a.x-b.x-1)*dx+(a.y-b.y-1)*dy;
    a.z=Math.max(a.z,.431*clamp((1.02-u)/.626,0,1));
  }else if(b?.def==='reed_rookery'&&(a.plan==='shelter'||a.plan==='nest'))a.z=Math.min(.067,a.pz+.031);
}
/** Turn to lie with the head to the door. True while there is still some way to turn. */
function turnIn(s: Sim, a: Animal): boolean {
  const b = a.plan === 'shelter' ? s.d.byId.building(s.d.buildingAt[tileAt(s, a.x, a.y)] ?? 0) : undefined; if (!b || !BUILDINGS[b.def].shelter) return false;
  const off = angDiff(a.heading, Math.atan2(FRONT[b.rot][1], FRONT[b.rot][0])); a.heading += clamp(off, -0.2, 0.2); return Math.abs(off) > 0.2;
}
const middleOf = (b: Building) => { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); return { x: b.x + fw / 2, y: b.y + fd / 2 }; };

// Below this an animal on its way to the food breaks into a run. It was 25, which is two weeks past hungry for a slow walker.
const HURRY_FOR_FOOD = 40;
/** Hunger a walk costs for each tile of it, for an animal of speed 1: the appetite of the days it takes at a walking pace. */
const ON_FOOT = APPETITE / (TICKS_PER_DAY * STRIDE / 10);
/** The most a walk is allowed for. Past this the exhibit needs its food moved, not an animal that never leaves the tray. */
const MOST_ON_FOOT = 24;
export const HUNGRY = 58, STARVED = 42;   // below the first it eats when it is free to, below the second it eats whatever else is going on
/** Hunger spent travelling to the food. Slow swimmers can have a long
 * return trip to the bank even in a mixed land and water exhibit. */
export function haul(s: Sim, a: Animal): number {
  const ex = s.d.byId.exhibit(a.exhibit), sp = SPECIES[a.species];
  if (!ex || a.hunger > 90) return 0;
  // A well-fed bird should still return to its nest after a swim. Start
  // planning the swim back at the same threshold used by nesting parents.
  if (!ex.tank && !isTreetop(a.species) &&
      (sp.water !== 'swim' || sp.speed >= .5 || a.hunger >= HUNGRY + EARLY ||
        !wetAt(s, tileAt(s, a.x, a.y)))) return 0;
  const c = centre(s, ex.foodAt);
  return Math.min(50, Math.hypot(c.x - a.x, c.y - a.y) / sp.speed * .85);
}
/** Hunger a walk to the food will cost an animal on dry land. On foot a day goes by every few steps, and a slow animal at the far
 *  end of a big exhibit used to be called only once it was starved, and then spent a week or two getting there. Now it is called
 *  early enough to arrive before it is. An animal beside the tray is called when it always was. */
function onFoot(s: Sim, a: Animal): number {
  const ex = s.d.byId.exhibit(a.exhibit);
  if (!ex || ex.tank || isTreetop(a.species)) return 0;
  const c = centre(s, ex.foodAt);
  return Math.min(MOST_ON_FOOT, Math.hypot(c.x - a.x, c.y - a.y) / SPECIES[a.species].speed * ON_FOOT);
}
// The travel allowance is capped, so well-fed animals need no distance check.
export const starved = (s: Sim, a: Animal) => a.hunger < STARVED || (a.hunger < 70 && (a.hunger < 20 + haul(s, a) || a.hunger < STARVED + onFoot(s, a)));
export const hungry = (s: Sim, a: Animal) => a.hunger < HUNGRY || (a.hunger < 85 && a.hunger < 35 + haul(s, a)) ||
  (!!a.offeredUntil && a.offeredUntil > s.state.tick && a.hunger < 84 && a.composure > 30 && !a.sick && !a.escaped);
/** Is there anything to eat in its exhibit? */
/** All keeper meals and supervised portions come out of the same stock.
 * Only complete, available portions may be handed over. */
export function takeRation(s:Sim,a:Animal,bite:number){
  const ex=s.d.byId.exhibit(a.exhibit);
  if(!ex||bite<=0||ex.food<bite||!Number.isFinite(bite))return false;
  ex.food-=bite;a.hunger=Math.min(100,a.hunger+50*bite);
  return true;
}
export const served = (s: Sim, a: Animal) => { const ex = s.d.byId.exhibit(a.exhibit); return !!ex && ex.food > 0.05 && s.d.exhibitAt[ex.foodAt] === a.exhibit; };
/** Set out for the food. False if there is none, or no way to it. */
function toTable(s: Sim, a: Animal, sp: SpeciesDef): boolean {
  if (!served(s, a)) return false;
  const p = atTable(s, a, sp, s.d.byId.exhibit(a.exhibit)!.foodAt);
  return setOut(s, a, sp, 'feed', p.x, p.y, a.hunger < HURRY_FOR_FOOD ? 'run' : 'walk');
}
/** A place at the food pile. Each has its own angle, and the big ones take the side with room for them. */
const longBody=(body:Body)=>Math.max(body.fore,body.aft)>1.03;
function atTable(s: Sim, a: Animal, sp: SpeciesDef, food: number): { x: number; y: number } {
  const c = dish(s,a,food), body=bodyFor(s,a), out=seatDistance(a,body.fore), mask=maskFor(sp,false);
  const big=longBody(body), seats=big?16:8;
  const first=Math.floor(hash2(a.id,3)*seats);
  const centreTile=centre(s,food);
  // Reserve the side someone is walking towards before they arrive.
  const others=s.d.animalsIn(a.exhibit).filter(b=>b!==a&&
    (b.plan==='feed'||(b.act==='eat'&&Math.hypot(b.x-c.x,b.y-c.y)<3)));
  let best:{x:number;y:number} = c, top = -Infinity;
  for (let i = 0; i < seats; i++) {
    const turn = ((first + i) % seats) / seats * Math.PI * 2, x = c.x + Math.cos(turn) * out, y = c.y + Math.sin(turn) * out, t = tileAt(s, x, y);
    if (s.d.exhibitAt[t] !== a.exhibit || !standable(s, t, mask)) continue;
    let v = (fits(s, x, y, turn + Math.PI, body) ? 0 : -1.5) - i * .04;
    if(big){
      // A sauropod needs room to swing its tail. Prefer a head-on
      // approach and test the turn, not just the final stance.
      const start=Math.atan2(y-a.y,x-a.x),sweep=angDiff(start,turn+Math.PI);
      v+=.62*Math.cos(sweep)-.115*Math.hypot(x-a.x,y-a.y);
      for(const u of [.25,.5,.75])if(!fits(s,x,y,start+sweep*u,body))v-=.355;
    }
    // In mixed exhibits, approach a dish from its outside edge.
    v+=1.83*((c.x-centreTile.x)*Math.cos(turn)+(c.y-centreTile.y)*Math.sin(turn));
    for(const b of others){
      const moving=MOVING.has(b.act);
      const gap=Math.hypot((moving?b.tx:b.x)-x,(moving?b.ty:b.y)-y);
      v-=Math.max(0,1-gap/(body.half+bodyFor(s,b).half+.32));
    }
    if (v > top) { top = v; best = { x, y }; }
  }
  return best;
}

/** Habits by diet: relative appetite for grazing, browsing, lying about, walking the bounds. */
const HABITS = {
  grazer: { graze: 5, browse: 0.6, rest: 1, roam: 0.9 }, browser: { graze: 1.2, browse: 4.4, rest: 1, roam: 1 },
  omnivore: { graze: 2, browse: 2, rest: 1.4, roam: 1.4 }, insectivore: { graze: 2.4, browse: 2, rest: 1.6, roam: 1.4 },
  carnivore: { graze: 0, browse: 0, rest: 4, roam: 2 }, piscivore: { graze: 0, browse: 0, rest: 1.6, roam: 1.4 }, filter: { graze: 3, browse: 0, rest: 1.4, roam: 0.8 },
  diver: { graze: 0, browse: 0, rest: 1, roam: 0.5 },
} as const;
/** Cold-blooded or simply unhurried: they lie where they are most of the day. */
const SLOW = new Set(['box_turtle','tuatara','thorny_devil','jacksons_chameleon','gaboon_viper','saltwater_crocodile','spectacled_caiman','mata_mata','sulcata','two_toed_sloth', 'crocodile', 'komodo_dragon', 'giant_tortoise', 'megatherium', 'ankylosaurus', 'stegosaurus', 'giant_panda']);
const dozesStanding = (sp: SpeciesDef) => sp.group === 'prehistoric' ? sp.size > 1.2 : sp.diet === 'grazer' || sp.diet === 'browser' ? sp.size > 0.8 && !SLOW.has(sp.id) : sp.id === 'ostrich' || sp.id === 'flamingo'||sp.id==='chilean_flamingo';

const toysFor = (s: Sim, sp: SpeciesDef, r: Region) => r.toys.filter(b =>
  likedToys(sp.id).includes(b.def) && (b.def !== 'hot_spring' || canBathe(springAccess(s, b), sp.id)));

/** Off to the foot of a flat rock. arrive() does the last step up. */
export function baskOn(s:Sim,a:Animal,sp:SpeciesDef,c:Crag,plan:'perch'|'branch'='perch'): boolean {
  const w=s.state.world.w,mask=maskFor(sp,false);
  const foot=[c.tile-w,c.tile+1,c.tile+w,c.tile-1]
    .filter(t=>s.d.exhibitAt[t]===a.exhibit&&standable(s,t,mask)&&Math.abs(t%w-c.tile%w)<=1)
    .map(t=>centre(s,t))
    .sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y));
  return foot.some(p=>setOut(s,a,sp,plan,p.x,p.y));
}

function decide(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  if (a.invitedTo) a.invitedTo = undefined;
  if(a.lure)a.lure = undefined;
  if(a.ledge)a.ledge = undefined;
  if(a.trail)a.trail = undefined;
  if(a.gather)a.gather = undefined;
  if(a.fruit)a.fruit = undefined;
  if(a.pond)a.pond = undefined;
  const st = s.state;
  if (starved(s, a) && toTable(s, a, sp)) return;
  if (a.composure < HIDE_BELOW && isTreetop(sp.id) && !a.sick && toTreetops(s, a, sp, r, s.d.animalsIn(a.exhibit), true)) return;
  if (a.composure < HIDE_BELOW || (a.plan === 'hide' && a.composure < SETTLED_AT)) { seekCalm(s, a, sp, r, peers); return; }
  const restedAshore = a.plan === 'haul' && a.act === 'sit';
  a.plan = null;
  const nest = nestFor(s, a);
  if ((hungry(s, a) || nest && a.hunger < HUNGRY + EARLY) && toTable(s, a, sp)) return;
  if(pinniped(sp.id)&&r.shore.length){
    const wet=wetAt(s,tileAt(s,a.x,a.y));
    // A rested bull announces his return to the colony before heading back out.
    if (restedAshore && sp.id === 'elephant_seal' && a.sex === 'm' && !wet && !a.sick &&
        a.energy >= 44 && grown(s, a) && !hungry(s, a) && peers.some(b => b !== a && b.species === sp.id)) {
      call(s, a, peers);
      return;
    }
    if(sp.id==='walrus'&&!a.sick&&a.energy>=44&&!hungry(s,a)&&reefMenu(s,a)&&chance(st,wet?.51:.28)){
      const hunt=reefVisit(s,a,peers);
      if(hunt){hunt();return;}
    }
    if((a.energy<36||wet&&chance(st,.52))&&haulOut(s,a,sp,peers))return;
  }
  // A tired animal takes the first quiet opportunity for a proper nap.
  // With visitors nearby, a long walk to a den can be interrupted over
  // and over. If there is cover here already, settle in place.
  // Fishing parties rest between drives and dry off together ashore.
  if(a.energy<28&&!shoreLife(sp.id)?.party){
    const t=tileAt(s,a.x,a.y);
    if(!wetAt(s,t)&&s.d.cover[t]>=REFUGE){
      a.plan='shelter';settle(s,a,'sleep',180,380);return;
    }
    if(tend('shelter')||bed(r.dens.filter(b=>b.open&&b.condition>0&&fitsIn(b,sp))))return;
  }
  if(a.sex==='f'&&waterfowl(sp.id)&&st.tick-(a.paddledAt??-1000)>483&&r.wet.length>=3&&hash2(a.id,47,st.tick)<.62){
    const start=familySwim(s,a,r,peers);
    if(start){start();return;}
  }
  if(a.dam){
    if(approachMother(s,a,sp,peers))return;
    if(st.tick-(a.greetedAt??-1000)>520&&!grown(s,a)&&hash2(a.id,23,st.tick)<.42&&familyMeeting(s,a,peers))return;
  }
  // When a calf has stopped to eat or sleep, the mother closes the
  // gap too. Urgent needs and any player invitations take precedence.
  if(a.energy>35&&!a.sick){
    const child=restingYoung(s,a,peers);
    if(child&&Math.hypot(child.x-a.x,child.y-a.y)>3.9&&follow(s,a,sp,child))return;
  }
  const life = shoreLife(sp.id), h = HABITS[life?.idle ? 'diver' : sp.diet], young = !grown(s, a), old = yearsOld(s, a) > sp.lifespan * 0.8, now = season(s), slow = SLOW.has(sp.id), sick = !!a.sick;
  const cold = now === 'winter' && !sp.coldHardy && st.climate !== 'tropical', hot = (now === 'summer' && !sp.heatHardy) || (st.climate === 'arid' && now === 'summer');
  const herd = herdCentre(s, a, sp, peers), astray = herd.n ? Math.max(0, Math.hypot(herd.x - a.x, herd.y - a.y) - 2 - Math.sqrt(herd.n) * (0.4 + lengthOf(bodyFor(s, a)) * 0.5)) : 0;
  const dens = r.dens.filter(b => b.open&&b.condition>0&&fitsIn(b, sp)), toys = toysFor(s, sp, r);
  const mate = !young && a.happiness > 65 ? peers.find(b => b.species === a.species && b.sex !== a.sex && canPair(a,b) && colonyPair(s,a,b) && b.happiness > 65 && !b.pregnant && !a.pregnant && grown(s, b)) : undefined;
  const lively = (young ? 3.6 : a.happiness > 55 ? (PLAYFUL.has(sp.id) ? 1.3 : 0.45) : 0.05) * (sick || old || (slow && sp.id !== 'giant_panda') ? 0.2 : 1), cheer = (sick ? 0.2 : 1) * (a.happiness > 45 ? 1 : 0.5);
  const limbs=BRANCH_CLIMBERS.has(sp.id)&&!sick?r.limbs.filter(c=>!wetAt(s,c.tile)&&
    !peers.some(b=>b!==a&&b.plan==='branch'&&Math.hypot(b.tx-c.x,b.ty-c.y)<1.1)):[];
  const dam = young ? peers.find(b => b.id === a.dam) : undefined, behind = dam ? Math.hypot(dam.x - a.x, dam.y - a.y) - bodyFor(s, dam).fore - 0.4 : 0, crags = ROCK_BASKERS.has(sp.id) && !sick ? r.crags.filter(c => !peers.some(b => b !== a && b.plan === 'perch' && Math.hypot(b.tx - c.x, b.ty - c.y) < 1.1)) : [];
  const swims = sp.water === 'swim' && r.wet.length > 0 && fledged(s, a), leaves = sp.diet === 'browser' && larder(s, r, sp.id, shareOf(s, a)).length > 0;
  const options: [number, () => boolean][] = [
    [FIELD_ACTIONS[sp.id]&&!sick&&!wetAt(s,tileAt(s,a.x,a.y))?3.7:0,()=>{
      a.plan='observe';settle(s,a,'enrich',WATCH_TICKS,WATCH_TICKS);return true;
    }],
    [r.grass.length ? h.graze : 0, () => go('graze', { list: grazingPlaces(r,sp), near: 0.6 + rand(st) * 3.4 })],
    [r.plants.length || leaves ? h.browse : 0, () => { const near = 1.5 + rand(st) * 3; return (leaves && browse(s, a, sp, r, peers, taste(s, a, sp, r, peers, { near }), (x, y) => setOut(s, a, sp, 'browse', x, y))) || go('browse', { list: sp.diet === 'browser' ? scraps(s, r) : r.plants, near }); }],
    [h.rest * (hot ? 2 : 1) * (slow ? 2.5 : 1) + (sick ? 6 : 0), () => tend('nest') || go('rest', { list: r.shade.length && (hot || chance(st, 0.75)) ? r.shade : r.dry, near: 2, tries: 10 })],
    [Math.max(0, 70 - a.energy) / 11 + (cold && dens.length ? 6 : 0) + (sick ? 2 : 0), () => !(cold && dens.length) && tend('shelter') || bed(dens)],
    [toys.length ? Math.max(0, 85 - a.stimulation) / 20 : 0, () => {
      const b=pick(st,toys);
      if(b.def==='lure_reel'){
        const start=prepareRun(s,a,b);
        if(typeof start==='string'||!setOut(s,a,sp,'toy',start.x,start.y))return false;
        reserveReel(a,b,start.course);return true;
      }
      const p=beside(s,a,sp,b);
      return !!p&&setOut(s,a,sp,'toy',p.x,p.y);
    }],
    [astray * (young ? 3 : 1.6), () => { const list = r.dry.filter(t => { const c = centre(s, t); return Math.hypot(c.x - herd.x, c.y - herd.y) < 2.5; }); return go('herd', { list: list.length ? list : r.dry, kin: 2 }, astray > 4 && chance(st, 0.4) ? 'run' : 'walk'); }],
    [sp.groupMin > 1 && herd.n ? 0.9 : 0, () => { const b = pick(st, peers.filter(q => q !== a && q.species === a.species)); return !!b && approach(b, 'social'); }],
    [lively, () => romp()],
    [VOICES[sp.id] !== undefined && !young && canCall(s,a) && (!packCall(sp.id)||(!sick&&!peers.some(b=>b.species===sp.id&&(b.plan==='chorus'||st.tick-(b.howledAt??-1000)<245)))) ? 2.4 * VOICES[sp.id]! * cheer : 0, () => { call(s, a, peers); return true; }],
    [r.sites.bath.length&&BATHERS.has(sp.id)&&!sick ? (hot?4.6:2.1)*cheer:0,
      () => go('wallow',{list:r.sites.bath,near:3,middle:true})],
    [sp.id==='beaver'&&!sick&&!slow&&st.tick-(a.gnawedAt??-1000)>299&&hasBranches(s,r)?6.45*cheer:0,
      ()=>gather(s,a,r,peers)],
    [!sick&&!slow&&st.tick-(a.dabbledAt??-1000)>241&&pondFood(s,r,sp.id)?4.3*cheer:0,
      ()=>seekBed(s,a,r,peers)],
    [!sick&&!slow&&st.tick-(a.pickedAt??-1000)>398&&fruitHere(s,r,sp.id)?3.6*cheer:0,
      ()=>pickFruit(s,a,r,peers)],
    [r.sites.trails.length>1&&!life?.idle&&!sick&&!slow ? .82*h.roam:0,()=>followTrail(s,a,sp,r)],
    [(ROLLERS[sp.id] ?? 0) * 2.6 * cheer * (hot ? 1.4 : 1), () => {
      if(r.sites.dust.length&&!sick&&go('dust',{list:r.sites.dust,near:3,middle:true}))return true;
      if(wetAt(s,tileAt(s,a.x,a.y)))return false;
      settle(s,a,'roll',45,100);return true;
    }],
    [(TIDY[sp.id] ?? 0.2) * 2.2, () => { if(!groomsOthers(sp.id)||!groomTogether(s,a,peers))settle(s, a, 'groom', 50, 130); return true; }],
    [(TALL[sp.id] ?? 0) * 2.4 * cheer, () => {
      if(BEARS.has(sp.id)){
        if(wetAt(s,tileAt(s,a.x,a.y)))return false;
        settle(s,a,'rear',SCENT_TICKS,SCENT_TICKS);
      }else settle(s,a,'rear',40,90,a.x+rand(st)-.5,a.y+rand(st)-.5);
      return true;
    }],
    [sp.id==='quetzalcoatlus'&&!sick&&!young&&a.energy>40&&a.composure>48&&a.hunger>52?8:0,
      ()=>takeWing(s,a,r,peers,bodyFor(s,a))],
    [r.boughs.length && CANOPY_BIRDS.has(sp.id) && !sick && a.energy > 32 && (!young || growth(s,a)>.58) ? 14 : 0, () => takeWing(s,a,r,peers,bodyFor(s,a))],
    [isTreetop(sp.id) && !sick ? (cold && dens.length ? 3 : 110) : 0, () => toTreetops(s, a, sp, r, s.d.animalsIn(a.exhibit))],
    [limbs.length?7:0,()=>baskOn(s,a,sp,pick(st,limbs),'branch')],
    [LEAPERS.has(sp.id) ?
      !sick&&(r.crags.length||canScaleCave(s,a)&&hasRoof(r))?2.6:0 : crags.length?2.6:0,
      () => LEAPERS.has(sp.id)?seekLedge(s,a,r,peers):baskOn(s,a,sp,pick(st,crags))],
    [dam && behind > 0.3 ? 5 + 2 * Math.min(3, behind) : 0, () => follow(s, a, sp, dam!)],
    [mate ? (now === 'spring' ? 0.7 : 0.25) * (dancers(sp.id)?6:1) : 0,
      () => dancers(sp.id)?dance(s,a,peers):approach(mate!, 'court')],
    [!sick&&!young&&r.shore.length&&bankHunter(sp.id)&&a.act!=='fish'?
      (sp.id==='brown_bear'?1.8:4.5)*cheer:0,()=>goFishing(s,a,r,peers)],
    [drinkingWeight(s,a,sp,r,peers,hot), () => {
      const sites=drinkingPlaces(s,a,sp,r,peers,bodyFor(s,a),taste(s,a,sp,r,peers,{kin:1.32}));
      return sites.some(q=>setOut(s,a,sp,'drink',q.x,q.y));
    }],
    [hippoKind(sp.id)&&!young&&!sick&&a.energy>26&&riverHere(s,r)?(hot?9:6)*cheer:0,()=>seekRiver(s,a,r)],
    [swims ? (life?.swim ?? (penguin(sp.id) || sp.id === 'hippo' || sp.id === 'crocodile' ? 5 : 1.4)) * (hot ? 1.6 : 1) : 0, () => go('dip', { list: swimmingPlaces(r,sp.id), middle:r.sites.deep.length>0, near: 2.5 })],
    [swims && life?.party && !sick ? life.party.often * (wetAt(s, tileAt(s, a.x, a.y)) ? 1.7 : 1) : 0, () => fishTogether(s, a, sp, r, peers)],
    [life?.ashore && wetAt(s, tileAt(s, a.x, a.y)) ? 3.4 : 0, () => goAshore(s, a, sp, r, peers, life!.ashore!)],
    [h.roam * (slow ? 0.4 : 1) * (old ? 0.6 : 1), () => go('roam', { list: r.dry, near: 5, kin: 0.7 }, sp.speed >= 0.55 && !old && chance(st, 0.08) ? 'run' : 'walk')],
    ...(diggingWeight(sp.id)&&!sick?[[diggingWeight(sp.id),()=>dig(s,a,r,peers)] as [number,()=>boolean]]:[]),
    ...habits(s, a, sp, r, toys),
    [1, () => { settle(s, a, 'idle', 25, slow ? 160 : 70, a.x + rand(st) - 0.5, a.y + rand(st) - 0.5); return true; }],
  ];
  let sum = 0;
  for (const o of options) sum += o[0];
  if (nest) { options.push([sum * BROOD, () => tend(a.energy < DROWSY ? 'shelter' : 'nest')]); sum *= 1 + BROOD; }
  for (let attempt = 0; attempt < 3; attempt++) {
    let roll = rand(st) * sum;
    const o = options.find(q => (roll -= q[0]) < 0) ?? options[options.length - 1];
    if (o[1]()) return;
  }
  a.plan = null;
  settle(s, a, 'idle', 15, 40);

  function go(plan: Plan, wish: Wish, act: AnimalAct = 'walk'): boolean {
    const p = spot(s, a, sp, r, peers, wish);
    return !!p && setOut(s, a, sp, plan, p.x, p.y, act);
  }
  /** Back to the eggs. False when there are none to look after, or no way to them. */
  function tend(plan: 'nest' | 'shelter'): boolean {
    const p = nest && byNest(s, a, sp, nest.tile);
    return !!p && setOut(s, a, sp, plan, p.x, p.y);
  }
  /** A game. With a friend about, one runs and the other goes after it. */
  function romp(): boolean {
    // Don't pull a herd mate away mid-drink (or on the way to the bank).
    const friend = chance(st, 0.75) ? peers.filter(b =>
      b !== a && b.species === a.species && b.act !== 'sleep' && !b.familyWith && !b.displayWith && !b.groomWith && !b.invitedTo &&
      b.plan!=='brood' && b.plan!=='sticks' && b.plan!=='dabble' && b.plan!=='fruit' && b.plan!=='trail' && b.plan!=='dust' && b.plan!=='wallow' && b.plan!=='dip' && b.plan!=='launch' && b.plan!=='dive' && b.plan!=='riverbed' && b.plan!=='submerge' &&
      b.plan !== 'feed' && b.plan !== 'leave' && b.plan !== 'nest' && b.plan!=='chorus' && b.act!=='rear' && !atBank(b) && b.composure > HIDE_BELOW &&
      Math.hypot(b.x - a.x, b.y - a.y) < 7 && (PLAYFUL.has(sp.id) || !grown(s, b))).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0] : undefined;
    if (!friend || !go('play', { list: r.dry, near: 3.5, kin: 0.3 }, 'play')) return go('play', { list: r.dry, near: 2.5, kin: 0.4 }, 'play');
    const side = bodyFor(s, a).half * 2 + 0.25, t = Math.atan2(a.ty - a.y, a.tx - a.x), x = a.tx - Math.sin(t) * side, y = a.ty + Math.cos(t) * side; setOut(s, friend, sp, 'play', s.d.exhibitAt[tileAt(s, x, y)] === a.exhibit ? x : a.tx, s.d.exhibitAt[tileAt(s, x, y)] === a.exhibit ? y : a.ty, 'play'); return true;
  }
  function bed(list: Building[]): boolean {
    const b = list.length ? pick(st, list) : undefined, p = b && beside(s, a, sp, b);
    if (p && setOut(s, a, sp, 'shelter', p.x, p.y)) return true;
    const group=greets(a.species)&&!b&&peers.find(b=>
      (b.id===a.dam&&!grown(s,a)||b.dam===a.id&&!grown(s,b))&&b.exhibit===a.exhibit);
    if(group){
      // In open grassland a tired foal beds down near its mother. If
      // she is already resting, share her shade where there is space.
      const x=group.plan==='shelter'?group.tx:group.x,y=group.plan==='shelter'?group.ty:group.y;
      const nearby=(t:number)=>Math.hypot(t%s.state.world.w+.5-x,Math.floor(t/s.state.world.w)+.5-y)<3.25;
      const shade=r.shade.filter(nearby);
      if(go('shelter',{list:shade.length?shade:r.dry.filter(nearby),shy:2}))return true;
    }
    return go('shelter', { list: r.shade.length ? r.shade : r.dry, shy: 2 });
  }
  function approach(b: Animal, plan: 'social' | 'court'): boolean {
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, ux = (a.x - b.x) / d, uy = (a.y - b.y) / d, gap = bodyFor(s, a).fore + reachOf(b, bodyFor(s, b), ux, uy) + 0.02, x = b.x + ux * gap, y = b.y + uy * gap, t = tileAt(s, x, y);
    if (d > 9 || s.d.exhibitAt[t] !== a.exhibit || !standable(s, t, maskFor(sp, false)) || !setOut(s, a, sp, plan, x, y)) return false;
    if (plan === 'court' && b.act === 'idle' && !b.groomWith) settle(s, b, 'court', 60, 90, a.x, a.y);
    return true;
  }
}

/** Raise its voice. Its own kind often answer. */
export const calls=(id:SpeciesId)=>VOICES[id]!==undefined;
/** A seal bellows with its weight on the beach, never afloat. */
export const canCall=(s:Sim,a:Animal)=>a.species!=='elephant_seal'||!wetAt(s,tileAt(s,a.x,a.y));
export function call(s: Sim, a: Animal, peers: readonly Animal[]): void {
  if(packCall(a.species)){
    a.plan='chorus';a.howledAt=s.state.tick;
    settle(s,a,'roar',HOWL_TICKS,HOWL_TICKS);
    // Closest listeners turn towards the leader first. A hungry animal
    // or a parent greeting its young carries on with what it was doing.
    const distance=(b:Animal)=>Math.hypot(b.x-a.x,b.y-a.y);
    const others=peers.filter(b=>b!==a&&b.species===a.species&&b.exhibit===a.exhibit&&
      b.composure>HIDE_BELOW&&b.energy>=24&&!b.sick&&b.sedated<=s.state.tick&&!hungry(s,b)&&
      !b.invitedTo&&!b.familyWith&&!b.displayWith&&b.z<.08&&distance(b)<10&&
      (b.act==='idle'||b.act==='sit'||b.act==='groom'||b.act==='walk'||b.act==='play')&&
      (!b.plan||['roam','herd','play','rest','social'].includes(b.plan)));
    let delay=2;
    for(const b of others.sort((p,q)=>distance(p)-distance(q)).slice(0,4)){
      delay+=randInt(s.state,5,8);
      b.plan='chorus';b.howledAt=s.state.tick;
      settle(s,b,'idle',delay,delay,a.x,a.y);
    }
    return;
  }
  settle(s, a, 'roar', 50, 95);
  for (const b of peers) if (b !== a && b.species === a.species && (b.act === 'idle' || b.act === 'sit') && !b.displayWith && !b.groomWith && b.plan !== 'perch' && b.composure > HIDE_BELOW && grown(s, b) && canCall(s,b) && chance(s.state, 0.4)) settle(s, b, 'roar', 35, 90, a.x, a.y);
}
/** Keep up with mother: make for a place just behind where she is going. */
function follow(s: Sim, a: Animal, sp: SpeciesDef, dam: Animal): boolean {
  // Follow her flank a stride ahead. Running straight for the end of a
  // long journey can leave a foal waiting on the far side of the park.
  const going=dam.plan&&MOVING.has(dam.act);
  const dx=dam.tx-dam.x,dy=dam.ty-dam.y;
  const lead=going?Math.min(1,(bodyFor(s,dam).fore+1.15)/Math.max(.1,Math.hypot(dx,dy))):0;
  const x0=dam.x+dx*lead,y0=dam.y+dy*lead,t=going?Math.atan2(dy,dx):dam.heading,o=bodyFor(s,dam), side = (a.id % 2 ? 1 : -1) * (o.half + bodyFor(s, a).half + 0.12), back = o.aft * 0.3, x = x0 - Math.cos(t) * back - Math.sin(t) * side, y = y0 - Math.sin(t) * back + Math.cos(t) * side;
  const fair = s.d.exhibitAt[tileAt(s, x, y)] === a.exhibit && standable(s, tileAt(s, x, y), maskFor(sp, false)); return setOut(s, a, sp, 'herd', fair ? x : x0, fair ? y : y0, Math.hypot(x0 - a.x, y0 - a.y) > 3 ? 'play' : 'walk');
}
/** The flat rock it is lying on or climbing, if any. */
const cragOf = (r: Region, a: Animal): Crag | undefined => (a.plan==='branch'?r.limbs:r.crags).find(c => Math.hypot(c.x - a.tx, c.y - a.ty) < 0.05);

/** It got where it was going. Get on with it. */
function arrive(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[]): void {
  const st = s.state, t = tileAt(s, a.x, a.y), slow = SLOW.has(sp.id) || sp.diet === 'carnivore' ? 1.8 : 1;
  switch (a.plan) {
    case 'handfeed':
      // Wait at the rail. Only the live session can transfer the ration.
      settle(s,a,'idle',24,24);break;
    case 'sticks':arriveWithSticks(s,a,r,peers);break;
    case 'dabble':atBed(s,a,r,peers);break;
    case 'fruit':
      if(reachFruit(s,a,r))return;
      if(a.fruit&&!a.fruit.retry&&!hungry(s,a)&&pickFruit(s,a,r,peers)){
        a.fruit.retry=true;return;
      }
      a.fruit = undefined;a.plan=null;settle(s,a,'idle',5,11);break;
    case 'trail':
      if(continueTrail(s,a,sp,t))return;
      a.trail = undefined;
      a.plan=null;settle(s,a,'idle',18,39);break;
    case 'dust':
      if(!r.sites.dust.includes(t)){a.plan=null;settle(s,a,'idle',6,13);break;}
      settle(s,a,'roll',DUST_TICKS,DUST_TICKS);break;
    case 'wallow':
      if(!r.sites.bath.includes(t)){a.plan=null;settle(s,a,'idle',6,13);break;}
      settle(s,a,'roll',WALLOW_TICKS,WALLOW_TICKS);break;
    case 'graze': settle(s, a, 'eat', 70, 170); break;
    case 'browse': { const p = (sp.diet === 'browser' && mealAt(s, a, r, a.tx, a.ty)) || s.d.propsAt.get(t)?.find(q => PROPS[q.def].kind !== 'rock' && PROPS[q.def].kind !== 'garden'); settle(s, a, 'eat', 80, 170, p?.x, p?.y); break; }
    case 'feed': {
      const ex = s.d.byId.exhibit(a.exhibit)!, bite = Math.min(1, ex.food), c = dish(s,a,ex.foodAt);
      // A keeper can move the food while an animal is walking over.
      const fore=bodyFor(s,a).fore,distance=Math.max(fore,seatDistance(a,fore));
      if(Math.hypot(a.tx-c.x,a.ty-c.y)>distance+.36&&Math.hypot(a.x-c.x,a.y-c.y)>distance+1.15){
        if(toTable(s,a,sp))return;
        a.plan=null;settle(s,a,'idle',6,15);return;
      }
      if(!bite){a.plan=null;settle(s,a,'idle',6,15);return;}
      takeRation(s,a,bite);
      settle(s, a, 'eat', 45, 80, c.x, c.y);
      // Make room for the turn before the final bite. A large animal
      // can approach with the tray on the far side of its shoulder.
      const bearing=Math.atan2(c.y-a.y,c.x-a.x);
      const align=Math.abs(angDiff(a.heading,bearing))*(.5+sp.size*.6)/.09;
      const steps=Math.abs(Math.hypot(c.x-a.x,c.y-a.y)-seatDistance(a,fore))/.028;
      a.actUntil=Math.max(a.actUntil,s.state.tick+42+Math.min(78,Math.ceil(align+steps)));
      break;
    }
    case 'bank': case 'drink': {
      const purpose=a.plan;
      const f=drinkingEdge(s,t,a.exhibit);
      if(!f){
        // A herd mate can cut in and leave the drinker a tile short of
        // water. Try a different shore within the original walk's time.
        const until=a.actUntil;
        if(until>st.tick+6){
          const sites=drinkingPlaces(s,a,sp,r,peers,bodyFor(s,a),(x,y)=>-Math.hypot(x-a.x,y-a.y));
          for(const q of sites)if(Math.hypot(q.x-a.tx,q.y-a.ty)>.8&&setOut(s,a,sp,purpose,q.x,q.y)){
            a.actUntil=until;return;
          }
        }
        a.plan=null;settle(s,a,'idle',7,18);break;
      }
      const herd=sp.groupMin>1;
      if(purpose==='bank'&&bankHunter(sp.id))settle(s,a,'fish',FISHING_TICKS,FISHING_TICKS,f.x,f.y);
      else if(isElephant(a.species))settle(s,a,'drink',84,116,f.x,f.y);
      else settle(s,a,'drink',herd?51:28,herd?88:55,f.x,f.y);
      break;
    }
    case 'submerge':
      if(!a.sick&&wetAt(s,t)&&startCrossing(s,a))break;
      a.plan=null;settle(s,a,wetAt(s,t)?'swim':'idle',14,28);break;
    case 'riverbed':
      a.stimulation=clamp(a.stimulation+5,0,100);
      a.plan=null;settle(s,a,wetAt(s,t)?'swim':'idle',30,61);break;
    case 'dip': case 'launch':
      if(penguin(sp.id)&&grown(s,a)&&!a.sick&&a.energy>27&&wetAt(s,t)
        &&(a.plan==='launch'||hash2(a.id,st.tick,15)<.47)&&launch(s,a))break;
      settle(s,a,wetAt(s,t)?'swim':'idle',60,200);break;
    case 'dive': settle(s,a,wetAt(s,t)?'swim':'idle',37,92);break;
    case 'fish': if (landed(a, peers) && chance(st, 0.7) && fishTogether(s, a, sp, r, peers)) return; if (chance(st, 0.28) && goAshore(s, a, sp, r, peers, shoreLife(sp.id)?.ashore ?? 'dry')) return; a.plan = null; settle(s, a, wetAt(s, t) ? 'swim' : 'idle', 25, 60); break;
    case 'haul': {
      if(wetAt(s,t)){settle(s,a,'swim',12,32);break;}
      const edge=nextToWater(s,t);
      settle(s,a,a.energy<39?'sleep':'sit',120,265,edge?.x,edge?.y);
      break;
    }
    case 'catch': case 'dry': { if (wetAt(s, t)) { settle(s, a, 'swim', 15, 40); break; } const f = nextToWater(s, t); settle(s, a, a.plan === 'dry' ? 'rear' : 'eat', 90, 180, f?.x, f?.y); break; }
    case 'rest': settle(s, a, dozesStanding(sp) ? 'idle' : 'sit', Math.round(110 * slow), Math.round(260 * slow)); break;
    case 'nest': settle(s, a, dozesStanding(sp) && !nestingOf(sp.id)?.sits ? 'idle' : 'sit', 50, 130, a.tx, a.ty); break;     // it gets up as often as it would without eggs, and mostly sits down again
    case 'shelter': settle(s, a, 'sleep', 180, 380); break;
    case 'peer': keepWatch(s, a); break;
    case 'toy': {
      const spring = springUnder(s, a); if (spring) { soak(s, a, spring); break; }
      const toys = toysFor(s,sp,r).filter(b=>b.def!=='lure_reel'||!!a.lure);
      const toy = a.invitedTo ? toys.find(b=>b.id===a.invitedTo) : toys.sort((p, q) => { const m = middleOf(p), n = middleOf(q); return Math.hypot(m.x - a.x, m.y - a.y) - Math.hypot(n.x - a.x, n.y - a.y); })[0];
      if (!toy || toy.def === 'hot_spring') { a.plan = null; settle(s, a, 'idle', 10, 25, a.tx, a.ty); break; }      // removed or crowded out at the edge
      if(a.lure&&toy.def==='lure_reel'){lineUp(s,a,toy);break;}
      const b = middleOf(toy);
      if (a.invitedTo && Math.hypot(b.x-a.x,b.y-a.y)>2.5) { a.plan=null; settle(s,a,'idle',10,25); break; }
      if(sp.id==='tufted_capuchin'&&toy.def==='puzzle_feeder'){
        if(Math.hypot(b.x-a.x,b.y-a.y)>.91){a.plan=null;settle(s,a,'idle',8,12);break;}
        a.invitedTo=toy.id;
        settle(s,a,'enrich',PUZZLE_TICKS,PUZZLE_TICKS,b.x,b.y);break;
      }
      settle(s, a, toy.def === 'mud_wallow' && ROLLERS[sp.id] ? 'roll' : toy.def === 'scent_post' && chance(st, 0.5) ? 'rear' : 'enrich', 80, 170, b.x, b.y); break;
    }
    case 'dig': scratch(s,a);break;
    case 'family': greet(s,a); break;
    case 'groom': case 'groomed': joinGroom(s,a); break;
    case 'social': case 'court': {
      if(a.displayWith){joinDisplay(s,a);break;}
      const b = peers.filter(q => q !== a && q.species === a.species &&
        (a.plan!=='court'||(a.sex!==q.sex&&canPair(a,q)&&colonyPair(s,a,q)&&grown(s,q)))).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
      settle(s, a, b && Math.hypot(b.x - a.x, b.y - a.y) < 0.9 + lengthOf(bodyFor(s, a)) ? a.plan : 'idle', 45, 95, b?.x, b?.y); break;
    }
    case 'branch': {
      const d=(c:Crag)=>Math.hypot(c.x-a.x,c.y-a.y);
      const limb=r.limbs.filter(c=>d(c)<1.7&&!wetAt(s,c.tile)&&
        !peers.some(b=>b!==a&&b.plan==='branch'&&b.act==='sit'&&Math.hypot(b.tx-c.x,b.ty-c.y)<.05))
        .sort((p,q)=>d(p)-d(q))[0];
      if(limb)settle(s,a,'sit',BRANCH_TICKS,BRANCH_TICKS,limb.x,limb.y);
      else{a.plan=null;settle(s,a,'idle',15,40);}
      break;
    }
    case 'perch': { if(a.ledge){startLeap(s,a,r,peers);break;} const c = r.crags.filter(q => Math.hypot(q.x - a.x, q.y - a.y) < 1.7).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0]; if (!c) { a.plan = null; settle(s, a, 'idle', 15, 40); break; } settle(s, a, 'sit', 220, 480, c.x, c.y); break; }
    case 'play': {
      // Whoever was running with it has set off again: after them.
      const mate = peers.find(b => b !== a && b.species === a.species && b.plan === 'play' && b.act === 'play' && Math.hypot(b.x - a.x, b.y - a.y) < 4); if (mate && chance(st, 0.7) && setOut(s, a, sp, 'play', mate.tx, mate.ty, 'play')) return;
      if (chance(st, 0.6)) { const p = spot(s, a, sp, r, peers, { list: r.dry, near: 1.8, tries: 6 }); if (p && setOut(s, a, sp, 'play', p.x, p.y, 'play')) return; }
      a.plan = null; settle(s, a, 'idle', 12, 30); break;
    }
    case 'climb': if (!mount(s, a, sp, s.d.animalsIn(a.exhibit))) settle(s, a, 'idle', 10, 30); break;
    case 'hide': settle(s, a, 'hide', 60, 120); break;
    case 'pace': if (a.composure < PACE_BELOW + 6 && pace(s, a, sp, r)) return; decide(s, a, sp, r, peers); return;
    case 'retreat': watch(s, a); break;
    case 'chase': settle(s, a, 'idle', 5, 10); break;             // whoever it was has moved on
    case 'leave': a.act = 'idle'; a.actUntil = st.tick + 1; break;   // at the fence. animal-escape.ts takes it from here
    default: settle(s, a, 'idle', 20, 60);
  }
}
function nextToWater(s: Sim, t: number): { x: number; y: number } | null {
  const w = s.state.world.w;
  for (const q of [t - w, t + 1, t + w, t - 1]) if (q >= 0 && q < s.state.world.terrain.length && Math.abs((q % w) - (t % w)) <= 1 && wetAt(s, q)) return centre(s, q);
  return null;
}

/* ------------------------------------------------------------------ the tick */
/** What a tick of each act does to energy and interest. */
export function live(s: Sim, a: Animal, sheltered: boolean): void {
  const act = a.act;
  if (act === 'climb' || act === 'swing') { a.energy = Math.max(0, a.energy - (a.species === 'two_toed_sloth' ? 0.02 : 0.06)); a.stimulation = Math.min(100, a.stimulation + 0.16); return; }
  if (act === 'eat') a.ateAt = s.state.tick;
  if (act === 'sleep') a.sleptAt = s.state.tick;
  // Sitting tight must cost a parent nothing that it would have had without eggs, or the next ones would be fewer.
  if (a.plan === 'nest' && (act === 'sit' || act === 'idle')) { a.energy = Math.min(100, a.energy + REPOSE); a.stimulation = Math.min(100, a.stimulation + 0.02); return; }
  a.energy = clamp(a.energy + (act === 'sleep' ? (sheltered ? 0.26 : 0.17) : act === 'sit' || act === 'perch' || act === 'groom' || (act==='rear' && a.plan==='dry') || (act === 'enrich' && springUnder(s, a)) ? 0.05 : act === 'hide' ? (a.composure<HIDE_BELOW ? 0.005 : 0.03) : act === 'run' || act === 'fly' || act === 'play' ? -0.12 : act === 'pace' ? -0.09 : -0.045), 0, 100);
  a.stimulation = clamp(a.stimulation + (act === 'enrich' ? 0.32 : act === 'fish' ? .143 : act === 'play' || act === 'fly' ? 0.2 : act === 'roll' || act === 'groom' ? 0.1 : act === 'court' || act === 'social' || act === 'roar' || act === 'rear' ? 0.08 : act === 'eat' || act === 'swim' ? 0.012 : act === 'pace' ? -0.03 : 0), 0, 100);
}
export function gaitFor(s: Sim, a: Animal, sp: SpeciesDef, mask: number): Gait {
  const body = bodyFor(s, a), tired = (a.sick ? 0.7 : 1) * (0.92 + 0.16 * hash2(a.id, 9)) * (yearsOld(s, a) > sp.lifespan * 0.85 ? 0.75 : 1);
  const wet = mask !== 0 && wetAt(s, tileAt(s, a.x, a.y)), quick = pinniped(sp.id) ? wet ? 1.5 : sp.id==='sea_lion'||sp.id==='south_american_sea_lion'||sp.id==='fur_seal'?.77:.57 : a.act === 'run' ? 3 : a.act === 'play' ? 2.1 : a.plan === 'pace' ? 1.3 : wet && penguin(sp.id) ? 2.4 : 1;
  return { mask, speed: STRIDE * sp.speed / 10 * quick * tired, stop: a.displayWith?.162:atBank(a)?.09:a.plan==='family'||a.groomWith?.046:a.plan==='dabble'||a.plan==='sticks'?.065:a.plan==='fruit'?.087:a.plan==='feed'&&longBody(body)?.128:0.1 + sp.size * 0.08, turn: (0.15 / (0.35 + sp.size * 0.6)) * (quick > 1.5 ? 1.4 : 1), glide: (a.plan==='family'||a.displayWith||a.groomWith)?.06:.3, direct: !!a.displayWith||!!a.groomWith||a.plan==='family' || atBank(a) || a.act === 'run' || a.plan === 'pace' || a.plan === 'hide' || a.plan === 'fish', clear: Math.max(0.16, Math.min(1.6, body.fore * 0.95)), girth: Math.min(0.32, body.half * 0.9), body };
}
/** One tick of a land animal in its exhibit. */
export function behave(s: Sim, a: Animal, sp: SpeciesDef, r: Region, all: readonly Animal[], was: number): void {
  const tick = s.state.tick, here = tileAt(s, a.x, a.y), bodies = (b: Animal) => bodyFor(s, b);
  a.z = Math.max(0, a.pz - 0.09);          // down off a rock, if it was on one
  live(s, a, a.act === 'sleep' && s.d.cover[here] > 0.55);
  if (isTreetop(sp.id) && ride(s, a, sp, all)) return;
  if (a.aloft) { treetop(s, a, sp, r, all); return; }
  // Those up on the ropes are out of the way, and out of reach.
  const peers = all.some(b => b.aloft) ? all.filter(b => !b.aloft) : all;
  if (a.act === 'climb' || a.act === 'swing') settle(s, a, 'idle', 2, 5);
  if (a.act === 'fly' || a.act === 'perch') {
    if (sp.id==='quetzalcoatlus'||CANOPY_BIRDS.has(sp.id)) { fly(s,a,r,peers,bodyFor(s,a)); return; }
    a.flight = undefined; a.z = 0; a.plan = null; settle(s,a,'idle',2,5);
  }
  if(a.plan==='brood'){paddleTogether(s,a,peers,was);return;}
  if(clamFood(a)){
    if(a.actUntil>tick&&!a.sick&&a.composure>=HIDE_BELOW&&a.energy>=30&&!(hungry(s,a)&&served(s,a))&&
        visitPlant(s,a,peers,was))return;
    a.biteHeading = undefined;
    a.plan=null;settle(s,a,wetAt(s,here)?'swim':'idle',3,9);return;
  }
  if(a.ledge?.start){keepLedge(s,a,r,peers);return;}
  if(a.familyWith||a.plan==='family')keepGreeting(s,a);
  if(a.displayWith)checkDisplay(s,a);
  if(a.groomWith||a.plan==='groom'||a.plan==='groomed')checkGroom(s,a);
  if(a.plan==='riverbed'&&!stillUnder(s,a)){
    a.plan=null;
    settle(s,a,wetAt(s,here)?'swim':'idle',8,17);
  }
  if(a.plan==='dive'&&(!penguin(a.species)||a.sick||!poolReach(s,a,a.x,a.y,a.tx,a.ty,.068))){
    a.plan=null;
    settle(s,a,wetAt(s,here)?'swim':'idle',10,24);
  }
  if(a.invitedTo && a.plan==='toy'){
    const b=s.d.byId.building(a.invitedTo);
    if (!b || !b.open || !r.toys.includes(b) || a.sick || a.composure<HIDE_BELOW || a.hunger<STARVED ||
      a.lure&&!checkRun(s,a,b,bodyFor(s,a).fore)) {
      a.lure = undefined;a.invitedTo = undefined; a.plan=null; a.act='idle'; a.actUntil=tick;
    }
  }
  if(a.plan==='sticks')tendLodge(s,a,r);
  if(a.plan==='dabble')tendBed(s,a,r);
  if(a.plan==='fruit'){
    if(!fruitSource(s,a,r)||wetAt(s,tileAt(s,a.tx,a.ty))||a.act==='eat'&&wetAt(s,here)){
      a.fruit = undefined;a.plan=null;settle(s,a,'idle',5,11);
    }else if(a.act==='eat'&&a.actUntil-tick===9){
      a.pickedAt=tick;
      a.hunger=Math.min(100,a.hunger+3);
      a.stimulation=Math.min(100,a.stimulation+7);
    }
  }
  if (a.plan==='trail' || a.plan==='dust' || a.plan==='wallow') {
    const ground=a.plan==='trail'?r.sites.trails:a.plan==='dust'?r.sites.dust:r.sites.bath;
    const t=a.act==='roll'?here:tileAt(s,a.tx,a.ty);
    if(!ground.includes(t)){
      a.trail = undefined;a.plan=null;settle(s,a,'idle',4,9);
    }
  }
  if(a.act==='drink'||a.act==='fish'){
    const edge=drinkingEdge(s,here,a.exhibit);
    if(!edge||edge.x!==a.tx||edge.y!==a.ty){a.plan=null;a.act='idle';a.actUntil=tick;}
  }
  if (a.actUntil <= tick) {
    if(a.plan==='chorus'&&a.act==='idle'&&packCall(a.species)&&!a.sick&&
      a.composure>HIDE_BELOW&&!hungry(s,a))settle(s,a,'roar',HOWL_TICKS,HOWL_TICKS,a.tx,a.ty);
    // Jostled short of where it was going, but near enough to get on with it.
    else if (a.plan && a.plan !== 'pace' && MOVING.has(a.act) && Math.hypot(a.tx - a.x, a.ty - a.y) < 0.5 + bodyFor(s, a).fore) arrive(s, a, sp, r, peers);
    else decide(s, a, sp, r, peers);
  }
  // Hunger ends any rest, and drives even a frightened animal out to eat.
  else if ((tick + a.id) % 8 === 4 && a.act !== 'eat' && a.plan !== 'feed' && a.plan !== 'leave' && starved(s, a) && toTable(s, a, sp)) { /* on its way */ }
  // Nerves break into whatever it was doing.
  else if ((tick + a.id) % 8 === 0 && a.composure < HIDE_BELOW && a.plan !== 'hide' && a.plan !== 'pace' && a.plan !== 'retreat' && a.plan !== 'leave' && a.plan !== 'feed' && a.plan !== 'chase' && !(a.act === 'idle' && a.plan === null)) decide(s, a, sp, r, peers);
  else if (warned(s, a, sp.id, peers)) { /* back turned, quills up */ }
  // The young drop what they are doing when mother moves on.
  else if ((tick + a.id) % 10 === 5 && !grown(s, a) && a.dam && !a.familyWith && !a.groomWith && a.plan!=='chorus' &&
    (a.act==='idle'||a.act==='sit'||a.act==='groom'||a.act==='eat'&&a.plan!=='feed'||a.plan==='herd'||a.plan==='play'||a.plan==='roam')) {
    const dam=peers.find(b=>b.id===a.dam);
    if(dam){
      const distance=Math.hypot(dam.x-a.x,dam.y-a.y);
      const away=distance>bodyFor(s,dam).fore+.8;
      if(away&&(distance>3.6||a.plan!=='play'&&dam.plan&&MOVING.has(dam.act)&&dam.plan!=='play'))follow(s,a,sp,dam);
    }
  }
  if(a.brood&&a.brood.mother===a.id)return; // just called the family
  if ((a.plan === 'perch'||a.plan==='branch') && a.act === 'sit') {
    if(a.ledge){keepLedge(s,a,r,peers);return;}
    const c = cragOf(r, a); if (!c) { a.plan = null; settle(s, a, 'idle', 5, 20); return; }
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), step = Math.min(d, 0.075); if (d > 1e-3) { a.x += dx / d * step; a.y += dy / d * step; }
    a.z = d < 0.62 ? Math.min(c.top, a.pz + 0.09) : a.z; const lie = Math.cos(angDiff(a.heading, c.along)) >= 0 ? c.along : c.along + Math.PI; a.heading += clamp(angDiff(a.heading, d > 0.35 ? Math.atan2(dy, dx) : lie), -0.18, 0.18); return;
  }
  if (a.plan && MOVING.has(a.act)) {
    // Somebody rebuilt the yard, or the animal was moved: the old target means nothing now.
    if (s.d.exhibitAt[tileAt(s, a.tx, a.ty)] !== a.exhibit) { a.plan = null; settle(s, a, 'idle', 5, 20); return; }
    // A trip around a pond or through a herd can take several days.
    // Keep the chosen seat and the route when hunger catches up mid-walk.
    if (a.plan === 'feed' && a.act === 'walk' && a.hunger < HURRY_FOR_FOOD &&
        Math.hypot(a.tx - a.x, a.ty - a.y) > 2 && !wetAt(s, tileAt(s, a.x, a.y))) a.act = 'run';
    const intent = a.act, g = gaitFor(s, a, sp, maskFor(sp, false));
    // A ledge has one safe launch point. Use the short, deliberate
    // approach through the rocks even when a herd is close by.
    if(a.plan==='perch'&&a.ledge){
      g.direct=true;g.stop=.16;g.turn=Math.max(.26,g.turn);g.glide=.085;
    }
    if(a.plan==='handfeed'){
      g.direct=true;g.stop=.058;g.glide=.045;g.turn=Math.max(g.turn,.23);
    }
    if(a.plan==='trail') {
      g.direct=true;g.stop=.266;g.turn=Math.max(.274,g.turn);g.glide=.11;
    }
    if(a.plan==='sticks'&&Math.hypot(a.x-a.tx,a.y-a.ty)<1.6){
      g.direct=true;g.glide=.044;
    }
    if(a.lure)runGait(a,g);
    if(a.plan==='dive')diveGait(s,a,g);
    if(a.plan==='riverbed')riverGait(s,a,g);
    if(a.plan==='submerge')g.stop=.083;
    const x=a.x,y=a.y;
    let got=advance(s,a,a.tx,a.ty,g,was,peers,bodies);
    if(a.plan==='riverbed'&&got!=='lost'){
      // Avoid a shove out of a narrow deep channel. The lane from
      // the previous position is still clear unless the pond was edited.
      if(!stillUnder(s,a)){
        const n=Math.hypot(a.tx-x,a.ty-y);
        const f=Math.min(g.speed,n)/Math.max(n,.001);
        a.x=x+(a.tx-x)*f;a.y=y+(a.ty-y)*f;
        if(!stillUnder(s,a)){a.x=x;a.y=y;}
      }
      if(a.actUntil>tick)got='going';
    }
    if(a.plan==='dive'&&got!=='lost'&&!poolReach(s,a,a.x,a.y,a.tx,a.ty,.217)){
      // A neighbour can steer a swimmer into the bank mid-leap. It
      // tucks in along the already checked line to splashdown instead.
      const distance=Math.hypot(a.tx-x,a.ty-y);
      const step=Math.min(g.speed,distance)/Math.max(distance,.001);
      a.x=x+(a.tx-x)*step;a.y=y+(a.ty-y)*step;
      got=distance<=g.stop?'there':'going';
    }
    if (got === 'there') arrive(s, a, sp, r, peers);
    else if (got === 'lost') { a.plan = null; settle(s, a, 'idle', 10, 25); }
    else if (wetAt(s, tileAt(s, a.x, a.y))) a.act = 'swim';
    else if (intent === 'swim') a.act = a.plan === 'pace' ? 'pace' : 'walk';
  } else {
    const facing = a.heading; if (a.act !== 'sleep' && a.act !== 'hide' && (a.act !== 'sit' || a.plan === 'peer' || a.plan === 'groomed') && a.act !== 'swim' && a.act !== 'roll') face(a, a.tx, a.ty, 0.09 / (0.5 + sp.size * 0.6));
    if (a.act === 'eat' && a.plan === 'browse') shuffle(s, a, maskFor(sp, false));
    const picking=a.act==='eat'&&a.plan==='fruit';
    const dining=picking||a.act==='eat'&&a.plan==='feed';
    const footing=maskFor(sp,false)|(picking?WATER:0);
    if(dining){
      // Shift the last few inches, just as at a tree. A different age,
      // a change of heading or a neighbour can leave the tray out of reach.
      const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy);
      const miss=d-seatDistance(a,bodyFor(s,a).fore);
      if(d>.018&&Math.abs(miss)>.022&&Math.abs(angDiff(a.heading,Math.atan2(dy,dx)))<.31){
        const step=clamp(miss*.24,-.028,.028)/d;
        nudge(s,a,dx*step,dy*step,{mask:footing},0);
      }
    }
    // Standing about, it still minds what its head and tail are doing: while it turns or is being moved, and now and then in case somebody has come close.
    const spring = a.act === 'enrich' ? springUnder(s, a) : undefined; if (spring) settleIn(a, spring);
    if (a.plan !== 'leave' && !spring && !(a.act === 'sleep' && turnIn(s, a)) && (was > 0 || a.heading !== facing || (tick + a.id) % 4 === 0)) {
      const g = { mask: footing, body: stance(s, a) };
      // While the head is down, brace at the water's edge. The walker
      // shoulders most of the detour and the drinker makes smaller steps.
      const bank=a.act==='drink'||a.act==='fish',x=a.x,y=a.y;
      // Hold the spot during a duet or nuzzle, including the first
      // bird waiting for its mate to arrive.
      // Let walkers yield and still respect a new wall across the stage.
      const displaying=(a.plan==='dabble'||a.plan==='sticks')&&a.act==='enrich'||a.act==='social'&&a.familyWith||(a.act==='court'||a.act==='idle')&&a.displayWith||!!a.groomWith;
      if(!displaying)keepOff(s, a, g, peers, bodies, 0,dining?Math.min(.016,.11*g.body.half+.002):bank?.009:undefined);
      keepIn(s, a, g, 0, 0,displaying?0:dining?.014:undefined);
      // Small shoves can add up to a step off the bank during a long
      // drink or fishing attempt. Keep the feet planted on this tile.
      if(bank){
        if(Math.floor(a.x)!==Math.floor(x))a.x=x;
        if(Math.floor(a.y)!==Math.floor(y))a.y=y;
      }
    }
  }
}

/* ------------------------------------------------------------------ on the loose */
/** Out on open ground: keep away from people, stop to graze or sniff, never through a building or a barrier. */
export function wander(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[], was: number): void {
  const st = s.state, w = st.world, mask = maskFor(sp, false);
  a.z = Math.max(0, a.pz - 0.09);          // down off a rock or a rope, if it was on one
  live(s, a, false);
  if (a.actUntil <= st.tick) {
    const x0 = Math.floor(a.x), y0 = Math.floor(a.y), span = 8, people = crowd(s, a, 9);
    let best = -1, top = -Infinity;
    for (let i = 0; i < 12; i++) {
      const x = x0 + randInt(st, -span, span), y = y0 + randInt(st, -span, span);
      if (x < 1 || y < 1 || x >= w.w - 1 || y >= w.h - 1) continue;
      const t = y * w.w + x;
      if (s.d.exhibitAt[t] || !standable(s, t, mask)) continue;
      let v = rand(st) + (w.path[t] ? -0.5 : 0) + s.d.cover[t] * 0.6;
      for (const g of people) v -= Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / 5) * (sp.danger >= 2 ? 0.3 : 1);
      if (v > top && walkTo(s, tileAt(s, a.x, a.y), t, mask) < span * 3) { top = v; best = t; }
    }
    if (best >= 0 && chance(st, 0.65)) { const c = centre(s, best); setOut(s, a, sp, a.exposure > 45 ? 'bolt' : 'roam', c.x, c.y, a.exposure > 45 ? 'run' : 'walk'); }
    else { a.plan = null; settle(s, a, HABITS[sp.diet].graze > 1 && chance(st, 0.6) ? 'eat' : 'idle', 30, 90); }
  }
  if (!a.plan || !MOVING.has(a.act)) return;
  const got = advance(s, a, a.tx, a.ty, gaitFor(s, a, sp, mask), was, peers, b => bodyFor(s, b));
  if (got !== 'going') { a.plan = null; settle(s, a, 'idle', 15, 50); }
}
