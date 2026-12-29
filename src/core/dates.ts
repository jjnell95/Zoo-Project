// Ticks as the player reads them: the month, and the day.
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH, type GameState } from './types.ts';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m: number) => MONTHS[((m % 12) + 12) % 12];
/** Games start in Year 1. Saves from before that counted from a real year, and are shown from 1 as well. */
const yearNo = (startYear: number, on: number) => (startYear > 1900 ? Math.max(1, startYear - 1961) : startYear) + on;
/** Month index since the zoo opened (startMonth + elapsed) to "April, Year 1". */
export const monthYear = (startMonth: number, startYear: number, elapsed: number) => { const t = startMonth + elapsed; return `${monthName(t)}, Year ${yearNo(startYear, Math.floor(t / 12))}`; };
/** The same for the foot of a chart: "Apr, Yr 1". */
export const monthShort = (startMonth: number, startYear: number, elapsed: number) => { const t = startMonth + elapsed; return `${monthName(t).slice(0, 3)}, Yr ${yearNo(startYear, Math.floor(t / 12))}`; };

/** The day a tick falls on: "April 14, Year 1", or "April 14" when `short`. */
export function dayDate(s: Pick<GameState, 'startMonth' | 'startYear'>, tick: number, short = false): string {
  const [m, y] = monthYear(s.startMonth, s.startYear, Math.floor(tick / TICKS_PER_MONTH)).split(', '), d = 1 + (Math.floor(tick / TICKS_PER_DAY) % DAYS_PER_MONTH);
  return short ? `${m} ${d}` : `${m} ${d}, ${y}`;
}
