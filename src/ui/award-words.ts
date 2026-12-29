// How far along an award is, in the words of the Awards page and of the catalog that shows what is missing.
import type { AwardDef } from '../content/awards.ts';
import type { Progress } from '../sim/awards.ts';
import { num } from './text.ts';

/** Rounded down, so that nothing reads as done a moment before it is. */
export const progressWords = (a: AwardDef, p: Progress) => `${p.unit ?? a.unit}: ${num(Math.floor(Math.min(p.value, p.target)))} of ${num(p.target)}`;
