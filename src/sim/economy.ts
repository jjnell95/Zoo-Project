// Money, visitors at the gate, reputation, research and the calendar.
import type { Exhibit, GameState, Ledger, LedgerKey, MonthStat, Sim, SpeciesId } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BARRIERS, BUILDINGS, DIGS, PATHS, PROPS, RESEARCH, SPECIES } from '../content/index.ts';
import { rand } from '../core/rng.ts';
import { animalMonth } from './animals.ts';
import { HIDE_BELOW } from './animal-mind.ts';
import { oneOf } from './animal-names.ts';
import { immerse, type DerivedCore } from './derive.ts';
import { calmAdvice } from './exposure.ts';
import { checkGoals, checkRuin } from './goals.ts';
import { entranceTile, FAR, field, viewSpots } from './paths.ts';
import { booksOf, buzzOf, cents, dollars, freshPull, type Demand } from './sim-core.ts';
export { goalProgress } from './goals.ts';

export const MARKETING_COST = [0, 120, 300, 700] as const, MARKETING_PULL = [1, 1.12, 1.25, 1.4] as const;
export const RESEARCH_COST = [0, 250, 600, 1200] as const, RESEARCH_POINTS = [0, 10, 22, 40] as const;
export const RATING_WEIGHTS = { welfare: 0.3, variety: 0.25, guests: 0.25, grounds: 0.1, mission: 0.1 } as const;
const INTEREST = 0.01;                     // a month
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const NODE = new Map(RESEARCH.map(n => [n.id, n]));

/* ------------------------------------------------------------------ calendar */
/** month is 0..11, January first. day is 1..30. */
export function calendar(s: Sim): { year: number; month: number; day: number; monthsElapsed: number } {
  const { tick, startMonth, startYear } = s.state, monthsElapsed = Math.floor(tick / TICKS_PER_MONTH), m = startMonth + monthsElapsed;
  return { year: startYear + Math.floor(m / 12), month: m % 12, day: 1 + Math.floor((tick % TICKS_PER_MONTH) / TICKS_PER_DAY), monthsElapsed };
}
/** "June 12", for the day a tick falls on. */
export function dayWord(s: Sim, tick: number): string {
  const m = s.state.startMonth + Math.floor(tick / TICKS_PER_MONTH);
  return `${MONTHS[m % 12]} ${1 + Math.floor((tick % TICKS_PER_MONTH) / TICKS_PER_DAY)}`;
}
type Season = 'winter' | 'spring' | 'summer' | 'autumn';
const seasonOf = (month: number): Season => (month === 11 || month < 2 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn');
export const season = (s: Sim): Season => seasonOf(calendar(s).month);

/* ------------------------------------------------------------------ demand */
const CROWDS: Record<GameState['climate'], Record<Season, number>> = {
  temperate: { winter: 0.7, spring: 1, summer: 1.25, autumn: 0.95 }, continental: { winter: 0.6, spring: 1, summer: 1.25, autumn: 0.92 },
  arid: { winter: 1.12, spring: 1.05, summer: 0.8, autumn: 1.03 }, tropical: { winter: 1.05, spring: 1, summer: 0.95, autumn: 1 }, coastal: { winter: 0.75, spring: 1, summer: 1.3, autumn: 0.95 },
};
const CURIOUS = 0.8;                       // parties a day that look in on a zoo with nothing to show
/** Parties a day that a collection brings to an ordinary zoo. Each new species adds, and adds a little less than the one before. */
const collection = (pull: number) => Math.max(CURIOUS, 2.9 * pull ** 0.6);
/** What a reputation does to that: 1 at a rating of 50, just over half at 30, 1.7 at 80. However bad it gets, a quarter still come to look. */
const repute = (rating: number) => Math.max(0.25, (rating / 50) ** 1.15);
const WELL_KEPT = 75;                       // exhibit quality at which a species draws all it can
const POOR_LOOK = 14;                       // how good a look at an exhibit is hardly worth the stop
const WELL_SEEN = 40;                       // and how good a look people have to get at it
/** How good a look visitors have been getting at the residents of an exhibit. Until somebody has been, it gets the benefit of the doubt. */
export const lookOf = (e: Exhibit): number => e.look ?? WELL_SEEN;
/** What the zoo has to show. A species counts once, in the best yard that somebody can walk to and see it from. A poor yard takes something
 *  off, and so does a short herd: one zebra in a pen is not the sight that five on grass are. `pull` adds up popularity, with a
 *  crowd-puller near 1. So does a poor look at them: nobody recommends a thicket, or animals with their backs to the fence. */
function onShow(s: Sim): { kinds: number; pull: number } {
  const herds = new Map<string, { id: SpeciesId; yard: number; n: number }>(), best = new Map<SpeciesId, number>(), part = (share: number, least = 0.4) => least + (1 - least) * Math.min(1, share);
  for (const a of s.state.animals) {
    if (!a.exhibit) continue;
    const key = `${a.exhibit}/${a.species}`, h = herds.get(key);
    if (h) h.n++; else herds.set(key, { id: a.species, yard: a.exhibit, n: 1 });
  }
  const steps = field(s, entranceTile(s));
  for (const { id, yard, n } of herds.values()) {
    if (!SPECIES[id] || !viewSpots(s, yard).some(t => steps[t] < FAR)) continue;
    const e = s.d.byId.exhibit(yard), worth = e ? part(e.quality / WELL_KEPT) * part(lookOf(e) / WELL_SEEN, 0.25) * part(n / SPECIES[id].groupMin) : 0;
    if (worth > (best.get(id) ?? 0)) best.set(id, worth);
  }
  let kinds = 0, pull = 0;
  for (const [id, worth] of best) { kinds += worth; pull += worth * SPECIES[id].popularity / 100; }
  return { kinds, pull };
}

/** The admission price guests consider fair today. */
export const fairPrice = (s: Sim): number => cents(0.8 + s.state.rating / 50 + 0.05 * Math.min(12, onShow(s).kinds));
/** Share of would-be visitors who still come at a price. 1 when it is fair, a little more when it is a bargain, and falling away
 *  gently at first past fair, so charging a few cents over costs little. At double the price about a third still turn up, and some
 *  of those turn round at the gate (guests.ts), so the gate takes most at about the fair price. */
export function priceFactor(price: number, fair: number): number {
  const r = price / Math.max(0.25, fair);
  return r <= 1 ? 1 + 0.25 * (1 - r) : Math.exp(-0.6 * (r - 1) - 0.45 * (r - 1) ** 2);
}
/** The separate reasons people come, multiplied together by arrivalRate. */
export function demand(s: Sim): Demand {
  const st = s.state;
  return {
    show: collection(onShow(s).pull), rating: repute(st.rating), open: st.buildings.some(b => b.def === 'entrance' && !b.open) ? 0 : 1, price: priceFactor(st.admission, fairPrice(s)), season: CROWDS[st.climate][season(s)],
    marketing: MARKETING_PULL[st.marketing], members: st.research.done.includes('members') ? 1.15 : 1, press: buzzOf(st),
  };
}
/** Guest groups arriving per day right now. A closed gate lets nobody in, and a zoo without animals gets only the curious. */
export const arrivalRate = (s: Sim): number => Object.values(demand(s)).reduce((a: number, b: number) => a * b, 1);

/* ------------------------------------------------------------------ rating */
const ease = (points: number, scale: number) => 100 * (1 - Math.exp(-Math.max(0, points) / scale));
/** What each part of the rating is heading for. */
function ratingTarget(s: Sim): GameState['ratingParts'] {
  const st = s.state, w = st.world, k = booksOf(st), byYard = new Map<number, { sum: number; n: number }>();
  let sum = 0, worst = 100;
  for (const a of st.animals) { sum += a.happiness; const y = byYard.get(a.exhibit) ?? { sum: 0, n: 0 }; y.sum += a.happiness; y.n++; byYard.set(a.exhibit, y); }
  for (const y of byYard.values()) worst = Math.min(worst, y.sum / y.n);
  let look = 0, tiles = 0, filthy = 0;
  for (let i = 0; i < w.path.length; i++) if (w.path[i]) { tiles++; look += s.d.scenery[i]; if (w.litter[i] > 90) filthy++; }
  return {
    welfare: st.animals.length ? 0.75 * (sum / st.animals.length) + 0.25 * worst : 0,
    variety: ease(onShow(s).pull, 4),
    guests: k.mood,
    grounds: tiles ? Math.max(0, ease(look / tiles, 10) - (50 * filthy) / tiles) : 0,
    mission: 0.55 * k.learning + 0.45 * ease(st.conservation, 500),
  };
}
function setRating(st: GameState, pace: number, to: GameState['ratingParts']): void {
  const p = st.ratingParts;
  let total = 0;
  for (const key of PARTS) { p[key] += (to[key] - p[key]) * pace; total += p[key] * RATING_WEIGHTS[key]; }
  st.rating = Math.min(100, Math.max(0, total));
}
/** Judge a new zoo on what it opens with. */
export const openingRating = (s: Sim): void => setRating(s.state, 1, ratingTarget(s));

const REPUTATION = 0.022;                  // share of the gap a rating closes in a day: half in a month, nearly all in half a year
const WELL_TAUGHT = 50;                    // learning a visitor goes home with that counts as full marks
/** Ask everybody how the day is going, and the ones on their way out what they learned. The last impression is the one that gets about. */
function surveyGuests(s: Sim): void {
  const st = s.state, k = booksOf(st);
  let mood = 0, heads = 0, votes = 0, learned = 0, leaving = 0;
  for (const g of st.guests) {
    const n = g.members.length * (g.visit?.parties ?? 1);
    const say = g.state === 'leave' ? 8 * n : n;
    mood += g.mood * say; votes += say; heads += n;
    if (g.state === 'leave') { learned += Math.min(1, g.learning / WELL_TAUGHT) * n; leaving += n; }
  }
  // A handful of people is not a trend, so small numbers move the figures slowly.
  if (heads) { k.mood += (mood / votes - k.mood) * Math.min(0.12, heads / 150); k.moodSum += mood / votes; k.moodDays++; }
  if (leaving) k.learning += ((100 * learned) / leaving - k.learning) * Math.min(0.06, leaving / 250);
}

/* ------------------------------------------------------------------ bills */
export interface Bills { wages: number; upkeep: number; feed: number; research: number; marketing: number; interest: number; total: number }
/** What a month costs at the present size. */
export function monthlyBills(s: Sim): Bills {
  const st = s.state, sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const b = {
    wages: sum(st.staff.map(p => p.wage)), upkeep: sum(st.buildings.map(x => BUILDINGS[x.def].upkeep)), feed: sum(st.animals.map(a => SPECIES[a.species]?.foodCost ?? 0)),
    research: st.research.active ? RESEARCH_COST[st.research.budget] : 0, marketing: MARKETING_COST[st.marketing], interest: st.loan * INTEREST,
  };
  return { ...b, total: sum(Object.values(b)) };
}
const BILLS = ['wages', 'upkeep', 'research', 'marketing', 'interest'] as const;

/* ------------------------------------------------------------------ research and digs */
const GOODS = [BUILDINGS, BARRIERS, PATHS, PROPS] as Record<string, { name: string; research?: string }>[];
const list = (names: string[]) => (names.length > 5 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);

function study(s: Sim): void {
  const r = s.state.research, labs = s.state.buildings.filter(b => BUILDINGS[b.def].role === 'research' && b.open).length;
  const next = () => { r.active = null; while (r.queue.length && !r.active) { const n = r.queue.shift()!; if (NODE.has(n) && !r.done.includes(n)) r.active = n; } };
  if (r.active && (!NODE.has(r.active) || r.done.includes(r.active))) next();
  if (!r.active) return;
  r.progress += (RESEARCH_POINTS[r.budget] / DAYS_PER_MONTH) * (1 + 0.25 * labs);
  const node = NODE.get(r.active)!;
  if (r.progress < node.cost) return;
  r.progress -= node.cost; r.done.push(node.id);
  if (node.id === 'immersion') immerse(s.state, s.d as DerivedCore);
  const opened = [...Object.values(SPECIES).filter(d => d.research === node.id).map(oneOf), ...GOODS.flatMap(t => Object.values(t)).filter(d => d.research === node.id).map(d => d.name.toLowerCase())];
  next();
  s.say('good', `Research finished: ${node.name}. ${opened.length ? `Now available: ${list(opened)}.` : node.blurb}`);
  s.emit('unlock', { node: node.id });
  if (!r.active && r.budget) s.say('info', 'The research staff have nothing to work on. No money is spent until they do.');
}
function digs(s: Sim): void {
  const st = s.state;
  for (const e of st.expeditions.filter(x => x.endsAt <= st.tick)) {
    st.expeditions.splice(st.expeditions.indexOf(e), 1);
    const site = DIGS.find(d => d.id === e.site), found: Partial<Record<SpeciesId, number>> = {}, words: string[] = [];
    if (!site) continue;
    for (const [id, average] of Object.entries(site.yields) as [SpeciesId, number][]) {
      const was = st.fossils[id] ?? 0, now = Math.min(100, was + Math.round(average * (0.65 + 0.7 * rand(st))));
      if (now === was) continue;
      found[id] = now - was; st.fossils[id] = now;
      words.push(now >= 100 ? `${oneOf(SPECIES[id])} is complete` : `${oneOf(SPECIES[id])} is at ${now}%`);
    }
    s.say(words.length ? 'good' : 'info', words.length ? `Crates are in from ${site.name}. The ${list(words)}.` : `The team is back from ${site.name} with nothing the laboratory did not already have.`);
    s.emit('expedition', { site: site.id, found });
  }
}

/* ------------------------------------------------------------------ the month end */
const PART_WORDS = { welfare: 'how the animals are doing', variety: 'the range of species', guests: 'visitors\' moods', grounds: 'the state of the grounds', mission: 'teaching and conservation work' } as const;
const BILL_WORDS: Partial<Record<LedgerKey, string>> = { construction: 'construction', animals: 'buying animals', wages: 'wages', feed: 'feed', upkeep: 'upkeep', research: 'research', expeditions: 'expeditions', interest: 'loan interest', marketing: 'advertising' };

const KINDS = ['show', 'rating', 'price', 'season', 'marketing', 'members', 'press', 'open'] as const, PARTS = ['welfare', 'variety', 'guests', 'grounds', 'mission'] as const;
type Parts = GameState['ratingParts'];
/** The rating part that did most to push the rating the way it went. */
const mover = (now: Parts, was: Parts, way: number) => PARTS.reduce((a, b) => ((now[b] - was[b]) * RATING_WEIGHTS[b] * way > (now[a] - was[a]) * RATING_WEIGHTS[a] * way ? b : a));

/** Why attendance moved the way it did: whichever cause shifted most from one month to the next, or null when chance did more than any of them.
 *  `ratio` is this month's visitors over last month's. `month` is the one that has just ended. */
function attendanceCause(s: Sim, now: Demand, was: Demand, ratio: number, month: number): string | null {
  const up = ratio > 1, way = up ? 1 : -1, shift = (k: typeof KINDS[number]) => Math.log(Math.max(0.01, now[k]) / Math.max(0.01, was[k])) * way;
  const top = KINDS.reduce((a, b) => (shift(b) > shift(a) ? b : a)), when = seasonOf(month), luck = Math.log(ratio) * way - KINDS.reduce((n, k) => n + shift(k), 0);
  if (shift(top) < 0.02 || shift(top) < luck) return null;
  if (top === 'open') return up ? 'The gate was open for more of the month.' : 'The gate was shut for part of the month.';
  if (top === 'show') return up ? 'There is more worth seeing than there was.' : 'There is less worth seeing than there was.';
  if (top === 'season') return up ? `${when[0].toUpperCase()}${when.slice(1)} is a better time for a day out.` : `${when[0].toUpperCase()}${when.slice(1)} keeps people at home.`;
  if (top === 'price') return up ? 'The gate price looks fairer than it did.' : `The gate price is more than people think fair, which is about ${dollars(fairPrice(s))}.`;
  if (top === 'marketing') return up ? 'The advertising is bringing them in.' : 'There is less advertising than there was.';
  if (top === 'press') return up ? 'People have been reading and talking about the zoo.' : 'People have stopped talking about the zoo and gone back to the weather.';
  if (top === 'members') return 'The members\' society is filling the walks.';
  const parts = booksOf(s.state).parts, about = parts ? PART_WORDS[mover(s.state.ratingParts, parts, up ? 1 : -1)] : 'the place';
  return up ? `Word is getting around about ${about}.` : `Word is getting around about ${about}, and it is not kind.`;
}
/** One line on the month: whatever changed most, and why. */
function summary(s: Sim, m: MonthStat, last: MonthStat | undefined, pull: Demand): { tone: 'good' | 'bad' | 'info'; text: string } {
  const k = booksOf(s.state), net = m.income - m.expense, people = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'visitor' : 'visitors'}`;
  const quiet = { size: 0.12, tone: 'info' as const, text: `${people(m.guests)}, and ${Math.abs(net) < 1 ? 'as much spent as taken' : `${dollars(Math.round(Math.abs(net)))} more ${net > 0 ? 'taken than spent' : 'spent than taken'}`}.` };
  if (!last) return { ...quiet, text: `The first month is done. ${quiet.text}` };
  const news: { size: number; tone: 'good' | 'bad' | 'info'; text: string }[] = [quiet];
  const dg = m.guests - last.guests;
  if (dg && k.demand) {
    // A good or bad week is only worth a line when nothing else happened.
    const share = Math.abs(dg) / Math.max(60, last.guests), cause = attendanceCause(s, pull, k.demand, Math.max(1, m.guests) / Math.max(1, last.guests), (s.state.startMonth + m.month) % 12);
    news.push({ size: cause ? share : share / 3, tone: dg > 0 ? 'good' : 'bad', text: `Attendance ${dg > 0 ? 'rose' : 'fell'} by ${Math.abs(dg).toLocaleString('en-US')} to ${m.guests.toLocaleString('en-US')}. ${cause ?? (dg > 0 ? 'Mostly luck with the weather.' : 'Mostly bad luck with the weather.')}` });
  }
  const dr = m.rating - last.rating;
  if (k.parts && Math.abs(dr) >= 1) {
    const top = mover(s.state.ratingParts, k.parts, Math.sign(dr));
    news.push({ size: Math.abs(dr) / 14, tone: dr > 0 ? 'good' : 'bad', text: `The rating ${dr > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(dr))} to ${Math.round(m.rating)}, mostly on ${PART_WORDS[top]}.` });
  }
  const dh = m.animalHappiness - last.animalHappiness;
  if (Math.abs(dh) >= 2 && last.animalHappiness > 0 && s.state.animals.length) {
    const yards = s.state.exhibits.map(e => { const l = s.d.animalsIn(e.id); return { e, v: l.length ? l.reduce((a, b) => a + b.happiness, 0) / l.length : -1 }; }).filter(y => y.v >= 0).sort((a, b) => (dh > 0 ? b.v - a.v : a.v - b.v));
    news.push({ size: Math.abs(dh) / 14, tone: dh > 0 ? 'good' : 'bad', text: `Animal happiness ${dh > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(dh))} to ${Math.round(m.animalHappiness)}.${yards.length > 1 ? ` ${yards[0].e.name} is ${dh > 0 ? 'doing best' : 'worst off'}.` : yards.length ? '' : ' None of them has a yard to live in.'}` });
  }
  const running = net - (m.ledger.construction ?? 0) - (m.ledger.animals ?? 0);
  if (net < 0) {
    const bill = (Object.entries(m.ledger) as [LedgerKey, number][]).filter(([key, v]) => v < 0 && key !== 'loan').sort((a, b) => a[1] - b[1])[0];
    news.push({ size: running < 0 ? Math.min(1, -running / 1200) : Math.min(0.5, -net / 8000), tone: running < 0 ? 'bad' : 'info', text: `${dollars(-net)} more went out than came in. The largest bill was ${BILL_WORDS[bill[0]] ?? 'sundries'}, at ${dollars(-bill[1])}.` });
  }
  return news.reduce((a, b) => (b.size > a.size ? b : a));
}

declare module '../core/types.ts' { interface Exhibit { toldLook?: number } }   // tick of the last word about how little visitors see here
/** One line about the yard people get least out of, and why. The same yard is not brought up again for half a year. */
function noteLooks(s: Sim): void {
  const now = s.state.tick, bad = s.state.exhibits.filter(e => e.viewers >= 30 && lookOf(e) < POOR_LOOK && now - (e.toldLook ?? -Infinity) >= 6 * TICKS_PER_MONTH).sort((a, b) => lookOf(a) - lookOf(b))[0];
  const nervous = bad && s.d.animalsIn(bad.id).sort((a, b) => a.composure - b.composure)[0];
  if (!nervous) return;
  bad.toldLook = now;
  const why = nervous.composure < HIDE_BELOW ? `They are too frightened to be seen. ${calmAdvice(s, nervous)}` : 'Thin the planting on the side people stand, bring the back fence closer, or build a viewing blind.';
  s.say('info', `${bad.viewers.toLocaleString('en-US')} people stopped at ${bad.name} this month and most saw next to nothing. ${why}`, undefined, { type: 'exhibit', id: bad.id });
}
function closeMonth(s: Sim): void {
  const st = s.state, k = booksOf(st);
  for (const key of BILLS) { s.book(key, -k.due[key]); k.due[key] = 0; }
  animalMonth(s);
  // Borrowed money is neither earned nor spent. It has its own line in the ledger, which adds up to the change in cash.
  const values = Object.entries(st.ledger).filter(([key]) => key !== 'loan').map(([, v]) => v), mean = (f: (a: GameState['animals'][number]) => number) => (st.animals.length ? st.animals.reduce((n, a) => n + f(a), 0) / st.animals.length : 0);
  const month = st.tick / TICKS_PER_MONTH - 1, last = st.history[st.history.length - 1];
  const stat: MonthStat = {
    month, money: st.money, guests: st.counters.guestsThisMonth, rating: st.rating, animalHappiness: mean(a => a.happiness), composure: mean(a => a.composure),
    guestHappiness: k.moodDays ? k.moodSum / k.moodDays : k.mood, income: cents(values.reduce((a, v) => a + Math.max(0, v), 0)), expense: cents(values.reduce((a, v) => a + Math.max(0, -v), 0)),
    ledger: { ...st.ledger }, births: st.counters.births - k.births, deaths: st.counters.deaths - k.deaths,
  };
  st.history.push(stat);
  if (st.history.length > 240) st.history.shift();
  const pull = { ...k.pull.sum }, days = Math.max(1, k.pull.days);
  for (const f of KINDS) pull[f] = k.pull.days ? pull[f] / days : demand(s)[f];
  // Those who came as far as the gate and turned round belong to the price as well.
  if (st.refused) pull.price *= stat.guests / (stat.guests + st.refused);
  const line = summary(s, stat, last, pull);
  s.say(line.tone, `${MONTHS[(st.startMonth + month) % 12]}: ${line.text}`);
  // Reputation raises what a ticket is worth, and nothing else on the screen says so.
  const fair = Math.round(fairPrice(s) * 20) / 20;
  if (month % 3 === 1 && st.animals.length && st.admission < fair * 0.85) s.say('info', `Visitors pay ${dollars(st.admission)} at the gate. For the zoo as it is now, most would think ${dollars(fair)} fair.`);

  noteLooks(s);
  st.ledger = {} as Ledger;
  st.counters.guestsLastMonth = st.counters.guestsThisMonth; st.counters.guestsThisMonth = 0; st.refused = 0;
  for (const b of st.buildings) { b.incomeLast = b.income; b.income = 0; }
  for (const e of st.exhibits) { e.donationsLast = e.donations; e.donations = 0; e.viewersLast = e.viewers; e.viewers = 0; }
  for (const p of st.staff) p.done = 0;
  k.moodSum = 0; k.moodDays = 0; k.births = st.counters.births; k.deaths = st.counters.deaths;
  k.demand = pull; k.pull = freshPull(); k.parts = { ...st.ratingParts };
  if (calendar(s).month === 0) grant(s);
  s.emit('month', stat);
}
/** Each January the state pays for what the zoo has taught and what it has bred for other zoos. */
function grant(s: Sim): void {
  const st = s.state, k = booksOf(st), bred = Math.round(Math.max(0, st.conservation - k.grantBase) * 6 / 10) * 10, taught = Math.round(Math.max(0, k.learning - 15) * 20 / 10) * 10;
  k.grantBase = st.conservation;
  if (bred + taught <= 0) return;
  s.book('grants', bred + taught, st.entrance.x + 0.5, st.entrance.y + 0.5);
  s.say('good', bred && taught ? `The state grant is in: ${dollars(taught)} for teaching and ${dollars(bred)} for breeding work.` : `The state grant is in: ${dollars(bred + taught)} for ${bred ? 'breeding work' : 'teaching'}.`);
}
function watchTheTill(s: Sim): void {
  const st = s.state, k = booksOf(st);
  if (st.freeBuild) return;
  const red = st.money < 0;
  if (red && !k.red) s.say('bad', `The account is overdrawn by ${dollars(-st.money)}. The bank loses patience at $2,000.`);
  k.red = red;
  const month = Math.floor(st.tick / TICKS_PER_MONTH), last = st.history[st.history.length - 1], bills = monthlyBills(s).total;
  // Low cash only matters when a normal month will not refill it.
  if (red || k.warned === month || !last || st.money >= bills * 0.8 || last.income >= bills) return;
  k.warned = month;
  s.say('bad', `Cash is down to ${dollars(st.money)} and the monthly bills run to about ${dollars(bills)}. Last month took ${dollars(last.income)}.`);
}

/** Called every tick by sim.step: daily and monthly book-keeping, rating, research, expeditions, goals. */
export function tickEconomy(s: Sim): void {
  const st = s.state;
  if (st.tick % TICKS_PER_DAY) return;
  const k = booksOf(st), bills = monthlyBills(s);
  for (const key of BILLS) k.due[key] += bills[key] / DAYS_PER_MONTH;
  surveyGuests(s);
  setRating(st, REPUTATION, ratingTarget(s));
  study(s);
  digs(s);
  const monthEnd = st.tick % TICKS_PER_MONTH === 0;
  if (monthEnd) closeMonth(s);
  // Counted after the close, so the first day of a month belongs to that month.
  const today = demand(s);
  for (const f of KINDS) k.pull.sum[f] += today[f];
  k.pull.days++;
  watchTheTill(s);
  checkGoals(s);
  if (monthEnd) checkRuin(s);
}
