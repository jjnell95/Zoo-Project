import { flightWord } from '../core/pterosaur.ts';
import { riverText } from '../core/hippos.ts';
import { clamAction, clamFood } from '../core/clams.ts';
import { nestingOf } from '../core/nests.ts';
import { huntingText, preyFor } from '../core/bottom-hunt.ts';
import { swimCaption } from '../core/currents.ts';
import { shellActivity } from '../core/otter.ts';
import { workingOnLodge } from './lodge.ts';
import { familyCaption } from './brood.ts';
import { dabbling } from './dabbling.ts';
import { isSwan } from '../core/waterfowl.ts';
import { picking } from './orchard.ts';
import { dietFor } from '../core/reef-life.ts';
// What three animals are known for, beyond what everybody does: a macaque soaks in a hot spring, a Pallas's cat keeps watch from behind a stone,
// and a porcupine turns its back on whoever comes too close and rattles. The gerenuk's trick, eating on its hind legs, is in animal-browse.ts and Rig.aim.
import type { Animal, Building, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { fishingAt, plunger } from '../core/fishing.ts';
import { BEARS,FIELD_ACTIONS } from '../core/wildlife.ts';
import { bathAt } from '../core/elephants.ts';
import { ledgeWord } from '../core/ledge.ts';
import { diveAt } from '../core/dive.ts';
import { chaseStage } from '../core/lure.ts';
import { activeToy, atToy } from '../core/enrichment.ts';
import { ford, pool, WADERS } from './animal-ground.ts';
import { PROPS, BUILDINGS, SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { chance, hash2, pick, rand, randInt } from '../core/rng.ts';
import { springSeats } from '../core/springs.ts';
import { bodyFor, setOut, settle } from './animal-mind.ts';
import { maskFor, standable, tileAt, type Region } from './animal-nav.ts';
import { season } from './economy.ts';

type Option = [weight: number, go: () => boolean];

/* ------------------------------------------------------------------ the hot spring */
/** The spring it is sitting in, if any. */
export function springUnder(s: Sim, a: Animal): Building | undefined { const id = s.d.buildingAt[tileAt(s, a.x, a.y)], b = id ? s.d.byId.building(id) : undefined; return b?.def === 'hot_spring' ? b : undefined; }
/** An empty place along the edge, with a little of its own in where exactly. Null when the pool is full. */
export function seatIn(s: Sim, a: Animal, b: Building): { x: number; y: number } | null {
  const x = b.x + 1, y = b.y + 1, others = s.d.animalsIn(a.exhibit).filter(q => q !== a && q.plan === 'toy');
  const free = springSeats(b.rot).filter(([u, v]) => !others.some(q => Math.hypot(q.tx - x - u, q.ty - y - v) < 0.2 || Math.hypot(q.x - x - u, q.y - y - v) < 0.3));
  if (!free.length) return null; const [u, v] = pick(s.state, free); return { x: x + u, y: y + v };
}
/** Settle down to a soak: long in the cold, a dip in July. Two in three look in across the water, the rest lean on the edge and look out at the guests. */
export function soak(s: Sim, a: Animal, b: Building): void {
  const cold = season(s) === 'winter', x = b.x + 1, y = b.y + 1, out = hash2(a.id, 23) < 0.34 ? 2 : 0;
  settle(s, a, 'enrich', cold ? 260 : 110, cold ? 520 : 220, x + (a.x - x) * out, y + (a.y - y) * out);
}

/** What to call it when an animal is at one of these, or undefined for anything else. */
export function habitWord(s: Sim, a: Animal): string | undefined {
  if(a.plan==='nest')return a.act==='walk'||a.act==='run'?'Going back to the eggs':nestingOf(a.species)?.sits?'Sitting on the eggs':'Watching over the eggs';
  if(a.species==='nessie'&&a.act==='sit')return 'Surfacing to look around';
  if(a.plan==='raft'&&a.raft){
    const q=s.d.byId.animal(a.raft.peer);
    if(a.act!=='social')return 'Swimming over to '+(q?.name??'another otter');
    if(a.raft.role==='mother')return 'Cradling '+(q?.name??'her pup')+' at the surface';
    if(a.raft.role==='pup')return 'Riding on '+(q?.name??'mother')+'’s belly';
    return 'Holding paws with '+(q?.name??'another otter');
  }
  if(a.plan==='clean'&&a.station){
    const other=s.d.byId.animal(a.station.peer);
    if(other)return a.species==='cleaner_wrasse'?(a.act==='groom'?'Cleaning ':'Approaching ')+other.name:
      (a.act==='groom'?'Being cleaned by ':'Waiting for ')+other.name;
  }
  if(clamFood(a))return clamAction(a,s.state.tick);
  if(a.plan==='forage'&&preyFor(a.species))return huntingText(a,s.state.tick);
  if(a.species==='sea_otter'&&a.plan==='forage')return shellActivity(a,s.state.tick);
  if(a.plan==='forage')return a.act==='enrich'?dietFor(a)?.activity:a.species==='archerfish'?'Rising under an insect':'Approaching a feeding patch';
  if(a.plan==='current'&&a.current)return a.act==='enrich'?swimCaption[a.current.method]:'Swimming towards the current';
  if(a.plan==='shoal')return 'Swimming in formation';
  if(a.plan==='breach')return a.species==='spinner_dolphin'?'Spinning leap':'Breach at the surface';
  if(a.species==='epaulette'&&a.act==='walk')return 'Walking on paired fins';
  if(a.species==='octopus'||a.species==='blue_ring'){
    if(a.act==='walk')return 'Crawling on eight arms';
    if(a.act==='swim')return 'Jetting through the water';
  }
  if(a.plan==='trail')return 'Following the animal trail';
  if(a.plan==='brood')return familyCaption(s,a);
  if(a.plan==='sticks')return workingOnLodge(s,a);
  if(a.plan==='riverbed'||a.plan==='submerge')return riverText(a,s.state.tick);
  if(a.plan==='dabble')return dabbling(s,a);
  if(a.plan==='fruit')return picking(s,a);
  if(a.plan==='dust')return a.act==='roll'?'Taking a dust bath':'Heading to a dust bath';
  if(a.plan==='wallow')return a.act==='roll'?'Cooling off in the mud':'Heading to the wallow';
  if(a.plan==='graze'&&a.act==='eat'){
    const t=TERRAIN_IDS[s.state.world.terrain[tileAt(s,a.x,a.y)]];
    if(t==='pasture'||t==='tall_grass')return t==='pasture'?'Cropping the grazing lawn':'Grazing in the tall grass';
  }
  if((a.act==='swim'&&!a.plan) || a.plan==='dip'){
    const t=TERRAIN_IDS[s.state.world.terrain[tileAt(s,a.x,a.y)]];
    if(ford(t))return 'Crossing the shallows';
    if(pool(t))return 'Swimming in the deep pool';
    if(a.act==='swim'&&WADERS.has(a.species))return 'Wading';
  }
  if(a.plan==='observe')return FIELD_ACTIONS[a.species]?.[1];
  if(a.act==='swim'&&a.species==='mata_mata')return 'Hunting below the surface';
  if(a.act==='swim'&&(a.species==='saltwater_crocodile'||a.species==='spectacled_caiman'))return 'Patrolling the shallows';
  if(a.act==='fly'&&a.flight){
    const t=(s.state.tick-a.flight.start)/(a.actUntil-a.flight.start);
    if(a.species==='quetzalcoatlus')return a.flight.z>0?'Gliding to a clear landing':flightWord(t);
    if(a.flight.hover&&t>.29&&t<.71)return 'Hovering over the grass';
    if(a.flight.circle&&t>.21&&t<.79)return 'Soaring in a thermal';
  }
  if(a.plan==='fish'&&a.act==='swim')return plunger(a.species)?'Plunge fishing':'Fishing together';
  if(a.plan==='branch')return a.act!=='sit'?'Approaching a branch':a.species==='emerald_boa'?'Coiled on a branch':'Basking on a branch';
  if(a.ledge&&a.plan==='perch')return ledgeWord(a,s.state.tick);
  if(a.plan==='haul')return a.act==='sit'?'Resting on shore':a.act==='sleep'?'Asleep on shore':'Hauling out onto the beach';
  if(a.plan==='launch')return 'Heading to the pool';
  if(a.plan==='dive'){
    const d=diveAt(a,s.state.tick);
    if(d&&d.air>0)return 'Leaping clear of the water';
    if(d&&d.under>.32)return d.pitch>.08?'Rising to the surface':'Diving underwater';
    return 'Swimming across the pool';
  }
  if(a.lure&&a.plan==='toy'){
    const stage=chaseStage(a.lure,s.state.tick);
    if(stage==='walk')return 'Heading to the start';
    if(stage==='watch')return 'Watching the lure';
    if(stage==='run')return 'Sprinting after the lure';
    return s.state.tick-a.lure.caught<13?'Pouncing on the lure':'Playing with the tassel';
  }
  if(a.displayWith&&a.plan==='court'){
    const b=s.d.byId.animal(a.displayWith);
    if(b?.displayWith===a.id){
      if(a.act==='idle')return 'Waiting for '+b.name;
      if(a.act!=='court')return 'Meeting '+b.name;
      return (isSwan(a.species)?'Bowing with ':'Dancing with ')+b.name;
    }
  }
  if(a.groomWith){
    const b=s.d.byId.animal(a.groomWith);
    if(b?.groomWith===a.id){
      if(a.act==='groom')return 'Grooming '+b.name;
      if(a.act==='sit')return 'Being groomed by '+b.name;
      return (a.act==='idle'?'Waiting for ':'Joining ')+b.name;
    }
  }
  if(a.act==='rear'&&a.plan!=='toy'&&BEARS.has(a.species))return 'Sniffing the air';
  if(a.plan==='chorus'){
    if(a.act==='idle')return 'Listening to the pack';
    if(a.act==='roar'&&s.d.animalsIn(a.exhibit).some(q=>q!==a&&q.species===a.species&&q.plan==='chorus')){
      return s.d.animalsIn(a.exhibit).some(q=>q!==a&&q.species===a.species&&q.act==='roar')?'Howling together':'Calling the pack';
    }
  }
  if(a.plan==='bank'){
    const hunt=fishingAt(a,s.state.tick);
    if(!hunt)return 'Heading to the shallows';
    if(hunt.t>93)return 'Swallowing a fish';
    if(hunt.held>.12)return 'Caught a fish';
    if(hunt.reach>.1&&(a.species==='raccoon'||a.species==='crab_raccoon'))return 'Feeling for food in the shallows';
    if(hunt.reach>.1)return 'Scooping with a paw';
    if(a.species==='painted_stork'&&hunt.down>.63)return 'Sweeping the shallows';
    return 'Watching for fish';
  }
  if(a.plan==='dig'){
    if(a.act!=='enrich')return 'Looking for soft soil';
    if(a.species==='kiwi')return 'Probing for worms';
    if(a.species==='mole_rat')return 'Digging for tubers';
    if(a.species==='echidna'||a.species==='ground_pangolin'||a.species==='pangolin')return 'Digging for ants';
    return 'Digging in the soil';
  }
  if(a.act==='roar'&&(a.species==='crested_porcupine'||a.species==='cape_porcupine'))return 'Rattling quills';
  if(a.act==='roar'&&a.species==='brush_tailed_porcupine')return 'Rattling the tail';
  if(a.act==='court'&&a.sex==='m'&&(a.species==='wild_turkey'||a.species==='peafowl'))return 'Fanning his tail';
  if(a.act==='roar'&&a.species==='elk')return a.sex==='m'?'Bugling':'Calling to the herd';
  if(a.act==='roar'&&a.species==='hamadryas_baboon')return a.sex==='m'?'Barking':'Grunting';
  if(a.act==='roar'&&a.species==='elephant_seal')return a.sex==='m'?'Rearing up to bellow':'Calling to the colony';
  if(a.act==='roar'&&a.species==='wild_turkey')return a.sex==='m'?'Gobbling':'Clucking';
  if(a.familyWith&&a.plan==='family'){
    const q=s.d.byId.animal(a.familyWith);
    if(q?.familyWith===a.id){
      if(a.act!=='social')return 'Going to '+q.name;
      if(q.act!=='social')return 'Waiting for '+q.name;
      if(a.dam===q.id)return 'Nuzzling '+q.name;
      return (SPECIES[a.species].cat?'Grooming ':'Nuzzling ')+q.name;
    }
  }
  if(a.invitedTo && a.plan==='toy' && (a.act==='walk'||a.act==='swim')){
    const b=s.d.byId.building(a.invitedTo);
    if(b)return 'Going to the '+BUILDINGS[b.def].name.toLowerCase();
  }
  if(a.plan==='drink'&&a.act!=='drink')return 'Going to the water';
  if(a.act==='drink'&&bathAt(a,s.state.tick)?.lift)return 'Cooling off with a shower';
  if(a.act==='drink'&&s.d.animalsIn(a.exhibit).some(q=>q!==a&&q.species===a.species&&q.act==='drink'&&Math.hypot(a.x-q.x,a.y-q.y)<5))
    return 'Drinking together';
  if (a.act === 'sit' && a.plan === 'peer') return 'Keeping watch from behind a rock';
  if (a.act === 'enrich') {
    if (springUnder(s, a)) return 'Soaking in the hot spring';
    return atToy(activeToy(s,a), a.species);
  }
}

/** Jostled on the way in, it slides over to the nearest place along the edge. */
export function settleIn(a: Animal, b: Building): void {
  const seats = springSeats(b.rot); let best = seats[0], d = Infinity; for (const q of seats) { const e = Math.hypot(b.x + 1 + q[0] - a.x, b.y + 1 + q[1] - a.y); if (e < d) { d = e; best = q; } }
  if (d < 0.02) return; const k = Math.min(1, 0.035 / d); a.x += (b.x + 1 + best[0] - a.x) * k; a.y += (b.y + 1 + best[1] - a.y) * k;
}

/* ------------------------------------------------------------------ what else it might do now */
const NONE: Option[] = [];
/** Added to the choices in decide(). Nothing for most species, and no numbers are drawn for them, so that every other animal goes on as it always did. */
export function habits(s: Sim, a: Animal, sp: SpeciesDef, r: Region, toys: Building[]): Option[] {
  if (sp.id === 'pallas_cat') return [[a.sick ? 0 : 3.4, () => peer(s, a, sp, r)]];
  if (a.sick || !toys.some(b => b.def === 'hot_spring')) return NONE;
  const now = season(s), keen = s.state.climate === 'tropical' ? 0.6 : now === 'winter' ? 13 : now === 'summer' ? 0.6 : 2.6;
  return [[keen, () => {
    for (const spring of toys) if (spring.def === 'hot_spring') {
      const p = seatIn(s, a, spring);
      if (p && setOut(s, a, sp, 'toy', p.x, p.y)) return true;
    }
    return false;
  }]];
}

/** Where people are, or somewhere near, so that there is always something to keep an eye on. */
function company(s: Sim, a: Animal): { x: number; y: number } {
  let x = 0, y = 0, n = 0; for (const g of s.state.guests) if (Math.abs(g.x - a.x) < 9 && Math.abs(g.y - a.y) < 9) { x += g.x; y += g.y; n++; }
  if (n) return { x: x / n, y: y / n }; const t = rand(s.state) * Math.PI * 2; return { x: a.x + Math.cos(t) * 6, y: a.y + Math.sin(t) * 6 };
}
/** Slip round to the far side of a stone and look over it. */
function peer(s: Sim, a: Animal, sp: SpeciesDef, r: Region): boolean {
  const w = s.state.world, rocks: { x: number; y: number; r: number }[] = [], ex = s.d.byId.exhibit(a.exhibit); if (!ex) return false;
  for (const t of ex.tiles) for (const p of s.d.propsAt.get(t) ?? []) { const d = PROPS[p.def]; if (d.kind === 'rock' && d.height * p.scale > 0.16) rocks.push({ x: p.x, y: p.y, r: (d.size === 2 ? 0.46 : 0.28) * p.scale }); }
  for (const b of r.dens) if (b.def === 'rock_den') rocks.push({ x: b.x + 1, y: b.y + 1, r: 1.02 });
  if (!rocks.length) return false;
  const eyes = company(s, a), stone = pick(s.state, rocks), away = Math.atan2(stone.y - eyes.y, stone.x - eyes.x), long = bodyFor(s, a).fore, mask = maskFor(sp, false);
  for (const turn of [0, 0.5, -0.5, 1, -1]) {
    const x = stone.x + Math.cos(away + turn) * (stone.r + long * 0.95), y = stone.y + Math.sin(away + turn) * (stone.r + long * 0.95), t = tileAt(s, x, y);
    if (x > 0 && y > 0 && x < w.w && y < w.h && s.d.exhibitAt[t] === a.exhibit && standable(s, t, mask)) return setOut(s, a, sp, 'peer', x, y);
  }
  return false;
}
/** It has got there: down on its belly, facing the way the people are. */
export function keepWatch(s: Sim, a: Animal): void { const e = company(s, a); settle(s, a, 'sit', 150, 330, e.x, e.y); }

/* ------------------------------------------------------------------ quills */
const SPELL = 260, TOO_CLOSE = 1.7;           // ticks between two warnings, and tiles
const BUSY = new Set<Animal['act']>(['roar', 'sleep', 'hide', 'run', 'pace']);
/** Somebody is too close for a porcupine: guests pressing up, or a neighbor of another kind. It stops, turns its back and rattles. True when it does. */
export function warned(s: Sim, a: Animal, id: SpeciesId, peers: readonly Animal[]): boolean {
  if ((id !== 'crested_porcupine' && id !== 'brush_tailed_porcupine' && id !== 'cape_porcupine') || (s.state.tick + a.id * 37) % SPELL >= 48 || (s.state.tick + a.id) % 8 !== 2 || BUSY.has(a.act) || a.plan === 'feed' || a.plan === 'leave' || a.sick) return false;
  let from: { x: number; y: number } | undefined, d = TOO_CLOSE;
  for (const b of peers) if (b.species !== id) { const e = Math.hypot(b.x - a.x, b.y - a.y); if (e < d) { d = e; from = b; } }
  if (!from && a.exposure > 12 && chance(s.state, 0.4 + a.exposure / 100)) { let near = Infinity; for (const g of s.state.guests) { const e = Math.hypot(g.x - a.x, g.y - a.y); if (e < near && e < 6) { near = e; from = g; } } }
  if (!from) return false;
  a.plan = null; settle(s, a, 'roar', 55, 55 + randInt(s.state, 10, 45), 2 * a.x - from.x, 2 * a.y - from.y); return true;
}
