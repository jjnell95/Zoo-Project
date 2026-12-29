import type { GameState, GuestGroup } from '../core/types.ts';
import { people } from './admissions.ts';

// One extra survey at the gate. A long return journey or a slow train
// should not give one departing family another exit survey every day.
export interface Responses { n:number; mood:number; angry:number; learning:number }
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
}

export function closeFeedback(st:GameState){
  const survey=st.guestSurvey;
  if(!survey)return;
  survey.last=survey.month;survey.month=blankResponses();
}

export function validResponses(value:unknown):value is Responses{
  if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length!==4) return false;
  const {n,angry,mood,learning}=value as Responses;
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
