// Every amount the player sees goes through here. The sim counts in tens of dollars (DOLLARS), so a cost of 450 reads $4,500.
import { DOLLARS } from './types.ts';
const MINUS = '\u2212';
/** Whole dollars: "$4,500". */
export function money(n: number): string { const r = Math.round(n * DOLLARS); return (r < 0 ? MINUS : '') + '$' + Math.abs(r).toLocaleString('en-US'); }
/** With cents when there are any: "$3.50", "$12". */
export function price(n: number): string { const c = Math.round(n * DOLLARS * 100); return (c < 0 ? MINUS : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', c % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}); }
/** Whole dollars for anything large, cents where they matter. */
export const cash = (n: number): string => (Math.abs(n * DOLLARS) >= 100 ? money(n) : price(n));
/** Whole dollars for the player, back to the sim's units. */
export const fromDollars = (d: number): number => d / DOLLARS;
