// The reusable part of a show contains no live simulation state.
import { cleanText } from './text.ts';
import type { SpeciesId } from './types.ts';

/** Residents that stay on the seabed even when startled. */
export const walksOnBed = (id:SpeciesId) =>
  id==='atlantic_horseshoe_crab'||id==='spider_crab'||id==='spiny_lobster';

export const ACTS = {
  parade: { name: 'Surface parade', ticks: 40, text: 'Glide past the crowd in a single file, backs breaking the surface.' },
  wave: { name: 'Ripple jumps', ticks: 44, text: 'Leap one after another like a travelling wave.' },
  sound: { name: 'Deep dive', ticks: 36, text: 'Arch down together, turn at depth, then rise nose first.' },
  look: { name: 'Spyhop', ticks: 32, text: 'Come upright for a slow look around above the water.' },
  roll: { name: 'Barrel roll', ticks: 38, text: 'Turn belly up just under the surface and roll back into formation.' },
  skim: { name: 'Skipping run', ticks: 46, text: 'Break the surface twice in low, fast arcs.' },
  twist: { name: 'Twisting leap', ticks: 36, text: 'Dolphins spin above the water. Seals and larger whales bank onto one side.' },
  bow: { name: 'Group breach', ticks: 36, text: 'Take a deep run-up and leap together for a single splash.' },
} as const;
export type Act = keyof typeof ACTS;
export const ACT_IDS = Object.keys(ACTS) as Act[];
export const MAX_ACTS = 6;
export const LEAD_IN = 20, ENDING = 10;
export const STAIRS = 31; // ticks for the walk from the gate to the stands
export const GAPS = [0, 8, 15, 30, 'monthly'] as const; // rest days, invitation only (0), or a fixed monthly date
export interface MarineProgram {
  title: string;
  days: typeof GAPS[number];
  stage: 'pool' | 'tank';
  acts: Act[];
  tank: number;   // zero lets staff find a tank
  cast: number[]; // in order of appearance, empty lets staff rotate
}
export interface ShowRun {
  next: number; until: number; tank: number; performers: number[];
  bill?: MarineProgram;  // fixed when doors open, even if the player edits the next show
  last?: number; ended?: number; sessions?: number;
  called?: boolean;
  gap?: MarineProgram['days'];
  reserved?: number; // regular date held while an extra monthly show is called
}
export const maxCast = (stage: MarineProgram['stage']) => stage === 'pool' ? 3 : 6;
export const debut = (): MarineProgram => ({title:'Tides of blue', days:8, stage:'pool', acts:['parade','wave','look','bow'], tank:0, cast:[]});
export const showTitle = (v: unknown) => typeof v === 'string' ? cleanText(v, 36) : '';
export function isProgram(v: unknown): v is MarineProgram {
  const p = v as MarineProgram;
  const id = (n:number) => Number.isSafeInteger(n) && n > 0;
  return !!p && !!p.title && showTitle(p.title) === p.title && GAPS.includes(p.days) &&
    (p.stage === 'pool' || p.stage === 'tank') && Array.isArray(p.acts) && p.acts.length > 0 &&
    p.acts.length <= MAX_ACTS && [...p.acts].every(a => ACT_IDS.includes(a)) &&
    (p.tank === 0 || id(p.tank)) && Array.isArray(p.cast) && p.cast.length <= maxCast(p.stage) &&
    (!p.cast.length || !!p.tank && [...p.cast].every(id) && new Set(p.cast).size === p.cast.length);
}
/** Blueprints have no residents. Carry the programme, let the new keepers cast it. */
export const tourProgram = ({title,days,stage,acts}: MarineProgram): MarineProgram => ({title,days,stage,acts:[...acts],tank:0,cast:[]});
export const runTime = (p: MarineProgram): number => p.acts.reduce((n,a) => n + ACTS[a].ticks, LEAD_IN + ENDING);
export interface Segment { act?: Act; index:number; name:string; start:number; ticks:number; progress:number }
export function segment(p: MarineProgram, elapsed:number): Segment {
  if (elapsed < LEAD_IN) return {index:-1, name:'Swim in', start:0, ticks:LEAD_IN, progress:Math.max(0,elapsed/LEAD_IN)};
  let start = LEAD_IN;
  for (let index=0; index<p.acts.length; index++) {
    const act = p.acts[index], {name,ticks} = ACTS[act];
    if (elapsed < start + ticks) return {index, act, name, start, ticks, progress:(elapsed-start)/ticks};
    start += ticks;
  }
  return {index:p.acts.length, name:'Swim out', start, ticks:ENDING, progress:Math.min(1,(elapsed-start)/ENDING)};
}
