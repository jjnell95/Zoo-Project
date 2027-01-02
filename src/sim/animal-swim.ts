import { FIELD_ACTIONS, watchUnderwater } from '../core/wildlife.ts';
import { depthOf } from '../core/tank-depth.ts';
import { walksOnBed } from '../core/marine.ts';
import { isSalamander, preyFor } from '../core/bottom-hunt.ts';
import { octopod, jetPhase, jetPower } from '../core/octopus.ts';
import { reefLevel } from './reef-contact.ts';
import { current } from '../core/currents.ts';
import { inviteCurrent, passCurrent, rideCurrent, ridesCurrent } from './currents.ts';
import { floatTogether, raft, releaseRaft } from './otter-raft.ts';
import { refuge, shelterSwim } from './refuges.ts';
import { attend, cleaning } from './cleaning-station.ts';
import { reefMenu, reefVisit, visitPlant } from './reef-life.ts';
import { inStep, turnSchool, type Schools } from './school.ts';
import { ALOFT, GAMES, boundAt, sideBreach } from '../core/breach.ts';
// Life in a tank: smooth paths in three dimensions, each species in its own band of the water column.
// Swimmers never quite stop. They steer to one point after another and pick the next before reaching the last.
import type { Sim, Animal, AnimalAct, SpeciesDef, SpeciesId } from '../core/types.ts';
import { strokePower } from '../core/strokes.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { steerReef, tankBed, type BedProfile } from './tank-bed.ts';
import { PROPS, SPECIES } from '../content/index.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { chance, hash2, pick, rand } from '../core/rng.ts';
import { grown } from './animal-memory.ts';
import { advance, depthAt, keepIn, keepOff, straight, tileAt, type Body, type Gait, type Region } from './animal-nav.ts';
import { flightOf, pressureAt } from './exposure.ts';
import { onBill, perform } from './shows.ts';
import { likedToys } from './suitability.ts';
import { bodyFor, growth, HIDE_BELOW, hungry, live, pace, PACE_BELOW, REFUGE, served, SETTLED_AT, settle, starved } from './animal-mind.ts';

interface Style {
  low: number; high: number;            // usual band, share of the water column
  breath: number;                       // ticks between trips to the surface, 0 for gills
  rest: 'surface' | 'floor' | 'cruise'; // how it sleeps
  school: number;                       // 0..1 how closely it keeps to its own kind
  sway: number;                         // variation in speed
}
const STYLE: Partial<Record<SpeciesId, Style>> = {
  irrawaddy: { low:.27, high:.88, breath:205, rest:'surface', school:.83, sway:.35 },
  bowmouth: { low:.055, high:.25, breath:0, rest:'floor', school:.18, sway:.21 },
  cowfish: { low:.21, high:.54, breath:0, rest:'floor', school:.16, sway:.64 },
  porcupinefish: { low:.16, high:.62, breath:0, rest:'floor', school:.12, sway:.65 },
  spiny_lobster: { low:0, high:.045, breath:0, rest:'floor', school:0, sway:.056 },
  spotted_jelly: { low:.41, high:.79, breath:0, rest:'cruise', school:.43, sway:.59 },
  bowhead_whale: { low:.17, high:.79, breath:426, rest:'surface', school:.43, sway:.16 },
  right_whale: { low:.19, high:.76, breath:410, rest:'surface', school:.39, sway:.17 },
  fin_whale: { low:.23, high:.66, breath:518, rest:'surface', school:.28, sway:.13 },
  gray_whale: { low:.14, high:.52, breath:391, rest:'surface', school:.41, sway:.18 },
  pilot_whale: { low:.14, high:.82, breath:357, rest:'surface', school:.91, sway:.31 },
  mako: { low:.18, high:.86, breath:0, rest:'cruise', school:0, sway:.34 },
  great_hammerhead: { low:.14, high:.61, breath:0, rest:'cruise', school:.09, sway:.23 },
  spinner_dolphin: { low:.19, high:.89, breath:226, rest:'surface', school:.92, sway:.52 },
  risso: { low:.09, high:.73, breath:401, rest:'surface', school:.74, sway:.3 },
  fur_seal: { low:.11, high:.9, breath:364, rest:'surface', school:.52, sway:.58 },
  elephant_seal: { low:.06, high:.79, breath:520, rest:'surface', school:.24, sway:.22 },
  hawksbill: { low:.09, high:.58, breath:673, rest:'floor', school:.16, sway:.234 },
  epaulette: { low:.015, high:.24, breath:0, rest:'floor', school:.18, sway:.26 },
  blue_ring: { low:.01, high:.29, breath:0, rest:'floor', school:0, sway:.37 },
  ribbon_eel: { low:.02, high:.38, breath:0, rest:'floor', school:.02, sway:.43 },
  sea_nettle: { low:.33, high:.81, breath:0, rest:'cruise', school:.32, sway:.48 },
  motoro: { low:.03, high:.21, breath:0, rest:'floor', school:.23, sway:.24 },
  emperor_angelfish: { low:.15, high:.56, breath:0, rest:'floor', school:.12, sway:.21 },
  powder_blue_tang: { low:.23, high:.78, breath:0, rest:'cruise', school:.76, sway:.28 },
  foxface: { low:.19, high:.6, breath:0, rest:'floor', school:.64, sway:.26 },
  firefish: { low:.14, high:.48, breath:0, rest:'floor', school:.48, sway:.52 },
  sixline_wrasse: { low:.07, high:.39, breath:0, rest:'floor', school:.11, sway:.45 },
  banggai_cardinal: { low:.16, high:.52, breath:0, rest:'floor', school:.93, sway:.17 },
  yellow_tang: { low:.14, high:.7, breath:0, rest:'cruise', school:.85, sway:.26 },
  regal_angelfish: { low:.15, high:.58, breath:0, rest:'floor', school:.27, sway:.25 },
  copperband: { low:.13, high:.63, breath:0, rest:'floor', school:.44, sway:.28 },
  royal_gramma: { low:.09, high:.53, breath:0, rest:'floor', school:.55, sway:.259 },
  mandarinfish: { low:.036, high:.31, breath:0, rest:'floor', school:.1, sway:.413 },
  parrotfish: { low:.092, high:.56, breath:0, rest:'floor', school:.54, sway:.347 },
  bannerfish: { low:.3, high:.83, breath:0, rest:'cruise', school:.98, sway:.23 },
  pajama_cardinal: { low:.09, high:.43, breath:0, rest:'floor', school:.9, sway:.198 },
  garibaldi: { low:.11, high:.63, breath:0, rest:'floor', school:.18, sway:.36 },
  cleaner_wrasse: { low:.12, high:.62, breath:0, rest:'floor', school:.36, sway:.44 },
  barracuda: { low:.33, high:.77, breath:0, rest:'cruise', school:.18, sway:.41 },
  discus: { low:.19, high:.6, breath:0, rest:'floor', school:.91, sway:.196 },
  cardinal_tetra: { low:.22, high:.68, breath:0, rest:'cruise', school:.99, sway:.282 },
  arapaima: { low:.17, high:.74, breath:307, rest:'cruise', school:.17, sway:.263 },
  piranha: { low:.13, high:.63, breath:0, rest:'cruise', school:.89, sway:.377 },
  arowana: { low:.58, high:.94, breath:0, rest:'surface', school:.084, sway:.29 },
  archerfish: { low:.47, high:.92, breath:0, rest:'floor', school:.69, sway:.393 },
  blue_ram: { low:.07, high:.42, breath:0, rest:'floor', school:.41, sway:.33 },
  archelon: { low: 0.19, high: 0.73, breath: 636, rest: 'floor', school: 0.11, sway: 0.21 },
  nessie:{low:.14,high:.67,breath:386,rest:'surface',school:.11,sway:.239},
  plesiosaurus: { low: 0.24, high: 0.77, breath: 472, rest: 'surface', school: 0.26, sway: 0.21 },
  tylosaurus: { low: 0.18, high: 0.65, breath: 505, rest: 'surface', school: 0, sway: 0.31 },
  shonisaurus: { low: 0.28, high: 0.75, breath: 390, rest: 'cruise', school: 0.59, sway: 0.14 },
  basilosaurus: { low: 0.24, high: 0.73, breath: 496, rest: 'surface', school: 0.12, sway: 0.18 },
  livyatan: { low: 0.16, high: 0.61, breath: 641, rest: 'surface', school: 0.07, sway: 0.18 },
  helicoprion: { low: 0.16, high: 0.62, breath: 0, rest: 'cruise', school: 0.09, sway: 0.27 },
  xiphactinus: { low: 0.33, high: 0.78, breath: 0, rest: 'cruise', school: 0.55, sway: 0.36 },
  leedsichthys: { low: 0.33, high: 0.64, breath: 0, rest: 'cruise', school: 0.32, sway: 0.1 },
  asteroceras: { low: 0.16, high: 0.58, breath: 0, rest: 'floor', school: 0.28, sway: 0.33 },
  anomalocaris: { low: 0.12, high: 0.56, breath: 0, rest: 'cruise', school: 0.06, sway: 0.32 },
  eurypterus: { low: 0, high: 0.1, breath: 0, rest: 'floor', school: 0, sway: 0.11 },
  blue_whale: { low: .21, high: .71, breath: 590, rest: 'surface', school: .29, sway: .11 },
  commerson: { low: .31, high: .83, breath: 218, rest: 'surface', school: .84, sway: .41 },
  sand_tiger: { low: .14, high: .65, breath: 0, rest: 'cruise', school: .31, sway: .19 },
  wobbegong: { low: .04, high: .21, breath: 0, rest: 'floor', school: 0, sway: .22 },
  moray: { low: .10, high: .42, breath: 0, rest: 'floor', school: 0, sway: .45 },
  anglerfish: {low:.21,high:.51,breath:0,rest:'cruise',school:0,sway:.36},
  basking_shark:{low:.34,high:.86,breath:0,rest:'cruise',school:.22,sway:.138},
  wels_catfish:{low:.065,high:.31,breath:0,rest:'floor',school:.05,sway:.32},
  giant_oarfish:{low:.28,high:.65,breath:0,rest:'cruise',school:.12,sway:.15},
  kraken:{low:.18,high:.57,breath:0,rest:'floor',school:0,sway:.37},
  hippocampus:{low:.24,high:.76,breath:0,rest:'cruise',school:.89,sway:.48},
  koi: { low:.46, high:.93, breath:0, rest:'cruise', school:.93, sway:.46 },
  giant_salamander: { low:0, high:.18, breath:0, rest:'floor', school:0, sway:.17 },
  axolotl: {low:0,high:.25,breath:0,rest:'floor',school:0,sway:.2},
  frogfish: {low:0,high:.15,breath:0,rest:'floor',school:0,sway:.2},
  seahorse: { low: .23, high: .49, breath: 0, rest: 'floor', school: .16, sway: .27 },
  leafy_seadragon: { low: .21, high: .52, breath: 0, rest: 'floor', school: .22, sway: .3 },
  cuttlefish: { low: .15, high: .62, breath: 0, rest: 'floor', school: .28, sway: .32 },
  atlantic_horseshoe_crab: { low: 0, high: .035, breath: 0, rest: 'floor', school: 0, sway: .025 },
  spider_crab: { low: 0, high: .09, breath: 0, rest: 'floor', school: 0, sway: .08 },
  mahi: { low: .42, high: .83, breath: 0, rest: 'cruise', school: .75, sway: .28 },
  wrasse: { low: .18, high: .62, breath: 0, rest: 'floor', school: .24, sway: .16 },
  moorish_idol: { low: .28, high: .76, breath: 0, rest: 'cruise', school: .78, sway: .28 },
  triggerfish: { low: .15, high: .58, breath: 0, rest: 'floor', school: .14, sway: .22 },
  dugong: { low: .07, high: .53, breath: 520, rest: 'floor', school: .39, sway: .15 },
  leopard_seal: { low: .15, high: .86, breath: 430, rest: 'surface', school: 0, sway: .49 },
  vaquita: { low: .28, high: .84, breath: 260, rest: 'surface', school: .77, sway: .3 },
  sperm_whale: { low: .19, high: .73, breath: 825, rest: 'surface', school: .57, sway: .17 },
  thresher: { low: .16, high: .72, breath: 0, rest: 'cruise', school: .06, sway: .32 },
  lemon_shark: { low: .09, high: .58, breath: 0, rest: 'floor', school: .51, sway: .26 },
  giant_squid: { low: .17, high: .46, breath: 0, rest: 'cruise', school: 0, sway: .47 },
  lionfish: { low: .12, high: .56, breath: 0, rest: 'floor', school: .05, sway: .27 },
  moon_jelly: { low: .25, high: .82, breath: 0, rest: 'cruise', school: .38, sway: .48 },
  nautilus: { low: .08, high: .42, breath: 0, rest: 'floor', school: .14, sway: .24 },
  clownfish: { low: .08, high: .47, breath: 0, rest: 'floor', school: .79, sway: .45 },
  blue_tang: { low: .25, high: .71, breath: 0, rest: 'cruise', school: .93, sway: .28 },
  liopleurodon: { low: .16, high: .72, breath: 510, rest: 'surface', school: 0, sway: .31 },
  dunkleosteus: { low: .14, high: .58, breath: 0, rest: 'cruise', school: .05, sway: .28 },
  tiger_shark: { low: 0.2, high: 0.74, breath: 0, rest: 'cruise', school: 0, sway: 0.26 },
  zebra_shark: { low: 0.09, high: 0.41, breath: 0, rest: 'floor', school: 0.12, sway: 0.21 },
  pacific_dolphin: { low: 0.23, high: 0.87, breath: 290, rest: 'surface', school: 0.87, sway: 0.41 },
  leatherback: { low: 0.23, high: 0.82, breath: 720, rest: 'surface', school: 0, sway: 0.19 },
  bluefin: { low: 0.28, high: 0.72, breath: 0, rest: 'cruise', school: 0.92, sway: 0.15 },
  harbor_seal: { low: 0.14, high: 0.83, breath: 450, rest: 'surface', school: 0.33, sway: 0.54 },
  bluespot: { low: 0.06, high: 0.31, breath: 0, rest: 'floor', school: 0.17, sway: 0.21 },
  ichthyosaurus: { low: 0.22, high: 0.81, breath: 390, rest: 'cruise', school: 0.44, sway: 0.27 },
  whale_shark: { low: 0.25, high: 0.81, breath: 0, rest: 'cruise', school: 0.12, sway: 0.18 },
  narwhal: { low: 0.24, high: 0.8, breath: 440, rest: 'surface', school: 0.81, sway: 0.22 },
  manatee: { low: 0.07, high: 0.72, breath: 540, rest: 'floor', school: 0.3, sway: 0.18 },
  sawfish: { low: 0.08, high: 0.39, breath: 0, rest: 'floor', school: 0, sway: 0.13 },
  marlin: { low: 0.28, high: 0.85, breath: 0, rest: 'cruise', school: 0.2, sway: 0.25 },
  eagle_ray: { low: 0.21, high: 0.74, breath: 0, rest: 'cruise', school: 0.69, sway: 0.21 },
  humpback: { low: 0.27, high: 0.75, breath: 470, rest: 'surface', school: 0.6, sway: 0.16 },
  ribbon_seal: { low: 0.13, high: 0.85, breath: 370, rest: 'surface', school: 0.26, sway: 0.5 },
  mosasaurus: { low: 0.2, high: 0.78, breath: 570, rest: 'cruise', school: 0, sway: 0.21 },
  megalodon: { low: 0.25, high: 0.76, breath: 0, rest: 'cruise', school: 0, sway: 0.23 },
  orca: { low: 0.2, high: 0.8, breath: 340, rest: 'surface', school: 0.75, sway: 0.3 },
  walrus: { low: 0.08, high: 0.85, breath: 360, rest: 'surface', school: 0.35, sway: 0.25 },
  great_white: { low: 0.25, high: 0.7, breath: 0, rest: 'cruise', school: 0, sway: 0.2 },
  dolphin: { low: 0.2, high: 0.85, breath: 300, rest: 'surface', school: 0.75, sway: 0.4 },
  beluga: { low: 0.15, high: 0.8, breath: 380, rest: 'surface', school: 0.6, sway: 0.25 },
  south_american_sea_lion:{low:.126, high:.91, breath:380, rest:'surface', school:.45, sway:.58},
  sea_lion: { low: 0.15, high: 0.92, breath: 340, rest: 'surface', school: 0.4, sway: 0.5 },
  sea_otter: { low: 0.1, high: 0.95, breath: 180, rest: 'surface', school: 0.45, sway: 0.4 },
  sea_turtle: { low: 0.1, high: 0.75, breath: 700, rest: 'floor', school: 0, sway: 0.15 },
  reef_shark: { low: 0.12, high: 0.6, breath: 0, rest: 'cruise', school: 0.35, sway: 0.2 },
  hammerhead: { low: 0.15, high: 0.6, breath: 0, rest: 'cruise', school: 0.85, sway: 0.15 },
  manta_ray: { low: 0.3, high: 0.8, breath: 0, rest: 'cruise', school: 0.4, sway: 0.15 },
  sunfish: { low: 0.35, high: 0.92, breath: 0, rest: 'surface', school: 0, sway: 0.1 },
  elasmosaurus: { low: 0.25, high: 0.75, breath: 620, rest: 'cruise', school: 0.2, sway: 0.2 },
};
/** Anything else that finds itself in deep water keeps its head up. */
const PADDLER: Style = { low: 0.92, high: 0.95, breath: 40, rest: 'surface', school: 0, sway: 0.1 };
const styleOf = (sp: SpeciesDef) => STYLE[sp.id] ?? PADDLER;
const SURFACING = 70;                   // ticks set aside for each breath, enough to come up from the floor

/** Is it this animal's time to breathe? Fixed by the clock and its id, so there is nothing to remember. */
export const breathing = (s: Sim, a: Animal, st = styleOf(SPECIES[a.species])) => st.breath > 0 && (s.state.tick + a.id * 97) % st.breath < SURFACING;
export const ceiling = (sp: SpeciesDef, breath: boolean, water:number=TANK_DEPTH) => water - (breath ? 0.1 : 0.22 + sp.size * 0.08);

export function swim(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], was: number, schools?:Schools): void {
  const water=depthOf(s,a.exhibit);
  if (a.act === 'show' && a.actUntil > s.state.tick && perform(s, a, sp)) { keepIn(s, a, { mask: 0, body: bodyFor(s, a) }, 0, 0); return; }
  if (a.act === 'show' && !onBill(s, a)) { a.act = 'swim'; a.plan = null; a.actUntil = s.state.tick; }
  // A free leap can carry the swimmer past its target or the end of
  // a play bout. Finish the arc before a new aim or a shelter visit.
  const airborne=a.act==='play'&&a.z>water-.1&&!!GAMES[sp.id]?.[1];
  if(a.haven){
    if(shelterSwim(s,a,peers,was))return;
    a.haven = undefined;
    if(a.plan==='shelter'){a.plan=null;a.actUntil=s.state.tick;}
  }
  else if(!airborne&&r.dens.length&&a.actUntil<=s.state.tick&&!a.sick&&!hungry(s,a)&&
      (a.energy<44||a.composure<HIDE_BELOW||chance(s.state,.148))){
    const visit=refuge(s,a,r);
    if(visit){visit();if(shelterSwim(s,a,peers,was))return;}
  }
  if (octopod(sp.id)||sp.id==='epaulette'||isSalamander(sp.id)||sp.id==='frogfish'|| walksOnBed(sp.id) || sp.id === 'eurypterus') { crawl(s, a, sp, r, peers, was); return; }
  const tick = s.state.tick, st = styleOf(sp), size = sp.size * growth(s, a), body = bodyFor(s, a), bodies = (b: Animal) => bodyFor(s, b);
  live(s, a, a.act === 'sleep');
  if (s.d.exhibitAt[tileAt(s, a.tx, a.ty)] !== a.exhibit) a.actUntil = tick;
  const famished = starved(s, a) && served(s, a), scared = !famished && (a.composure < HIDE_BELOW || (a.act === 'hide' && a.composure < SETTLED_AT));
  if(a.plan==='observe'&&(scared||a.sick||a.energy<24||hungry(s,a)&&served(s,a)))a.actUntil=tick;
  if(a.plan==='current'){
    if(!scared&&!a.sick&&a.energy>=30&&!(hungry(s,a)&&served(s,a))&&rideCurrent(s,a,peers,was))return;
    a.current = undefined;
    a.actUntil=tick;
  }
  if(a.plan==='raft'){
    if(floatTogether(s,a,peers,was))return;
    releaseRaft(s,a);a.actUntil=tick;
  }
  if(a.plan==='clean'){
    if(attend(s,a,peers,was))return;
    a.actUntil=tick;
    a.station = undefined;
  }
  if(a.plan==='forage'){
    if(a.actUntil>tick&&!scared&&!a.sick&&a.energy>=30&&!(hungry(s,a)&&served(s,a))&&
      visitPlant(s,a,peers,was))return;
    a.actUntil=tick;
  }
  if(a.plan==='shoal'&&(a.sick||a.energy<30||scared||hungry(s,a)&&served(s,a)))a.actUntil=tick;
  const slow = sp.speed < 0.35, table = famished ? mid(s, s.d.byId.exhibit(a.exhibit)!.foodAt) : undefined;
  const bound = !!table && Math.hypot(a.tx - table.x, a.ty - table.y) < 1.1;
  // A fast swimmer can pass within reach of the meal and turn away
  // before arriving at its offset target. Take the bite on this pass.
  if (table && a.act === 'swim' && withinBite(a, table, body)) a.actUntil = tick;
  if (famished && (tick + a.id) % 8 === 4 && a.act !== 'eat' && (a.act !== 'swim' || ((slow || a.hunger < 25) && !bound))) a.actUntil = tick;
  if (!airborne&&(a.actUntil <= tick || ((tick + a.id) % 8 === 0 && scared && a.act !== 'hide' && a.act !== 'pace'))) {
    // Paired swims, currents and feeding have their own steering. A
    // second aim here can overwrite an invitation before either animal moves.
    if(aim(s,a,sp,st,r,peers,scared)){a.pz=a.z;return;}
  }
  if(a.plan==='observe'&&a.act==='enrich'){
    a.px=a.x;a.py=a.y;
    rise(s,a,sp,st,size,0);
    return;
  }
  // Seahorses hang onto stems, seadragons hover beside them, carpet sharks lie in ambush, eels wait at crevices.
  if (a.act === 'sit' && (sp.id==='nessie'||sp.id === 'clownfish'||sp.id==='anglerfish' || sp.id === 'seahorse' || sp.id === 'leafy_seadragon' || sp.id === 'wobbegong' || sp.id === 'moray' || sp.id==='ribbon_eel' || sp.id==='motoro')) {
    a.px = a.x; a.py = a.y;
    rise(s, a, sp, st, size, 0);
    return;
  }
  // Resting animals drift. Everyone else keeps way on.
  const act = a.act, sway = 1 + st.sway * Math.sin((tick + a.id * 31) * 0.021);
  const hurry = bound && act === 'swim' && (slow || a.hunger < 25);
  const drive = act === 'sleep' ? (st.rest === 'cruise' ? 0.45 : 0.06) : act === 'hide' ? 0.18 : act === 'sit' ? 0.08 : act === 'play' || hurry ? 1.9 : act === 'pace' ? 1.15 : act === 'eat' || act === 'enrich' ? 0.4 : 0.8;
  // Speed peaks shortly after the stroke. Gliding loses speed gradually.
  const coast = sp.group === 'prehistoric' && act === 'swim'
    ? .65 + .47 * strokePower(sp.id, a.id, tick - 3) : 1;
  const speed = 1.15 * sp.speed / 10 * drive * sway * coast * (a.sick ? 0.65 : 1) * (0.93 + 0.14 * hash2(a.id, 9)), turn = clamp(0.13 / (0.4 + size), 0.045, 0.2);
  const g: Gait = { mask: 0, speed, stop: act === 'eat' || act === 'enrich' || act === 'hide' ? 0.35 : Math.max(0.5, Math.min(1.4, speed / turn)), turn, glide: 0.4, direct: act === 'pace' || act === 'hide' || act === 'eat', clear: Math.max(0.3, Math.min(1.6, body.fore)), girth: Math.min(0.35, body.half), body };
  // A tight turn to reach food needs a short stroke first. Coasting
  // forward at full speed can put the nose straight back in a corner.
  if (hurry && a.hunger < 25) { g.glide = .1; g.direct = true; g.turn *= 1.35; }
  const breach=a.plan==='breach'&&act==='play';
  if(breach){
    const left=a.actUntil-tick,d=Math.hypot(a.tx-a.x,a.ty-a.y);
    g.speed=left>29?.037:Math.min(speed,d/Math.max(6,left));
    g.turn=left>22?.179:.057;
    g.stop=.16;
    g.direct=true;
  }
  if(airborne)g.turn=Math.min(g.turn,.026);
  const formation=inStep(s,a,g,schools?.get(a));
  const swimTo=passCurrent(s,a,g,peers,st.breath>0,formation)??formation;
  const bed=tankBed(s,a,body,g.speed);
  steerReef(s,a,g,bed);
  if (advance(s,a,swimTo?.x??a.tx,swimTo?.y??a.ty,g,was,peers,bodies)!=='going'&&!breach&&!airborne){
    if(a.plan==='shoal'){
      if(!turnSchool(s,a))a.actUntil=tick;
    }else if(sp.id==='clownfish'&&a.plan==='roam'&&act==='swim'&&Math.hypot(a.tx-a.x,a.ty-a.y)<.59){
      a.act='sit';a.tz=.49;a.actUntil=tick+95;a.plan='swim';
    }else if (act === 'swim' || act === 'play' || act === 'pace'){
      if(aim(s,a,sp,st,r,peers,scared)){a.pz=a.z;return;}
    }
    else {
      // Arrived somewhere it means to stay: circle slowly rather than stand on the spot.
      const spin = a.heading + (a.id % 2 ? 0.9 : -0.9);
      a.heading += clamp(angDiff(a.heading, spin), -turn * 0.25, turn * 0.25); keepOff(s, a, g, peers, bodies); keepIn(s, a, g, 0, 0);
    }
  }
  if (a.act !== 'play' || !leap(s, a, sp, body)) rise(s, a, sp, st, size, speed, bed);
}
/** In play the leapers come right out of the water, where there is room to land again. True while one is on its way up or over. */
function leap(s: Sim, a: Animal, sp: SpeciesDef, body: Body): boolean {
  const water=depthOf(s,a.exhibit);
  const high = GAMES[sp.id]?.[1]; if (!high || a.sick) return false; const k = boundAt(a,s.state.tick), up = 1 - ALOFT; if (k < up - 0.22) return false;
  const on = body.fore + 1.1, clear = straight(s, a.x, a.y, a.x + Math.cos(a.heading) * on, a.y + Math.sin(a.heading) * on, 0, 0); if (!clear && a.z <= water-.1 && a.plan!=='breach') return false;
  const t=(k-up)/ALOFT, whale=sideBreach(sp.id);
  // The big whales load their flukes below the surface. After the
  // thrust the centre of mass follows a parabola until re-entry.
  const arc=whale?4*t*(1-t):Math.sin(Math.PI*t);
  const start=whale?.72+.14*clamp(1+t*2.5,0,1):.72;
  const want=t<0?water*start:water*.86+high*(.6+.4*growth(s,a))*arc;
  a.pz=a.z;
  a.z=clamp(a.z+clamp(want-a.z,-.24,.24),.05,water+2);
  return true;
}

/** Move up or down with the same easing as a turn. */
function rise(s: Sim, a: Animal, sp: SpeciesDef, st: Style, size: number, speed: number, bed:BedProfile=tankBed(s,a,bodyFor(s,a),speed)): void {
  const water=depthOf(s,a.exhibit);
  // A show ending, sickness or an interrupted invitation may put a
  // swimmer above its usual ceiling. Re-enter at a bounded speed.
  if(a.z>water-.1){
    a.pz=a.z;
    a.z=Math.max(water-.1,a.z-.21);
    return;
  }
  const breath = breathing(s, a, st), top = ceiling(sp, st.breath > 0 || st.rest === 'surface', water);
  const floor=bed.ahead;
  const clearance = sp.id==='motoro'?.067:sp.id==='spotted_jelly'?.58:sp.id==='sea_nettle'?.81:sp.id==='ribbon_eel'?.04:sp.id==='anglerfish'?.31:sp.id === 'seahorse' ? .31 : sp.id === 'leafy_seadragon' ? .3 : sp.id === 'wobbegong' ? .089 : .1 + size * .12;
  const low = Math.min(top, floor + clearance), want = clamp(breath ? top : a.tz, low, top);
  const climbing=clamp((floor+clearance-a.z)*1.8,0,1);
  // Water absorbs the high vertical speed of a landing much faster
  // than the ordinary, shallow undulation of a cruising animal.
  const previous=a.z-a.pz;
  const vz=previous<-.064?-.064+(previous+.064)*.68:previous;
  const braking=vz<0&&floor>0&&a.z+vz*5<low?.022:0;
  const limit = 0.02 + climbing*.049 + Math.min(0.045, speed * 0.45) + (breath ? 0.012 : 0), aimed = clamp((want - a.z) * (0.07+climbing*.139), -limit, limit);
  a.pz = a.z;
  a.z = clamp(a.z + clamp(aimed, vz - 0.008, vz + 0.008 + .011*climbing + braking), 0.02, water - 0.1);
}

const mid = (s: Sim, t: number) => { const w = s.state.world.w; return { x: (t % w) + 0.5, y: ((t / w) | 0) + 0.5 }; };
const withinBite = (a: Animal, c: {x:number;y:number}, body: Body) => Math.hypot(c.x - a.x, c.y - a.y) < Math.max(1.1, body.fore + 0.55);
/** Pick the next point to swim to, and why. */
function aim(s: Sim, a: Animal, sp: SpeciesDef, st: Style, r: Region, peers: readonly Animal[], scared: boolean): true|undefined {
  const water=depthOf(s,a.exhibit);
  const g = s.state, ex = s.d.byId.exhibit(a.exhibit)!, tiles = ex.tiles, tick = g.tick, band = () => water * (st.low + rand(g) * (st.high - st.low));
  const to = (act: AnimalAct, x: number, y: number, z: number, ticks: number) => { a.act = act; a.tx = x; a.ty = y; a.tz = z; a.actUntil = tick + ticks; a.plan = 'swim'; };
  if (scared) {
    const flight = flightOf(a);
    let best = -1, top = -Infinity;
    for (let i = 0; i < 12; i++) {
      const t = i < 6 && r.cover.length ? pick(g, r.cover) : pick(g, tiles), c = mid(s, t), cover = s.d.cover[t];
      const v = cover - pressureAt(s, c.x, c.y, flight) / 100 - Math.hypot(c.x - a.x, c.y - a.y) * 0.02 + Math.min(0.2, depthAt(s, t) * 0.05);
      if (v > top) { top = v; best = t; }
    }
    if (a.composure < PACE_BELOW && s.d.cover[best] < REFUGE && pace(s, a, sp, r, true)) { a.tz = band(); return; }
    const c = mid(s, best);
    to('hide', c.x, c.y, water * st.low + 0.1, 90 + Math.round(rand(g) * 60));
    return;
  }
  if (hungry(s, a) && served(s, a)) {
    const c = mid(s, ex.foodAt);
    if (withinBite(a, c, bodyFor(s, a))) { const bite = Math.min(1, ex.food); ex.food -= bite; a.hunger = Math.min(100, a.hunger + 50 * bite); to('eat', c.x, c.y, band(), 30); return; }
    to('swim', c.x + rand(g) - 0.5, c.y + rand(g) - 0.5, band(), 160);
    return;
  }
  if (a.energy < 34 || (a.sick && chance(g, 0.4))) {
    const c = mid(s, open(s, a, sp, r, tiles, null));
    to('sleep', c.x, c.y, st.rest === 'surface' ? water : st.rest === 'floor' ? 0 : water * st.low, 240 + Math.round(rand(g) * 160));
    return;
  }
  const toys = r.toys.filter(b => likedToys(sp.id).includes(b.def));
  if(a.plan!=='current'&&!a.sick&&a.energy>=38&&toys.some(b=>ridesCurrent(a,b))&&
     chance(g,.131+Math.max(0,78-a.stimulation)/286)){
    const b=pick(g,toys.filter(b=>ridesCurrent(a,b)));
    if(current(b.def)){
      const trip=inviteCurrent(s,a,r,b.def);
      if(trip){trip();return true;}
    }
  }
  if (toys.length && chance(g, Math.max(0, 80 - a.stimulation) / 260)) {
    const b = pick(g, toys);
    if(!current(b.def)){
      to('enrich', b.x + 0.5, b.y + 0.5, b.def === 'float_toy' ? water - 0.2 : 0.8, 110);
      return;
    }
  }
  if(sp.id==='sea_otter'&&!a.sick&&a.health>=45&&g.tick-(a.raftedAt??-1000)>590&&chance(g,.39)){
    const trip=raft(s,a);
    if(trip){trip();return true;}
  }
  if(sp.id==='cleaner_wrasse'&&a.plan!=='clean'&&!a.sick&&a.health>=45&&chance(g,.48)){
    const trip=cleaning(s,a);
    if(trip){trip();return true;}
  }
  if(a.plan!=='forage'&&!a.sick&&reefMenu(s,a)&&chance(g,.38)){
    const trip=reefVisit(s,a,peers);
    if(trip){trip();return true;}
  }
  if(FIELD_ACTIONS[sp.id]&&a.plan!=='observe'&&!a.sick&&a.energy>=40&&chance(g,.245)){
    watchUnderwater(a,tick,water);
    return;
  }
  if(sp.id==='anglerfish'&&a.sex==='f'&&a.act!=='sit'&&chance(g,.58)){
    to('sit',a.x,a.y,band(),94+Math.floor(rand(g)*107));return;
  }
  const kin = peers.filter(b => b !== a && b.species === a.species), dam = grown(s, a) ? undefined : peers.find(b => b.id === a.dam);
  // Do not launch a spontaneous breach across a moving feeding line.
  // Outside the run-up the rest of a large tank stays open for play.
  const nearRun=peers.some(b=>b.current&&b.plan==='current'&&Math.hypot(b.tx-a.x,b.ty-a.y)<b.current.span+3+sp.size);
  const lively = nearRun?0:Math.max(!grown(s, a) ? 0.25 : 0, GAMES[sp.id]?.[0] ?? 0);
  // Anemonefish duck back into the same host colony between short
  // foraging trips. Recompute the host after any aquascaping edits.
  if (sp.id === 'clownfish' && a.act !== 'sit' && chance(g,.67)) {
    const hosts = r.cover.flatMap(t=>s.d.propsAt.get(t)??[]).filter(p=>p.def==='rose_anemone'||p.def==='anemone');
    if (hosts.length) {
      const home=hosts[Math.floor(hash2(a.id,a.exhibit,37)*hosts.length)];
      const height=PROPS[home.def].height*home.scale+.078;
      if (Math.hypot(home.x-a.x,home.y-a.y)<.55) to('sit',a.x,a.y,height,57+Math.round(rand(g)*105));
      else to('swim',home.x,home.y,height,205);
      return;
    }
  }
  if ((sp.id === 'seahorse' || sp.id === 'leafy_seadragon') && chance(g, .74)) {
    const seahorse = sp.id === 'seahorse', hold = seahorse ? .48 : .86;      // a seadragon hangs halfway up the kelp, and stays there longer
    const plants = s.d.propsAt.get(tileAt(s, a.x, a.y)) ?? [];
    if (plants.some(p => PROPS[p.def].flexible) && (seahorse || a.act === 'swim' || chance(g, .5))) {      // and then drifts on to the next clump, or it would seem stuck
      to('sit', a.x, a.y, hold, Math.round((110 + Math.round(rand(g) * 96)) * (seahorse ? 1 : 2.6))); return;
    }
    const stems = r.cover.filter(t => (seahorse || t !== tileAt(s, a.x, a.y)) && s.d.propsAt.get(t)?.some(p => PROPS[p.def].flexible));
    if (stems.length) {
      let c = mid(s, pick(g, stems));
      if (!seahorse) { const d = mid(s, pick(g, stems)); if (Math.hypot(d.x - a.x, d.y - a.y) < Math.hypot(c.x - a.x, c.y - a.y)) c = d; }
      to('swim', c.x, c.y, hold, 280); return;
    }
  }
  if ((sp.id === 'wobbegong' || sp.id === 'moray' || sp.id==='ribbon_eel' || sp.id==='motoro') && chance(g, .56)) {
    to('sit', a.x, a.y, 0, 125 + Math.round(rand(g) * 119)); return;
  }
  if (sp.id === 'sea_otter' && chance(g, 0.35)) { to('sit', a.x, a.y, water, 60 + Math.round(rand(g) * 120)); return; }
  // Schools follow whoever has been here longest, a little off to one side.
  const lead = dam ?? (kin.length && chance(g, st.school) ? kin.reduce((p, q) => (p.id < q.id ? p : q)) : undefined);
  if (lead && !lead.current && (dam || lead.id < a.id)) {
    const side = (a.id % 2 ? 1 : -1) * (0.5 + 0.35 * (a.id % 3)) * (0.35 + bodyFor(s, a).half * 2.6), tx = lead.tx - Math.sin(lead.heading) * side, ty = lead.ty + Math.cos(lead.heading) * side;
    const fair = s.d.exhibitAt[tileAt(s, tx, ty)] === a.exhibit;
    to(chance(g, lively) ? 'play' : 'swim', fair ? tx : lead.tx, fair ? ty : lead.ty, clamp(lead.tz + (hash2(a.id, 4) - 0.5) * 0.7, 0, water), 90);
    return;
  }
  const c = mid(s, open(s, a, sp, r, tiles, a.heading));
  to(chance(g, lively) ? 'play' : 'swim', c.x + (rand(g) - 0.5) * 0.6, c.y + (rand(g) - 0.5) * 0.6, band(), 220);
}
/** A tile with room for its length, far enough off for a long line, and ahead rather than behind. */
function open(s: Sim, a: Animal, sp: SpeciesDef, r: Region, tiles: readonly number[], heading: number | null): number {
  const half = Math.min(bodyFor(s, a).fore, r.deepest + 0.5), flight = flightOf(a);
  let best = tiles[0], top = -Infinity;
  for (let i = 0; i < 9; i++) {
    const t = pick(s.state, tiles), c = mid(s, t), dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    let v = rand(s.state) * 0.5 + Math.min(1.2, d * 0.2) - Math.max(0, half - depthAt(s, t) - 0.5) * 2;
    if (heading !== null && d > 0.1) v += 0.8 * Math.cos(angDiff(heading, Math.atan2(dy, dx)));
    for (const g of s.state.guests) { const ox = g.x - c.x, oy = g.y - c.y; if (ox * ox + oy * oy < flight * flight) v -= 0.25; }
    if (v > top) { top = v; best = t; }
  }
  return best;
}

/** Bottom dwellers walk between rests. A few swim in short bursts. */
function crawl(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], was: number): void {
  const water=depthOf(s,a.exhibit);
  const g = s.state, tick = g.tick, ex = s.d.byId.exhibit(a.exhibit)!, famished = starved(s, a) && served(s, a), scared = !famished && a.composure < HIDE_BELOW;
  if (famished && (tick + a.id) % 8 === 4 && a.act !== 'eat' && a.plan !== 'feed') a.actUntil = tick;
  live(s, a, a.act === 'sleep' && s.d.cover[tileAt(s, a.x, a.y)] > 0.3);
  if(a.plan==='forage'){
    if(tick<a.actUntil&&!scared&&!a.sick&&a.energy>=30&&!(hungry(s,a)&&served(s,a))&&
      visitPlant(s,a,peers,was))return;
    a.plan=null;a.actUntil=tick;
  }else if(a.actUntil<=tick&&preyFor(a.species)&&!scared&&!a.sick&&a.energy>=44&&
    !hungry(s,a)&&reefMenu(s,a)&&chance(g,.32)){
    const visit=reefVisit(s,a,peers);
    if(visit){visit();a.pz=a.z;return;}
  }
  const going = a.plan !== null && a.plan !== undefined && (a.act === 'walk' || a.act === 'swim' || a.act === 'pace');
  const arrive = () => {
    const cover = s.d.cover[tileAt(s, a.x, a.y)], plan = a.plan;
    a.plan = null;
    if (plan === 'feed' && (!served(s,a)||!withinBite(a,mid(s,ex.foodAt),bodyFor(s,a)))) {
      // A companion may take the last bite as this animal approaches.
      a.act='idle';a.actUntil=tick+1;return;
    }
    if (plan === 'feed') { const bite = Math.min(1, ex.food); ex.food -= bite; a.hunger = Math.min(100, a.hunger + 50 * bite); settle(s, a, 'eat', 60, 110); }
    else if (plan === 'toy') settle(s, a, 'enrich', 90, 180);
    else if (a.composure < SETTLED_AT) settle(s, a, 'hide', 90, 180);
    else if (a.energy < 40) settle(s, a, 'sleep', 250, 420);
    else settle(s, a, cover > 0.3||sp.id==='frogfish' ? 'sit' : 'idle', 80, 220);
  };
  if (going && a.plan==='feed' && tileAt(s,a.tx,a.ty)!==ex.foodAt)a.actUntil=tick;
  if (a.actUntil <= tick || (scared && going === false && a.act !== 'hide' && (tick + a.id) % 8 === 0) || s.d.exhibitAt[tileAt(s, a.tx, a.ty)] !== a.exhibit) {
    // A frogfish ambushes from a standstill, then uses its gill jet
    // to dart back to cover after a meal. It walks on its fins to hunt.
    const toys = r.toys.filter(b => likedToys(sp.id).includes(b.def)), jet = sp.id==='epaulette'?chance(g,scared?.78:.26):isSalamander(sp.id)?chance(g,scared?.81:.34):sp.id==='frogfish'?(a.act==='eat'||chance(g,scared?.52:.08)):sp.id === 'eurypterus'
      ? chance(g, scared ? .76 : .36)
      : octopod(sp.id) && chance(g, scared ? 0.6 : 0.15);
    let x: number, y: number;
    if (!scared && hungry(s, a) && served(s, a)) { ({ x, y } = mid(s, ex.foodAt)); a.plan = 'feed'; }
    else if (!scared && toys.length && chance(g, Math.max(0, 85 - a.stimulation) / 150)) { const b = pick(g, toys); x = b.x + 0.5; y = b.y + 0.5; a.plan = 'toy'; }
    else {
      const flight = flightOf(a), list = r.cover.length && (scared || chance(g, 0.6)) ? r.cover : ex.tiles;
      let best = list[0], top = -Infinity;
      for (let i = 0; i < 8; i++) { const t = pick(g, list), c = mid(s, t), v = s.d.cover[t] * 0.6 - pressureAt(s, c.x, c.y, flight) / 100 - Math.hypot(c.x - a.x, c.y - a.y) * 0.04 + rand(g) * 0.3; if (v > top) { top = v; best = t; } }
      ({ x, y } = mid(s, best)); a.plan = scared ? 'hide' : 'roam';
    }
    a.tx = x + (rand(g) - 0.5) * 0.5; a.ty = y + (rand(g) - 0.5) * 0.5; a.act = jet ? 'swim' : 'walk';
    a.actUntil = tick + 60 + Math.round(Math.hypot(a.tx - a.x, a.ty - a.y) / sp.speed * 40);
  } else if (going) {
    const jet = a.act === 'swim';
    const gait: Gait = { mask: 0, speed: sp.speed / 10 * (jet ? 2.4 : famished && a.plan === 'feed' ? 1.2 : 0.6), stop: 0.18, turn: 0.12, glide: 0.2, direct: jet, clear: 0.25, girth: 0.12, body: bodyFor(s, a) };
    if(jet&&octopod(sp.id))gait.speed*=jetPower(jetPhase(a,tick));
    steerReef(s,a,gait,tankBed(s,a,gait.body,gait.speed));
    const moved=advance(s, a, a.tx, a.ty, gait, was, peers, b => bodyFor(s, b));
    if(moved==='there')arrive();
    else if(moved==='lost'){
      // The target can become separated by an edit. Replan next tick.
      a.act='idle';a.plan=null;a.actUntil=tick+1;
    }
  }
  // It climbs over what is on the floor instead of swimming above it.
  if(octopod(sp.id)&&a.act!=='swim'){
    const floor=reefLevel(s,a.exhibit,a.x,a.y);
    const reach=a.act==='walk'?sp.speed*.112:0;
    const near=reach?reefLevel(s,a.exhibit,a.x+reach*Math.cos(a.heading),a.y+reach*Math.sin(a.heading)):0;
    const target=Math.max(floor,near*.64)+.002;
    a.pz=a.z;
    a.z+=clamp((target-a.z)*.49,-.071,.092);
    return;
  }
  const bed=tankBed(s,a,bodyFor(s,a),going?sp.speed*.087:0);
  const clearance=sp.id==='epaulette'?.074*growth(s,a):sp.id==='frogfish'?.157*growth(s,a):isSalamander(sp.id)||sp.id==='atlantic_horseshoe_crab'||sp.id==='spiny_lobster'?.002:.02;
  const base=Math.min(water-.45,bed.ahead);
  const want=base+clearance+(a.act==='swim'?(isSalamander(sp.id)?.63:.33):0);
  a.pz = a.z;
  a.z = clamp(a.z + clamp((want - a.z) * .193, -.041, .071), 0, water - 0.4);
}
