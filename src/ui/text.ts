// Numbers and codes turned into words. Everything here is pure, so it can be tested without a page.
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import type { AnimalAct, Biome, Diet, GameState, LedgerKey, Staff, StaffRole, Status, OverlayId, Track, BuildingRole, Rot, GuestGroup } from '../core/types.ts';
import type { Speed } from '../core/game.ts';

const MINUS = '\u2212';
/** Whole dollars with a true minus. */
export function money(n: number): string { const r = Math.round(n); return (r < 0 ? MINUS : '') + '$' + Math.abs(r).toLocaleString('en-US'); }
/** With a plus sign, for changes. */
export const delta = (n: number) => (Math.round(n) > 0 ? '+' : '') + money(n);
/** Prices people pay: 35¢, $1.25. */
export function price(n: number): string {
  if (n < 0) return MINUS + price(-n);
  const c = Math.round(n * 100);
  return c === 0 ? 'Free' : c < 100 ? `${c}¢` : `$${(c / 100).toFixed(2)}`;
}
/** Money in and out, on the ground: +$6.25, \u2212$276. Cents only matter on small change. */
export const change = (n: number) => { const a = Math.abs(n), t = Math.round(a * 100) >= 1000 ? money(a) : price(a); return (n < 0 ? MINUS : '+') + t; };
/** Sums in a till: nothing is $0, not free, and whole dollars go without cents. */
export const cash = (n: number) => Math.round(n * 100) % 100 === 0 || Math.abs(n) >= 1000 ? money(n) : price(n);
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
const FEW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** A small count at the start of a sentence. */
export const Few = (n: number) => FEW[n] ?? num(n);
export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const lower = (s: string) => /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
export { inline } from '../sim/animal-names.ts';
export function join(a: readonly string[], word = 'and'): string { return a.length < 2 ? a[0] ?? '' : a.length === 2 ? `${a[0]} ${word} ${a[1]}` : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`; }

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m: number) => MONTHS[((m % 12) + 12) % 12];
/** Month index since the calendar began (year * 12 + month) to "April 1962". */
export const monthYear = (startMonth: number, startYear: number, elapsed: number) => { const t = startMonth + elapsed; return `${monthName(t)} ${startYear + Math.floor(t / 12)}`; };

/** The day a tick falls on: April 14, 1962, or April 14 when `short`. */
export function dayDate(s: Pick<GameState, 'startMonth' | 'startYear'>, tick: number, short = false): string {
  const [m, y] = monthYear(s.startMonth, s.startYear, Math.floor(tick / TICKS_PER_MONTH)).split(' '), d = 1 + (Math.floor(tick / TICKS_PER_DAY) % DAYS_PER_MONTH);
  return short ? `${m} ${d}` : `${m} ${d}, ${y}`;
}

/** What the zoo says when the post comes. The envelope on the screen says it better. */
export const POST_LINE = /^A letter from /;

export type Mark = 'good' | 'fair' | 'bad';
export const mark = (n: number): Mark => (n >= 70 ? 'good' : n >= 45 ? 'fair' : 'bad');
export const scoreWord = (n: number) => n >= 88 ? 'excellent' : n >= 72 ? 'good' : n >= 55 ? 'fair' : n >= 35 ? 'poor' : 'bad';
export const happyWord = (n: number) => n >= 85 ? 'Thriving' : n >= 68 ? 'Content' : n >= 50 ? 'Getting by' : n >= 35 ? 'Unhappy' : 'Miserable';
export const composureWord = (n: number) => n >= 80 ? 'At ease' : n >= 65 ? 'Settled' : n >= 55 ? 'Watchful' : n >= 35 ? 'Nervous' : 'Frightened';
export const ratingWord = (n: number) => n >= 85 ? 'World class' : n >= 70 ? 'Well regarded' : n >= 50 ? 'Respectable' : n >= 30 ? 'Finding its feet' : 'Little known';
export const boldWord = (n: number) => n >= 0.75 ? 'Fearless' : n >= 0.55 ? 'Bold' : n >= 0.4 ? 'Even-tempered' : n >= 0.22 ? 'Shy' : 'Very shy';
export const skillWord = (n: number) => n >= 0.85 ? 'Master of the job' : n >= 0.6 ? 'Experienced' : n >= 0.3 ? 'Capable' : n >= 0.1 ? 'Learning' : 'New to it';
export const inbreedingWord = (f: number) => f <= 0 ? 'Unrelated parents' : f < 0.06 ? 'Distantly related parents' : f < 0.2 ? 'Half siblings or as close' : 'Full siblings or closer';

export const STATUS: Record<Status, string> = { LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct', DD: 'Too little known', NE: 'Not assessed' };
export const DIET: Record<Diet, string> = { grazer: 'Grazer', browser: 'Browser', omnivore: 'Omnivore', carnivore: 'Meat-eater', piscivore: 'Fish-eater', insectivore: 'Insect-eater', filter: 'Filter feeder' };
export const BIOME: Record<Biome, string> = { savanna: 'Savanna', rainforest: 'Rainforest', temperate: 'Temperate wood', prairie: 'Prairie', boreal: 'Northern forest', alpine: 'Mountain', desert: 'Desert', wetland: 'Wetland', polar: 'Polar', coast: 'Coast', reef: 'Reef', mesozoic: 'Deep time', garden: 'Garden' };
export const TRACK: Record<Track, string> = { husbandry: 'Husbandry', design: 'Design', hospitality: 'Hospitality', marine: 'Marine', deeptime: 'Deep time' };
export const ROLE: Record<StaffRole, { name: string; blurb: string; does: string }> = {
  keeper: { name: 'Keeper', blurb: 'Feeds the animals and cleans the yards. Nothing works without one.', does: 'Feeds and cleans land exhibits' },
  aquarist: { name: 'Aquarist', blurb: 'A keeper in waders. Feeds the tanks and keeps the water clear.', does: 'Feeds tanks and minds the water' },
  vet: { name: 'Veterinarian', blurb: 'Treats the sick, and brings back what gets out.', does: 'Heals, sedates and returns animals' },
  groundskeeper: { name: 'Groundskeeper', blurb: 'Sweeps, empties bins and mends fences before they matter.', does: 'Sweeps, empties bins, repairs fences' },
  educator: { name: 'Educator', blurb: 'Talks at busy exhibits. People learn, stay longer and give.', does: 'Gives talks where the crowds are' },
};
export const SEASON = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' } as const;
export const CLIMATE = { temperate: 'Temperate', continental: 'Continental', arid: 'Arid', tropical: 'Tropical', coastal: 'Coastal' } as const;
export const LEDGER: Record<LedgerKey, string> = { admissions: 'Admissions', food: 'Food and drink', shops: 'Shops', rides: 'Rides', donations: 'Donations', grants: 'Grants', transfers: 'Animal transfers', refunds: 'Refunds', construction: 'Construction', animals: 'Animals bought', wages: 'Wages', feed: 'Feed', upkeep: 'Upkeep', research: 'Research', expeditions: 'Expeditions', interest: 'Loan interest', marketing: 'Advertising', land: 'Land', loan: 'Bank loan' };
export const LEDGER_ORDER: LedgerKey[] = ['admissions', 'food', 'shops', 'rides', 'donations', 'grants', 'transfers', 'refunds', 'wages', 'feed', 'upkeep', 'research', 'marketing', 'expeditions', 'interest', 'construction', 'animals', 'land', 'loan'];
/** `ramp` repeats the colors the renderer lays on the ground, low to high. `ends` names what they mean. */
export const OVERLAY: Record<OverlayId, { name: string; blurb: string; ramp?: string[]; ends?: [string, string] }> = {
  none: { name: 'No overlay', blurb: 'Just the zoo.' },
  exposure: { name: 'Exposure', blurb: 'How hard the crowd presses on an animal standing there.', ramp: ['#0B6E72', '#5FB4B2', '#F4E3C1', '#F58E8C', '#F2476A'], ends: ['Private', 'Mobbed'] },
  cover: { name: 'Cover', blurb: 'How well each tile hides an animal.', ramp: ['#F1EDE4', '#A9C68A', '#3D6B3C'], ends: ['Bare', 'Hidden'] },
  quality: { name: 'Exhibit quality', blurb: 'How well each yard suits the animals in it.', ramp: ['#F2476A', '#F2A65A', '#E9D43A', '#7FB069', '#0B6E72'], ends: ['Poor', 'Good'] },
  litter: { name: 'Litter', blurb: 'Where the wrappers land.', ramp: ['#E9D43A', '#E08A3A', '#8E3B2E'], ends: ['A little', 'Filthy'] },
  scenery: { name: 'Scenery', blurb: 'What visitors enjoy walking past.', ramp: ['#F1EDE4', '#E9D43A', '#0B6E72'], ends: ['Dull', 'Handsome'] },
  barriers: { name: 'Fence condition', blurb: 'Which fences need mending.', ramp: ['#F2476A', '#E9D43A', '#0B6E72'], ends: ['Failing', 'Sound'] },
};
export const SPEEDS: { v: Speed; name: string }[] = [{ v: 0, name: 'Pause' }, { v: 1, name: 'Normal speed' }, { v: 3, name: 'Three times speed' }, { v: 8, name: 'Eight times speed' }];

const ACT: Record<AnimalAct, string> = { idle: 'Standing about', walk: 'Walking', run: 'Running', eat: 'Eating', drink: 'Drinking', sleep: 'Asleep', hide: 'Hiding from the crowd', pace: 'Pacing the fence', swim: 'Swimming', play: 'Playing', social: 'Keeping company', sit: 'Resting', enrich: 'Busy with a toy', court: 'Courting' };
export const actWord = (a: AnimalAct) => ACT[a];
const TASK: Record<Staff['task']['type'], string> = { none: 'Looking for something to do', feed: 'Taking food around', clean: 'Cleaning a yard', heal: 'Treating an animal', repair: 'Mending a fence', sweep: 'Sweeping up', empty: 'Emptying a bin', talk: 'Giving a talk', capture: 'Going after a loose animal', filter: 'Seeing to the water', patrol: 'Walking the rounds' };
export const taskWord = (t: Staff['task']['type']) => TASK[t];
export const groupState: Record<GuestGroup['state'], string> = { arrive: 'Just arrived', walk: 'On the move', view: 'Watching the animals', use: 'Being served', rest: 'Sitting down', wander: 'Wandering', flee: 'Running for the gate', leave: 'Heading home' };
export const guestCount = (n: number) => n === 1 ? 'A visitor on their own' : n === 2 ? 'A party of two' : `A party of ${['three', 'four', 'five'][n - 3] ?? n}`;

export const level = (n: number, words: readonly [string, string, string, string]) => words[n >= 0.75 ? 3 : n >= 0.45 ? 2 : n >= 0.15 ? 1 : 0];
export const viewWords = (v: number) => level(v, ['no view through it', 'glimpses through it', 'a partial view', 'a clear view']);
export const exposeWords = (v: number) => v >= 0.85 ? 'the animal feels all of the crowd' : v >= 0.6 ? 'the animal feels most of the crowd' : v >= 0.4 ? 'takes the edge off the crowd' : v >= 0.15 ? 'the animal barely feels the crowd' : 'the animal feels nobody';
export const strengthWords = (s: number) => s >= 95 ? 'holds anything' : s >= 80 ? 'holds heavy animals' : s >= 60 ? 'holds big cats and apes' : s >= 40 ? 'holds medium animals' : 'holds calm grazers';
export const months = (n: number) => plural(n, 'month');
export const roleWord: Record<BuildingRole, string> = { entrance: 'Entrance', food: 'Food', drink: 'Drink', restroom: 'Comfort', firstaid: 'Comfort', shop: 'Shop', ride: 'Ride', teach: 'Teaching', view: 'Viewing', rest: 'Seating', bin: 'Litter', light: 'Lighting', decor: 'Scenery', staff: 'Service', vet: 'Service', research: 'Service', paleo: 'Service', filter: 'Service', shelter: 'Shelter', enrich: 'Enrichment' };
export const FACING: Record<Rot, string> = { 0: 'south', 1: 'west', 2: 'north', 3: 'east' };

/** Real time ago, for saves. */
export function ago(then: number, now: number): string {
  const s = Math.max(0, (now - then) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${plural(Math.floor(s / 60), 'minute')} ago` : s < 86400 ? `${plural(Math.floor(s / 3600), 'hour')} ago` : `${plural(Math.floor(s / 86400), 'day')} ago`;
}
