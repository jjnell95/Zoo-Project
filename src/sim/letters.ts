import { LAND_BIRDS } from '../core/wildlife.ts';
// Offers and requests: who writes, when, what they want, and what comes of it. The words are in src/content/letters.ts.
// A message carries all it needs in its own `data`, so a saved one can be judged by whatever version of the game opens it. (The code says letter, as saves do.)
import type { Animal, BarrierDef, Exhibit, LedgerKey, Letter, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, BUILDING_IDS, PROPS, RESEARCH, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { LETTERS, LETTER_KINDS, type LetterKind, type Prize } from '../content/letters.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { pick, rand, randInt } from '../core/rng.ts';
import { bornHere } from './adoption.ts';
import { holds } from './animal-escape.ts';
import { grown } from './animal-memory.ts';
import { spoken as called, withA } from './animal-names.ts';
import { maskFor, standable } from './animal-nav.ts';
import { removeAnimal, spawnAnimal } from './animals.ts';
import { centre } from './derive.ts';
import { dayWord, fairPrice, season } from './economy.ts';
import { autoName } from './exhibit-names.ts';
import { judge, nameAfterResidents } from './exhibits.ts';
import { money, upper } from './guest-thoughts.ts';
import { entranceTile, FAR, field, viewSpotInfo } from './paths.ts';
import { buzzOf, cents, dollars, freshPost, type Post, type SimCore } from './sim-core.ts';
import { hireStaff, WAGES } from './staff.ts';
import { forecast, liking } from './suitability.ts';

const DAY = TICKS_PER_DAY, YEAR = 12 * TICKS_PER_MONTH;
const FIRST = 27 * DAY;                 // the first message, about a month in
const LESSON = 5 * TICKS_PER_MONTH;     // how long the tutorial zoo is left alone at most
const HOLD = 90 * DAY;                  // how long an animal that was said yes to waits for an exhibit
const WAITING = 2;                      // and how many offers may be waiting for one, before nobody offers another
const LIE = 60 * DAY;                   // how long a message waits for an answer
const STALE = 30 * DAY;                 // and one about something with a last day of its own, which is worth less every day it waits
const REST = YEAR;                      // before the same people write again
const DESK = 2, FULL = 3;               // messages that could be settled today, or requests in hand, before nobody else writes, and at most
const KEEP = 60;                        // messages on file
const PLAIN = 600, PER_TILE = 35;       // about what a plain exhibit comes to. Nobody is asked for what the zoo could not pay for today
const CHEER = 3;                        // points off what guests think of the zoo, for a promise that was not kept
const HAPPY = 75;                       // what the veterinary students call happy

/* ------------------------------------------------------------------ small helpers */
type Data = Record<string, number | string>;
/** One thing a kind of message could be about today. `vars` are words for the text that nothing needs to remember. */
interface Found { data: Data; vars?: Record<string, string> }
/** What an answer does. A negative cost is money coming in. `reason` says what will happen, where that is not plain from the message. */
export interface Deal { cost: number; key: LedgerKey; act: () => void; reason?: string; waits?: true }
/** The animals that come with an offer, what is paid for their care on the day they come, and what is done with them then. */
interface Guests { species: SpeciesId; heads: number; pay: number; act: (to: Berth) => void }
interface Rule {
  find(c: SimCore): Found[];
  /** Nothing in it but dollars, so of no use to a zoo that never runs out of them. */
  cash?: true;
  /** There is only one of him, so it cannot happen twice. */
  once?: true;
  deal?(c: SimCore, l: Letter): Deal | string;
  /** For an offer of animals, in place of `deal`. They need an exhibit, and can be promised one. Text says why they cannot come today. */
  bring?(c: SimCore, l: Letter): Guests | string;
  /** How much of what was asked is there today, 0..1. Null when there is nothing left to judge. */
  test?(c: SimCore, l: Letter): number | null;
}
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const tens = (v: number, lo: number, hi: number) => clamp(Math.round(v / 10) * 10, lo, hi);
const n = (l: Letter, k: string): number => { const v = l.data?.[k]; return typeof v === 'number' && Number.isFinite(v) ? v : 0; };
const kindOf = (v: unknown): SpeciesId | null => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(SPECIES, v) ? (v as SpeciesId) : null);
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (v: number) => COUNT[v] ?? String(v);
const HIS = { m: { he: 'he', him: 'him', his: 'his' }, f: { he: 'she', him: 'her', his: 'her' }, many: { he: 'they', him: 'them', his: 'their' } };
/** Where it came from: "Grace Miller, Riverside Zoo" is from Riverside Zoo. */
const house = (from: string) => from.split(', ').slice(1).join(', ') || from;

interface Home { e: Exhibit; herd: Animal[]; happy: number }
type Herds = ReadonlyMap<number, Animal[]>;
/** Who lives where, for looking through every exhibit without going through all the animals for each. */
function herds(c: SimCore): Herds {
  const by = new Map<number, Animal[]>();
  for (const a of c.state.animals) if (a.exhibit) { const l = by.get(a.exhibit); if (l) l.push(a); else by.set(a.exhibit, [a]); }
  return by;
}
/** Every exhibit with somebody in it. */
function homes(c: SimCore): Home[] {
  const by = herds(c);
  return c.state.exhibits.filter(e => by.has(e.id)).map(e => { const herd = by.get(e.id)!; return { e, herd, happy: mean(herd.map(a => a.happiness)) }; });
}
const homeOf = (c: SimCore, l: Letter): Home | undefined => homes(c).find(y => y.e.id === n(l, 'exhibit'));
/** Guests in a month, going by the last one or by the pace of this one. */
const crowd = (c: SimCore): number => { const k = c.state.counters, days = (c.state.tick % TICKS_PER_MONTH) / DAY; return Math.max(k.guestsLastMonth, days >= 5 ? k.guestsThisMonth * DAYS_PER_MONTH / days : 0); };
/** Percent more guests that a stir in town is good for. There are only so many people within a drive, so it does less for a busy zoo. */
const stir = (c: SimCore, percent: number) => Math.round(percent * clamp(350 / Math.max(1, crowd(c)), 0.35, 1));
/** Nobody offers to send more people to a zoo that is being talked about already. */
const quiet = (c: SimCore) => buzzOf(c.state) <= 1.1;
/** People who came in at the gate can get to where they see into it. */
const shown = (c: SimCore, e: Exhibit) => { const steps = field(c, entranceTile(c)); return viewSpotInfo(c, e.id).some(v => steps[v.tile] < FAR); };
/** Whether something stands in there that one of them likes to play with, and whether there is any such thing to be had. */
function playful(c: SimCore, y: Home): boolean { const kinds = new Set(y.herd.map(a => a.species)); return c.state.buildings.some(b => BUILDINGS[b.def].role === 'enrich' && c.d.exhibitAt[b.y * c.state.world.w + b.x] === y.e.id && [...kinds].some(k => liking(c, k, { building: b.def }) > 0)); }
const amusable = (c: SimCore, y: Home) => BUILDING_IDS.some(b => BUILDINGS[b].role === 'enrich' && c.unlocked(BUILDINGS[b]) && liking(c, y.herd[0].species, { building: b }) > 0);
/** Exhibits that guests give four stars or more. */
const starry = (c: SimCore) => homes(c).filter(y => (y.e.stars ?? 0) >= 4 && shown(c, y.e)).length;
const some = (k: number) => (k === 1 ? 'an exhibit' : `${count(k)} exhibits`);
const roundabout = (w: { w: number; h: number }, t: number) => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => [tx(w, t) + dx, ty(w, t) + dy])).filter(([x, y]) => x >= 0 && y >= 0 && x < w.w && y < w.h).map(([x, y]) => y * w.w + x);
const shadedBenches = (c: SimCore) => c.state.buildings.filter(b => b.def === 'bench' && roundabout(c.state.world, b.y * c.state.world.w + b.x).some(t => c.d.propsAt.get(t)?.some(p => PROPS[p.def].kind === 'tree' && PROPS[p.def].shade >= 0.5))).length;

/* ------------------------------------------------------------------ which animals */
const allowed = (c: SimCore, id: SpeciesId) => !c.scenario.only || c.scenario.only.includes(id);
/** The scenario asks for these, so nobody gives them away or takes one in trade. */
const wanted = (c: SimCore, id: SpeciesId) => c.scenario.goals.some(g => g.species === id);
/** Several offers read the whole catalog each day. Only the physical
 * fit is fixed. Scenario rules and research can change between offers. */
const bySpecies=new Map<SpeciesId,BarrierDef[]>();
function suitable(sp:SpeciesDef){
  let list=bySpecies.get(sp.id);
  if(!list){
    list=BARRIER_IDS.map(b=>BARRIERS[b]).filter(d=>!!d.tank===(sp.water==='aquatic') &&
      sp.jump<=d.height && sp.force<=d.strength && !(sp.climbs&&d.climbable&&d.height<4));
    bySpecies.set(sp.id,list);
  }
  return list;
}
const forSale=(c:SimCore,d:BarrierDef)=>c.unlocked(d)&&!c.scenario.noBarriers?.includes(d.id);
const fenced=(c:SimCore,sp:SpeciesDef)=>suitable(sp).some(d=>forSale(c,d));
/** One of those that guests can see through as well. A bear behind a stone wall is no present. */
const viewable=(c:SimCore,sp:SpeciesDef)=>suitable(sp).some(d=>d.view>=.4&&forSale(c,d));
/** The one to name to somebody who asks: the cheapest that can be seen through and has a little strength to spare, or else that can at least be seen through. */
function fenceFor(c: SimCore, sp: SpeciesDef) { const all = suitable(sp).filter(d=>forSale(c,d)).sort((a, b) => a.cost - b.cost), clear = all.filter(d => d.view >= 0.4); return clear.find(d => d.strength >= sp.force * 1.15) ?? clear.at(-1) ?? all.at(-1); }
const cold = (c: SimCore) => c.state.climate !== 'tropical', hot = (c: SimCore) => c.state.climate === 'arid' || c.state.climate === 'tropical';
/** Can be bought today, held by a fence that is for sale, and brought through the winter. */
function keepable(c:SimCore,id:SpeciesId,needsView=false){
  const sp=SPECIES[id];
  return sp.group!=='cryptid'&&c.canBuy(id).ok &&
    (needsView?viewable(c,sp):fenced(c,sp)) &&
    (sp.coldHardy||!cold(c)||c.unlocked(BUILDINGS.heated_house));
}
// The value of a trade depends on the catalog. Research and which
// species are already in the park still have to be checked each day.
const trades = new Map<SpeciesId, { id: SpeciesId; heads: number; worth: number }[]>();
function tradePartners(mine: SpeciesId) {
  let entries = trades.get(mine);
  if (!entries) {
    entries = [];
    for (const id of SPECIES_IDS) {
      const sp = SPECIES[id], heads = sp.groupMin, worth = heads * sp.cost, share = worth / SPECIES[mine].cost;
      if (sp.group === 'land' && heads <= 2 && share >= 0.6 && share <= 2.2) entries.push({ id, heads, worth });
    }
    trades.set(mine, entries);
  }
  return entries;
}
/** What the weather here would do to an animal, said before anybody agrees to take it. */
function weather(c: SimCore, sp: SpeciesDef, him: string): string {
  if (sp.water === 'aquatic') return '';
  if (!sp.coldHardy && cold(c)) return ` Winters here are too cold for ${him} without a heated house${c.unlocked(BUILDINGS.heated_house) ? '' : ', and that needs research'}.`;
  return !sp.heatHardy && hot(c) ? ` Summers here are too hot for ${him} without shade and a pool.` : '';
}
/** They get along, and neither has the other for dinner. */
const pals = (a: SpeciesId, b: SpeciesId) => (SPECIES[a].mixes.includes(b) || SPECIES[b].mixes.includes(a)) && !SPECIES[a].prey.includes(b) && !SPECIES[b].prey.includes(a);
interface Berth { ex: Exhibit; at: { x: number; y: number }; beside: { x: number; y: number } }
/** No room today. `ex` is an empty exhibit that will not do, and `why` says what is the matter with it. */
interface Full { why: string; ex?: Exhibit; near: number }
const FRIENDLY = 40;                    // how well an exhibit has to suit somebody who moves in with others
const roomFor = (sp: SpeciesDef, heads: number) => sp.space + sp.spaceEach * (heads - 1);
/** An empty exhibit that was built for a dinosaur the scenario asks for is not for a camel. */
const reserved = (c: SimCore, ex: Exhibit) => c.scenario.goals.some(g => g.species && SPECIES[g.species].group === 'prehistoric' && !c.state.animals.some(a => a.species === g.species) && ex.tiles.length >= 0.8 * SPECIES[g.species].space && holds(c, ex.id, g.species).ok);
/** The best exhibit for newcomers: empty, or with only their own kind and good friends in it. Or what is in the way. Exhibits in `spoken` are promised to somebody else. */
function berth(c: SimCore, id: SpeciesId, heads = 1, spoken?: Set<number>, by = herds(c)): Berth | Full {
  const sp = SPECIES[id], w = c.state.world, need = roomFor(sp, heads), full: Full = { why: '', near: 0 };
  let best: Berth | null = null, top = 0;
  for (const ex of c.state.exhibits) {
    if (ex.tank !== (sp.water === 'aquatic') || spoken?.has(ex.id)) continue;
    const kin = by.get(ex.id) ?? [], empty = !kin.length, mixed = kin.some(a => a.species !== id);
    if ((mixed && kin.some(a => a.species !== id && !pals(a.species, id))) || (empty && reserved(c, ex))) continue;
    const held = holds(c, ex.id, id);
    if (!held.ok && !empty) continue;
    // Only the scores are read here. Leaving out the advice saves a search of the catalog for every part that falls short.
    const fit = forecast(c, ex.id, id, heads, false, 'live', 0), no = !held.ok ? `it will not hold them. ${held.reason}` : (fit.parts.find(p => p.key === 'space')?.score ?? 0) < 60 ? 'it is too small.' : '';
    if (no) { if (empty) { full.near = Math.max(full.near, Math.min(0.9, ex.tiles.length / need) * (held.ok ? 1 : 0.7)); if (!full.why) { full.why = `${ex.name} is empty, but ${no}`; full.ex = ex; } } continue; }
    if ((mixed && fit.score < FRIENDLY) || fit.score <= top) continue;
    // Keep the first two positions in a stable distance ordering. A large
    // lagoon can have hundreds of suitable tiles for just one pair.
    const mid = centre(w, ex.tiles[ex.tiles.length >> 1]), mask = maskFor(sp, ex.tank);
    let first = Infinity, second = Infinity;
    let at: Berth['at'] | undefined, beside: Berth['beside'] | undefined;
    for (const t of ex.tiles) if (standable(c, t, mask)) {
      const p = centre(w, t), d = Math.hypot(p.x - mid.x, p.y - mid.y);
      if (d < first) {
        second = first; beside = at;
        first = d; at = p;
      } else if (d < second) { second = d; beside = p; }
    }
    if (at) { top = fit.score; best = { ex, at, beside: beside ?? at }; }
  }
  return best ?? full;
}
/** Newcomers go into their exhibit, and the message remembers which it was, for the thanks. */
function moveIn(c: SimCore, l: Letter, id: SpeciesId, sexes: ('m' | 'f')[], { ex, at, beside }: Berth, over: (a: Animal) => void = () => {}, ageYears?: number): Animal[] {
  const water = SPECIES[id].salinity; if (ex.tank && water && !c.d.animalsIn(ex.id).length) ex.salinity = water;   // an empty tank is filled for whoever moves in, as when buying
  const made = sexes.map((sex, i) => { const p = i ? beside : at, a = spawnAnimal(c, id, sex, p.x, p.y, { ageYears }); a.exhibit = ex.id; a.escaped = false; over(a); return a; });
  judge(c, ex);
  if (nameAfterResidents(c, ex)) c.emit('exhibits', { ids: [ex.id] });
  l.data = { ...l.data, exhibit: ex.id, animal: made[0].id, ...(made[1] ? { mate: made[1].id } : {}) }; l.ref = { type: 'animal', id: made[0].id }; l.at = { ...at };
  return made;
}
const SEXES = ['m', 'f'] as const;
const sexOf = (l: Letter) => (l.data!.sex === 'm' ? 'm' : 'f');
const BIRDS: SpeciesId[] = [...LAND_BIRDS, 'dodo'], STRAYS: SpeciesId[] = ['gray_wolf', 'brown_bear', 'black_bear', 'bison', 'moose', 'pronghorn'];
const onShow = (c: SimCore) => new Set(c.state.animals.filter(a => a.exhibit).map(a => a.species));
/** Zoos that have an animal too many, one a year. */
const NEIGHBORS = [['Grace Miller', 'Riverside Zoo'], ['Hannah Cole', 'Blue Mountain Zoo'], ['Sam Whitaker', 'Green Valley Zoo'], ['Priya Nair', 'Harbor City Zoo'], ['Diego Santos', 'Sunset Park Zoo']];
const STARS = 5, STAR = 60;             // of the ones that could come, the most exciting, and how popular one has to be to be sent for the free place there is

/* ------------------------------------------------------------------ every kind of message */
const RULES: Record<LetterKind, Rule> = {
  // The first message anybody gets: the most exciting animal that could be kept here, best of all one with a place to go today. A zoo that has spent its money gets the fence with it.
  farm_sale: {
    find: c => {
      const have = onShow(c), [who, zoo] = NEIGHBORS[Math.floor(c.state.tick / YEAR) % NEIGHBORS.length], tank = c.state.exhibits.some(e => e.tank);
      const could = SPECIES_IDS.filter(id => {
        const sp=SPECIES[id];
        if(sp.water==='aquatic'?!tank:!sp.heatHardy&&hot(c))return false;
        return sp.group!=='prehistoric'&&sp.cost<=3000&&sp.groupMin<=4&&
          !have.has(id)&&!wanted(c,id)&&keepable(c,id,true);
      });
      const all = could.map(id => { const sp = SPECIES[id]; return { sp, heads: sp.groupMin > 1 && sp.cost <= 700 ? 2 : 1 }; }).sort((p, q) => q.sp.popularity - p.sp.popularity);
      // Looking for a place is the slow part, so begin with the most exciting and stop when there are enough of them.
      const ready: typeof all = [], by = herds(c);
      for (const x of all) { if (ready.length === STARS || x.sp.popularity < STAR) break; if ('at' in berth(c, x.sp.id, x.heads, undefined, by)) ready.push(x); }
      return (ready.length ? ready : all).slice(0, STARS).flatMap(({ sp, heads }) => (heads > 1 ? (['f'] as const) : SEXES).map(sex => {
        const fence = fenceFor(c, sp)!, space = roomFor(sp, heads), poor = sp.water !== 'aquatic' && !c.state.freeBuild && c.state.money < PLAIN + PER_TILE * space, sections = 4 * Math.ceil(Math.sqrt(space));
        return { data: { species: sp.id, heads, sex, ...(poor ? { fence: fence.id, n: sections } : {}) }, vars: { who, zoo, offer: heads > 1 ? `a pair of young ${called(sp.id)[1]}` : `a young ${called(sp.id)[0]}`, crate: poor ? ` You also get ${sections} sections of ${fence.name.toLowerCase()} to build it with.` : '' } };
      }));
    },
    bring: (c, l) => { const id = kindOf(l.data?.species), two = n(l, 'heads') > 1; return !id ? '' : { species: id, heads: two ? 2 : 1, pay: 0, act: to => { moveIn(c, l, id, two ? ['m', 'f'] : [sexOf(l)], to, undefined, SPECIES[id].maturity * 0.75); l.data!.gift = 1; } }; },
  },
  old_camel: {
    once: true,
    find: c => (allowed(c, 'camel') && fenced(c, SPECIES.camel) && !onShow(c).has('camel') && homes(c).length ? [{ data: { species: 'camel', sex: 'm', years: 16 } }] : []),
    bring: (c, l) => ({ species: 'camel', heads: 1, pay: 0, act: to => { moveIn(c, l, 'camel', ['m'], to, a => { a.name = 'Major'; a.habit = 0.7; a.bold = 0.75; }, SPECIES.camel.lifespan * 0.7); l.data!.gift = 1; } }),
  },
  game_warden: {
    find: c => STRAYS.filter(id => allowed(c, id) && !wanted(c, id) && viewable(c, SPECIES[id]) && (SPECIES[id].heatHardy || !hot(c))).flatMap(id => SEXES.map(sex => ({ data: { species: id, sex, pay: 150, points: 10 } }))),
    bring: (c, l) => { const id = kindOf(l.data?.species); return !id ? '' : { species: id, heads: 1, pay: n(l, 'pay'), act: to => { c.state.conservation += n(l, 'points'); moveIn(c, l, id, [sexOf(l)], to, a => { a.health = 45; a.composure = 35; a.happiness = 50; }); l.data!.gift = 1; } }; },
  },
  rival_swap: {
    find: c => {
      const have = onShow(c), out: Found[] = [];
      // Every herd with one to spare is matched against the same catalog, so each newcomer is looked into once, and its name put into words once.
      const offers = new Map<SpeciesId, string>(), offer = (id: SpeciesId, heads: number) => {
        let words = offers.get(id);
        if (words === undefined) offers.set(id, words = have.has(id) || wanted(c, id) || !keepable(c, id) ? '' : heads > 1 ? `a pair of ${called(id)[1]}` : withA(called(id)[0]));
        return words;
      };
      for (const y of homes(c)) for (const mine of new Set(y.herd.map(a => a.species))) {
        const kin = y.herd.filter(a => a.species === mine && grown(c, a)), sent = kin.filter(a => !a.sick && !a.pregnant).at(-1);
        if (!sent || wanted(c, mine) || kin.length <= SPECIES[mine].groupMin) continue;
        const vars = { count: count(kin.length), mine: called(mine)[1] };
        for (const { id, heads, worth } of tradePartners(mine)) {
          const words = offer(id, heads);
          if (words) out.push({ data: { leaving: sent.id, species: id, heads, worth }, vars: { ...vars, offer: words } });
        }
      }
      return out;
    },
    bring: (c, l) => {
      const id = kindOf(l.data?.species), gone = c.d.byId.animal(n(l, 'leaving')), heads = clamp(n(l, 'heads'), 1, 2);
      if (!id || !gone) return 'That animal is no longer here.';
      if (gone.escaped || gone.sick) return `${gone.name} is ${gone.sick ? 'sick' : 'loose'} and cannot travel.`;
      return { species: id, heads, pay: 0, act: to => { removeAnimal(c, gone.id); moveIn(c, l, id, heads > 1 ? ['m', 'f'] : [gone.sex], to); } };
    },
  },
  picnics: {
    find: c => (homes(c).length && crowd(c) >= 40 && season(c) !== 'winter' && quiet(c) ? [{ data: { more: stir(c, 35) } }] : []),
    deal: (c, l) => ({ cost: 0, key: 'grants', act: () => talk(c, n(l, 'more'), c.state.tick + 30 * DAY) }),
  },
  bus_stop: {
    find: c => (homes(c).length && crowd(c) >= 50 && quiet(c) ? [{ data: { more: stir(c, 15), cost: tens(crowd(c) * 0.03 * stir(c, 15), 60, 400), until: c.state.tick + 90 * DAY } }] : []),
    deal: (c, l) => ({ cost: n(l, 'cost'), key: 'marketing', act: () => talk(c, n(l, 'more'), n(l, 'until')) }),
  },
  department_store: {
    cash: true,
    find: c => homes(c).flatMap(y => { const a = y.herd.filter(q => { const sp = SPECIES[q.species]; return sp.group === 'land' && !sp.danger && sp.size <= 0.65 && grown(c, q) && !q.sick && !q.pregnant; }).sort((p, q) => q.happiness - p.happiness || p.id - q.id)[0]; return a ? [{ data: { exhibit: y.e.id, animal: a.id, pay: tens(120 + SPECIES[a.species].cost * 0.4, 150, 500) } }] : []; }),
    deal: (c, l) => { const a = c.d.byId.animal(n(l, 'animal')); return !a || a.escaped || a.sick ? 'That animal is not well enough to go anywhere.' : { cost: -n(l, 'pay'), key: 'grants', act: () => { a.composure = 5; a.happiness = Math.max(0, a.happiness - 25); } }; },
  },
  retired_foreman: {
    once: true,
    find: c => (homes(c).length && c.state.staff.filter(p => p.role === 'groundskeeper').length < 2 ? [{ data: { wage: 70, usual: WAGES.groundskeeper } }] : []),
    deal: (c, l) => ({ cost: 0, key: 'wages', act: () => { const { x, y } = c.state.entrance, p = hireStaff(c, 'groundskeeper', x, y); p.name = 'Mike Haugen'; p.wage = n(l, 'wage'); p.skill = 0.65; } }),
  },

  first_picture: {
    find: c => { const need = starry(c) + 1; return homes(c).length && need <= 4 ? [{ data: { need }, vars: { exhibits: some(need) } }] : []; },
    test: (c, l) => clamp(starry(c) / Math.max(1, n(l, 'need')), 0, 1),
  },
  pacing_study: {
    find: c => homes(c).filter(y => y.happy >= 45 && y.happy < 85).map(y => ({ data: { exhibit: y.e.id, species: y.herd[0].species } })),
    test: (c, l) => { const y = homeOf(c, l); return y ? clamp(y.happy / HAPPY, 0, 1) : null; },
  },
  toy_test: {
    find: c => { const all = homes(c), have = all.filter(y => playful(c, y)).length, more = all.filter(y => !playful(c, y) && amusable(c, y)).length, need = have + Math.min(more, 2); return more && need <= 4 ? [{ data: { need }, vars: { exhibits: some(need) } }] : []; },
    test: (c, l) => clamp(homes(c).filter(y => playful(c, y)).length / Math.max(1, n(l, 'need')), 0, 1),
  },
  school_bird: { find: c => { const have = onShow(c); return BIRDS.some(id => have.has(id)) || !BIRDS.some(id => keepable(c, id)) ? [] : [{ data: {} }]; }, test: c => { const have = onShow(c); return BIRDS.some(id => have.has(id)) ? 1 : 0; } },
  reading_list: {
    find: c => {
      const have = onShow(c), purse = c.state.freeBuild ? Infinity : c.state.money, tanks = c.state.exhibits.some(e => e.tank);
      return SPECIES_IDS.filter(id => {
        const sp=SPECIES[id];
        return (sp.water!=='aquatic'||tanks) && !have.has(id) &&
          sp.groupMin*sp.cost+PLAIN+PER_TILE*roomFor(sp,sp.groupMin)<=purse && keepable(c,id);
      }).map(id => { const sp = SPECIES[id]; return { data: { species: id, n: sp.groupMin, pay: tens(sp.groupMin * sp.cost * 0.2, 150, 900) }, vars: { count: count(sp.groupMin), them: sp.groupMin > 1 ? called(sp.id)[1] : called(sp.id)[0] } }; });
    },
    test: (c, l) => { const id = kindOf(l.data?.species); return id ? clamp(c.state.animals.filter(a => a.exhibit && a.species === id).length / Math.max(1, n(l, 'n')), 0, 1) : null; },
  },
  two_benches: { find: c => (homes(c).length && shadedBenches(c) < 2 ? [{ data: {} }] : []), test: c => clamp(shadedBenches(c) / 2, 0, 1) },
  worth_the_gas: {
    find: c => { const now = c.state.rating; return homes(c).length && c.state.tick >= 2 * TICKS_PER_MONTH && now >= 22 && now < 78 ? [{ data: { rating: Math.round(now), target: Math.ceil(now) + (now < 52 ? 6 : now < 62 ? 3 : 2) } }] : []; },
    test: (c, l) => clamp(c.state.rating / Math.max(1, n(l, 'target')), 0, 1),
  },
  new_blood: {
    find: c => { const out: Found[] = [], seen = new Set<SpeciesId>(); for (const y of homes(c)) for (const a of y.herd) { const sp = SPECIES[a.species], kin = y.herd.filter(b => b.species === a.species); if (seen.has(sp.id) || sp.release < 10 || !kin.some(b => bornHere(b) || (b.pregnant && b.pregnant <= c.state.tick + 3 * TICKS_PER_MONTH))) continue; seen.add(sp.id); out.push({ data: { species: sp.id, points: Math.round(sp.release * 0.8), pay: tens(sp.cost * 0.3, 150, 700) } }); } return out; },
    test: (c, l) => (kindOf(l.data?.species) ? Math.min(1, n(l, 'gone')) : null),
  },
  cheap_month: {
    cash: true,
    find: c => { const fair = fairPrice(c), price = Math.max(0.25, Math.floor(fair * 0.6 * 20) / 20), off = Math.min(c.state.admission, fair * 1.1) - price; return homes(c).length && crowd(c) >= 60 && off >= 0.25 ? [{ data: { price: cents(price), pay: tens(crowd(c) * off * 0.85, 60, 1500) } }] : []; },
    test: (c, l) => (c.state.admission <= n(l, 'price') + 0.001 ? 1 : 0),
  },
};
/** People have something to say about the zoo, until a certain tick. */
function talk(c: SimCore, percent: number, until: number): void { postOf(c).buzz.push({ pull: 1 + clamp(percent, 0, 50) / 100, until }); }

/* ------------------------------------------------------------------ writing one */
const PURSE = ['cost', 'pay', 'worth', 'wage', 'usual'];
/** Everything the text of a message may mention, by the word that stands for it. */
function words(c: SimCore, d: Data, more: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {}, id = kindOf(d.species), a = c.d.byId.animal(Number(d.animal ?? 0)), sp = id ? SPECIES[id] : a && SPECIES[a.species], ex = c.d.byId.exhibit(Number(d.exhibit ?? 0)), gone = c.d.byId.animal(Number(d.leaving ?? 0));
  for (const [k, v] of Object.entries(d)) out[k] = typeof v === 'string' ? v : PURSE.includes(k) ? dollars(v) : k === 'price' ? money(v) : k === 'until' ? dayWord(c, v) : k === 'n' || k === 'need' ? count(v) : String(v);
  if (typeof d.until === 'number') out.date = out.until;
  if (sp) {
    const heads = Number(d.heads ?? 1), many = heads > 1, his = HIS[many ? 'many' : (a?.sex ?? d.sex) === 'm' ? 'm' : 'f'], [one, all] = called(sp.id), kin = c.state.animals.some(q => q.species === sp.id && q.exhibit);
    Object.assign(out, his, { species: one, plural: all, name: many ? all : one, is: many ? 'are' : 'is', needs: many ? 'need' : 'needs', 'a species': withA(one), space: String(roomFor(sp, heads)), wall: withA(fenceFor(c, sp)?.name.toLowerCase() ?? 'strong fence'), feed: dollars(sp.foodCost * heads), weather: weather(c, sp, his.him),
      company: heads < sp.groupMin && !kin && c.canBuy(sp.id).ok ? ` ${upper(all)} like company, and you can adopt ${many ? 'more' : 'another'} for ${dollars(sp.cost)}${many ? ' each' : ''}.` : '' });
  }
  if (a) out.animal = a.name;
  if (gone) out.leaving = gone.name;
  // "in the Lion Exhibit", but "in Kitty Corner".
  if (ex) out.place = autoName(ex.name) ? `the ${ex.name}` : ex.name;
  return Object.assign(out, more);
}
const fill = (t: string, w: Record<string, string>) => t.replace(/\{([\w ]+)\}/g, (_, k: string) => w[k] ?? (w[k[0].toLowerCase() + k.slice(1)] !== undefined ? upper(w[k[0].toLowerCase() + k.slice(1)]) : `{${k}}`));
/** The same, for a message that has been sent: whoever signed it is still known. */
const wordsOf = (c: SimCore, l: Letter) => words(c, l.data ?? {}, { zoo: house(l.from) });
const listed = (v: string[]) => (v.length > 1 ? `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}` : v[0] ?? 'thanks');

/** Settle what a request pays before it is sent. The busier the zoo, the more it is worth to people. */
function award(c: SimCore, p: Prize, d: Data): Data {
  const out: Data = { ...d }, scale = clamp(0.6 + crowd(c) / 800, 0.75, 2), schooled = c.state.research.done.length >= RESEARCH.length;
  if (p.pay && d.pay === undefined) out.pay = tens(p.pay * scale, 100, 1500);
  if (p.buzz) { out.buzz = stir(c, p.buzz[0]); out.busy = p.buzz[1]; }
  let points = Number(d.points ?? 0) + (p.points ?? 0);
  if (p.study) { if (schooled) points += p.study; else out.study = p.study; }
  // Dollars mean nothing to a zoo that never runs out of them, so good works are counted some other way.
  if (c.state.freeBuild && typeof out.pay === 'number') { points += Math.round(out.pay / 20); delete out.pay; }
  if (points) out.points = points;
  return out;
}
const winnings = (l: Pick<Letter, 'data'>): string => { const v = (k: string) => n(l as Letter, k); return listed([v('pay') && dollars(v('pay')), v('buzz') && `about ${v('buzz')} percent more guests for ${v('busy')} days`, v('points') && `${v('points')} conservation points`, v('study') && `${v('study')} research points`].filter((x): x is string => !!x)); };

export function write(c: SimCore, kind: LetterKind, found: Found): Letter {
  const t = LETTERS[kind], now = c.state.tick, data = t.task ? award(c, t.prize ?? {}, found.data) : { ...found.data }, w = words(c, data, found.vars), ex = c.d.byId.exhibit(Number(data.exhibit ?? 0));
  if (t.task) w.date = dayWord(c, now + t.task.days * DAY);
  const l: Letter = {
    id: c.id(), kind, from: fill(t.from, w), title: fill(t.title, w), body: fill(t.body, w), sent: now, expires: now + (data.until === undefined ? LIE : STALE), yes: 'Accept', no: 'No thanks',
    gain: t.task ? `You get ${winnings({ data })}. If you run out of time, your guests will be a little disappointed.` : fill(t.gain ?? '', w), state: 'open', data,
  };
  if (t.task) l.task = { label: fill(t.task.label, w), due: now + t.task.days * DAY, progress: 0 };
  if (ex) { l.at = centre(c.state.world, ex.tiles[ex.tiles.length >> 1]); l.ref = { type: 'exhibit', id: ex.id }; }
  return l;
}

/* ------------------------------------------------------------------ the round */
const postOf = (c: SimCore): Post => (c.state.post ??= freshPost(Math.max(FIRST, c.state.tick + 5 * DAY)));
export const openingPost = (): Post => freshPost(FIRST);
const isKind = (k: string): k is LetterKind => Object.prototype.hasOwnProperty.call(LETTERS, k);
/** Asks for something, as opposed to offering it. An offer that waits for an exhibit has a date as well. */
const asks = (l: Letter) => isKind(l.kind) && !!LETTERS[l.kind].task;
/** The tutorial is still at work on the first exhibit: it ends with a third kind of animal. Nobody disturbs it until then. */
const inClass = (c: SimCore) => c.state.scenario === 'first_yard' && c.state.tick < LESSON && !c.state.letters?.length && onShow(c).size < 3;

/** Once a day: hand out what has come, see how the promises stand, and wind up what has run its time. */
export function tickLetters(c: SimCore): void {
  const st = c.state, now = st.tick;
  if (now % DAY || st.outcome === 'lost') return;
  const p = postOf(c), all = (st.letters ??= []);
  for (const l of [...all]) if (l.state === 'open') { if (now >= l.expires || moot(c, l)) close(c, l, 'lapsed'); } else if (l.state === 'taken' && !waiting(l)) review(c, l);
  for (const l of inLine(c)) waitOn(c, l);
  p.buzz = p.buzz.filter(b => b.until > now);
  if (p.feed.left && p.feed.until <= now) p.feed.left = 0;    // bought ahead in a game from before
  if (now < p.next) return;
  if (inClass(c)) p.next = now + 4 * DAY; else deliver(c, p, all);
}
/** Every message that would make sense today, and what each could be about. `may` leaves out kinds that are not wanted before anything is looked up for them. */
export function sensible(c: SimCore, may: (kind: LetterKind) => boolean = () => true): { kind: LetterKind; found: Found[] }[] {
  return LETTER_KINDS.filter(kind => !(c.state.freeBuild && RULES[kind].cash) && may(kind)).map(kind => ({ kind, found: RULES[kind].find(c) })).filter(x => x.found.length > 0);
}
function deliver(c: SimCore, p: Post, all: Letter[]): void {
  const st = c.state, now = st.tick, open = all.filter(l => l.state === 'open'), asked = all.filter(l => asks(l) && (l.state === 'open' || l.state === 'taken')).length, last = all.at(-1), queue = inLine(c).length;
  // An offer that has to wait for an exhibit to be built does not keep the next message away.
  const settled = (l: Letter) => { const a = answer(c, l.id, true); return typeof a !== 'string' && !a.waits; }, room = open.length < FULL && open.filter(settled).length < DESK;
  const fresh = (kind: LetterKind) => { const was = p.sent[kind]; return (was === undefined || (!RULES[kind].once && now - was >= REST)) && !(LETTERS[kind].task && asked >= FULL) && !(RULES[kind].bring && queue >= WAITING); };
  const may = room ? sensible(c, fresh) : [], offers = may.filter(x => !LETTERS[x.kind].task), wants = may.filter(x => LETTERS[x.kind].task);
  // An animal first. After that offers and requests take turns, as long as there are some of both.
  const animal = last ? [] : may.filter(x => x.kind === 'farm_sale'), turn = animal.length ? animal : (last && !asks(last) && asked < DESK ? wants : offers), bag = turn.length ? turn : may;
  if (!bag.length) { p.next = now + 5 * DAY; return; }
  const { kind, found } = bag[Math.floor(rand(st) * bag.length)], before = all.filter(l => l.kind === kind), news = found.filter(f => !before.some(l => l.data?.species === f.data.species && l.data?.exhibit === f.data.exhibit));
  const l = write(c, kind, pick(st, news.length ? news : found));     // people who write again have something else on their minds, if there is anything else
  all.push(l);
  for (let k = 0; all.length > KEEP && k < all.length;) if (all[k].state === 'open' || all[k].state === 'taken') k++; else all.splice(k, 1);
  p.sent[kind] = now;
  p.next = now + (now < YEAR ? randInt(st, 26, 34) : randInt(st, 52, 68)) * DAY;   // once a month in the first year, and every other month after that
  c.say('info', `New message from ${l.from}: ${l.title}${/[.!?]$/.test(l.title) ? '' : '.'}`, l.at, l.ref);
  c.emit('letter', { id: l.id, state: 'open' });
}
function close(c: SimCore, l: Letter, state: Letter['state']): void { l.state = state; c.emit('letter', { id: l.id, state }); }
/** What it was about has gone. */
function moot(c: SimCore, l: Letter): boolean {
  if (!isKind(l.kind)) return true;
  const d = l.data ?? {}, animal = (v: unknown) => v !== undefined && !c.d.byId.animal(Number(v));
  return animal(d.animal) || animal(d.leaving) || (d.exhibit !== undefined && !homeOf(c, l)) || (d.species !== undefined && !kindOf(d.species));
}

/* ------------------------------------------------------------------ answers and results */
/** What an answer would do, or why it cannot be given today. Nothing is touched until `act` runs. */
export function answer(c: SimCore, id: number, accept: boolean): Deal | string {
  const l = c.state.letters?.find(x => x.id === id);
  if (!l || !isKind(l.kind)) return 'There is no such message.';
  if (l.state !== 'open') return 'You have answered that already.';
  if (!accept) return { cost: 0, key: 'grants', act: () => close(c, l, 'declined') };
  if (moot(c, l)) return 'It is too late for that.';
  const t = LETTERS[l.kind], rule = RULES[l.kind];
  if (t.task) return { cost: 0, key: 'grants', act: () => close(c, l, 'taken') };
  if (rule.bring) return invite(c, l);
  const deal = rule.deal?.(c, l);
  return deal && typeof deal !== 'string' ? { ...deal, act: () => finish(c, l, deal.act) } : deal || 'That cannot be done.';
}
/** An offer comes good. */
function finish(c: SimCore, l: Letter, act: () => void): void {
  act();
  if (l.task) l.task.progress = 1;
  c.say('good', fill(LETTERS[l.kind as LetterKind].done, wordsOf(c, l)), l.at, l.ref);
  close(c, l, 'done');
}

/* ------------------------------------------------------------------ animals that wait for an exhibit */
/** Said yes to before there was anywhere to put them. */
const waiting = (l: Letter) => l.state === 'taken' && !!l.task && isKind(l.kind) && !!RULES[l.kind].bring;
/** The ones who are waiting, whoever was promised first in front. */
const inLine = (c: SimCore): Letter[] => (c.state.letters ?? []).filter(waiting).sort((a, b) => a.task!.due - b.task!.due || a.id - b.id);
const comes = (c: SimCore, l: Letter): Guests | string => { const g = RULES[l.kind as LetterKind].bring!(c, l); return typeof g === 'string' ? g || 'That cannot be done.' : allowed(c, g.species) ? g : `There are no ${called(g.species)[1]} in this scenario.`; };
/** The exhibits that will be taken tonight by those ahead in the line. */
function spoken(c: SimCore): Set<number> {
  const out = new Set<number>();
  for (const l of inLine(c)) { const g = comes(c, l), to = typeof g === 'string' ? null : berth(c, g.species, g.heads, out); if (to && 'at' in to) out.add(to.ex.id); }
  return out;
}
const promise = (id: SpeciesId, heads: number) => `Build ${SPECIES[id].water === 'aquatic' ? 'a tank' : 'an exhibit'} of about ${roomFor(SPECIES[id], heads)} tiles for ${heads > 1 ? `a pair of ${called(id)[1]}` : withA(called(id)[0])}`;
/** They come today if there is an exhibit for them. If there is none, saying yes is a promise to build one. */
function invite(c: SimCore, l: Letter): Deal | string {
  const g = comes(c, l);
  if (typeof g === 'string') return g;
  const { species, heads, pay, act } = g, sp = SPECIES[species], to = berth(c, species, heads, spoken(c)), many = heads > 1;
  const sex = l.data?.sex ?? c.d.byId.animal(n(l, 'leaving'))?.sex, his = HIS[many ? 'many' : sex === 'm' ? 'm' : 'f'];
  // The fence that comes along is for building the exhibit with, so it does not wait.
  const crate = () => { const id = l.data?.fence; if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(BARRIERS, id)) { const { shed } = postOf(c); shed[id] = (shed[id] ?? 0) + Math.floor(clamp(n(l, 'n'), 0, 100)); } };
  if ('at' in to) return { cost: pay ? -pay : 0, key: 'grants', reason: `${upper(his.he)} can move into ${to.ex.name} today.`, act: () => { crate(); finish(c, l, () => act(to)); } };
  const due = c.state.tick + HOLD, size = roomFor(sp, heads);
  return {
    cost: 0, key: 'grants', waits: true,
    reason: `${to.why || `You have no ${sp.water === 'aquatic' ? 'tank' : 'exhibit'} for ${his.him} yet.`} ${upper(his.he)} will wait until ${dayWord(c, due)} while you build one of about ${size} tiles.`,
    act: () => { crate(); l.task = { label: promise(species, heads), due, progress: to.near }; close(c, l, 'taken'); },
  };
}
/** The mail of a game from before the rebuild. Its messages were written in other words, with amounts ten times too small, and some asked for things
 *  that no longer count. Animals that were promised still come, and the message says so in today's words. The rest goes. */
export function sortOldMail(c: SimCore): void {
  c.state.letters = inLine(c).filter(l => {
    const id = kindOf(l.data?.species); if (!id) return false;
    const t = LETTERS[l.kind as LetterKind], heads = clamp(n(l, 'heads'), 1, 2), w = words(c, l.data ?? {}, { zoo: NEIGHBORS[0][1], who: NEIGHBORS[0][0] }), name = heads > 1 ? `a pair of ${called(id)[1]}` : withA(called(id)[0]);
    const say = (text: string, or: string) => { const out = fill(text, w); return /[{}]/.test(out) ? or : out; };      // some of what a message mentions is not kept once it is written
    Object.assign(l, { from: say(t.from, NEIGHBORS[0].join(', ')), title: say(t.title, `A home for ${name}`), body: say(t.body, `You promised a home to ${name}. Build an exhibit, and ${heads > 1 ? 'they' : 'it'} will move in.`), gain: say(t.gain ?? '', ''), yes: 'Accept', no: 'No thanks' });
    l.task!.label = promise(id, heads);
    return true;
  });
}
/** A day of waiting. */
function waitOn(c: SimCore, l: Letter): void {
  const task = l.task!, g = moot(c, l) ? null : comes(c, l), id = kindOf(l.data?.species);
  if (!g || !id || !allowed(c, id)) { c.say('info', `${house(l.from)} had to cancel.${g && typeof g === 'string' ? ` ${g}` : ''}`); close(c, l, 'lapsed'); return; }
  const heads = clamp(n(l, 'heads'), 1, 2), to = berth(c, id, heads);
  if ('at' in to && typeof g !== 'string') { finish(c, l, () => g.act(to)); if (g.pay) c.book('grants', g.pay, to.at.x, to.at.y); return; }
  task.progress = 'at' in to ? 0.95 : to.near;
  if (c.state.tick >= task.due) { c.say('info', fill(LETTERS[l.kind as LetterKind].missed ?? '', wordsOf(c, l))); close(c, l, 'failed'); return; }
  // Somebody built an exhibit and nobody came. They are told why, once for each exhibit.
  const snag = 'at' in to ? g as string : to.why, ex = to.ex, name = called(id)[heads > 1 ? 1 : 0];
  if (snag && ex && n(l, 'told') !== ex.id) { l.data = { ...l.data, told: ex.id }; c.say('info', `Your ${name} cannot move in yet. ${snag}`, centre(c.state.world, ex.tiles[ex.tiles.length >> 1]), { type: 'exhibit', id: ex.id }); }
}
/** A day of a request that was taken on. */
function review(c: SimCore, l: Letter): void {
  const kind = l.kind, task = l.task;
  if (!isKind(kind) || !task || moot(c, l)) { if (isKind(kind)) c.say('info', `${house(l.from)} had to cancel.`); close(c, l, 'lapsed'); return; }   // kinds from an older game go without a word
  const t = LETTERS[kind], share = RULES[kind].test?.(c, l) ?? null;
  if (share === null) { close(c, l, 'lapsed'); return; }
  const hold = t.task?.hold ?? 0, w = wordsOf(c, l);
  if (hold) { if (share >= 1) l.data = { ...l.data, held: n(l, 'held') + 1 }; task.progress = Math.min(1, n(l, 'held') / hold); } else task.progress = share;
  if (task.progress >= 1) {
    const st = c.state, { x, y } = st.entrance;
    if (n(l, 'pay')) c.book('grants', n(l, 'pay'), x + 0.5, y + 0.5);
    if (n(l, 'buzz')) talk(c, n(l, 'buzz'), st.tick + n(l, 'busy') * DAY);
    st.conservation += n(l, 'points');
    st.research.progress += n(l, 'study');
    c.say('good', `${fill(t.done, w)} You get ${winnings(l)}.`, l.at, l.ref);
    close(c, l, 'done');
  } else if (c.state.tick >= task.due) {
    // Guests take a broken promise personally for a month or two.
    const parts = c.state.ratingParts;
    parts.guests = Math.max(0, parts.guests - CHEER);
    c.say('bad', `Out of time! ${fill(t.missed ?? '', w)}`, l.at, l.ref);
    close(c, l, 'failed');
  }
}
/** An animal born here has gone to another zoo. Somebody may have been waiting for it. */
export function noteYoung(c: Sim, a: Animal): void {
  if (bornHere(a)) for (const l of c.state.letters ?? []) if (l.kind === 'new_blood' && l.state === 'taken' && l.data?.species === a.species) l.data = { ...l.data, gone: 1 };
}
