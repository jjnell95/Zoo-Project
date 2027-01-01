import { isTankDepth } from '../core/tank-depth.ts';
import { GLIDER_GROUPS, GLIDER_SEATS } from '../core/gliders.ts';
import {isTankLight} from '../core/tank-light.ts';
import { BROWSE_GROUPS, BROWSE_PHASES, BROWSE_REASONS } from '../core/browse-deck.ts';
import { GALLERY_STYLES } from '../core/gallery.ts';
import { validWorkMonth } from '../core/work-log.ts';
import { validResponses } from './guest-feedback.ts';
import { validCard, validTrails } from '../core/trails.ts';
import {streamKinds} from '../core/currents.ts';
import { isViewPlan, isViewingRecord } from '../core/visiting.ts';
import { STEADY_DAYS } from './park-office.ts';
import { MAX_GUEST_LIMIT, MAX_SIDE } from '../core/types.ts';
// What a sound save looks like, field by field. A save may come from a stranger, so nothing in it is taken on trust: a value of the
// wrong kind in something the game cannot do without is an error, and in something it can do without it is left out.
import type { GameState, GuestGroup, Sim } from '../core/types.ts';
import { BARRIER_IDS, SPECIES_IDS } from '../content/index.ts';
import { freshVisit, MAX_TOLD } from './guest-memory.ts';
import { isCourse } from '../core/lure.ts';
import { MAX_TILES } from './exhibits.ts';
import { isFacade } from '../content/architecture.ts';
import { isCoat, isColors, isPaint } from '../content/paints.ts';
import { isCommunity } from './community.ts';
import { validGroups } from './adoption.ts';
import { validPlans } from './population.ts';
import { mendAloft } from '../core/treetops.ts';

export type Check = (v: unknown) => boolean;
type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => !!v && typeof v === 'object' && !Array.isArray(v);

export const num = (lo = -1e12, hi = 1e12): Check => v => typeof v === 'number' && v >= lo && v <= hi;
export const whole = (lo = 0, hi = 2e9): Check => v => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const genes:Check=v=>Array.isArray(v)&&v.length===2&&v.every(whole(0,3));
const ID = whole(1), REF = whole(0), TICK = num(-1e10, 1e10), SCORE = num(-1e-6, 100 + 1e-6), TILE = whole(-1, 1e6), COORD = num(-1, 1e4);
const text = (max: number): Check => v => typeof v === 'string' && v.length <= max;
const flag: Check = v => typeof v === 'boolean';
const of = (...l: unknown[]): Check => v => l.includes(v);
const maybe = (c: Check): Check => v => v === null || v === undefined || c(v);
export const list = (item: Check, max: number): Check => v => Array.isArray(v) && v.length <= max && v.every(item);
const pair = (a: Check, b: Check): Check => v => Array.isArray(v) && v.length === 2 && a(v[0]) && b(v[1]);
const table = (item: Check, max: number): Check => v => { if (!isPlain(v)) return false; const l = Object.values(v); return l.length <= max && l.every(item); };
export const shape = (need: Record<string, Check>): Check => v => isPlain(v) && Object.entries(need).every(([k, c]) => c(v[k]));

/** The value where it is of the same kind as the pattern, and the pattern where it is not. Lists in a pattern hold plain values only, and may have gaps. */
export function mend<T>(pattern: T, v: unknown): T {
  if (Array.isArray(pattern)) return (Array.isArray(v) && v.length <= 500 && v.every(x => x === null || x === undefined || typeof x === 'string' || typeof x === 'boolean' || num()(x)) ? v : pattern) as T;
  if (isPlain(pattern)) { const o: Plain = {}; for (const k of Object.keys(pattern)) o[k] = mend((pattern as Plain)[k], isPlain(v) ? v[k] : undefined); return o as T; }
  return (typeof v === typeof pattern && (typeof v !== 'number' || num()(v)) ? v : pattern) as T;
}
const alike = (pattern: Plain): Check => v => isPlain(v) && Object.entries(pattern).every(([k, p]) => (Array.isArray(p) ? Array.isArray(v[k]) : typeof p === 'number' ? num()(v[k]) : typeof v[k] === typeof p));
const VISIT = freshVisit({ state: { tick: 0 } } as Sim, { id: 1 } as GuestGroup, 0, 0) as unknown as Plain;

/* ------------------------------------------------------------------ things in lists */
export interface Kind { most: number; need: Record<string, Check>; spare: Record<string, Check> }   // spare: dropped when wrong
const place = { id: ID, x: COORD, y: COORD }, moving = { ...place, px: COORD, py: COORD, heading: num(-100, 100) };
const guestNeed = of('hunger', 'thirst', 'bladder', 'energy');
const ACTIVITY = of('fly', 'perch', 'idle', 'walk', 'run', 'eat', 'drink', 'fish', 'sleep', 'hide', 'pace', 'swim', 'play', 'social', 'sit', 'enrich', 'court', 'show', 'roar', 'roll', 'groom', 'rear', 'climb', 'swing');
const comments = list(shape({ tick: TICK, guest: ID, animal: REF, exhibit: REF, name: text(2000), text: text(2000), tone: of(-1, 0, 1) }), 8);
const knownSpecies = of(...SPECIES_IDS);
const gallery = list(shape({species:knownSpecies,name:text(2000),tick:TICK,favorite:flag}),6);
const EXHIBIT: Kind = {
  most: 4000, need: {
    id: ID, name: text(2000), tiles: list(whole(0, 1e6), 2 * MAX_TILES), gate: whole(-1, 1e6), gateManual: flag, tank: flag, salinity: of('fresh', 'salt'), waterQuality: SCORE, food: num(0, 1e7), foodAt: whole(0, 1e6), dirt: SCORE,
    donations: num(), donationsLast: num(), viewers: num(), viewersLast: num(), quality: SCORE,
  }, spare: { tankDepth:isTankDepth, tankLight:isTankLight, fieldNote:shape({tick:TICK,author:text(2000),animal:ID,species:of(...SPECIES_IDS),name:text(2000),act:ACTIVITY}), comments, fedAt: TICK, look: SCORE, foul: flag, toldLook: TICK, stars: num(0, 5), built: TICK, spent: num(0), spentLast: num(0), intended: of(...SPECIES_IDS), community:isCommunity, groups:(v:unknown)=>validGroups(v), standing: v => validPlans(v), family:of(true), gallery:shape({from:TILE,to:TILE,style:of(...GALLERY_STYLES)}), aviary:shape({from:TILE,to:TILE,style:of(...GALLERY_STYLES),closed:flag,raised:maybe(of(true))}), viewPlan:isViewPlan, watching:isViewingRecord, watchingLast:isViewingRecord, feedingSpot:whole(0,1e6), stain: isPaint },
};
const facilityLines=shape({wait:whole(0,1e12),count:whole(0,1e8),left:whole(0,1e8),full:whole(0,1e8),price:whole(0,1e8)});
export const KINDS: Record<'props' | 'buildings' | 'exhibits' | 'animals' | 'guests' | 'staff' | 'messages', Kind> = {
  props: { most: 262144, need: { ...place, def: text(60), rot: num(-1000, 1000), scale: num(0.01, 100) }, spare: { wild: of(true), form: of(0,1,2) } },
  buildings: { most: 65536, need: { ...place, def: text(60), rot: whole(0, 3), price: num(0, 1000), open: flag, condition: SCORE, queue: num(0, 1e6), used: num(0), income: num(), incomeLast: num(), litterLoad: SCORE }, spare: { gallery, pins:whole(0,1e12), watch:shape({visitors:whole(1,1e12),species:knownSpecies,tick:TICK,display:flag}), lines:facilityLines, linesLast:facilityLines, feeding: shape({ days: of(7, 14, 30), next: TICK, until: TICK, exhibit: REF, tile: TILE, animal: REF, guide: REF, sessions: whole(), last: TICK, watched: REF, deck:maybe(shape({phase:of(...BROWSE_PHASES),since:whole(),queue:list(ID,BROWSE_GROUPS),last:maybe(of(...Object.keys(BROWSE_REASONS))),total:whole(),refused:whole(),canceled:whole()})) }), show: shape({ next: TICK, until: TICK, tank: REF, performers: list(REF, 50) }), toldShow: TICK, course:isCourse, paint: isCoat, words: text(200), award: text(60), facade: isFacade } },
  exhibits: EXHIBIT,
  animals: {
    most: 5000, need: {
      ...moving, species: text(60), name: text(2000), sex: of('m', 'f'), born: TICK, sire: REF, dam: REF, inbreeding: num(0, 1), bold: num(0, 1), habit: num(0, 1), exhibit: REF, z: num(-10, 10), pz: num(-10, 10),
      act: ACTIVITY, actUntil: TICK, tx: COORD, ty: COORD, tz: num(-10, 10),
      hunger: SCORE, energy: SCORE, composure: SCORE, social: SCORE, stimulation: SCORE, health: SCORE, happiness: SCORE, suitability: SCORE, exposure: SCORE,
      sick: maybe(text(200)), pregnant: TICK, sireOfYoung: REF, escaped: flag, sedated: TICK, welfareLog: list(num(), 24),
    }, spare: { comments, adoptedYoung:of(true), breedWith: REF, colors: genes, mateColors: genes, damOfYoung: ID, nest: shape({ tile: whole(0, 1e6), laid: TICK }), flight: shape({x: COORD, y: COORD, z: num(-10, 10), start: TICK, tree: REF}), aloft: mendAloft, named: flag, offeredUntil: TICK, browsedAt: whole(), ateAt: TICK, sleptAt: TICK, plan: maybe(text(20)), familyWith: ID, greetedAt: TICK, howledAt: TICK, displayWith: ID, groomWith: ID, invitedTo: ID, fruit:shape({plant:ID,angle:num(-7,7),retry:flag}),pickedAt:TICK, pond:shape({plant:ID,meal:of('sift','dip','tip','dive'),retry:flag}),dabbledAt:TICK, brood:shape({mother:ID,size:whole(2,9),heading:num(-10,10),curve:num(-2,2),length:num(.4,18),behind:num(0,12),ready:flag,start:TICK,ticks:whole(1,500),rider:flag}),paddledAt:TICK, biteHeading:num(-7,7),
    current:shape({at:ID,heading:num(-7,7),ticks:whole(1,400),span:num(.12,5),method:of(...streamKinds)}), station:shape({peer:ID,side:of(-1,1)}), raft:shape({peer:ID,role:of('companion','mother','pup'),side:of(-1,1),heading:num(-7,7)}), raftedAt:TICK, haven:shape({site:ID,stage:of('approach','align','enter','rest','exit'),lane:num(-.71,.71),through:flag}), ledge:shape({stone:ID,cave:flag,x:COORD,y:COORD,top:num(0,3),along:num(-20,20),fromX:COORD,fromY:COORD,start:TICK,down:TICK}), lure:shape({course:isCourse,release:TICK,caught:TICK}), said: table(TICK, 100), home: REF, homeless: TICK, unhoused: TICK, treated: TICK },
  },
  guests: {
    most: 1000, need: {
      ...moving, name: text(2000), members: v => list(shape({ kind: of('adult', 'child', 'senior'), look: num() }), 12)(v) && (v as unknown[]).length > 0, state: of('arrive', 'walk', 'view', 'use', 'rest', 'wander', 'flee', 'leave'), until: TICK,
      goal: shape({ type: of('exhibit', 'building', 'exit', 'none'), id: REF, tile: TILE }), path: list(whole(0, 1e6), 70000), hunger: SCORE, thirst: SCORE, bladder: SCORE, energy: SCORE, mood: SCORE, learning: SCORE, money: num(), spent: num(),
      loves: list(text(60), 20), seen: list(text(60), 200), visited: list(REF, 5000), thought: text(2000), thoughtTone: of(-1, 0, 1), carry: of('none', 'balloon', 'food', 'souvenir'), arrived: TICK,
    }, spare: { comments, trail:validCard, journey: shape({line:ID,from:TILE,to:TILE,car:whole(-1,500),since:whole(),arrive:whole()}), visit: v => alike(VISIT)(v) && shape({ at: TILE, railUsers:maybe(whole(1,12)), along:maybe(whole(1,2)), gliders:maybe(list(whole(-12*GLIDER_GROUPS,GLIDER_SEATS-1),12)), mapStop:maybe(ID), refused:maybe(of(true)), headingOut:maybe(of(true)), breaks:maybe(whole(0,3)), aviary:maybe(of('enter','watch','exit','return')), passage:maybe(whole(-2e9,2e9)), passageAt:maybe(whole(0)), portrait:maybe(knownSpecies), ranger:maybe(of(true)), bottle:maybe(num(0,32)), cooledUntil:maybe(TICK), sunhat: maybe(flag), umbrella: maybe(flag), feeding: maybe(TICK), meal: maybe(flag), missed: maybe(shape({ need: guestNeed, tick: TICK })), parties: whole(1, 1000), seen: list(text(60), 200), told: list(text(200), MAX_TOLD), shun: list(pair(REF, num()), 5000), yard: maybe(shape({ exhibit: REF, since: TICK, laps: whole(0, 20), who: text(60), chased: flag, hat: flag })) })(v) },
  },
  staff: {
    most: 2000, need: {
      ...moving, role: of('keeper', 'aquarist', 'paleontologist', 'vet', 'groundskeeper', 'educator'), name: text(2000), wage: num(0, 1e5), hired: TICK, skill: num(0, 1), assigned: list(REF, 5000),
      task: shape({ type: of('none', 'feed', 'clean', 'heal', 'repair', 'sweep', 'empty', 'talk', 'capture', 'filter', 'dive', 'prepare', 'observe', 'patrol'), id: REF, tile: TILE }), state: of('idle', 'walk', 'work'), until: TICK, path: list(whole(0, 1e6), 70000), done: num(0),
    }, spare: { patrol:shape({stops:list(whole(0,65535),8),reach:whole(1,12),next:whole(0,7)}), diveFor: ID, dive: shape({ since:TICK,outside:whole(0,1e6),tiles:list(whole(0,1e6),12),level:list(num(0,3),12),hold:whole(0,200),served:maybe(flag) }),
      duty: shape({ carry: REF, tries: num(), sx: COORD, sy: COORD, last: REF, skip: list(text(60), 1000), skipTo: TICK, ladder: maybe(flag), manualCleanup: maybe(flag) }) },
  },
  messages: { most: 2000, need: { id: ID, tick: TICK, tone: of('good', 'bad', 'info'), text: text(4000) }, spare: { need: guestNeed, desk: of('herds'), at: shape({ x: COORD, y: COORD }), ref: shape({ type: of('animal', 'exhibit', 'building', 'guest', 'staff'), id: REF }) } },
};
/** Is it sound? Anything wrong that it can do without is taken off it. */
export function sound(o: Plain, k: Kind): boolean {
  for (const [f, ok] of Object.entries(k.need)) if (!ok(o[f])) return false;
  for (const [f, ok] of Object.entries(k.spare)) if (o[f] !== undefined && !ok(o[f])) delete o[f];
  return true;
}

/** The post. One that does not read like a letter is thrown away, and the zoo plays on without it. */
export const LETTER: Kind = {
  most: 200, need: {
    id: ID, kind: text(40), from: text(200), title: text(200), body: text(2000), sent: TICK, expires: TICK, yes: text(100), no: text(100), gain: text(1000), state: of('open', 'taken', 'done', 'failed', 'declined', 'lapsed'),
    data: maybe(table(v => num(0, 1e9)(v) || text(60)(v), 24)), task: maybe(shape({ label: text(300), due: TICK, progress: num(0, 1) })),
  }, spare: { at: shape({ x: COORD, y: COORD }), ref: shape({ type: of('animal', 'exhibit', 'building', 'guest', 'staff'), id: REF }) },
};
/** And nothing besides. */
const exactly = (need: Record<string, Check>): Check => v => shape(need)(v) && Object.keys(v as Plain).every(k => Object.prototype.hasOwnProperty.call(need, k));
const POST = exactly({
  next: TICK, sent: table(TICK, 200), buzz: list(shape({ pull: num(1, 1.5), until: TICK }), 50), shed: table(whole(0, 1e4), 200), feed: exactly({ left: num(0, 1e6), from: TICK, until: TICK }), peanuts: TICK,
  risk: list(shape({ animal: REF, fine: num(0, 1e5), due: TICK }), 50),
});

/* ------------------------------------------------------------------ the books */
export const LEDGER = table(num(), 60);
export const HISTORY = list(shape({ month: num(), money: num(), guests: num(0), rating: num(), animalHappiness: num(), guestHappiness: num(), composure: num(), income: num(), expense: num(), ledger: LEDGER, births: num(), deaths: num(), population: maybe(REF) }), 5000);
export const EXPEDITION = shape({ id: ID, site: text(60), endsAt: TICK, preparedBy: maybe(text(2000)) });
/** Things other modules keep on the game itself. All of them can be lost without harm. */
export const EXTRAS: Partial<Record<keyof GameState, Check>> = {
  trails:validTrails,
  guestSurvey:exactly({today:validResponses,month:validResponses,last:validResponses}),
  workLog:exactly({month:validWorkMonth,last:validWorkMonth}),
  reliefPosts:of(true),
  explorerMaps:of('some','many'),
  guestLimit:whole(1,MAX_GUEST_LIMIT),
  growth:v => exactly({target:whole(1,MAX_GUEST_LIMIT),limit:whole(1,MAX_GUEST_LIMIT),steady:whole(0,STEADY_DAYS)})(v)
    && (v as NonNullable<GameState['growth']>).limit <= (v as NonNullable<GameState['growth']>).target,
  crowd:of('busy','packed'),
  openingView: shape({x:num(0,MAX_SIDE),y:num(0,MAX_SIDE),span:num(3.2,70),rot:whole(0,3)}),
  pedigree: table(pair(REF, REF), 50000), arrivals: num(-1e4, 1e4), opinions: table(shape({ text: text(2000), tone: of(-1, 0, 1), n: list(pair(num(), num()), 5000) }), 20000),
  shows: whole(0), clean: whole(0, 1e5), rareBirths: whole(0), held: list(num(), 100), sent: table(list(TICK, 20000), 200), wild: whole(0), post: POST,
  terms: shape({ months: v => v === null || whole(1, 1200)(v), targets: list(num(0, 1e9), 50) }),
  ruins: list(shape({ exhibit: v => isPlain(v) && sound(v, EXHIBIT), tick: TICK, crew: list(shape({ id: REF, was: list(REF, 5000), left: list(REF, 5000) }), 2000) }), 100),
  colors: isColors,
  waste: list(shape({ x: num(0, MAX_SIDE), y: num(0, MAX_SIDE), size: num(0, 10), meat: maybe(v => v === true) }), 900),
  fallen: list(shape({ edge: whole(0, 1e6), barrier: whole(1, BARRIER_IDS.length), tick: TICK }), 50000),
  // A breakout in progress. A record that cannot be read is dropped, and the next tick starts a fresh one from the animals that are out.
  emergency: exactly({ since: TICK, out: list(ID, 5000), quiet: maybe(whole(0, 1000)), by: maybe(text(80)) }),
};
