import type { Building, GameState, Prop, ScenarioDef, Sim, SpeciesId } from '../core/types.ts';
import { START_YEAR, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { RESEARCH, SPECIES } from '../content/index.ts';
import { clamp, idx } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { walkBlock } from './aviary.ts';
import { vacateGlass } from './gallery-safety.ts';
import { tickAnimals } from './animals.ts';
import { tickAwards } from './awards.ts';
import { apply, preview } from './commands.ts';
import { noticeLitter } from './derive.ts';
import { openingRating, tickEconomy } from './economy.ts';
import { collapse, judge, reconcile, settleGates, tickExhibits } from './exhibits.ts';
import { tickExposure } from './exposure.ts';
import { tickFeedings,resumeDecks } from './feedings.ts';
import { tickGrowth } from './park-office.ts';
import { tickGuests } from './guests.ts';
import { openingPost, sortOldMail, tickLetters } from './letters.ts';
import { redo } from './redo.ts';
import { suits } from './ruins.ts';
import { readState, writeState } from './save.ts';
import { setupKit } from './setup.ts';
import { settle, undo } from './sim-edit.ts';
import { cleanName, MESSAGE_CAP, SimCore, freshBooks, type Engine } from './sim-core.ts';
import { tickShows } from './shows.ts';
import { tickStaff } from './staff.ts';
import { tickEmergency } from './emergency.ts';
import { liking } from './suitability.ts';
import { customLand } from './designer.ts';
import { MAX_SIDE, MIN_SIDE, makeLand, plantSite } from './world.ts';

export interface SimOptions { planning?: boolean; scenario: ScenarioDef; zooName: string; money?: number; size?: [number, number]; seed?: number; climate?: GameState['climate']; freeBuild?: boolean; allResearch?: boolean }

const LAST_YEAR = 1900;                    // a year past this one is a real one, and no game starts in one
const engine: Engine = { apply, preview, undo, redo, step, liking };

function step(c: SimCore): void {
  const s = c.state;
  if(s.planning) return;
  s.tick++; c.rev++;
  while (c.undos.length && s.tick - c.undos[0].tick >= TICKS_PER_MONTH) c.undos.shift();   // the full price back for a month, half of it after that
  noticeLitter(s, c.d);
  tickEconomy(c);
  const broken = tickExhibits(c);
  if (broken.length) settle(c, collapse(c, broken), null);
  tickShows(c);
  tickFeedings(c);
  tickAnimals(c);
  tickExposure(c);
  tickGuests(c);
  tickStaff(c);
  tickEmergency(c);
  if (s.growth) tickGrowth(c);
  tickLetters(c);
  tickAwards(c);
  if (s.messages.length > MESSAGE_CAP) s.messages.splice(0, s.messages.length - MESSAGE_CAP);
}

/** Build a fresh game, run scenario.setup, return a ready Sim. */
export function createSim(o: SimOptions): Sim {
  const sc = o.scenario, seed = (o.seed ?? sc.seed) >>> 0, climate = o.climate ?? sc.climate;
  const [w, h] = (o.size ?? sc.size).map(v => clamp(Math.round(v), MIN_SIDE, MAX_SIDE)), land = sc.design ? customLand(sc.design) : makeLand(w, h, seed, climate), loan = sc.loan;
  const money = o.money ?? sc.money, thousand = (v: number) => Math.round(v / 1000) * 1000;
  const state: GameState = {
    version: 1, scenario: sc.id, zooName: cleanName(o.zooName) || 'The zoo', rng: (seed * 2654435761 + 1962) >>> 0, seed, nextId: 1, tick: 0, startMonth: sc.startMonth, startYear: sc.startYear > LAST_YEAR ? START_YEAR : sc.startYear, climate,
    world: land.world, props: [], buildings: [], exhibits: [], animals: [], guests: [], staff: [], entrance: land.entrance,
    money, loan, loanLimit: Math.max(10000, thousand(loan * 1.25), thousand(money * 0.3)), admission: 1.25, marketing: 0, ledger: {}, history: [],
    research: { done: o.allResearch ? RESEARCH.map(r => r.id) : [...sc.research], active: null, progress: 0, budget: 0, queue: [] },
    fossils: {}, expeditions: [], rating: 0, ratingParts: { welfare: 0, variety: 0, guests: 50, grounds: 0, mission: 0 }, conservation: 0,
    counters: { explorerBadges: 0, guestsTotal: 0, guestsThisMonth: 0, guestsLastMonth: 0, births: 0, deaths: 0, escapes: 0, transfers: 0, donations: 0 },
    goalsDone: sc.goals.map(() => false), outcome: 'playing', messages: [], letters: [], post: openingPost(), sandbox: !sc.goals.length, freeBuild: !!o.freeBuild, books: freshBooks(), awards: [],
  };
  if (sc.design) {
    state.design=sc.design;
    if(o.planning){state.planning=true;state.freeBuild=true;}
  }
  if (sc.goals.length) state.terms = { months: sc.deadlineMonths, targets: sc.goals.map(g => g.target) };
  if (o.allResearch) for (const s of Object.values(SPECIES)) if (s.group === 'prehistoric') state.fossils[s.id as SpeciesId] = 100;
  const gate: Building = { id: state.nextId++, def: 'entrance', ...land.gate, rot: 0, price: 0, open: true, condition: 100, queue: 0, used: 0, income: 0, incomeLast: 0, litterLoad: 0 };
  state.buildings.push(gate);
  state.world.path[idx(state.world, state.entrance.x, state.entrance.y)] ||= 2;      // asphalt
  for (const p of land.plants) {
    const {x,y}=plantSite(p,w), salt=seed+(p.quarter??0)*59;
    const prop: Prop = { id: state.nextId++, def: p.def, x, y, rot: Math.floor(hash2(p.tile, 1, salt) * 628) / 100, scale: Math.round(85 + hash2(p.tile, 2, salt) * 30) / 100 };
    state.props.push(prop);
  }
  const c = new SimCore(state, sc, engine);
  if (sc.setup) { c.free = true; sc.setup(setupKit(c)); c.free = false; c.undos.length = 0; c.rev = 0; }
  state.wild = state.nextId;
  for (const e of state.exhibits) judge(c, e);     // once more, now that everybody is in the mood the scenario put them in
  openingRating(c);
  return c;
}

/** Rebuild a Sim from saveSim output. Throws a readable Error on bad data. */
export function loadSim(text: string): Sim {
  const { state, scenario, dated } = readState(text), c = new SimCore(state, scenario, engine);
  // Fences and exhibits agree in a sound save and this changes nothing. In one that lost some content it closes what is now open.
  const lost = reconcile(c, null).size;
  for(const room of state.exhibits)if(room.aviary&&walkBlock(c,room,room.aviary))room.aviary=undefined;
  settleGates(c, false);
  for (const a of state.animals) {
    if (a.exhibit && !c.d.byId.exhibit(a.exhibit)) { a.exhibit = 0; a.escaped = true; }
    if (a.breedWith) {
      const p=c.d.byId.animal(a.breedWith);
      if (!p||p.breedWith!==a.id||p.species!==a.species||p.sex===a.sex) a.breedWith=0;
    }
  }
  // Older saves can hold a zookeeper whose only exhibit became a tank, or a marine biologist whose tank was drained.
  for (const p of state.staff) if (!p.assigned.every(id => suits(c, p, id))) p.assigned = p.assigned.filter(id => suits(c, p, id));
  resumeDecks(c);
  if(state.guests.some(g=>g.visit?.aviary))vacateGlass(c);
  if (dated) { sortOldMail(c); state.messages.length = 0; c.say('info', 'Welcome back! Your animals, your workers and your money are all here.'); }
  // Every value has been looked at by now. Whether they make a zoo that works is found out on a copy, not on the player's screen.
  try { const trial = new SimCore(structuredClone(state), scenario, engine); delete trial.state.planning; for (let i = 0; i < TICKS_PER_DAY; i++) trial.step(); } catch { throw new Error('This save is damaged: the zoo in it will not run.'); }
  if (!lost) return c;
  return new SimCore(state, scenario, engine);
}
/** Compact JSON string. Typed arrays as base64 (run-length packed). */
export function saveSim(sim: Sim): string { return writeState(sim.state); }

/** Try construction and inspect the resulting paths without touching the
 * live world's undo history, clock, purchases or event listeners. */
export function buildingTrial(sim: Sim): Sim {
  const state = structuredClone(sim.state);
  state.money = Math.max(state.money, 1_000_000_000);
  return new SimCore(state, sim.scenario, engine);
}
