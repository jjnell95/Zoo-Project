import type { GameState, GuestGroup } from '../core/types.ts';
import { people } from './admissions.ts';

// One extra survey at the gate. A long return journey or a slow train
// should not give one departing family another exit survey every day.
// One aggregate per distinct cause, for the current and preceding
// month only. Keep one example location, never individual guest data.
export type ExitIssue=[cause:Cost,guests:number,angry:number,points:number,tile:number,source:number];
export interface Responses { n:number; mood:number; angry:number; learning:number; issues?:ExitIssue[] }
export type GuestSurvey = { today:Responses; month:Responses; last:Responses };
export const blankResponses=():Responses=>({n:0,mood:0,angry:0,learning:0});
export const angry=(g:GuestGroup)=>g.mood<40;

export function recordExit(st:GameState,g:GuestGroup){
  if (g.visit?.refused) return;
  const survey=st.guestSurvey??={today:blankResponses(),month:blankResponses(),last:blankResponses()};
  const n=people(g);
  for(const tally of [survey.today,survey.month]){
    tally.n+=n;
    tally.mood+=g.mood*n;
    if(angry(g))tally.angry+=n;
    tally.learning+=Math.min(1,g.learning/50)*n;
  }
  for(const [cause,points,tile,source] of g.visit?.losses??[]){
    const issues=survey.month.issues??=[];
    let row=issues.find(q=>q[0]===cause);
    if(!row){row=[cause,0,0,0,tile,source];issues.push(row);}
    row[1]+=n;
    if(angry(g))row[2]+=n;
    row[3]+=n*points;
    row[4]=tile;row[5]=source;
  }
}

export function closeFeedback(st:GameState){
  const survey=st.guestSurvey;
  if(!survey)return;
  survey.last=survey.month;survey.month=blankResponses();
}

export function validResponses(value:unknown):value is Responses{
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const {n,angry,mood,learning,issues}=value as Responses;
  if(Object.keys(value).length!==(issues===undefined?4:5))return false;
  if(issues!==undefined&&(!Array.isArray(issues)||issues.length>COSTS.length||
    !issues.every(r=>Array.isArray(r)&&r.length===6&&COSTS.includes(r[0])&&
      Number.isSafeInteger(r[1])&&r[1]>0&&r[1]<=n&&
      Number.isSafeInteger(r[2])&&r[2]>=0&&r[2]<=r[1]&&r[2]<=angry&&
      Number.isFinite(r[3])&&r[3]>0&&r[3]<=r[1]*1e6&&
      Number.isSafeInteger(r[4])&&r[4]>=0&&r[4]<=1e6&&
      Number.isSafeInteger(r[5])&&r[5]>=0&&r[5]<=2e9)||
    new Set(issues.map(r=>r[0])).size!==issues.length))return false;
  return Number.isSafeInteger(n) && n>=0 && n<=1e9 &&
    Number.isSafeInteger(angry) && angry>=0 && angry<=n &&
    Number.isFinite(mood) && mood>=0 && mood<=n*100 &&
    Number.isFinite(learning) && learning>=0 && learning<=n;
}

// A bounded receipt of actual mood costs. The player may still see a
// happy quote that predates a long queue. Never read this back into AI.
export const COSTS=['hunger','thirst','energy','bladder','line','price','ticket','table',
  'view','care','litter','scenery','crowd','danger','variety'] as const;
export type Cost=typeof COSTS[number];
export type Loss=[cause:Cost,points:number,tile:number,source:number];

export function recordLoss(g:GuestGroup,reason:Cost,amount:number){
  const v=g.visit;
  if(!v || amount<=0)return;
  const losses=v.losses??=[];
  const row=losses.find(r=>r[0]===reason);
  const id=g.goal.type==='building'||g.goal.type==='exhibit'?g.goal.id:0;
  if(row){row[1]+=amount;row[2]=v.at;row[3]=id;}
  else losses.push([reason,amount,v.at,id]);
}

export function validLosses(list:unknown):list is Loss[]{
  return Array.isArray(list) && list.length<=COSTS.length &&
    list.every(r=>Array.isArray(r) && r.length===4 && COSTS.includes(r[0]) &&
      Number.isFinite(r[1]) && r[1]>0 && r[1]<=1e6 &&
      Number.isSafeInteger(r[2]) && r[2]>=0 && r[2]<=1e6 &&
      Number.isSafeInteger(r[3]) && r[3]>=0 && r[3]<=2e9) &&
    new Set(list.map(r=>r[0])).size===list.length;
}
