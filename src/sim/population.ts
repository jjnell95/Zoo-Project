// The sizes a player asks for, herd by herd. A herd with no size set lives exactly as it always did. One with a size stops
// breeding before it would grow past it, and what is over the size is either listed or, where the player said so, sent to other zoos.
// Nobody the player named, adopted or paired is ever among them, and gaps in a herd are only reported.
import type { Animal, Exhibit, Sim, SpeciesId, StandingPlan } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { bornHere, plannedSpecies } from './adoption.ts';
import { grown, kinship, yearsOld } from './animal-memory.ts';
import { noteTransfer, removeAnimal, transferValue } from './animals.ts';
import { leftBehind } from './herd-plan.ts';
import { noteYoung } from './letters.ts';
import { plannedCounts, roomForSizes } from './suitability.ts';

export const MOST = 99;                 // the largest size that can be asked for
const OLD = 0.85;                       // of a lifetime, and past it nobody breeds
const LATE = 0.6;                      // when a herd that has been waiting for room thinks of who comes after it
const AGAIN = 6 * TICKS_PER_MONTH;      // before the same gaps are brought up again

const own = (id: string): id is SpeciesId => Object.prototype.hasOwnProperty.call(SPECIES, id);
const sized = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MOST;
const table = (v: unknown, ok: (x: unknown) => boolean) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.entries(v).every(([id, x]) => own(id) && ok(x));
export function validStanding(v: unknown): v is StandingPlan {
  if (!v || typeof v !== 'object' || Object.keys(v).length !== 2) return false;
  const p = v as StandingPlan; return sized(p.keep) && (p.extra === 'send' || p.extra === 'ask');
}
export const validPlans = (v: unknown): v is NonNullable<Exhibit['standing']> => table(v, validStanding);
export const validSizes = (v: unknown): v is Partial<Record<SpeciesId, number>> => table(v, sized);
/** The sizes alone, and with everything over them to be asked about. Sending is only ever turned on for one exhibit in one zoo, so no copy of either brings it along. */
export const sizesOf = (e: Exhibit): Partial<Record<SpeciesId, number>> => Object.fromEntries(Object.entries(e.standing ?? {}).map(([id, p]) => [id, p.keep]));
export const askingFor = (sizes: Partial<Record<SpeciesId, number>>): NonNullable<Exhibit['standing']> => Object.fromEntries(Object.entries(sizes).map(([id, keep]) => [id, { keep, extra: 'ask' as const }]));

/* ------------------------------------------------------------------ not too many */
const herdOf = (s: Sim, exhibit: number, id: SpeciesId) => s.d.animalsIn(exhibit).filter(a => a.species === id);
const expected = (herd: readonly Animal[]) => herd.reduce((n, a) => n + (a.pregnant ? SPECIES[a.species].litter[1] : 0), 0);
/** Is there no room for a pair and its largest litter under this size? */
const cramped = (id: SpeciesId, keep: number) => 2 + SPECIES[id].litter[1] > keep;
/** Has a herd reached its size, or would another family at its largest take it past? Those on the way count at their largest too, and so
 *  do those who got out. A size too small for any litter would end the herd, so while it is short of its size and nobody in it is young any more, it may have one all the same. */
export function herdFull(s: Sim, exhibit: number, id: SpeciesId): boolean {
  const plan = s.d.byId.exhibit(exhibit)?.standing?.[id]; if (!plan) return false;
  const herd = s.state.animals.filter(a => a.species === id && (a.exhibit === exhibit || a.escaped && !a.exhibit && a.home === exhibit)), n = herd.length + expected(herd);
  if (n >= plan.keep) return true;
  if (cramped(id, plan.keep) && herd.every(a => !a.pregnant && yearsOld(s, a) >= SPECIES[id].lifespan * LATE)) return false;
  return n + SPECIES[id].litter[1] > plan.keep;
}

/* ------------------------------------------------------------------ the extras */
/** Somebody the player chose for something: by name, as one of a pair, for a show, or in a letter. */
function spokenFor(s: Sim, a: Animal): boolean {
  return !!a.named || !!a.breedWith || s.state.buildings.some(b => b.program?.cast.includes(a.id)) ||
    !!s.state.letters?.some(l => (l.state === 'open' || l.state === 'taken') && (l.data?.animal === a.id || l.data?.mate === a.id));
}
const mayGo = (s: Sim, a: Animal) => !a.escaped && !a.sick && !a.pregnant && a.health >= 50 && bornHere(a) && grown(s, a) && !spokenFor(s, a) && !leftBehind(s, [a]).length;
/** Who would leave a herd that is over its size, the first to go first: those most closely related to all the others. The last one of
 *  either sex who can still breed stays, unless one animal is all that was asked for. Sorting this out takes a while, so it is left alone for herds within their size. */
export function extrasOf(s: Sim, e: Exhibit, id: SpeciesId, keep: number): Animal[] {
  const herd = herdOf(s, e.id, id).sort((a, b) => a.id - b.id), out: Animal[] = []; if (herd.length <= keep) return out;
  const may = new Set(herd.filter(a => mayGo(s, a))); if (!may.size) return out;
  const kin = new Map(herd.map(a => [a, 0])), bond = new Map<string, number>(), left = new Set(herd);
  herd.forEach((a, i) => { for (const b of herd.slice(i + 1)) { const k = kinship(s, a.id, b.id); bond.set(`${a.id},${b.id}`, k); kin.set(a, kin.get(a)! + k); kin.set(b, kin.get(b)! + k); } });
  const breeds = (a: Animal) => grown(s, a) && yearsOld(s, a) < SPECIES[id].lifespan * OLD;
  while (left.size > keep) {
    const last = (a: Animal) => keep > 1 && breeds(a) && ![...left].some(b => b !== a && b.sex === a.sex && breeds(b));
    const next = [...left].filter(a => may.has(a) && !last(a)).sort((a, b) => kin.get(b)! - kin.get(a)! || b.id - a.id)[0]; if (!next) break;
    left.delete(next); out.push(next);
    for (const b of left) kin.set(b, kin.get(b)! - (bond.get(b.id < next.id ? `${b.id},${next.id}` : `${next.id},${b.id}`) ?? 0));
  }
  return out;
}
export interface Extras { exhibit: Exhibit; species: SpeciesId; extra: StandingPlan['extra']; animals: Animal[] }
const planned = (s: Sim) => s.state.exhibits.flatMap(e => (e.standing ? (Object.keys(e.standing) as SpeciesId[]).sort().map(id => ({ e, id, plan: e.standing![id]! })) : []));
/** One list for the whole zoo of who could go. Looking at it moves nobody. */
export function extras(s: Sim, which?: StandingPlan['extra']): Extras[] {
  return planned(s).filter(p => !which || p.plan.extra === which).map(({ e, id, plan }) => ({ exhibit: e, species: id, extra: plan.extra, animals: extrasOf(s, e, id, plan.keep) })).filter(x => x.animals.length > 0);
}
/** The papers for one animal that goes to another zoo. The fee, and taking it off the map, are left to whoever sends it. */
export function signOver(s: Sim, a: Animal, points: number): void { s.state.conservation += points; s.state.counters.transfers++; noteTransfer(s, a.species); noteYoung(s, a); }

/* ------------------------------------------------------------------ what is missing */
export type Gap = 'empty' | 'male' | 'female' | 'old' | 'litter';
/** Why a herd with a size will not carry on by itself. `litter`: a pair and its largest litter come to more than its size, so it breeds only late in life. */
export function gapsOf(s: Sim, e: Exhibit, id: SpeciesId, keep = e.standing?.[id]?.keep): Gap[] {
  const herd = herdOf(s, e.id, id); if (!keep) return [];
  if (!herd.length) return ['empty'];
  if (keep < 2) return [];
  const out: Gap[] = [];
  if (!herd.some(a => a.sex === 'm')) out.push('male');
  if (!herd.some(a => a.sex === 'f')) out.push('female');
  if (herd.every(a => !a.pregnant && yearsOld(s, a) >= SPECIES[id].lifespan * OLD)) out.push('old');
  if (cramped(id, keep)) out.push('litter');
  return out;
}
export interface Herd { exhibit: Exhibit; species: SpeciesId; young: number; adults: number; old: number; expecting: number; plan?: StandingPlan; gaps: Gap[] }
/** Every kind in every exhibit, with those that have a size and nobody left. */
export function herds(s: Sim): Herd[] {
  return s.state.exhibits.flatMap(e => {
    const all = s.d.animalsIn(e.id), ids = [...new Set([...all.map(a => a.species), ...Object.keys(e.standing ?? {}) as SpeciesId[]])];
    return ids.map(id => {
      const l = all.filter(a => a.species === id), young = l.filter(a => !grown(s, a)).length, old = l.filter(a => yearsOld(s, a) >= SPECIES[id].lifespan * OLD).length;
      return { exhibit: e, species: id, young, adults: l.length - young - old, old, expecting: l.filter(a => a.pregnant).length, plan: e.standing?.[id], gaps: gapsOf(s, e, id) };
    });
  });
}
/** How closely a herd is related, as the average over every two in it. 0: nobody to anybody. A quarter: like brothers and sisters. */
export function relatedness(s: Sim, exhibit: number, id: SpeciesId): number {
  const l = herdOf(s, exhibit, id); let sum = 0;
  for (let i = 0; i < l.length; i++) for (let k = 0; k < i; k++) sum += kinship(s, l[i].id, l[k].id);
  return l.length > 1 ? sum * 2 / (l.length * (l.length - 1)) : 0;
}

/* ------------------------------------------------------------------ suggestions */
export interface Size { exhibit: number; species: SpeciesId; plan: StandingPlan | null }
/** A size for every herd that has none: as many as like to live together and have room, and no fewer than are there for good. Sizes the
 *  player set stay. What is over is asked about, unless the player has just said to send it. */
export function suggestSizes(s: Sim, extra: StandingPlan['extra'] = 'ask'): Size[] {
  return s.state.exhibits.flatMap(e => {
    const all = s.d.animalsIn(e.id), sizes = new Map<SpeciesId, number>(), open: { id: SpeciesId; most: number }[] = []; if (!all.length) return [];
    for (const [id, n] of plannedCounts(e)) if (!all.some(a => a.species === id)) sizes.set(id, n);
    for (const id of new Set(all.map(a => a.species))) {
      const set = e.standing?.[id], herd = all.filter(a => a.species === id), sp = SPECIES[id]; if (set) { sizes.set(id, set.keep); continue; }
      // Those who will never be on the list, and one of either sex, however small the exhibit.
      const stay = herd.filter(a => !bornHere(a) || spokenFor(s, a)), sexes = (['m', 'f'] as const).filter(x => herd.some(a => a.sex === x) && !stay.some(a => a.sex === x));
      const least = Math.min(MOST, Math.max(sp.groupMin, stay.length + sexes.length));
      sizes.set(id, least); open.push({ id, most: Math.max(least, sp.groupMax) });
    }
    // Kinds that share an exhibit take turns, so that no herd takes all the room.
    for (let grew = true; grew;) {
      grew = false;
      for (const { id, most } of open) {
        const n = sizes.get(id)!; if (n >= most) continue;
        sizes.set(id, n + 1); if (roomForSizes(sizes) <= e.tiles.length) grew = true; else sizes.set(id, n);
      }
    }
    return open.map(({ id }) => ({ exhibit: e.id, species: id, plan: { keep: sizes.get(id)!, extra } }));
  });
}

/** Set, change or clear sizes in several exhibits at once. A string back is why not. */
export function standingChange(s: Sim, list: readonly Size[]): Map<number, Exhibit['standing']> | string {
  if (!Array.isArray(list) || !list.length) return 'Choose a herd first.';
  const out = new Map<number, Exhibit['standing']>(), seen = new Set<string>(); let changed = false;
  for (const q of list) {
    const e = s.d.byId.exhibit(q?.exhibit), id = q?.species, key = `${q?.exhibit},${id}`;
    if (!e) return 'That exhibit is not there any more.';
    if (typeof id !== 'string' || !own(id) || seen.has(key)) return 'Choose each herd once.';
    if (q.plan !== null && !validStanding(q.plan)) return `Choose a herd size from 1 to ${MOST}.`;
    const now = e.standing?.[id]; seen.add(key);
    if (q.plan && !now && !herdOf(s, e.id, id).length && !plannedSpecies(e).includes(id)) return `There are no ${SPECIES[id].plural.toLowerCase()} in ${e.name}.`;
    if (now?.keep === q.plan?.keep && now?.extra === q.plan?.extra) continue;
    const next = { ...(out.has(e.id) ? out.get(e.id) : e.standing) }; changed = true;
    if (q.plan) next[id] = { keep: q.plan.keep, extra: q.plan.extra }; else delete next[id];
    out.set(e.id, Object.keys(next).length ? next : undefined);
  }
  return changed ? out : 'The herd sizes are set that way already.';
}

/* ------------------------------------------------------------------ once a month */
const some = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}.` : '');
/** Send those who may go, list the others and say it all in one line. Without a size set anywhere this does nothing at all. */
export function herdMonth(s: Sim): void {
  const all = planned(s); if (!all.length) return;
  let sent = 0, fees = 0, points = 0, spare = 0;
  for (const x of extras(s)) {
    if (x.extra === 'ask') { spare += x.animals.length; continue; }
    for (const a of x.animals) { const v = transferValue(s, a); signOver(s, a, v.points); removeAnimal(s, a.id); sent++; fees += v.fee; points += v.points; }
  }
  if (fees) s.book('transfers', fees);
  const gaps = all.map(p => gapsOf(s, p.e, p.id)), n = (g: Gap) => gaps.filter(l => l.includes(g)).length, earned = Math.round(points);
  const text = [
    sent ? `${sent === 1 ? '1 animal born here found a home at another zoo' : `${sent} animals born here found homes at other zoos`}${earned ? `, for ${earned} conservation point${earned === 1 ? '' : 's'}` : ''}.` : '',
    some(spare, 'animal is over the size you set and could go to another zoo', 'animals are over the sizes you set and could go to other zoos'),
    some(n('male'), 'herd has no male', 'herds have no male'), some(n('female'), 'herd has no female', 'herds have no female'),
    some(n('old'), 'herd is too old to breed', 'herds are too old to breed'), some(n('empty'), 'herd has no animals left', 'herds have no animals left'),
  ].filter(Boolean).join(' ');
  if (!text || !sent && s.state.messages.some(m => m.desk === 'herds' && m.text === text && s.state.tick - m.tick < AGAIN)) return;
  s.say(sent ? 'good' : 'info', text, undefined, undefined, undefined, 'herds');
}
