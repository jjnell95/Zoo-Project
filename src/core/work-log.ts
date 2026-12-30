import type { GameState,Staff } from './types.ts';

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
