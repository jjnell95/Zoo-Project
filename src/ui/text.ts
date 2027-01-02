import { walksOnBed } from '../core/marine.ts';
import { waterfowl } from '../core/waterfowl.ts';
// Numbers and codes turned into words. Everything here is pure, so it can be tested without a page.
import { SPECIES } from '../content/index.ts';
import { RATIONS, rationFor } from '../content/rations.ts';
import { ROCK_BASKERS, SNAKES } from '../core/wildlife.ts';
import type { Animal, SpeciesId, AnimalAct, Biome, Diet, LedgerKey, Staff, StaffRole, Status, OverlayId, Track, BuildingRole, Rot, GuestGroup } from '../core/types.ts';
import type { Speed } from '../core/game.ts';

import * as M from '../core/money.ts';
const MINUS = '\u2212';
/** Whole dollars with a true minus. */
export const money = M.money;
/** With a plus sign, for changes. */
export const delta = (n: number) => (Math.round(n * 10) > 0 ? '+' : '') + money(n);
/** Prices people pay: $3.50, $12.50. */
export const price = (n: number): string => (Math.round(n * 1000) === 0 ? 'Free' : M.price(n));
/** Money in and out, on the ground: +$62.50, \u2212$276. */
export const change = (n: number) => { const a = Math.abs(n); return (n < 0 ? MINUS : '+') + M.cash(a); };
/** Sums in a till: nothing is $0, not free, and whole dollars go without cents. */
export const cash = M.cash;
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
const FEW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** A small count at the start of a sentence. */
export const Few = (n: number) => FEW[n] ?? num(n);
export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const lower = (s: string) => /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
export { inline } from '../sim/animal-names.ts';
export function join(a: readonly string[], word = 'and'): string { return a.length < 2 ? a[0] ?? '' : a.length === 2 ? `${a[0]} ${word} ${a[1]}` : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`; }

export { MONTHS, monthName, monthYear, monthShort, dayDate } from '../core/dates.ts';

/** What the zoo says when an offer or a request comes in. The offer itself is in the same list, with its buttons. */
export const POST_LINE = /^(A letter|A message|An offer|A request|New message) from /;

export type Mark = 'good' | 'fair' | 'bad';
export const mark = (n: number): Mark => (n >= 70 ? 'good' : n >= 45 ? 'fair' : 'bad');
export const scoreWord = (n: number) => n >= 88 ? 'excellent' : n >= 72 ? 'good' : n >= 55 ? 'fair' : n >= 35 ? 'poor' : 'bad';
export const happyWord = (n: number) => n >= 85 ? 'Very happy' : n >= 68 ? 'Happy' : n >= 50 ? 'Okay' : n >= 35 ? 'Unhappy' : 'Miserable';

export const ratingWord = (n: number) => n >= 85 ? 'World famous' : n >= 70 ? 'A great zoo' : n >= 50 ? 'A good zoo' : n >= 30 ? 'Off to a start' : 'Hardly anybody knows it yet';
export const boldWord = (n: number) => n >= 0.75 ? 'Fearless' : n >= 0.55 ? 'Bold' : n >= 0.4 ? 'Easygoing' : n >= 0.22 ? 'Shy' : 'Very shy';
export const skillWord = (n: number) => n >= 0.85 ? 'Expert' : n >= 0.6 ? 'Experienced' : n >= 0.3 ? 'Good at it' : n >= 0.1 ? 'Learning' : 'Brand new';
export const inbreedingWord = (f: number) => f <= 0 ? 'The parents are not related' : f < 0.06 ? 'The parents are distant relatives' : f < 0.2 ? 'The parents are close relatives' : 'The parents are brother and sister, or as close as that';

export const STATUS: Record<Status, string> = { LC: 'Doing fine', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct', DD: 'Too little is known', NE: 'Not yet studied', MYTH:'Folklore' };
export const DIET: Record<Diet, string> = { grazer: 'Grass', browser: 'Leaves', omnivore: 'A bit of everything', carnivore: 'Meat', piscivore: 'Fish', insectivore: 'Insects', filter: 'Tiny shrimp and plankton' };
export const BIOME: Record<Biome, string> = { savanna: 'Savanna', rainforest: 'Rainforest', temperate: 'Forest', prairie: 'Grassland', boreal: 'Northern forest', alpine: 'Mountains', desert: 'Desert', wetland: 'Wetland', polar: 'Polar', coast: 'Coast', reef: 'Coral reef', mesozoic: 'Prehistoric', garden: 'Garden' };
export const TRACK: Record<Track, string> = { husbandry: 'Animals', design: 'Exhibits', hospitality: 'Guests', marine: 'Ocean', deeptime: 'Dinosaurs' };
export const NEED_FILTER = { hunger: 'hungry', thirst: 'thirsty', energy: 'tired', bladder: 'restroom' } as const;
export const ROLE: Record<StaffRole, { name: string; blurb: string; does: string }> = {
  keeper: { name: 'Zookeeper', blurb: 'Feeds the animals and cleans their exhibits. Every zoo needs one.', does: 'Feeds animals, cleans exhibits' },
  paleontologist: { name: 'Paleontologist', blurb: 'Prepares samples at the dinosaur lab for 25% more fossil material per dig. Between digs, watches prehistoric animals from the paths and writes field notes for guests.', does: 'Studies prehistoric animals and prepares fossils' },
  aquarist: { name: 'Marine biologist', blurb: 'Feeds aquarium animals and dives to clean tanks. Choose Send diver at a tank for an underwater inspection.', does: 'Dives, feeds and maintains aquariums' },
  vet: { name: 'Veterinarian', blurb: 'Heals sick animals, and catches the ones that get out.', does: 'Heals sick animals, catches escapes' },
  groundskeeper: { name: 'Maintenance worker', blurb: 'Sweeps up trash, empties the cans and fixes fences.', does: 'Sweeps, empties trash, fixes fences' },
  educator: { name: 'Tour guide', blurb: 'Gives talks at busy exhibits. Guests learn more, smile more and donate more.', does: 'Gives talks at busy exhibits' },
};
export const SEASON = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Fall' } as const;
export const CLIMATE = { temperate: 'Temperate', continental: 'Continental', arid: 'Arid', tropical: 'Tropical', coastal: 'Coastal' } as const;
export const LEDGER: Record<LedgerKey, string> = { admissions: 'Admission', food: 'Food and drinks', shops: 'Gift shops', rides: 'Rides and shows', donations: 'Donations', grants: 'Prizes and grants', transfers: 'Animals sent to zoos', refunds: 'Refunds', construction: 'Building', animals: 'Animals adopted', wages: 'Staff wages', feed: 'Animal food', upkeep: 'Upkeep', research: 'Research', expeditions: 'Dinosaur digs', interest: 'Loan interest', marketing: 'Advertising', land: 'Land', loan: 'Bank loan' };
export const LEDGER_ORDER: LedgerKey[] = ['admissions', 'food', 'shops', 'rides', 'donations', 'grants', 'transfers', 'refunds', 'wages', 'feed', 'upkeep', 'research', 'marketing', 'expeditions', 'interest', 'construction', 'animals', 'land', 'loan'];
/** `ramp` repeats the colors the renderer lays on the ground, low to high. `ends` names what they mean. `blocked` are colors off the ramp, each for one thing that is in the way. */
export const OVERLAY: Record<OverlayId, { name: string; blurb: string; ramp?: string[]; ends?: [string, string]; blocked?: [string, string][] }> = {
  none: { name: 'Plain view', blurb: 'Just the zoo.' },
  quality: { name: 'Happy exhibits', blurb: 'How well each exhibit suits its animals.', ramp: ['#E8432E', '#F2A65A', '#F7C531', '#7FB069', '#1C7F96'], ends: ['Poor', 'Great'] },
  views: { name: 'Views', blurb: 'What guests can see from the paths. Click an exhibit to check just that one.', ramp: ['#F1EDE4', '#8FC1BF', '#1C7F96'], ends: ['A peek', 'Great'], blocked: [['#F7C531', 'Plants or buildings'], ['#5A2312', 'Fence']] },
  litter: { name: 'Trash', blurb: 'Where trash is piling up.', ramp: ['#F7C531', '#E08A3A', '#8E3B2E'], ends: ['A little', 'A lot'] },
  scenery: { name: 'Pretty places', blurb: 'What guests enjoy walking past.', ramp: ['#F1EDE4', '#E9D43A', '#0B6E72'], ends: ['Plain', 'Pretty'] },
  barriers: { name: 'Fence repairs', blurb: 'Which fences need fixing.', ramp: ['#E8432E', '#F7C531', '#1C7F96'], ends: ['Broken', 'Like new'] },
  cover: { name: 'Hiding places', blurb: 'Where a shy animal can get out of sight.', ramp: ['#F1EDE4', '#A9C68A', '#3D6B3C'], ends: ['Open', 'Hidden'] },
  exposure: { name: 'Crowds', blurb: 'Where shy animals feel the guests are too close.', ramp: ['#1C7F96', '#5FB4B2', '#F4E3C1', '#F58E8C', '#E8432E'], ends: ['Quiet', 'Crowded'] },
};
export const SPEEDS: { v: Speed; name: string }[] = [{ v: 0, name: 'Pause' }, { v: 1, name: 'Normal speed' }, { v: 3, name: 'Fast' }, { v: 8, name: 'Very fast' }];

const ACT: Record<AnimalAct, string> = { fish: 'Fishing at the bank', fly: 'Flying', perch: 'Perched on a branch', idle: 'Standing around', walk: 'Walking', run: 'Running', eat: 'Eating', drink: 'Drinking', sleep: 'Sleeping', hide: 'Hiding', pace: 'Pacing along the fence', swim: 'Swimming', play: 'Playing', social: 'Being with friends', sit: 'Resting', enrich: 'Playing with a toy', roar: 'Making some noise', roll: 'Rolling around', groom: 'Grooming', rear: 'Standing up tall', show: 'Performing', court: 'Showing off', climb: 'Climbing', swing: 'Swinging along the ropes' };
export function actWord(a: AnimalAct, species?: SpeciesId, onRock = false): string {
  if (a === 'idle' && species && SPECIES[species].water === 'aquatic') return 'At rest';
  if (a === 'sit' && onRock && species && ROCK_BASKERS.has(species)) return 'Basking on a rock';
  if (species && SNAKES.has(species)) {
    if (a === 'walk' || a === 'run') return 'Slithering';
    if (a === 'sleep' || a === 'sit') return 'Coiled up';
    if (a === 'roar') return species === 'rattlesnake' ? 'Rattling' : species === 'king_cobra' ? 'Spreading its hood' : 'Hissing';
  }
  if (a === 'sit') {
    if(species==='clownfish')return 'Sheltering by an anemone';
    if(species==='anglerfish')return 'Fishing with a glowing lure';
    if(species==='frogfish')return 'Wiggling a lure';
    if(species==='axolotl'||species==='giant_salamander')return 'Resting among the plants';
    if (species === 'seahorse') return 'Holding on to a plant';
    if (species === 'wobbegong') return 'Lying in ambush';
    if (species === 'moray') return 'Waiting on the reef';
    if (species === 'leafy_seadragon') return 'Hiding among the plants';
  }
  if (a === 'swim') {
    if(species==='painted_stork'||species==='red_crowned_crane'||species==='sandhill_crane'||species==='crowned_crane'||species==='chilean_flamingo'||species==='flamingo'||species==='shoebill'||species==='scarlet_ibis')return 'Wading';
    if(species&&waterfowl(species))return 'Gliding on the water';
    if (species === 'platypus') return 'Searching the bottom for food';
    if (species === 'leafy_seadragon') return 'Drifting like seaweed';
  }
  if((species==='axolotl'||species==='giant_salamander')&&a==='walk')return 'Walking along the bottom';
  if(species==='frogfish'&&a==='walk')return 'Walking on fins';
  if ((species==='pelican'||species==='australian_pelican'||species==='brown_pelican'||species==='blue_footed_booby') && a === 'rear') return 'Drying its wings';
  if (species === 'eurypterus' && a === 'swim') return 'Paddling off the bottom';
  if (species && (walksOnBed(species) || species === 'eurypterus') && a === 'walk') return 'Walking on the seabed';
  if (species === 'snowshoe_hare' && (a === 'walk' || a === 'run')) return 'Hopping';
  if (a === 'swing' && (species === 'binturong'||species==='tree_kangaroo')) return 'Balancing on the rope';
  if (a === 'swing' && (species === 'golden_lion_tamarin'||species==='lion_tailed_macaque'||species==='proboscis_monkey'||species==='golden_snub_nosed_monkey')) return 'Running along the ropes';
  if (a === 'swing' && species === 'two_toed_sloth') return 'Going somewhere, slowly';
  if (a === 'roar') {
    if(species==='crowned_pigeon')return 'Cooing';
    if(species==='bali_myna')return 'Whistling';
    if(species==='proboscis_monkey')return 'Honking to the troop';
    if(species==='quokka'||species==='tree_kangaroo')return 'Clucking';
    if(species==='irish_elk')return 'Bugling';
    if(species==='elasmotherium')return 'Snorting';
    if(species==='bowhead_whale')return 'Singing';
    if(species==='bobcat')return 'Yowling';
    if(species==='golden_snub_nosed_monkey')return 'Calling to the troop';
    if(species==='red_crowned_crane')return 'Trumpeting';
    if(species==='sika_deer')return 'Whistling';
    if(species==='tanuki')return 'Mewing';
    if(species==='gambels_quail')return 'Calling the covey';
    if(species==='numbat'||species==='jackrabbit'||species==='ringtail')return 'Squeaking';
    if(species==='fossa')return 'Growling';
    if(species==='black_howler')return 'Howling to the troop';
    if(species==='tufted_capuchin')return 'Chattering';
    if(species==='humboldt_penguin')return 'Calling across the colony';
    if(species==='lowland_tapir')return 'Whistling';
    if(species==='quetzalcoatlus')return 'Calling';
    if(species==='coyote'||species==='gray_wolf')return 'Howling';
    if(species==='trumpeter_swan'||species==='elephant'||species==='asian_elephant')return 'Trumpeting';
    if(species==='bighorn'||species==='blackbuck')return 'Bleating';
    if(species==='gaur')return 'Grunting';
    if(species==='elephant_seal')return 'Calling'; // only the bulls bellow, and a caption doesn't know the sex
    if(species==='hamadryas_baboon')return 'Calling'; // only the males bark
    if(species==='painted_stork')return 'Clattering its bill';
    if(species==='lion_tailed_macaque')return 'Hooting';
    if(species==='sloth_bear')return 'Growling';
    if(species==='nilgai')return 'Snorting';
    if(species==='american_badger'||species==='honey_badger')return 'Growling';
    if(species==='whitetail')return 'Snorting';
    if(species==='hippo')return 'Wheezing and honking';
    if(species==='lion'||species==='tiger'||species==='amur_tiger'||species==='sumatran_tiger'||species==='jaguar'||species==='leopard')return 'Roaring';
    if (species === 'siamang') return 'Singing';
    if (species === 'frilled_lizard') return 'Flaring its frill';
    if (species === 'green_iguana') return 'Displaying its dewlap';
    if (species === 'blue_tongue') return 'Flashing its tongue';
    if (species === 'skunk') return 'Stamping its front feet';
    if (species === 'dhole') return 'Whistling';
    if (species === 'brush_tailed_porcupine') return 'Rattling its tail';
    if (species === 'crested_porcupine'||species==='cape_porcupine') return 'Rattling its quills';
  }
  return ACT[a];
}
/** What an animal is up to, in a few words. */
export function doing(a: Pick<Animal, 'act' | 'species' | 'plan' | 'aloft' | 'sire'>): string {
  if(a.plan==='haul')return a.act==='sleep'?'Asleep on shore':a.act==='sit'?'Resting on shore':'Hauling out';
  if(!a.aloft&&a.plan==='feed'&&SPECIES[a.species].water!=='aquatic'){
    if(a.act==='eat')return RATIONS[rationFor(a.species)][1];
    if(a.act==='walk'||a.act==='run')return 'Heading for food';
  }
  const up = a.aloft; if (!up) return actWord(a.act, a.species, a.plan === 'perch');
  if (up.way === 'ride') return a.act === 'sleep' ? 'Asleep on a parent' : up.at === a.sire ? 'Riding on its father' : 'Riding on its mother';
  if (up.way === 'rope' && a.act !== 'swing') return a.act === 'eat' ? 'Eating in midair' : a.act === 'sleep' ? 'Asleep upside down' : a.act === 'groom' || a.act === 'roar' ? actWord(a.act, a.species) : a.species === 'golden_lion_tamarin' ? 'Sitting on a rope' : 'Hanging around';
  return a.act === 'idle' ? 'Looking around' : a.act === 'sit' ? 'Resting up high' : actWord(a.act, a.species);
}
const TASK: Record<Staff['task']['type'], string> = { dive:'Inspecting the tank', prepare:'Preparing fossils at the lab', observe:'Taking field notes', none: 'Looking for something to do', feed: 'Bringing food', clean: 'Cleaning an exhibit', heal: 'Healing an animal', repair: 'Fixing a fence', sweep: 'Sweeping up trash', empty: 'Emptying a trash can', talk: 'Giving a talk', capture: 'Catching a loose animal', filter: 'Cleaning the water', patrol: 'Making the rounds' };
export function taskWord(p: Staff): string {
  if (p.dive?.served) return 'Returning to the ladder';
  if (p.task.type === 'feed' && p.state === 'work') return 'Putting out food';
  if (p.task.type === 'clean' && p.state === 'walk') return 'On the way to clean';
  return TASK[p.task.type];
}
export const groupState: Record<GuestGroup['state'], string> = { arrive: 'Just arrived', walk: 'Walking', view: 'Watching the animals', use: 'Being served', rest: 'Sitting down', wander: 'Looking around', flee: 'Running away', leave: 'Going home' };
export const guestCount = (n: number) => n === 1 ? 'One guest' : `Group of ${['two', 'three', 'four', 'five'][n - 2] ?? n}`;

export const level = (n: number, words: readonly [string, string, string, string]) => words[n >= 0.75 ? 3 : n >= 0.45 ? 2 : n >= 0.15 ? 1 : 0];
export const viewWords = (v: number) => level(v, ['guests cannot see through', 'hard to see through', 'fairly easy to see through', 'easy to see through']);

export const strengthWords = (s: number) => s >= 95 ? 'Holds anything' : s >= 80 ? 'Holds elephants and rhinos' : s >= 60 ? 'Holds big cats and apes' : s >= 40 ? 'Holds medium animals' : 'Holds calm animals only';
export const months = (n: number) => plural(n, 'month');
export const roleWord: Record<BuildingRole, string> = { house: 'Animal house', show: 'Show', entrance: 'Entrance', food: 'Food', drink: 'Drinks', restroom: 'Restroom', firstaid: 'First aid', shop: 'Shop', ride: 'Ride', teach: 'Learning', view: 'Viewing', rest: 'Seating', bin: 'Trash can', light: 'Light', decor: 'Scenery', staff: 'Staff building', vet: 'Staff building', research: 'Staff building', paleo: 'Staff building', filter: 'Staff building', shelter: 'Shelter', enrich: 'Toy' };
export const FACING: Record<Rot, string> = { 0: 'south', 1: 'west', 2: 'north', 3: 'east' };

/** Real time ago, for saves. */
export function ago(then: number, now: number): string {
  const s = Math.max(0, (now - then) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${plural(Math.floor(s / 60), 'minute')} ago` : s < 86400 ? `${plural(Math.floor(s / 3600), 'hour')} ago` : `${plural(Math.floor(s / 86400), 'day')} ago`;
}

/** One team's month in a sentence or two, for the staff list and the coverage desk. */
export function teamLoadSays(t: import('../core/work-log.ts').TeamLoad, last = true): string {
  const pct = t.share < .01 ? 'under 1%' : Math.round(t.share * 100) + '%', when = last ? 'last month' : 'this month so far';
  const busy = t.busy < 1 ? 'fewer than 1' : 'about ' + num(Math.round(t.busy));
  const head = `On a call ${pct} of ${when}: ${busy} of ${num(t.people)} at a time.`;
  return t.load === 'light' ? `${head} Most of this team is waiting. Wages are ${money(t.wages)} a month.`
    : t.load === 'stretched' ? `${head} Hardly anybody is free for the next call. Hire more, or turn on standby posts to shorten the walks.`
    : `${head} A steady load.`;
}
