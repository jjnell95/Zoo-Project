import type { BuildingId } from './types.ts';
import { TICKS_PER_MONTH } from './types.ts';

/** Keep the authored starting interval separate from the running session.
 * A restart or a newly built copy owes nobody a ticket or a previous talk. */
export const EVENT_LEAD=110, MAX_DELAY=2*TICKS_PER_MONTH;
export type Interval=7|14|30;
export interface Schedule { delay?:number; days?:Interval; inGuide?:true }
export interface Booking { building:number; next:number }
export const validDelay=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=EVENT_LEAD&&n<=MAX_DELAY;
export function isSchedule(id:BuildingId,raw:unknown):raw is Schedule{
  if(id!=='encounter'&&id!=='show_stadium'||!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const {delay,days,inGuide}=raw as Schedule;
  return (inGuide===undefined||inGuide===true)&&(!!inGuide||delay!==undefined||days!==undefined)&&(delay===undefined||validDelay(delay))&&
    (days===undefined||id==='encounter'&&[7,14,30].includes(days));
}
