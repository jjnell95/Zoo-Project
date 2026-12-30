import { TICKS_PER_MONTH, type GameState,type Staff } from './types.ts';

// Real trips and completed tasks. No per-worker history or timers to
// migrate. A cancelled journey costs walking time but earns no credit.
export const workRoles=['groundskeeper','keeper','aquarist','vet'] as const;
export type WorkRole=typeof workRoles[number];
export const watchedJobs={
  groundskeeper:['sweep','empty','repair'],
  keeper:['feed','clean','capture'],
  aquarist:['feed','clean','filter','dive'],
  vet:['heal','capture']
} as const;
type RecordRow={walk:number;work:number;done:number};
type Log=Partial<Record<WorkRole,Partial<Record<Staff['task']['type'],RecordRow>>>>;
export type WorkLog={month:Log;last:Log};

function entry(st:GameState,p:Staff){
  const role=p.role,job=p.task.type;
  if(role!=='keeper'&&role!=='aquarist'&&role!=='vet'&&role!=='groundskeeper')return;
  if(!(watchedJobs[role] as readonly string[]).includes(job))return;
  const book=st.workLog??={month:{},last:{}};
  const team=book.month[role]??={};
  return team[job]??={walk:0,work:0,done:0};
}
export function workTick(st:GameState,p:Staff){
  if(p.task.type==='none'||p.task.type==='patrol'||p.state==='idle')return;
  const here=entry(st,p);
  if(here)here[p.state]++;
}
export function jobDone(st:GameState,p:Staff){
  const q=entry(st,p);
  if(q)q.done++;
}
export function closeWorkLog(st:GameState){
  if(st.workLog)st.workLog={month:{},last:st.workLog.month};
}

export function validWorkMonth(value:unknown){
  const obj=(a:unknown):a is Record<string,unknown>=>!!a&&typeof a==='object'&&!Array.isArray(a);
  return obj(value)&&Object.entries(value).every(([role,team])=>
    (workRoles as readonly string[]).includes(role)&&obj(team)&&Object.entries(team).every(([job,row])=>
      (watchedJobs[role as WorkRole] as readonly string[]).includes(job)&&obj(row)&&Object.keys(row).length===3&&
      ['walk','work','done'].every(key=>{
        const n=row[key];
        return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=1e9;
      })));
}

export interface TeamLoad {
  /** People on the team today. The log keeps no roster, so a month of hiring reads a little light. */
  people:number;
  /** Share of the team's time spent on calls, walking there and working: 0 to 1. */
  share:number;
  /** How many were on a call at once, on average. */
  busy:number;
  wages:number;
  /** light: most of the team waits most of the time. stretched: hardly anybody is free to take the next call. */
  load:'light'|'steady'|'stretched';
}
const LIGHT=.2,STRETCHED=.75,EARLY=TICKS_PER_MONTH/6;
/** How hard a team worked: last month, or this one so far. Nothing for a
 * team of none, a month that was not recorded, or one that has only begun. */
export function teamLoad(st:GameState,role:WorkRole,last=true):TeamLoad|undefined{
  const team=st.staff.filter(p=>p.role===role),people=team.length;
  const book=st.workLog,rows=book?.[last?'last':'month'];
  if(!people||!book||!rows)return;
  const span=last?TICKS_PER_MONTH:st.tick%TICKS_PER_MONTH;
  // A first month leaves last month empty for every team at once.
  if(last?!Object.keys(rows).length:span<EARLY)return;
  let calls=0;
  for(const row of Object.values(rows[role]??{}))calls+=row.walk+row.work;
  const busy=calls/span,share=Math.min(1,busy/people);
  const load=share>=STRETCHED?'stretched':share<LIGHT&&people-Math.ceil(busy)>=3?'light':'steady';
  return {people,share,busy,wages:team.reduce((n,p)=>n+p.wage,0),load};
}
