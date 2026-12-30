// What the animal modules remember beyond the core contract, and the per-game caches they share.
// The saved fields are plain data and optional: a save that drops them still plays, it only forgets
// who was told what, what an animal was on its way to do, and grandparents that have left the zoo.
import type { Sim, Animal } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';

/** What an animal is on its way to do. Null when it has nothing in mind. */
export type Plan = 'handfeed' | 'riverbed' | 'submerge' | 'current' | 'raft' | 'sticks' | 'brood' | 'dabble' | 'fruit' | 'clean' | 'forage' | 'shoal' | 'breach' | 'trail' | 'wallow' | 'dust' | 'observe' | 'graze' | 'browse' | 'feed' | 'drink' | 'bank' | 'chorus' | 'dig' | 'dip' | 'launch' | 'dive' | 'rest' | 'nest' | 'shelter' | 'toy' | 'herd' | 'family' | 'groom' | 'groomed' | 'social' | 'play' | 'court' | 'roam' | 'hide' | 'pace' | 'retreat' | 'swim' | 'bolt' | 'leave' | 'chase' | 'show' | 'perch' | 'branch' | 'peer' | 'fish' | 'catch' | 'dry' | 'haul' | 'climb' | 'down';

declare module '../core/types.ts' {
  interface Animal {
    plan?: Plan | null;
    browsedAt?:number; // tick of last supervised ration, including after a move
    /** Clear approach to one sponge, tuft of grass or patch of coral. */
    biteHeading?:number;
    current?:import('../core/currents.ts').Run;
    pond?:{plant:number;meal:import('../core/waterfowl.ts').PondMeal;retry:boolean};
    dabbledAt?:number;
    raft?:import('../core/otter.ts').Raft;
    raftedAt?:number;
    brood?:import('../core/waterfowl.ts').Brood;
    paddledAt?:number;
    fruit?:{plant:number;angle:number;retry:boolean};
    pickedAt?:number;
    gather?:import('../core/lodge.ts').Gathering;
    gnawedAt?:number;
    station?:{peer:number;side:-1|1};
    /** A reserved place inside a submerged shelter, including a way out. */
    haven?:{site:number;stage:'approach'|'align'|'enter'|'rest'|'exit';lane:number;through:boolean};
    trail?: { left: number; bearing?: number };
    /** A specific enrichment item to approach, even when there is another right beside it. */
    invitedTo?: number;
    /** A chase lure reserves the reel for one animal, from approach to catch. */
    lure?: import('../core/lure.ts').Pursuit;
    ledge?: import('../core/ledge.ts').Ledge;
    /** Id of a mother or offspring during a greeting, and last contact tick. */
    familyWith?: number;
    greetedAt?: number;
    /** When the last chorus began. Keeps the pack from triggering another on its last note. */
    howledAt?: number;
    /** Both birds track each other for the walk in and the display. */
    displayWith?: number;
    /** One grooms the other. Their plans say which is which. */
    groomWith?: number;
    /** Tick of the last message per topic, so nobody hears about the same animal twice in a season. */
    said?: Record<string, number>;
  }
  interface GameState {
    /** Sire and dam ids of every animal that a living animal descends from, six generations deep. */
    pedigree?: Record<string, [number, number]>;
  }
}

/** Caches are derived data only: every value in one is a pure function of the game state, so losing them on load changes nothing. */
export function perSim<T>(make: (s: Sim) => T): (s: Sim) => T {
  const all = new WeakMap<Sim, T>();
  return s => { let v = all.get(s); if (!v) { v = make(s); all.set(s, v); } return v; };
}

/** Goes up whenever anything is built, dug or planted. Versions only ever rise, so their sum is as good as a hash. */
export const buildStamp = (s: Sim) => { const v = s.d.versions; return v.terrain + v.barriers + v.props + v.buildings + v.exhibits; };

export const TICKS_PER_YEAR = TICKS_PER_MONTH * 12;
export const APPETITE = 1.7;           // hunger lost per day before forage and activity adjustments
export const yearsOld = (s: Sim, a: Animal) => Math.max(0, (s.state.tick - a.born) / TICKS_PER_YEAR);
export const grown = (s: Sim, a: Animal) => yearsOld(s, a) >= SPECIES[a.species].maturity;

const QUIET = 2 * TICKS_PER_MONTH;
/** Say something about an animal unless the same topic came up for it in the last two months. */
export function sayAbout(s: Sim, a: Animal, topic: string, tone: 'good' | 'bad' | 'info', text: string): boolean {
  const last = a.said?.[topic];
  if (last !== undefined && s.state.tick - last < QUIET) return false;
  (a.said ??= {})[topic] = s.state.tick;
  s.say(tone, text, { x: a.x, y: a.y }, { type: 'animal', id: a.id });
  return true;
}

/* ------------------------------------------------------------------ pedigree */
const GENERATIONS = 6;
export function recordBirth(s: Sim, id: number, sire: number, dam: number): void {
  if (sire || dam) (s.state.pedigree ??= {})[id] = [sire, dam];
}
/** Sire and dam. Living animals carry their own, so a save without the pedigree still knows parents. */
function parents(s: Sim, id: number): [number, number] {
  const p = s.state.pedigree?.[id];
  if (p) return p;
  const a = s.d.byId.animal(id);
  return a ? [a.sire, a.dam] : [0, 0];
}
/** Kinship (coefficient of coancestry) of two animals by id: the inbreeding coefficient their young would have.
 *  Ids only ever go up, so the larger id is the younger animal and is the one to trace back.
 *  Limit: ancestors more than six generations back count as unrelated founders. */
export function kinship(s: Sim, a: number, b: number): number {
  const memo = new Map<string, number>();
  const go = (x: number, y: number, depth: number): number => {
    if (!x || !y || depth > GENERATIONS * 2) return 0;
    if (x < y) { const t = x; x = y; y = t; }
    const key = `${x},${y}`, known = memo.get(key);
    if (known !== undefined) return known;
    const [sire, dam] = parents(s, x);
    const k = x === y ? 0.5 * (1 + go(sire, dam, depth + 1)) : 0.5 * (go(sire, y, depth + 1) + go(dam, y, depth + 1));
    memo.set(key, k);
    return k;
  };
  return go(a, b, 0);
}
/** Forget lines with no living descendants. */
export function prunePedigree(s: Sim): void {
  const old = s.state.pedigree;
  if (!old) return;
  const keep: Record<string, [number, number]> = {};
  let front = new Set<number>();
  for (const a of s.state.animals) { front.add(a.id); if (a.pregnant) { front.add(a.sireOfYoung); if (a.damOfYoung) front.add(a.damOfYoung); } }
  for (let g = 0; g <= GENERATIONS && front.size; g++) {
    const next = new Set<number>();
    for (const id of [...front].sort((x, y) => x - y)) {
      const p = old[id];
      if (!p || keep[id]) continue;
      keep[id] = p;
      if (p[0]) next.add(p[0]);
      if (p[1]) next.add(p[1]);
    }
    front = next;
  }
  s.state.pedigree = keep;
}
