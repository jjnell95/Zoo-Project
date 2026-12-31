// What a party of guests carries around beyond the core contract, and what the zoo remembers of their opinions.
// Plain data, saved with the rest. A save without it still plays: parties simply start their visit afresh.
import type { BuildingDef, BuildingId, GuestComment, GuestGroup, GuestNeed, Sim, SpeciesId } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { recordLoss, type Cost, type Loss } from './guest-feedback.ts';
import { note } from './guest-day.ts';
import { type About, type Cause, type Tone, gripeOf, phrase, subject, summary, toneOf, voiceOf } from './guest-thoughts.ts';

export const STAMPS = ['land', 'marine', 'prehistoric', 'meal', 'ride', 'discovery', 'gift'] as const;
export type Stamp = typeof STAMPS[number];
export const PASSPORT_REWARD = 3;
export const stampCount = (g: GuestGroup) => g.visit?.stamps?.length ?? 0;
export const ACT_ON: Record<GuestNeed, number> = { bladder: 38, thirst: 46, hunger: 44, energy: 54 };

export interface Visit {
  losses?:Loss[];                // total points lost per cause, plus most recent location
  refused?:true;                 // ticket declined, no exit survey
  headingOut?:true;              // return to the gate after a comfort stop
  breaks?:number;                // bounded number of short breaks on long exits
  mapStop?:number;               // first exhibit recommended on admission
  aviary?:import('../core/aviary.ts').BirdVisit; // only while admitted to a supervised route
  passage?:number;              // exhibit ID, negative when entering at the far end
  passageAt?:number;            // tick of entry, so a crossing belongs to the same monthly report
  portrait?: SpeciesId;         // the print chosen at the wildlife studio
  ranger?: true;                // earned the three-sighting pin
  bottle?: number;              // drinking water still in a refillable bottle
  cooledUntil?: number;         // tick the effect of walking through a mister wears off
  sunhat?: boolean;             // purchased for the outing
  umbrella?: boolean;
  aisle?: { venue:number; entered:number; leaving?:number; seats:number[] }; // staged walk from the doorway
  gliders?: number[]; // one reserved seat or viewing place per family member
  railUsers?: number; // members admitted to a wildlife deck when only part of the group pays
  along?: number;               // times this stop has moved along the rail to where somebody shows
  ticket?: { start:number; count:number; price:number }; // show reservation, payable after the last act
  appointment?: number;         // published event start during a walk to the venue
  feeding?: number;             // scheduled start of the talk being attended
  stamps?: { mark: Stamp; source: SpeciesId | BuildingId }[];  // first encounter of each kind, in order
  at: number;                    // path tile they are on, or last were
  parties: number;               // how many like families this one stands for when the zoo is busy
  plan: number;                  // tick by which they mean to be back at the gate
  fed?: boolean;                 // has thought about a bite to eat before going
  sx: number; sy: number;        // where to stand once the walk is done, -1 for nowhere special
  off: boolean;                  // crossing open ground because the path is gone
  line: number;                  // tick they joined a line, 0 when not in one
  slot: number; via: number;     // place at a view spot, lookout they are inside
  best: number; seen: SpeciesId[]; looked: number;   // this stop: clearest look so far, species noticed, tick of the last look
  shown: number; looks: number;  // and how good the looks were on average, 0..1, with something off for fear
  meal?: boolean;                // takeout in hand, still looking for a table
  missed?: { need: GuestNeed; tick: number };
  snack: number;                 // tick the wrapper is finished with, 0 for none
  pause: number;                 // tick a short halt ends
  plain: number;                 // steps since the last pleasant stretch
  spoke: number; told: string[]; // last remark, and subjects already covered
  shun: [number, number][];      // buildings not worth another try, and until which tick
  gripe: string; hurt: number;   // what spoiled the day most, and by how much
  scared: number;                // tick of the last scare
}
/** One line of the reports panel. n holds pairs: [five-day period, families]. */
export interface Tally { text: string; tone: Tone; n: [number, number][] }
declare module '../core/types.ts' {
  interface GuestGroup { visit?: Visit }
  interface Exhibit { look?: number }              // how good a look the last visitors got at a resident, 0..100
  /** `refused`: people who read the price at the gate this month and went home. */
  interface GameState { arrivals?: number; opinions?: Record<string, Tally>; refused?: number }
}

const PERIOD = 100, PERIODS = TICKS_PER_MONTH / PERIOD + 1;
const QUIET = 45;                // ticks between two remarks from the same party
export const MAX_TOLD = 500; // shared with the save reader

/** Ticks people set aside for a day out, the walk back to the gate included, by how many exhibits there are to see. */
export const outing = (exhibits: number) =>
  105 + 48 * Math.min(10, exhibits) + 12 * Math.min(32, Math.max(0, exhibits - 10));
/** `walk`: ticks a day in this zoo adds for the way to its far side and back. */
export const freshVisit = (s: Sim, g: GuestGroup, at: number, exhibits: number, walk = 0): Visit => ({
  at, parties: 1, plan: s.state.tick + Math.floor((outing(exhibits) + walk) * (0.8 + 0.4 * hash2(g.id, 7))), sx: -1, sy: -1, off: false, line: 0, slot: 0, via: 0, best: 0, shown: 0, looks: 0, seen: [], looked: 0,
  snack: 0, pause: 0, plain: 0, spoke: -QUIET, told: [], shun: [], gripe: '', hurt: 0, scared: 0,
});

export const FOR_GOOD = 1e9;
export const shuns = (s: Sim, v: Visit, building: number) => v.shun.some(e => e[0] === building && e[1] > s.state.tick);
export function shun(s: Sim, v: Visit, building: number, ticks: number): void {
  v.shun = v.shun.filter(e => e[0] !== building && e[1] > s.state.tick);
  v.shun.push([building, s.state.tick + ticks]);
}

/** Good news lifts a gloomy party more than a happy one, and the other way round, so mood settles instead of sticking to the ends. */
export function feel(g: GuestGroup, d: number, reason?:Cost): void {
  const before=g.mood;
  g.mood += d > 0 ? d * Math.min(1, Math.max(0.12, (100 - g.mood) / 45)) : d * Math.min(1, Math.max(0.2, g.mood / 40));
  g.mood = Math.min(100, Math.max(0, g.mood));
  if (reason && before>g.mood) recordLoss(g,reason,before-g.mood);
}

function count(s: Sim, key: string, text: string, tone: Tone, families: number): void {
  const all = (s.state.opinions ??= {}), now = Math.floor(s.state.tick / PERIOD), t = (all[key] ??= { text, tone, n: [] });
  t.text = text;               // exhibits get renamed
  const last = t.n[t.n.length - 1];
  if (last && last[0] === now) last[1] += families; else t.n.push([now, families]);
}

/** Small, bounded histories. Repeated sightings bring the same line to
 *  the front instead of burying other guests' feedback. */
function remember(subject: { comments?: GuestComment[] } | undefined, line: GuestComment): void {
  if (!subject) return;
  const list = subject.comments ??= [];
  const old = list.findIndex(c => c.text === line.text && c.animal === line.animal && c.exhibit === line.exhibit);
  if (old !== -1) list.splice(old, 1);
  list.unshift(line);
  if (list.length > 8) list.pop();
}

/** A party notices something. The report counts it once per party. It is said aloud when they have been quiet for a while, or `aloud` insists. */
export function remark(s: Sim, g: GuestGroup, v: Visit, cause: Cause, about: About = {}, weight = 0, aloud:boolean|'report' = false): void {
  const key = subject(cause, about), known = v.told.includes(key), tone = toneOf(cause);
  // A report entry needs a receipt for this party. At the save limit
  // guests can still speak, but cannot add an untrackable vote.
  if (!known && v.told.length < MAX_TOLD) {
    v.told.push(key);
    count(s, key, summary(s, cause, about), tone, v.parties);
  }
  // Preserve their farewell and the same random sequence when recording
  // a missed stop that doesn't warrant another spoken complaint.
  if(aloud==='report')return;
  const gripe = weight > 0 ? gripeOf(s, cause, about) : null;
  if (gripe && weight > v.hurt) { v.hurt = weight; v.gripe = gripe; }
  if (!aloud && (known || s.state.tick - v.spoke < QUIET)) return;
  v.spoke = s.state.tick;
  g.thought = phrase(s, cause, voiceOf(s, g), about); g.thoughtTone = tone;
  const line: GuestComment = { tick: v.spoke, guest: g.id, name: g.name, tone, text: g.thought, animal: about.animal ?? 0, exhibit: about.exhibit ?? 0 };
  remember(g, line);
  if (line.animal) remember(s.d.byId.animal(line.animal), line);
  if (line.exhibit) remember(s.d.byId.exhibit(line.exhibit), line);
  s.emit('thought', { group: g.id, tone, text: g.thought });
}

/** A stamp comes from a sighting or a finished visit, never just walking past the entrance. */
export function attractionStamp(def: BuildingDef): Stamp | undefined {
  if (def.onPath) return;
  switch (def.role) {
    case 'food': case 'drink': return 'meal';
    case 'ride': case 'show': return 'ride';
    case 'house': case 'teach': case 'view': return 'discovery';
    case 'shop': return 'gift';
  }
}
export function stamp(s: Sim, g: GuestGroup, v: Visit, mark: Stamp, source: SpeciesId | BuildingId): void {
  const earned = v.stamps ??= [];
  if (earned.some(e => e.mark === mark)) return;
  earned.push({ mark, source });
  if (earned.length === PASSPORT_REWARD || earned.length === STAMPS.length) {
    const full = earned.length === STAMPS.length;
    if (!full) {
      const c = s.state.counters;
      c.explorerBadges = (c.explorerBadges ?? 0) + v.parties;
    }
    feel(g, full ? 12 : 6);
    note(s, g, v, full ? 'passport' : 'badge');
    remark(s, g, v, full ? 'fullPassport' : 'passport');
  }
}

/** Drop remarks older than a month. */
export function forgetOpinions(s: Sim): void {
  const all = s.state.opinions, oldest = Math.floor(s.state.tick / PERIOD) - PERIODS + 1;
  if (!all) return;
  for (const key of Object.keys(all)) {
    all[key].n = all[key].n.filter(p => p[0] >= oldest);
    if (!all[key].n.length) delete all[key];
  }
}
/** Most common remarks of the last month, including families that have since gone home. */
export function tallied(s: Sim): { text: string; tone: Tone; count: number }[] {
  const oldest = Math.floor(s.state.tick / PERIOD) - PERIODS + 1, out: { text: string; tone: Tone; count: number }[] = [];
  for (const t of Object.values(s.state.opinions ?? {})) {
    let n = 0;
    for (const [period, families] of t.n) if (period >= oldest) n += families;
    if (n) out.push({ text: t.text, tone: t.tone, count: n });
  }
  return out.sort((a, b) => b.count - a.count || (a.text < b.text ? -1 : 1));
}
