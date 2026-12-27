import type { Rot } from './types.ts';

export const VISITING=['regular','featured','quiet','pause'] as const;
export type Visits=typeof VISITING[number];
export type ViewPlan={pace:Visits;side?:Rot}; // north, east, south or west in the park
export const MISSED=['empty','hiding','far','plants','building','fence'] as const;
export type Missed=typeof MISSED[number];
export type ViewingRecord={saw:number;packed:number}&Record<Missed,number>;

export function isViewPlan(value:unknown):value is ViewPlan{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const q=value as ViewPlan;
  return VISITING.includes(q.pace)&&(q.side===undefined||Number.isInteger(q.side)&&q.side>=0&&q.side<=3)
    &&Object.keys(q).every(k=>k==='pace'||k==='side');
}
export function isViewingRecord(value:unknown):value is ViewingRecord{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const q=value as ViewingRecord;
  return (['saw','packed',...MISSED] as const).every(k=>Number.isSafeInteger(q[k])&&q[k]>=0)
    &&Object.keys(q).length===2+MISSED.length;
}
