// The post: who writes, when, what they want, and what comes of it. The words are in src/content/letters.ts.
// A letter carries all it needs in its own `data`, so a saved one can be judged by whatever version of the game opens it.
import type { Animal, Exhibit, LedgerKey, Letter, PropId, SpeciesDef, SpeciesId } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, PROPS, PROP_IDS, RESEARCH, SPECIES, SPECIES_IDS } from '../content/index.ts';
import { LETTERS, LETTER_KINDS, type LetterKind, type Prize } from '../content/letters.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { chance, pick, rand, randInt } from '../core/rng.ts';
import { holds } from './animal-escape.ts';
import { grown } from './animal-memory.ts';
import { manyOf, oneOf, withA } from './animal-names.ts';
import { maskFor, standable } from './animal-nav.ts';
import { removeAnimal, spawnAnimal } from './animals.ts';
import { centre } from './derive.ts';
import { dayWord, fairPrice, lookOf, monthlyBills, season } from './economy.ts';
import { barrierAt, judge, nameAfterResidents } from './exhibits.ts';
import { sightings } from './exposure.ts';
import { tallied } from './guest-memory.ts';
import { money, upper } from './guest-thoughts.ts';
import { entranceTile, FAR, field, viewSpotInfo } from './paths.ts';
import { booksOf, buzzOf, cents, dollars, freshPost, type Post, type SimCore } from './sim-core.ts';
import { hireStaff, WAGES } from './staff.ts';
import { facts, forecast } from './suitability.ts';

const DAY = TICKS_PER_DAY, YEAR = 12 * TICKS_PER_MONTH;
const FIRST = 12 * DAY;                 // the first letter, at the latest
const SETTLE = 3 * DAY;                 // a new zoo gets it this long after there is somebody in a yard and somebody at the gate
const TERM = 6 * TICKS_PER_MONTH;       // the first half year of a new zoo, when the post takes turns: an offer, then something to do with the yard there is
const HOLD = 90 * DAY;                  // how long an animal that was said yes to waits for a yard
const WAITING = 2;                      // and how many offers may be waiting for one, before nobody offers another
const LIE = 60 * DAY;                   // how long a letter waits for an answer
const STALE = 30 * DAY;                 // and one about something with a last day of its own, which is worth less every day it waits
const REST = YEAR;                      // before the same people write again
const DESK = 2, FULL = 3;               // letters that could be settled today, or requests in hand, before the post holds back, and at most
const KEEP = 60;                        // letters on file
const PLAIN_YARD = 600, PER_TILE = 35;  // dollars, about what a plain yard comes to. Nobody is asked for what the zoo could not pay for today
const CHEER = 5;                        // points off what visitors think of the zoo, for a promise that was not kept
const RISK = 0.5;                       // that somebody asks for the papers

/* ------------------------------------------------------------------ small helpers */
type Data = Record<string, number | string>;
/** One thing a kind of letter could be about today. `vars` are words for the text that nothing needs to remember. */
interface Found { data: Data; vars?: Record<string, string> }
/** What an answer does. A negative cost is money coming in. `reason` says what will happen, where that is not plain from the letter. */
export interface Deal { cost: number; key: LedgerKey; act: () => void; reason?: string; waits?: true }
/** The animals that come with an offer, what is due on the day they come, and what is done with them then. */
interface Guests { species: SpeciesId; heads: number; cost: number; key: LedgerKey; act: (to: Berth) => void }
interface Rule {
  find(c: SimCore): Found[];
  /** How likely against the others. 1 unless it says otherwise, more in the first months for the ones that teach. */
  early?: number;
  /** Nothing in it but dollars, so of no use to a zoo that never runs out of them. */
  cash?: true;
  /** There is only one of him, so it cannot happen twice. */
  once?: true;
  /** It can be done with one yard, and is about being calm and being seen. */
  lesson?: true;
  deal?(c: SimCore, l: Letter): Deal | string;
  /** For an offer of animals, in place of `deal`. They need a yard, and can be promised one. Text says why they cannot come today. */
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
const HIS = { m: { he: 'he', him: 'him', his: 'his' }, f: { he: 'she', him: 'her', his: 'her' } };

interface Yard { e: Exhibit; herd: Animal[]; calm: number }
function yards(c: SimCore): Yard[] {
  const by = new Map<number, Animal[]>();
  for (const a of c.state.animals) if (a.exhibit) { const l = by.get(a.exhibit); if (l) l.push(a); else by.set(a.exhibit, [a]); }
  return c.state.exhibits.filter(e => by.has(e.id)).map(e => { const herd = by.get(e.id)!; return { e, herd, calm: mean(herd.map(a => a.composure)) }; });
}
const yardOf = (c: SimCore, l: Letter): Yard | undefined => yards(c).find(y => y.e.id === n(l, 'exhibit'));
/** Visitors in a month, going by the last one or by the pace of this one. */
const crowd = (c: SimCore): number => { const k = c.state.counters, days = (c.state.tick % TICKS_PER_MONTH) / DAY; return Math.max(k.guestsLastMonth, days >= 5 ? k.guestsThisMonth * DAYS_PER_MONTH / days : 0); };
/** Percent more visitors that a stir in the county is good for. There are only so many people within a drive, so it does less for a busy zoo. */
const stir = (c: SimCore, percent: number) => Math.round(percent * clamp(350 / Math.max(1, crowd(c)), 0.35, 1));
/** Nobody offers to send more people to a zoo that is being talked about already. */
const quietCounty = (c: SimCore) => buzzOf(c.state) <= 1.1;
/** Places from which people who came in at the gate can watch a yard. */
const lookouts = (c: SimCore, e: Exhibit) => { const steps = field(c, entranceTile(c)); return viewSpotInfo(c, e.id).filter(v => steps[v.tile] < FAR); };
const shown = (c: SimCore, e: Exhibit) => lookouts(c, e).length > 0;

/** How many sides of a yard people look in from, counting walks that lie straight across from it. */
function openSides(c: SimCore, e: Exhibit): number {
  const w = c.state.world, xs = e.tiles.map(t => tx(w, t)), ys = e.tiles.map(t => ty(w, t)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), sides = new Set<string>();
  for (const v of lookouts(c, e)) {
    if (v.quality < 0.2) continue;
    const x = tx(w, v.tile), y = ty(w, v.tile);
    if (x >= x0 && x <= x1) sides.add(y < y0 ? 'north' : 'south'); else if (y >= y0 && y <= y1) sides.add(x < x0 ? 'west' : 'east');
  }
  return sides.size;
}
/** Tiles of walk that touch a yard's fence. */
function touching(c: SimCore, e: Exhibit): number {
  const w = c.state.world, out = new Set<number>();
  for (const t of e.tiles) for (const q of [t - w.w, t + w.w, tx(w, t) > 0 ? t - 1 : -1, tx(w, t) < w.w - 1 ? t + 1 : -1]) if (q >= 0 && q < w.path.length && w.path[q] && c.d.exhibitAt[q] !== e.id) out.add(q);
  return out.size;
}
const GOOD_COVER = 0.5;
const hides = (c: SimCore, e: Exhibit) => e.tiles.filter(t => c.d.cover[t] >= GOOD_COVER).length;
const roundabout = (w: { w: number; h: number }, t: number) => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => [tx(w, t) + dx, ty(w, t) + dy])).filter(([x, y]) => x >= 0 && y >= 0 && x < w.w && y < w.h).map(([x, y]) => y * w.w + x);
const shadedBenches = (c: SimCore) => c.state.buildings.filter(b => b.def === 'bench' && roundabout(c.state.world, b.y * c.state.world.w + b.x).some(t => c.d.propsAt.get(t)?.some(p => PROPS[p.def].kind === 'tree' && PROPS[p.def].shade >= 0.5))).length;
/** Did anybody complain of litter in the five days that today belongs to? */
const littered = (c: SimCore) => { const last = c.state.opinions?.litter?.n.at(-1); return !!last && last[0] >= Math.floor((c.state.tick - 1) / 100); };

/* ------------------------------------------------------------------ which animals */
const allowed = (c: SimCore, id: SpeciesId) => !c.scenario.only || c.scenario.only.includes(id);
/** The fences that can be bought here and will hold it. */
const fences = (c: SimCore, sp: SpeciesDef) => BARRIER_IDS.map(b => BARRIERS[b]).filter(d => c.unlocked(d) && !c.scenario.noBarriers?.includes(d.id) && !!d.tank === (sp.water === 'aquatic') && sp.jump <= d.height && sp.force <= d.strength && !(sp.climbs && d.climbable && d.height < 4));
const fenced = (c: SimCore, sp: SpeciesDef) => fences(c, sp).length > 0;
/** The one to name to somebody who asks: the cheapest that can be seen through and has a little strength to spare. */
const fenceFor = (c: SimCore, sp: SpeciesDef) => fences(c, sp).sort((a, b) => a.cost - b.cost).find((d, _, all) => (d.view >= 0.4 && d.strength >= sp.force * 1.15) || d === all[all.length - 1]);
const cold = (c: SimCore) => c.state.climate !== 'tropical', hot = (c: SimCore) => c.state.climate === 'arid' || c.state.climate === 'tropical';
/** Can be bought today, held by a fence that is for sale, and brought through the winter. */
const keepable = (c: SimCore, id: SpeciesId) => { const sp = SPECIES[id]; return c.canBuy(id).ok && fenced(c, sp) && (sp.coldHardy || !cold(c) || c.unlocked(BUILDINGS.heated_house)); };
/** What the weather here would do to an animal, said before anybody agrees to take it. */
function weather(c: SimCore, sp: SpeciesDef, him: string): string {
  if (!sp.coldHardy && cold(c)) return ` The winters here are hard on ${him} without a heated house${c.unlocked(BUILDINGS.heated_house) ? '' : ', and that needs research into shelter design'}.`;
  return !sp.heatHardy && hot(c) ? ` The summers here are hard on ${him} without shade and a pool.` : '';
}
interface Berth { ex: Exhibit; at: { x: number; y: number }; beside: { x: number; y: number } }
/** No room today. `ex` is an empty yard that will not do, and `why` says what is the matter with it. */
interface Full { why: string; ex?: Exhibit; near: number }
const roomFor = (sp: SpeciesDef, heads: number) => sp.space + sp.spaceEach * (heads - 1);
/** The best closed yard for newcomers, empty or with only their own kind in it, or what is in the way. Yards in `spoken` are promised to somebody else. */
function berth(c: SimCore, id: SpeciesId, heads = 1, spoken?: Set<number>): Berth | Full {
  const sp = SPECIES[id], w = c.state.world, need = roomFor(sp, heads), full: Full = { why: '', near: 0 };
  let best: Berth | null = null, top = 0;
  for (const ex of c.state.exhibits) {
    const kin = c.d.animalsIn(ex.id);
    if (ex.tank || spoken?.has(ex.id) || kin.some(a => a.species !== id)) continue;
    const fit = forecast(c, ex.id, id, heads), held = holds(c, ex.id, id), empty = !kin.length, no = !held.ok ? `it will not do. ${held.reason}` : (fit.parts.find(p => p.key === 'space')?.score ?? 0) < 60 ? 'too small.' : '';
    if (no) { if (empty) { full.near = Math.max(full.near, Math.min(0.9, ex.tiles.length / need) * (held.ok ? 1 : 0.7)); if (!full.why) { full.why = `${ex.name} is empty, but ${no}`; full.ex = ex; } } continue; }
    const mid = centre(w, ex.tiles[ex.tiles.length >> 1]), spots = ex.tiles.filter(t => standable(c, t, maskFor(sp, false))).map(t => centre(w, t)).sort((p, q) => Math.hypot(p.x - mid.x, p.y - mid.y) - Math.hypot(q.x - mid.x, q.y - mid.y));
    if (spots.length && fit.score > top) { top = fit.score; best = { ex, at: spots[0], beside: spots[1] ?? spots[0] }; }
  }
  return best ?? full;
}
/** Newcomers go into their yard, and the letter remembers which it was, for the thanks. */
function moveIn(c: SimCore, l: Letter, id: SpeciesId, sexes: ('m' | 'f')[], { ex, at, beside }: Berth, over: (a: Animal) => void = () => {}, ageYears?: number): Animal[] {
  const made = sexes.map((sex, i) => { const p = i ? beside : at, a = spawnAnimal(c, id, sex, p.x, p.y, { ageYears }); a.exhibit = ex.id; a.escaped = false; over(a); return a; });
  judge(c, ex);
  if (nameAfterResidents(c, ex)) c.emit('exhibits', { ids: [ex.id] });
  l.data = { ...l.data, exhibit: ex.id, animal: made[0].id, ...(made[1] ? { mate: made[1].id } : {}) }; l.ref = { type: 'animal', id: made[0].id }; l.at = { ...at };
  return made;
}
const about = (y: Yard, data: Data = {}): Found => ({ data: { exhibit: y.e.id, ...data } });
const SEXES = ['m', 'f'] as const;
const BIRDS: SpeciesId[] = ['peafowl', 'ostrich', 'flamingo', 'penguin', 'dodo'], STRAYS: SpeciesId[] = ['pronghorn', 'bison', 'gray_wolf', 'moose'];
const onShow = (c: SimCore) => new Set(c.state.animals.filter(a => a.exhibit).map(a => a.species));
const lead = (y: Yard) => SPECIES[y.herd[0].species];

/* ------------------------------------------------------------------ every kind of letter */
const RULES: Record<LetterKind, Rule> = {
  // The first letter to a new zoo, and its reason to build a second yard. One who has spent the money already gets the fence with it.
  farm_sale: {
    once: true,
    find: c => {
      const have = onShow(c), pair = (id: SpeciesId) => 2 * SPECIES[id].cost, lots = SPECIES_IDS.filter(id => { const sp = SPECIES[id]; return sp.group === 'land' && sp.danger < 2 && pair(id) <= 1000 && !have.has(id) && keepable(c, id) && (sp.coldHardy || !cold(c)) && (sp.heatHardy || !hot(c)); }), good = lots.filter(id => pair(id) >= 300 && pair(id) <= 800);
      if (!newZoo(c) || yards(c).length > 1) return [];
      return (good.length ? good : lots).map(id => {
        const sp = SPECIES[id], fence = fenceFor(c, sp)!, space = roomFor(sp, 2), poor = !c.state.freeBuild && c.state.money < PLAIN_YARD + PER_TILE * space;
        return { data: { species: id, heads: 2, ...(poor ? { fence: fence.id, n: 4 * Math.ceil(Math.sqrt(space)) } : {}) }, vars: {
          offer: `a pair of ${manyOf(sp)}`, company: sp.groupMin > 2 ? ` They like to be ${count(sp.groupMin)} or more, and a dealer has another at ${dollars(sp.cost)}.` : '',
          crate: poor ? ` With them come ${4 * Math.ceil(Math.sqrt(space))} sections of ${fence.name.toLowerCase()}, already paid for.` : '',
        } };
      });
    },
    bring: (c, l) => { const id = kindOf(l.data?.species); return !id ? '' : { species: id, heads: 2, cost: 0, key: 'animals', act: to => { moveIn(c, l, id, ['m', 'f'], to); l.data!.gift = 1; } }; },
  },
  old_camel: {
    once: true,
    find: c => (allowed(c, 'camel') && fenced(c, SPECIES.camel) && !onShow(c).has('camel') && yards(c).length ? [{ data: { species: 'camel', sex: 'm', years: 16 } }] : []),
    bring: (c, l) => ({ species: 'camel', heads: 1, cost: 0, key: 'animals', act: to => { moveIn(c, l, 'camel', ['m'], to, a => { a.name = 'Major'; a.habit = 0.7; a.bold = 0.75; }, SPECIES.camel.lifespan * 0.7); l.data!.gift = 1; } }),
  },
  game_warden: {
    find: c => STRAYS.filter(id => allowed(c, id) && fenced(c, SPECIES[id]) && (SPECIES[id].heatHardy || !hot(c))).flatMap(id => SEXES.map(sex => ({ data: { species: id, sex, pay: 150, points: 10 } }))),
    bring: (c, l) => { const id = kindOf(l.data?.species); return !id ? '' : { species: id, heads: 1, cost: -n(l, 'pay'), key: 'grants', act: to => { c.state.conservation += n(l, 'points'); moveIn(c, l, id, [l.data!.sex === 'm' ? 'm' : 'f'], to, a => { a.health = 45; a.composure = 35; a.happiness = 50; }); l.data!.gift = 1; } }; },
  },
  rival_swap: {
    find: c => {
      const have = onShow(c), out: Found[] = [];
      for (const y of yards(c)) for (const mine of new Set(y.herd.map(a => a.species))) {
        const kin = y.herd.filter(a => a.species === mine && grown(c, a)), sent = kin.filter(a => !a.sick && !a.pregnant).at(-1);
        if (!sent || kin.length <= SPECIES[mine].groupMin) continue;
        for (const id of SPECIES_IDS) {
          const sp = SPECIES[id], heads = sp.groupMin, worth = heads * sp.cost, share = worth / SPECIES[mine].cost;
          if (sp.group === 'land' && heads <= 2 && share >= 0.6 && share <= 2.2 && !have.has(id) && keepable(c, id)) out.push({ data: { leaving: sent.id, species: id, heads, worth }, vars: { count: count(kin.length), mine: manyOf(SPECIES[mine]), offer: heads > 1 ? `a pair of ${manyOf(sp)}` : withA(oneOf(sp)) } });
        }
      }
      return out;
    },
    bring: (c, l) => {
      const id = kindOf(l.data?.species), gone = c.d.byId.animal(n(l, 'leaving')), heads = clamp(n(l, 'heads'), 1, 2);
      if (!id || !gone) return 'That animal is no longer here.';
      if (gone.escaped || gone.sick) return `${gone.name} is ${gone.sick ? 'ill' : 'loose'}, and cannot travel.`;
      return { species: id, heads, cost: 0, key: 'animals', act: to => { removeAnimal(c, gone.id); moveIn(c, l, id, heads > 1 ? ['m', 'f'] : [gone.sex], to); } };
    },
  },
  no_papers: {
    cash: true, early: 0.5,
    find: c => { const have = onShow(c); return SPECIES_IDS.filter(id => { const sp = SPECIES[id]; return sp.group === 'land' && sp.cost >= 400 && sp.cost <= 2600 && !have.has(id) && keepable(c, id) && sp.cost * 0.4 <= c.state.money; }).flatMap(id => SEXES.map(sex => ({ data: { species: id, sex, list: SPECIES[id].cost, cost: tens(SPECIES[id].cost * 0.4, 100, 1500), fine: tens(SPECIES[id].cost * 0.5, 150, 1500) } }))); },
    bring: (c, l) => {
      const id = kindOf(l.data?.species);
      return !id ? '' : { species: id, heads: 1, cost: n(l, 'cost'), key: 'animals', act: to => {
        const [a] = moveIn(c, l, id, [l.data!.sex === 'm' ? 'm' : 'f'], to);
        if (chance(c.state, RISK)) postOf(c).risk.push({ animal: a.id, fine: n(l, 'fine'), due: c.state.tick + randInt(c.state, 20, 55) * DAY });
      } };
    },
  },
  feed_surplus: {
    cash: true,
    find: c => { const month = monthlyBills(c).feed; return month >= 50 ? [{ data: { cost: tens(month * 1.25, 60, 4000), worth: 2 * tens(month * 1.25, 60, 4000), until: c.state.tick + 90 * DAY } }] : []; },
    deal: (c, l) => ({ cost: n(l, 'cost'), key: 'feed', act: () => { postOf(c).feed = { left: postOf(c).feed.left + n(l, 'worth'), from: c.state.tick, until: n(l, 'until') }; } }),
  },
  garden_crate: {
    cash: true, early: 1.5,
    find: c => yards(c).filter(y => !y.e.tank).flatMap(y => {
      const sp = lead(y), f = facts(c, y.e);
      let cover = 0;
      for (const [id, k] of f.props) if (PROPS[id].kind !== 'rock') cover += PROPS[id].cover * k;
      if (cover / f.tiles > sp.foliage * 0.7) return [];
      return PROP_IDS.map(id => PROPS[id]).filter(p => c.unlocked(p) && p.biomes.includes(sp.biome) && p.kind !== 'rock' && p.kind !== 'garden' && (p.needs ?? 'land') === 'land' && p.size === 1 && p.cover >= 0.35).map(p => {
        const heads = clamp(Math.round((sp.foliage * f.tiles - cover) / p.cover), 8, 16);
        return { data: { plant: p.id, n: heads, cost: tens(heads * p.cost / 2, 30, 600) }, vars: { yard: y.e.name } };
      });
    }),
    deal: (c, l) => stock(c, l, 'plant'),
  },
  fort_panels: {
    cash: true, once: true, early: 1.5,
    find: c => (c.unlocked(BARRIERS.stockade) && !c.scenario.noBarriers?.includes('stockade') && (yards(c).length < 2 || yards(c).some(y => !y.e.tank && openSides(c, y.e) > 1)) ? [{ data: { fence: 'stockade', n: 30, cost: 15 * BARRIERS.stockade.cost } }] : []),
    deal: (c, l) => stock(c, l, 'fence'),
  },
  picnics: {
    find: c => (yards(c).length && crowd(c) >= 40 && season(c) !== 'winter' && quietCounty(c) ? [{ data: { more: stir(c, 35) } }] : []),
    deal: (c, l) => ({ cost: 0, key: 'grants', act: () => talk(c, n(l, 'more'), c.state.tick + 30 * DAY) }),
  },
  bus_stop: {
    find: c => (yards(c).length && crowd(c) >= 50 && quietCounty(c) ? [{ data: { more: stir(c, 15), cost: tens(crowd(c) * 0.03 * stir(c, 15), 60, 400), until: c.state.tick + 90 * DAY } }] : []),
    deal: (c, l) => ({ cost: n(l, 'cost'), key: 'marketing', act: () => talk(c, n(l, 'more'), n(l, 'until')) }),
  },
  department_store: {
    cash: true, early: 0.5,
    find: c => yards(c).flatMap(y => { const a = y.herd.filter(q => { const sp = SPECIES[q.species]; return sp.group === 'land' && !sp.danger && sp.size <= 0.65 && grown(c, q) && !q.sick && !q.pregnant; }).sort((p, q) => q.composure - p.composure || p.id - q.id)[0]; return a ? [{ data: { exhibit: y.e.id, animal: a.id, pay: tens(120 + SPECIES[a.species].cost * 0.4, 150, 500) } }] : []; }),
    deal: (c, l) => { const a = c.d.byId.animal(n(l, 'animal')); return !a || a.escaped || a.sick ? 'That animal is in no state to go anywhere.' : { cost: -n(l, 'pay'), key: 'grants', act: () => { a.composure = 5; a.happiness = Math.max(0, a.happiness - 25); a.habit *= 0.3; a.bold = Math.max(0.02, a.bold - 0.2); } }; },
  },
  peanut_vendor: {
    cash: true,
    find: c => (yards(c).some(y => shown(c, y.e)) && crowd(c) >= 40 ? [{ data: { pay: tens(100 + crowd(c) * 0.5, 120, 800), until: c.state.tick + 60 * DAY } }] : []),
    deal: (c, l) => ({ cost: -n(l, 'pay'), key: 'grants', act: () => { postOf(c).peanuts = n(l, 'until'); } }),
  },
  retired_foreman: {
    once: true,
    find: c => (yards(c).length && c.state.staff.filter(p => p.role === 'groundskeeper').length < 2 ? [{ data: { wage: 70, usual: WAGES.groundskeeper } }] : []),
    deal: (c, l) => ({ cost: 0, key: 'wages', act: () => { const { x, y } = c.state.entrance, p = hireStaff(c, 'groundskeeper', x, y); p.name = 'Emil Haugen'; p.wage = n(l, 'wage'); p.skill = 0.65; } }),
  },

  first_picture: {
    lesson: true, early: 2.5,
    find: c => (yards(c).some(y => y.e.quality >= 65 && shown(c, y.e)) ? [] : [{ data: {} }]),
    test: c => clamp(Math.max(0, ...yards(c).filter(y => shown(c, y.e)).map(y => y.e.quality)) / 65, 0, 1),
  },
  film_club: { lesson: true, early: 2, find: c => yards(c).filter(y => shown(c, y.e) && lookOf(y.e) >= 20).map(y => about(y)), test: (c, l) => { const y = yardOf(c, l); return !y ? null : inPlainView(c, y.e) ? 1 : 0; } },
  pacing_study: { lesson: true, early: 2.5, find: c => yards(c).filter(y => y.calm < 62).map(y => about(y)), test: (c, l) => { const y = yardOf(c, l); return y ? clamp(y.calm / 70, 0, 1) : null; } },
  one_side: {
    lesson: true, early: 2, find: c => { const all = yards(c); return all.length && !all.some(y => oneSided(c, y)) ? [{ data: {} }] : []; },
    test: c => (yards(c).some(y => oneSided(c, y)) ? 1 : 0),
  },
  frightened_child: {
    lesson: true, early: 2, find: c => yards(c).filter(y => !y.e.tank && lead(y).flight >= 2 && touching(c, y.e) > 0 && y.e.tiles.some(t => rimView(c, t) >= 0.5)).map(y => about(y, { near: touching(c, y.e), species: lead(y).id })),
    test: (c, l) => { const y = yardOf(c, l); if (!y) return null; const now = touching(c, y.e); return now ? clamp(1 - now / Math.max(1, n(l, 'near')), 0, 0.95) : shown(c, y.e) ? 1 : 0.95; },
  },
  hiding_place: {
    lesson: true, early: 2, find: c => yards(c).filter(y => !y.e.tank && lead(y).foliage >= 0.1).flatMap(y => { const need = clamp(y.herd.length, 2, 8), have = hides(c, y.e); return have < need ? [{ ...about(y, { need }), vars: { heads: y.herd.length === 1 ? 'one animal' : `${count(y.herd.length)} animals`, places: have < 2 ? `${count(have)} place` : `${count(have)} places` } }] : []; }),
    test: (c, l) => { const y = yardOf(c, l); return y ? clamp(hides(c, y.e) / Math.max(1, n(l, 'need')), 0, 1) : null; },
  },
  viewing_blind: {
    lesson: true,
    find: c => (c.unlocked(BUILDINGS.viewing_blind) && (c.state.freeBuild || c.state.money >= BUILDINGS.viewing_blind.cost) && yards(c).length && !yards(c).some(y => fromBlind(c, y.e)) ? [{ data: {} }] : []),
    test: c => (yards(c).some(y => fromBlind(c, y.e)) ? 1 : 0),
  },
  school_bird: { early: 1.5, find: c => { const have = onShow(c); return BIRDS.some(id => have.has(id)) || !BIRDS.some(id => keepable(c, id)) ? [] : [{ data: {} }]; }, test: c => { const have = onShow(c); return BIRDS.some(id => have.has(id)) ? 1 : 0; } },
  reading_list: {
    find: c => {
      const have = onShow(c), purse = c.state.freeBuild ? Infinity : c.state.money, tanks = c.state.exhibits.some(e => e.tank);
      return SPECIES_IDS.filter(id => { const sp = SPECIES[id]; return !have.has(id) && keepable(c, id) && sp.groupMin * sp.cost + PLAIN_YARD + PER_TILE * (sp.space + sp.spaceEach * (sp.groupMin - 1)) <= purse && (sp.water !== 'aquatic' || tanks); }).map(id => { const sp = SPECIES[id]; return { data: { species: id, n: sp.groupMin, pay: tens(sp.groupMin * sp.cost * 0.2, 150, 900) }, vars: { count: count(sp.groupMin), them: sp.groupMin > 1 ? manyOf(sp) : oneOf(sp) } }; });
    },
    test: (c, l) => { const id = kindOf(l.data?.species); return id ? clamp(c.state.animals.filter(a => a.exhibit && a.species === id).length / Math.max(1, n(l, 'n')), 0, 1) : null; },
  },
  calm_yard: { lesson: true, early: 1.5, find: c => yards(c).filter(y => y.calm >= 45 && y.calm < 86 && shown(c, y.e)).map(y => about(y)), test: (c, l) => { const y = yardOf(c, l); return y ? clamp(y.calm / 80, 0, 1) : null; } },
  learning: { find: c => (yards(c).length > 1 && c.state.tick >= 3 * TICKS_PER_MONTH && booksOf(c.state).learning < 32 ? [{ data: {} }] : []), test: c => clamp(booksOf(c.state).learning / 40, 0, 1) },
  two_benches: { early: 2, find: c => (yards(c).length && shadedBenches(c) < 2 ? [{ data: {} }] : []), test: c => clamp(shadedBenches(c) / 2, 0, 1) },
  litter: { find: c => ((tallied(c).find(o => o.text === 'Litter on the paths')?.count ?? 0) >= 4 ? [{ data: {} }] : []), test: c => (littered(c) ? 0 : 1) },
  worth_the_gas: {
    find: c => { const now = c.state.rating; return yards(c).length && c.state.tick >= 2 * TICKS_PER_MONTH && now >= 22 && now < 78 ? [{ data: { rating: Math.round(now), target: Math.ceil(now) + (now < 52 ? 6 : now < 62 ? 3 : 2) } }] : []; },
    test: (c, l) => clamp(c.state.rating / Math.max(1, n(l, 'target')), 0, 1),
  },
  new_blood: {
    find: c => { const out: Found[] = [], seen = new Set<SpeciesId>(); for (const y of yards(c)) for (const a of y.herd) { const sp = SPECIES[a.species], kin = y.herd.filter(b => b.species === a.species); if (seen.has(sp.id) || sp.release < 10 || !kin.some(b => b.dam || (b.pregnant && b.pregnant <= c.state.tick + 3 * TICKS_PER_MONTH))) continue; seen.add(sp.id); out.push({ data: { species: sp.id, points: Math.round(sp.release * 0.8), pay: tens(sp.cost * 0.3, 150, 700) } }); } return out; },
    test: (c, l) => (kindOf(l.data?.species) ? Math.min(1, n(l, 'gone')) : null),
  },
  cheap_month: {
    cash: true,
    find: c => { const fair = fairPrice(c), price = Math.max(0.25, Math.floor(fair * 0.6 * 20) / 20), off = Math.min(c.state.admission, fair * 1.1) - price; return yards(c).length && crowd(c) >= 60 && off >= 0.25 ? [{ data: { price: cents(price), pay: tens(crowd(c) * off * 0.85, 60, 1500) } }] : []; },
    test: (c, l) => (c.state.admission <= n(l, 'price') + 0.001 ? 1 : 0),
  },
};
const rimView = (c: SimCore, t: number) => { const w = c.state.world, x = tx(w, t), y = ty(w, t), v = w.w * (w.h + 1) + y * (w.w + 1) + x; return Math.max(...[t, t + w.w, v, v + 1].map(e => barrierAt(w, e)?.view ?? 0)); };
const oneSided = (c: SimCore, y: Yard) => y.calm >= 70 && openSides(c, y.e) === 1;
const fromBlind = (c: SimCore, e: Exhibit) => lookouts(c, e).some(v => c.d.byId.building(v.via)?.def === 'viewing_blind');
/** Somebody at the rail can see a resident clearly, and it does not mind. */
const inPlainView = (c: SimCore, e: Exhibit) => lookouts(c, e).slice(0, 6).some(v => sightings(c, v.x, v.y).some(o => o.animal.exhibit === e.id && o.clarity >= 0.35 && o.animal.composure >= 70 && o.animal.act !== 'hide'));
const plantWord = (id: PropId) => { const name = PROPS[id].name.toLowerCase(); return /(grass|bamboo|scrub|bluestem|spinifex)$/.test(name) ? `clumps of ${name}` : name.endsWith('y') ? `${name.slice(0, -1)}ies` : `${name}${/[hsx]$/.test(name) ? 'es' : 's'}`; };
/** People have something to say about the zoo, until a certain tick. */
function talk(c: SimCore, percent: number, until: number): void { postOf(c).buzz.push({ pull: 1 + clamp(percent, 0, 50) / 100, until }); }
/** Goods bought cheap wait in the shed until somebody uses them. */
function stock(c: SimCore, l: Letter, what: 'plant' | 'fence'): Deal | string {
  const id = l.data?.[what], table: object = what === 'plant' ? PROPS : BARRIERS;
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(table, id)) return 'They have gone to somebody else.';
  return { cost: n(l, 'cost'), key: 'construction', act: () => { const shed = postOf(c).shed; shed[id] = (shed[id] ?? 0) + n(l, 'n'); } };
}

/* ------------------------------------------------------------------ writing one */
const PURSE = ['cost', 'pay', 'worth', 'list', 'fine', 'wage', 'usual'];
/** Everything the text of a letter may mention, by the word that stands for it. */
function words(c: SimCore, d: Data, more: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {}, id = kindOf(d.species), a = c.d.byId.animal(Number(d.animal ?? 0)), sp = id ? SPECIES[id] : a && SPECIES[a.species], ex = c.d.byId.exhibit(Number(d.exhibit ?? 0)), gone = c.d.byId.animal(Number(d.leaving ?? 0));
  for (const [k, v] of Object.entries(d)) out[k] = typeof v === 'string' ? v : PURSE.includes(k) ? dollars(v) : k === 'price' ? money(v) : k === 'until' ? dayWord(c, v) : k === 'n' || k === 'need' ? count(v) : String(v);
  if (typeof d.until === 'number') out.date = out.until;
  if (sp) {
    const heads = Number(d.heads ?? 1), him = heads > 1 ? 'them' : HIS[(a?.sex ?? d.sex) === 'm' ? 'm' : 'f'].him;
    Object.assign(out, HIS[(a?.sex ?? d.sex) === 'm' ? 'm' : 'f'], { species: oneOf(sp), plural: manyOf(sp), 'a species': withA(oneOf(sp)), space: String(roomFor(sp, heads)), wall: fenceFor(c, sp)?.name.toLowerCase() ?? 'a strong fence', feed: dollars(sp.foodCost), weather: weather(c, sp, him) });
  }
  if (typeof d.plant === 'string' && Object.prototype.hasOwnProperty.call(PROPS, d.plant)) out.plants = plantWord(d.plant as PropId);
  if (a) out.animal = a.name;
  if (gone) out.leaving = gone.name;
  if (ex) out.yard = ex.name;
  return Object.assign(out, more);
}
const fill = (t: string, w: Record<string, string>) => t.replace(/\{([\w ]+)\}/g, (_, k: string) => w[k] ?? (w[k[0].toLowerCase() + k.slice(1)] !== undefined ? upper(w[k[0].toLowerCase() + k.slice(1)]) : `{${k}}`));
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
const winnings = (l: Pick<Letter, 'data'>): string => { const v = (k: string) => n(l as Letter, k); return listed([v('pay') && dollars(v('pay')), v('buzz') && `about ${v('buzz')} percent more visitors for ${v('busy')} days`, v('points') && `${v('points')} conservation points`, v('study') && `${v('study')} research points`].filter((x): x is string => !!x)); };

export function write(c: SimCore, kind: LetterKind, found: Found): Letter {
  const t = LETTERS[kind], now = c.state.tick, data = t.task ? award(c, t.prize ?? {}, found.data) : { ...found.data }, w = words(c, data, found.vars), ex = c.d.byId.exhibit(Number(data.exhibit ?? 0));
  if (t.task) w.date = dayWord(c, now + t.task.days * DAY);
  const l: Letter = {
    id: c.id(), kind, from: t.from, title: fill(t.title, w), body: fill(t.body, w), sent: now, expires: now + (data.until === undefined ? LIE : STALE), yes: fill(t.yes, w), no: fill(t.no, w),
    gain: t.task ? `${upper(winnings({ data }))}. Missing the date costs a little reputation and no money.` : fill(t.gain ?? '', w), state: 'open', data,
  };
  if (t.task) l.task = { label: fill(t.task.label, w), due: now + t.task.days * DAY, progress: 0 };
  if (ex) { l.at = centre(c.state.world, ex.tiles[ex.tiles.length >> 1]); l.ref = { type: 'exhibit', id: ex.id }; }
  return l;
}

/* ------------------------------------------------------------------ the round */
const postOf = (c: SimCore): Post => (c.state.post ??= freshPost(Math.max(FIRST, c.state.tick + 5 * DAY)));
export const openingPost = (): Post => freshPost(FIRST);
const isKind = (k: string): k is LetterKind => Object.prototype.hasOwnProperty.call(LETTERS, k);
/** Asks for something, as opposed to offering it. An offer that waits for a yard has a date as well. */
const asks = (l: Letter) => isKind(l.kind) && !!LETTERS[l.kind].task;
/** Nobody lived here when the gate opened. */
const newZoo = (c: SimCore) => !c.state.animals.some(a => a.id < (c.state.wild ?? Infinity));

/** Once a day: hand out what has come, see how the promises stand, and wind up what has run its time. */
export function tickLetters(c: SimCore): void {
  const st = c.state, now = st.tick;
  if (now % DAY || st.outcome === 'lost') return;
  const p = postOf(c), all = (st.letters ??= []);
  for (const l of [...all]) if (l.state === 'open') { if (now >= l.expires || moot(c, l)) close(c, l, 'lapsed'); } else if (l.state === 'taken' && !waiting(l)) review(c, l);
  for (const l of inLine(c)) waitOn(c, l);
  p.buzz = p.buzz.filter(b => b.until > now);
  if (p.feed.left && p.feed.until <= now) { c.say('info', `The feed from Orville Tack has turned. ${dollars(p.feed.left)} worth went on the compost.`); p.feed.left = 0; }
  if (p.peanuts) { if (p.peanuts <= now) p.peanuts = 0; else shells(c); }
  askForPapers(c, p);
  if (p.next === FIRST && !all.length && c.state.counters.guestsTotal > 0 && yards(c).length && newZoo(c)) p.next = Math.min(FIRST, now + SETTLE);
  if (now >= p.next) deliver(c, p, all);
}
/** Every letter that would make sense today, and what each could be about. */
export function sensible(c: SimCore): { kind: LetterKind; found: Found[] }[] {
  return LETTER_KINDS.filter(kind => !(c.state.freeBuild && RULES[kind].cash)).map(kind => ({ kind, found: RULES[kind].find(c) })).filter(x => x.found.length > 0);
}
function deliver(c: SimCore, p: Post, all: Letter[]): void {
  const st = c.state, now = st.tick, open = all.filter(l => l.state === 'open'), asked = all.filter(l => asks(l) && (l.state === 'open' || l.state === 'taken')).length, last = all.at(-1), queue = inLine(c).length, term = now < TERM && newZoo(c);
  // An offer that has to wait for a yard to be built does not keep the next letter away.
  const settled = (l: Letter) => { const a = answer(c, l.id, true); return typeof a !== 'string' && !a.waits; }, room = open.length < FULL && open.filter(settled).length < DESK;
  const fresh = (kind: LetterKind) => { const was = p.sent[kind]; return (was === undefined || (!RULES[kind].once && now - was >= REST)) && !(LETTERS[kind].task && asked >= FULL) && !(RULES[kind].bring && queue >= WAITING); };
  const some = room ? sensible(c).filter(x => fresh(x.kind)) : [], offers = some.filter(x => !LETTERS[x.kind].task), wants = some.filter(x => LETTERS[x.kind].task), lessons = wants.filter(x => RULES[x.kind].lesson), first = some.filter(x => x.kind === 'farm_sale');
  // Offers and requests take turns: strictly in the first half year of a new zoo, and after that more often than not.
  const turn = !term ? some : !last ? first : asks(last) ? offers : lessons.length ? lessons : wants;
  const bag = asked >= DESK && offers.length ? offers : turn.length ? turn : some;
  if (!bag.length) { p.next = now + 3 * DAY; return; }
  const weigh = (kind: LetterKind) => (now < 3 * TICKS_PER_MONTH ? RULES[kind].early ?? 1 : 1) * (last && asks(last) === !!LETTERS[kind].task ? 0.5 : 1), weight = bag.map(x => weigh(x.kind));
  let roll = rand(st) * weight.reduce((a, b) => a + b, 0);
  const { kind, found } = bag.find((_, i) => (roll -= weight[i]) < 0) ?? bag[bag.length - 1], before = all.filter(l => l.kind === kind), news = found.filter(f => !before.some(l => l.data?.species === f.data.species && l.data?.exhibit === f.data.exhibit));
  const l = write(c, kind, pick(st, news.length ? news : found));     // people who write again have something else on their minds, if there is anything else
  all.push(l);
  for (let k = 0; all.length > KEEP && k < all.length;) if (all[k].state === 'open' || all[k].state === 'taken') k++; else all.splice(k, 1);
  p.sent[kind] = now;
  // About two weeks apart in the first half year of a new zoo, two or three in the rest of the first year, and less often once the player has a zoo to run.
  p.next = now + (term ? (last ? randInt(st, 11, 16) : randInt(st, 7, 9)) : now < YEAR ? randInt(st, 14, 21) : now < 2 * YEAR ? randInt(st, 35, 55) : randInt(st, 50, 80)) * DAY;
  c.say('info', `A letter from ${l.from}. ${l.title}.`, l.at, l.ref);
  c.emit('letter', { id: l.id, state: 'open' });
}
function close(c: SimCore, l: Letter, state: Letter['state']): void { l.state = state; c.emit('letter', { id: l.id, state }); }
/** What the letter was about has gone. */
function moot(c: SimCore, l: Letter): boolean {
  if (!isKind(l.kind)) return true;
  const d = l.data ?? {}, animal = (v: unknown) => v !== undefined && !c.d.byId.animal(Number(v));
  return animal(d.animal) || animal(d.leaving) || (d.exhibit !== undefined && !yardOf(c, l)) || (d.species !== undefined && !kindOf(d.species));
}

/* ------------------------------------------------------------------ answers and results */
/** What an answer would do, or why it cannot be given today. Nothing is touched until `act` runs. */
export function answer(c: SimCore, id: number, accept: boolean): Deal | string {
  const l = c.state.letters?.find(x => x.id === id);
  if (!l || !isKind(l.kind)) return 'There is no such letter.';
  if (l.state !== 'open') return 'That letter has been answered.';
  if (!accept) return { cost: 0, key: 'grants', act: () => close(c, l, 'declined') };
  if (moot(c, l)) return 'What it was about is no longer here.';
  const t = LETTERS[l.kind], rule = RULES[l.kind];
  if (t.task) return { cost: 0, key: 'grants', act: () => close(c, l, 'taken') };
  if (rule.bring) return invite(c, l);
  const deal = rule.deal?.(c, l);
  return deal && typeof deal !== 'string' ? { ...deal, act: () => finish(c, l, deal.act) } : deal || 'That cannot be done.';
}
/** An offer comes good. */
function finish(c: SimCore, l: Letter, act: () => void): void {
  const leaving = c.d.byId.animal(n(l, 'leaving'))?.name ?? '';   // asked for while there is still somebody to ask about
  act();
  if (l.task) l.task.progress = 1;
  c.say('good', fill(LETTERS[l.kind as LetterKind].done, { ...words(c, l.data ?? {}), leaving }), l.at, l.ref);
  close(c, l, 'done');
}

/* ------------------------------------------------------------------ animals that wait for a yard */
/** Said yes to before there was anywhere to put them. */
const waiting = (l: Letter) => l.state === 'taken' && !!l.task && isKind(l.kind) && !!RULES[l.kind].bring;
/** The ones who are waiting, whoever was promised first in front. */
const inLine = (c: SimCore): Letter[] => (c.state.letters ?? []).filter(waiting).sort((a, b) => a.task!.due - b.task!.due || a.id - b.id);
const comes = (c: SimCore, l: Letter): Guests | string => { const g = RULES[l.kind as LetterKind].bring!(c, l); return typeof g === 'string' ? g || 'That cannot be done.' : allowed(c, g.species) ? g : `The board will not have ${manyOf(SPECIES[g.species])} here.`; };
/** The yards that will be taken tonight by those ahead in the line. */
function spoken(c: SimCore): Set<number> {
  const out = new Set<number>();
  for (const l of inLine(c)) { const g = comes(c, l), to = typeof g === 'string' || c.shortBy(g.cost) ? null : berth(c, g.species, g.heads, out); if (to && 'at' in to) out.add(to.ex.id); }
  return out;
}
/** They come today if there is a yard for them. If there is none, saying yes is a promise to close one. */
function invite(c: SimCore, l: Letter): Deal | string {
  const g = comes(c, l);
  if (typeof g === 'string') return g;
  const { species, heads, cost, key, act } = g, sp = SPECIES[species], to = berth(c, species, heads, spoken(c)), many = heads > 1;
  // What comes in the crate is for building the yard with, so it does not wait.
  const crate = () => { const id = l.data?.fence; if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(BARRIERS, id)) { const { shed } = postOf(c); shed[id] = (shed[id] ?? 0) + Math.floor(clamp(n(l, 'n'), 0, 100)); } };
  if ('at' in to) return { cost, key, reason: `${many ? 'They go' : 'Goes'} into ${to.ex.name}.`, act: () => { crate(); finish(c, l, () => act(to)); } };
  const due = c.state.tick + HOLD, size = roomFor(sp, heads);
  return {
    cost: 0, key, waits: true,
    reason: `${to.why || `Nowhere to put ${many ? 'them' : 'it'} yet.`} ${many ? 'They wait' : 'It waits'} until ${dayWord(c, due)} while you close a yard of about ${size} tiles.${cost > 0 ? ` The ${dollars(cost)} is due when ${many ? 'they come' : 'it comes'}.` : ''}`,
    act: () => { crate(); l.task = { label: `Close an empty yard of about ${size} tiles for ${many ? `a pair of ${manyOf(sp)}` : withA(oneOf(sp))}`, due, progress: to.near }; close(c, l, 'taken'); },
  };
}
/** A day of waiting. */
function waitOn(c: SimCore, l: Letter): void {
  const task = l.task!, g = moot(c, l) ? null : comes(c, l), id = kindOf(l.data?.species);
  if (!g || !id || !allowed(c, id)) { c.say('info', `${l.title}: ${g || 'what it was about has gone, so the matter is dropped.'}`); close(c, l, 'lapsed'); return; }
  const to = berth(c, id, clamp(n(l, 'heads'), 1, 2));
  if ('at' in to && typeof g !== 'string' && !c.shortBy(g.cost)) { finish(c, l, () => g.act(to)); c.book(g.key, -g.cost, to.at.x, to.at.y); return; }
  task.progress = 'at' in to ? 0.95 : to.near;
  if (c.state.tick >= task.due) { c.say('info', fill(LETTERS[l.kind as LetterKind].missed ?? '', words(c, l.data ?? {}))); close(c, l, 'failed'); return; }
  // Somebody built a yard and nobody came. They are told why, once for each yard.
  const snag = 'at' in to ? (typeof g === 'string' ? g : `${to.ex.name} is ready, but the ${dollars(g.cost)} is not there to pay with.`) : to.why, ex = to.ex;
  if (snag && ex && n(l, 'told') !== ex.id) { l.data = { ...l.data, told: ex.id }; c.say('info', `${l.title}: ${snag}`, centre(c.state.world, ex.tiles[ex.tiles.length >> 1]), { type: 'exhibit', id: ex.id }); }
}
/** A day of a request that was taken on. */
function review(c: SimCore, l: Letter): void {
  const kind = l.kind, task = l.task;
  if (!isKind(kind) || !task || moot(c, l)) { c.say('info', `${l.title}: what it was about has gone, so the matter is dropped.`); close(c, l, 'lapsed'); return; }
  const t = LETTERS[kind], share = RULES[kind].test?.(c, l) ?? null;
  if (share === null) { close(c, l, 'lapsed'); return; }
  const hold = t.task?.hold ?? 0, w = words(c, l.data ?? {});
  if (hold) { if (share >= 1) l.data = { ...l.data, held: n(l, 'held') + 1 }; task.progress = Math.min(1, n(l, 'held') / hold); } else task.progress = share;
  if (task.progress >= 1) {
    const st = c.state, { x, y } = st.entrance;
    if (n(l, 'pay')) c.book('grants', n(l, 'pay'), x + 0.5, y + 0.5);
    if (n(l, 'buzz')) talk(c, n(l, 'buzz'), st.tick + n(l, 'busy') * DAY);
    st.conservation += n(l, 'points');
    st.research.progress += n(l, 'study');
    c.say('good', `${fill(t.done, w)} That brings ${winnings(l)}.`, l.at, l.ref);
    close(c, l, 'done');
  } else if (c.state.tick >= task.due) {
    // The public takes a broken promise personally for a month or two.
    const parts = c.state.ratingParts;
    parts.guests = Math.max(0, parts.guests - CHEER);
    c.say('bad', fill(t.missed ?? '', w), l.at, l.ref);
    close(c, l, 'failed');
  }
}
/** An animal born here has gone to a partner zoo. Somebody may have been waiting for it. */
export function noteYoung(c: SimCore, a: Animal): void {
  if (a.dam) for (const l of c.state.letters ?? []) if (l.kind === 'new_blood' && l.state === 'taken' && l.data?.species === a.species) l.data = { ...l.data, gone: 1 };
}

/* ------------------------------------------------------------------ what some of them leave behind */
/** The man with the tray: shells underfoot where people stand to watch, and more to clean up over the fence. */
function shells(c: SimCore): void {
  const w = c.state.world, all = yards(c).filter(y => shown(c, y.e));
  if (!all.length) return;
  for (let k = 0; k < 3; k++) { const t = pick(c.state, lookouts(c, pick(c.state, all).e)).tile; w.litter[t] = Math.min(255, w.litter[t] + 60); }
  for (const { e } of all) e.dirt = Math.min(100, e.dirt + 1);
}
function askForPapers(c: SimCore, p: Post): void {
  for (const r of p.risk.filter(q => q.due <= c.state.tick)) {
    p.risk.splice(p.risk.indexOf(r), 1);
    const a = c.d.byId.animal(r.animal);
    if (!a) continue;
    c.book('upkeep', -r.fine, a.x, a.y);
    c.state.ratingParts.guests = Math.max(0, c.state.ratingParts.guests - CHEER);
    c.say('bad', `The state has asked to see the papers for ${a.name} the ${oneOf(SPECIES[a.species])}. There are none, and the fine is ${dollars(r.fine)}.`, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
  }
}
