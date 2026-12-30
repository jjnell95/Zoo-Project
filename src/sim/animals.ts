import { clearGallery, mantleOver } from './gallery-height.ts';
import { octopod } from '../core/octopus.ts';
import { placeOnReef } from './reef-contact.ts';
import { releaseRaft } from './otter-raft.ts';
import { releaseBrood } from './brood.ts';
import { bodyFor, sleepFloor } from './animal-mind.ts';
import { formSchools } from './school.ts';
import { homeSpecies, pinniped, beachAccess } from './coastal.ts';
// The life of every animal: arriving, needs, health, breeding, age, and the daily round. What it does from moment to moment
// is in animal-mind.ts and animal-swim.ts, how it moves in animal-nav.ts, getting out in animal-escape.ts.
import type { Sim, Animal, SpeciesDef, SpeciesId } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { fatherBroods, canPair, raisingYoung, waitingFor } from './breeding.ts';
import { bornHere } from './adoption.ts';
import { colorsFor, inheritColor, type ColorGenes } from '../core/animal-colors.ts';
import { clamp } from '../core/grid.ts';
import { shaped } from './shapes.ts';
import { endangered } from '../core/wildlife.ts';
import { isTreetop } from '../core/treetops.ts';
import { chance, gauss, pick, rand, randInt } from '../core/rng.ts';
import { APPETITE, grown, kinship, prunePedigree, recordBirth, sayAbout, TICKS_PER_YEAR, yearsOld } from './animal-memory.ts';
import { ailment, hatches, nameFor, spoken, withA } from './animal-names.ts';
import { maskFor, region, standable, tileAt, wetAt } from './animal-nav.ts';
import { behave, HIDE_BELOW, wander } from './animal-mind.ts';
import { swim } from './animal-swim.ts';
import { breach, setLoose, tryFence } from './animal-escape.ts';
import { calmAdvice } from './exposure.ts';
import { dailySuitability, suitability } from './suitability.ts';
import { hatchery, layEggs, nestHolds } from './nests.ts';
import { herdFull, herdMonth, joins } from './population.ts';
import { lowest } from './advice.ts';
import { helpFor, helpSays } from './staff-jobs.ts';

export { holds, waysOut } from './animal-escape.ts';

export function ageYears(s: Sim, a: Animal): number { return yearsOld(s, a); }
export function isAdult(s: Sim, a: Animal): boolean { return grown(s, a); }
/** Coefficient of inbreeding for a hypothetical pairing. */
export function pairInbreeding(s: Sim, a: Animal, b: Animal): number { return kinship(s, a.id, b.id); }

const TURNING_POINT = 50;               // health at which an untreated illness may start to lift
/** What makes an animal happy. Its exhibit first, by a long way. */
export const CARE = { home: 0.5, body: 0.18, calm: 0.12, toys: 0.1, clean: 0.1 } as const;
const FRIGHT = 0.175;                   // more off for every point of calm below where it starts to hide
const studbooks = (s: Sim) => s.state.research.done.includes('studbooks');
const label = (a: Animal) => `${a.name} the ${spoken(a.species)[0]}`;
const he = (a: Animal) => (a.sex === 'm' ? 'He' : 'She');
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/* ------------------------------------------------------------------ coming and going */
/** Create and register an animal. No money changes hands here. */
export function spawnAnimal(s: Sim, species: SpeciesId, sex: 'm' | 'f', x: number, y: number, o: { ageYears?: number; parentOfAge?:number; sire?: number; dam?: number; color?:number; mateColors?:ColorGenes } = {}): Animal {
  const st = s.state, sp = SPECIES[species], w = st.world, sire = o.sire ?? 0, dam = o.dam ?? 0;
  const mum = dam ? s.d.byId.animal(dam) : undefined, dad = sire ? s.d.byId.animal(sire) : undefined;
  const at = landing(s, sp, clamp(x, 0.1, w.w - 0.1), clamp(y, 0.1, w.h - 0.1)), exhibit = s.d.exhibitAt[tileAt(s, at.x, at.y)], tank = !!s.d.byId.exhibit(exhibit)?.tank;
  const age = o.ageYears ?? sp.maturity + (o.parentOfAge===undefined?0:o.parentOfAge+sp.gestation/12) + rand(st) * Math.max(0.5, sp.lifespan * 0.2);
  // Temperament runs in families, but only so far.
  const temper = mum ? 0.65 * ((mum.bold + (dad?.bold ?? mum.bold)) / 2) + 0.35 * 0.5 : 0.5, z = tank ? 0.8 : 0, inbreeding = clamp(kinship(s, sire, dam), 0, 0.5);
  const a = shaped({
    id: s.id(), species, name: nameFor(s, sp, sex), sex, born: st.tick - Math.round(age * TICKS_PER_YEAR), sire, dam, inbreeding,
    bold: clamp(temper + gauss(st) * (mum ? 0.09 : 0.16), 0.02, 0.98), habit: mum ? mum.habit * 0.4 : 0.05, exhibit,
    x: at.x, y: at.y, z, px: at.x, py: at.y, pz: z, heading: (rand(st) - 0.5) * Math.PI * 2, act: 'idle', actUntil: st.tick + randInt(st, 5, 40), tx: at.x, ty: at.y, tz: z,
    hunger: 80 + rand(st) * 15, energy: 70 + rand(st) * 25, composure: 80, social: 60, stimulation: 55 + rand(st) * 15, health: 100 * (1 - inbreeding), happiness: 65, suitability: 50, exposure: 0,
    sick: null, pregnant: 0, sireOfYoung: 0, escaped: false, sedated: 0, welfareLog: [], plan: null,
  });
  // In a paused park or a building plan the first frame can last all
  // afternoon. Start a swimmer at its waterline even before the first tick.
  if (!tank && sp.water==='swim' && wetAt(s,tileAt(s,a.x,a.y))) a.act='swim';
  if(tank)placeOnReef(s,a);
  const absent=o.mateColors?{colors:o.mateColors}:undefined;
  inheritColor(a,st.seed,mum??absent,dad??absent,o.color);
  st.animals.push(a);
  recordBirth(s, a.id, sire, dam);
  const fit = suitability(s, a);
  if (fit.parts.length) a.suitability = fit.score;
  return a;
}
/** The spot asked for, or the nearest one in the same exhibit that is not inside a rock or a wall. */
function landing(s: Sim, sp: SpeciesDef, x: number, y: number): { x: number; y: number } {
  const t = tileAt(s, x, y), id = s.d.exhibitAt[t], r = id ? region(s, id) : null, mask = maskFor(sp, !!s.d.byId.exhibit(id)?.tank);
  if (!r || standable(s, t, mask)) return { x, y };
  const w = s.state.world.w;
  let best = -1, d = Infinity;
  for (const q of r.dry) { const e = Math.hypot((q % w) + 0.5 - x, ((q / w) | 0) + 0.5 - y); if (e < d) { d = e; best = q; } }
  return best < 0 ? { x, y } : { x: (best % w) + 0.5, y: ((best / w) | 0) + 0.5 };
}
export function removeAnimal(s: Sim, id: number): void {
  const i = s.state.animals.findIndex(a => a.id === id);
  if (i < 0) return;
  releaseBrood(s,s.state.animals[i]);
  releaseRaft(s,s.state.animals[i]);
  const [gone]=s.state.animals.splice(i, 1);
  const mate=gone.breedWith?s.d.byId.animal(gone.breedWith):undefined;
  if(mate?.breedWith===id)mate.breedWith=0;
}
function die(s: Sim, a: Animal, cause: string, tone: 'bad' | 'info', text: string): void {
  const at = { x: a.x, y: a.y };
  removeAnimal(s, a.id);
  s.state.counters.deaths++;
  s.say(tone, text, at, a.exhibit ? { type: 'exhibit', id: a.exhibit } : undefined);
  s.emit('death', { animal: a.id, name: a.name, species: a.species, cause, x: at.x, y: at.y });
}

declare module '../core/types.ts' {
  interface GameState { sent?: Partial<Record<SpeciesId, number[]>> }   // ticks of the past year's transfers, by species
}
/** Young of one species that partners take in a year at the full price. There are only so many homes for wolves. */
export const RECENT = 4;
const GLUT = 0.85;                      // and what each one after that is worth, against the one before
const sentLately = (s: Sim, id: SpeciesId) => (s.state.sent?.[id] ?? []).filter(t => s.state.tick - t < TICKS_PER_YEAR);
export function noteTransfer(s: Sim, id: SpeciesId): void { (s.state.sent ??= {})[id] = [...sentLately(s, id), s.state.tick]; }

/** Fee and conservation points for transferAnimal, and how many of its kind have gone the same way in the past year. A breeding
 *  programme wants animals born here. Ones bought from a dealer and passed on fetch a fee and count for nothing. `before`: how many more of its kind go ahead of it in the same group. */
export function transferValue(s: Sim, a: Animal, before = 0): { fee: number; points: number; sent: number } {
  const gift = s.state.letters?.some(l => l.data?.gift && (l.data.animal === a.id || l.data.mate === a.id));   // came by mail for nothing, and nobody pays for it either
  const sp = SPECIES[a.species], sent = sentLately(s, a.species).length + before, book = (studbooks(s) ? 1.5 : 1) * GLUT ** Math.max(0, sent - RECENT + 1), age = yearsOld(s, a);
  // Nobody sends for a calf that still needs its mother. The full price is for a grown animal.
  const sound = (0.2 + 0.8 * Math.min(1, age / sp.maturity)) * clamp(a.health / 100, 0, 1) * (a.sick ? 0.5 : 1) * (1 - 2 * Math.min(0.45, a.inbreeding)) * (age > sp.lifespan * 0.8 ? 0.4 : 1), bred = bornHere(a);
  return { fee: gift ? 0 : Math.round(Math.min(sp.cost * 0.5, (sp.release * 12 + sp.popularity * 1.5) * (bred ? 1 : 0.6)) * sound * book), points: bred ? Math.round(sp.release * sound * book * 10) / 10 : 0, sent };
}

/* ------------------------------------------------------------------ every tick */
/** A habitat trial runs the same navigation and decisions as the park, without
 * advancing the daily health, breeding or mortality simulation. */
export function moveAnimals(s: Sim) {
  const st = s.state, tick = st.tick, homes = new Map<number, Animal[]>();
  // An animal on a vet's trolley is where the vet says it is: the ground it is wheeled over is not its exhibit.
  let carried: Set<number> | undefined;
  for (const p of st.staff) if (p.duty?.carry) (carried ??= new Set()).add(p.duty.carry);
  for (const a of st.animals) {
    if (!carried?.has(a.id)) whereabouts(s, a);
    const l = homes.get(a.exhibit);
    if (l) l.push(a); else homes.set(a.exhibit, [a]);
  }
  const schools=formSchools(s,homes);
  for (const a of st.animals) {
    const mx = a.x - a.px, my = a.y - a.py, was = mx || my ? Math.min(0.4, Math.sqrt(mx * mx + my * my)) : 0, sp = SPECIES[a.species], peers = homes.get(a.exhibit)!, r = a.exhibit ? region(s, a.exhibit) : null, tank = !!r && s.d.byId.exhibit(a.exhibit)!.tank;
    a.px = a.x; a.py = a.y;
    if (!tank) { a.pz = a.z; a.z = 0; }
    if(a.plan==='current'&&(!tank||!a.current)){
      a.act='idle';a.plan=null;a.actUntil=tick;
      a.current = undefined;
    }
    if ((!r || tank || a.sedated > tick) && (a.act === 'fly' || a.act === 'perch')) {
      a.flight = undefined; a.act = 'idle'; a.actUntil = tick; a.plan = null; a.z = a.pz = a.tz = 0;
    }
    if (a.aloft && (!r || tank || a.sedated > tick)) { a.aloft = undefined; a.act = 'idle'; a.actUntil = tick; a.plan = null; a.tz = 0; }      // a climb has no end of its own, and it would stand there for a year
    if (a.sedated > tick) { a.act = 'sleep'; a.plan = null; a.actUntil = a.sedated; if (isTreetop(sp.id) && !tank) a.z = Math.max(0, a.pz - 0.09); else a.pz = a.z; }
    else if (tank) swim(s, a, sp, r, peers, was, schools);
    else if (sp.water === 'aquatic' && !(r&&pinniped(a.species))) { a.act = 'idle'; a.plan = null; }
    else if (r) { behave(s, a, homeSpecies(a.species,false), r, peers, was); if (r.dens.length) sleepFloor(s,a); if (a.plan === 'leave' && a.act === 'idle') breach(s, a, sp); }
    else wander(s, a, sp, peers, was);
    if(tank){
      const gallery=s.d.byId.exhibit(a.exhibit)?.gallery;
      if(gallery){
        if(octopod(a.species))mantleOver(s.state.world.w,gallery,a);
        else clearGallery(s.state.world.w,gallery,a,bodyFor(s,a));
      }
    }
    if (a.invitedTo && (a.plan!=='toy' || !r || tank)) a.invitedTo = undefined;
    if(a.raft&&(!tank||a.plan!=='raft'))releaseRaft(s,a);
    if(a.current&&(!tank||a.plan!=='current'))a.current = undefined;
    if(a.station&&a.plan!=='clean')a.station = undefined;
    if(a.haven&&(!tank||a.plan!=='shelter'))a.haven = undefined;
    if(a.brood&&(!r||tank||a.plan!=='brood'))a.brood = undefined;
    if(a.gather&&(!r||tank||a.plan!=='sticks'))a.gather = undefined;
    if(a.pond&&(!r||tank||a.plan!=='dabble'))a.pond = undefined;
    if(a.fruit&&(!r||tank||a.plan!=='fruit'))a.fruit = undefined;
    if(a.biteHeading!==undefined&&a.plan!=='forage')a.biteHeading = undefined;
    if(a.lure&&!a.invitedTo)a.lure = undefined;
    if(a.nest&&!nestHolds(s,a))a.nest = undefined;
    if(a.ledge&&(!r||tank||a.plan!=='perch'))a.ledge = undefined;
  }
  return homes;
}

export function tickAnimals(s: Sim): void {
  const st = s.state, tick = st.tick, homes = moveAnimals(s);
  // The daily round can add and remove animals, so it runs over a copy.
  for (const a of st.animals.filter(b => (tick + b.id * 7) % TICKS_PER_DAY === 0)) if (s.d.byId.animal(a.id) === a) daily(s, a, homes.get(a.exhibit) ?? []);
}
/** Fences come and go under an animal's feet. Work out where it lives from where it stands. */
function whereabouts(s: Sim, a: Animal): void {
  const here = s.d.exhibitAt[tileAt(s, a.x, a.y)];
  if (here) {
    if (a.exhibit !== here) joins(s, a, here);
    if (a.escaped) { a.escaped = false; a.plan = null; a.actUntil = 0; }
    a.exhibit = here;
  } else if (!a.escaped) setLoose(s, a, 'walked out through a gap in the fence');
}

/* ------------------------------------------------------------------ once a day */
/** Where happiness is heading if present conditions hold. The exhibit
 * trial can show settled behavior without aging the animals for weeks. */
export function happinessTarget(a:Animal,dirt:number,stranded:boolean){
  const want=CARE.home*a.suitability + CARE.body*(a.hunger+a.energy+a.health)/3 +
    CARE.calm*a.composure + CARE.toys*a.stimulation + CARE.clean*(100-dirt)
    - (a.sick?18:0) - (stranded?50:0) - FRIGHT*Math.max(0,HIDE_BELOW-a.composure);
  return clamp(want,0,100);
}

function daily(s: Sim, a: Animal, peers: readonly Animal[]): void {
  const st = s.state, sp = SPECIES[a.species], ex = a.exhibit ? s.d.byId.exhibit(a.exhibit) : undefined, fit = dailySuitability(s, a, ex);
  const part = (k: string) => fit.parts.find(p => p.key === k)?.score ?? 80;
  a.suitability += (fit.score - a.suitability) * 0.5;
  if (a.pregnant && st.tick >= a.pregnant) deliver(s, a); else if (a.pregnant) layEggs(s, a);

  // Needs. Animals on grass, and swimmers after passing fish, feed themselves a little.
  // A meal is worth 50, so an animal eats about once a month.
  const forage = (sp.diet === 'grazer' || sp.diet === 'browser') && part('terrain') > 50 ? 0.75 : 1, lazy = a.species === 'two_toed_sloth' ? 0.55 : 1;      // nothing with fur digests more slowly than a sloth
  a.hunger = clamp(a.hunger - APPETITE * forage * lazy * (a.sedated > st.tick ? 0.2 : ex ? 1 : 0.5), 0, 100);
  if (!ex && (sp.diet === 'grazer' || sp.diet === 'browser')) a.hunger = Math.max(a.hunger, 30);   // the lawns are right there
  a.social = clamp(a.social + (part('social') - a.social) * 0.1, 0, 100);
  // A decent exhibit is interesting by itself. Toys and play go on top.
  a.stimulation = clamp(a.stimulation + (15 + 0.3 * part('space') + 0.2 * part('social') - a.stimulation) * 0.05, 0, 100);

  // Health.
  const stranded = sp.water === 'aquatic' && !ex?.tank && !(ex&&pinniped(sp.id)&&beachAccess(s,ex).salt), foul = !!ex?.tank && ex.waterQuality < 40, old = yearsOld(s, a) / sp.lifespan;
  const cap = 100 * (1 - a.inbreeding) - (old > 0.8 ? (old - 0.8) * 120 : 0);
  a.health += a.hunger < 10 ? -3.5 : a.sick ? -1.1 : a.health < cap ? 0.7 : 0;
  if (stranded) a.health -= 9;
  if (foul) a.health -= 0.8;
  if (a.happiness < 35) a.health -= 0.5;
  a.health = clamp(a.health, 0, Math.max(20, cap));
  sickness(s, a, sp, ex?.dirt ?? 40);

  // Happiness, every part of which the player can trace.
  const want=happinessTarget(a,ex?.dirt??60,stranded);
  a.happiness=clamp(a.happiness+(want-a.happiness)*.13,0,100);

  if (a.health <= 0) { lose(s, a, sp, stranded); return; }
  if (stranded) sayAbout(s, a, 'stranded', 'bad', `${label(a)} is out of the water! Get ${a.sex === 'm' ? 'him' : 'her'} into a tank right away.`);
  else if (a.hunger < 14 && ex && ex.food > 1) { const h = helpFor(s, 'feed', ex.id); sayOnce(s, a, peers, 'hunger', `${label(a)} went too long without a meal. There is food in ${ex.name} now. ${h.state === 'none' || h.state === 'unassigned' ? helpSays(s, 'feed', ex.id, a.sex === 'm' ? 'him' : 'her', h) : `Hire another ${ex.tank ? 'marine biologist' : 'zookeeper'} so it does not happen again.`}`); }
  else if (a.hunger < 14 && !ex) sayOnce(s, a, peers, 'hunger', `${label(a)} is loose and getting hungry. ${a.sex === 'm' ? 'He' : 'She'} needs an exhibit to go to.`);
  else if (a.hunger < 14) sayOnce(s, a, peers, 'hunger', `${label(a)} is very hungry! ${helpSays(s, 'feed', ex!.id, a.sex === 'm' ? 'him' : 'her')}`);
  else if (a.happiness < 32 && ex) {
    const worst = fit.parts.filter(p => p.advice).sort((p, q) => (75 - q.score) * q.weight - (75 - p.score) * p.weight)[0];
    // Only what is known: the worst of the exhibit, else the dirt if there is any, else whichever need is low.
    const low = lowest([a]), why = (a.composure < 40 && calmAdvice(s, a)) || worst?.advice || (ex.dirt > 45 ? 'The exhibit needs cleaning.' : low ? `${he(a)} is ${low}.` : '');
    sayOnce(s, a, peers, 'misery', `${label(a)} is unhappy.${why ? ` ${why}` : ''}`);
  }
  if (ex) { if (sp.prey.length && peers.length > 1) hunt(s, a, sp, peers); tryFence(s, a, sp); }
}
/** For troubles a whole herd shares: one voice per exhibit. */
function sayOnce(s: Sim, a: Animal, peers: readonly Animal[], topic: string, text: string): void {
  const now = s.state.tick;
  if (peers.some(b => b !== a && b.species === a.species && now - (b.said?.[topic] ?? -99999) < 2 * TICKS_PER_MONTH)) return;
  sayAbout(s, a, topic, 'bad', text);
}

function sickness(s: Sim, a: Animal, sp: SpeciesDef, dirt: number): void {
  const st = s.state;
  if (a.sick) {
    // Untreated, it runs its course for weeks and then goes one way or the other. A vet spares everyone the wait.
    if (a.health < TURNING_POINT && chance(st, a.happiness > 60 ? 0.035 : 0.015)) { a.sick = null; sayAbout(s, a, 'better', 'good', `${label(a)} is feeling better again. ${he(a)} got well without a veterinarian this time.`); }
    return;
  }
  const old = yearsOld(s, a) / sp.lifespan > 0.75 ? 1.8 : 1, care = st.research.done.includes('preventive_medicine') ? 0.5 : 1;
  const monthly = 0.009 * (1 + dirt / 35) * (1 + Math.max(0, 60 - a.happiness) / 25) * (1 + 4 * a.inbreeding) * old * care;
  if (!chance(st, monthly / 30)) return;
  a.sick = ailment(s, sp);
  sayAbout(s, a, 'sick', 'bad', `${label(a)} has ${a.sick}. ${helpSays(s, 'heal', a.id, undefined, helpFor(s, 'heal', a.id, st.tick))}`.trim());
}
function lose(s: Sim, a: Animal, sp: SpeciesDef, stranded: boolean): void {
  if (stranded) die(s, a, 'stranded', 'bad', `${label(a)} could not live out of the water and has died.`);
  else if (a.hunger < 10) die(s, a, 'hunger', 'bad', `${label(a)} has died because nobody fed ${a.sex === 'm' ? 'him' : 'her'}. ${a.exhibit ? `Make sure a ${s.d.byId.exhibit(a.exhibit)?.tank ? 'marine biologist looks after every tank' : 'zookeeper looks after every exhibit'}.` : `${he(a)} never made it back to an exhibit.`}`);
  else if (a.sick) { const h = helpFor(s, 'heal', a.id).state; die(s, a, a.sick, 'bad', `${label(a)} has died of ${a.sick}. ${h === 'none' ? 'A veterinarian could have helped.' : h === 'unassigned' ? `No veterinarian looked after ${s.d.byId.exhibit(a.exhibit)?.name ?? 'the exhibit'}.` : 'The veterinarian did not get there in time.'}`); }
  else die(s, a, 'poor health', 'bad', `${label(a)} has died. ${he(a)} had been unhappy for a long time, and unhappy ${spoken(sp.id)[1]} get weak.`);
}
/** Hunters housed with prey do what hunters do. It happens overnight and out of sight. */
function hunt(s: Sim, a: Animal, sp: SpeciesDef, peers: readonly Animal[]): void {
  const st = s.state, prey = peers.filter(b => sp.prey.includes(b.species) && s.d.byId.animal(b.id) === b);
  if (!prey.length || !grown(s, a) || a.sick || !chance(st, a.hunger < 60 ? 0.09 : 0.04)) return;
  const b = prey.reduce((p, q) => (q.health * (grown(s, q) ? 1 : 0.4) < p.health * (grown(s, p) ? 1 : 0.4) ? q : p));
  a.hunger = 100;
  die(s, b, 'predation', 'bad', `${label(b)} is gone, and ${label(a)} looks very full. Give the ${spoken(sp.id)[1]} an exhibit of their own.`);
}

/* ------------------------------------------------------------------ once a month */
export function animalMonth(s: Sim): void {
  const st = s.state;
  for (const a of st.animals) {
    a.welfareLog.push(Math.round(a.happiness * 10) / 10);
    if (a.welfareLog.length > 24) a.welfareLog.shift();
  }
  for (const a of [...st.animals]) {
    const sp = SPECIES[a.species], old = yearsOld(s, a) / sp.lifespan;
    if (old > 0.88 && chance(st, old > 1.25 ? 1 : 0.015 + 0.4 * ((old - 0.88) / 0.37) ** 2)) {
      const years = Math.round(yearsOld(s, a));
      die(s, a, 'old age', 'info', `${label(a)} died of old age at ${years}. ${pick(st, [`That is a long life for ${withA(spoken(sp.id)[0])}.`, 'The zookeepers will miss ' + (a.sex === 'm' ? 'him.' : 'her.'), 'Guests have been leaving flowers and drawings.', he(a) + ' had a good home here.'])}`);
    }
  }
  herdMonth(s);
  for (const f of [...st.animals]) if (f.sex === 'f') court(s, f);
  prunePedigree(s);
}
/** So many of a kind in one exhibit that none of them breed. A pair is never too many, even of animals that live alone. */
export const tooMany = (sp: SpeciesDef): number => Math.max(3, sp.groupMax * 1.5);
/** Does this pair start a family this month? */
function court(s: Sim, f: Animal): void {
  const st = s.state, sp = SPECIES[f.species];
  if (waitingFor(s,f) || herdFull(s, f.exhibit, f.species)) return;
  const here = s.d.animalsIn(f.exhibit).filter(a => a.species === f.species);
  const father = fatherBroods(f.species);
  const males = here.filter(a => a.sex === 'm' && canPair(f,a) && !waitingFor(s,a));
  if (!males.length || raisingYoung(s,f,here)) return;
  const m = pick(st, males), close = kinship(s, f.id, m.id), room = suitability(s, f).parts.find(p => p.key === 'space')?.score ?? 0;
  const crowding = (room < 60 ? 0.3 : room < 85 ? 0.7 : 1) * (here.length >= tooMany(sp) ? 0 : here.length > sp.groupMax ? 0.3 : 1);
  if (!chance(st, sp.breed * crowding * (1 - 2 * Math.min(0.5, close)) * (1 - Math.min(0.5, f.inbreeding)) * (studbooks(s) ? 1.3 : 1))) return;
  const carrier = father ? m : f;
  carrier.pregnant = st.tick + Math.round(sp.gestation * TICKS_PER_MONTH);
  carrier.sireOfYoung = m.id;
  if(colorsFor(sp.id).length)carrier.mateColors=[...((father?f:m).colors??[0,0])];
  if (father) {
    carrier.damOfYoung = f.id;
    if(f.species==='kiwi'){
      sayAbout(s,m,'expecting','info',`${m.name} is incubating ${f.name}’s clutch in a burrow. Watch for a downy kiwi chick!`);
      return;
    }
    sayAbout(s, m, 'expecting', 'info', `${m.name} is carrying eggs from ${f.name} ${f.species === 'seahorse' ? 'in his pouch' : 'under his tail'}. Watch for tiny ${f.species === 'seahorse' ? 'seahorses' : 'seadragons'}!`);
    return;
  }
  sayAbout(s, f, 'expecting', 'info', `${label(f)} ${hatches(f.species) ? 'has eggs on the way' : 'is going to have a baby'}. ${m.name} is the father.`);
}
function deliver(s: Sim, carrier: Animal): void {
  const st = s.state, sp = SPECIES[carrier.species], sire = carrier.sireOfYoung, dam = carrier.damOfYoung ?? carrier.id;
  const close = kinship(s, dam, sire), young: Animal[] = [];
  const parent = carrier.damOfYoung ? 'father' : 'mother';
  const mateColors=carrier.mateColors, nest = hatchery(s, carrier), at = nest ?? { x: carrier.x, y: carrier.y };
  carrier.nest = undefined; carrier.pregnant = 0; carrier.sireOfYoung = 0; carrier.damOfYoung = undefined; carrier.mateColors = undefined;
  // Nine-banded armadillos usually produce a litter of identical quadruplets.
  const sharedSex = carrier.species === 'armadillo' ? (chance(st, 0.5) ? 'm' : 'f') : undefined;
  const n = Math.max(1, Math.round(randInt(st, sp.litter[0], sp.litter[1]) * (1 - close)));
  for (let i = 0; i < n; i++) {
    const near = (v: number) => Math.floor(v) + clamp(v - Math.floor(v) + (rand(st) - 0.5) * 0.5, 0.15, 0.85);
    const a = spawnAnimal(s, carrier.species, sharedSex ?? (chance(st, 0.5) ? 'm' : 'f'), near(at.x), near(at.y), { ageYears: 0, sire, dam, mateColors });
    a.exhibit = carrier.exhibit; a.escaped = carrier.escaped; a.z = a.pz = a.tz = nest ? 0 : carrier.z; a.composure = carrier.composure; a.happiness = Math.max(60, carrier.happiness);
    st.counters.births++;
    // A transfer to another zoo must not undo progress on a breeding challenge.
    if(st.design){
      const born=st.counters.birthsBySpecies??={};
      born[sp.id]=(born[sp.id]??0)+1;
    }
    if (endangered(sp)) st.rareBirths = (st.rareBirths ?? 0) + 1;
    young.push(a);
    s.emit('birth', { animal: a.id });
  }
  const [one, all] = spoken(carrier.species), first = young[0], eggs = hatches(carrier.species), count = String(WORDS[n] ?? n), names = young.slice(0, 3).map(a => a.name);
  if (n > 3) names.push(n === 4 ? 'another' : 'the rest');
  const text = n === 1
    ? `A baby ${one} ${eggs ? 'has hatched' : 'was born'}! ${carrier.name} is the proud ${parent}. Say hello to ${first.name}!`
    : `${count[0].toUpperCase()}${count.slice(1)} baby ${all} ${eggs ? 'have hatched' : 'were born'}! ${carrier.name} is the proud ${parent}. Say hello to ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}!`;
  s.say('good', text, at, { type: 'animal', id: first.id });
  if (close >= 0.12) sayAbout(s, carrier, 'inbreeding', 'info', `${carrier.name}'s babies have parents who are close relatives, so they may not be as healthy. Adopt a new ${spoken(sp.id)[0]} for the next family.`);
}
